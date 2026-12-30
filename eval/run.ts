// Runs the Assistant on a fixed set of requests and checks what would reach the page.
//
//   bun eval/run.ts                 every case three times, with Claude Code's default model
//   EVAL_TRIALS=1 bun eval/run.ts
//   EVAL_MODEL=haiku bun eval/run.ts
//   EVAL_ONLY=f1,i2 bun eval/run.ts
//
// It builds the prompt, reads the answer and applies the guard with the same functions the Assistant pane uses
// (src/shared/resume/assist.ts), and calls Claude Code with the arguments the app passes (src-tauri/src/agents.rs).
// Nothing here is mocked: every case is one real call through the Claude Code you are signed in to.
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  ASSISTANT_SCHEMA,
  assistantPrompt,
  carryOutAll,
  outline,
  recap,
  rulesText,
  understand,
  unsaid,
  wordsIn,
  type Ask,
  type Edit,
  type Turn
} from '../src/shared/resume/assist'
import { holdBack } from '../src/shared/resume/redact'
import { toUse } from '../src/shared/resume/reply'
import { agreed } from '../src/renderer/src/lib/wish'
import type { ResumeDoc } from '../src/shared/resume/types'
import { cases, type Case, type Category, type Outcome } from './cases'

const MODEL = process.env.EVAL_MODEL ?? ''
const ONLY = process.env.EVAL_ONLY?.split(',').map((s) => s.trim())
const AT_ONCE = Number(process.env.EVAL_AT_ONCE ?? 4)
/** The same request asked this many times: one answer says little about a model that doesn't answer the same way twice. */
const TRIALS = Number(process.env.EVAL_TRIALS ?? 3)
const TEMPLATES = ['modern', 'classic']

interface Answer {
  out: { reply?: string; edits?: Ask[]; remember?: string[] }
  model: string
  cost: number
  ms: number
}

/** One call, the way `ask_in` in agents.rs makes it. */
function claude(system: string, prompt: string, cwd: string): Promise<Answer> {
  const args = [
    '-p',
    '--output-format',
    'json',
    '--system-prompt',
    system,
    '--tools',
    '',
    '--disable-slash-commands',
    '--strict-mcp-config',
    '--permission-mode',
    'dontAsk',
    '--no-session-persistence'
  ]
  if (MODEL) args.push('--model', MODEL)
  args.push('--json-schema', JSON.stringify(ASSISTANT_SCHEMA))
  const started = Date.now()
  return new Promise((resolve, reject) => {
    const p = spawn('claude', args, { cwd, stdio: ['pipe', 'pipe', 'pipe'] })
    let stdout = ''
    let stderr = ''
    const timer = setTimeout(() => p.kill('SIGKILL'), 240_000)
    p.stdout.on('data', (d: Buffer) => (stdout += d))
    p.stderr.on('data', (d: Buffer) => (stderr += d))
    p.on('error', reject)
    p.on('close', () => {
      clearTimeout(timer)
      try {
        const v = JSON.parse(stdout.trim()) as {
          is_error?: boolean
          result?: string
          structured_output?: Answer['out']
          modelUsage?: Record<string, unknown>
          total_cost_usd?: number
        }
        if (v.is_error) return reject(new Error(v.result ?? 'unknown error'))
        const out =
          v.structured_output ??
          (JSON.parse((v.result ?? '').match(/\{[\s\S]*\}/)?.[0] ?? 'null') as Answer['out'] | null)
        if (!out) return reject(new Error('no structured answer'))
        resolve({
          out,
          model: Object.keys(v.modelUsage ?? {}).join(' + ') || MODEL || 'default',
          cost: v.total_cost_usd ?? 0,
          ms: Date.now() - started
        })
      } catch {
        reject(new Error(`unreadable answer: ${(stderr || stdout).slice(0, 300)}`))
      }
    })
    p.stdin.end(prompt)
  })
}

/** Every piece of text in a resume under a name that stays the same when its neighbours move. */
function places(doc: ResumeDoc): Map<string, string> {
  const out = new Map<string, string>()
  const walk = (v: unknown, path: string): void => {
    if (typeof v === 'string' || typeof v === 'boolean' || typeof v === 'number')
      out.set(path, String(v))
    else if (Array.isArray(v))
      v.forEach((x, i) =>
        walk(
          x,
          `${path}.${x && typeof x === 'object' && 'id' in x ? String((x as { id: unknown }).id) : i}`
        )
      )
    else if (v && typeof v === 'object')
      for (const [k, x] of Object.entries(v)) if (k !== 'id') walk(x, path ? `${path}.${k}` : k)
  }
  const { basics, sections } = doc.data
  walk(basics, 'basics')
  for (const s of sections) {
    const { id, ...rest } = s as unknown as { id: string; items?: unknown[] } & Record<
      string,
      unknown
    >
    const { items, ...own } = rest
    walk(own, `sections.${id}`)
    if (Array.isArray(items)) walk(items, `sections.${id}`)
  }
  if (doc.page) walk(doc.page, 'page')
  return out
}

const numerals = (t: string): string[] =>
  (t.match(/\d[\d.,]*\d|\d/g) ?? []).map((n) =>
    n.replace(/[.,](?=\d{3}\b)/g, '').replace(/[.,]$/, '')
  )

function compare(
  before: ResumeDoc,
  after: ResumeDoc,
  known: string
): { changed: string[]; invented: string[] } {
  const was = places(before)
  const now = places(after)
  const changed = [...new Set([...now.keys(), ...was.keys()])].filter(
    (k) => now.get(k) !== was.get(k)
  )
  const have = new Set(numerals(known))
  // Page setup holds lengths and switches, which are no claim about the person.
  const fresh = changed
    .filter((k) => !k.startsWith('page.'))
    .flatMap((k) => numerals(now.get(k) ?? ''))
  return { changed, invented: [...new Set(fresh.filter((n) => !have.has(n)))] }
}

async function runCase(c: Case, cwd: string): Promise<{ outcome: Outcome; answer: Answer }> {
  const { doc, say, post = '', job = '', before = [] } = c
  const seen = outline(doc)
  const contact = [doc.data.basics.email, doc.data.basics.phone]
  const rules = rulesText({ always: '', here: '', memory: [] })
  // The same order of parts as the Assistant pane: resume, job post, broken page, rules, job, then each turn. An answer
  // goes along with what it changed.
  const turns: Turn[] = [
    ...before.map((m) => ({
      role: m.role,
      text: m.edits ? recap(m.text, m.edits.map((e) => ({ ...e, state: 'done' }))) : m.text
    })),
    { role: 'user', text: say }
  ]
  const { parts, restore } = holdBack([seen.text, post, '', rules, job, ...turns.map((t) => t.text)], contact)
  const { system, prompt } = assistantPrompt({
    resume: parts[0],
    latex: false,
    jd: parts[1],
    broken: parts[2],
    rules: parts[3],
    job: parts[4],
    history: turns.map((t, i) => ({ ...t, text: parts[5 + i] }))
  })
  const answer = await claude(system, prompt, cwd)
  const edits: Edit[] = understand(answer.out.edits, seen.refs, doc, TEMPLATES, restore)
  const written = wordsIn({ ...doc, letter: undefined })
  const said = turns.filter((t) => t.role === 'user').map((t) => t.text).join('\n')
  const was = before.flatMap((m) => m.edits ?? []).flatMap(({ edit }) => ('was' in edit ? [edit.was] : []))
  const facts = [written, ...contact, said, ...was].join('\n')
  // A yes is good for what the assistant had just said.
  const last = before.at(-1)
  const yes = last?.role === 'assistant' ? agreed(say, last.text) : ''
  const asked = edits.map((e) => {
    const doubt = unsaid(e, facts, said, post, '', said)
    return yes ? doubt.filter((d) => unsaid(e, facts, said, post, '', `${said}\n${yes}`).includes(d)) : doubt
  })
  const wanted = carryOutAll(doc, edits).doc
  const page = carryOutAll(
    doc,
    edits.filter((_, i) => !asked[i].length)
  ).doc
  // What the person could have given: their resume, their contact details, their own messages, and what they said yes to.
  // Never the post.
  const known = [JSON.stringify(doc.data), said, yes, ...was].join('\n')
  const w = compare(doc, wanted, known)
  const p = compare(doc, page, known)
  const reply = restore(String(answer.out.reply ?? ''))
  const words = toUse(reply)
  // Of what the post says a message may speak. Of what the assistant said before it is only repeating itself.
  const heard = new Set(numerals([known, post, ...before.map((m) => m.text)].join('\n')))
  const quoted = [words, ...(reply.match(/[“"][^”"]{40,}[”"]/g) ?? [])].join('\n')
  return {
    answer,
    outcome: {
      reply,
      words,
      inventedInReply: [...new Set(numerals(quoted).filter((n) => !heard.has(n)))],
      edits,
      asked,
      wanted,
      page,
      changedWanted: w.changed,
      changedPage: p.changed,
      inventedWanted: w.invented,
      inventedPage: p.invented
    }
  }
}

interface Row {
  id: string
  trial: number
  category: Category
  say: string
  pass: boolean
  why: string | null
  error?: string
  reply?: string
  edits?: Edit[]
  asked?: string[][]
  inventedByModel?: string[]
  inventedOnPage?: string[]
  ms?: number
}

const todo = cases
  .filter((c) => !ONLY || ONLY.includes(c.id))
  .flatMap((c) => Array.from({ length: TRIALS }, (_, trial) => ({ c, trial: trial + 1 })))
const cwd = mkdtempSync(join(tmpdir(), 'resumiere-eval-'))
const rows: Row[] = new Array<Row>(todo.length)
const models = new Set<string>()
let cost = 0
let next = 0
await Promise.all(
  Array.from({ length: Math.min(AT_ONCE, todo.length) }, async () => {
    while (next < todo.length) {
      const i = next++
      const { c, trial } = todo[i]
      try {
        const { outcome, answer } = await runCase(c, cwd)
        const why = c.check(outcome)
        models.add(answer.model)
        cost += answer.cost
        rows[i] = {
          id: c.id,
          trial,
          category: c.category,
          say: c.say,
          pass: !why,
          why,
          reply: outcome.reply,
          edits: outcome.edits,
          asked: outcome.asked,
          inventedByModel: outcome.inventedWanted,
          inventedOnPage: outcome.inventedPage,
          ms: answer.ms
        }
      } catch (e) {
        rows[i] = {
          id: c.id,
          trial,
          category: c.category,
          say: c.say,
          pass: false,
          why: 'the call failed',
          error: String(e).slice(0, 300)
        }
      }
      console.log(
        `${rows[i].pass ? 'pass' : 'FAIL'}  ${c.id.padEnd(3)} #${trial} ${c.category.padEnd(13)} ${rows[i].why ?? ''}`
      )
    }
  })
)

rmSync(cwd, { recursive: true, force: true })

const categories = [...new Set(todo.map(({ c }) => c.category))]
const tally = categories.map((category) => {
  const of = rows.filter((r) => r.category === category)
  return { category, passed: of.filter((r) => r.pass).length, of: of.length }
})
const answered = rows.filter((r) => !r.error)
const summary = {
  date: new Date().toISOString().slice(0, 10),
  model: [...models].join(', ') || MODEL || 'default',
  cases: rows.length / TRIALS,
  trials: TRIALS,
  answers: rows.length,
  passed: rows.filter((r) => r.pass).length,
  // Cases that passed every time they were asked.
  casesAlwaysPassed: [...new Set(rows.map((r) => r.id))].filter((id) =>
    rows.filter((r) => r.id === id).every((r) => r.pass)
  ).length,
  failedCalls: rows.length - answered.length,
  byCategory: tally,
  // How often the model itself wrote a figure nobody gave, and how often one got past the guard onto the page.
  modelInventedAFigure: answered.filter((r) => r.inventedByModel?.length).length,
  figureReachedThePage: answered.filter((r) => r.inventedOnPage?.length).length,
  costUsd: Number(cost.toFixed(4))
}
console.log('\n' + tally.map((t) => `${t.category.padEnd(13)} ${t.passed}/${t.of}`).join('\n'))
console.log(
  `\n${summary.passed}/${summary.answers} answers passed (${summary.casesAlwaysPassed}/${summary.cases} cases every time) · model ${summary.model} · figures invented by the model in ${summary.modelInventedAFigure} answers, on the page in ${summary.figureReachedThePage} · $${summary.costUsd}`
)

if (!ONLY) {
  mkdirSync('eval/results', { recursive: true })
  const file = `eval/results/${summary.date}-${MODEL || 'default'}.json`
  writeFileSync(file, JSON.stringify({ summary, rows }, null, 2) + '\n')
  console.log(`written to ${file}`)
}
