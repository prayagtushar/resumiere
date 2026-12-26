import { fontName } from './fonts'
import { FIT_STEPS, SIDE_COLUMN, TEXT_SIZES } from './templates'
import type { Entry, ResumeDoc, Section } from './types'

export interface Change {
  /** "Experience › Senior Engineer" */
  where: string
  /** "Dates", "Bullet" or nothing for a whole entry or section. */
  what: string
  before: string | null
  after: string | null
}

export interface Piece {
  text: string
  kind: 'same' | 'cut' | 'new'
}

/** Longest common subsequence of two lists, as index pairs. */
export function common<T>(a: T[], b: T[], same: (x: T, y: T) => boolean): [number, number][] {
  const n = a.length
  const m = b.length
  const best = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1))
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) best[i][j] = same(a[i], b[j]) ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1])
  const out: [number, number][] = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (same(a[i], b[j])) out.push([i++, j++])
    else if (best[i + 1][j] >= best[i][j + 1]) i++
    else j++
  }
  return out
}

/** Word by word: what stayed, what went, what is new. */
export function wordDiff(before: string, after: string): Piece[] {
  const a = before.match(/\s+|[^\s]+/g) ?? []
  const b = after.match(/\s+|[^\s]+/g) ?? []
  // Very long text: say it all changed rather than stall.
  if (a.length * b.length > 1_000_000) return [{ text: before, kind: 'cut' }, { text: after, kind: 'new' }]
  const out: Piece[] = []
  const add = (text: string, kind: Piece['kind']): void => {
    const last = out.at(-1)
    if (!text) return
    if (last?.kind === kind) last.text += text
    else out.push({ text, kind })
  }
  let i = 0
  let j = 0
  for (const [x, y] of [...common(a, b, (p, q) => p === q), [a.length, b.length]]) {
    add(a.slice(i, x).join(''), 'cut')
    add(b.slice(j, y).join(''), 'new')
    if (x < a.length) add(a[x], 'same')
    i = x + 1
    j = y + 1
  }
  return out
}

const words = (t: string): Set<string> => new Set(t.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
/** 0 to 1: how many words two texts share. */
export function likeness(a: string, b: string): number {
  if (a === b) return 1
  const x = words(a)
  const y = words(b)
  if (!x.size || !y.size) return 0
  let both = 0
  for (const w of x) if (y.has(w)) both++
  return (2 * both) / (x.size + y.size)
}

/** Pairs items that are the same thing in both lists: exact first, then the most alike. */
function pair<T>(a: T[], b: T[], score: (x: T, y: T) => number, least: number): { both: [T, T][]; gone: T[]; fresh: T[] } {
  const found: [number, number, number][] = []
  a.forEach((x, i) => b.forEach((y, j) => { const s = score(x, y); if (s >= least) found.push([s, i, j]) }))
  found.sort((p, q) => q[0] - p[0] || Math.abs(p[1] - p[2]) - Math.abs(q[1] - q[2]))
  const left = new Map<number, number>()
  const used = new Set<number>()
  for (const [, i, j] of found) if (!left.has(i) && !used.has(j)) (left.set(i, j), used.add(j))
  return {
    both: a.flatMap((x, i): [T, T][] => (left.has(i) ? [[x, b[left.get(i)!]]] : [])),
    gone: a.filter((_, i) => !left.has(i)),
    fresh: b.filter((_, j) => !used.has(j))
  }
}

const entryText = (e: Entry): string => [[e.title, e.subtitle].filter((x) => x.trim()).join(', '), e.date, ...e.bullets].filter((x) => x.trim()).join('\n')
const sectionText = (s: Section): string =>
  s.kind === 'text' ? s.body : s.kind === 'entries' ? s.items.map(entryText).join('\n') : s.kind === 'skills' ? s.items.map((r) => `${r.label}: ${r.value}`).join('\n') : s.items.map((l) => l.text).join('\n')

const ENTRY_FIELDS = [['title', 'Title'], ['subtitle', 'Organization'], ['date', 'Dates'], ['location', 'Location'], ['url', 'Link'], ['urlLabel', 'Link text']] as const
const BASICS = [['name', 'Name'], ['headline', 'Headline'], ['email', 'Email'], ['phone', 'Phone'], ['location', 'Location']] as const

/** Everything that differs between two resumes, in reading order. Pass what prints (see shown.ts). */
export function diffResumes(a: ResumeDoc, b: ResumeDoc, templateName = (id: string): string => id): Change[] {
  const out: Change[] = []
  const field = (where: string, what: string, before: string, after: string): void => {
    if (before.trim() !== after.trim()) out.push({ where, what, before: before.trim() || null, after: after.trim() || null })
  }
  const list = (where: string, what: string, x: string[], y: string[]): void => {
    const p = pair(x.filter((t) => t.trim()), y.filter((t) => t.trim()), likeness, 0.4)
    for (const [m, n] of p.both) field(where, what, m, n)
    for (const t of p.gone) out.push({ where, what, before: t, after: null })
    for (const t of p.fresh) out.push({ where, what, before: null, after: t })
    // Same words in another order is a change too, and otherwise invisible.
    if (!p.gone.length && !p.fresh.length && x.length > 1 && [...x].sort().join('\n') === [...y].sort().join('\n') && x.join('\n') !== y.join('\n')) out.push({ where, what: `${what} order`, before: null, after: 'Reordered' })
  }

  field('Design', 'Template', templateName(a.template), templateName(b.template))
  field('Design', 'Font', a.font ? fontName(a.font.family) : 'Template font', b.font ? fontName(b.font.family) : 'Template font')
  field('Design', 'Color', a.accent ? `#${a.accent}` : 'Template default', b.accent ? `#${b.accent}` : 'Template default')
  field('Design', 'Paper', a.page?.paper === 'a4' ? 'A4' : 'US Letter', b.page?.paper === 'a4' ? 'A4' : 'US Letter')
  field('Design', 'Page numbers', a.page?.numbers ? 'On' : 'Off', b.page?.numbers ? 'On' : 'Off')
  field('Design', 'Text size', TEXT_SIZES[a.page?.size ?? 'normal'].name, TEXT_SIZES[b.page?.size ?? 'normal'].name)
  field('Design', 'Spacing', FIT_STEPS[a.page?.fit ?? 0].does, FIT_STEPS[b.page?.fit ?? 0].does)

  for (const [k, label] of BASICS) field('Personal details', label, a.data.basics[k], b.data.basics[k])
  list('Personal details', 'Link', a.data.basics.links.map((l) => l.url), b.data.basics.links.map((l) => l.url))

  const same = (x: Section, y: Section): number => (x.kind !== y.kind ? 0 : x.id === y.id ? 1 : x.title.trim().toLowerCase() === y.title.trim().toLowerCase() ? 0.9 : likeness(sectionText(x), sectionText(y)) * 0.8)
  const s = pair(a.data.sections, b.data.sections, same, 0.4)
  const order = (sections: Section[], kept: Section[]): string => sections.filter((x) => kept.includes(x)).map((x) => x.title).join(', ')
  const [before, after] = [order(a.data.sections, s.both.map(([x]) => x)), order(b.data.sections, s.both.map(([, y]) => y))]
  const inOrder = s.both.map(([, y]) => b.data.sections.indexOf(y))
  if (inOrder.some((n, i) => i && n < inOrder[i - 1])) out.push({ where: 'Sections', what: 'Order', before, after })

  for (const x of s.gone) if (sectionText(x).trim()) out.push({ where: x.title || 'Untitled', what: '', before: sectionText(x).trim(), after: null })
  for (const y of b.data.sections) {
    const x = s.both.find((p) => p[1] === y)?.[0]
    const where = y.title || 'Untitled'
    if (!x) {
      if (sectionText(y).trim()) out.push({ where, what: '', before: null, after: sectionText(y).trim() })
      continue
    }
    field(where, 'Section title', x.title, y.title)
    if (SIDE_COLUMN[b.template]) field(where, 'Column', x.column === 'side' ? 'Side' : 'Main', y.column === 'side' ? 'Side' : 'Main')
    if (x.kind === 'text' && y.kind === 'text') field(where, '', x.body, y.body)
    else if (x.kind === 'list' && y.kind === 'list') list(where, 'Item', x.items.map((l) => l.text), y.items.map((l) => l.text))
    else if (x.kind === 'skills' && y.kind === 'skills') {
      const rows = pair(x.items, y.items, (p, q) => (p.id === q.id ? 1 : p.label && p.label.toLowerCase() === q.label.toLowerCase() ? 0.9 : likeness(p.value, q.value)), 0.4)
      for (const [p, q] of rows.both) {
        field(where, 'Group name', p.label, q.label)
        field(where, q.label || 'Skills', p.value, q.value)
      }
      for (const r of rows.gone) field(where, r.label || 'Skills', r.value, '')
      for (const r of rows.fresh) field(where, r.label || 'Skills', '', r.value)
    } else if (x.kind === 'entries' && y.kind === 'entries') {
      const e = pair(x.items, y.items, (p, q) => (p.id === q.id ? 1 : likeness(`${p.title} ${p.subtitle}`, `${q.title} ${q.subtitle}`) * 0.9), 0.5)
      for (const p of e.gone) if (entryText(p)) out.push({ where, what: p.title, before: entryText(p), after: null })
      for (const q of y.items) {
        const p = e.both.find((z) => z[1] === q)?.[0]
        if (!p) {
          if (entryText(q)) out.push({ where, what: q.title, before: null, after: entryText(q) })
          continue
        }
        const at = `${where} › ${q.title || q.subtitle || 'Untitled'}`
        for (const [k, label] of ENTRY_FIELDS) field(at, label, p[k], q[k])
        list(at, 'Bullet', p.bullets, q.bullets)
      }
    }
  }
  const [p, q] = [a.letter, b.letter]
  if (p || q) {
    field('Cover letter', 'To', p?.to ?? '', q?.to ?? '')
    field('Cover letter', 'Greeting', p?.greeting ?? '', q?.greeting ?? '')
    list('Cover letter', 'Paragraph', (p?.body ?? '').split(/\n\s*\n/), (q?.body ?? '').split(/\n\s*\n/))
    field('Cover letter', 'Closing', p?.closing ?? '', q?.closing ?? '')
  }
  return out
}

/** Changed runs of lines between two LaTeX sources. */
export function diffLines(before: string, after: string): Change[] {
  const a = before.split('\n')
  const b = after.split('\n')
  let head = 0
  while (head < a.length && head < b.length && a[head] === b[head]) head++
  let tail = 0
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++
  const x = a.slice(head, a.length - tail)
  const y = b.slice(head, b.length - tail)
  if (!x.length && !y.length) return []
  const kept = x.length * y.length > 4_000_000 ? [] : common(x, y, (p, q) => p === q)
  const out: Change[] = []
  let i = 0
  let j = 0
  for (const [p, q] of [...kept, [x.length, y.length]]) {
    if (p > i || q > j) out.push({ where: `Line ${head + j + 1}`, what: '', before: p > i ? x.slice(i, p).join('\n') : null, after: q > j ? y.slice(j, q).join('\n') : null })
    i = p + 1
    j = q + 1
  }
  return out
}
