import type { Basics, Entry, ResumeData, Section, SkillRow } from '../types'
import { shownData } from '../shown'
import { esc, escUrl, inline, nonEmpty, prettyUrl } from '../tex'

export interface RenderInput {
  data: ResumeData
  fontLine: string | null
}

export interface TemplateRenderer {
  id: string
  render(input: RenderInput): string
}

/** \\rneed{len}: start a new page here unless \\rneed's length of space is left,
 *  so a heading or entry title never sits alone at the foot of a page
 *  (the needspace package's trick, inlined: the offline bundle may lack it). */
export const RNEED =
  '\\newcommand{\\rneed}[1]{\\par\\begingroup\\dimen0=\\dimexpr#1\\relax\\vskip0pt plus\\dimen0\\penalty-100\\vskip0pt plus-\\dimen0\\vskip\\dimen0\\penalty9999\\vskip-\\dimen0\\endgroup}'

/** \\rflush{date}: sets the date flush right on the current line, or, when the
 *  line is too full, flush right on a line of its own (never split mid-date).
 *  Templates that include it also get \\rneed. */
export const RFLUSH =
  '\\newcommand{\\rflush}[1]{{\\leavevmode\\unskip\\nobreak\\hfill\\penalty50\\hskip1em\\hbox{}\\nobreak\\hfill\\mbox{#1}\\parfillskip=0pt\\par}}\n' + RNEED

/** Text set in a narrow column that may wrap after . @ / - _ (emails, URLs). */
export const breakable = (text: string): string => text.split(/(?<=[./@\-_])/).map(esc).join('\\allowbreak{}')

export const font = (input: RenderInput, fallback: string): string => input.fontLine ?? fallback

export const href = (url: string, label: string): string => `\\href{${escUrl(url)}}{${label}}`

export function contacts(b: Basics, opts: { pretty?: boolean } = {}): string[] {
  const parts: string[] = []
  if (nonEmpty(b.email)) parts.push(href(`mailto:${b.email}`, esc(b.email)))
  if (nonEmpty(b.phone)) parts.push(esc(b.phone))
  if (nonEmpty(b.location)) parts.push(esc(b.location))
  for (const l of b.links) {
    if (!nonEmpty(l.url)) continue
    const label = opts.pretty || !nonEmpty(l.label) ? prettyUrl(l.url) : l.label
    parts.push(href(l.url, esc(label)))
  }
  return parts
}

export function bullets(items: string[], env = 'itemize'): string {
  const list = items.filter(nonEmpty)
  if (!list.length) return ''
  return `\\begin{${env}}\n${list.map((b) => `  \\item ${inline(b)}`).join('\n')}\n\\end{${env}}\n`
}

export const linkLabel = (e: Entry): string =>
  esc(nonEmpty(e.urlLabel) ? e.urlLabel : prettyUrl(e.url))

/** Where an entry happened and its link, both kept: a link never pushes the location out. */
export const place = (e: Entry, sep = ' \\textbullet{} ', link = (h: string): string => h): string =>
  joined(sep, esc(e.location), nonEmpty(e.url) ? link(href(e.url, linkLabel(e))) : '')

/** A link-only entry (a project) can use the one-line layout; one with a date or place cannot. */
export const linkOnly = (e: Entry): boolean => nonEmpty(e.url) && !nonEmpty(e.date) && !nonEmpty(e.location)

/** `a, b` with blanks left out, so a missing field never leaves a stray separator. */
export const joined = (sep: string, ...parts: string[]): string => parts.filter(nonEmpty).join(sep)

/** "Label: value", or whichever half is filled in. */
export function skillText(r: SkillRow, bold = (s: string): string => `\\textbf{${s}}`): string {
  if (!nonEmpty(r.label)) return inline(r.value)
  if (!nonEmpty(r.value)) return bold(esc(r.label))
  return `${bold(`${esc(r.label)}:`)} ${inline(r.value)}`
}

const blankEntry = (e: Entry): boolean =>
  ![e.title, e.subtitle, e.date, e.location, e.url].some(nonEmpty) && !e.bullets.some(nonEmpty)

/** Drops what is hidden, and blank bullets, rows, list items and entries, before any template sees them. */
export function clean(raw: ResumeData): ResumeData {
  const data = shownData(raw)
  return {
    basics: { ...data.basics, links: data.basics.links.filter((l) => nonEmpty(l.url)) },
    sections: data.sections.map((s): Section => {
      if (s.kind === 'entries') return { ...s, items: s.items.filter((e) => !blankEntry(e)).map((e) => ({ ...e, bullets: e.bullets.filter(nonEmpty) })) }
      if (s.kind === 'skills') return { ...s, items: s.items.filter((r) => nonEmpty(r.label) || nonEmpty(r.value)) }
      if (s.kind === 'list') return { ...s, items: s.items.filter((l) => nonEmpty(l.text)) }
      return s
    })
  }
}

export function visible(sections: Section[]): Section[] {
  return sections.filter((s) => {
    if (s.kind === 'text') return nonEmpty(s.body)
    return s.items.length > 0
  })
}

export { esc, inline, nonEmpty }
