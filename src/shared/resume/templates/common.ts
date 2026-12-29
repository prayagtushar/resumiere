import type { Basics, Entry, ListItem, ResumeData, Section, SkillRow } from '../types'
import { shownData } from '../shown'
import { esc, href, inline, nonEmpty, prettyUrl, running, tidy } from '../tex'

export interface RenderInput {
  data: ResumeData
  fontLine: string | null
  /** How much larger the text will be made afterwards, for what has to fit a width of its own. */
  scale?: number
}

export interface TemplateRenderer {
  id: string
  render(input: RenderInput): string
}

/** Page breaks that read well. A bullet's lines stay together, and \\rneed{len} starts a new
 *  page unless \\rneed's length of space is left, so a heading or entry title never sits alone
 *  at the foot of a page (the needspace package's trick, inlined: the offline bundle may lack
 *  it). Its stretchy glue is left out on purpose: TeX took that break even with a third of the
 *  page still empty. */
export const RNEED = `\\makeatletter\\clubpenalty=10000 \\@clubpenalty=10000 \\widowpenalty=10000 \\@secpenalty=0 \\makeatother
\\newcommand{\\rneed}[1]{\\par\\begingroup\\dimen0=\\dimexpr#1\\relax\\penalty-100\\vskip\\dimen0\\penalty9999\\vskip-\\dimen0\\endgroup}`

/** \\spread{title}{date}: the title on the left and the date flush right on its first line. A
 *  title too long for that wraps beside the date, at \\brk if there is one; a date too wide goes
 *  on a line of its own. Templates that include it also get \\rneed. (\\leavevmode: a color that comes
 *  first would count as the title's first line, and the date would stand above it.) */
export const SPREAD = `\\newsavebox\\spreadl\\newsavebox\\spreadr
\\newcommand{\\brk}{ }
\\newcommand{\\spread}[2]{\\par{\\sbox\\spreadl{#1}\\sbox\\spreadr{#2}\\dimen0=\\dimexpr\\linewidth\\ifdim\\wd\\spreadr>0pt-\\wd\\spreadr-1em\\fi\\relax\\leavevmode
  \\ifdim\\wd\\spreadl>\\dimen0 \\ifdim\\dimen0>.5\\linewidth \\parbox[t]{\\dimen0}{\\raggedright\\leavevmode\\def\\brk{\\penalty-200\\space}#1\\strut}\\hfill\\mbox{#2}%
    \\else#1\\unskip\\nobreak\\hfill\\penalty50\\hskip1em\\hbox{}\\nobreak\\hfill\\mbox{#2}\\parfillskip=0pt\\fi
  \\else#1\\hfill\\mbox{#2}\\fi\\par}\\nobreak}
${RNEED}`

/** \\csep{ | }: what stands between two contact details. Set as leaders, so it is left out
 *  where a long contact line breaks instead of dangling at the end of it. */
export const CSEP = `\\newsavebox\\csepbox
\\newcommand{\\csep}[1]{\\unskip\\sbox\\csepbox{#1}\\cleaders\\copy\\csepbox\\hskip\\wd\\csepbox\\ignorespaces}`

/** Text set in a narrow column that may wrap after . @ / - _ (emails, URLs). */
export const breakable = (text: string): string => text.split(/(?<=[./@\-_])/).map(esc).join('\\allowbreak{}')

export const font = (input: RenderInput, fallback: string): string => input.fontLine ?? fallback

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

/** Something short that must not break in the middle ("Athens, GA"). A long one may. */
export const whole = (tex: string, text: string, max = 60): string => (text.trim().length <= max ? `\\mbox{${tex}}` : tex)

/** The contact details as one line, or as many as they need: it only breaks between two of
 *  them. Needs CSEP. */
export const contactLine = (b: Basics, sep: string): string =>
  contacts(b, { pretty: true })
    .map((c) => whole(c, c.replace(/^\\href\{[^}]*\}/, '')))
    .join(`\\csep{${sep}}\n`)

export function bullets(items: string[], env = 'itemize', options = ''): string {
  const list = items.filter(nonEmpty)
  if (!list.length) return ''
  return `\\begin{${env}}${options}\n${list.map((b) => `  \\item ${running(b)}`).join('\n')}\n\\end{${env}}\n`
}

export const linkLabel = (e: Entry): string =>
  esc(nonEmpty(e.urlLabel) ? e.urlLabel : prettyUrl(e.url))

/** Where an entry happened and its link, both kept: a link never pushes the location out. */
export const place = (e: Entry, sep = ' \\textbullet{} ', link = (h: string): string => h): string =>
  joined(sep, esc(e.location), nonEmpty(e.url) ? link(href(e.url, linkLabel(e))) : '')

/** A link-only entry (a project) can use the one-line layout; one with a date or place cannot. */
export const linkOnly = (e: Entry): boolean => nonEmpty(e.url) && !nonEmpty(e.date) && !nonEmpty(e.location)

/** The two lines at the top of an entry, title and date over company and place. A missing field
 *  leaves no hole: without a company the place joins the date, and a company alone is the title. */
export function headOf(e: Entry, sep = ' \\textbar{} ', link = (h: string): string => h): { title: string; date: string; subtitle: string; place: string } {
  const [title, subtitle] = nonEmpty(e.title) ? [esc(e.title), esc(e.subtitle)] : [esc(e.subtitle), '']
  const where = place(e, undefined, link)
  return nonEmpty(subtitle) || !nonEmpty(where) ? { title, date: esc(e.date), subtitle, place: where } : { title, date: joined(sep, where, esc(e.date)), subtitle: '', place: '' }
}

/** Entries that are only a line or two need less air between them than ones with bullets. */
export const slim = (items: Entry[], i: number): boolean => !items[i].bullets.length && !items[i - 1]?.bullets.length

/** A date for a narrow column: a range breaks after its dash and nowhere else, so it reads
 *  "June 2020 –" over "August 2020". */
export function columnDate(date: string): string {
  const m = /^([^–—-]{4,17}[^\s–—-])(\s*[–—-])(\s*)([^\s–—-][^–—-]{3,17})$/.exec(date.trim())
  return m ? `\\mbox{${esc(m[1] + m[2])}}${m[3] ? ' ' : '\\allowbreak{}'}\\mbox{${esc(m[4])}}` : esc(date)
}

/** Short list items run on one line; sentences get bullets, or no one could tell them apart. */
export const runsOn = (items: ListItem[]): boolean => items.every((l) => l.text.length <= 60)

/** Short list items in a row, broken between two of them only. Needs CSEP. */
export const inlineList = (items: ListItem[], sep: string): string => items.map((l) => whole(inline(l.text), l.text)).join(`\\csep{${sep}} `)

/** `a, b` with blanks left out, so a missing field never leaves a stray separator. */
export const joined = (sep: string, ...parts: string[]): string => parts.filter(nonEmpty).join(sep)

/** "Label: value", or whichever half is filled in. */
export function skillText(r: SkillRow, bold = (s: string): string => `\\textbf{${s}}`): string {
  if (!nonEmpty(r.label)) return inline(r.value)
  if (!nonEmpty(r.value)) return bold(esc(r.label))
  return `${bold(`${esc(r.label)}:`)} ${inline(r.value)}`
}

/** A skill row with its label in a narrow column of \\datew. A long word may go beyond that: \\longlabel measures it, in
 *  the font and size of this page, and has the row without a column ready. */
export function labelRow(r: SkillRow, row: (label: string, value: string) => string, size = ''): string {
  const plain = `${row('', skillText(r))}\n`
  if (!nonEmpty(r.label) || !nonEmpty(r.value)) return plain
  const word = r.label.split(/(?<=[./@\-_])|\s+/).reduce((a, b) => (b.length > a.length ? b : a), '')
  const inColumn = `${row(breakable(r.label), inline(r.value))}\n`
  return word.length > 10 ? `\\longlabel{${size}${esc(word)}}{%\n${plain}}{%\n${inColumn}}` : inColumn
}
/** Preamble for \\longlabel, added only to documents that use it. */
export const LONG_LABEL = `\\newsavebox\\labelbox
\\newcommand\\longlabel[3]{\\sbox\\labelbox{#1}\\ifdim\\wd\\labelbox>\\datew #2\\else #3\\fi}
`

/** Skill rows with their labels in a column of their own, unless a label is missing or so long
 *  that it would eat the line. Needs tabularx. */
export function skillTable(items: SkillRow[], at = ''): string {
  if (!items.every((r) => nonEmpty(r.label) && nonEmpty(r.value) && r.label.length <= 24)) return items.map((r) => `${skillText(r)}\\par\n`).join('')
  const rows = items.map((r) => `  \\textbf{${esc(r.label)}} & ${inline(r.value)} \\\\`)
  return `\\begin{tabularx}{\\linewidth}${at}{@{}l>{\\raggedright\\arraybackslash}X@{}}\n${rows.join('\n')}\n\\end{tabularx}\\par\n`
}

const blankEntry = (e: Entry): boolean =>
  ![e.title, e.subtitle, e.date, e.location, e.url].some(nonEmpty) && !e.bullets.some(nonEmpty)

/** Every text in it as it was meant (see tidy). */
export const tidyAll = <T>(v: T): T => (typeof v === 'string' ? tidy(v) : Array.isArray(v) ? v.map(tidyAll) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, tidyAll(x)])) : v) as T

/** Drops what is hidden, and blank bullets, rows, list items and entries, before any template or export sees them. */
export function clean(raw: ResumeData): ResumeData {
  const data = tidyAll(shownData(raw))
  return {
    basics: { ...data.basics, links: data.basics.links.filter((l) => nonEmpty(l.url)) },
    sections: data.sections.map((s): Section => {
      if (s.kind === 'entries') return { ...s, items: s.items.filter((e) => !blankEntry(e)).map((e) => ({ ...e, bullets: e.bullets.filter(nonEmpty) })) }
      // A colon typed after a label is the one the page puts there.
      if (s.kind === 'skills') return { ...s, items: s.items.map((r) => ({ ...r, label: r.label.replace(/\s*:\s*$/, '') })).filter((r) => nonEmpty(r.label) || nonEmpty(r.value)) }
      if (s.kind === 'list') return { ...s, items: s.items.filter((l) => nonEmpty(l.text)) }
      return s
    })
  }
}

/** A resume with nothing in it still needs one box, or there is no page to show. */
export const blankPage = ({ basics, sections }: ResumeData): string =>
  [basics.name, basics.headline, ...contacts(basics)].some(nonEmpty) || visible(sections).length ? '' : '\\null\n'

export function visible(sections: Section[]): Section[] {
  return sections.filter((s) => {
    if (s.kind === 'text') return nonEmpty(s.body)
    return s.items.length > 0
  })
}

export { esc, href, inline, nonEmpty, running }
