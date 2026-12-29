import { describe, expect, it } from 'vitest'
import { esc, inline, prettyUrl } from '../src/shared/resume/tex'
import { mainFontLine, replaceMainFont } from '../src/shared/resume/fonts'
import { renderResume, renderers, withTemplate } from '../src/shared/resume/templates'
import { resumeFileName, samples } from '../src/shared/resume/samples'
import { blankData } from '../src/shared/resume/blank'
import type { ResumeDoc, Section } from '../src/shared/resume/types'

describe('escaping user text for LaTeX', () => {
  it('escapes every special character', () => {
    expect(esc('50% of $10 & #1_a {b} ~ ^ \\ | <>')).toBe(
      '50\\% of \\$10 \\& \\#1\\_a \\{b\\} \\textasciitilde{} \\textasciicircum{} \\textbackslash{} \\textbar{} \\textless{}\\textgreater{}'
    )
  })

  it('supports **bold**, *italic* and [links](url), escaping inside them', () => {
    expect(inline('Cut costs **40%** for *R&D* — see [docs](https://x.com/a_b#c)')).toBe(
      'Cut costs \\textbf{40\\%} for \\textit{R\\&D} — see \\href{https://x.com/a_b\\#c}{docs}'
    )
  })

  it('leaves Latin unicode alone and marks other scripts for the fallback font', () => {
    expect(esc('Zoë – Müller')).toBe('Zoë – Müller')
    expect(esc('日本 ok')).toBe('\\rbfb{"65E5}{日本} ok')
    expect(esc('Ωa')).toBe('\\rbfb{"3A9}{Ω}a')
    // Emoji go to the bundled emoji font whole: skin tones, ZWJ joins, flags, keycaps.
    expect(esc('Hi 👩🏽‍💻 🇯🇵1️⃣!')).toBe('Hi \\rbemoji{👩🏽‍💻} \\rbemoji{🇯🇵1️⃣}!')
    expect(esc('❤️ vs ❤ ✓')).toBe('\\rbemoji{❤️} vs \\rbfb{"2764}{❤} \\rbfb{"2713}{✓}')
    expect(esc('100% 🚀 & #1')).toBe('100\\% \\rbemoji{🚀} \\& \\#1')
    // A NUL in pasted text can't be mistaken for the internal placeholder.
    expect(esc('a\u00000\u0000b')).toBe('a0b')
  })

  it('makes pasted text wrap like typed text, with nothing in it that prints as a box', () => {
    expect(esc('Led\u00a0six\u202fpeople\u3000here')).toBe('Led six people here')
    expect(esc('zero\u200bwidth\ufeff and a lone \ud83d half\u200d.')).toBe('zerowidth and a lone  half.')
    expect(esc('two\r\n\r\nparagraphs\u2029in a title')).toBe('two paragraphs in a title')
    // A paragraph keeps its breaks.
    expect(inline('one\r\n\r\ntwo')).toBe('one\n\ntwo')
  })

  it('gives a link typed without https:// a real address, and prints one that goes nowhere as plain text', () => {
    expect(inline('[site](example.com/a) [mail](ana@example.com) [no](javascript:x) [none](notes)')).toBe('\\href{https://example.com/a}{site} \\href{mailto:ana@example.com}{mail} no none')
    // A pasted link can carry a blank line in its words; inside \href that ends the paragraph and nothing compiles.
    expect(inline('See [the\n\npost](example.com/post) and [**bold**\r\nwords](example.com/b)')).toBe('See \\href{https://example.com/post}{the post} and \\href{https://example.com/b}{\\textbf{bold} words}')
    for (const template of Object.keys(renderers)) {
      const tex = renderResume({
        format: 'resume-builder', version: 1, template, font: null,
        data: {
          basics: { name: 'Ana', headline: '', email: 'ana@example.com', phone: '', location: '', links: [{ id: 'l', label: '', url: 'linkedin.com/in/ana' }] },
          sections: [{ id: 's', kind: 'entries', title: 'Projects', items: [{ id: 'e', title: 'Tide', subtitle: '', date: '', location: '', url: 'github.com/ana/tide', urlLabel: 'Code', bullets: [] }] }]
        }
      })
      expect(tex, template).toContain('{https://linkedin.com/in/ana}')
      expect(tex, template).toContain('{https://github.com/ana/tide}')
    }
  })

  it('prettifies urls', () => {
    expect(prettyUrl('https://www.example.com/jane/')).toBe('example.com/jane')
  })
})

describe('fonts', () => {
  it('builds \\setmainfont lines for each source', () => {
    expect(mainFontLine(null)).toBeNull()
    expect(mainFontLine({ family: 'Georgia', source: 'system' })).toBe('\\setmainfont{Georgia}')
    expect(
      mainFontLine({ family: 'Inter', source: 'custom', dir: 'google-inter', files: { regular: 'inter-400.ttf', bold: 'inter-700.ttf' } })
    ).toBe('\\setmainfont{inter-400.ttf}[Path=fonts/google-inter/,BoldFont={inter-700.ttf}]')
    expect(mainFontLine({ family: 'Lato', source: 'bundled', files: { regular: 'Lato-Regular.ttf' } })).toBe('\\setmainfont{Lato-Regular.ttf}')
  })

  it('replaces or inserts the main font in LaTeX sources', () => {
    const src = '\\documentclass{article}\n\\usepackage{fontspec}\n\\setmainfont{Old}[X=1]\n\\begin{document}'
    expect(replaceMainFont(src, '\\setmainfont{New}')).toContain('\\setmainfont{New}\n\\begin{document}')
    expect(replaceMainFont('\\documentclass{article}\n\\begin{document}', '\\setmainfont{New}')).toBe(
      '\\documentclass{article}\n\\usepackage{fontspec}\n\\setmainfont{New}\n\\begin{document}'
    )
  })
})

describe('generators', () => {
  const doc = (template: string, data = samples[template]): ResumeDoc => ({ format: 'resume-builder', version: 1, template, font: null, data })

  for (const id of Object.keys(renderers)) {
    it(`${id}: renders a complete document from its sample`, () => {
      const tex = renderResume(doc(id))
      expect(tex).toMatch(/^\\documentclass/)
      expect(tex).toContain('\\begin{document}')
      expect(tex.trimEnd().endsWith('\\end{document}')).toBe(true)
      expect(tex.toLowerCase()).toContain(samples[id].basics.name.split(' ')[0].replace(/,.*/, '').toLowerCase())
    })

    it(`${id}: survives hostile input and empty sections`, () => {
      const data = structuredClone(samples.classic)
      data.basics.name = 'A & B #1 50% $x_y {z}'
      data.sections.push({ id: 'e', kind: 'list', title: 'Empty', items: [] })
      const tex = renderResume(doc(id, data))
      expect(tex.toLowerCase()).toContain('a \\& b \\#1 50\\% \\$x\\_y \\{z\\}')
      expect(tex).not.toContain('{Empty}')
    })
  }

  it('applies a chosen font instead of the template font', () => {
    const tex = renderResume({ ...doc('classic'), font: { family: 'Georgia', source: 'system' } })
    expect(tex).toContain('\\setmainfont{Georgia}')
    expect(tex).not.toContain('texgyreheros')
  })

  it('names the person in the PDF’s own details, once, and in no code', () => {
    const named = (name: string): string => renderResume(doc('classic', { ...samples.classic, basics: { ...samples.classic.basics, name } })).match(/\\hypersetup\{(.*)\}\n\\begin\{document\}/)?.[1] ?? ''
    expect(named('José Núñez')).toBe('pdftitle={José Núñez – Resume},pdfauthor={José Núñez},pdflang={en}')
    expect(named('$& \\input{x} 100%')).toBe('pdftitle={input x 100 – Resume},pdfauthor={input x 100},pdflang={en}')
    expect(named(' ')).toBe('pdftitle={Resume},pdflang={en}')
    // Copied from a PDF, with a sign in it that nobody sees and TeX can't take.
    expect(named('Ana\u0002 Ruiz\u0000')).toBe('pdftitle={Ana Ruiz – Resume},pdfauthor={Ana Ruiz},pdflang={en}')
  })
})

import { parseResume } from '../src/shared/resume/parse'

describe('choosing a template with a second column', () => {
  const lorem = (n: number): string => 'word '.repeat(n / 5).trim()
  const jobs = (title: string, n: number, bullets = 3): Section => ({ id: title, kind: 'entries', title, items: Array.from({ length: n }, (_, i) => ({ id: `${title}${i}`, title: 'Manager', subtitle: 'Acme', date: '2020 – 2024', location: 'Reno, NV', url: '', urlLabel: '', bullets: Array.from({ length: bullets }, () => lorem(90)) })) })
  const doc = (...sections: Section[]): ResumeDoc => ({ format: 'resume-builder', version: 1, template: 'classic', font: null, data: { basics: blankData().basics, sections } })
  const skills: Section = { id: 'skills', kind: 'skills', title: 'Skills', items: [{ id: 'a', label: 'Tools', value: 'Excel, SQL' }] }
  const awards: Section = { id: 'awards', kind: 'list', title: 'Awards', items: [{ id: 'b', text: 'Dean’s List' }] }
  const talks: Section = { id: 'talks', kind: 'list', title: 'Publications', items: [{ id: 'c', text: lorem(200) }] }
  const side = (d: ResumeDoc): string[] => d.data.sections.filter((s) => s.column === 'side').map((s) => s.title)

  it('puts skills and short lists in the sidebar', () => {
    const before = doc(jobs('Experience', 3), jobs('Education', 1), talks, skills, awards)
    const kept = structuredClone(before)
    expect(side(withTemplate(before, 'sidebar'))).toEqual(['Skills', 'Awards'])
    expect(before).toEqual(kept)
    expect(side(withTemplate(before, 'modern'))).toEqual([])
    expect(side(withTemplate(doc(skills, awards), 'sidebar'))).toEqual([])
  })
  it('fills both columns of Two Column evenly, or leaves it one', () => {
    expect(side(withTemplate(doc(jobs('Experience', 3), jobs('Education', 2), jobs('Volunteering', 1), skills), 'two-column'))).toEqual(expect.arrayContaining(['Education', 'Skills']))
    expect(side(withTemplate(doc(jobs('Experience', 6), skills), 'two-column'))).toEqual([])
  })
  it('places them again for the next template, but never moves what was placed by hand', () => {
    const two = withTemplate(doc(jobs('Experience', 3), jobs('Education', 2), skills), 'two-column')
    expect(side(two)).toContain('Education')
    expect(side(withTemplate(withTemplate(two, 'classic'), 'sidebar'))).toEqual(['Skills'])
    const hand = structuredClone(two)
    hand.data.sections[0].column = 'side'
    hand.data.sections[1].column = 'main'
    expect(withTemplate(hand, 'sidebar').data).toEqual(hand.data)
  })
})

describe('loading .resume files safely', () => {
  const ids = Object.keys(renderers)

  it('rejects files that are not resumes', () => {
    expect(parseResume('not json', ids)).toBeNull()
    expect(parseResume('{"format":"other"}', ids)).toBeNull()
    expect(parseResume('[]', ids)).toBeNull()
  })

  it('repairs wrong types instead of crashing', () => {
    const doc = parseResume(
      JSON.stringify({
        format: 'resume-builder',
        template: 'no-such-template',
        data: { basics: { name: 42, links: 7 }, sections: [{ kind: 'entries', items: [{ bullets: [1, null, 'ok'] }] }, { kind: 'evil' }, null] }
      }),
      ids
    )!
    expect(doc.template).toBe(ids[0])
    expect(doc.data.basics.name).toBe('42')
    expect(doc.data.basics.email).toBe('')
    expect(doc.data.basics.links).toEqual([])
    expect(doc.data.sections).toHaveLength(1)
    const s = doc.data.sections[0]
    expect(s.kind === 'entries' && s.items[0].bullets).toEqual(['1', '', 'ok'])
  })

  it('drops font paths that try to leave the fonts folder', () => {
    const doc = parseResume(
      JSON.stringify({
        format: 'resume-builder',
        template: 'classic',
        font: { family: 'X', source: 'custom', dir: '../../..', files: { regular: '../../secret', bold: 'ok.ttf' } },
        data: { basics: {}, sections: [] }
      }),
      ids
    )!
    expect(doc.font?.dir).toBeUndefined()
    expect(doc.font?.files).toBeUndefined()
  })

  it('cannot inject LaTeX or fontspec options through a font name', () => {
    const line = mainFontLine({
      family: 'X',
      source: 'custom',
      dir: '../x}',
      files: { regular: 'a.ttf]\\input{/etc/passwd}', bold: 'b.ttf,Path=/' }
    })!
    expect(line).not.toMatch(/\\input|\.\.|Path=\//)
    expect(line).toContain('Path=fonts/x/')
  })
})

import { canFit, contentChecks, layoutChecks, type PdfLayout } from '../src/shared/resume/checks'

describe('resume checks', () => {
  it('flags placeholders left in, and gives a cover letter letter advice, not resume advice', () => {
    const letter = 'Jane Doe\nDear Hiring Manager,\nI am writing to apply for the [Role] position at Acme.\n[Two or three sentences: one result from your resume that matters to Acme, and why you want this role.]\nSincerely,\nJane Doe'
    const c = layoutChecks({ pages: 1, lastPageLines: 12, lastPageFill: 0.35, text: letter })
    expect(c.map((x) => x.id)).toEqual(['placeholder'])
    expect(c[0].title).toBe('2 placeholders are still in the text')
    expect(c[0].detail).toContain('[Role]')
    const done = letter.replace('[Role]', 'Engineer').replace(/\[Two[^\]]*\]/, 'I cut costs 20%.')
    expect(layoutChecks({ pages: 1, lastPageLines: 12, lastPageFill: 0.35, text: done })).toEqual([])
    expect(layoutChecks({ pages: 2, lastPageLines: 3, lastPageFill: 0.1, text: done })[0].title).toBe('The letter runs onto a second page')
    // Ordinary brackets in a resume are not placeholders.
    expect(layoutChecks({ pages: 1, lastPageLines: 60, lastPageFill: 0.93, text: 'Cut costs [see appendix] by 20% [2023]' })).toEqual([])
  })

  it('warns when the PDF runs onto a second page, with how much spilled', () => {
    const [c] = layoutChecks({ pages: 2, lastPageLines: 3, lastPageFill: 0.08 })
    expect(c.id).toBe('overflow')
    expect(c.level).toBe('warning')
    expect(c.detail).toContain('about 3 lines')
    expect(layoutChecks({ pages: 2, lastPageLines: 40, lastPageFill: 0.9 })[0].detail).toContain('Fine for a long career')
    const [long] = layoutChecks({ pages: 3, lastPageLines: 40, lastPageFill: 0.9 })
    expect(long.title).toBe('Runs onto 3 pages')
    expect(long.detail).toContain('Two pages are enough')
  })

  it('offers to fit one page only what can fit there', () => {
    const page = (pages: number, lastPageFill: number): PdfLayout => ({ pages, lastPageLines: 20, lastPageFill })
    const set = (fit: -1 | 0 | 1 | 2 | 3, size?: 'large'): ResumeDoc['page'] => ({ paper: 'letter', fit, ...(size && { size }) })
    expect(canFit(page(2, 0.3), undefined)).toBe(true)
    expect(canFit(page(2, 0.5), undefined)).toBe(false)
    expect(canFit(page(2, 0.5), set(0, 'large'))).toBe(true)
    // Loose pages have more to give, tight ones hardly any.
    expect(canFit(page(2, 0.8), set(-1, 'large'))).toBe(true)
    expect(canFit(page(2, 0.6), set(-1))).toBe(true)
    expect(canFit(page(2, 0.3), set(2))).toBe(false)
    expect(canFit(page(2, 0.01), set(3))).toBe(false)
    expect(canFit(page(2, 0.2), set(3, 'large'))).toBe(true)
    expect(canFit(page(5, 0.1), set(0, 'large'))).toBe(false)
    expect(canFit(page(1, 0.1), set(0, 'large'))).toBe(false)
  })

  it('notes a mostly empty single page and stays quiet for a full one', () => {
    expect(layoutChecks({ pages: 1, lastPageLines: 20, lastPageFill: 0.5 })[0].id).toBe('underfill')
    expect(layoutChecks({ pages: 1, lastPageLines: 60, lastPageFill: 0.93 })).toEqual([])
    expect(layoutChecks(null)).toEqual([])
  })

  it('flags sample details, missing contact info and long bullets', () => {
    const doc = { format: 'resume-builder', version: 1, template: 'classic', font: null, data: structuredClone(samples.classic) } as const
    const ids = (d: typeof doc) => contentChecks(d as never).map((c) => c.id)
    expect(ids(doc)).toContain('sample')
    const d2 = structuredClone(doc) as never as { data: { basics: { name: string; email: string; phone: string; links: [] }; sections: { kind: string; items: { bullets: string[] }[] }[] } }
    Object.assign(d2.data.basics, { name: '', email: '', phone: '', links: [] })
    d2.data.sections.find((s) => s.kind === 'entries')!.items[0].bullets.push(`${'x'.repeat(300)}.`)
    // The sample's project links are still example.com, so that is flagged too.
    expect(ids(d2 as never)).toEqual(['name', 'contact', 'sample', 'long-bullets'])
    for (const s of (d2 as never as { data: { sections: { kind: string; items: { url: string }[] }[] } }).data.sections)
      if (s.kind === 'entries') for (const e of s.items) e.url = ''
    expect(ids(d2 as never)).toEqual(['name', 'contact', 'long-bullets'])
  })

  it('names where emoji are, but not symbols the fallback font prints', () => {
    const doc = { format: 'resume-builder', version: 1, template: 'classic', font: null, data: structuredClone(samples.classic) }
    const emoji = () => contentChecks(doc as never).find((c) => c.id === 'emoji')
    expect(emoji()).toBeUndefined()
    doc.data.basics.headline = 'Engineer ✓ ★ →'
    expect(emoji()).toBeUndefined()
    doc.data.basics.headline = 'Engineer 🚀'
    const s = doc.data.sections.find((x) => x.kind === 'entries')!
    if (s.kind === 'entries') s.items[0].bullets[0] += ' 🎉'
    expect(emoji()?.detail).toContain(`Personal details, ${s.title}`)
  })
})

describe('what a resume’s file is called', () => {
  it.each([
    ['Jordan Ellis', 'Jordan Ellis'],
    ['JORDAN ELLIS', 'Jordan Ellis'],
    ['MARIA LOPEZ-GARCIA, RN, BSN', 'Maria Lopez-Garcia'],
    ['SEAN O’BRIEN', 'Sean O’Brien'],
    ['JP MORGAN', 'JP Morgan'],
    ['ANA DE LA CRUZ III', 'Ana de la Cruz III'],
    ['Li McDonald', 'Li McDonald'],
    ['Ana Ruiz, CPA/MBA', 'Ana Ruiz'],
    ['../Ana: Ruiz', '-Ana- Ruiz']
  ])('%s', (person, called) => expect(resumeFileName(person)).toBe(`${called} Resume`))

  it('isn’t called after nobody, or after the person in the sample', () => {
    expect(['', '  ', samples.classic.basics.name, samples.modern.basics.name].map(resumeFileName)).toEqual([null, null, null, null])
  })
})
