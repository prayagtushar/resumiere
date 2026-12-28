import { techNamed } from './jd'
import { SMALL_OVERFLOW_LINES, UNDERFILL, type PdfLayout } from './checks'
import { jobsIn } from './exports'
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
  /** What putting one of its tips right adds, where they add up. Otherwise the first is worth what is missing. */
  worth?: Record<string, number>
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
// Everyday verbs, many as often nouns ("Network Administrator"), so they count only where a bullet is already known to be one.
const ALSO = new Set(
  (
    'oversaw sold met dealt sought brought spoke broke spent found gave took made kept drew understood fed caught bought hired oversee ' +
    'perform represent execute conduct compile administer update utilize use attend reach track report review draft interview foster revise ' +
    'demonstrate communicate moderate collect ensure gather engage structure construct triage obtain study search regulate curate conceptualize ' +
    'network poll act input make give take keep meet find seek bring speak buy hire process answer greet assemble inspect install repair calculate ' +
    'verify monitor operate order pitch market promote research resolve respond record register restock sort stock clean cook prepare plan ' +
    'assist help participate aid work compete contribute support shoot film edit photograph perform choreograph direct host ' +
    'hear heard read sent paid drove built rose rang swept laid chose fought beat began upsold undertook fundraise saw put knew became shot ' +
    'adapt adjust advertise advocate align allocate anticipate appoint approve arrange assign attract authorize bake balance bathe bill book brainstorm ' +
    'brief calibrate calm carry cater chart check choose collate comfort compare compose connect consult contact convey craft decorate delegate detail ' +
    'determine devise differentiate discharge discuss dispatch dispense display distribute draw dress earn elevate embed empower encourage enforce enhance ' +
    'enrich enter entertain escalate escort estimate examine exceed expedite explain explore fabricate file fill finalize fit flag follow forecast formulate ' +
    'fulfill fulfil gain generate grade highlight illustrate incorporate influence inform inject innovate insert inspire interact interpret investigate ' +
    'invoice issue join judge label lay learn liaise lift listen load log mail map mark measure mediate mitigate mix mobilize model modify motivate move ' +
    'manipulate navigate notify nurture observe offer open outline outsource pack package paint pay persuade pick place play post pour predict prevent price print ' +
    'proctor proofread propose protect publicize pull purchase pursue qualify raise rate recommend reconcile refer refine reinforce relay remind ' +
    'replenish reply request rescue retain retrieve return rotate route safeguard scan screen seal send serve sew shadow shape share show sign ' +
    'sketch solicit source specify sponsor stage steer strategize submit suggest summarize supply survey sweep tackle tailor target tend ' +
    'transcribe transfer translate transport travel tutor type undertake unload uphold upsell vaccinate visit volunteer walk wash watch weigh welcome weld wire wrap'
  ).split(' ')
)
const isAction = (w: string): boolean =>
  isVerb(w) || ALSO.has(w) || (/^co-/.test(w) && isAction(w.slice(3))) || (/[^s]s$/.test(w) && [w.slice(0, -1), w.slice(0, -2), w.replace(/ies$/, 'y')].some((x) => x !== w && (PRESENT.has(x) || ALSO.has(x) || VERBS.has(x))))
const said = (t: string): string => t.replace(/^[*\s]+/, '')
/** The word a bullet leads with, as typed: "Successfully negotiated" leads with its verb. */
const opener = (t: string): string => {
  const [first = '', second = ''] = said(t).split(/[\s…]+/).map((w) => w.replace(/[^\p{L}-]/gu, ''))
  return /.{3}ly$/i.test(first) && !isAction(first.toLowerCase()) ? second : first
}
/** "Motivated campers" and "Dedicated 25 hours" are deeds; "Motivated professional" is not. */
const DEED = /^(?:\w{4,}ly )?(?:motivated|dedicated|certified|qualified|detailed) (?:\d|the |a |my |our |all |staff|for |[\w-]+s\b)/i
/** Whether a bullet leads with what was done: "Trained", "Successfully negotiated". */
export const opensWithVerb = (t: string): boolean => isAction(opener(t).toLowerCase()) || DEED.test(said(t))

const PAST: Record<string, string> = {
  leading: 'led', teaching: 'taught', running: 'ran', building: 'built', making: 'made', writing: 'wrote', selling: 'sold', driving: 'drove', holding: 'held', keeping: 'kept',
  taking: 'took', giving: 'gave', meeting: 'met', dealing: 'dealt', buying: 'bought', bringing: 'brought', overseeing: 'oversaw', setting: 'set', cutting: 'cut', finding: 'found', speaking: 'spoke'
}
/** "Managing a team" as something done: "Managed". Null for a word that only ends that way. */
function done(t: string): string | null {
  const w = opener(t).toLowerCase()
  if (!/^[a-z]{3,}ing$/.test(w) || /^(?:evening|morning|during|including|outstanding|ongoing|spring|string|engineering|nursing|accounting|everything)$/.test(w)) return null
  const past = PAST[w] ?? w.slice(0, -3).replace(/([^aeiou])y$/, '$1i') + 'ed'
  return past[0].toUpperCase() + past.slice(1)
}

/** "Led a team…", "Reduced…": reads as the start of a bullet. */
export const opensWithAction = (t: string): boolean => /^\p{Lu}/u.test(t) && isVerb(t.split(/[\s,]/)[0].toLowerCase())

const PEOPLE = 'customers?|guests?|patients?|clients?|residents?|students?|pupils?|child(?:ren)?|famil(?:y|ies)|visitors?|shoppers?|members?|users?|people|seniors|passengers?|campers|teachers?|buyers|sellers'
/** Openings that hide who did the work. "Assisted 40 patients a day" is the work itself. */
export const WEAK = new RegExp(
  `^(?:responsible for|responsibilities (?:include|were)|duties (?:include|were)|tasked with|involved (?:in|with)|participated? in|work(?:ed)? on|(?:help|assist)(?:ed|s)?\\b(?!(?: (?!with\\b|in\\b|to\\b)\\S+){0,5} (?:${PEOPLE})\\b))`,
  'i'
)
const NUMBER = /\d|\b(?:one(?! of\b|-on)|two|three|four|five|six|seven|eight|nine|ten|twelve|twenty|dozens?|hundreds?|thousands?|millions?|billions?|half|halv(?:ed|ing)|doubl(?:ed|ing)|tripl(?:ed|ing)|twice)\b/i
/** "In spring 2019" dates a bullet; it doesn't measure anything. */
const DATED = /\b(?:in|since|by|during|until|from|of|through|spring|summer|fall|autumn|winter|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?),?\s+(?:19|20)\d\d\b/gi
export const hasNumber = (t: string): boolean => NUMBER.test(t.replace(DATED, ''))
/** Not the I of "Phase I", "Accounting I" or "Level I trauma centre". */
const FIRST_PERSON = /(?:^|[.,;:(]\s?|\b(?:that|when|where|which|as|and|but|while|what|because|if|so|before|after|since) )I\b(?! (?:and|or|to)\b)|\bI['’](?:m|ve|d|ll)\b|\bmy\b/
/** The start of a bullet, to quote. */
const quote = (t: string): string => `“${said(t).split(/\s+/).slice(0, 4).join(' ').replace(/[.,;:…]+$/, '')}…”`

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
    { label: 'Your latest job or project, and where it was', done: named(work), at: writeIn ? place(writeIn.id, writeIn.title.trim() ? 'subtitle' : 'title') : 'add:Experience' },
    { label: 'Three bullets on what you did there and what changed', done: bullets >= 3, at: writeIn ? bulletPlace(writeIn.id, Math.max(0, writeIn.bullets.findIndex((x) => !x.trim()))) : 'add:Experience' },
    { label: 'Your education', done: named(school), at: school[0] ? place(school[0].id, 'title') : 'add:Education' },
    { label: 'Skills the job asks for', done: !!skills && visible([skills]).length > 0 && (skills.kind !== 'skills' || skills.items.some((r) => r.value.trim())), at: skills ? place(skills.kind === 'skills' && skills.items[0] ? skills.items[0].id : skills.id, skills.kind === 'skills' && skills.items[0] ? 'value' : 'title') : 'add:Skills' }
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

  const quantified = bullets.filter(hasNumber).length
  const qShare = pct(quantified, bullets.length)
  cats.push({
    key: 'impact',
    where,
    label: 'Measurable impact',
    max: 25,
    // Resumes that career offices hold up as good have a number in a third to a half of their bullets.
    score: noBullets ? 25 : clamp(bullets.length ? (qShare * 25) / 0.4 : 0, 25),
    tips: [
      ...(bullets.length === 0 && !noBullets ? [at('Add bullet points under each job or project.', scored.slice(0, 1).map((e) => bulletPlace(e.id, 0)))] : []),
      ...(qShare < 0.4 && bullets.length
        ? [at(`${quantified ? (quantified * 5 < bullets.length ? `Only ${quantified}` : quantified) : 'None'} of your ${bullets.length} bullets ${quantified > 1 ? 'have' : 'has'} a number. Aim for about half: how many people, how often, how much money or time.`, placesOf(scored, (x) => !hasNumber(x)))]
        : [])
    ]
  })

  // A project is often introduced by what it is ("Raft implementation in Go"); the
  // action-verb rule is for roles.
  const roles = entriesOf((t) => !NOT_RESULTS.test(t) && !/project|portfolio|publication|talk/i.test(t))
  const roleBullets = roles.flatMap((e) => e.bullets.filter((b) => b.trim()))
  const flat = roleBullets.filter((x) => !opensWithVerb(x))
  const strong = bullets.length - flat.length
  const weakly = bullets.filter((x) => WEAK.test(said(x)))
  const weak = weakly.length
  const long = bullets.filter((x) => x.length > 240).length
  // Short lines are normal under Education or Awards; only flag them where results belong.
  const isShort = (x: string): boolean => x.length < 35
  const shortAt = placesOf(entriesOf((t) => WORK_SECTION.test(t)), isShort)
  const short = shortAt.length
  const clarity = noBullets ? 15 : clamp(bullets.length ? 15 * pct(strong, bullets.length) / 0.8 - weak * 2 - long - short : 0, 15)
  // Said once each: a weak opening is not also a missing verb, and "Managing a team" has a verb, only not one that says it was done.
  const missing = flat.filter((x) => !WEAK.test(said(x)))
  const ongoing = missing.filter((x) => done(x))
  const noVerb = missing.filter((x) => !done(x))
  const many = pct(missing.length, roleBullets.length) > 0.2
  cats.push({
    key: 'clarity',
    where,
    label: 'Clear, strong bullets',
    max: 15,
    score: clarity,
    // One slip in a good list costs nothing, so it isn't worth a line here; the hint by the bullet still says it.
    tips:
      clarity === 15
        ? []
        : [
            ...(weak ? [at(`${weak === 1 ? `${quote(weakly[0])} hides` : `${weak} bullets start like ${quote(weakly[0])}, which hides`} what you did. Start with it: Led, Trained, Set up, Wrote.`, placesOf(scored, (x) => weakly.includes(x)))] : []),
            ...(many && noVerb.length ? [at(`${noVerb.length} of ${roleBullets.length} bullets in your roles ${noVerb.length === 1 ? 'doesn’t' : 'don’t'} open with an action verb, such as ${quote(noVerb[0])}. Start with what you did: Led, Trained, Set up.`, placesOf(roles, (x) => noVerb.includes(x)))] : []),
            ...(many && ongoing.length ? [at(`${ongoing.length} of ${roleBullets.length} bullets in your roles ${ongoing.length === 1 ? 'opens' : 'open'} with an “-ing” word, such as ${quote(ongoing[0])}. “${done(ongoing[0])}” is stronger.`, placesOf(roles, (x) => ongoing.includes(x)))] : []),
            ...(long ? [at(`${long} bullet${long === 1 ? ' is' : 's are'} over 240 characters; split or trim.`, placesOf(scored, (x) => x.length > 240))] : []),
            ...(short ? [at(`${short === 1 ? '1 bullet is' : `${short} bullets are`} very short. Add who it was for, or what came of it.`, shortAt)] : [])
          ]
  })

  const projects = doc.data.sections.filter((s) => s.kind === 'entries' && /project|open source|portfolio/i.test(s.title)).flatMap((s) => (s.kind === 'entries' ? s.items : []))
  const linked = projects.filter((e) => e.url.trim()).length
  const hasGithub = /github\.com\//i.test(links)
  const hasLinkedin = /linkedin\.com\/(?!company\b|school\b|jobs\b)\w/i.test(links)
  const hasSite = b.links.some((l) => l.url && !/github\.com|linkedin\.com|gitlab\.com|leetcode|codeforces|codechef|hackerrank/i.test(l.url))
  // Judged by what they are called, not by every word: a civil engineer has no code to show.
  const titles = [b.headline, ...scored.map((e) => e.title), ...filled.flatMap((s) => (s.kind === 'text' ? [s.body] : []))].join('\n')
  const tools = techNamed(all)
  const found = tools.length
  const code = tools.filter((t) => /^(?:language|framework|cloud|ai)$/.test(t.kind)).length
  const technical = SOFTWARE.test(titles) || (/\b(engineer|developer)\b/i.test(titles) && !OTHER_ENGINEER.test(titles) && code >= 4)
  cats.push({
    key: 'evidence',
    where,
    label: 'Links & evidence',
    max: 15,
    // Any professional profile counts; GitHub is only expected for technical roles.
    score: clamp((projects.length && technical ? 7 * pct(linked, projects.length) : technical ? 5 : 7) + (hasLinkedin || hasGithub || hasSite ? 6 : 0) + (technical ? (hasGithub ? 2 : 0) : 2), 15),
    tips: [
      ...(technical && projects.length && linked < projects.length ? [at(`${projects.length - linked} project${projects.length - linked === 1 ? ' has' : 's have'} no link. A link to the code or a demo lets reviewers check the work.`, projects.filter((e) => !e.url.trim()).map((e) => place(e.id, 'url')))] : []),
      ...(!hasLinkedin && !hasGithub && !hasSite ? [at('Add your LinkedIn profile, or a page that shows your work.', ['basics.links'])] : []),
      ...(technical && !hasGithub ? [at('For technical roles, a GitHub link shows real code.', ['basics.links'])] : [])
    ]
  })

  const has = (re: RegExp): boolean => filled.some((s) => re.test(s.title))
  const missingSections = [
    ['Experience', /experience|employment|work|appointments|positions|career/i],
    ['Education', /education/i],
    // Academic CVs list publications in place of a skills block.
    ...(academic ? [] : [['Skills', /skill|technolog|competenc|expertise/i]])
  ].filter(([, re]) => !has(re as RegExp)).map(([n, re]) => ({ name: n as string, empty: doc.data.sections.find((s) => (re as RegExp).test(s.title)) }))
  const fillIn = (m: (typeof missingSections)[number]): string =>
    m.empty ? at(`Fill in your “${m.empty.title}” section; it’s still empty.`, [place(m.empty.id, 'title')]) : at(`Add ${/^[AEIOU]/.test(m.name) ? 'an' : 'a'} “${m.name}” section.`, [`add:${m.name}`])
  // Outside engineering, listing no skills costs most under Skill coverage, so it is said there.
  const noSkills = technical ? undefined : missingSections.find((m) => m.name === 'Skills')
  const contact = [b.name.trim(), b.email.trim(), b.phone.trim(), b.location.trim()].filter(Boolean).length
  // When and for whom: what recruiters look for first, and what a job site fills its form in with. "Earlier
  // Experience" is often a list without dates.
  const jobs = jobsIn(filled.filter((s) => !/\b(?:earlier|previous|prior|other|additional)\b/i.test(s.title)), 'work')
  const undated = jobs.filter((e) => !e.date.trim())
  const nameless = jobs.filter((e) => !e.subtitle.trim() && !/\b(?:freelanc\w*|self[- ]employed|independent|owner|founder|private)\b|\s(?:at|@)\s|[|–—]/i.test(e.title))
  const worth: Record<string, number> = {}
  const by = (n: number, tip: string): string => ((worth[tip] = n), tip)
  const named = (e: Entry): string => `“${e.title.trim().length > 48 ? `${e.title.trim().slice(0, 46)}…` : e.title.trim()}”`
  cats.push({
    key: 'structure',
    where,
    worth,
    label: 'Structure & contact',
    max: 15,
    score: clamp(15 - missingSections.length * 4 - (4 - contact) * 1.5 - (undated.length ? 3 : 0) - (nameless.length ? 2 : 0), 15),
    tips: [
      ...missingSections.filter((m) => m !== noSkills).map((m) => by(4, fillIn(m))),
      ...(undated.length ? [by(3, at(`Add dates to ${undated.length > 1 ? `${undated.length} jobs` : named(undated[0])}. Years are enough.`, undated.map((e) => place(e.id, 'date'))))] : []),
      ...(nameless.length ? [by(2, at(`Say who ${nameless.length > 1 ? `${nameless.length} of your jobs were` : `${named(nameless[0])} was`} for.`, nameless.map((e) => place(e.id, 'subtitle'))))] : []),
      ...(!b.email.trim() ? [by(1, at('Add your email.', ['basics.email']))] : []),
      ...(!b.phone.trim() ? [by(1, at('Add a phone number.', ['basics.phone']))] : []),
      ...(!b.location.trim() ? [by(1, at('Add a city (or “Remote”).', ['basics.location']))] : [])
    ]
  })

  const spill = !!layout && layout.pages === 2 && layout.lastPageLines <= SMALL_OVERFLOW_LINES
  // A page that isn't drawn yet has nothing wrong with it so far.
  const lengthy = !!layout && layout.pages > 2 && !academic
  const fit = !layout ? 15 : lengthy ? (layout.pages === 3 ? 8 : 4) : layout.pages > 1 ? (spill ? 8 : 12) : layout.lastPageFill >= UNDERFILL ? 15 : 7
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
          ? [lengthy ? `It runs to ${layout.pages} pages. Two are enough for most jobs.` : 'Two pages suit a long career; early-career resumes usually fit on one.']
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
    score: technical ? clamp((found / 10) * 15, 15) : academic ? 15 : clamp((listed / 5) * 15, 15),
    tips: found < 10 && technical ? [`${found} languages and tools found. Name the ones you used inside your bullets, not only in Skills.`] : noSkills ? [fillIn(noSkills)] : !technical && !academic && listed < 5 ? [at('List at least five skills the job asks for.', skills[0] ? [place(skills[0].id, 'title')] : [])] : []
  })

  return { total: cats.reduce((s, c) => s + c.score, 0), categories: cats }
}

const COUNTED =
  /\b(teams|customers|guests|patients|clients|residents|students|pupils|children|campers|families|visitors|members|users|employees|associates|volunteers|staff|nurses|teachers|trainees|interns|hires|players|athletes|participants|attendees|applicants|candidates|calls|orders|tickets|events|projects|accounts|invoices|sites|stores|locations|classes|lessons|workshops|vendors|suppliers|products|vehicles|units)\b/i
const CHANGED = /^(?:increas|improv|reduc|cut|grew|grow|rais|boost|lower|decreas|sav|accelerat|shorten|expand|exceed)/i
/** The number this bullet leaves out, asked as a question; null when half of the entry's bullets have one. */
function askNumber(t: string, all: string[]): string | null {
  const counted = all.filter(hasNumber).length
  if (counted * 2 >= all.length) return null
  if (CHANGED.test(opener(t))) return 'Add a number: by how much?'
  const what = t.match(COUNTED)?.[1].toLowerCase()
  if (what) return `Add a number: how many ${what}?`
  const size = t.match(/\b(team|budget|crew|class|caseload)\b/i)?.[1].toLowerCase()
  if (size) return `Add a number: how big was the ${size}?`
  return counted ? null : 'Add a number? How many, how much…'
}

/** One short suggestion for the bullet being written, or null when it is fine. `all`: the bullets of the same entry. */
export function bulletHint(text: string, all: string[], sectionTitle: string): string | null {
  const t = text.trim()
  if (t.length < 25 || !WORK_SECTION.test(sectionTitle) || NOT_RESULTS.test(sectionTitle)) return null
  if (WEAK.test(said(t))) return 'Say what you did: Led, Trained, Set up…'
  const first = opener(t)
  const verb = opensWithVerb(t)
  if (!verb && !/project|portfolio|publication|talk/i.test(sectionTitle)) return done(t) ? `Write “${done(t)}”, not “${first}”.` : 'Start with a verb: Led, Trained, Set up…'
  if (FIRST_PERSON.test(t)) return 'Leave out “I” and “my”.'
  if (t.length > 240) return 'Too long to skim. Split or trim it.'
  if (verb && all.filter((b) => opener(b).toLowerCase() === first.toLowerCase()).length > 2) return `“${first}” starts several of these.`
  return hasNumber(t) ? null : askNumber(t, all)
}
