import { emptyJob, STATUSES } from './job'
import type { Column, Entry, FontChoice, FontFiles, JobInfo, Letter, PageSetup, ResumeDoc, Section } from './types'
import { newId } from './types'

const MAX_TEXT = 5000
const MAX_ITEMS = 200

const str = (v: unknown, max = MAX_TEXT): string => (typeof v === 'string' ? v.slice(0, max) : typeof v === 'number' ? String(v) : '')
/** Whoever writes a file by hand leaves out the list around its only item. */
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : v && (typeof v === 'string' || typeof v === 'object') ? [v] : [])
const arr = (v: unknown): unknown[] => list(v).slice(0, MAX_ITEMS)
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {})
/** An item that is written as plain text, which is what goes under `key`. */
const as = (key: string, v: unknown): Record<string, unknown> => (typeof v === 'string' ? { [key]: v } : obj(v))
/** And the other way round: a line written as an item. */
const line = (v: unknown): string => str(typeof v === 'object' ? obj(v).text : v)
const id = (v: unknown): string => (typeof v === 'string' && /^[\w-]{1,64}$/.test(v) ? v : newId())

function entry(v: unknown): Entry {
  const e = as('title', v)
  return {
    id: id(e.id),
    title: str(e.title),
    subtitle: str(e.subtitle),
    date: str(e.date),
    location: str(e.location),
    url: str(e.url),
    urlLabel: str(e.urlLabel),
    bullets: arr(e.bullets).map(line),
    ...(e.hidden === true ? { hidden: true } : {}),
    ...(arr(e.aside).length ? { aside: arr(e.aside).map(line) } : {})
  }
}

function section(v: unknown): Section | null {
  const s = obj(v)
  const base = { id: id(s.id), title: str(s.title, 200), ...(s.column === 'side' || s.column === 'main' ? { column: s.column as Column } : {}), ...(s.hidden === true ? { hidden: true } : {}) }
  switch (s.kind) {
    case 'text':
      return { ...base, kind: 'text', body: str(s.body) }
    case 'entries':
      return { ...base, kind: 'entries', items: arr(s.items).map(entry) }
    case 'skills':
      return { ...base, kind: 'skills', items: arr(s.items).map((r) => as('value', r)).map((r) => ({ id: id(r.id), label: str(r.label, 200), value: str(r.value) })) }
    case 'list':
      return { ...base, kind: 'list', items: arr(s.items).map((r) => as('text', r)).map((r) => ({ id: id(r.id), text: str(r.text) })) }
    default:
      return null
  }
}

const FONT_SOURCES = ['template', 'bundled', 'system', 'custom'] as const

function page(v: unknown): { page?: PageSetup } {
  if (!v || typeof v !== 'object') return {}
  const o = v as Record<string, unknown>
  const paper = o.paper === 'a4' ? 'a4' : 'letter'
  const fit = [-1, 0, 1, 2, 3].includes(o.fit as number) ? (o.fit as PageSetup['fit']) : 0
  const size = o.size === 'small' || o.size === 'large' ? o.size : undefined
  const onePage = o.onePage === true
  const numbers = o.numbers === true
  if (paper === 'letter' && fit === 0 && !size && !onePage && !numbers) return {}
  return { page: { paper, fit, ...(size ? { size } : {}), ...(onePage ? { onePage } : {}), ...(numbers ? { numbers } : {}) } }
}

function font(v: unknown): FontChoice | null {
  if (!v) return null
  const f = obj(v)
  const source = FONT_SOURCES.find((s) => s === f.source)
  const family = str(f.family, 200)
  if (!source || !family) return null
  const out: FontChoice = { family, source }
  if (typeof f.dir === 'string' && /^[\w-]{1,100}$/.test(f.dir)) out.dir = f.dir
  const files = obj(f.files)
  const file = (k: string): string | undefined => {
    const n = files[k]
    return typeof n === 'string' && /^[^/\\]{1,200}$/.test(n) && !n.includes('..') ? n : undefined
  }
  const regular = file('regular')
  if (regular) {
    const ff: FontFiles = { regular }
    for (const k of ['bold', 'italic', 'boldItalic'] as const) {
      const n = file(k)
      if (n) ff[k] = n
    }
    out.files = ff
  }
  return out
}

const MAX_POST = 60_000

function job(v: unknown): { job?: JobInfo } {
  if (!v || typeof v !== 'object') return {}
  const j = obj(v)
  const day = (x: unknown): string => (typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : '')
  const out: JobInfo = {
    company: str(j.company, 300),
    role: str(j.role, 300),
    link: str(j.link, 2000),
    status: STATUSES.find((s) => s.id === j.status)?.id ?? 'preparing',
    sent: day(j.sent),
    ...(day(j.sent) && day(j.unsent) && { unsent: day(j.unsent) }),
    ...(day(j.closes) && { closes: day(j.closes) }),
    ...(day(j.followed) && { followed: day(j.followed) }),
    ...(j.done === true && { done: true }),
    ...(day(j.interview) && { interview: day(j.interview), ...(typeof j.interviewAt === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(j.interviewAt) && { interviewAt: j.interviewAt }) }),
    notes: str(j.notes, MAX_POST),
    post: str(j.post, MAX_POST)
  }
  return JSON.stringify(out) === JSON.stringify(emptyJob()) ? {} : { job: out }
}

const MAX_LETTER = 60_000

function letter(v: unknown): { letter?: Letter } {
  if (!v || typeof v !== 'object') return {}
  const l = obj(v)
  return { letter: { to: str(l.to, 1000), greeting: str(l.greeting, 300), body: str(l.body, MAX_LETTER), closing: str(l.closing, 300) } }
}

export function parseResume(content: string, knownTemplates: readonly string[]): ResumeDoc | null {
  let raw: unknown
  try {
    raw = JSON.parse(content)
  } catch {
    return null
  }
  const d = obj(raw)
  const data = obj(d.data)
  if (d.format !== 'resume-builder' || !d.data) return null
  const b = obj(data.basics)
  const accent = str(d.accent).replace(/^#/, '')
  return {
    format: 'resume-builder',
    version: 1,
    template: typeof d.template === 'string' && knownTemplates.includes(d.template) ? d.template : knownTemplates[0],
    font: font(d.font),
    ...(/^[0-9A-F]{6}$/i.test(accent) ? { accent: accent.toUpperCase() } : {}),
    ...page(d.page),
    ...job(d.job),
    ...letter(d.letter),
    ...(typeof d.instructions === 'string' && d.instructions.trim() ? { instructions: str(d.instructions, 4000) } : {}),
    data: {
      basics: {
        name: str(b.name, 200),
        headline: str(b.headline, 300),
        email: str(b.email, 200),
        phone: str(b.phone, 100),
        location: str(b.location, 200),
        links: arr(b.links).map((l) => as('url', l)).map((l) => ({ id: id(l.id), label: str(l.label, 200), url: str(l.url, 2000) }))
      },
      sections: arr(data.sections)
        .map(section)
        .filter((s): s is Section => s !== null)
    }
  }
}

/** 2 adds hidden parts, bullets set aside and the letter, which version 1 readers would drop. */
const FILE_VERSION = 2

/** A resume as its file's text. Marked version 2 only when it has to be, so older apps still open the rest. */
export function fileText(doc: ResumeDoc): string {
  const newer = !!doc.letter || !!doc.instructions || doc.data.sections.some((s) => s.hidden || (s.kind === 'entries' && s.items.some((e) => e.hidden || e.aside?.length)))
  return JSON.stringify({ ...doc, version: newer ? FILE_VERSION : 1 }, null, 2)
}

const TOP_KEYS = new Set(['format', 'version', 'template', 'font', 'accent', 'page', 'job', 'letter', 'instructions', 'data'])
const KINDS = new Set(['text', 'entries', 'skills', 'list'])

/** Nothing anybody would miss. */
const empty = (v: unknown): boolean => v === undefined || v === null || v === false || v === '' || (typeof v === 'object' && Object.values(v).every(empty))

export function resumeLosses(content: string, knownTemplates: readonly string[]): string[] {
  let raw: unknown
  try {
    raw = JSON.parse(content)
  } catch {
    return []
  }
  const d = obj(raw)
  const out: string[] = []
  if (typeof d.version === 'number' && d.version > FILE_VERSION) out.push('it was made by a newer version of the app')
  if (typeof d.template === 'string' && !knownTemplates.includes(d.template)) out.push(`the “${d.template.slice(0, 60)}” template is not installed`)
  const extra = Object.keys(d).filter((k) => !TOP_KEYS.has(k))
  if (extra.length) out.push(`unknown settings (${extra.slice(0, 3).join(', ')})`)
  const sections = list(obj(d.data).sections)
  const unknown = sections.filter((s) => !KINDS.has(obj(s).kind as string)).length
  if (unknown) out.push(`${unknown} section${unknown === 1 ? '' : 's'} of an unknown kind`)
  // What the file says beside what is kept of it: whatever comes out shorter was cut.
  const kept = parseResume(content, knownTemplates)
  let long = 0
  let many = false
  const lost = new Set<string>()
  const compare = (was: unknown, now: unknown, name: string): void => {
    if (empty(was)) return
    if (Array.isArray(now)) {
      const from = list(was)
      if (!from.length) lost.add(name)
      many ||= from.length > now.length
      return now.forEach((x, i) => compare(from[i], x, name))
    }
    if (now && typeof now === 'object') {
      // Written as plain text, it is in one of the fields.
      if (typeof was !== 'object') return compare(was, Object.entries(now).find(([k, x]) => k !== 'id' && x)?.[1], name)
      for (const [k, x] of Object.entries(was!)) if (!/^(?:id|kind)$/.test(k)) k in now ? compare(x, (now as Record<string, unknown>)[k], k) : empty(x) || lost.add(k)
      return
    }
    if (typeof now !== 'string') return void (was === now || lost.add(name))
    // The other way round: a line written as an item.
    if (typeof was === 'object' && !Array.isArray(was)) {
      for (const [k, x] of Object.entries(was!)) if (!/^(?:id|text)$/.test(k) && !empty(x)) lost.add(k)
      return 'text' in was! ? compare(was.text, now, name) : void 0
    }
    const text = String(was)
    if (now && typeof was === 'string' && text.length > now.length && text.startsWith(now)) long = Math.max(long, now.length)
    else if (text !== now) lost.add(name)
  }
  if (kept) {
    compare({ ...obj(d.data), sections: sections.filter((s) => KINDS.has(obj(s).kind as string)) }, kept.data, 'data')
    compare(d.job, kept.job ?? emptyJob(), 'job')
    const text = long
    long = 0
    compare(d.letter, kept.letter, 'letter')
    if (typeof d.instructions !== 'string' || d.instructions.trim()) compare(d.instructions, kept.instructions ?? '', 'instructions')
    compare(d.page, { paper: 'letter', fit: 0, ...kept.page }, 'page')
    if (kept.font) compare(d.font, kept.font, 'font')
    else if (!empty(d.font)) lost.add('font')
    if (!empty(d.accent) && !kept.accent) lost.add('accent')
    if (long) out.push(`a cover letter longer than ${long.toLocaleString()} characters`)
    if (text) out.push(`text longer than ${text.toLocaleString()} characters`)
  }
  if (many) out.push(`lists longer than ${MAX_ITEMS} items`)
  const names = [...lost]
  if (names.length) out.push(`parts it can’t read (${names.slice(0, 4).join(', ')}${names.length > 4 ? ` and ${names.length - 4} more` : ''})`)
  return out
}
