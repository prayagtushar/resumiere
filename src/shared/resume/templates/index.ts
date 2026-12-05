import type { PageSetup, ResumeDoc } from '../types'
import { mainFontLine } from '../fonts'
import type { TemplateRenderer } from './common'
import { classic } from './classic'
import { executive } from './executive'
import { twoColumn } from './twoColumn'
import { modern } from './modern'
import { compact } from './compact'
import { academic } from './academic'
import { minimal } from './minimal'

export const renderers: Record<string, TemplateRenderer> = Object.fromEntries(
  [classic, executive, twoColumn, modern, compact, academic, minimal].map((r) => [r.id, r])
)

export function renderResume(doc: ResumeDoc): string {
  const r = renderers[doc.template] ?? classic
  return applyPage(r.render({ data: doc.data, fontLine: mainFontLine(doc.font) }), doc.page)
}

export const FIT_STEPS = ['Template default', 'Smaller margins', 'Smaller margins, tighter lines', 'Smaller margins, tighter lines, smaller text'] as const

export function applyPage(tex: string, page: PageSetup | undefined): string {
  if (!page) return tex
  let out = page.paper === 'a4' ? tex.replace(/\\documentclass\[([^\]]*)letterpaper/, '\\documentclass[$1a4paper') : tex
  if (page.fit > 0) {
    const k = 1 - 0.15 * page.fit
    out = out.replace(/\\usepackage\[([^\]]*)\]\{geometry\}/, (_m, opts: string) =>
      `\\usepackage[${opts.replace(/([\d.]+)in/g, (_x, n: string) => (Number(n) === 0 ? '0in' : `${Math.max(0.3, Number(n) * k).toFixed(2)}in`))}]{geometry}`
    )
    const extra = [page.fit >= 2 ? '\\linespread{0.94}' : '', page.fit >= 3 ? '\\AtBeginDocument{\\small}' : ''].filter(Boolean).join('\n')
    if (extra) out = out.replace('\\begin{document}', `${extra}\n\\begin{document}`)
  }
  return out
}
