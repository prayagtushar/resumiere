import { describe, expect, it } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { runTectonic, type TectonicPaths } from './helpers/tectonic'
import { renderers, renderResume } from '../src/shared/resume/templates'
import type { Entry, ResumeData, Section } from '../src/shared/resume/types'

const root = resolve(__dirname, '..')
const paths: TectonicPaths = {
  binary: join(root, 'src-tauri/binaries/tectonic-aarch64-apple-darwin'),
  cacheDir: join(root, 'resources/tex-cache')
}
process.env.HOME = mkdtempSync(join(tmpdir(), 'home-'))

let n = 0
const id = (): string => `e${++n}`
const entry = (p: Partial<Entry>): Entry => ({ id: id(), title: '', subtitle: '', date: '', location: '', url: '', urlLabel: '', bullets: [], ...p })
const blank = { name: '', headline: '', email: '', phone: '', location: '', links: [] }

const SPECIAL = `R&D at 100% of $5 budget, #1 rank, snake_case {braces} ~tilde ^caret \\backslash <tag> a|b`

/** Messy, real-world resume data every template has to survive. */
const cases: Record<string, ResumeData> = {
  empty: { basics: blank, sections: [] },
  'name only': { basics: { ...blank, name: 'Sam Lee' }, sections: [] },
  'no name, sections only': {
    basics: { ...blank, email: 'sam@example.com' },
    sections: [{ id: id(), kind: 'text', title: 'Summary', body: 'Engineer.' }]
  },
  'special characters everywhere': {
    basics: {
      name: 'Zoë O’Brien & Søn #2',
      headline: SPECIAL,
      email: 'first_last+cv%1@example.com',
      phone: '+1 (555) 010-0100 #22',
      location: 'São Paulo ~ Zürich',
      links: [
        { id: id(), label: 'Site_1 & More', url: 'https://example.com/a_b/c%20d?x=1&y=2#frag~' },
        { id: id(), label: '', url: 'https://github.com/some_user' }
      ]
    },
    sections: [
      { id: id(), kind: 'text', title: 'Q&A / R&D #1', body: `${SPECIAL} **bold & strong** *italic_x* [a&b link](https://x.com/a_b?c=1&d=2#e) **unclosed` },
      {
        id: id(),
        kind: 'entries',
        title: 'Experience_%',
        items: [
          entry({ title: 'C# & C++ Dev', subtitle: 'AT&T {Labs}', date: '2020 – 2024', location: '50% remote', bullets: [SPECIAL, '**Bold** start, *italic* end, `code` and "quotes"'] }),
          entry({ title: 'Side_project', subtitle: 'Go & Rust', url: 'https://example.com/p?q=1&r=%7E#x', urlLabel: 'demo & docs', bullets: ['Shipped it'] })
        ]
      },
      { id: id(), kind: 'skills', title: 'Skills', items: [{ id: id(), label: 'C/C++ & C#', value: SPECIAL }] },
      { id: id(), kind: 'list', title: 'Awards', items: [{ id: id(), text: SPECIAL }] }
    ]
  },
  'very long values': {
    basics: {
      name: 'Maximiliana Alexandrina Wolfeschlegelsteinhausen-Bergerdorff',
      headline: 'Principal Staff Distinguished Senior Software Engineering Manager and Architect for Platform Infrastructure',
      email: 'maximiliana.alexandrina.wolfeschlegelsteinhausen@a-very-long-company-domain.example.com',
      phone: '+44 20 7946 0958 ext. 12345',
      location: 'Llanfairpwllgwyngyll, Anglesey, Wales, United Kingdom',
      links: [{ id: id(), label: '', url: 'https://www.linkedin.com/in/maximiliana-alexandrina-wolfeschlegelsteinhausen-bergerdorff-1234567890/' }]
    },
    sections: [
      { id: id(), kind: 'text', title: 'A Very Long Section Title That Goes On And On For Quite A While', body: 'Read more at https://example.com/a/very/long/path/that/does/not/break/anywhere/at/all/in-plain-text, or email me.' },
      {
        id: id(),
        kind: 'entries',
        title: 'Experience',
        items: [
          entry({
            title: 'Senior Principal Distinguished Engineer, Platform Reliability and Developer Productivity',
            subtitle: 'International Business Machines Corporation Research Division',
            date: 'September 2015 – Present',
            location: 'Research Triangle Park, North Carolina',
            bullets: ['See https://example.com/a/very/long/path/that/does/not/break/anywhere/at/all/because/it/is/a/url/segment for details.']
          }),
          entry({ title: 'Open source project with a long name', url: 'https://github.com/organisation-with-long-name/repository-with-an-even-longer-name-here', bullets: ['Maintainer'] })
        ]
      },
      { id: id(), kind: 'skills', title: 'Skills', items: [{ id: id(), label: 'Infrastructure and Cloud Platforms', value: 'Kubernetes, Terraform, AWS, GCP, Azure, Pulumi, Ansible, Helm, ArgoCD, Prometheus, Grafana' }] },
      { id: id(), kind: 'list', title: 'Certifications', items: [{ id: id(), text: 'AWS Certified Solutions Architect – Professional, Certified Kubernetes Administrator, HashiCorp Terraform Associate' }] }
    ]
  },
  'sparse and blank fields': {
    basics: { ...blank, name: 'Ana', links: [{ id: id(), label: 'Blank', url: '' }, { id: id(), label: '', url: '  ' }] },
    sections: [
      { id: id(), kind: 'text', title: 'Summary', body: '   ' },
      { id: id(), kind: 'text', title: '', body: 'Section with no title.' },
      {
        id: id(),
        kind: 'entries',
        title: 'Experience',
        items: [
          entry({ title: 'Only a title' }),
          entry({ bullets: ['Only bullets, no title'] }),
          entry({ title: 'Blank bullets', bullets: ['', '  ', 'one real bullet'] }),
          entry({ date: '2021', location: 'Remote' }),
          entry({ url: 'https://example.com' }),
          entry({})
        ]
      },
      { id: id(), kind: 'entries', title: 'Empty entries', items: [] },
      { id: id(), kind: 'skills', title: 'Skills', items: [{ id: id(), label: '', value: 'No label' }, { id: id(), label: 'No value', value: '' }, { id: id(), label: '', value: '' }] },
      { id: id(), kind: 'list', title: 'List', items: [{ id: id(), text: '' }, { id: id(), text: 'real item' }] },
      { id: id(), kind: 'list', title: 'Only blank items', items: [{ id: id(), text: ' ' }] }
    ]
  },
  'unicode text': {
    basics: { ...blank, name: 'Łukasz Żółć – José Núñez', headline: 'Ingénieur · Développeur — “quoted” ‘single’ … ½ € £ ¥ ©', location: 'Kraków' },
    sections: [
      { id: id(), kind: 'text', title: 'Über mich', body: 'Ελληνικά, Русский, naïve café, ﬁ ligature, non‑breaking hyphen, → arrow, ✓ check, • bullet, 日本語, 🚀 emoji.' }
    ]
  },
  'many links': {
    basics: {
      ...blank,
      name: 'Link Heavy',
      email: 'link@example.com',
      phone: '555 0100',
      location: 'Berlin',
      links: ['github.com/linkheavy', 'linkedin.com/in/linkheavy', 'linkheavy.dev', 'twitter.com/linkheavy', 'dribbble.com/linkheavy', 'medium.com/@linkheavy', 'stackoverflow.com/users/1/linkheavy'].map((u) => ({ id: id(), label: '', url: `https://${u}` }))
    },
    sections: [{ id: id(), kind: 'text', title: 'Summary', body: 'Lots of links.' }]
  },
  'everything in the side column': {
    basics: { ...blank, name: 'Side Only' },
    sections: [
      { id: id(), kind: 'text', title: 'Summary', body: 'All side.', column: 'side' },
      { id: id(), kind: 'entries', title: 'Experience', column: 'side', items: [entry({ title: 'Engineer', subtitle: 'Acme', date: '2020', bullets: ['Did things'] })] },
      { id: id(), kind: 'skills', title: 'Skills', column: 'side', items: [{ id: id(), label: 'Go', value: 'Expert' }] }
    ]
  },
  'many short sections': {
    basics: { ...blank, name: 'Many Sections' },
    sections: Array.from({ length: 12 }, (_, i): Section => ({ id: id(), kind: 'list', title: `Section ${i + 1}`, items: [{ id: id(), text: `Item ${i + 1}` }], column: i % 2 ? 'side' : 'main' }))
  }
}

interface Problem {
  template: string
  case: string
  issue: string
}

async function check(template: string, name: string, data: ResumeData): Promise<Problem[]> {
  const workDir = mkdtempSync(join(tmpdir(), `edge-${template}-`))
  const source = renderResume({ format: 'resume-builder', version: 1, template, font: null, page: { paper: 'letter', fit: 0 }, data })
  const r = await runTectonic(paths, { source, workDir })
  const problems: Problem[] = []
  const add = (issue: string): void => void problems.push({ template, case: name, issue })
  if (r.status !== 'ok') {
    add(`does not compile: ${r.status === 'error' ? r.diagnostics.map((d) => d.message).join(' | ').slice(0, 300) : r.status}`)
    return problems
  }
  const log = r.diagnostics.map((d) => d.message).join('\n')
  for (const m of log.matchAll(/Overfull \\hbox \(([\d.]+)pt too wide\)/g)) if (Number(m[1]) > 6) add(`overflows its column by ${m[1]}pt`)
  // Emoji has no glyph in any text font; everything else must render.
  // Latin, punctuation and currency must render. Other scripts and emoji depend on
  // the font; the app reports those to the user as a missing-character warning.
  for (const m of log.matchAll(/Missing character: There is no .*?\(U\+([0-9A-F]+)\)/g)) {
    const cp = parseInt(m[1], 16)
    if (cp < 0x370 || (cp >= 0x2000 && cp < 0x2200)) add(`missing glyph U+${m[1]}`)
  }
  for (const d of r.diagnostics) if (d.severity === 'error') add(`error: ${d.message}`)
  return problems
}

describe('templates survive messy data', () => {
  for (const template of Object.keys(renderers)) {
    it(template, async () => {
      const problems = (await Promise.all(Object.entries(cases).map(([name, data]) => check(template, name, data)))).flat()
      expect(problems.map((p) => `${p.case}: ${p.issue}`)).toEqual([])
    }, 180_000)
  }
})
