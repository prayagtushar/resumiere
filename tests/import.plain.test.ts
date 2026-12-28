import { describe, expect, it } from 'vitest'
import { parseResumeText, pdfResumeText, wordHeadings } from '../src/shared/resume/importer'

const read = (text: string) => parseResumeText(text, false)
const outline = (text: string) =>
  read(text).sections.map((s) => [
    s.title,
    ...(s.kind === 'text' ? [s.body] : s.kind === 'entries' ? s.items.flatMap((e) => [[e.title, e.subtitle, e.date, e.location].join(' / '), ...e.bullets.map((b) => `• ${b}`)]) : s.kind === 'skills' ? s.items.map((r) => (r.label ? `${r.label}: ${r.value}` : r.value)) : s.items.map((l) => l.text))
  ])

describe('importing a plain text resume', () => {
  const text = `JORDAN ELLIS
Austin, TX 78701 | (512) 555-0142 | jordan.ellis@example.com

SUMMARY
-------
Operations manager with nine years in food distribution. Known for calm
shift handovers and for cutting waste without cutting corners.

EXPERIENCE
----------
Operations Manager, Harbor Foods                         Mar 2019 - Present
Austin, TX
* Run a 40-person night shift across two docks and a cold store, with the
  fewest late trucks in the region for three years
* Cut spoilage by 18% by moving the orders for fresh produce to
  Wednesday afternoon
* Train new leads

Shift Lead, Prairie Grocers                              Jun 2015 - Mar 2019
Waco, TX
* Led a crew of 12 and wrote the schedule

EDUCATION
---------
B.S., Supply Chain Management, Texas State University    2014

SKILLS
------
Software: SAP, Excel, Power BI
Languages: English, Spanish
`
  it('puts lines broken at the edge of the page back together', () => {
    expect(outline(text)).toEqual([
      ['Summary', 'Operations manager with nine years in food distribution. Known for calm shift handovers and for cutting waste without cutting corners.'],
      [
        'Experience',
        'Operations Manager / Harbor Foods / Mar 2019 – Present / Austin, TX',
        '• Run a 40-person night shift across two docks and a cold store, with the fewest late trucks in the region for three years',
        '• Cut spoilage by 18% by moving the orders for fresh produce to Wednesday afternoon',
        '• Train new leads',
        'Shift Lead / Prairie Grocers / Jun 2015 – Mar 2019 / Waco, TX',
        '• Led a crew of 12 and wrote the schedule'
      ],
      ['Education', 'B.S., Supply Chain Management / Texas State University / 2014 / '],
      ['Skills', 'Software: SAP, Excel, Power BI', 'Languages: English, Spanish']
    ])
  })

  it('leaves whole paragraphs and lists alone', () => {
    const list = 'Ana Ruiz\nana@example.com\nEXPERIENCE\nCook, Blue Door Cafe\t2019 – 2021\n• cooked breakfast and lunch for two hundred guests every day of the week\n• ordered the produce\nINTERESTS\nrunning, chess and restoring old radios with the local club on Sundays\nbaking bread'
    expect(outline(list)).toEqual([
      ['Experience', 'Cook / Blue Door Cafe / 2019 – 2021 / ', '• cooked breakfast and lunch for two hundred guests every day of the week', '• ordered the produce'],
      ['Interests', 'running, chess and restoring old radios with the local club on Sundays', 'baking bread']
    ])
  })
})

describe('importing headings set beside the text', () => {
  const body = (h: (s: string) => string): string => `Maria Fontaine
18 Orchard Lane, Dayton, OH 45402 | (937) 555-0118 | maria.fontaine@example.com
${h('Objective')}\tA nursing post on a surgical ward where I can keep learning.
${h('Education')}\tBachelor of Science in Nursing\tMay 2012
Wright State University, Dayton, OH
${h('Experience')}\tMiami Valley Hospital, Dayton, OH\tJune 2012 – Present
Registered Nurse
• Care for up to six patients a shift after surgery
• Teach new nurses the ward's handover
${h('Skills')}\tIV therapy, Wound care, Triage`
  const want = [
    ['Objective', 'A nursing post on a surgical ward where I can keep learning.'],
    ['Education', 'Bachelor of Science in Nursing / Wright State University / May 2012 / Dayton, OH'],
    ['Experience', 'Registered Nurse / Miami Valley Hospital / June 2012 – Present / Dayton, OH', "• Care for up to six patients a shift after surgery", "• Teach new nurses the ward's handover"],
    ['Skills', 'IV therapy, Wound care, Triage']
  ]
  it('reads them in capitals and in Title Case, with a colon or without', () => {
    const same = (text: string) => outline(text).map(([t, ...rest]) => [t === 'Summary' ? 'Objective' : t, ...rest])
    expect(same(body((s) => s.toUpperCase()))).toEqual(want)
    expect(same(body((s) => `${s.toUpperCase()}:`))).toEqual(want)
    expect(same(body((s) => s))).toEqual(want)
    expect(same(body((s) => `${s}:`))).toEqual(want)
  })

  it('reads a heading that takes two lines', () => {
    expect(outline(body((s) => (s === 'Experience' ? 'CLINICAL\nEXPERIENCE:' : `${s.toUpperCase()}:`))).slice(1)).toEqual(want.slice(1).map(([t, ...rest]) => [t === 'Experience' ? 'Clinical Experience' : t, ...rest]))
    // What stands above a heading isn't part of it.
    const list = outline(body((s) => (s === 'Experience' ? 'Dean’s List\nExperience' : s)))
    expect(list.slice(1, 3).map((s) => s.slice(0, 3))).toEqual([[...want[1], '• Dean’s List'], want[2].slice(0, 3)])
    const beside = outline('Maria Fontaine\nmaria@example.com\nEDUCATION\tB.S. in Nursing\tMay 2012\nWright State University\nWORK\tMiami Valley Hospital, Dayton, OH\t2012 – 2020\nHISTORY\tRegistered Nurse\n• Cared for six patients a shift')
    expect(beside[1]).toEqual(['Experience', 'Registered Nurse / Miami Valley Hospital / 2012 – 2020 / Dayton, OH', '• Cared for six patients a shift'])
  })

  it('leaves the rows of a skills table and a title with its dates alone', () => {
    const table = 'Ana Ruiz\nana@example.com\nEXPERIENCE\nEngineer, Acme\t2020 – 2023\n• Did work.\nTECHNICAL SKILLS\nLANGUAGES\tPython, SQL\nTOOLS\tDocker, Git\nPROJECTS\nCOMMUNITY SERVICE\t2019 – 2020\n• Built a shed.'
    expect(outline(table)).toEqual([
      ['Experience', 'Engineer / Acme / 2020 – 2023 / ', '• Did work.'],
      ['Skills', 'LANGUAGES: Python, SQL', 'TOOLS: Docker, Git'],
      ['Projects', 'COMMUNITY SERVICE /  / 2019 – 2020 / ', '• Built a shed.']
    ])
    const titled = 'Ana Ruiz\nana@example.com\nExperience\nPracticum Experience\t2019 – 2020\n• Did work.\nEducation\nBS Physics\t2015\nSkills\nLanguages\tSpanish, French\nInterests\tChess'
    expect(outline(titled).map((s) => s[0])).toEqual(['Experience', 'Education', 'Skills'])
  })
})

describe('importing what people type into Word', () => {
  const job = (b: string) => `Ana Ruiz\nana@example.com\nEXPERIENCE\nCook, Blue Door\t2019 – 2021\n${b}Cooked breakfast for two hundred guests\n${b}Ordered the produce\nHost, Red Door\t2015 – 2019\n${b}Greeted guests`
  it.each(['• ', '➢ ', '❖ ', '◆ ', '− ', '» ', '‣ ', '— ', 'o ', 'o\t', 'Ø ', 'ü ', '\uf0b7 ', '\uf0d8\t'])('knows %j for a bullet', (b) => {
    expect(outline(job(b))).toEqual([['Experience', 'Cook / Blue Door / 2019 – 2021 / ', '• Cooked breakfast for two hundred guests', '• Ordered the produce', 'Host / Red Door / 2015 – 2019 / ', '• Greeted guests']])
  })

  it.each(['(continued)', '(Cont.)', '(cont’d)', ', CONTINUED', '– continued'])('goes on under a heading printed again with “%s”', (again) => {
    const text = `Ana Ruiz\nana@example.com\nWORK EXPERIENCE\nCook, Blue Door\t2019 – 2021\n• Cooked.\nWORK EXPERIENCE ${again}\nHost, Red Door\t2015 – 2019\n• Hosted.`
    expect(outline(text)).toEqual([['Experience', 'Cook / Blue Door / 2019 – 2021 / ', '• Cooked.', 'Host / Red Door / 2015 – 2019 / ', '• Hosted.']])
  })

  it('finds the name under the contact details', () => {
    const jobs = 'EXPERIENCE\nCook, Blue Door\t2019 – 2021\n• Cooked.'
    for (const top of ['123 Main St, Austin, TX 78701 • (512) 555-0142 • ana@example.com', 'Austin, TX | (512) 555-0142 | ana@example.com', '(512) 555-0142 | ana@example.com']) expect(read(`${top}\nAna Ruiz\n${jobs}`).basics).toMatchObject({ name: 'Ana Ruiz', headline: '', email: 'ana@example.com', phone: '(512) 555-0142' })
    expect(read(`Ana Ruiz | ana@example.com | (512) 555-0142\nPastry Chef\n${jobs}`).basics).toMatchObject({ name: 'Ana Ruiz', headline: 'Pastry Chef' })
  })

  it('does not take the squares between a degree and its school for words', () => {
    expect(outline('Ana Ruiz\nana@example.com\nEDUCATION\nBachelor of Science      ▪      University of Illinois      ▪      Springfield, IL\nGPA: 3.5\tMay 2005')).toEqual([['Education', 'Bachelor of Science / University of Illinois / May 2005 / Springfield, IL', '• GPA: 3.5']])
  })
})

it('keeps the second line of a circle bullet with the first, in a PDF made by Word', () => {
  const line = (y: number, ...runs: [number, string, string?][]) => runs.map(([x, str, fontName = 'body'], i) => ({ str, fontName, transform: [10, 0, 0, 10, x, y], width: str.length * 5, height: 10, hasEOL: i === runs.length - 1 }))
  const page = [
    line(760, [72, 'Ana Ruiz', 'bold']),
    line(745, [72, 'ana@example.com']),
    line(720, [72, 'EXPERIENCE', 'bold']),
    line(700, [72, 'Cook, Blue Door', 'bold'], [460, '2019 – 2021']),
    line(685, [90, '•', 'symbol'], [95, ' '], [108, 'Ran the kitchen on the early shift']),
    line(670, [126, 'o', 'courier'], [131, ' '], [144, 'Cooked breakfast for two hundred guests on every working day,']),
    line(658, [144, 'with a crew of three']),
    line(643, [126, 'o', 'courier'], [131, ' '], [144, 'Ordered the produce'])
  ].flat()
  expect(parseResumeText(pdfResumeText([page], [[]])).sections[0]).toMatchObject({
    items: [{ title: 'Cook', subtitle: 'Blue Door', bullets: ['Ran the kitchen on the early shift', 'Cooked breakfast for two hundred guests on every working day, with a crew of three', 'Ordered the produce'] }]
  })
})

it('is done quickly with a file made to stall it', { timeout: 20_000 }, () => {
  const odd = ['a.'.repeat(20000), 'a'.repeat(20000), `x${' ,'.repeat(20000)}cont`, `${'abc '.repeat(14)}\n`.repeat(2000), 'EXPERIENCE\tx\n'.repeat(2000)]
  for (const text of odd) for (const wrapped of [true, false]) parseResumeText(`Ana Ruiz\n${text}\nEDUCATION\n${text}\nEXPERIENCE\nCook\t2020\n${text}`, wrapped)
  // A Word file with every line set the same way, and one with a line that has no end.
  for (const text of [...odd, 'Experience\n'.repeat(200_000), 'x\n'.repeat(400_000), `Skills\n${'A (b'.repeat(200_000)}`]) wordHeadings(text, text.split('\n').map(() => '28|||1|'))
})
