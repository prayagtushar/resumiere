import { aiNote } from './exports'
export interface RubricCategory {
  key: string
  label: string
  max: number
  guide: string
}

export interface Role {
  id: string
  name: string
  description: string
  position: string
  categories: RubricCategory[]
  bonusMax: number
  bonusRules: string[]
}

export const ROLES: Role[] = [
  {
    id: 'general',
    name: 'Any role (general)',
    description: 'A field-neutral rubric: results, relevance, growth and clarity. Works for nursing, marketing, design, finance and more.',
    position: 'position in the candidate’s field',
    categories: [
      { key: 'impact', label: 'Impact & results', max: 30, guide: 'Concrete outcomes in the field’s own terms: patients, revenue, cost, time, quality, people led. Believable and tied to the candidate’s own work.' },
      { key: 'relevance', label: 'Relevant experience', max: 25, guide: 'How directly the roles, skills and credentials match the headline and the kind of job the candidate is after.' },
      { key: 'growth', label: 'Growth & responsibility', max: 15, guide: 'Promotions, wider scope, leading people or projects, training others.' },
      { key: 'credentials', label: 'Skills & credentials', max: 15, guide: 'Specific skills, tools, licenses, certifications and education that a hiring manager in this field would look for.' },
      { key: 'communication', label: 'Clarity of the resume', max: 15, guide: 'Concise, specific bullets with strong verbs; easy to skim; no filler or jargon.' }
    ],
    bonusMax: 10,
    bonusRules: ['Awards or formal recognition: +1 to +3', 'Published work, talks or teaching: +1 to +3', 'Rare or advanced credential for the field: +1 to +3']
  },
  {
    id: 'hackerrank-swe-intern',
    name: 'Software intern',
    description: 'The categories and bonuses HackerRank’s hiring agent uses for software intern applicants.',
    position: 'Software Intern position',
    categories: [
      {
        key: 'open_source',
        label: 'Open source',
        max: 35,
        guide:
          '25-35: contributions to popular projects (1000+ stars) or GSoC. 15-24: contributions to smaller projects or open-source programs. 5-10: only personal repositories. 0-4: no GitHub presence. Personal repositories are NOT open-source contribution; contributing means work merged into other people’s projects. If GitHub data shows no contributions to others, score 10 or less. Hacktoberfest alone: 3-5.'
      },
      {
        key: 'self_projects',
        label: 'Self projects',
        max: 30,
        guide:
          '20-30: complex projects with real-world impact, users, advanced architecture. 10-19: some complexity and documentation. 1-9: tutorial projects (todo, calculator, weather, basic CRUD, notes, recipes). Projects without links score 30-50% lower; working live demos 10-20% higher.'
      },
      { key: 'production', label: 'Production experience', max: 25, guide: 'Internships, jobs and volunteer work shipping real software. Extra credit for founder or first-10-to-20-engineer roles at startups.' },
      { key: 'technical_skills', label: 'Technical skills', max: 10, guide: 'Breadth and depth of languages and tools, shown in projects and work, not just listed.' },
      {
        key: 'ai_fluency',
        label: 'AI fluency',
        max: 10,
        guide:
          '8-10: shipped a substantive AI system with model, prompt/context, retrieval or evaluation decisions, reliability work (tests, guardrails, fallbacks) and real impact. 4-7: a working AI feature beyond a thin wrapper, limited evaluation. 1-3: lists AI tools or a tutorial chatbot. 0: none. Score demonstrated fluency, not keywords.'
      }
    ],
    bonusMax: 20,
    bonusRules: [
      'Google Summer of Code: +5',
      'GirlScript Summer of Code: +3 (a different program from GSoC)',
      'HackerRank Orchestrate rank 1-100: +4, 101-200: +3, 201-500: +1',
      'Startup founder or co-founder: +3 to +5 (a personal project does not count)',
      'One of the first 10-20 engineers at a startup: +2 to +3',
      'Personal portfolio website: +2 (GitHub and competitive-programming profiles do not count)',
      'LinkedIn profile: +1',
      'High-quality technical blog: +1 to +3'
    ]
  },
  {
    id: 'general-swe',
    name: 'Software engineer (general)',
    description: 'A balanced rubric for mid-level software engineering roles.',
    position: 'Software Engineer position',
    categories: [
      { key: 'impact', label: 'Impact & results', max: 30, guide: 'Concrete outcomes: scale, users, revenue, latency, reliability, cost. Numbers that are believable and tied to the candidate’s own work.' },
      { key: 'technical_depth', label: 'Technical depth', max: 25, guide: 'Hard problems solved, systems designed, trade-offs made. Depth over a long list of tools.' },
      { key: 'ownership', label: 'Ownership & leadership', max: 15, guide: 'Leading projects, mentoring, driving decisions across teams.' },
      { key: 'projects_oss', label: 'Projects & open source', max: 15, guide: 'Linked side projects, open-source contributions, writing. Unlinked claims count less.' },
      { key: 'communication', label: 'Clarity of the resume', max: 15, guide: 'Concise, specific bullets with strong verbs; easy to skim; no filler.' }
    ],
    bonusMax: 10,
    bonusRules: ['Founder or early-stage engineer: +2 to +5', 'Recognized open-source maintainer: +3', 'Talks, publications or a technical blog: +1 to +2']
  }
]

export interface AiScore {
  categories: { key: string; score: number; evidence: string; improve: string }[]
  bonuses: { label: string; points: number; evidence: string }[]
  deductions: { label: string; points: number; reason: string }[]
  summary: string
  topFixes: string[]
}

const str = { type: 'string' } as const
const obj = (properties: Record<string, unknown>) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false })

export function scoreSchema(): Record<string, unknown> {
  return obj({
    categories: { type: 'array', items: obj({ key: str, score: { type: 'integer' }, evidence: str, improve: str }) },
    bonuses: { type: 'array', items: obj({ label: str, points: { type: 'integer' }, evidence: str }) },
    deductions: { type: 'array', items: obj({ label: str, points: { type: 'integer' }, reason: str }) },
    summary: str,
    topFixes: { type: 'array', items: str }
  })
}

export function scorePrompt(role: Role, resume: string, github?: string): { system: string; prompt: string } {
  const system = `You are an experienced recruiter scoring a resume for a ${role.position}. Score strictly and explain with evidence quoted or paraphrased from the resume.

Fairness: scores must never depend on the candidate's name, gender, demographics, school or university name, grades or GPA, or location. Judge only demonstrated skills and experience. Write to the candidate as "you"; never guess a gender or write "he" or "she".

Use only what the resume and the GitHub data say. Never assume work that isn't described. Return JSON matching the schema.`
  const cats = role.categories.map((c) => `- ${c.key} (${c.label}, 0-${c.max}): ${c.guide}`).join('\n')
  const prompt = `Score this resume in every category below, using each category's key exactly.

Categories:
${cats}

Bonuses (total at most ${role.bonusMax}; include only those clearly evidenced):
${role.bonusRules.map((r) => `- ${r}`).join('\n')}

Deductions: list real problems that should lower the score (e.g. unverifiable claims, padding, broken structure), each with negative points.

For each category give "evidence" (one or two sentences citing the resume) and "improve" (the single most valuable change the candidate could make to raise it, specific to their resume). "topFixes": the three highest-value changes overall, most valuable first. "summary": two sentences.

${aiNote()}

=== RESUME ===
${resume}
${github ? `\n=== GITHUB DATA ===\n${github}` : ''}`
  return { system, prompt }
}

/** 24, "24" and "24/30" as a number, or NaN. A score out of anything else than `max` is none. */
function amount(v: unknown, max = 0): number {
  const [, n, of = max] = String(v).match(/^\s*([+-]?\d+(?:\.\d+)?)\s*(?:\/\s*(\d+)\s*)?$/) ?? []
  return Number(of) === max ? Number(n) : NaN
}

export interface Review extends AiScore {
  /** Says nothing while a part is `unscored`. */
  total: number
  max: number
  unscored: string[]
  /** What else isn't what was asked for, and so isn't shown. */
  unread: string[]
}

/** The review as the app shows it. Some AI apps get the schema as mere text, so anything may come back. */
export function normalizeScore(role: Role, raw: { [K in keyof AiScore]?: unknown }): Review {
  const unscored: string[] = []
  const unread = new Set<string>()
  const text = (v: unknown, what: string): string => {
    if (typeof v === 'string') return v
    if (v != null) unread.add(what)
    return ''
  }
  const list = <T>(v: unknown, what: string, fits: (x: T) => boolean): T[] => {
    const all: T[] = Array.isArray(v) ? v : []
    if ((v ?? all) !== all || !all.every(fits)) unread.add(what)
    return all.filter(fits)
  }
  const plain = (v: unknown): string => String(v).toLowerCase().replace(/[^a-z]/g, '')
  const given: Partial<Record<string, unknown>>[] = Array.isArray(raw.categories) ? raw.categories : []
  const categories = role.categories.map((c) => {
    const r = given.find((x) => [plain(c.key), plain(c.label)].includes(plain(x?.key)))
    const score = amount(r?.score, c.max)
    if (Number.isNaN(score)) unscored.push(c.label)
    return { key: c.key, score: Math.max(0, Math.min(c.max, Math.round(score || 0))), evidence: text(r?.evidence, 'evidence'), improve: text(r?.improve, 'advice') }
  })
  const counts = (x: { label: string; points: number } | null): boolean => typeof x?.label === 'string' && !Number.isNaN(amount(x.points))
  let bonusLeft = role.bonusMax
  const bonuses = list<AiScore['bonuses'][number]>(raw.bonuses, 'bonuses', counts)
    .map((b) => {
      const points = Math.max(0, Math.min(amount(b.points), bonusLeft))
      bonusLeft -= points
      return { ...b, points }
    })
    .filter((b) => b.points > 0)
  const deductions = list<AiScore['deductions'][number]>(raw.deductions, 'deductions', counts)
    .map((d) => ({ ...d, points: -Math.abs(amount(d.points)), reason: text(d.reason, 'deductions') }))
    .filter((d) => d.points < 0)
  const topFixes = list<string>(raw.topFixes, 'top fixes', (x) => typeof x === 'string').slice(0, 3)
  const summary = text(raw.summary, 'summary')
  const total = Math.max(0, categories.reduce((s, c) => s + c.score, 0) + bonuses.reduce((s, b) => s + b.points, 0) + deductions.reduce((s, d) => s + d.points, 0))
  return { categories, bonuses, deductions, summary, topFixes, total, max: role.categories.reduce((s, c) => s + c.max, 0), unscored, unread: [...unread] }
}

/** What a review lacks, or '': "a score for “Growth”", "2 of its scores and the top fixes". */
export function lacking({ categories, unscored, unread }: Review): string {
  const scores = unscored.length === categories.length ? 'any scores' : unscored.length > 1 ? `${unscored.length} of its scores` : unscored.map((x) => `a score for “${x}”`)
  return [scores, unread.map((x) => `the ${x}`)].flat().join(', ').replace(/, (?=[^,]*$)/, ' and ')
}
