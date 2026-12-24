import type { PageSetup, ResumeDoc } from '../types'
import { accentTex } from '../accent'
import { mainFontLine } from '../fonts'
import { FALLBACK_PREAMBLE, EMOJI_PREAMBLE } from '../tex'
import { clean, type TemplateRenderer } from './common'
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

export const renderers: Record<string, TemplateRenderer> = Object.fromEntries(
  [classic, executive, twoColumn, modern, compact, academic, minimal, sidebar, timeline, engineer, bold].map((r) => [r.id, r])
)

/** Templates that place `column: 'side'` sections in a second column, and where it sits. */
export const SIDE_COLUMN: Record<string, 'left' | 'right'> = { 'two-column': 'right', sidebar: 'left' }

/** Adds the fallback-font macro to a document that uses it (and only then). */
export function withFallback(tex: string): string {
  const add = [
    tex.includes('\\rbfb{') && !tex.includes('\\newcommand\\rbfb') ? FALLBACK_PREAMBLE : '',
    tex.includes('\\rbemoji{') && !tex.includes('\\newcommand\\rbemoji') ? EMOJI_PREAMBLE : ''
  ].join('')
  return add ? tex.replace('\\begin{document}', `${add}\\begin{document}`) : tex
}

/** Lets a line that cannot hyphenate (fallback-font scripts, long names) loosen instead of sticking out. */
const stretchy = (tex: string): string =>
  tex.includes('\\emergencystretch') ? tex : tex.replace('\\begin{document}', '\\setlength{\\emergencystretch}{2em}\n\\begin{document}')

export function renderResume(doc: ResumeDoc): string {
  const r = renderers[doc.template] ?? classic
  const tex = accentTex(r.render({ data: clean(doc.data), fontLine: mainFontLine(doc.font) }), r.id, doc.accent)
  return applyPage(withFallback(stretchy(tex)), doc.page)
}

export const FIT_STEPS = ['Template default', 'Smaller margins', 'Smaller margins, tighter lines', 'Smaller margins, tighter lines, smaller text'] as const

export function applyPage(tex: string, page: PageSetup | undefined): string {
  if (!page) return tex
  let out = page.paper === 'a4' ? tex.replace(/\\documentclass\[([^\]]*)letterpaper/, '\\documentclass[$1a4paper') : tex
  if (page.fit > 0) out = fit(out, page.fit as 1 | 2 | 3)
  return out
}

/** Minimal's label column and the gap after it. */
const LABEL_COLUMN_IN = 1.15

const num = (n: number): string => String(Number(n.toFixed(2)))

/**
 * Each step squeezes the whole layout, not just the outer margins: margins and
 * the gap between columns, every fixed vertical gap, and (last step) every
 * font size, including the explicit \fontsize ones most templates use.
 * Column ratios are relative, so both columns widen together.
 */
function fit(tex: string, step: 1 | 2 | 3): string {
  const margin = 1 - 0.15 * step
  const gap = 1 - 0.2 * step
  const text = step >= 3 ? 0.94 : 1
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
  if (text < 1) out = out.replace(/\\fontsize\{([\d.]+)\}\{([\d.]+)\}/g, (_m, a: string, b: string) => `\\fontsize{${num(Number(a) * text)}}{${num(Number(b) * text)}}`)
  // An 11pt template steps its class down a size, which also shrinks text it
  // sets with a local \small; a 10pt one switches the body to \small.
  const classDown = step >= 3 && /\\documentclass\[11pt/.test(out)
  if (classDown) out = out.replace(/\\documentclass\[11pt/, '\\documentclass[10pt')
  const extra = [step >= 2 ? '\\linespread{0.94}' : '', step >= 3 && !classDown ? '\\AtBeginDocument{\\small}' : ''].filter(Boolean).join('\n')
  if (extra) out = out.replace('\\begin{document}', `${extra}\n\\begin{document}`)
  return out
}
