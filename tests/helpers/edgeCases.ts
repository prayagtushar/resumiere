import type { Entry, ResumeData, Section } from '../../src/shared/resume/types'

let n = 0
const id = (): string => `e${++n}`
const entry = (p: Partial<Entry>): Entry => ({ id: id(), title: '', subtitle: '', date: '', location: '', url: '', urlLabel: '', bullets: [], ...p })
const blank = { name: '', headline: '', email: '', phone: '', location: '', links: [] }

const SPECIAL = `R&D at 100% of $5 budget, #1 rank, snake_case {braces} ~tilde ^caret \\backslash <tag> a|b`

/** Messy, real-world resume data every template has to survive. */
export const cases: Record<string, ResumeData> = {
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
  // LaTeX takes [x] after some commands as an option to them: a bullet would print it off the page.
  'fields that open with a bracket': {
    basics: { name: '[Your name]', headline: '[Headline]', email: 'ana@example.com', phone: '[Phone number]', location: '[City, State]', links: [] },
    sections: [
      { id: id(), kind: 'text', title: '[Summary]', body: '[One line on who you are] and what you do.\n\n[Another line, with a number]' },
      {
        id: id(),
        kind: 'entries',
        title: 'Experience',
        items: [
          entry({ title: '[Job title]', subtitle: '[Company]', date: '[Month Year] – Present', location: '[Town]', bullets: ['[Action verb] what you did, how you did it and why it mattered to them', '[X%] fewer returns', '*starred, never closed'] }),
          entry({ title: '', subtitle: '[Another company]', date: '', bullets: ['[Result]'] })
        ]
      },
      { id: id(), kind: 'skills', title: 'Skills', items: [{ id: id(), label: '[Tools]', value: '[Excel, SQL]' }, { id: id(), label: '[Languages]', value: '[Spanish]' }] },
      { id: id(), kind: 'list', title: 'Awards', items: [{ id: id(), text: '[Name of the award, who gave it and the year in which you won it]' }, { id: id(), text: '[Scholarship]' }] }
    ]
  },
  'pasted from other apps': {
    basics: {
      name: 'Ana\u000bRuiz',
      headline: 'Nurse\u0002 Manager\n\nand Educator',
      email: 'ana@example.com',
      phone: '',
      location: 'Reno,\r\nNV',
      links: [
        { id: id(), label: '', url: 'linkedin.com/in/ana-ruiz' },
        { id: id(), label: 'Notes', url: 'my notes' }
      ]
    },
    sections: [
      { id: id(), kind: 'text', title: 'Profile\u2028Summary', body: 'One\u0000 line.\u2029Another\u007f line.\r\n\r\nA zero\u200bwidth\ufeff space, a lone \ud83d half.' },
      {
        id: id(),
        kind: 'entries',
        title: 'Projects',
        items: [
          entry({ title: 'Tide\n\nTables', subtitle: 'First paragraph of a description.\n\nAnd a second one.', date: '2020\n– 2024', location: 'Reno\n\nNV', url: 'example.com/tide', urlLabel: 'the\n\nsite', bullets: ['Built\u001f it\n\nin two parts', 'See [the\n\npost](example.com/post) or [mail me](ana@example.com)'] })
        ]
      },
      { id: id(), kind: 'skills', title: 'Skills', items: [{ id: id(), label: 'Care\n\nand cure', value: 'Triage,\n\nIV therapy' }] },
      { id: id(), kind: 'list', title: 'Awards', items: [{ id: id(), text: 'Daisy\n\nAward' }] }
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
      { id: id(), kind: 'text', title: 'Über mich · Обо мне 🌍', body: 'Ελληνικά ά, αβγδεζ ηθικλμ νξοπρσ τυφχψω ΑΒΓΔΕΖ ΗΘΙΚΛΜ ΝΞΟΠΡΣ ΤΥΦΧΨΩ, абвгде ёжзийк лмнопр стуфхц чшщъыь эюя АБВГДЕ ЁЖЗИЙК ЛМНОПР СТУФХЦ ЧШЩЪЫЬ ЭЮЯ, Русский, naïve café, ﬁ ligature, non‑breaking hyphen, → arrow, ✓ check, ★ star, • bullet, 日本語 ひらがな, 中文简体, 한국어, **粗体 🚀**, emoji 🚀 👍🏽 👩‍💻 🇯🇵 ❤️ ❤ ✅ 1️⃣ 🏳️‍🌈 🧑🏿‍🚀.' }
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
  'long section titles': {
    basics: { ...blank, name: 'Long Labels' },
    sections: ['Volunteer Experience', 'Professional Certifications and Licenses', 'Selected Publications, Talks and Conference Presentations'].map(
      (title): Section => ({ id: id(), kind: 'list', title, items: [{ id: id(), text: 'One line.' }] })
    )
  },
  'every field filled': {
    basics: { name: 'Full Fields', headline: 'Engineer', email: 'full@example.com', phone: '555 0101', location: 'Lisbon', links: [{ id: id(), label: 'Portfolio', url: 'https://fullfields.example.com' }] },
    sections: [
      {
        id: id(),
        kind: 'entries',
        title: 'Experience',
        items: [
          entry({ title: 'Staff Engineer', subtitle: 'Northwind', date: '2019 – 2024', location: 'Porto', url: 'https://northwind.example.com', urlLabel: 'northwind site', bullets: ['Led the platform team.'] }),
          entry({ title: 'Engineer', subtitle: 'Contoso', date: '2016 – 2019', location: 'Braga', url: 'https://contoso.example.com', bullets: ['Built the billing service.'] })
        ]
      },
      { id: id(), kind: 'entries', title: 'Projects', items: [entry({ title: 'Lumen', subtitle: 'Rust CLI', date: '2023', location: 'Online', url: 'https://github.com/full/lumen', bullets: ['Fast log search.'] }), entry({ url: 'https://example.com/untitled', date: '2021', bullets: ['A project with only a link and a year.'] })] }
    ]
  },
  'many short sections': {
    basics: { ...blank, name: 'Many Sections' },
    sections: Array.from({ length: 12 }, (_, i): Section => ({ id: id(), kind: 'list', title: `Section ${i + 1}`, items: [{ id: id(), text: `Item ${i + 1}` }], column: i % 2 ? 'side' : 'main' }))
  }
}

