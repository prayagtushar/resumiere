import { SKILLS } from './jd'
import type { PdfLayout } from './checks'
import type { ResumeDoc } from './types'

export interface ScoreCategory {
  key: string
  label: string
  score: number
  max: number
  tips: string[]
}

export interface Signal {
  label: string
  points: number
}

export interface OfflineScore {
  total: number
  categories: ScoreCategory[]
  signals: Signal[]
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
    'supported taught tested trained transformed tripled troubleshot tuned unified upgraded validated wrote'
  ).split(' ')
)

const WEAK = /^(responsible for|worked on|helped|assisted|involved in|participated in|tasked with|duties included)\b/i
const NUMBER = /\d|\b(one|two|three|four|five|six|seven|eight|nine|ten|dozens?|hundreds?|thousands?|millions?|billions?)\b/i

const clamp = (n: number, max: number): number => Math.max(0, Math.min(max, Math.round(n)))
const pct = (a: number, b: number): number => (b ? a / b : 0)

function allBullets(doc: ResumeDoc): string[] {
  const out: string[] = []
  for (const s of doc.data.sections) if (s.kind === 'entries') for (const e of s.items) out.push(...e.bullets.filter((b) => b.trim()))
  return out
}

function text(doc: ResumeDoc): string {
  return JSON.stringify(doc.data)
}

export function offlineScore(doc: ResumeDoc, layout: PdfLayout | null): OfflineScore {
  const bullets = allBullets(doc)
  const b = doc.data.basics
  const links = [...b.links.map((l) => l.url), ...doc.data.sections.flatMap((s) => (s.kind === 'entries' ? s.items.map((e) => e.url) : []))].join(' ')
  const all = text(doc)
  const cats: ScoreCategory[] = []

  const quantified = bullets.filter((x) => NUMBER.test(x)).length
  const qShare = pct(quantified, bullets.length)
  cats.push({
    key: 'impact',
    label: 'Measurable impact',
    max: 25,
    score: clamp(bullets.length ? qShare * 25 / 0.6 : 0, 25),
    tips: [
      ...(bullets.length === 0 ? ['Add bullet points under each job or project.'] : []),
      ...(qShare < 0.6 && bullets.length
        ? [`${quantified} of ${bullets.length} bullets have a number. Aim for 60%+: users, %, time saved, money, scale.`]
        : [])
    ]
  })

  const firstWord = (x: string): string => x.replace(/^[*\s]+/, '').split(/\s+/)[0]?.toLowerCase().replace(/[^a-z]/g, '') ?? ''
  const strong = bullets.filter((x) => VERBS.has(firstWord(x))).length
  const weak = bullets.filter((x) => WEAK.test(x.replace(/^[*\s]+/, ''))).length
  const long = bullets.filter((x) => x.length > 240).length
  const short = bullets.filter((x) => x.length < 35).length
  cats.push({
    key: 'clarity',
    label: 'Clear, strong bullets',
    max: 15,
    score: clamp(bullets.length ? 15 * pct(strong, bullets.length) / 0.8 - weak * 2 - long - short : 0, 15),
    tips: [
      ...(weak ? [`${weak} bullet${weak === 1 ? '' : 's'} start with “responsible for”, “worked on” or “helped”. Lead with what you did: Built, Cut, Led…`] : []),
      ...(pct(strong, bullets.length) < 0.8 && bullets.length ? ['Start each bullet with a strong past-tense verb.'] : []),
      ...(long ? [`${long} bullet${long === 1 ? ' is' : 's are'} over 240 characters; split or trim.`] : []),
      ...(short ? [`${short} bullet${short === 1 ? ' is' : 's are'} very short; add what changed because of it.`] : [])
    ]
  })

  const projects = doc.data.sections.filter((s) => s.kind === 'entries' && /project|open source|portfolio/i.test(s.title)).flatMap((s) => (s.kind === 'entries' ? s.items : []))
  const linked = projects.filter((e) => e.url.trim()).length
  const hasGithub = /github\.com\//i.test(links)
  const hasLinkedin = /linkedin\.com\/in\//i.test(links)
  const hasSite = b.links.some((l) => l.url && !/github\.com|linkedin\.com|gitlab\.com|leetcode|codeforces|codechef|hackerrank/i.test(l.url))
  cats.push({
    key: 'evidence',
    label: 'Links & evidence',
    max: 15,
    score: clamp((projects.length ? 7 * pct(linked, projects.length) : 4) + (hasGithub ? 4 : 0) + (hasLinkedin ? 2 : 0) + (hasSite ? 2 : 0), 15),
    tips: [
      ...(projects.length && linked < projects.length ? [`${projects.length - linked} project${projects.length - linked === 1 ? ' has' : 's have'} no link. Reviewers (and HackerRank's rubric) score unlinked projects 30–50% lower.`] : []),
      ...(!hasGithub ? ['Add your GitHub profile.'] : []),
      ...(!hasLinkedin ? ['Add your LinkedIn profile.'] : []),
      ...(!hasSite ? ['A personal site or portfolio earns a bonus in many rubrics.'] : [])
    ]
  })

  const has = (re: RegExp): boolean => doc.data.sections.some((s) => re.test(s.title))
  const missingSections = [
    ['Experience', /experience|employment|work/i],
    ['Education', /education/i],
    ['Skills', /skill|technolog/i]
  ].filter(([, re]) => !has(re as RegExp)).map(([n]) => n as string)
  const contact = [b.name.trim(), b.email.trim(), b.phone.trim(), b.location.trim()].filter(Boolean).length
  cats.push({
    key: 'structure',
    label: 'Structure & contact',
    max: 15,
    score: clamp(15 - missingSections.length * 4 - (4 - contact) * 1.5, 15),
    tips: [
      ...missingSections.map((m) => `Add a standard “${m}” section.`),
      ...(!b.email.trim() ? ['Add your email.'] : []),
      ...(!b.phone.trim() ? ['Add a phone number.'] : []),
      ...(!b.location.trim() ? ['Add a city (or “Remote”).'] : [])
    ]
  })

  const fit = !layout ? 10 : layout.pages > 1 ? Math.max(0, 15 - layout.lastPageLines) : layout.lastPageFill >= 0.8 ? 15 : layout.lastPageFill >= 0.65 ? 11 : 6
  cats.push({
    key: 'length',
    label: 'Length & fit',
    max: 15,
    score: clamp(fit, 15),
    tips: !layout
      ? []
      : layout.pages > 1
        ? [`Runs onto page ${layout.pages}. Most early-career resumes should be one page.`]
        : layout.lastPageFill < 0.8
          ? [`The page is about ${Math.round(layout.lastPageFill * 100)}% full; there is room for another project or result.`]
          : []
  })

  const found = SKILLS.filter((s) => [s.name, ...(s.aliases ?? [])].some((n) => n.length > 2 && new RegExp(`(?<![\\w+#.])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w+#])`, 'i').test(all))).length
  cats.push({
    key: 'skills',
    label: 'Skill coverage',
    max: 15,
    score: clamp((found / 14) * 15, 15),
    tips: found < 14 ? [`${found} recognizable technologies found. Name the specific tools you used inside your bullets, not only in Skills.`] : []
  })

  const signals: Signal[] = []
  const t = all.toLowerCase()
  if (/google summer of code|\bgsoc\b/.test(t)) signals.push({ label: 'Google Summer of Code', points: 5 })
  if (/girl ?script summer of code/.test(t)) signals.push({ label: 'GirlScript Summer of Code', points: 3 })
  if (/\b(co-?)?founder\b/.test(t)) signals.push({ label: 'Founder / co-founder', points: 3 })
  if (/hackerrank orchestrate/.test(t)) signals.push({ label: 'HackerRank Orchestrate', points: 1 })
  if (hasSite) signals.push({ label: 'Portfolio website', points: 2 })
  if (hasLinkedin) signals.push({ label: 'LinkedIn profile', points: 1 })
  if (/\bblog\b|medium\.com|dev\.to|substack/.test(t)) signals.push({ label: 'Technical blog', points: 1 })

  return { total: cats.reduce((s, c) => s + c.score, 0), categories: cats, signals }
}
