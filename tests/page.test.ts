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
    expect(out).toContain('\\linespread{0.94}\n\\AtBeginDocument{\\small}\n\\begin{document}')
  })
  it('round-trips through the file format and renders', () => {
    const doc = parseResume(JSON.stringify({ format: 'resume-builder', version: 1, template: 'classic', font: null, page: { paper: 'a4', fit: 1 }, data: {} }), ['classic'])!
    expect(doc.page).toEqual({ paper: 'a4', fit: 1 })
    expect(renderResume(doc)).toContain('a4paper')
  })
})
