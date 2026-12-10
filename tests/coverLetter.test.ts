import { describe, expect, it } from 'vitest'
import { renderCoverLetter } from '../src/shared/resume/coverLetter'
import { parseResume } from '../src/shared/resume/parse'

const doc = (template: string) =>
  parseResume(JSON.stringify({ format: 'resume-builder', version: 1, template, font: null, page: { paper: 'a4', fit: 0 }, data: { basics: { name: 'Ada Q. Example', headline: 'Platform Engineer', email: 'ada@example.org', phone: '', location: 'Lisbon', links: [] }, sections: [] } }), ['classic', 'modern'])!

describe('cover letter', () => {
  it('reuses the resume preamble and paper size', () => {
    const tex = renderCoverLetter(doc('classic'), { company: 'Acme & Co', role: 'SRE' })
    expect(tex).toContain('a4paper')
    expect(tex).toContain('Acme \\& Co')
    expect(tex.match(/\\begin\{document\}/g)).toHaveLength(1)
    expect(tex.trim().endsWith('\\end{document}')).toBe(true)
  })
  it('leaves visible gaps when no role or company is given', () => {
    const tex = renderCoverLetter(doc('classic'))
    expect(tex).toContain('the [Role] position at [Company].')
    expect(tex).not.toMatch(/your team|the role at/)
  })

  it('colours the name with the template accent', () => {
    expect(renderCoverLetter(doc('modern'))).toContain('{\\color{accent}Ada Q. Example}')
  })
})
