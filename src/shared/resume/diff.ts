import { fontName } from './fonts'
import { FIT_STEPS, SIDE_COLUMN, TEXT_SIZES, withTemplate } from './templates'
import { newId, type Entry, type Letter, type PageSetup, type ResumeDoc, type Section } from './types'

export interface Change {
  /** "Experience › Senior Engineer" */
  where: string
  /** "Dates", "Bullet" or nothing for a whole entry or section. */
  what: string
  before: string | null
  after: string | null
  /** The same things in another order. */
  moved?: boolean
  /** The second resume with this one thing the way the first has it. */
  take?(doc: ResumeDoc): ResumeDoc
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
const letterWords = (l: Letter | undefined): string => (l && (l.body.trim() || l.to.trim()) ? [l.to, l.greeting, l.body, l.closing].map((t) => t.trim()).filter(Boolean).join('\n\n') : '')
const paragraphs = (body: string): string[] => body.split(/\n\s*\n/)

const ENTRY_FIELDS = [['title', 'Title'], ['subtitle', 'Organization'], ['date', 'Dates'], ['location', 'Location'], ['url', 'Link'], ['urlLabel', 'Link text']] as const
const BASICS = [['name', 'Name'], ['headline', 'Headline'], ['email', 'Email'], ['phone', 'Phone'], ['location', 'Location']] as const

type Put = (d: ResumeDoc) => void
const taking = (put: Put) => (doc: ResumeDoc): ResumeDoc => {
  const next = structuredClone(doc)
  put(next)
  return next
}

/** Where something that is gone goes back to: behind the nearest of those before it that are still there. */
function spot<T>(from: T[], i: number, both: [T, T][], at: (kept: T) => number): number {
  for (let k = i - 1; k >= 0; k--) {
    const kept = both.find(([m]) => m === from[k])?.[1]
    const n = kept === undefined ? -1 : at(kept)
    if (n >= 0) return n + 1
  }
  return 0
}

/** A copy for another resume: an id that is in use there already becomes a new one. */
export function copyFor<T extends { id: string }>(d: ResumeDoc, item: T): T {
  const used = new Set([...d.data.basics.links, ...d.data.sections, ...d.data.sections.flatMap((s): { id: string }[] => (s.kind === 'text' ? [] : s.items))].map((x) => x.id))
  const copy = structuredClone(item) as T & { items?: { id: string }[] }
  for (const x of [copy, ...(copy.items ?? [])]) if (used.has(x.id)) x.id = newId()
  return copy
}

/** Puts one that is gone back among the others. One that is only hidden is shown again, as it was. */
function putBack<T extends { id: string; hidden?: boolean }>(d: ResumeDoc, items: T[], item: T, at: () => number): void {
  const hidden = items.findIndex((x) => x.id === item.id && x.hidden)
  if (hidden < 0) return void items.splice(at(), 0, copyFor(d, item))
  const { hidden: _hidden, ...shown } = structuredClone(item)
  items[hidden] = shown as T
}

/** A list in a resume, and what its items say. */
interface Lines<T> {
  of(d: ResumeDoc): T[]
  text(item: T): string
  make(d: ResumeDoc, text: string): T
  put(items: T[], i: number, text: string): void
  /** For a list that is kept as one text. */
  done?(d: ResumeDoc, items: T[]): void
}

/** Everything that differs between two resumes, in reading order. Pass what prints (see shown.ts). `whole` is the first
 *  one with all that is in it, for what is taken over from there. */
export function diffResumes(a: ResumeDoc, b: ResumeDoc, templateName = (id: string): string => id, whole = a): Change[] {
  const out: Change[] = []
  const field = (where: string, what: string, before: string, after: string, put: Put): void => {
    if (before.trim() !== after.trim()) out.push({ where, what, before: before.trim() || null, after: after.trim() || null, take: taking(put) })
  }
  const list = <T,>(where: string, what: string, x: string[], y: string[], lines: Lines<T>): void => {
    const [from, to] = [x, y].map((l) => l.filter((t) => t.trim()))
    const p = pair(from, to, likeness, 0.4)
    const on = (put: (items: T[], find: (text: string) => number, d: ResumeDoc) => void) =>
      taking((d) => {
        const items = lines.of(d)
        put(items, (text) => items.findIndex((i) => lines.text(i) === text), d)
        lines.done?.(d, items)
      })
    for (const [m, n] of p.both) if (m.trim() !== n.trim()) out.push({ where, what, before: m.trim(), after: n.trim(), take: on((items, find) => ((i) => i >= 0 && lines.put(items, i, m))(find(n))) })
    for (const t of p.gone)
      out.push({
        where,
        what,
        before: t,
        after: null,
        take: on((items, find, d) => {
          if (items.every((i) => !lines.text(i).trim())) items.length = 0
          items.splice(spot(from, from.indexOf(t), p.both, find), 0, lines.make(d, t))
        })
      })
    for (const t of p.fresh) out.push({ where, what, before: null, after: t, take: on((items, find) => ((i) => i >= 0 && items.splice(i, 1))(find(t))) })
    // Same words in another order is a change too, and otherwise invisible.
    if (!p.gone.length && !p.fresh.length && x.length > 1 && [...x].sort().join('\n') === [...y].sort().join('\n') && x.join('\n') !== y.join('\n'))
      out.push({ where, what: `${what} order`, before: null, after: 'Reordered', moved: true, take: on((items, find) => void items.unshift(...from.map((t) => items.splice(find(t), 1)[0]))) })
  }
  const design = (what: string, before: string, after: string, put: Put): void => field('Design', what, before, after, put)
  const page = (patch: Partial<PageSetup>): Put => (d) => {
    d.page = { paper: 'letter', fit: 0, ...d.page, ...patch }
    for (const k of ['size', 'numbers'] as const) if (!d.page[k]) delete d.page[k]
  }

  design('Template', templateName(a.template), templateName(b.template), (d) => void Object.assign(d, withTemplate(d, a.template)))
  design('Font', a.font ? fontName(a.font.family) : 'Template font', b.font ? fontName(b.font.family) : 'Template font', (d) => void (d.font = a.font))
  design('Color', a.accent ? `#${a.accent}` : 'Template default', b.accent ? `#${b.accent}` : 'Template default', (d) => (a.accent ? void (d.accent = a.accent) : void delete d.accent))
  design('Paper', a.page?.paper === 'a4' ? 'A4' : 'US Letter', b.page?.paper === 'a4' ? 'A4' : 'US Letter', page({ paper: a.page?.paper ?? 'letter' }))
  design('Page numbers', a.page?.numbers ? 'On' : 'Off', b.page?.numbers ? 'On' : 'Off', page({ numbers: a.page?.numbers }))
  design('Text size', TEXT_SIZES[a.page?.size ?? 'normal'].name, TEXT_SIZES[b.page?.size ?? 'normal'].name, page({ size: a.page?.size }))
  design('Spacing', FIT_STEPS[a.page?.fit ?? 0].does, FIT_STEPS[b.page?.fit ?? 0].does, page({ fit: a.page?.fit ?? 0 }))

  for (const [k, label] of BASICS) field('Personal details', label, a.data.basics[k], b.data.basics[k], (d) => void (d.data.basics[k] = a.data.basics[k]))
  list('Personal details', 'Link', a.data.basics.links.map((l) => l.url), b.data.basics.links.map((l) => l.url), {
    of: (d) => d.data.basics.links,
    text: (l) => l.url,
    make: (d, url) => copyFor(d, a.data.basics.links.find((l) => l.url === url)!),
    put: (links, i, url) => void (links[i] = { ...links[i], url })
  })

  const same = (x: Section, y: Section): number => (x.kind !== y.kind ? 0 : x.id === y.id ? 1 : x.title.trim().toLowerCase() === y.title.trim().toLowerCase() ? 0.9 : likeness(sectionText(x), sectionText(y)) * 0.8)
  const s = pair(a.data.sections, b.data.sections, same, 0.4)
  const order = (sections: Section[], kept: Section[]): string => sections.filter((x) => kept.includes(x)).map((x) => x.title).join(', ')
  const [before, after] = [order(a.data.sections, s.both.map(([x]) => x)), order(b.data.sections, s.both.map(([, y]) => y))]
  const inOrder = s.both.map(([, y]) => b.data.sections.indexOf(y))
  if (inOrder.some((n, i) => i && n < inOrder[i - 1]))
    out.push({
      where: 'Sections',
      what: 'Order',
      before,
      after,
      moved: true,
      // The ones both have change places among themselves; the others stay where they are.
      take: taking(({ data }) => {
        const those = s.both.flatMap(([, y]) => data.sections.find((x) => x.id === y.id) ?? [])
        let n = 0
        data.sections = data.sections.map((x) => (those.includes(x) ? those[n++] : x))
      })
    })

  const all = whole.data.sections
  for (const x of s.gone)
    if (sectionText(x).trim())
      out.push({
        where: x.title || 'Untitled',
        what: '',
        before: sectionText(x).trim(),
        after: null,
        take: taking((d) => putBack<Section>(d, d.data.sections, all.find((w) => w.id === x.id) ?? x, () => spot(a.data.sections, a.data.sections.indexOf(x), s.both, (y) => d.data.sections.findIndex((z) => z.id === y.id))))
      })
  for (const y of b.data.sections) {
    const x = s.both.find((p) => p[1] === y)?.[0]
    const where = y.title || 'Untitled'
    /** This section in the resume that is changed. */
    const here = <K extends Section['kind']>(d: ResumeDoc, _kind: K): Extract<Section, { kind: K }> => d.data.sections.find((z) => z.id === y.id) as Extract<Section, { kind: K }>
    if (!x) {
      if (sectionText(y).trim()) out.push({ where, what: '', before: null, after: sectionText(y).trim(), take: taking((d) => void (d.data.sections = d.data.sections.filter((z) => z.id !== y.id))) })
      continue
    }
    field(where, 'Section title', x.title, y.title, (d) => void (here(d, y.kind).title = x.title))
    if (SIDE_COLUMN[b.template]) field(where, 'Column', x.column === 'side' ? 'Side' : 'Main', y.column === 'side' ? 'Side' : 'Main', (d) => void (here(d, y.kind).column = x.column === 'side' ? 'side' : 'main'))
    if (x.kind === 'text' && y.kind === 'text') field(where, '', x.body, y.body, (d) => void (here(d, 'text').body = x.body))
    else if (x.kind === 'list' && y.kind === 'list')
      list(where, 'Item', x.items.map((l) => l.text), y.items.map((l) => l.text), {
        of: (d) => here(d, 'list').items,
        text: (l) => l.text,
        make: (d, text) => copyFor(d, x.items.find((l) => l.text === text)!),
        put: (items, i, text) => void (items[i] = { ...items[i], text })
      })
    else if (x.kind === 'skills' && y.kind === 'skills') {
      const rows = pair(x.items, y.items, (p, q) => (p.id === q.id ? 1 : p.label && p.label.toLowerCase() === q.label.toLowerCase() ? 0.9 : likeness(p.value, q.value)), 0.4)
      const row = (d: ResumeDoc, id: string): number => here(d, 'skills').items.findIndex((r) => r.id === id)
      const put = (id: string, patch: { label?: string; value?: string }): Put => (d) => void Object.assign(here(d, 'skills').items[row(d, id)], patch)
      for (const [p, q] of rows.both) {
        field(where, 'Group name', p.label, q.label, put(q.id, { label: p.label }))
        field(where, q.label || 'Skills', p.value, q.value, put(q.id, { value: p.value }))
      }
      for (const r of rows.gone) field(where, r.label || 'Skills', r.value, '', (d) => putBack(d, here(d, 'skills').items, r, () => spot(x.items, x.items.indexOf(r), rows.both, (q) => row(d, q.id))))
      for (const r of rows.fresh) field(where, r.label || 'Skills', '', r.value, (d) => void here(d, 'skills').items.splice(row(d, r.id), 1))
    } else if (x.kind === 'entries' && y.kind === 'entries') {
      const e = pair(x.items, y.items, (p, q) => (p.id === q.id ? 1 : likeness(`${p.title} ${p.subtitle}`, `${q.title} ${q.subtitle}`) * 0.9), 0.5)
      const entry = (d: ResumeDoc, id: string): number => here(d, 'entries').items.findIndex((i) => i.id === id)
      for (const p of e.gone) {
        const full = all.flatMap((w) => (w.kind === 'entries' ? w.items : [])).find((w) => w.id === p.id) ?? p
        if (entryText(p)) out.push({ where, what: p.title, before: entryText(p), after: null, take: taking((d) => putBack(d, here(d, 'entries').items, full, () => spot(x.items, x.items.indexOf(p), e.both, (q) => entry(d, q.id)))) })
      }
      for (const q of y.items) {
        const p = e.both.find((z) => z[1] === q)?.[0]
        if (!p) {
          if (entryText(q)) out.push({ where, what: q.title, before: null, after: entryText(q), take: taking((d) => void here(d, 'entries').items.splice(entry(d, q.id), 1)) })
          continue
        }
        const at = `${where} › ${q.title || q.subtitle || 'Untitled'}`
        const that = (d: ResumeDoc): Entry => here(d, 'entries').items[entry(d, q.id)]
        for (const [k, label] of ENTRY_FIELDS) field(at, label, p[k], q[k], (d) => void (that(d)[k] = p[k]))
        list(at, 'Bullet', p.bullets, q.bullets, {
          of: (d) => that(d).bullets,
          text: (t) => t,
          make: (d, text) => {
            // It may have been set aside only.
            const { aside, ...rest } = that(d)
            const left = aside?.filter((t) => t.trim() !== text.trim())
            if (left && left.length < aside!.length) here(d, 'entries').items[entry(d, q.id)] = { ...rest, ...(left.length ? { aside: left } : {}) }
            return text
          },
          put: (bullets, i, text) => void (bullets[i] = text)
        })
      }
    }
  }
  const [p, q] = [a.letter, b.letter]
  const [then, now] = [letterWords(p), letterWords(q)]
  if (then && now) {
    const put = (patch: Partial<Letter>): Put => (d) => void Object.assign(d.letter!, patch)
    field('Cover letter', 'To', p!.to, q!.to, put({ to: p!.to }))
    field('Cover letter', 'Greeting', p!.greeting, q!.greeting, put({ greeting: p!.greeting }))
    list('Cover letter', 'Paragraph', paragraphs(p!.body), paragraphs(q!.body), {
      of: (d) => paragraphs(d.letter!.body),
      text: (t) => t,
      make: (_, text) => text,
      put: (all, i, text) => void (all[i] = text),
      done: (d, all) => void (d.letter!.body = all.join('\n\n'))
    })
    field('Cover letter', 'Closing', p!.closing, q!.closing, put({ closing: p!.closing }))
  } else field('Cover letter', '', then, now, (d) => (then ? void (d.letter = structuredClone(p)) : void delete d.letter))
  return out
}

/** The runs of lines that differ: lines `i` to `p` of the one, and `j` to `q` of the other. */
function runs(a: string[], b: string[]): { i: number; p: number; j: number; q: number }[] {
  let head = 0
  while (head < a.length && head < b.length && a[head] === b[head]) head++
  let tail = 0
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++
  const x = a.slice(head, a.length - tail)
  const y = b.slice(head, b.length - tail)
  if (!x.length && !y.length) return []
  const kept = x.length * y.length > 4_000_000 ? [] : common(x, y, (p, q) => p === q)
  const out: { i: number; p: number; j: number; q: number }[] = []
  let i = 0
  let j = 0
  for (const [p, q] of [...kept, [x.length, y.length]]) {
    if (p > i || q > j) out.push({ i: head + i, p: head + p, j: head + j, q: head + q })
    i = p + 1
    j = q + 1
  }
  return out
}

/** Changed runs of lines between two LaTeX sources. */
export function diffLines(before: string, after: string): Change[] {
  const a = before.split('\n')
  const b = after.split('\n')
  return runs(a, b).map(({ i, p, j, q }) => ({ where: `Line ${j + 1}`, what: '', before: p > i ? a.slice(i, p).join('\n') : null, after: q > j ? b.slice(j, q).join('\n') : null }))
}

/** The same for an editor: what to put where, so that everything else, and the cursor in it, stays. */
export function changesFor(before: string, after: string): { from: number; to: number; insert: string }[] {
  const a = before.split('\n')
  const b = after.split('\n')
  const starts = [0]
  for (const l of a) starts.push(starts.at(-1)! + l.length + 1)
  return runs(a, b).map(({ i, p, j, q }) => {
    const text = b.slice(j, q).join('\n')
    // At the very end there is no line break behind the last line, but one before it.
    const last = p === a.length
    if (p === i) return last ? { from: before.length, to: before.length, insert: `\n${text}` } : { from: starts[i], to: starts[i], insert: `${text}\n` }
    if (q === j) return last ? { from: Math.max(0, starts[i] - 1), to: before.length, insert: '' } : { from: starts[i], to: starts[p], insert: '' }
    let [from, to, insert] = [starts[i], starts[p] - 1, text]
    while (from < to && insert && before[from] === insert[0]) (from++, (insert = insert.slice(1)))
    while (from < to && insert && before[to - 1] === insert.at(-1)) (to--, (insert = insert.slice(0, -1)))
    return { from, to, insert }
  })
}
