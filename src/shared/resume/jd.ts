import { readPost } from './job'
import type { ResumeDoc } from './types'

export type KeywordKind = 'language' | 'framework' | 'cloud' | 'data' | 'tool' | 'practice' | 'ai' | 'field' | 'term'

interface Skill {
  name: string
  kind: KeywordKind
  aliases?: string[]
}

const S = (kind: KeywordKind, list: (string | [string, ...string[]])[]): Skill[] =>
  list.map((x) => (Array.isArray(x) ? { name: x[0], kind, aliases: x.slice(1) } : { name: x, kind }))

export const SKILLS: Skill[] = [
  ...S('language', [
    ['JavaScript', 'JS', 'ECMAScript', 'ES6'], ['TypeScript', 'TS'], 'Python', 'Java', ['Go', 'Golang'], 'Rust', ['C++', 'CPP'], ['C#', 'CSharp'], 'C',
    'Kotlin', 'Swift', 'Objective-C', 'Ruby', 'PHP', 'Scala', 'Elixir', 'Erlang', 'Haskell', 'Clojure', 'Dart', 'Lua', 'Perl', 'R',
    'MATLAB', 'Julia', ['Bash', 'Shell scripting', 'shell'], 'PowerShell', 'SQL', 'HTML', 'CSS', ['Sass', 'SCSS'], 'Solidity', 'Zig', 'OCaml', 'F#'
  ]),
  ...S('framework', [
    ['React', 'React.js', 'ReactJS'], ['React Native'], ['Next.js', 'NextJS'], ['Vue', 'Vue.js', 'VueJS'], ['Nuxt', 'Nuxt.js'], 'Angular', 'Svelte', 'SvelteKit',
    'Remix', 'Astro', 'Solid', ['Node.js', 'Node', 'NodeJS'], 'Deno', 'Bun', ['Express', 'Express.js'], 'NestJS', 'Fastify', 'Django', 'Flask', 'FastAPI',
    ['Ruby on Rails', 'Rails'], ['Spring', 'Spring Boot'], ['.NET', 'dotnet', 'ASP.NET'], 'Laravel', 'Phoenix', 'Gin', 'Actix', 'Axum', 'Tokio',
    'SwiftUI', 'UIKit', ['Jetpack Compose', 'Compose'], 'Flutter', 'Electron', 'Tauri', ['Tailwind', 'Tailwind CSS', 'TailwindCSS'], 'Redux', 'GraphQL',
    ['gRPC'], ['REST', 'RESTful', 'REST APIs', 'REST API'], 'WebSockets', 'WebAssembly', ['Three.js'], 'D3', 'jQuery', 'Storybook', 'Webpack', 'Vite',
    'Jest', 'Vitest', 'Cypress', 'Playwright', 'Selenium', 'pytest', 'JUnit', ['Unity'], ['Unreal Engine', 'Unreal']
  ]),
  ...S('cloud', [
    ['AWS', 'Amazon Web Services'], ['GCP', 'Google Cloud', 'Google Cloud Platform'], ['Azure', 'Microsoft Azure'], 'Lambda', ['EC2'], ['S3'], ['ECS'], ['EKS'],
    'CloudFormation', 'Terraform', 'Pulumi', 'Ansible', ['Kubernetes', 'k8s'], 'Docker', 'Helm', 'Istio', 'Serverless', 'Cloudflare', 'Vercel', 'Netlify',
    'Heroku', 'Firebase', 'Supabase', 'Nginx', 'Linux', ['CI/CD', 'CI', 'continuous integration', 'continuous delivery'], ['GitHub Actions'], 'Jenkins',
    'CircleCI', 'GitLab', 'ArgoCD', 'Prometheus', 'Grafana', 'Datadog', ['OpenTelemetry', 'OTel'], 'Sentry', 'New Relic', 'Splunk', ['ELK', 'Elastic Stack']
  ]),
  ...S('data', [
    ['PostgreSQL', 'Postgres'], 'MySQL', 'SQLite', ['MongoDB', 'Mongo'], 'Redis', 'Cassandra', 'DynamoDB', 'Elasticsearch', 'OpenSearch', 'Kafka',
    'RabbitMQ', ['SQS'], 'Snowflake', 'BigQuery', 'Redshift', 'Databricks', ['Spark', 'Apache Spark', 'PySpark'], 'Hadoop', 'Airflow', 'dbt', 'Flink',
    'pandas', 'NumPy', 'Polars', 'Tableau', ['Power BI', 'PowerBI'], 'Looker', ['ETL', 'ELT'], ['data pipelines', 'data pipeline'], ['data warehouse', 'data warehousing'],
    'ClickHouse', 'Neo4j', 'Prisma', ['ORM'], ['NoSQL'], 'Excel'
  ]),
  ...S('ai', [
    ['machine learning', 'ML'], ['deep learning'], ['PyTorch'], ['TensorFlow'], 'Keras', ['scikit-learn', 'sklearn'], ['LLM', 'LLMs', 'large language models'],
    ['RAG', 'retrieval-augmented generation'], ['embeddings'], ['vector database', 'vector databases', 'vector DB'], ['prompt engineering'], ['fine-tuning', 'fine tuning'],
    ['NLP', 'natural language processing'], ['computer vision'], 'LangChain', 'LlamaIndex', ['Hugging Face', 'HuggingFace'], ['OpenAI'], ['Anthropic'],
    ['MLOps'], ['agents', 'AI agents'], ['generative AI', 'GenAI'], 'XGBoost', ['evals', 'evaluation'], 'Jupyter', 'CUDA'
  ]),
  ...S('tool', [
    'Git', 'GitHub', 'Jira', 'Confluence', 'Figma', 'Sketch', 'Notion', 'Postman', 'Xcode', ['Android Studio'], ['VS Code'], 'Bazel', 'Gradle', 'Maven',
    ['npm'], 'Yarn', 'pnpm', 'fastlane', ['TestFlight'], ['App Store'], ['Google Play'], 'Stripe', 'Twilio', 'Salesforce', 'HubSpot', 'Segment', 'Amplitude',
    'Mixpanel', ['Google Analytics', 'GA4'], 'Webflow', 'WordPress', 'Shopify',
    'Zustand'
  ]),
  ...S('practice', [
    ['microservices', 'microservice'], ['distributed systems'], ['system design'], ['API design'], ['event-driven', 'event driven'], ['TDD', 'test-driven development'],
    ['unit testing', 'unit tests'], ['integration testing', 'integration tests'], ['code review', 'code reviews'], ['Agile'], ['Scrum'], ['Kanban'],
    ['DevOps'], ['SRE', 'site reliability'], ['observability'], ['monitoring'], ['incident response', 'on-call'], ['security'], ['OAuth', 'OAuth2'], ['SSO'],
    ['accessibility', 'a11y', 'WCAG'], ['performance optimization', 'performance tuning'], ['caching'], ['scalability', 'scalable'], ['high availability'],
    ['A/B testing', 'A/B tests', 'A/B test', 'experimentation'], ['data modeling'], ['design systems', 'design system'], ['responsive design', 'responsive interfaces', 'responsive layouts'], ['SEO'], ['mobile development'],
    ['object-oriented programming', 'OOP'], ['functional programming'], ['data structures'], ['algorithms'], ['concurrency', 'multithreading'],
    ['mentoring', 'mentorship'], ['technical leadership'], ['stakeholder management'], ['cross-functional'], ['product management'], ['user research'],
    ['UX', 'user experience'], ['UI design'], ['prototyping'], ['documentation'], ['communication'], ['state management'], ['end-to-end testing', 'end-to-end tests', 'E2E tests', 'E2E testing']
  ]),
  // Outside engineering. Kept apart, so the score doesn't count them as technologies.
  ...S('field', [
    'Google Ads', ['Meta Ads', 'Facebook Ads'], 'LinkedIn Ads', 'Marketo', 'Mailchimp', 'Klaviyo', 'Semrush', 'Ahrefs', ['Google Tag Manager', 'GTM'], 'Canva', 'Photoshop', 'Illustrator', 'InDesign', 'Premiere Pro',
    'Zendesk', 'Intercom', 'Asana', 'Trello', ['Monday.com'], 'Airtable', 'Zapier', 'Miro', 'QuickBooks', 'Xero', 'NetSuite', 'SAP', 'Workday', 'PowerPoint', ['Google Sheets'], 'AutoCAD', 'SolidWorks', 'Revit',
    ['product strategy'], ['product discovery'], ['roadmap', 'roadmaps', 'roadmapping'], ['OKRs', 'OKR'], ['KPIs', 'KPI'], ['PRDs', 'PRD'], ['go-to-market', 'GTM strategy'], ['project management'], ['program management'], ['change management'], ['process improvement'], ['risk management'],
    ['copywriting'], ['content strategy'], ['content marketing'], ['email marketing', 'email campaigns'], ['paid acquisition', 'paid media', 'PPC'], ['lifecycle marketing'], ['marketing automation'], ['social media'], ['brand strategy'], ['market research'], ['lead generation'], ['landing pages', 'landing page'],
    ['account management'], ['business development'], ['negotiation'], ['forecasting'], ['budgeting', 'budget management'], ['financial modeling'], ['financial reporting'], ['accounts payable'], ['accounts receivable'], ['reconciliation', 'reconciliations'], ['auditing'], ['payroll'], ['procurement'], ['inventory management'], ['logistics'],
    ['recruiting'], ['onboarding'], ['employee relations'], ['performance management'], ['customer service'], ['customer success'],
    ['triage'], ['IV therapy'], ['medication administration'], ['patient education'], ['infection control'], ['wound care'], ['patient care'], ['electronic health records', 'EHR', 'EMR'], ['care planning', 'care plans'],
    ['lesson planning', 'lesson plans'], ['curriculum development', 'curriculum design'], ['classroom management'],
    ['statistical analysis', 'statistical significance'], ['dashboards', 'dashboard'], ['fraud prevention']
  ])
]

export interface Keyword {
  name: string
  kind: KeywordKind
  required: boolean
  mentions: number
  alternatives?: string[]
  /** Acronyms such as ICU or QTS match case-sensitively, so “SEND” is not “send”. */
  exact?: boolean
}

export interface KeywordMatch extends Keyword {
  found: boolean
  hits: number
  coveredBy?: string
}

export interface JobMatch {
  keywords: KeywordMatch[]
  score: number
  years: string[]
}

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Context that turns a tech name into an ordinary phrase: "Go-to-market", "Series C",
 *  "C-suite", "Phoenix, AZ", "Spring 2026 internship". */
const NOT: Record<string, [before: string, after: string]> = {
  Go: ['', '(?![\\s-]+to[\\s-]+market)'],
  C: ['(?<!Series\\s)(?<!Grade\\s)', '(?!-)'],
  R: ['', '(?!-)'],
  Excel: ['', '(?!\\s+(?:in|at|as)\\b)'],
  Phoenix: ['', '(?!,?\\s+(?:AZ|Arizona)\\b)'],
  Spring: ['', '(?!\\s+(?:(?:19|20)\\d\\d|semester|term|internship|break|quarter)\\b)']
}

function pattern(term: string): RegExp {
  const [before, after] = NOT[term] ?? ['', '']
  return new RegExp(`(?<![\\w+#.&])${before}${escapeRe(term).replace(/\\ /g, '[\\s-]+').replace(/ /g, '[\\s-]+')}(?![\\w+#&]|\\.\\w)${after}`, 'gi')
}

function compiled(term: string): RegExp {
  const p = pattern(term)
  return term.length <= 2 || ['Go', 'R', 'C', 'Swift', 'Spark', 'Excel', 'Shell', 'Node', 'Compose', 'Solid', 'Bun', 'Express', 'Spring', 'Phoenix', 'Gin', 'Remix', 'Astro', 'Unity', 'Segment', 'agents', 'evaluation', 'security', 'monitoring', 'communication', 'documentation', 'caching', 'prototyping'].includes(term)
    ? new RegExp(p.source, 'g')
    : p
}

const MATCHERS = SKILLS.map((s) => ({ skill: s, longest: Math.max(...[s.name, ...(s.aliases ?? [])].map((a) => a.length)), res: [s.name, ...(s.aliases ?? [])].map(compiled) })).sort(
  (a, b) => b.longest - a.longest
)

function count(text: string, res: RegExp[]): number {
  let n = 0
  for (const re of res) n += text.match(re)?.length ?? 0
  return n
}

interface Spot {
  name: string
  at: number
  end: number
}

/** Every skill named in a text, and where. */
function skillSpots(text: string): Spot[] {
  const out: Spot[] = []
  let rest = text
  for (const { skill, res } of MATCHERS)
    for (const re of res)
      rest = rest.replace(re, (m, at: number) => {
        out.push({ name: skill.name, at, end: at + m.length })
        return ' '.repeat(m.length)
      })
  return out
}

function tally(spots: Spot[]): Map<string, number> {
  const out = new Map<string, number>()
  for (const { name } of spots) out.set(name, (out.get(name) ?? 0) + 1)
  return out
}
const countSkills = (text: string): Map<string, number> => tally(skillSpots(text))

/** Skills a line offers as a choice: "Go or Java", "AWS, GCP, or Azure", "React/Vue". Skills it
 *  only lists ("AWS, Docker and CI/CD") are each asked for. */
function choices(text: string, spots: Spot[]): string[][] {
  const out: string[][] = []
  let run: string[] = []
  let choice = false
  const close = (): void => {
    if (choice && run.length > 1) out.push(run)
    run = []
    choice = false
  }
  const sorted = [...spots].sort((a, b) => a.at - b.at)
  sorted.forEach((s, i) => {
    const between = i ? text.slice(sorted[i - 1].end, s.at) : ''
    const or = /^\s*\/\s*$/.test(between) || (between.length < 40 && /\bor\b/i.test(between) && !/\band\b|[.;]/i.test(between))
    // A comma goes on with the list, unless the choice was already made: "Go or Java, Docker".
    if (i && !or && (choice || !/^\s*,\s*$/.test(between))) close()
    if (or) choice = true
    run.push(s.name)
  })
  close()
  return out
}

const NICE = /nice[\s-]to[\s-]have|preferred|bonus|a plus|plus if|ideally|desirable|good to have|great if|extra credit/i
const REQUIRED_HEAD = /requirements|qualifications|must[\s-]have|what you('|’)ll need|you have|you bring|about you|skills|experience|responsibilities|what you('|’)ll do/i
const NICE_HEAD = /nice[\s-]to[\s-]have|preferred|bonus|bonus points|good to have|extra|plus/i
/** Without a colon it has to start like a heading: "BSN preferred" is a requirement of its own. */
const BARE_NICE = /^(?:#+\s*)?(?:nice[\s-]to[\s-]have|preferred|bonus|good to have|extra credit|(?:it['’]s )?a? ?plus\b)/i
// Perks and boilerplate say nothing about the skills wanted.
const SKIP_HEAD = /benefits|perks|what we offer|compensation|salary|about us|who we are|equal opportunity|eeo/i

/** A heading in the middle of a line: posts copied from some sites arrive as one long paragraph. */
const INLINE_HEAD = /([.;!?])[ \t]+(?=(?:nice[\s-]to[\s-]haves?|good to have|preferred(?: qualifications| skills)?|bonus(?: points)?|minimum qualifications|requirements|qualifications|must[\s-]haves?|responsibilities|benefits|perks)\s*:)/gi

function tagLines(jd: string): { text: string; nice: boolean }[] {
  let section: 'req' | 'nice' | 'skip' = 'req'
  return jd.replace(INLINE_HEAD, '$1\n').split(/\r?\n/).flatMap((raw) => {
    const line = raw.trim()
    const isHeading = line.length > 0 && line.length < 60 && !/[.;]$/.test(line) && (line.endsWith(':') || /^#+\s|^[A-Z][^a-z]*$/.test(line) || (REQUIRED_HEAD.test(line) && !/\b(?:with|in|of)\b/i.test(line)) || BARE_NICE.test(line) || SKIP_HEAD.test(line)) && !/^[-•*]/.test(line)
    if (isHeading) {
      if (SKIP_HEAD.test(line)) section = 'skip'
      else if (line.endsWith(':') ? NICE_HEAD.test(line) : BARE_NICE.test(line)) section = 'nice'
      else if (REQUIRED_HEAD.test(line)) section = 'req'
    }
    if (section === 'skip') return []
    // "BLS required; PALS preferred", "5+ years in marketing, ideally B2B": the hint goes with its own clause.
    return line.split(/(?<=[a-z0-9)][.;!?])\s+|,\s+(?=(?:ideally|preferably)\b)/i).map((text) => ({ text, nice: section === 'nice' || NICE.test(text) }))
  })
}

const STOP = new Set(
  ('a about above across after again against all also an and any are as at be because been before being below between both but by can could did do does doing ' +
    'down during each few for from further had has have having he her here hers him his how i if in into is it its itself just me more most my no nor not of off on once ' +
    'only or other our ours out over own same she should so some such than that the their theirs them then there these they this those through to too under until up ' +
    'very was we were what when where which while who whom why will with would you your yours work working team teams role company help build building across ' +
    'experience years year strong ability skills knowledge understanding including etc using use new well great good like join looking candidate candidates ' +
    'responsibilities requirements qualifications preferred required plus must nice bonus ideal ideally opportunity benefits salary equal employer apply ' +
    'within environment based job position people support world business products product customers customer users user time high best part make ' +
    'data department hospital shift shifts manager managers engineer engineers analyst week weeks hour hours month months day days ago applicants location company across ' +
    'health insurance dental vision medical equity remote hybrid onsite office paid leave parental pto 401k holidays perks').split(' ')
)

// Capitals that are places, time, or shouting rather than a requirement.
const NOT_ACRONYM = new Set(
  'US USA UK EU UAE NYC SF LA DC EST PST CET GMT UTC AM PM OK ASAP FAQ EEO EOE HR CEO CTO CFO COO VP FTE PTO TBD NA OR AND THE FOR WE YOU CV'.split(' ')
)

// A job title's seniority is not a skill: "senior backend" is a fragment of "Senior Backend Engineer".
const SENIORITY = new Set('senior junior lead staff principal mid entry level head chief associate intern sr jr'.split(' '))
// Traits every posting asks for; writing "excellent communication" into a resume adds nothing.
const SOFT = new Set(['communication'])

/** Credentials a resume often spells out: "RN" is met by "Registered Nurse". */
const SPELLED: Record<string, string> = {
  RN: 'registered nurse', LPN: 'licensed practical nurse', NP: 'nurse practitioner', BSN: 'bachelor of science in nursing',
  MSN: 'master of science in nursing', DNP: 'doctor of nursing practice', BLS: 'basic life support', ACLS: 'advanced cardiovascular life support',
  PALS: 'pediatric advanced life support', CEN: 'certified emergency nurse', CNA: 'certified nursing assistant',
  CPA: 'certified public accountant', CFA: 'chartered financial analyst', PMP: 'project management professional', MBA: 'master of business administration',
  CSCP: 'certified supply chain professional', SHRM: 'society for human resource management', PE: 'professional engineer',
  EMT: 'emergency medical technician', LCSW: 'licensed clinical social worker', PHR: 'professional in human resources'
}

/** A term and its singular or plural: "payments" finds "payment". */
function termPattern(term: string): RegExp {
  const words = term.split(/\s+/).map((w) => {
    const base = /[^s]s$/i.test(w) && w.length > 3 ? w.slice(0, -1) : w
    return `${escapeRe(base)}(?:s|es)?`
  })
  return new RegExp(`(?<![\\w+#.&])${words.join('[\\s-]+')}(?![\\w+#&]|\\.\\w)`, 'gi')
}

const STATE = new Set('AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC'.split(' '))

function otherTerms(lines: { text: string; nice: boolean }[], known: Set<string>, company: string): Keyword[] {
  const employer = new Set(company.toLowerCase().split(/[^a-z0-9'-]+/).filter(Boolean))
  const counts = new Map<string, { n: number; nice: boolean; display: string }>()
  const add = (k: string, display: string, nice: boolean): void => {
    const c = counts.get(k)
    if (c) {
      c.n++
      c.nice &&= nice
    } else counts.set(k, { n: 1, nice, display })
  }
  for (const { text, nice } of lines) {
    const words = text.match(/[A-Za-z][A-Za-z0-9'-]+/g) ?? []
    for (let i = 0; i < words.length; i++) {
      const w = words[i].toLowerCase().replace(/'s$/, '')
      if (STOP.has(w) || w.length < 4 || SENIORITY.has(w) || employer.has(w) || /['’](?:re|ll|ve|t|d|m)$/.test(w)) continue
      add(w, words[i].replace(/'s$/, ''), nice)
      const next = words[i + 1]?.toLowerCase()
      if (next && !STOP.has(next) && !SENIORITY.has(next) && !employer.has(next) && next.length >= 3) add(`${w} ${next}`, `${words[i]} ${words[i + 1]}`, nice)
    }
  }
  const out: Keyword[] = []
  // Acronyms (ICU, ACLS, QTS, CPA) name licences, units and qualifications. Short
  // postings say them once, so one mention is enough.
  const acronyms = new Map<string, { n: number; nice: boolean }>()
  for (const { text, nice } of lines)
    // Acronyms side by side name one thing: "PCI DSS", not "PCI" and "DSS".
    for (const a of text.match(/(?<![\w-])[A-Z][A-Z0-9]{1,5}(?:[ -][A-Z][A-Z0-9]{1,5})*(?![\w-])/g) ?? []) {
      if (/^I{2,3}$/.test(a) || (STATE.has(a) && new RegExp(`[a-z],\\s*${a}\\b`).test(text))) continue
      if (!/[A-Z].*[A-Z]/.test(a) || employer.has(a.toLowerCase()) || STOP.has(a.toLowerCase()) || NOT_ACRONYM.has(a) || known.has(a.toLowerCase())) continue
      const c = acronyms.get(a)
      if (c) {
        c.n++
        c.nice &&= nice
      } else acronyms.set(a, { n: 1, nice })
    }
  for (const [a, v] of acronyms) out.push({ name: a, kind: 'term', required: !v.nice, mentions: v.n, exact: true })
  for (const [k, v] of counts) {
    if (v.n < 2 || known.has(k)) continue
    if (!k.includes(' ') && [...counts].some(([p, pv]) => p.includes(' ') && p.split(' ').includes(k) && pv.n >= v.n && pv.n >= 2)) continue
    out.push({ name: v.display.toLowerCase() === v.display ? v.display : k, kind: 'term', required: !v.nice, mentions: v.n })
  }
  return out.sort((a, b) => Number(!!b.exact) - Number(!!a.exact) || b.mentions - a.mentions).slice(0, 12)
}

export function extractKeywords(jd: string): Keyword[] {
  const lines = tagLines(jd)
  const found: Keyword[] = []
  const known = new Set<string>()
  const spots = lines.map((l) => skillSpots(l.text))
  const perLine = spots.map(tally)
  for (const { skill } of MATCHERS) {
    let mentions = 0
    let required = false
    lines.forEach((l, i) => {
      const n = perLine[i].get(skill.name) ?? 0
      if (n) {
        mentions += n
        if (!l.nice) required = true
      }
    })
    if (mentions) {
      if (!SOFT.has(skill.name)) found.push({ name: skill.name, kind: skill.kind, required, mentions })
      for (const n of [skill.name, ...(skill.aliases ?? [])]) known.add(n.toLowerCase())
    }
  }
  lines.forEach((l, i) => {
    for (const names of choices(l.text, spots[i])) for (const k of found) if (names.includes(k.name)) k.alternatives = [...new Set([...(k.alternatives ?? []), ...names.filter((n) => n !== k.name)])]
  })
  const raw = otherTerms(lines, known, readPost(jd).company).filter((t) => !found.some((f) => f.name.toLowerCase().includes(t.name.toLowerCase())))
  // "Supply Chain Analyst" gives "supply chain" and "chain analyst"; the second is a fragment.
  const names = [...found, ...raw].map((k) => k.name.toLowerCase())
  const terms = raw.filter((t) => {
    const [first, second] = t.name.toLowerCase().split(' ')
    return !second || !names.some((n) => n !== t.name.toLowerCase() && n.endsWith(` ${first}`))
  })
  return [...found, ...terms].sort((a, b) => Number(b.required) - Number(a.required) || b.mentions - a.mentions)
}

export function resumeText(doc: ResumeDoc): string {
  const b = doc.data.basics
  const parts = [b.name, b.headline, b.location, ...b.links.map((l) => `${l.label} ${l.url}`)]
  for (const s of doc.data.sections) {
    parts.push(s.title)
    if (s.kind === 'text') parts.push(s.body)
    if (s.kind === 'entries') for (const e of s.items) parts.push(e.title, e.subtitle, e.location, e.urlLabel, ...e.bullets)
    if (s.kind === 'skills') for (const r of s.items) parts.push(r.label, r.value)
    if (s.kind === 'list') for (const l of s.items) parts.push(l.text)
  }
  return parts.join('\n').replace(/\*\*|\*|\[([^\]]*)\]\([^)]*\)/g, '$1')
}

export function texText(tex: string): string {
  const body = tex.includes('\\begin{document}') ? tex.slice(tex.indexOf('\\begin{document}')) : tex
  return body
    .replace(/(?<!\\)%.*$/gm, '')
    .replace(/\\(?:href|url)\{[^}]*\}/g, ' ')
    .replace(/\\[a-zA-Z@]+\*?(\[[^\]]*\])?/g, ' ')
    .replace(/[{}$&~^_]/g, ' ')
    .replace(/\\([#%&_$])/g, '$1')
}

export function matchJob(jd: string, resume: string): JobMatch {
  const inResume = countSkills(resume)
  const keywords = extractKeywords(jd).map((k): KeywordMatch => {
    const spelled = k.exact ? k.name.split(/[ -]/).map((a) => SPELLED[a]).filter(Boolean) : []
    const hits = k.exact
      ? count(resume, [new RegExp(pattern(k.name).source.replace(/ /g, '[\\s-]'), 'g'), ...spelled.map((t) => pattern(t))]) : k.kind === 'term' ? count(resume, [termPattern(k.name)]) : (inResume.get(k.name) ?? 0)
    return { ...k, found: hits > 0, hits }
  })
  for (const k of keywords)
    if (!k.found && k.alternatives) {
      const alt = keywords.find((o) => o.found && k.alternatives!.includes(o.name))
      if (alt) k.coveredBy = alt.name
    }
  const weight = (k: Keyword): number => (k.kind === 'term' ? 0.5 : 1) * (k.required ? 2 : 1)
  const total = keywords.reduce((s, k) => s + weight(k), 0)
  const got = keywords.reduce((s, k) => s + (k.found || k.coveredBy ? weight(k) : 0), 0)
  const years = [...new Set(jd.match(/\b\d+\+?\s*(?:-\s*\d+\s*)?years?\b/gi) ?? [])]
  return { keywords, score: total ? Math.round((got / total) * 100) : 0, years }
}
