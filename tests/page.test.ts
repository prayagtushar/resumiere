import { describe, expect, it } from 'vitest'
import { applyPage, renderResume } from '../src/shared/resume/templates'
import { parseResume } from '../src/shared/resume/parse'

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
  it('round-trips through the file format and renders', () => {
    const doc = parseResume(JSON.stringify({ format: 'resume-builder', version: 1, template: 'classic', font: null, page: { paper: 'a4', fit: 1 }, data: {} }), ['classic'])!
    expect(doc.page).toEqual({ paper: 'a4', fit: 1 })
    expect(renderResume(doc)).toContain('a4paper')
  })
})

describe('two-column with nothing in the right column', () => {
  it('runs full width instead of leaving the right column blank', async () => {
    const { sampleFor } = await import('../src/shared/resume/samples')
    const data = sampleFor('two-column')
    const doc = { format: 'resume-builder' as const, version: 1 as const, template: 'two-column', font: null, data }
    expect(renderResume(doc)).toContain('\\begin{paracol}')
    data.sections.forEach((s) => (s.column = 'main'))
    expect(renderResume(doc)).not.toContain('\\begin{paracol}')
  })
})
