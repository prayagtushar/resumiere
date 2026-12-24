import { describe, expect, it } from 'vitest'
import { texIgnoreList, texProse } from '../src/shared/resume/spelling'
import { renderResume } from '../src/shared/resume/templates'
import { samples } from '../src/shared/resume/samples'

const doc = (body: string): string => `\\documentclass{article}\n\\usepackage{xcolor}\n\\begin{document}\n${body}\n\\end{document}\n`
const prose = (body: string): string[] => texProse(doc(body)).map((p) => p.text.replace(/\s+/g, ' ').trim())

describe('LaTeX spell check: what counts as prose', () => {
  it('skips the preamble, comments, maths, URLs, command names and layout arguments', () => {
    const out = prose(
      [
        'Managment of a teem. % a coment with typoes',
        'Energy is $E = mc^2 speling$ and \\(x + wrold\\).',
        '\\[ \\int prooof \\]',
        '\\vspace{4pt}\\textbf{Platfrom} work at \\href{https://exmaple.com/a}{Portfolio sitee}.',
        '\\textcolor{teel}{Colored textt} \\href{https://github.com/jane}{github.\\allowbreak{}com/jane}',
        'Email jane@exmaple.com or visit exmaple.io/path. 40\\% better.'
      ].join('\n')
    ).join(' | ')
    for (const w of ['Managment', 'Platfrom', 'sitee', 'textt']) expect(out).toContain(w)
    for (const w of ['coment', 'speling', 'wrold', 'prooof', 'exmaple', 'teel', 'vspace', '4pt', 'github', 'usepackage', 'xcolor']) expect(out).not.toContain(w)
  })

  it('keeps offsets, so a typo maps back to its place in the source', () => {
    const src = doc('Hello \\textbf{wrold} and \\emph{agian}.')
    for (const p of texProse(src)) for (const m of p.text.matchAll(/\p{L}+/gu)) expect(src.slice(p.from + m.index!, p.from + m.index! + m[0].length)).toBe(m[0])
  })

  it('does not run away on a half-typed argument', () => {
    expect(prose('\\href{https://x.io}{Home pagee\nSecond line with a typpo.').join(' ')).toContain('typpo')
  })

  it('leaves names alone: short capitalised runs and capitalised words in a row', () => {
    const p = texProse(doc('{\\LARGE Okonkwo Adebayo}\\\\\nSpoke at the Northshore Medical Seminar on staffing.'))
    const ignore = texIgnoreList(p)
    for (const w of ['Okonkwo', 'Adebayo', 'Northshore']) expect(ignore).toContain(w)
    expect(ignore).not.toContain('staffing')
  })

  it('every bundled template yields its sample text and no LaTeX', () => {
    for (const id of Object.keys(samples)) {
      const src = renderResume({ format: 'resume-builder', version: 1, template: id, font: null, data: samples[id] })
      const text = texProse(src).map((p) => p.text).join(' ')
      expect(text, id).not.toMatch(/\\|begin|documentclass|fontspec|selectfont/)
      for (const b of samples[id].sections.flatMap((s) => (s.kind === 'entries' ? s.items.flatMap((e) => e.bullets) : [])).slice(0, 3)) {
        const first = b.replace(/\*+/g, '').split(/\s+/).slice(0, 2).join(' ')
        expect(text.replace(/\s+/g, ' '), `${id}: ${first}`).toContain(first)
      }
    }
  })
})
