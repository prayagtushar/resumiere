import type { PageSetup, ResumeDoc, Section } from '../types'
import { accentTex } from '../accent'
import { mainFontLine } from '../fonts'
import { plainName } from '../name'
import { EMOJI_PREAMBLE, esc, FALLBACK_PREAMBLE, tidy } from '../tex'
import { clean, LONG_LABEL, type TemplateRenderer } from './common'
import { classic } from './classic'
import { executive } from './executive'
import { twoColumn } from './twoColumn'
import { modern } from './modern'
import { compact } from './compact'
import { academic } from './academic'
import { minimal } from './minimal'
import { sidebar } from './sidebar'
import { timeline } from './timeline'
import { engineer } from './engineer'
import { bold } from './bold'
import { ours } from '../ours'

export const renderers: Record<string, TemplateRenderer> = Object.fromEntries(
  [classic, executive, twoColumn, modern, compact, academic, minimal, sidebar, timeline, engineer, bold].map((r) => [r.id, r])
)

/** Templates that place `column: 'side'` sections in a second column, and where it sits. */
export const SIDE_COLUMN: Record<string, 'left' | 'right'> = { 'two-column': 'right', sidebar: 'left' }

/** Skills and lists of short things: what a narrow column is for. */
const isShort = (s: Section): boolean => s.kind === 'skills' || (s.kind === 'list' && s.items.every((l) => l.text.length <= 90))
/** Sections that read well beside the jobs. The jobs themselves stay in the wide column. */
const BESIDE_JOBS = /educat|degree|leadership|involvement|volunteer|communit|activit|organi[sz]ation|membership|affiliation|certif|licen[cs]|award|hono[u]?r|scholarship|training|course/i

/** Roughly how many lines a section takes in Two Column, where this many letters fit on one. */
function linesOf(s: Section, letters: number): number {
  const lines = (t: string): number => Math.ceil(t.length / letters)
  const sum = (ns: number[]): number => ns.reduce((a, b) => a + b, 0)
  if (s.kind === 'text') return 2 + lines(s.body)
  if (s.kind === 'skills') return 2 + sum(s.items.map((r) => lines(`${r.label}: ${r.value}`)))
  if (s.kind === 'list') return 2 + sum(s.items.map((l) => lines(l.text)))
  return 2 + sum(s.items.map((e) => 0.6 + lines(e.title) + lines(e.subtitle) + (e.date || e.location ? 1 : 0) + sum(e.bullets.map(lines))))
}

/** Which sections to set in the second column, or null when it is better left out. The sidebar takes the short
 *  ones. In Two Column the sides come out about as long, or fit on a page anyway: white space there costs one. */
export function fillSide(sections: Section[], template: string): Section[] | null {
  const shown = sections.filter((s) => !s.hidden)
  const side = shown.filter(isShort)
  if (!side.length || side.length === shown.length) return null
  if (SIDE_COLUMN[template] === 'right') {
    const heights = (inSide: Section[]): [number, number] => [shown.reduce((n, s) => n + (inSide.includes(s) ? 0 : linesOf(s, 62)), 0), inSide.reduce((n, s) => n + linesOf(s, 36), 0)]
    // The shortest first, while each one evens out the two.
    for (const s of shown.filter((x) => !side.includes(x) && x.kind === 'entries' && BESIDE_JOBS.test(x.title)).sort((a, b) => linesOf(a, 36) - linesOf(b, 36)))
      if (Math.max(...heights([...side, s])) < Math.max(...heights(side))) side.push(s)
    const [wide, narrow] = heights(side)
    if (narrow < wide * (wide < 46 ? 0.25 : 0.45)) return null
  }
  return sections.map((s) => (side.includes(s) ? { ...s, column: 'side' } : s))
}

/** The resume in another template. One with a second column looks like its picture only with something in
 *  it, so what suits it goes there, unless someone has said what goes where. */
export function withTemplate(doc: ResumeDoc, template: string): ResumeDoc {
  const { sections } = doc.data
  const bare = sections.map(({ column: _, ...s }) => s as Section)
  const sides = (list: Section[] | null): string => (list ?? bare).map((s) => s.column === 'side').join()
  // Sections placed here for the last template are placed again for this one.
  const byHand = sections.some((s) => s.column === 'main') || !Object.keys(SIDE_COLUMN).some((t) => sides(fillSide(bare, t)) === sides(sections))
  if (!SIDE_COLUMN[template] || (byHand && sections.some((s) => s.column))) return { ...doc, template }
  return { ...doc, template, data: { ...doc.data, sections: fillSide(bare, template) ?? bare } }
}

/** Adds the macros for other scripts, emoji and long labels to a document that uses them (and only then). */
export function withFallback(tex: string): string {
  const add = [
    tex.includes('\\rbfb{') && !tex.includes('\\newcommand\\rbfb') ? FALLBACK_PREAMBLE : '',
    tex.includes('\\rbemoji{') && !tex.includes('\\newcommand\\rbemoji') ? EMOJI_PREAMBLE : '',
    tex.includes('\\longlabel{') && !tex.includes('\\newcommand\\longlabel') ? LONG_LABEL : ''
  ].join('')
  return add ? tex.replace('\\begin{document}', `${add}\\begin{document}`) : tex
}

/** Lets a line that cannot hyphenate (fallback-font scripts, long names) loosen instead of sticking out. */
const stretchy = (tex: string): string =>
  tex.includes('\\emergencystretch') ? tex : tex.replace('\\begin{document}', '\\setlength{\\emergencystretch}{2em}\n\\begin{document}')

/** What the PDF says about itself: the title a browser puts on its tab, and the language a screen reader speaks. */
function about(tex: string, person: string, what: string): string {
  const name = tidy(person).replace(/[\\{}%#$&^_~]/g, ' ').replace(/\s+/g, ' ').trim()
  const title = [name, what].filter(Boolean).join(' – ')
  return tex.replace('\\begin{document}', () => `\\hypersetup{pdftitle={${title}},${name ? `pdfauthor={${name}},` : ''}pdflang={en}}\n\\begin{document}`)
}

export function renderResume(doc: ResumeDoc, what = 'Resume'): string {
  return ours(rendered(doc, what))
}

function rendered(doc: ResumeDoc, what: string): string {
  const r = renderers[doc.template] ?? classic
  // Roomy margins leave Sidebar's panel a little narrower too.
  const scale = doc.page?.size === 'large' || doc.page?.fit === -1 ? TEXT_SIZES[doc.page.size ?? 'normal'].by * (doc.page.fit === -1 ? 1.05 : 1) : 1
  const tex = accentTex(r.render({ data: clean(doc.data), fontLine: mainFontLine(doc.font), scale }), r.id, doc.accent)
  const page = applyPage(withFallback(stretchy(tex)), doc.page)
  return about(doc.page?.numbers ? numbered(page, plainName(doc.data.basics.name)) : page, doc.data.basics.name, what)
}

/** "Jordan Ellis · Page 2" at the foot of every page after the first, clear of the text. */
const numbered = (tex: string, person: string): string =>
  tex
    .replace(/(\\usepackage\[[^\]]*bottom=)([\d.]+)in/, (_m, pre: string, n: string) => `${pre}${Math.max(0.5, Number(n)).toFixed(2)}in`)
    .replace(
      '\\begin{document}',
      () => `\\AddToHook{shipout/foreground}{\\ifnum\\value{page}>1 \\put(\\dimexpr1in+\\hoffset+\\oddsidemargin+\\textwidth\\relax,-\\dimexpr\\paperheight-0.28in\\relax){\\makebox[0pt][r]{\\normalfont\\fontsize{8.5}{10}\\selectfont\\color[HTML]{666666}${person ? `${esc(person)} · ` : ''}Page \\thepage}}\\fi}\n\\begin{document}`
    )

/** What a step of the spacing is called, and what it does. */
export const FIT_STEPS: Record<PageSetup['fit'], { name: string; does: string }> = {
  [-1]: { name: 'Roomy', does: 'Wider margins, more space between lines' },
  0: { name: 'Normal', does: 'Template default' },
  1: { name: 'Snug', does: 'Smaller margins' },
  2: { name: 'Tight', does: 'Smaller margins, tighter lines' },
  3: { name: 'Tightest', does: 'Smaller margins, tighter lines, smaller text' }
}
/** What each step multiplies: margins, gaps, line height and text. */
export const STEP: Record<PageSetup['fit'], { margin: number; gap: number; line?: number; text: number }> = {
  [-1]: { margin: 1.35, gap: 1.6, line: 1.08, text: 1 },
  0: { margin: 1, gap: 1, text: 1 },
  1: { margin: 0.85, gap: 0.8, text: 1 },
  2: { margin: 0.7, gap: 0.6, line: 0.94, text: 1 },
  3: { margin: 0.55, gap: 0.4, line: 0.94, text: 0.94 }
}

export const TEXT_SIZES = { small: { name: 'Small', by: 0.93 }, normal: { name: 'Normal', by: 1 }, large: { name: 'Large', by: 1.1 } } as const

/** The text of a job, in points, as each template sets it. */
const BODY: Record<string, number> = { classic: 11, executive: 10.4, 'two-column': 10.4, modern: 10.5, compact: 10.2, academic: 11.5, minimal: 10, sidebar: 10.3, timeline: 10.4, engineer: 10, bold: 9.6 }
export const bodySize = (doc: ResumeDoc): number => (BODY[doc.template] ?? BODY.classic) * TEXT_SIZES[doc.page?.size ?? 'normal'].by * STEP[doc.page?.fit ?? 0].text

export function applyPage(tex: string, page: PageSetup | undefined): string {
  if (!page) return tex
  let out = page.paper === 'a4' ? tex.replace(/\\documentclass\[([^\]]*)letterpaper/, '\\documentclass[$1a4paper') : tex
  if (page.size) out = resize(out, TEXT_SIZES[page.size].by * STEP[page.fit].text)
  if (page.fit) out = fit(out, page.fit, !page.size)
  return out
}

/** Minimal's label column and the gap after it. */
const LABEL_COLUMN_IN = 1.15

const num = (n: number): string => String(Number(n.toFixed(2)))

/** LaTeX's named sizes and their line heights, by the size of the class. */
const NAMED: Record<string, Record<string, [number, number]>> = {
  10: { normalsize: [10, 12], small: [9, 11], large: [12, 14] },
  11: { normalsize: [10.95, 13.6], small: [10, 12], large: [12, 14], LARGE: [17.28, 22], Huge: [24.88, 30] }
}
/** Nothing named gets smaller than this. Below it Modern's bullets would need a font that isn't there offline, too. */
const SMALLEST = 8
const FONTSIZE = /\\fontsize\{([\d.]+)\}\{([\d.]+)\}/g
const sized = (tex: string, by: number): string => tex.replace(FONTSIZE, (_m, a: string, b: string) => `\\fontsize{${num(Number(a) * by)}}{${num(Number(b) * by)}}`)

/** All text larger or smaller by the same amount: the sizes in points, and the named ones. */
function resize(tex: string, by: number): string {
  const named = Object.entries(NAMED[tex.match(/\\documentclass\[(\d+)pt/)?.[1] ?? ''] ?? {})
    .filter(([name]) => name === 'normalsize' || new RegExp(`\\\\${name}(?![a-zA-Z])`).test(tex))
    .map(([name, [size, line]]) => `\\renewcommand\\${name}{\\@setfontsize\\${name}{${num(Math.max(SMALLEST, size * by))}}{${num(line * by)}}}`)
  return (
    sized(tex, by)
      // A column of dates is as wide as its text needs.
      .replace(/(\\setlength\\(?:datew|bodyin)\{)([\d.]+)in\}/g, (_m, pre: string, n: string) => `${pre}${num(Number(n) * Math.max(1, by))}in}`)
      .replace('\\begin{document}', () => (named.length ? `\\makeatletter\n${named.join('\n')}\n\\makeatother\n\\normalsize\n\\begin{document}` : '\\begin{document}'))
  )
}

/**
 * Each step squeezes or loosens the whole layout, not just the outer margins:
 * margins and the gap between columns, every fixed vertical gap, and (last step)
 * every font size, including the explicit \fontsize ones most templates use.
 * Column ratios are relative, so both columns widen together.
 */
function fit(tex: string, step: PageSetup['fit'], ownText: boolean): string {
  const { margin, gap, line } = STEP[step]
  const text = ownText ? STEP[step].text : 1
  // A template with a hanging label column keeps that column at full width.
  const hanging = tex.includes('\\newlength\\labelw') ? LABEL_COLUMN_IN : 0
  let out = tex.replace(/\\usepackage\[([^\]]*)\]\{geometry\}/, (_m, opts: string) =>
    `\\usepackage[${opts.replace(/(\w+)=([\d.]+)in/g, (_x, side: string, n: string) => {
      const v = Number(n)
      if (v === 0) return `${side}=0in`
      const keep = side === 'left' ? hanging : 0
      return `${side}=${(keep + Math.max(0.3, (v - keep) * margin)).toFixed(2)}in`
    })}]{geometry}`
  )
  out = out.replace(/(\\setlength\{\\columnsep\}\{)([\d.]+)in\}/, (_m, pre: string, n: string) => `${pre}${num(Number(n) * margin)}in}`)
  // Fixed vertical gaps: \vspace{4pt}, \addvspace{9pt}, itemsep=2pt, \\[3pt], titlesec spacing.
  out = out.replace(/(\\(?:add)?vspace\*?\{|itemsep=|topsep=|\\\\\[)([\d.]+)pt/g, (_m, pre: string, n: string) => `${pre}${num(Number(n) * gap)}pt`)
  out = out.replace(/(\\titlespacing\*?\{\\\w+\}\{[^}]*\})\{([\d.]+)pt\}\{([\d.]+)pt\}/g, (_m, pre: string, a: string, b: string) => `${pre}{${num(Number(a) * gap)}pt}{${num(Number(b) * gap)}pt}`)
  if (text < 1) out = sized(out, text)
  // An 11pt template steps its class down a size, which also shrinks text it
  // sets with a local \small; a 10pt one switches the body to \small.
  const classDown = text < 1 && /\\documentclass\[11pt/.test(out)
  if (classDown) out = out.replace(/\\documentclass\[11pt/, '\\documentclass[10pt')
  const extra = [line ? `\\linespread{${line}}` : '', text < 1 && !classDown ? '\\AtBeginDocument{\\small}' : ''].filter(Boolean).join('\n')
  if (extra) out = out.replace('\\begin{document}', `${extra}\n\\begin{document}`)
  return out
}
