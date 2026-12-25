import { describe, expect, it } from 'vitest'
import { applyPage, bodySize, renderers, renderResume } from '../src/shared/resume/templates'
import { renderLetter } from '../src/shared/resume/letter'
import { parseResume } from '../src/shared/resume/parse'
import { sampleFor } from '../src/shared/resume/samples'
import type { PageSetup } from '../src/shared/resume/types'

const tex = '\\documentclass[11pt,letterpaper]{article}\n\\usepackage[top=0in,bottom=0.4in,left=0.6in,right=0.6in]{geometry}\n\\begin{document}\nx\n\\end{document}'

describe('page setup', () => {
  it('leaves the template alone by default', () => expect(applyPage(tex, undefined)).toBe(tex))
  it('switches to A4', () => expect(applyPage(tex, { paper: 'a4', fit: 0 })).toContain('[11pt,a4paper]'))
  it('shrinks margins and tightens spacing per fit step', () => {
    const out = applyPage(tex, { paper: 'letter', fit: 3 })
    expect(out).toContain('top=0in,bottom=0.30in,left=0.33in,right=0.33in')
    // An 11pt template drops a class size (its local \\small shrinks too); a 10pt one switches to \\small.
    expect(out).toContain('\\documentclass[10pt')
    expect(out).toContain('\\linespread{0.94}\n\\begin{document}')
    const ten = applyPage(tex.replace('[11pt', '[10pt'), { paper: 'letter', fit: 3 })
    expect(ten).toContain('\\linespread{0.94}\n\\AtBeginDocument{\\small}\n\\begin{document}')
  })
  it('gives the margins and lines more room a step below the default', () => {
    const out = applyPage(tex, { paper: 'letter', fit: -1 })
    expect(out).toContain('top=0in,bottom=0.54in,left=0.81in,right=0.81in')
    expect(out).toContain('\\linespread{1.08}\n\\begin{document}')
    expect(out).toContain('\\documentclass[11pt')
  })
  it('makes all text larger or smaller, sizes with a name too', () => {
    const own = tex.replace('\nx\n', '\n\\fontsize{10}{12}\\selectfont {\\small x} {\\LARGE y} \\largest\n')
    const large = applyPage(own, { paper: 'letter', fit: 0, size: 'large' })
    expect(large).toContain('\\fontsize{11}{13.2}')
    expect(large).toContain('\\renewcommand\\normalsize{\\@setfontsize\\normalsize{12.04}{14.96}}')
    expect(large).toContain('\\renewcommand\\small{\\@setfontsize\\small{11}{13.2}}')
    expect(large).toContain('\\renewcommand\\LARGE{\\@setfontsize\\LARGE{19.01}{24.2}}')
    // Only the names it uses.
    expect(large).not.toContain('\\renewcommand\\large')
    // The tightest step makes small text smaller still, but nothing with a name under 8pt.
    const least = applyPage(own.replace('[11pt', '[10pt'), { paper: 'letter', fit: 3, size: 'small' })
    expect(least).toContain('\\fontsize{8.74}{10.49}')
    expect(least).toContain('\\@setfontsize\\small{8}{9.62}')
    expect(least).not.toContain('\\AtBeginDocument{\\small}')
  })
  it('knows how large the text of each template is', () => {
    for (const id of Object.keys(renderers)) {
      const doc = { format: 'resume-builder' as const, version: 1 as const, template: id, font: null, data: sampleFor(id) }
      const out = renderResume(doc)
      const set = Number(out.match(/\\begin\{document\}[^{]*(?:\\color\{ink\}\s*)?\\fontsize\{([\d.]+)\}/)?.[1] ?? (out.includes('before=\\small') ? 10 : 10.95))
      expect(Math.abs(bodySize(doc) - set), id).toBeLessThan(0.06)
      expect(bodySize({ ...doc, page: { paper: 'letter', fit: 3, size: 'large' } })).toBeCloseTo(bodySize(doc) * 1.1 * 0.94)
    }
  })
  it('keeps a long name inside the sidebar when the text is large', () => {
    const data = sampleFor('sidebar')
    data.basics.name = 'Wilhelmina Featherstonehaugh'
    // As large as its longest word lets it be: 13.5 in a panel of the usual width.
    const at = (page?: PageSetup): number => Number(renderResume({ format: 'resume-builder', version: 1, template: 'sidebar', font: null, data, ...(page && { page }) }).match(/\\semibold\\fontsize\{([\d.]+)\}\{[\d.]+\}\\selectfont Wil/)![1])
    expect(at()).toBe(13)
    expect(at({ paper: 'letter', fit: 0, size: 'large' })).toBeLessThanOrEqual(13.5)
    expect(at({ paper: 'letter', fit: -1, size: 'large' })).toBeLessThanOrEqual(13.5 / 1.05)
  })
  it('puts the name and the page number at the foot, clear of the text', () => {
    const doc = (page?: PageSetup, name = 'MARIA DE LA CRUZ, RN'): string => {
      const data = sampleFor('executive')
      data.basics.name = name
      return renderResume({ format: 'resume-builder', version: 1, template: 'executive', font: null, data, ...(page && { page }) })
    }
    const on = doc({ paper: 'letter', fit: 3, numbers: true })
    expect(on).toContain('\\ifnum\\value{page}>1')
    expect(on).toContain('Maria de la Cruz · Page \\thepage')
    expect(on).toContain('bottom=0.50in')
    expect(doc({ paper: 'letter', fit: 3 })).not.toContain('thepage')
    expect(doc({ paper: 'letter', fit: 0, numbers: true }, '')).toContain('\\color[HTML]{666666}Page \\thepage')
    // A letter is a page of its own.
    const letter = { to: '', greeting: 'Dear Dana,', body: 'Hello.', closing: 'Sincerely,' }
    expect(renderLetter({ format: 'resume-builder', version: 1, template: 'classic', font: null, data: sampleFor('classic'), page: { paper: 'letter', fit: 0, numbers: true }, letter })).not.toContain('thepage')
  })
  it('round-trips through the file format and renders', () => {
    const doc = parseResume(JSON.stringify({ format: 'resume-builder', version: 1, template: 'classic', font: null, page: { paper: 'a4', fit: 1 }, data: {} }), ['classic'])!
    expect(doc.page).toEqual({ paper: 'a4', fit: 1 })
    expect(renderResume(doc)).toContain('a4paper')
    const page = (page: unknown): unknown => parseResume(JSON.stringify({ format: 'resume-builder', version: 1, template: 'classic', font: null, page, data: {} }), ['classic'])!.page
    expect(page({ paper: 'letter', fit: -1, size: 'large' })).toEqual({ paper: 'letter', fit: -1, size: 'large' })
    expect(page({ paper: 'letter', fit: 0, size: 'small' })).toEqual({ paper: 'letter', fit: 0, size: 'small' })
    expect(page({ paper: 'letter', fit: 0, numbers: true })).toEqual({ paper: 'letter', fit: 0, numbers: true })
    // What an older file or somebody else's has in there.
    expect(page({ paper: 'letter', fit: 7, size: 'huge' })).toBeUndefined()
  })
})

describe('two-column with nothing in the right column', () => {
  it('runs full width instead of leaving the right column blank', () => {
    const data = sampleFor('two-column')
    const doc = { format: 'resume-builder' as const, version: 1 as const, template: 'two-column', font: null, data }
    expect(renderResume(doc)).toContain('\\begin{paracol}')
    data.sections.forEach((s) => (s.column = 'main'))
    expect(renderResume(doc)).not.toContain('\\begin{paracol}')
  })
})
