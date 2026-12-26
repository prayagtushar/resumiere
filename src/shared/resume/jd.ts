import { JOB_WORD, readPost } from './job'
import type { ResumeData, ResumeDoc } from './types'

/** A post may say "constructor", which every object answers to. */
const own = <T>(table: Record<string, T>, key: string): T | undefined => (Object.hasOwn(table, key) ? table[key] : undefined)

export type KeywordKind = 'language' | 'framework' | 'cloud' | 'data' | 'tool' | 'practice' | 'ai' | 'field' | 'term'

interface Skill {
  name: string
  kind: KeywordKind
  aliases?: string[]
}

const S = (kind: KeywordKind, list: (string | [string, ...string[]])[]): Skill[] =>
  list.map((x) => (Array.isArray(x) ? { name: x[0], kind, aliases: x.slice(1) } : { name: x, kind }))

/** Everyday work, a line each: the name, then other ways people write it. A * stands for up to five words, a # for a number. */
const EVERYDAY = `
  Google Ads: AdWords
  Meta Ads: Facebook Ads
  LinkedIn Ads
  Marketo
  Mailchimp
  Klaviyo
  Hootsuite
  Semrush
  Ahrefs
  Google Tag Manager: GTM
  Canva
  Adobe Creative Suite: Adobe Creative Cloud, Creative Cloud, Adobe Suite
  Photoshop
  Illustrator
  InDesign
  Premiere Pro: Adobe Premiere
  After Effects
  Final Cut Pro
  typography
  print production: press checks, prepress, pre-press
  packaging design: packaging
  Zendesk
  Freshdesk
  Intercom
  Asana
  Trello
  Monday.com
  Airtable
  Zapier
  Miro
  QuickBooks
  Xero
  Sage
  NetSuite
  SAP
  Workday
  ADP
  Microsoft Office: MS Office, Office 365, Microsoft 365, Office suite, Microsoft Suite
  Word: Microsoft Word, MS Word
  PowerPoint
  Outlook: Microsoft Outlook, MS Outlook
  Microsoft Teams: MS Teams, Teams
  Microsoft Access: MS Access
  Microsoft Project: MS Project
  Visio
  SharePoint
  Google Workspace: G Suite, GSuite, Google Suite, Google Docs, Google Drive
  Google Sheets
  Google Classroom
  Zoom
  Slack
  Concur: SAP Concur
  DocuSign
  AutoCAD
  Civil 3D: AutoCAD Civil 3D
  Revit
  SolidWorks
  SketchUp
  Bluebeam: Bluebeam Revu
  Procore
  Primavera P6: Primavera
  GIS: ArcGIS, QGIS
  HEC-RAS
  SWMM
  StormCAD
  Epic: Epic charting, Epic EHR, Epic EMR
  Cerner
  Meditech
  Spanish
  French
  German
  Portuguese
  Mandarin: Mandarin Chinese
  Cantonese
  Arabic
  Hindi
  Italian
  Japanese
  Korean
  Russian
  Vietnamese
  Tagalog
  Polish
  American Sign Language: ASL
  product strategy
  product discovery
  roadmap: roadmaps, roadmapping
  OKRs: OKR
  KPIs: KPI
  PRDs: PRD
  go-to-market: GTM strategy
  project management
  program management
  change management
  process improvement: process improvements, continuous improvement, improve processes, improved processes
  risk management
  risk assessment: risk assessments
  quality control: quality checks, quality inspection, quality inspections
  quality assurance
  compliance: regulatory compliance
  root cause analysis
  data analysis: analyze data, analyse data, analyzed data, analysed data, data analytics
  statistical analysis: statistical significance
  dashboards: dashboard
  fraud prevention
  copywriting: write copy, writing copy
  proofreading: proofread, copy editing, copyediting
  content strategy
  content marketing
  content creation: create content, creating content, created content, content development, social media content
  email marketing: email campaigns, email campaign, newsletters, newsletter
  paid acquisition: paid media, PPC
  lifecycle marketing
  marketing automation
  marketing campaigns: campaign management, campaign performance, campaigns
  social media: social media management, social media marketing, Instagram, Facebook, TikTok
  brand strategy
  brand management: brand guidelines, brand awareness, branding
  market research
  lead generation: generate leads, generated leads, qualified leads
  landing pages: landing page
  graphic design: flyers, brochures
  video editing: edit videos, edited videos
  photography
  public relations: media relations
  press releases: press release
  event planning: event coordination, event management, plan * events, planned * events, planning * events, coordinate * events, coordinated * events, organize * events, organized * events, organise * events, organised * events
  trade shows: trade show, tradeshows
  fundraising
  grant writing: grant proposals
  public speaking
  account management
  business development
  prospecting
  cold calling: cold calls, cold called
  sales goals: sales targets, sales target, sales goal, sales quota, sales quotas, sales plan, quota, quotas
  territory management: sales territory
  sales pipeline: pipeline management
  B2B
  LinkedIn Sales Navigator: Sales Navigator
  CRM: CRM software, customer relationship management
  customer retention: client retention
  contract negotiation: contract negotiations, negotiate * contracts, negotiated * contracts
  negotiation: negotiations
  client relationships: customer relationships, client relations, relationship building, relationship management
  product demonstrations: product demos, demos
  retail: retail management, retail sales
  merchandising: visual merchandising, merchandise displays, floor displays, floor sets, planograms
  loss prevention: shrink, shrinkage, asset protection
  point of sale: POS, POS systems, POS system, cash register, cash registers
  cash handling: cash management, handle cash, handled cash, handling cash, bank deposits, balance registers, balanced registers
  upselling: upsell, upsold, cross-selling, cross-sell, add-on sales
  store operations: store opening, opening and closing duties, opening and closing procedures, open and close the store, opened and closed the store, opening and closing the store
  food safety: food hygiene, ServSafe, HACCP
  food preparation: food prep, knife skills
  stock rotation: rotate stock, FIFO
  bartending
  housekeeping
  cleaning: sanitizing, janitorial, sanitation
  scheduling: weekly schedules, weekly schedule, staff schedules, work schedules, employee schedules, staff rota, weekly rota, rotas, rostering
  project scheduling: project schedules, project schedule, construction schedules
  staff training: train new, trained new, training new, trained #, train * associates, train * staff, trained * staff, training * staff, trained * associates, train * team, trained * team, training and development
  coaching: coach, coached
  team leadership: team management, people management, lead * team, led * team, leading * team, lead * crew, lead #, led #, manage * team, managed * team, managing * team, supervise, supervised, supervising, staff supervision
  performance management: performance reviews, performance review
  recruiting: recruitment, recruit, recruited, talent acquisition, hire * train, hire and onboard, hired * trained, screen applicants, screen candidates, screened applicants, screened candidates
  onboarding: onboard, onboarded, new hire orientation
  employee relations: labor relations
  benefits administration: benefits enrollment, open enrollment, administer * benefits, administered * benefits
  HRIS
  customer service: customer support, customer care, guest service, guest services, client service
  customer satisfaction: CSAT, satisfaction score, satisfaction scores
  customer success
  conflict resolution: de-escalation, complaints, customer concerns, guest concerns
  live chat: chat support, chats
  help desk: service desk, ticketing, ticketing system, support tickets, tickets
  technical support: tech support, IT support
  troubleshooting: troubleshoot, troubleshot
  knowledge base: help center, help centre, help articles
  call center: call centre, contact center, contact centre, inbound calls, outbound calls
  SaaS
  budgeting: budget management, budgets, budget
  forecasting: forecasts, forecast
  financial modeling: financial modelling, financial models, financial model
  financial reporting: financial reports
  financial analysis
  financial statements
  general ledger: GL
  journal entries: journal entry
  month-end close: month-end, monthly close, month-end closing, close * books, closing * books, closed * books, year-end close
  reconciliation: reconciliations, reconcile, reconciled, reconciles, reconciling
  accounts payable: AP
  accounts receivable: AR
  invoicing: invoices, invoice processing
  billing
  bookkeeping
  payroll
  fixed assets: fixed asset
  depreciation
  accruals
  variance analysis: variances, variance
  tax preparation: tax returns, tax return, sales tax, use tax
  auditing: audit, audits, auditors
  internal controls
  GAAP: U.S. GAAP
  IFRS
  ERP: ERP system, ERP systems
  pivot tables: pivot table, PivotTables
  VLOOKUP: XLOOKUP
  valuation: valuations
  due diligence
  underwriting
  procurement: purchasing, sourcing
  vendor management: manage vendors, managing vendors, vendor relationships, supplier relationships
  contract management
  inventory management: inventory control, inventory, stock control
  cycle counts: cycle count, cycle counting, inventory counts, stocktakes, stocktaking
  logistics
  supply chain: supply chain management
  warehouse
  forklift: forklifts, fork lift
  reach truck
  pallet jack: pallet jacks
  RF scanners: RF scanner, RF scanning, RF guns, RF gun, RF
  warehouse management system: warehouse management systems, WMS
  order picking: picking, pickers, order fulfillment, order fulfilment
  packing: packers
  shipping and receiving: shipping & receiving, shipping/receiving, receiving and shipping, goods in
  loading and unloading: load and unload, loaded * trucks, unloaded * trucks, unload trucks, load trucks
  bills of lading: bill of lading, BOL, BOLs
  route planning
  dispatching: dispatch
  5S
  SOPs: SOP, standard operating procedures
  lean manufacturing: Six Sigma, Lean Six Sigma
  OSHA: OSHA 10, OSHA 30
  workplace safety: health and safety, safety rules, safety procedures, safety policies, safety standards, safety regulations, safety compliance, safety protocols
  preventive maintenance: preventative maintenance
  power tools: hand tools
  blueprint reading: blueprints, read blueprints
  welding
  plumbing
  carpentry
  electrical work: electrical wiring
  HVAC
  land development: site development, site design
  stormwater: storm water, storm sewer, storm sewers
  drainage: drainage plans, drainage reports
  grading plans: site grading, grading and drainage
  erosion control: SWPPP, SWPPPs, stormwater pollution prevention
  hydrology: hydrologic
  hydraulics: hydraulic calculations
  surveying: topographic surveys, topographic survey, land surveying
  permitting: permits, permit applications
  cost estimating: cost estimates, cost estimate, cost estimation
  quantity takeoffs: takeoffs, quantity take-offs
  RFIs: RFI
  submittals
  change orders: change order
  construction administration
  construction management
  site inspections: site visits, site inspection, field inspections
  structural design: structural analysis
  technical writing: technical documentation, technical reports
  patient care: care for * patients, cared for * patients, caring for * patients, care of patients
  patient assessment: head-to-toe assessments, assess patients, assessed patients, physical assessments
  patient education: educate patients, educates patients, educated patients, teach patients, taught patients, patient teaching
  medication administration: administer * medications, administers * medications, administered * medications, administering * medications, give medications, gave medications, medication pass
  IV therapy: IV, IVs, IV insertion
  vital signs: vitals
  telemetry: cardiac monitoring, cardiac monitors, cardiac rhythms
  med-surg: medical-surgical
  acute care
  critical care: intensive care
  emergency department: emergency room, emergency care, emergency medicine
  triage
  infection control: infection prevention
  wound care
  care planning: care plans, care plan
  discharge planning: discharge instructions, discharge teaching
  fall prevention
  rapid response
  phlebotomy: blood draws, venipuncture
  electronic health records: EHR, EMR, electronic medical records
  HIPAA
  CPR
  first aid
  personal care: activities of daily living, ADLs, washing * dressing, bathing
  dementia care: dementia
  mental health
  case management: caseload
  crisis intervention
  treatment planning: treatment plans, treatment plan
  counseling: counselling, group therapy, individual therapy
  trauma-informed care
  medical terminology
  medical billing
  medical coding: ICD-10
  precepting: precepts, precepted, preceptor, orient new, oriented new
  lesson planning: lesson plans, lesson plan, plan lessons, planned lessons, plan and deliver, plan * lessons, planned * lessons
  curriculum development: curriculum design, curriculum planning
  classroom management: behaviour management, behavior management
  differentiated instruction: differentiation, adapt lessons, adapt teaching, adaptive teaching, adapted lessons
  assessment and feedback: formative assessment, assess and mark, marking, mark and give feedback
  special education: special educational needs, special needs, IEPs, IEP
  safeguarding: child protection
  academic intervention: plan intervention, small-group intervention, intervention groups
  tutoring: tutored
  form tutor: pastoral care
  parent communication: parent-teacher conferences, parents' evenings, contact with parents, communicate with parents, communicated with parents
  early childhood: early years
  calendar management: calendars, calendar coordination, diary management
  travel arrangements: travel booking, travel planning, travel coordination, arrange * travel, arranged * travel, arranging * travel, book * travel, booked * travel, book * trips, booked * trips, itineraries
  expense reports: expense report, expense reporting, expenses
  meeting minutes: take minutes, took minutes, taking minutes, minute taking
  board meetings: board meeting
  correspondence
  presentations: presentation decks
  data entry
  10-key: ten-key
  typing: WPM, typing speed
  record keeping: recordkeeping, records management, accurate records
  front desk: reception, receptionist, greet visitors, greeted visitors
  answering phones: answer phones, answered phones, answer * calls, answered * calls, screen * calls, screened * calls, phone calls, switchboard
  office management: office administration
  confidentiality: confidential information, confidential, discretion, discreet
  legal research
  litigation
  driver's license: drivers license, driver license, driving licence, driving license
  CDL: commercial driver's license
  hazmat: hazardous materials
`

export const SKILLS: Skill[] = [
  ...S('language', [
    ['JavaScript', 'JS', 'ECMAScript', 'ES6'], ['TypeScript', 'TS'], 'Python', 'Java', ['Go', 'Golang'], 'Rust', ['C++', 'CPP'], ['C#', 'CSharp'], 'C',
    'Kotlin', 'Swift', 'Objective-C', 'Ruby', 'PHP', 'Scala', 'Elixir', 'Erlang', 'Haskell', 'Clojure', 'Dart', 'Lua', 'Perl', 'R',
    'MATLAB', 'Julia', ['Bash', 'shell scripting', 'shell scripts', 'shell script'], 'PowerShell', 'SQL', 'HTML', 'CSS', ['Sass', 'SCSS'], 'Solidity', 'Zig', 'OCaml', 'F#'
  ]),
  ...S('framework', [
    ['React', 'React.js', 'ReactJS'], ['React Native'], ['Next.js', 'NextJS'], ['Vue', 'Vue.js', 'VueJS'], ['Nuxt', 'Nuxt.js'], 'Angular', 'Svelte', 'SvelteKit',
    'Remix', 'Astro', ['Solid', 'SolidJS', 'Solid.js'], ['Node.js', 'Node', 'NodeJS'], 'Deno', 'Bun', ['Express', 'Express.js'], 'NestJS', 'Fastify', 'Django', 'Flask', 'FastAPI',
    ['Ruby on Rails', 'Rails'], ['Spring', 'Spring Boot'], ['.NET', 'dotnet', 'ASP.NET'], 'Laravel', 'Phoenix', 'Gin', 'Actix', 'Axum', 'Tokio',
    'SwiftUI', 'UIKit', ['Jetpack Compose', 'Compose UI'], 'Flutter', 'Electron', 'Tauri', ['Tailwind', 'Tailwind CSS', 'TailwindCSS'], 'Redux', 'GraphQL',
    ['gRPC'], ['REST', 'RESTful', 'REST APIs', 'REST API'], 'WebSockets', 'WebAssembly', ['Three.js'], 'D3', 'jQuery', 'Storybook', 'Webpack', 'Vite',
    'Jest', 'Vitest', 'Cypress', 'Playwright', 'Selenium', 'pytest', 'JUnit', ['Unity'], ['Unreal Engine', 'Unreal']
  ]),
  ...S('cloud', [
    ['AWS', 'Amazon Web Services'], ['GCP', 'Google Cloud', 'Google Cloud Platform'], ['Azure', 'Microsoft Azure'], 'Lambda', ['EC2'], ['S3'], ['ECS'], ['EKS'],
    'CloudFormation', 'Terraform', 'Pulumi', 'Ansible', ['Kubernetes', 'k8s'], 'Docker', 'Helm', 'Istio', 'Serverless', 'Cloudflare', 'Vercel', 'Netlify',
    'Heroku', 'Firebase', 'Supabase', 'Nginx', 'Linux', ['CI/CD', 'CI', 'continuous integration', 'continuous delivery'], ['GitHub Actions'], ['Azure DevOps'], 'Jenkins',
    'CircleCI', 'GitLab', 'ArgoCD', 'Prometheus', 'Grafana', 'Datadog', ['OpenTelemetry', 'OTel'], 'Sentry', 'New Relic', 'Splunk', ['ELK', 'Elastic Stack']
  ]),
  ...S('data', [
    ['PostgreSQL', 'Postgres'], ['SQL Server', 'MSSQL', 'MS SQL'], 'MySQL', 'SQLite', ['MongoDB', 'Mongo'], 'Redis', 'Cassandra', 'DynamoDB', 'Elasticsearch', 'OpenSearch', 'Kafka',
    'RabbitMQ', ['SQS'], 'Snowflake', 'BigQuery', 'Redshift', 'Databricks', ['Spark', 'Apache Spark', 'PySpark'], 'Hadoop', 'Airflow', 'dbt', 'Flink',
    'pandas', 'NumPy', 'Polars', 'Tableau', ['Power BI', 'PowerBI'], 'Looker', ['ETL', 'ELT'], ['data pipelines', 'data pipeline'], ['data warehouse', 'data warehousing'],
    'ClickHouse', 'Neo4j', 'Prisma', ['ORM'], ['NoSQL'], 'Excel'
  ]),
  ...S('ai', [
    ['machine learning', 'ML'], ['deep learning'], ['PyTorch'], ['TensorFlow'], 'Keras', ['scikit-learn', 'sklearn'], ['LLM', 'LLMs', 'large language models'],
    ['RAG', 'retrieval-augmented generation'], ['embeddings'], ['vector database', 'vector databases', 'vector DB'], ['prompt engineering'], ['fine-tuning', 'fine tuning'],
    ['NLP', 'natural language processing'], ['computer vision'], 'LangChain', 'LlamaIndex', ['Hugging Face', 'HuggingFace'], ['OpenAI'], ['Anthropic'],
    ['MLOps'], ['AI agents', 'LLM agents', 'autonomous agents', 'agentic'], ['generative AI', 'GenAI'], 'XGBoost', ['evals', 'LLM evaluation', 'model evaluation'], 'Jupyter', 'CUDA'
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
  ...EVERYDAY.trim().split('\n').map((l): Skill => {
    const [name, ways] = l.trim().split(': ')
    return { name, kind: 'field', aliases: ways?.split(', ') ?? [] }
  })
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
  Go: ['', '(?![\\s-]+(?:to[\\s-]+market|the|above|beyond|live|getter|ahead|further|out|home|back)\\b)'],
  C: ['(?<!(?:Series|Grade|Class|Vitamin|Hepatitis|Type|Section|Part|Level)\\s|\\d/|[A-Z*]-)', '(?!-|\\s+or\\s+(?:above|higher|better))'],
  R: ['', '(?!-)'],
  IV: ['(?<!(?:Level|Type|Phase|Part|Class|Title|Tier|Grade)\\s)', ''],
  Excel: ['', '(?!\\s+(?:in|at|as|under|when)\\b)'],
  Word: ['', '(?!\\s+(?:of|for)\\b)'],
  Express: ['', '(?!\\s+(?:interest|your|their|ideas|written|permission|lane|delivery|shipping|checkout)\\b)'],
  Solid: ['', '(?!\\s+(?!and\\b|or\\b)[A-Za-z])'],
  Segment: ['', '(?!\\s+(?:customers|audiences?|users|lists?|data|the)\\b)'],
  Sketch: ['', '(?!\\s+(?:ideas|concepts|designs|plans|layouts|out)\\b)'],
  Swift: ['', '(?!\\s+(?:response|action|resolution|service|and\\s+accurate)\\b)'],
  Phoenix: ['', '(?!,?\\s+(?:AZ|Arizona)\\b)'],
  Spring: ['', '(?!\\s+(?:(?:19|20)\\d\\d|semester|term|internship|break|quarter|season|into)\\b)'],
  vitals: ['(?<!Web\\s)', ''],
  'safety rules': ['(?<!food\\s)', ''],
  'safety procedures': ['(?<!food\\s)', ''],
  'safety standards': ['(?<!food\\s)', ''],
  'safety regulations': ['(?<!food\\s)', ''],
  Teams: ['(?<=\\b(?:Zoom|Slack|Outlook|Office|SharePoint|PowerPoint|Excel|Word),? (?:and |or |& )?)', '']
}
/** A city or a person's name unless one of its companions is there too. */
const WITH: Record<string, string[]> = { Phoenix: ['Elixir'], Julia: ['Python', 'R', 'MATLAB'] }

/** Ordinary words too, so they count only when written exactly like this. */
const EXACT = new Set(
  (
    'Swift Spark Excel Node Solid Bun Express Spring Phoenix Gin Remix Astro Unity Unreal Segment Rust Dart Julia Flask Rails Flutter Electron Lambda Helm Airflow ' +
    'Sketch Notion Maven Yarn Sentry Storybook Playwright Illustrator Intercom Workday Epic Word Outlook Teams Zoom Slack Concur Sage Polish REST RAG SAP ELK POS ' +
    'security monitoring communication documentation caching prototyping'
  ).split(' ')
)

/** The words of a term: a space or a hyphen between them, * for up to five of any kind, # for a number. */
const spelled = (term: string): string =>
  term
    .split(' ')
    .map((w, i, all) => (w === '*' ? '(?:[^\\s.;:]+\\s+){0,5}' : w === '#' ? '\\d[\\d,]*' : escapeRe(w).replace(/-/g, '[\\s-]?') + (i === all.length - 1 ? '' : all[i + 1] === '*' ? '[\\s,-]+' : '[\\s-]+')))
    .join('')

function pattern(term: string, flags = 'gi'): RegExp {
  const [before, after] = own(NOT, term) ?? ['', '']
  return new RegExp(`(?<![\\w+#.&])${before}${spelled(term)}(?![\\w+#&]|\\.\\w)${after}`, flags)
}

const waysOf = (skill: Skill): { skill: Skill; re: RegExp; size: number }[] =>
  [skill.name, ...(skill.aliases ?? [])].map((w) => ({ skill, re: pattern(w, w.length <= 2 || EXACT.has(w) ? 'g' : 'gi'), size: w.length })).sort((a, b) => b.size - a.size)
const TECH = SKILLS.filter((s) => s.kind !== 'field').flatMap(waysOf).sort((a, b) => b.size - a.size)
const FIELDS = SKILLS.filter((s) => s.kind === 'field').map(waysOf)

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

/** Every skill named in a text, and where; `rest` is the text without them. */
function skillSpots(text: string): { spots: Spot[]; rest: string } {
  const spots: Spot[] = []
  const take = (from: string, { skill, re }: { skill: Skill; re: RegExp }): string =>
    from.replace(re, (m, at: number) => {
      spots.push({ name: skill.name, at, end: at + m.length })
      return '\0'.repeat(m.length)
    })
  // Longest first: "React Native" is not also "React".
  const left = TECH.reduce(take, text.replace(/[’‘]/g, "'"))
  // Everyday phrases may overlap: "hire and onboard" is recruiting and onboarding.
  for (const ways of FIELDS) ways.reduce(take, left)
  const rest = left.split('')
  for (const s of spots) rest.fill('\0', s.at, s.end)
  return { spots: spots.filter((s) => !WITH[s.name] || spots.some((o) => WITH[s.name].includes(o.name))), rest: rest.join('') }
}

function tally(spots: Spot[]): Map<string, number> {
  const out = new Map<string, number>()
  for (const { name } of spots) out.set(name, (out.get(name) ?? 0) + 1)
  return out
}
const countSkills = (text: string): Map<string, number> => tally(skillSpots(text).spots)

/** Languages, tools and platforms a text names: what a technical resume is measured by. */
export function techNamed(text: string): { name: string; kind: KeywordKind }[] {
  const named = countSkills(text)
  return SKILLS.filter((s) => named.has(s.name) && s.kind !== 'field' && s.kind !== 'practice')
}

/** Skills the jobs, projects and summary mention but no list of skills does, the ones named most first. */
export function skillsLeftOut(data: ResumeData): string[] {
  const parts = data.sections.filter((s) => !s.hidden)
  const written = parts.flatMap((s) => (s.kind === 'text' ? [s.body] : s.kind === 'entries' && !/educat|degree|school/i.test(s.title) ? s.items.filter((e) => !e.hidden).flatMap((e) => e.bullets) : []))
  const listed = countSkills(parts.flatMap((s) => (s.kind === 'skills' ? s.items.flatMap((r) => [r.label, r.value]) : s.kind === 'list' ? s.items.map((l) => l.text) : [])).join('\n'))
  const named = countSkills(written.join('\n'))
  // "C" and "Spring" are only what they sound like next to something else a developer uses.
  const word = (s: Skill): boolean => s.kind !== 'field' && s.name !== 'Excel' && (EXACT.has(s.name) || s.name.length < 3)
  const technical = SKILLS.some((s) => (named.has(s.name) || listed.has(s.name)) && /language|framework|cloud|ai/.test(s.kind) && !word(s))
  return SKILLS.filter((s) => named.has(s.name) && !listed.has(s.name) && s.kind !== 'practice' && (technical || !word(s)))
    .sort((a, b) => named.get(b.name)! - named.get(a.name)!)
    .map(({ name }) => (/[A-Z]/.test(name) || name === 'npm' ? name : name[0].toUpperCase() + name.slice(1)))
}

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

/** Naming one of these shows the wider thing as well: a nurse who lists Epic knows electronic records. */
const SHOWN_BY: Record<string, string[]> = {
  JavaScript: ['TypeScript', 'React', 'Angular', 'Vue', 'Node.js'],
  CSS: ['Tailwind', 'Sass'],
  SQL: ['PostgreSQL', 'MySQL', 'SQL Server', 'SQLite'],
  NoSQL: ['MongoDB', 'DynamoDB', 'Cassandra'],
  Git: ['GitHub', 'GitLab', 'GitHub Actions'],
  'CI/CD': ['GitHub Actions', 'Azure DevOps', 'Jenkins', 'CircleCI', 'GitLab'],
  'Microsoft Office': ['Excel', 'Word', 'PowerPoint', 'Outlook'],
  'Adobe Creative Suite': ['Photoshop', 'Illustrator', 'InDesign', 'Premiere Pro'],
  'graphic design': ['Canva', 'Photoshop', 'Illustrator', 'InDesign'],
  CRM: ['Salesforce', 'HubSpot'],
  ERP: ['NetSuite', 'SAP'],
  'help desk': ['Zendesk', 'Freshdesk', 'Intercom'],
  'electronic health records': ['Epic', 'Cerner', 'Meditech'],
  'workplace safety': ['OSHA'],
  ADN: ['BSN', 'MSN'],
  LPN: ['RN'],
  EIT: ['PE']
}

type Part = 'req' | 'nice' | 'skip'

const NICE = /nice[\s-]to[\s-]have|preferred|bonus|\ba plus\b|plus if|ideally|desirable|desired|good to have|great if|extra credit|advantage|an asset/i

const list = (...alternatives: string[]): RegExp => new RegExp(`^(?:${alternatives.join('|')})$`)
const PAY = 'benefits|perks|compensation|remuneration|rewards|salary|pay'
/** Headings over perks, pay, the company and the small print, none of which say what skills are wanted. */
const SKIP_HEAD = list(
  `(?:(?:our|your|the|employee|company|total|other|some|of|key|full-time|and|&|\\/|${PAY}) )*(?:${PAY})(?:,? (?:and|&|\\/|package|range|rate|scale|details|information|summary|include|includes|overview|offered|highlights|culture|equity|more|${PAY}))*`,
  "what(?:'s| is) in it for you|what (?:we|you|we'll|you'll)\\b.*\\b(?:offer|receive|provide|give you|get)",
  "why\\b.*",
  "(?:more )?about (?:us|our\\b.*|the (?:company|organi[sz]ation|school|hospital|firm|business|client|employer|practice|agency|trust|team))|about [\\w&.' -]+ (?:inc|llc|ltd|group|company)",
  'who we are|our (?:story|mission|values|vision|culture|company|purpose|clients?|school|hospital|commitment|people|promise|history)\\b.*',
  '(?:company|organi[sz]ation|business|employer|corporate|agency|firm|school|hospital|client) (?:overview|description|profile|background|information|info|summary|culture|values)|the company|life at .*|meet .*',
  '(?:equal|eeo|eoe)\\b.*|diversity\\b.*|(?:our )?commitment to\\b.*|accommodations?|disclaimers?|legal notice|privacy\\b.*|e-verify\\b.*|notice\\b.*|right to work|background checks?',
  '(?:how to |to )?apply(?: now| today| online)?|(?:the |our )?(?:hiring|interview|interviewing|application|selection|recruitment)(?: and \\w+)? (?:process|instructions|deadline|details)|next steps|contact(?: us| information| details)?|(?:additional|other|further|more|important) (?:information|info|details|notes?)|similar jobs|set alert\\b.*|people also\\b.*',
  'job details|shift and schedule|(?:work )?schedules?|(?:working )?hours|shifts?|job type|employment type|work setting|(?:job |work )?locations?|start date|closing date|deadline|physical\\b.*|work(?:ing)? (?:environment|conditions)|travel(?: requirements)?'
)
const NICE_HEAD = /^(?:(?:some |our |it's |these are )?(?:nice[ -]to[ -]haves?|good to have|great to have|preferred|desirable|desired|bonus|extra credit|extra points|even better|a plus|big plus|plus|pluses|optional|not required|ways to stand out)\b|.*\b(?:nice to have|a plus|bonus points|stand out|set you apart)$)/
/** Without a colon it has to be nothing but a heading: "BSN preferred" is a requirement of its own. */
const BARE_NICE = list(
  "(?:some |our |it's |these are )?(?:nice[ -]to[ -]haves?|good to have|great to have|extra credit|even better(?: if\\b.*)?|a? ?plus(?: if\\b.*)?|pluses|bonus(?: points| skills)?(?: (?:if|for)\\b.*)?|(?:preferred|desirable|desired|bonus|optional)(?: (?:but not required|qualifications?|skills?|experience|requirements?|criteria|education|knowledge|attributes|and|&|\\/))*)|what (?:will|would) (?:make you stand out|set you apart)|ways to stand out"
)
const WORK = 'role|job|position|opportunity|responsibilit(?:y|ies)|duties|functions|tasks|accountabilities|requirements?|qualifications|skills|experience|education|competencies|criteria|knowledge|abilities|credentials|certifications?|licen[sc]es?|licensure|summary|description|overview|purpose|specification|objectives?|expectations|candidate|profile|must[- ]haves?|scope'
const WANT_HEAD = list(
  `(?:(?:the|your|our|this|a|an|full|key|main|primary|core|essential|minimum|basic|required|general|specific|principal|major|daily|technical|professional|ideal|successful|person|about|and|&|\\/|of|for|${WORK}) )*(?:${WORK})(?: (?:and|&|\\/|or|the|required|needed|include|includes|${WORK}))*`,
  "(?:what|who|how) (?:you|we|we're|you'll|you're|the|this|success)\\b.*|(?:you|you'll|you're|we need|we're looking|we are looking|we require|we expect|in this role|as (?:a|an|our)|a (?:typical )?day in|a typical day|day[- ]to[- ]day|your day|responsible for)\\b.*|ideally.*"
)
const BULLET = /^\s*[-–•*·▪◦●○✓✔➢➤]\s*/

/** Which part of the post a line opens, or null when it is no heading. */
function heading(line: string): Part | null {
  if (line.length > 70 || BULLET.test(line) || /[.;,]$/.test(line)) return null
  const colon = line.endsWith(':')
  const t = line.replace(/[’‘]/g, "'").replace(/^[^A-Za-z]+|[^A-Za-z)]+$/g, '').toLowerCase()
  if (!t || t.split(/\s+/).length > 9) return null
  if (SKIP_HEAD.test(t)) return 'skip'
  if (colon ? NICE_HEAD.test(t) : BARE_NICE.test(t)) return 'nice'
  return colon || /^#/.test(line) || WANT_HEAD.test(t) ? 'req' : null
}

/** A heading in the middle of a line: posts copied from some sites arrive as one long paragraph. */
const INLINE_HEAD = /([.;!?])[ \t]+(?=(?:nice[\s-]to[\s-]haves?|good to have|preferred(?: qualifications| skills)?|bonus(?: points)?|(?:minimum |basic |required )?qualifications|requirements|must[\s-]haves?|(?:key )?responsibilities|duties|benefits|perks|compensation|schedule|pay|salary|location|about us)\s*:)/gi
/** "Pay: $24 an hour", "Location: Reno": facts about the job, on a line of their own. */
const FACT = /^(?:company|employer|organi[sz]ation|location|salary|pay|rate|wage|hours|schedule|shift|job (?:type|id|code|location|number|requisition\b.*)|req(?:uisition)?\b.*|reference|ref|contract(?: type)?|employment type|time type|category|department|division|posted\b.*|(?:start|closing|end|application|interview) dates?|closes|interviews?|deadline|remote|travel|reports to|benefits|perks|compensation|bonus|flsa\b.*|website|contact|email|phone|deadline|industry|seniority level)\b[^:]{0,20}:\s*\S/i
/** The small print, and what the job gives rather than asks for. */
const SMALL_PRINT =
  /equal (?:employment )?opportunit|\bE\.?E\.?O\b|affirmative action|without regard to|regardless of (?:race|age|sex|gender)|\b(?:race|religion|veteran|marital|disability|vaccination) (?:status|,)|protected (?:class|characteristic|veteran)|reasonable (?:accommodation|adjustment)|e-verify|authori[sz]ed to work|(?:right|eligible|eligibility) to work|sponsor\w* (?:a )?visas?|visa sponsor|background (?:check|screen)|drug[- ](?:screen|test|free)|celebrate divers|inclusive (?:environment|workplace|culture)|studies show|encourage(?:d)? (?:you )?to apply|every (?:single )?(?:requirement|qualification)|(?:candidates?|applicants?) (?:will|must) (?:be subject|undergo|need to pass|complete an?\b.*check)|\bDBS\b|401\s?\(?k|403\s?\(?b|pension|paid (?:time off|vacation|leave|holidays|parental|training|lunch)|(?:medical|health|dental|vision)(?:,| and| &) (?:medical|health|dental|vision)|(?:health|dental|medical|life) (?:insurance|coverage|benefits)|\bPTO\b|tuition|stock options|sign[- ]on bonus|(?:quarterly|annual|discretionary|referral|performance) bonus|employee discount|(?:competitive|base|starting) (?:salary|pay|compensation)|salary range|(?:per|an) (?:hour|annum)|\/(?:hr|yr|hour|year)\b|a (?:year|hour) -|[$£€][\d,.]+k? ?(?:-|–|to) ?[$£€]|send (?:us )?(?:your|a) (?:resume|cv|cover)|(?:click|press|tap) (?:the )?.{0,12}apply|how to apply|no (?:agencies|recruiters|phone calls)|principals only|applicants?\b.*\bago|ago\b.*\bapplicants?|reviewing applicants|promoted by|clicked apply|out of 5 stars|^(?:share|save|apply(?: now)?|easy apply|show more.*|show less|report (?:this )?job|.* logo)$/i
/** The company talking about itself. Its trade is not a skill it asks for. */
const ABOUT_THEM = /\bwe\b|^our\b/i
const ABOUT_YOU = /\byou(?:r|'ll|'re|'ve)?\b|experience|\bmust\b|requir|proficien|knowledge|\bskill|able to|familiar|degree|certifi|licen[sc]e/i

interface Line {
  text: string
  nice: boolean
  /** Only a tool named here counts: the sentence is about the company. */
  them: boolean
}

function tagLines(jd: string, company: string): Line[] {
  let part: Part = 'req'
  // "Rosemount Lodge is…" is still about Rosemount Lodge Care Home.
  const own = company && new RegExp(`^${escapeRe(company.split(' ').slice(0, 2).join(' '))}(?![\\w-])`, 'i')
  return jd
    .replace(INLINE_HEAD, '$1\n')
    .replace(/\b[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}\b/g, ' ') // a UK postcode is no acronym
    .split(/\r?\n/)
    .flatMap((raw): Line[] => {
      const line = raw.trim()
      part = heading(line) ?? part
      if (part === 'skip' || FACT.test(line)) return []
      const bullet = BULLET.test(line)
      // "MUST HAVE EXCEL AND BLS": said quietly, Excel is Excel again; credentials keep their capitals.
      const quiet = /[a-z]/.test(line) ? line : line.replace(/[A-Z][A-Z']+/g, (w) => (w in SPELLED ? w : w[0] + w.slice(1).toLowerCase()))
      // "BLS required, PALS preferred", "5+ years in marketing, ideally B2B": the hint goes with its own clause.
      return quiet
        .replace(BULLET, '')
        .split(/(?<=[a-z0-9)][.;!?])\s+|,\s+(?=(?:ideally|preferably)\b)|(?<=\brequired),\s+/i)
        .filter((text) => text && !SMALL_PRINT.test(text))
        .map((text) => ({ text, nice: part === 'nice' || NICE.test(text), them: !bullet && !ABOUT_YOU.test(text) && (ABOUT_THEM.test(text) || (!!own && own.test(text))) }))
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
    'health insurance dental vision medical equity remote hybrid onsite office paid leave parental pto 401k holidays perks ' +
    // Filler of ordinary posts: who, when, how well, and what every job has.
    'patients students pupils children clients guests members families visitors residents staff employees associates colleagues leaders leadership departments community individuals ' +
    'patient student pupil child client guest member family visitor resident employee colleague care caring ' +
    'first second third daily weekly monthly quarterly annual annually minimum maximum least full-time part-time weekend weekends evening evenings night nights morning current ' +
    'excellent proven solid effective effectively successful successfully professional positive friendly passionate motivated organized reliable quickly quality ' +
    'keep take taking make making ensure provide providing prepare handle maintain manage check track assist answer respond meet update write create develop deliver review complete perform teach learn train ' +
    'reports report reporting meetings meeting email emails phone calls questions issues problems needs goals results standards policies procedures process processes projects project ' +
    'related relevant field degree diploma equivalent education school bachelor master high general basic advanced level multiple various different several ' +
    'store location locations nursing teaching accounting marketing engineering finance practice practices service services system systems software tools tool technology website websites content base coverage status place area areas ' +
    'development management communication growth performance success career learning training program programs programme activities materials information details documents schedule ' +
    'social graphic digital regional national global local public private clinical ' +
    'written verbal oral attention detail pressure deadlines deadline fast-paced self-starter player ability willing willingness comfortable able available physical lift stand pounds lbs').split(' ')
)

// Capitals that are places, time, pay, degrees or shouting rather than a requirement.
const NOT_ACRONYM = new Set(
  ('US USA UK EU UAE NYC SF LA DC EST PST CET GMT UTC AM PM OK ASAP FAQ FAQS EEO EOE AA HR CEO CTO CFO COO VP FTE PTO TBD TBC NA OR AND THE FOR WE YOU CV ID ' +
    'LLC INC LTD LLP HQ USD GBP EUR DOE OTE OT ADA COVID CPD ECT ECTS BA BS MA MS BSC MSC AAS GED TV PC PCS GM SDR BDR').split(' ')
)

// A job title's seniority is not a skill: "senior backend" is a fragment of "Senior Backend Engineer".
const SENIORITY = new Set('senior junior lead staff principal mid entry level head chief associate intern sr jr'.split(' '))
// Traits every posting asks for; writing "excellent communication" into a resume adds nothing.
const SOFT = new Set(['communication'])
/** Mean something in a technical post, and everything or nothing in any other. */
const TECH_SENSE = new Set(['monitoring', 'security', 'documentation', 'accessibility', 'caching', 'scalability', 'prototyping'])
/** Asked for only where languages are the subject: "French fries" is a dish. */
const SPOKEN = new Set('Spanish French German Portuguese Mandarin Cantonese Arabic Hindi Italian Japanese Korean Russian Vietnamese Tagalog Polish'.split(' '))
const ON_LANGUAGE = /language|fluen|bilingual|speak|spoken|proficien|native|conversational|written|English/i

/** Credentials a resume often spells out: "RN" is met by "Registered Nurse". */
const SPELLED: Record<string, string> = {
  RN: 'registered nurse', LPN: 'licensed practical nurse', NP: 'nurse practitioner', BSN: 'bachelor of science in nursing', ADN: 'associate degree in nursing',
  MSN: 'master of science in nursing', DNP: 'doctor of nursing practice', BLS: 'basic life support', ACLS: 'advanced cardiovascular life support',
  PALS: 'pediatric advanced life support', CEN: 'certified emergency nurse', CNA: 'certified nursing assistant', ICU: 'intensive care unit',
  CPA: 'certified public accountant', CFA: 'chartered financial analyst', PMP: 'project management professional', MBA: 'master of business administration',
  CSCP: 'certified supply chain professional', SHRM: 'society for human resource management', PE: 'professional engineer', EIT: 'engineer in training',
  EMT: 'emergency medical technician', LCSW: 'licensed clinical social worker', PHR: 'professional in human resources', QTS: 'qualified teacher status',
  SEND: 'special educational needs', EAL: 'english as an additional language', ESL: 'english as a second language', OSHA: 'occupational safety and health'
}

/** A term and its singular or plural: "payments" finds "payment". */
function termPattern(term: string): RegExp {
  const words = term.split(/\s+/).map((w) => {
    const base = /[^s]s$/i.test(w) && w.length > 3 ? w.slice(0, -1) : w
    return `${escapeRe(base)}(?:s|es)?`
  })
  return new RegExp(`(?<![\\w+#.&])${words.join('[\\s-]+')}(?![\\w+#&]|\\.\\w)`, 'gi')
}

const STATE = new Set('AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MI MN MO MT NE NV NH NJ NM NY NC ND OH OK OR RI SC SD TN TX UT VT VA WA WV WI WY DC'.split(' '))

const KNOWN = new Set(SKILLS.flatMap((s) => [s.name, ...(s.aliases ?? [])]).map((n) => n.toLowerCase()))

/** What the lists above don't know: acronyms, and wording the post comes back to. */
function otherTerms(lines: (Line & { rest: string })[], company: string, title: string): Keyword[] {
  const employer = new Set(company.toLowerCase().split(/[^a-z0-9'-]+/).filter(Boolean))
  const inTitle = (w: string): boolean => title.toLowerCase().includes(w.toLowerCase())
  type Seen = Map<string, { n: number; nice: boolean; name: boolean }>
  const seen = (into: Seen, k: string, nice: boolean, name = false): void => {
    const c = into.get(k)
    if (c) {
      c.n++
      c.nice &&= nice
      c.name &&= name
    } else into.set(k, { n: 1, nice, name })
  }
  const acronyms: Seen = new Map()
  const words: Seen = new Map()
  for (const { rest, nice, them } of lines) {
    // Acronyms (ICU, ACLS, QTS, CPA) name licences, units and qualifications; one mention is enough.
    // Side by side they name one thing: "PCI DSS", not "PCI" and "DSS".
    if (!them)
      for (const m of rest.matchAll(/(?<![\w.-])[A-Z][A-Z0-9]{1,5}s?(?:[ -][A-Z][A-Z0-9]{1,5}s?)*(?![\w-]|\.\w)/g)) {
        const a = m[0].replace(/s\b/g, '')
        if (/^I{2,3}$/.test(a) || STATE.has(a)) continue
        if (!/[A-Z].*[A-Z]/.test(a) || employer.has(a.toLowerCase()) || STOP.has(a.toLowerCase()) || KNOWN.has(a.toLowerCase()) || a.split(/[ -]/).every((x) => NOT_ACRONYM.has(x))) continue
        seen(acronyms, a, nice)
      }
    const plain = (w: string | undefined, min: number): boolean => {
      const l = w?.toLowerCase() ?? ''
      return l.length >= min && /^[a-z]/.test(l) && !/^[A-Z0-9-]+$/.test(w!) && !STOP.has(l) && !SENIORITY.has(l) && !employer.has(l) && !/ly$|'(?:re|ll|ve|t|d|m)$/.test(l) && !JOB_WORD.test(l)
    }
    rest.split(/[^A-Za-z0-9'\s-]+/).forEach((phrase, p) => {
      const ws = phrase.trim().split(/\s+/).map((w) => w.replace(/'s$/, ''))
      ws.forEach((w, i) => {
        if (!plain(w, 4) || (them && !inTitle(w))) return
        // The first word of a line is nearly always a verb: "Prepare…", "Assists…".
        if (p || i) seen(words, w.toLowerCase(), nice, /^[A-Z]/.test(w))
        if (plain(ws[i + 1], 3)) seen(words, `${w} ${ws[i + 1]}`.toLowerCase(), nice, /^[A-Z]/.test(w) && /^[A-Z]/.test(ws[i + 1]))
      })
    })
  }
  const out: Keyword[] = [...acronyms].map(([name, v]) => ({ name, kind: 'term', required: !v.nice, mentions: v.n, exact: true }))
  for (const [k, v] of words) {
    // A lone word has to be in the job title, or come up again and again. Always in capitals, it's a place or a person.
    if (v.n < (k.includes(' ') || inTitle(k) ? 2 : 3) || (v.name && !inTitle(k))) continue
    if (!k.includes(' ') && [...words].some(([p, pv]) => p.includes(' ') && p.split(' ').includes(k) && pv.n >= 2 && pv.n >= v.n)) continue
    out.push({ name: k, kind: 'term', required: !v.nice, mentions: v.n })
  }
  return out.sort((a, b) => Number(!!b.exact) - Number(!!a.exact) || b.mentions - a.mentions).slice(0, 12)
}

export function extractKeywords(jd: string): Keyword[] {
  const { company, role } = readPost(jd)
  const title = (role && jd.split(/\r?\n/).find((l) => l.toLowerCase().includes(role.toLowerCase()))) || ''
  const lines = tagLines(jd, company).map((l) => ({ ...l, ...skillSpots(l.text) }))
  const kinds = new Map(SKILLS.map((s) => [s.name, s.kind]))
  const found = new Map<string, Keyword>()
  for (const l of lines)
    for (const { name } of l.spots) {
      const kind = kinds.get(name)!
      if (SOFT.has(name) || (l.them && kind === 'field') || (SPOKEN.has(name) && !ON_LANGUAGE.test(l.text.replace(name, '')))) continue
      const k = found.get(name)
      if (k) {
        k.mentions++
        k.required ||= !l.nice
      } else found.set(name, { name, kind, required: !l.nice, mentions: 1 })
    }
  const technical = [...found.values()].filter((k) => /^(?:language|framework|cloud|ai)$/.test(k.kind)).length > 1
  if (!technical) for (const n of TECH_SENSE) found.delete(n)
  for (const l of lines)
    for (const names of choices(l.text, l.spots))
      for (const n of names) {
        const k = found.get(n)
        if (k) k.alternatives = [...new Set([...(k.alternatives ?? []), ...names.filter((x) => x !== n)])]
      }
  const names = [...found.keys()].map((n) => n.toLowerCase())
  const raw = otherTerms(lines, company, title).filter((t) => !names.some((n) => n.includes(t.name.toLowerCase())))
  // "Supply Chain Analyst" gives "supply chain" and "chain analyst"; the second is a fragment.
  const all = [...names, ...raw.map((t) => t.name.toLowerCase())]
  const terms = raw.filter((t) => {
    const [first, second] = t.name.toLowerCase().split(' ')
    return !second || !all.some((n) => n !== t.name.toLowerCase() && n.endsWith(` ${first}`))
  })
  return [...found.values(), ...terms].sort((a, b) => Number(b.required) - Number(a.required) || Number(a.kind === 'term' && !a.exact) - Number(b.kind === 'term' && !b.exact) || b.mentions - a.mentions)
}

const N = '(?:\\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)'
const YEARS = new RegExp(`\\b${N}\\+?(?:\\s*(?:-|–|to)\\s*${N}\\+?)?(?: \\(\\d+\\))?\\s*(?:years?|yrs?)\\b`, 'gi')
/** How long the post wants someone to have done this; not how long the company has. */
function yearsAsked(jd: string): string[] {
  const lines = tagLines(jd, readPost(jd).company)
    // "3+ years in retail, furniture preferred" is still three years; a year that is only nice to have waits for one that isn't.
    .sort((a, b) => Number(a.nice) - Number(b.nice))
    .filter((l) => !l.them)
    .flatMap(({ text, nice }) => [...text.matchAll(YEARS)].filter((m) => (m.index < 3 || m[0].includes('+') || /experience|background|minimum|at least|work(?:ing|ed) (?:as|in|with)/i.test(text)) && !/(?:for|over|past|last|than|within|first|every)\s*$/i.test(text.slice(0, m.index).replace(/\bthe\s*$/, '')) && !/^\s*(?:old|of age|ago)/i.test(text.slice(m.index + m[0].length))).map((m) => ({ nice, years: m[0].toLowerCase() })))
  return [...new Set(lines.filter((l) => !l.nice || lines[0].nice).map((l) => l.years))].slice(0, 3)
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

/** How often a text shows a keyword. */
function hitsIn(text: string): (k: Keyword) => number {
  const skills = countSkills(text)
  return (k) => {
    if (k.kind === 'term' && !k.exact) return count(text, [termPattern(k.name)])
    if (!k.exact) return skills.get(k.name) ?? 0
    const long = k.name.split(/[ -]/).flatMap((a) => own(SPELLED, a) ?? [])
    return count(text, [new RegExp(`(?<![\\w+#.&])${k.name.split(/[ -]/).map(escapeRe).join('[\\s-]')}s?(?![\\w+#&]|\\.\\w)`, 'g'), ...long.map((t) => pattern(t))])
  }
}

const weight = (k: Keyword): number => (k.kind === 'term' ? 0.5 : 1) * (k.required ? 2 : 1)

/** What a post asks for that each line shows, and how much that counts for. */
export function shownBy(jd: string, lines: string[]): { names: string[]; worth: number }[] {
  const keywords = extractKeywords(jd)
  return lines.map((l) => {
    const hits = hitsIn(l)
    const shown = keywords.filter((k) => hits(k))
    return { names: shown.map((k) => k.name), worth: shown.reduce((sum, k) => sum + weight(k), 0) }
  })
}

export function matchJob(jd: string, resume: string): JobMatch {
  const inResume = countSkills(resume)
  const times = hitsIn(resume)
  const keywords = extractKeywords(jd).map((k): KeywordMatch => {
    const hits = times(k)
    return { ...k, found: hits > 0, hits }
  })
  for (const k of keywords)
    if (!k.found) {
      const alt = keywords.find((o) => o.found && k.alternatives?.includes(o.name))?.name ?? own(SHOWN_BY, k.name)?.find((n) => inResume.has(n) || (k.exact && new RegExp(`\\b${n}\\b`).test(resume)))
      if (alt) k.coveredBy = alt
    }
  const total = keywords.reduce((s, k) => s + weight(k), 0)
  const got = keywords.reduce((s, k) => s + (k.found || k.coveredBy ? weight(k) : 0), 0)
  return { keywords, score: total ? Math.round((got / total) * 100) : 0, years: yearsAsked(jd) }
}
