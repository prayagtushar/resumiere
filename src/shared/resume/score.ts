import { SKILLS } from './jd'
import { SMALL_OVERFLOW_LINES, UNDERFILL, type PdfLayout } from './checks'
import { bulletPlace, place } from './places'
import { clean, visible } from './templates/common'
import type { Entry, ResumeDoc } from './types'

export interface ScoreCategory {
  key: string
  label: string
  score: number
  max: number
  tips: string[]
  /** For a tip about particular fields: where they are (see places.ts), in reading order. */
  where: Record<string, string[]>
}

export interface OfflineScore {
  total: number
  categories: ScoreCategory[]
}

const VERBS = new Set(
  (
    'accelerated achieved added analyzed architected automated balanced boosted built championed coached collaborated completed configured consolidated ' +
    'contributed converted coordinated created cut debugged decreased defined delivered deployed designed developed diagnosed directed doubled drove ' +
    'eliminated enabled engineered established evaluated expanded extended facilitated fixed founded generated grew guided halved handled identified ' +
    'implemented improved increased initiated instrumented integrated introduced invented launched led maintained managed mentored migrated modernized ' +
    'monitored negotiated optimized orchestrated organized overhauled owned partnered piloted planned presented prioritized produced profiled programmed ' +
    'prototyped published raised rebuilt recruited redesigned reduced refactored released removed rendered replaced researched resolved restructured ' +
    'revamped rewrote ran saved scaled secured set shipped simplified slashed solved spearheaded standardized started streamlined strengthened ' +
    'supported taught tested trained transformed tripled troubleshot tuned unified upgraded validated wrote ' +
    'won authored earned ranked received selected cofounded promoted provided served chaired prepared held ' +
    'optimised analysed organised prioritised standardised modernised ' +
    // Present tense is normal for a current role.
    'lead manage own run build design develop mentor coordinate maintain oversee chair teach'
  ).split(' ')
)

// Any past-tense opener counts (Precepted, Assessed, Audited), except adjectives
// that only look like one. Present-tense forms of the verbs above count for a current role.
const NOT_ACTION = new Set('experienced skilled talented motivated dedicated detailed seasoned certified qualified licensed interested passionate'.split(' '))
const PRESENT = new Set([...VERBS].flatMap((v) => (v.endsWith('ied') ? [v.slice(0, -3) + 'y'] : v.endsWith('ed') ? [v.slice(0, -1), v.slice(0, -2), v.slice(0, -3)] : [])))
for (const v of 'care treat assess educate advise counsel supervise schedule audit instruct deliver drive grow write win cut set hold sell serve handle'.split(' ')) PRESENT.add(v)
const isVerb = (w: string): boolean => VERBS.has(w) || PRESENT.has(w) || (w.length > 4 && w.endsWith('ed') && !NOT_ACTION.has(w))
// Verbs that are as often nouns ("Network Administrator"), so they count only where a bullet is already known to be one.
const ALSO = new Set(
  (
    'oversaw sold met dealt sought brought spoke broke spent found gave took made kept drew understood fed caught bought hired oversee ' +
    'perform represent execute conduct compile administer update utilize use attend reach track report review draft interview foster revise ' +
    'demonstrate communicate moderate collect ensure gather engage structure construct triage obtain study search regulate curate conceptualize ' +
    'network poll act input make give take keep meet find seek bring speak buy hire process answer greet assemble inspect install repair calculate ' +
    'verify monitor operate order pitch market promote research resolve respond record register restock sort stock clean cook prepare plan ' +
    'assist help participate aid work compete contribute support shoot film edit photograph perform choreograph direct host'
  ).split(' ')
)
const isAction = (w: string): boolean => isVerb(w) || ALSO.has(w)
/** The word a bullet leads with: "Successfully negotiated" leads with its verb. */
const opener = (t: string): string => {
  const [first = '', second = ''] = t.replace(/^[*\s]+/, '').toLowerCase().split(/\s+/).map((w) => w.replace(/[^a-z-]/g, ''))
  return /.{3}ly$/.test(first) ? second : first
}

/** "Led a team…", "Reduced…": reads as the start of a bullet. */
export const opensWithAction = (t: string): boolean => /^\p{Lu}/u.test(t) && isVerb(t.split(/[\s,]/)[0].toLowerCase())

const WEAK = /^(responsible for|work(ed)? on|help(ed)?|assist(ed)?|involved in|participated? in|tasked with|duties included)\b/i
const NUMBER = /\d|\b(one|two|three|four|five|six|seven|eight|nine|ten|dozens?|hundreds?|thousands?|millions?|billions?)\b/i

const clamp = (n: number, max: number): number => Math.max(0, Math.min(max, Math.round(n)))
const pct = (a: number, b: number): number => (b ? a / b : 0)

const SOFTWARE =
  /\b(?:software|front[ -]?end|back[ -]?end|full[ -]?stack|web|mobile|ios|android|data|machine learning|ml|ai|platform|cloud|infrastructure|site reliability|security|qa|embedded|firmware) (?:engineer|developer|architect)\b|\b(?:programmer|data scientist|devops|sre)\b/i
const OTHER_ENGINEER = /\b(?:civil|environmental|mechanical|electrical|chemical|structural|industrial|process|manufacturing|biomedical|aerospace|materials|petroleum|geotechnical|project|field|sales|quality|audio|sound|business|real estate|property|land|curriculum) (?:engineer|developer)/i

const WORK_SECTION = /experience|employment|work|project|leadership|volunteer|appointments|positions/i

const NOT_RESULTS = /education|certif|award|honou?r|publication|course|degree/i

/** Bullets where results belong; a dissertation note under Education is not one. */
function allBullets(doc: ResumeDoc): string[] {
  const out: string[] = []
  for (const s of doc.data.sections)
    if (s.kind === 'entries' && !NOT_RESULTS.test(s.title)) for (const e of s.items) out.push(...e.bullets.filter((b) => b.trim()))
  return out
}

/** Everything a reader sees, minus URLs (so github.com/x does not count as knowing GitHub). */
function text(doc: ResumeDoc): string {
  const b = doc.data.basics
  const parts = [b.headline]
  for (const s of doc.data.sections) {
    if (s.kind === 'text') parts.push(s.body)
    else if (s.kind === 'entries') for (const e of s.items) parts.push(e.title, e.subtitle, ...e.bullets)
    else if (s.kind === 'skills') for (const r of s.items) parts.push(r.label, r.value)
    else for (const l of s.items) parts.push(l.text)
  }
  return parts.join('\n').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/https?:\/\/\S+/g, '')
}

/** Nothing of theirs to print yet; empty sections don't count. */
export function isBlank(doc: ResumeDoc): boolean {
  const { basics: b, sections } = clean(doc.data)
  return ![b.name, b.headline, b.email, b.phone, b.location].some((t) => t.trim()) && !b.links.length && !visible(sections).length
}

/** Too little written yet for a score, or for comparing layouts, to mean anything. */
export const isDraft = (doc: ResumeDoc): boolean => (text({ ...doc, data: clean(doc.data) }).match(/[\p{L}\p{N}]+/gu)?.length ?? 0) < 40

export interface Step {
  label: string
  done: boolean
  /** The field to go to (see places.ts). */
  at: string
}

/** What a resume needs first, in the order most people fill it in. */
export function firstSteps(doc: ResumeDoc): Step[] {
  const b = doc.data.basics
  const entries = (re: RegExp, not = /^$/): Entry[] => doc.data.sections.flatMap((s) => (s.kind === 'entries' && re.test(s.title) && !not.test(s.title) ? s.items : []))
  const work = entries(/./, NOT_RESULTS)
  const school = entries(/education/i)
  const skills = doc.data.sections.find((s) => /skill|technolog|competenc|expertise/i.test(s.title))
  const bullets = allBullets(doc).length
  const named = (list: Entry[]): boolean => list.some((e) => e.title.trim() && e.subtitle.trim())
  const writeIn = work.find((e) => e.title.trim()) ?? work[0]
  return [
    { label: 'Your name, and an email or phone number', done: !!b.name.trim() && !!(b.email.trim() || b.phone.trim()), at: b.name.trim() ? 'basics.email' : 'basics.name' },
    { label: 'Your latest job or project, and where it was', done: named(work), at: writeIn ? place(writeIn.id, writeIn.title.trim() ? 'subtitle' : 'title') : 'add' },
    { label: 'Three bullets on what you did there and what changed', done: bullets >= 3, at: writeIn ? bulletPlace(writeIn.id, Math.max(0, writeIn.bullets.findIndex((x) => !x.trim()))) : 'add' },
    { label: 'Your education', done: named(school), at: school[0] ? place(school[0].id, 'title') : 'add' },
    { label: 'Skills the job asks for', done: !!skills && visible([skills]).length > 0 && (skills.kind !== 'skills' || skills.items.some((r) => r.value.trim())), at: skills ? place(skills.kind === 'skills' && skills.items[0] ? skills.items[0].id : skills.id, skills.kind === 'skills' && skills.items[0] ? 'value' : 'title') : 'add' }
  ]
}

export function offlineScore(doc: ResumeDoc, layout: PdfLayout | null): OfflineScore {
  const where: Record<string, string[]> = {}
  /** Remembers where a tip points, and passes the tip through. */
  const at = (tip: string, places: string[]): string => ((where[tip] = places), tip)
  const entriesOf = (keep: (title: string) => boolean): Entry[] => doc.data.sections.flatMap((s) => (s.kind === 'entries' && keep(s.title) ? s.items : []))
  const placesOf = (entries: Entry[], bad: (b: string) => boolean): string[] => entries.flatMap((e) => e.bullets.flatMap((b, i) => (b.trim() && bad(b) ? [bulletPlace(e.id, i)] : [])))
  const scored = entriesOf((t) => !NOT_RESULTS.test(t))
  const bullets = allBullets(doc)
  // Academic CVs list appointments without bullets; that is the convention, not a gap.
  const academic = doc.data.sections.some((s) => /publications/i.test(s.title))
  const noBullets = !bullets.length && academic
  const b = doc.data.basics
  const links = [...b.links.map((l) => l.url), ...doc.data.sections.flatMap((s) => (s.kind === 'entries' ? s.items.map((e) => e.url) : []))].join(' ')
  const all = text(doc)
  const cats: ScoreCategory[] = []
  // A heading with nothing under it doesn't print, so it doesn't count.
  const filled = visible(clean(doc.data).sections)

  const quantified = bullets.filter((x) => NUMBER.test(x)).length
  const qShare = pct(quantified, bullets.length)
  cats.push({
    key: 'impact',
    where,
    label: 'Measurable impact',
    max: 25,
    score: noBullets ? 25 : clamp(bullets.length ? qShare * 25 / 0.6 : 0, 25),
    tips: [
      ...(bullets.length === 0 && !noBullets ? [at('Add bullet points under each job or project.', scored.slice(0, 1).map((e) => bulletPlace(e.id, 0)))] : []),
      ...(qShare < 0.6 && bullets.length
        ? [at(`${quantified} of ${bullets.length} bullets have a number. Aim for 60%+: users, %, time saved, money, scale.`, placesOf(scored, (x) => !NUMBER.test(x)))]
        : [])
    ]
  })

  // A project is often introduced by what it is ("Raft implementation in Go"); the
  // action-verb rule is for roles.
  const roles = entriesOf((t) => !NOT_RESULTS.test(t) && !/project|portfolio|publication|talk/i.test(t))
  const roleBullets = roles.flatMap((e) => e.bullets.filter((b) => b.trim()))
  const noVerb = roleBullets.filter((x) => !isAction(opener(x)))
  const strong = bullets.length - noVerb.length
  const weak = bullets.filter((x) => WEAK.test(x.replace(/^[*\s]+/, ''))).length
  const long = bullets.filter((x) => x.length > 240).length
  // Short lines are normal under Education or Awards; only flag them where results belong.
  const shortAt = placesOf(entriesOf((t) => WORK_SECTION.test(t)), (x) => x.length < 35)
  const short = shortAt.length
  cats.push({
    key: 'clarity',
    where,
    label: 'Clear, strong bullets',
    max: 15,
    score: noBullets ? 15 : clamp(bullets.length ? 15 * pct(strong, bullets.length) / 0.8 - weak * 2 - long - short : 0, 15),
    tips: [
      ...(weak ? [at(`${weak} bullet${weak === 1 ? ' starts' : 's start'} with “responsible for”, “worked on” or “helped”. Lead with what you did: Built, Cut, Led…`, placesOf(scored, (x) => WEAK.test(x.replace(/^[*\s]+/, ''))))] : []),
      ...(roleBullets.length && pct(noVerb.length, roleBullets.length) > 0.2
        ? [at(`${noVerb.length} of ${roleBullets.length} bullets in your roles don’t open with an action verb, such as “${noVerb[0].replace(/^[*\s]+/, '').split(/\s+/).slice(0, 4).join(' ')}…”. Lead with Led, Built, Cut (or Lead, Build for your current role).`, placesOf(roles, (x) => !isAction(opener(x))))]
        : []),
      ...(long ? [at(`${long} bullet${long === 1 ? ' is' : 's are'} over 240 characters; split or trim.`, placesOf(scored, (x) => x.length > 240))] : []),
      ...(short ? [at(`${short} bullet${short === 1 ? ' is' : 's are'} very short; add what changed because of it.`, shortAt)] : [])
    ]
  })

  const projects = doc.data.sections.filter((s) => s.kind === 'entries' && /project|open source|portfolio/i.test(s.title)).flatMap((s) => (s.kind === 'entries' ? s.items : []))
  const linked = projects.filter((e) => e.url.trim()).length
  const hasGithub = /github\.com\//i.test(links)
  const hasLinkedin = /linkedin\.com\/(?!company\b|school\b|jobs\b)\w/i.test(links)
  const hasSite = b.links.some((l) => l.url && !/github\.com|linkedin\.com|gitlab\.com|leetcode|codeforces|codechef|hackerrank/i.test(l.url))
  // Judged by what they are called, not by every word: a civil engineer has no code to show.
  const titles = [b.headline, ...scored.map((e) => e.title), ...filled.flatMap((s) => (s.kind === 'text' ? [s.body] : []))].join('\n')
  const found = SKILLS.filter((s) => s.kind !== 'field' && [s.name, ...(s.aliases ?? [])].some((n) => n.length > 2 && new RegExp(`(?<![\\w+#.])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w+#])`, 'i').test(all))).length
  const technical = SOFTWARE.test(titles) || (/\b(engineer|developer)\b/i.test(titles) && !OTHER_ENGINEER.test(titles) && found >= 4)
  cats.push({
    key: 'evidence',
    where,
    label: 'Links & evidence',
    max: 15,
    // Any professional profile counts; GitHub is only expected for technical roles.
    score: clamp((projects.length && technical ? 7 * pct(linked, projects.length) : technical ? 5 : 7) + (hasLinkedin || hasGithub || hasSite ? 6 : 0) + (technical ? (hasGithub ? 2 : 0) : 2), 15),
    tips: [
      ...(technical && projects.length && linked < projects.length ? [at(`${projects.length - linked} project${projects.length - linked === 1 ? ' has' : 's have'} no link. A link to the code or a demo lets reviewers check the work.`, projects.filter((e) => !e.url.trim()).map((e) => place(e.id, 'url')))] : []),
      ...(!hasLinkedin && !hasGithub && !hasSite ? [at('Add a LinkedIn profile or portfolio link.', ['basics.links'])] : []),
      ...(technical && !hasGithub ? [at('For technical roles, a GitHub link shows real code.', ['basics.links'])] : [])
    ]
  })

  const has = (re: RegExp): boolean => filled.some((s) => re.test(s.title))
  const missingSections = [
    ['Experience', /experience|employment|work|appointments|positions|career/i],
    ['Education', /education/i],
    // Academic CVs list publications and research in place of a skills block.
    ...(has(/publications|research/i) ? [] : [['Skills', /skill|technolog|competenc|expertise/i]])
  ].filter(([, re]) => !has(re as RegExp)).map(([n, re]) => ({ name: n as string, empty: doc.data.sections.find((s) => (re as RegExp).test(s.title)) }))
  const fillIn = (m: (typeof missingSections)[number]): string =>
    m.empty ? at(`Fill in your “${m.empty.title}” section; it’s still empty.`, [place(m.empty.id, 'title')]) : at(`Add a standard “${m.name}” section.`, ['add'])
  // Outside engineering, listing no skills costs most under Skill coverage, so it is said there.
  const noSkills = technical ? undefined : missingSections.find((m) => m.name === 'Skills')
  const contact = [b.name.trim(), b.email.trim(), b.phone.trim(), b.location.trim()].filter(Boolean).length
  cats.push({
    key: 'structure',
    where,
    label: 'Structure & contact',
    max: 15,
    score: clamp(15 - missingSections.length * 4 - (4 - contact) * 1.5, 15),
    tips: [
      ...missingSections.filter((m) => m !== noSkills).map(fillIn),
      ...(!b.email.trim() ? [at('Add your email.', ['basics.email'])] : []),
      ...(!b.phone.trim() ? [at('Add a phone number.', ['basics.phone'])] : []),
      ...(!b.location.trim() ? [at('Add a city (or “Remote”).', ['basics.location'])] : [])
    ]
  })

  const spill = !!layout && layout.pages === 2 && layout.lastPageLines <= SMALL_OVERFLOW_LINES
  const fit = !layout ? 10 : layout.pages > 1 ? (spill ? 8 : 12) : layout.lastPageFill >= 0.75 ? 15 : layout.lastPageFill >= UNDERFILL ? 12 : 7
  cats.push({
    key: 'length',
    where,
    label: 'Length & fit',
    max: 15,
    score: clamp(fit, 15),
    tips: !layout
      ? []
      : spill
        ? [`About ${layout.lastPageLines} lines spill onto page 2. Trim a little or use Fit to one page.`]
        : layout.pages > 1
          ? ['Two pages suit a long career; early-career resumes usually fit on one.']
          : layout.lastPageFill < UNDERFILL
          ? [`The page is about ${Math.round(layout.lastPageFill * 100)}% full; there is room for another project or result.`]
          : []
  })

  // Other roles: what they list themselves. A CV with publications has none, by convention.
  const skills = filled.filter((s) => /skill|technolog|competenc|expertise|strengths/i.test(s.title))
  const listed = skills.flatMap((s) => (s.kind === 'skills' ? s.items.map((r) => r.value || r.label) : s.kind === 'list' ? s.items.map((l) => l.text) : s.kind === 'text' ? [s.body] : s.items.map((e) => e.title))).flatMap((t) => t.split(/[,;•·|\n]/)).filter((t) => t.trim()).length
  cats.push({
    key: 'skills',
    where,
    label: 'Skill coverage',
    max: 15,
    // Only technical roles are measured by named tools.
    score: technical ? clamp((found / 10) * 15, 15) : academic ? 15 : clamp((listed / 6) * 15, 15),
    tips: found < 10 && technical ? [`${found} recognizable technologies found. Name the specific tools you used inside your bullets, not only in Skills.`] : noSkills ? [fillIn(noSkills)] : !technical && !academic && listed < 6 ? [at('List six or more skills the job asks for.', skills[0] ? [place(skills[0].id, 'title')] : [])] : []
  })

  return { total: cats.reduce((s, c) => s + c.score, 0), categories: cats }
}

const openingWord = (x: string): string => x.replace(/^[*\s]+/, '').split(/\s+/)[0]?.replace(/[^\p{L}-]/gu, '') ?? ''

/** One short suggestion for the bullet being written, or null when it is fine. `all`: the bullets of the same entry. */
export function bulletHint(text: string, all: string[], sectionTitle: string): string | null {
  const t = text.trim()
  if (t.length < 25 || !WORK_SECTION.test(sectionTitle) || NOT_RESULTS.test(sectionTitle)) return null
  const weak = t.replace(/^[*\s]+/, '').match(WEAK)?.[0]
  if (weak) return 'Say what you did: Led, Built, Cut…'
  const first = openingWord(t)
  const verb = isAction(first.toLowerCase())
  if (!verb && !/project|portfolio|publication|talk/i.test(sectionTitle)) return 'Start with a verb: Led, Built, Cut, Wrote…'
  if (t.length > 240) return 'Too long to skim. Split or trim it.'
  if (verb && all.filter((b) => openingWord(b.trim()).toLowerCase() === first.toLowerCase()).length > 2) return `“${first}” starts several of these.`
  if (!NUMBER.test(t)) return 'Add a number? How many, how much…'
  return null
}
