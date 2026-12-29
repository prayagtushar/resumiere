/** Makes src/shared/resume/asksTable.ts, the table asks.ts reads, from sentences that ask something of whoever applies
 *  (yes.tsv) and sentences that only look like it (no.tsv). All of them are made up, by four writers (a to d).
 *
 *    bun eval/asks/train.ts              train, and say how it does on sentences it has not seen
 *    bun eval/asks/train.ts --held-out   leave out one writer after the other, and see how it does on theirs
 *
 *  The table in the app has also learned from about 180,000 sentences of public job ads what ordinary ones sound like. Those
 *  are not in the repo, and without them the table is not written, as it would take too much for a request. With them it is:
 *  ADS=<folder> holds, a sentence a line, yes.txt ("L" and a tab in front of those sorted by hand), no.txt (sorted by hand),
 *  plain.txt ("Apply now") and rest.txt. No word that stands in an ad alone gets into the table, so it holds nobody's name. */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { features, words } from '../../src/shared/resume/asks'

const HERE = fileURLToPath(new URL('.', import.meta.url))
const rows = (file: string): string[] => (existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter((l) => l.trim()) : [])

export interface Item {
  says: string
  asks: boolean
  /** Its writer, or "ads". */
  from: string
  /** How much it counts. */
  weight: number
}

export function items(): Item[] {
  const own = (file: string, asks: boolean): Item[] =>
    rows(join(HERE, file)).map((l) => {
      const parts = l.split('\t')
      return { says: parts.at(-1)!, asks, from: parts[0], weight: 8 }
    })
  const ads = process.env.ADS
  if (!ads) return [...own('yes.tsv', true), ...own('no.tsv', false)]
  const rest = rows(join(ads, 'rest.txt')).filter((_, i) => i % 3 === 0)
  return [
    ...own('yes.tsv', true),
    ...own('no.tsv', false),
    ...rows(join(ads, 'yes.txt')).map((l) => ({ says: l.split('\t').at(-1)!, asks: true, from: 'ads', weight: l.startsWith('L') ? 12 : 8 })),
    ...rows(join(ads, 'no.txt')).map((says) => ({ says, asks: false, from: 'ads', weight: 12 })),
    ...rows(join(ads, 'plain.txt')).map((says) => ({ says, asks: false, from: 'ads', weight: 4 })),
    ...rest.map((says) => ({ says, asks: false, from: 'ads', weight: 3 }))
  ]
}

interface Row {
  x: number[]
  item: Item
}
/** Logistic regression, one sentence at a time (FTRL). What tells little (less than `least`) stays 0. */
function learn(all: Row[], size: number, least: number): { weights: Float64Array; start: number } {
  const [RATE, ROUNDS] = [0.4, 20]
  const [z, n] = [new Float64Array(size), new Float64Array(size)]
  let [z0, n0] = [0, 0]
  const weight = (i: number): number => (Math.abs(z[i]) <= least ? 0 : -(z[i] - Math.sign(z[i]) * least) / ((1 + Math.sqrt(n[i])) / RATE + 1))
  const start = (): number => -z0 / ((1 + Math.sqrt(n0)) / RATE)
  // The same order each time, so the table is the same each time.
  let seed = 7
  const upTo = (k: number): number => (seed = (seed * 1103515245 + 12345) % 2147483648) % k
  const order = all.map((_, i) => i)
  for (let round = 0; round < ROUNDS; round++) {
    for (let i = order.length - 1; i > 0; i--) {
      const j = upTo(i + 1)
      ;[order[i], order[j]] = [order[j], order[i]]
    }
    for (const k of order) {
      const { x, item } = all[k]
      const length = Math.sqrt(x.length || 1)
      const w = x.map(weight)
      const b = start()
      const sum = b + w.reduce((a, v) => a + v, 0) / length
      const off = (1 / (1 + Math.exp(-Math.max(-30, Math.min(30, sum)))) - (item.asks ? 1 : 0)) * item.weight
      x.forEach((i, q) => {
        const g = off / length
        z[i] += g - ((Math.sqrt(n[i] + g * g) - Math.sqrt(n[i])) / RATE) * w[q]
        n[i] += g * g
      })
      z0 += off - ((Math.sqrt(n0 + off * off) - Math.sqrt(n0)) / RATE) * b
      n0 += off * off
    }
  }
  return { weights: Float64Array.from({ length: size }, (_, i) => weight(i)), start: start() }
}

export interface Table {
  start: number
  weights: Map<string, number>
}
export function train(from: Item[]): Table {
  const own = new Set(['^', '$', '_', ...from.filter((x) => x.from !== 'ads').flatMap((x) => words(x.says))])
  /** Made of their words alone. Classes are in capitals, "+" and "^" say which kind of thing it is. */
  const ours = (f: string): boolean => /^(?:\+|len\d)/.test(f) || f.replace(/^\^(?! )/, '').split(' ').every((w) => own.has(w) || /^[A-Z]+$/.test(w))
  const all = from.map((x) => [...features(x.says)].filter(ours))
  const seen = new Map<string, number>()
  all.forEach((fs, i) => fs.forEach((f) => seen.set(f, (seen.get(f) ?? 0) + (from[i].asks ? 2 : from[i].from === 'ads' && from[i].weight < 8 ? 0.02 : 1))))
  let names: string[] = []
  const fit = (known: Set<string>, least: number): { weights: Float64Array; start: number } => {
    names = [...known]
    const at = new Map(names.map((f, i) => [f, i]))
    return learn(all.map((fs, i) => ({ x: fs.flatMap((f) => at.get(f) ?? []), item: from[i] })), names.length, least)
  }
  // Once to see which are worth keeping, and once more with those alone.
  const { weights } = fit(new Set([...seen].filter(([, n]) => n >= 2).map(([f]) => f)), 32)
  const { weights: last, start } = fit(new Set(names.filter((_, i) => weights[i])), 1)
  return { start, weights: new Map(names.flatMap((f, i) => (last[i] ? [[f, last[i]] as const] : []))) }
}

export const score = (t: Table, s: string): number => {
  const known = [...features(s)].flatMap((f) => t.weights.get(f) ?? [])
  return t.start + known.reduce((a, b) => a + b, 0) / Math.sqrt(known.length || 1)
}
const share = (l: string[], over: (s: string) => boolean): string => `${l.filter(over).length} of ${l.length}`

function heldOut(all: Item[]): void {
  for (const writer of ['a', 'b', 'c', 'd']) {
    const t = train(all.filter((x) => x.from !== writer))
    const [yes, no] = [true, false].map((asks) => all.filter((x) => x.from === writer && x.asks === asks).map((x) => x.says))
    console.log(`${writer}: found ${share(yes, (s) => score(t, s) > 0)}, wrongly ${share(no, (s) => score(t, s) > 0)}`)
  }
}

function make(all: Item[]): void {
  const t = train(all)
  const lines = new Map<number, string[]>()
  for (const [f, w] of t.weights) {
    const tenth = Math.round(w * 10)
    if (tenth) lines.set(tenth, [...(lines.get(tenth) ?? []), f])
  }
  const text = [...lines].sort((a, b) => b[0] - a[0]).map(([w, fs]) => [w, ...fs.sort()].join('|')).join('\n')
  const to = join(HERE, '../../src/shared/resume/asksTable.ts')
  const code = `// Made by eval/asks/train.ts. Each line is a weight in tenths, and what has it.\nexport const START = ${t.start.toFixed(3)}\n// prettier-ignore\nexport const WEIGHTS = \`\n${text}\n\`\n`
  if (process.env.ADS) writeFileSync(to, code)
  else console.log('Not written, as ADS is not set.')
  console.log(`${t.weights.size} weights, ${Math.round(text.length / 1024)} KB`)
  const [yes, no] = [rows(join(HERE, 'unseen-yes.tsv')).map((l) => l.split('\t')[1]), rows(join(HERE, 'unseen-no.txt'))]
  console.log(`never seen: found ${share(yes, (s) => score(t, s) > 0)}, wrongly ${share(no, (s) => score(t, s) > 0)}`)
}

if (import.meta.main) (process.argv.includes('--held-out') ? heldOut : make)(items())
