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
lakehouse lakehouses contentful precepted precepting preceptor preceptored`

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
