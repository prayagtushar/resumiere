import type { ResumeDoc } from './types'
import { SKILLS } from './jd'

const TECH = `API APIs SDK SDKs CLI CLIs backend frontend fullstack microservice microservices monorepo repo repos
devops DevSecOps SRE SLO SLOs SLA SLAs SLI KPI KPIs OKR OKRs ETL ELT LLM LLMs RAG GenAI MLOps CI CD CI/CD UX UI
Kubernetes kubectl Helm Istio Envoy gRPC protobuf GraphQL REST RESTful OAuth JWT SSO SAML OIDC TLS SSL HTTPS
PostgreSQL Postgres MySQL SQLite MongoDB Redis Kafka RabbitMQ Elasticsearch OpenSearch ClickHouse BigQuery
Snowflake Databricks Redshift DynamoDB Cassandra CockroachDB Iceberg Parquet Avro Airflow Dagster dbt Flink
Spark PySpark Hadoop Pandas NumPy SciPy PyTorch TensorFlow Keras scikit-learn Jupyter Hugging HuggingFace
Terraform Pulumi Ansible Grafana Prometheus Datadog OpenTelemetry Splunk PagerDuty Jenkins CircleCI GitHub GitLab
Bitbucket Vercel Netlify Heroku Cloudflare AWS GCP EC2 S3 IAM VPC EKS ECS EMR Lambda Fargate CloudFormation
React Redux Next.js NextJS Vue Nuxt Svelte SvelteKit Angular Tailwind Vite Webpack esbuild Node.js NodeJS Deno Bun
npm pnpm yarn TypeScript JavaScript Django Flask FastAPI Rails Laravel Spring Quarkus Kotlin Swift SwiftUI Xcode
Figma Jira Confluence Notion Looker Tableau PowerBI Mixpanel Amplitude Segment Stripe Twilio Shopify Salesforce
latency throughput autoscaling onboarding offboarding upskilled roadmap roadmaps runbook runbooks postmortem
postmortems on-call dashboarding stakeholder stakeholders cross-functional performant refactor refactored
refactoring containerized containerization serverless multitenant multi-tenant idempotent idempotency
observability linting linter codebase codebases dataset datasets workflow workflows deduplication geospatial
SaaS PaaS IaaS B2B B2C GTM PMF MVP A/B QA SDET iOS macOS watchOS Android WebSocket WebSockets WebRTC WASM
WebAssembly JSON YAML XML CSV TOML Markdown LaTeX GPU GPUs CUDA TPU FPGA ASIC Linux Ubuntu Debian NixOS
lakehouse lakehouses contentful precepted precepting preceptor preceptored
stockout stockouts multistate autograder autograders on-prem`

const words = (s: string): string[] => s.split(/[^\p{L}\p{N}'’-]+/u).filter((w) => w.length > 1)

const ABBR = new Set(['dr', 'prof', 'mr', 'mrs', 'ms', 'st', 'jr', 'sr', 'al', 'vs', 'eg', 'ie', 'etc', 'inc', 'ltd', 'co', 'no', 'vol', 'pp'])

function properNouns(text: string): string[] {
  const out: string[] = []
  const re = /[\p{L}\p{N}'’-]+/gu
  let prev = ''
  let prevEnd = 0
  for (const m of text.matchAll(re)) {
    const w = m[0]
    const gap = text.slice(prevEnd, m.index)
    // After an initial (“A.”) or an abbreviation (“Prof.”) the sentence carries on.
    const sentenceStart = !prev || (/[.!?]/.test(gap) && prev.length > 1 && !ABBR.has(prev.toLowerCase())) || /[:;•\n]/.test(gap)
    if (!sentenceStart && /^\p{Lu}\p{Ll}+$/u.test(w)) out.push(w)
    prev = w
    prevEnd = m.index! + w.length
  }
  return out
}

export function ignoreList(doc: ResumeDoc, extra: string[] = []): string[] {
  const out = new Set<string>(extra)
  for (const w of words(TECH)) out.add(w)
  for (const s of SKILLS) for (const n of [s.name, ...(s.aliases ?? [])]) for (const w of words(n)) out.add(w)
  const b = doc.data.basics
  for (const n of [b.name, b.location, ...b.links.map((l) => l.label)]) for (const w of words(n)) out.add(w)
  for (const s of doc.data.sections)
    if (s.kind === 'entries')
      for (const e of s.items) {
        // A linked entry is a project or product: its name is a proper noun.
        for (const n of [e.subtitle, e.location, e.urlLabel, e.url ? e.title : '']) for (const w of words(n)) out.add(w)
      }
  // CamelCase and mixed letter-digit words (QueueLens, GPT4o, iOS) are names, not typos.
  for (const t of spellTargets(doc)) for (const w of words(t.text)) if (/\p{Ll}\p{Lu}|\p{L}\d|\d\p{L}/u.test(w)) out.add(w)
  // A capitalised word mid-sentence is a name (Okafor, Bluepeak, Leeds); the first word
  // of a sentence is still checked, where a typo like “Managment” would sit.
  for (const t of spellTargets(doc)) for (const w of properNouns(t.text)) out.add(w)
  return [...out]
}

export interface SpellTarget {
  where: string
  text: string
}

export function spellTargets(doc: ResumeDoc): SpellTarget[] {
  const clean = (s: string): string => s.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\*\*|\*/g, '').replace(/https?:\/\/\S+/g, '')
  const out: SpellTarget[] = []
  const add = (where: string, text: string): void => {
    if (text.trim()) out.push({ where, text: clean(text) })
  }
  add('Headline', doc.data.basics.headline)
  for (const s of doc.data.sections) {
    add(s.title, s.title)
    if (s.kind === 'text') add(s.title, s.body)
    if (s.kind === 'entries') for (const e of s.items) for (const t of [e.title, ...e.bullets]) add(`${s.title}: ${e.title || e.subtitle}`, t)
    // Skills are mostly product and tool names; checking them is all false alarms.
    if (s.kind === 'list') for (const l of s.items) add(s.title, l.text)
  }
  return out
}

/** A run of prose in a LaTeX source, at its offset in the source. */
export interface TexProse {
  from: number
  text: string
}

/** Commands whose arguments set layout, files, links or colours rather than print words. */
const NO_PROSE = new Set(
  `begin end usepackage RequirePackage documentclass label ref eqref pageref cite citep citet url href includegraphics input include
  fontsize vspace hspace vskip hskip setlength addtolength setcounter color textcolor colorbox fcolorbox definecolor pagecolor
  newcommand renewcommand providecommand newenvironment renewenvironment newfontfamily setmainfont setsansfont setmonofont fontspec
  geometry hypersetup titleformat titlespacing setlist newlength settowidth raisebox makebox parbox rule selectfont rbfb rbemoji
  rbArab rbHebr rbDeva rbBeng rbGuru rbGujr rbOrya rbTaml rbTelu rbKnda rbMlym rbSinh rbThai rbLaoo rbMymr rbKhmr rbEthi rbGeor rbArmn
  rbicon newsavebox sbox usebox columnratio setcolumnwidth DeclareMathOperator def let pgfmathsetmacro tikz node draw
  AddToHook AddToHookNext AtBeginShipout AtBeginDocument put`.split(/\s+/)
)

/** The prose of a LaTeX document, for the spell check: the body only, without
 *  comments, maths, URLs, command names or arguments that don't print. Offsets
 *  are kept by blanking, so a typo found in a run maps straight back to the source. */
export function texProse(source: string): TexProse[] {
  const start = source.indexOf('\\begin{document}')
  const body = start >= 0 ? start + '\\begin{document}'.length : 0
  const chars = source.split('')
  const blank = (from: number, to: number): void => {
    for (let i = from; i < to && i < chars.length; i++) if (chars[i] !== '\n') chars[i] = ' '
  }
  blank(0, body)
  const end = source.indexOf('\\end{document}')
  if (end >= 0) blank(end, source.length)
  const text = (): string => chars.join('')
  // Comments, maths and URLs.
  for (const m of source.matchAll(/(?<!\\)%.*$/gm)) blank(m.index!, m.index! + m[0].length)
  for (const m of text().matchAll(/\$\$[\s\S]*?\$\$|(?<!\\)\$[^$\n]*(?<!\\)\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)/g)) blank(m.index!, m.index! + m[0].length)
  for (const m of text().matchAll(/https?:\/\/[^\s{}]+|\b[\w.+-]+@[\w-]+\.[\w.]+|\b[\w-]+(?:\.[\w-]+)*\.(?:com|org|net|io|dev|ai|app|co|me|edu|gov|uk|in|de|fr|ca|au|xyz|tech)\b[^\s{}]*/g)) blank(m.index!, m.index! + m[0].length)
  // Commands: the name always goes; arguments of layout commands go with it. For
  // \href and \textcolor only the first argument (the target, the colour) goes.
  const src = text()
  for (const m of src.matchAll(/\\([a-zA-Z@]+)\*?/g)) {
    const name = m[1]
    let i = m.index! + m[0].length
    blank(m.index!, i)
    if (!NO_PROSE.has(name)) continue
    const firstOnly = name === 'href' || name === 'textcolor' || name === 'colorbox'
    for (let n = 0; ; n++) {
      while (src[i] === ' ') i++
      const open = src[i]
      if (open !== '{' && open !== '[') break
      if (firstOnly && n > 0 && open === '{') break
      const close = open === '{' ? '}' : ']'
      let depth = 0
      let j = i
      for (; j < src.length; j++) {
        if (src[j] === '\\') {
          j++
          continue
        }
        if (src[j] === open) depth++
        else if (src[j] === close && --depth === 0) break
      }
      // An argument left open (mid-edit) blanks nothing rather than the rest of the file.
      if (j >= src.length) break
      blank(i, j + 1)
      i = j + 1
      if (firstOnly && open === '{') {
        // A link whose text is the address itself (example.com/jane) is not prose.
        const label = /^\s*\{((?:[^{}]|\{\})*)\}/.exec(src.slice(i))
        if (name === 'href' && label && /^[^\s]+$/.test(label[1].replace(/\\allowbreak\{\}/g, '')) && /[./@]/.test(label[1])) blank(i, i + label[0].length)
        break
      }
    }
  }
  // Escaped characters and leftover option lists like \\[4pt].
  const out = text().replace(/\\./g, '  ').replace(/\[[\d.\s]*(pt|em|ex|mm|cm|in|bp)\]/g, (s) => ' '.repeat(s.length))
  const runs: TexProse[] = []
  let pos = 0
  for (const line of out.split('\n')) {
    for (const m of line.matchAll(/[^\s{}&~]+(?:[\s~]+[^\s{}&~]+)*/g)) if (/\p{L}{2,}/u.test(m[0])) runs.push({ from: pos + m.index!, text: m[0] })
    pos += line.length + 1
  }
  return runs
}

/** Words the LaTeX spell check leaves alone: tech terms, names (capitalised words
 *  mid-sentence, and every capitalised word in a short run such as a heading or
 *  the name line), mixed-case product names and words the person chose to ignore. */
export function texIgnoreList(prose: TexProse[], extra: string[] = []): string[] {
  const out = new Set<string>(extra)
  for (const w of words(TECH)) out.add(w)
  for (const s of SKILLS) for (const n of [s.name, ...(s.aliases ?? [])]) for (const w of words(n)) out.add(w)
  for (const p of prose) {
    const ws = words(p.text)
    for (const w of ws) if (/\p{Ll}\p{Lu}|\p{L}\d|\d\p{L}|^\p{Lu}{2,}$/u.test(w)) out.add(w)
    if (ws.length <= 5) for (const w of ws) if (/^\p{Lu}/u.test(w)) out.add(w)
    // Runs of capitalised words are names (Northshore Medical AI Seminar).
    ws.forEach((w, i) => {
      const cap = (x: string | undefined): boolean => !!x && /^\p{Lu}/u.test(x)
      if (cap(w) && (cap(ws[i - 1]) || cap(ws[i + 1]))) out.add(w)
    })
    for (const w of properNouns(p.text)) out.add(w)
  }
  return [...out]
}
