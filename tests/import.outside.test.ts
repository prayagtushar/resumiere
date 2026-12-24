import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { importDrift, parseResumeText, pdfResumeText } from '../src/shared/resume/importer'
import type { ResumeData } from '../src/shared/resume/types'

/** Resumes made elsewhere (fixtures/import; the people are invented): PDFs saved from a browser, and
 *  Word files made by textutil, whose .txt is what the app reads from them (checked by a Rust test). */
async function read(name: string, from: string): Promise<{ text: string; data: ResumeData }> {
  const file = join(__dirname, 'fixtures/import', name)
  if (from === 'Word') {
    const text = readFileSync(`${file}.txt`, 'utf8')
    return { text, data: parseResumeText(text, false) }
  }
  const doc = await getDocument({ data: new Uint8Array(readFileSync(`${file}.pdf`)), verbosity: 0 }).promise
  const pages: unknown[][] = []
  for (let i = 1; i <= doc.numPages; i++) pages.push((await (await doc.getPage(i)).getTextContent()).items)
  const text = pdfResumeText(pages)
  return { text, data: parseResumeText(text) }
}

/** An outline short enough to compare by eye: section, then "title @ company | dates | place (bullets)". */
const outline = (d: ResumeData): string[] =>
  d.sections.flatMap((s) => [
    `# ${s.title}`,
    ...(s.kind === 'entries'
      ? s.items.map((e) => `${e.title} @ ${e.subtitle} | ${e.date} | ${e.location} (${e.bullets.length})`)
      : s.kind === 'skills'
        ? s.items.map((r) => `${r.label}: ${r.value}`)
        : s.kind === 'list'
          ? s.items.map((l) => l.text)
          : [`${s.body.slice(0, 30)}…`])
  ])
const contact = (d: ResumeData): string => [d.basics.name, d.basics.headline, d.basics.email, d.basics.phone, d.basics.location, ...d.basics.links.map((l) => l.url)].join(' / ')

describe.each(['PDF', 'Word'])('resumes made outside the app: %s', (from) => {
  it('spaced-out headings, drawn bullets, two jobs at one employer', async () => {
    const { data, text } = await read('nurse', from)
    expect(contact(data)).toBe('MARIA LOPEZ-GARCIA, RN, BSN /  / maria.lopez@example.com / (512) 555-0148 / Austin, TX 78704 / https://linkedin.com/in/marialopezrn')
    expect(outline(data)).toEqual([
      '# Summary',
      'Critical care nurse with eight…',
      '# Experience',
      'Charge Nurse, Cardiac ICU @ St. David’s Medical Center | March 2021 – Present | Austin, TX (3)',
      'Staff Nurse, Medical ICU @ St. David’s Medical Center | June 2018 – February 2021 | Austin, TX (2)',
      'Registered Nurse, Step-Down @ Dell Seton Medical Center | 07/2016 – 05/2018 | Austin, TX (1)',
      '# Education',
      'Bachelor of Science in Nursing, magna cum laude @ University of Texas at Austin | May 2016 |  (0)',
      '# Licenses & Certifications',
      'Registered Nurse, Texas Board of Nursing (active)',
      'CCRN, American Association of Critical-Care Nurses, 2020',
      'ACLS · BLS · PALS',
      '# Skills',
      'Clinical: CRRT, IABP, ventilator management, rapid response',
      'Systems: Epic, Pyxis, Alaris',
      'Languages: English, Spanish (fluent)',
      '# References',
      'Available on request'
    ])
    const jobs = data.sections[1]
    expect(jobs.kind === 'entries' && jobs.items[0].bullets[1]).toMatch(/^Cut central-line infections .* was later adopted by three other units in the hospital$/)
    expect(importDrift(text, data).ok).toBe(true)
  })

  it('a word-processor resume', async () => {
    const { data, text } = await read('docs', from)
    expect(contact(data)).toBe('Daniel Okoro / Product Manager / daniel.okoro@example.org / +44 20 7946 0958 / London, UK / https://danielokoro.example.org')
    expect(outline(data)).toEqual([
      '# Summary',
      'Product manager who has taken …',
      '# Experience',
      'Senior Product Manager @ Brightpay | Jan 2021 - Present |  (3)',
      'Product Manager @ Harbour Bank | Sep 2017 - Dec 2020 |  (2)',
      '# Education',
      'BSc Economics @ University of Leeds | 2013 - 2016 |  (0)',
      '# Certifications & Training',
      'Certified Scrum Product Owner, 2019',
      'Reforge Growth Series, 2022',
      '# Core Competencies',
      ': Roadmapping, SQL, A/B testing, Figma, stakeholder management'
    ])
    expect(importDrift(text, data).ok).toBe(true)
  })

  it('employer | title | place | dates on one line', async () => {
    const { data, text } = await read('pipes', from)
    expect(contact(data)).toBe('Priya Raman /  / priya.raman@example.com / 555-010-0199 / Chicago, IL / https://github.com/priyaraman')
    expect(outline(data)).toEqual([
      '# Experience',
      'Data Engineer @ Lakeshore Analytics | 03/2020 – Present | Chicago, IL (2)',
      'Data Analyst @ Metro Transit Authority | 06/2017 – 02/2020 | Chicago, IL (1)',
      '# Projects',
      'Bus Bunching @ Python, D3 |  |  (1)',
      '# Education',
      'B.S. Statistics @ University of Illinois | 2013 – 2017 |  (0)',
      '# Skills',
      'Languages: Python, SQL, R',
      'Tools: Airflow, dbt, Snowflake, Tableau'
    ])
    expect(importDrift(text, data).ok).toBe(true)
  })

  // Only as a PDF: textutil drops the columns.
  it.runIf(from === 'PDF')('two columns, with the contact details before the name', async () => {
    const { data, text } = await read('webbuilder', from)
    expect(contact(data)).toBe('Hana Sato / Senior Product Designer / hana.sato@example.net / (206) 555-0133 / Seattle, WA / https://linkedin.com/in/hanasato')
    expect(outline(data)).toEqual([
      '# Summary',
      'Designer focused on complex to…',
      '# Experience',
      'Senior Product Designer @ Clearview Imaging | Mar 2021 to Present |  (2)',
      'Product Designer @ Freightline | Aug 2017 to Feb 2021 |  (1)',
      '# Education',
      'BFA Interaction Design @ University of Washington | 2013 to 2017 |  (0)',
      '# Skills',
      ': Figma, Design systems, Prototyping, User research',
      '# Languages',
      'English (native)',
      'Japanese (fluent)'
    ])
    expect(importDrift(text, data).ok).toBe(true)
  })

  it('a student resume', async () => {
    const { data, text } = await read('student', from)
    expect(contact(data)).toBe('Tomás Herrera /  / tomas.herrera@example.edu / 303.555.0172 / Boulder, CO 80302')
    expect(outline(data)).toEqual([
      '# Summary',
      'Mechanical engineering student…',
      '# Education',
      'B.S. in Mechanical Engineering, GPA 3.7/4.0 @ University of Colorado Boulder | Expected May 2027 |  (0)',
      '# Experience',
      'Undergraduate Research Assistant @ Soft Robotics Lab, University of Colorado | Jan 2025 – Present |  (2)',
      'Lifeguard @ City of Boulder | Summers 2022 – 2024 |  (1)',
      '# Leadership and Activities',
      'Treasurer @ Robotics Club | 2024 – Present |  (1)',
      '# Awards and Recognition',
      "Dean's List, 2023, 2024",
      'First place, Front Range Hackathon, 2024',
      '# Skills',
      ': SolidWorks, MATLAB, Python, soldering, CNC milling'
    ])
    expect(importDrift(text, data).ok).toBe(true)
  })

  it('title, employer, place (dates) in one sentence', async () => {
    const { data, text } = await read('chef', from)
    expect(contact(data)).toBe('Luca Moretti /  / luca.moretti@example.com / (503) 555-0119 / Portland, Oregon')
    expect(outline(data)).toEqual([
      '# Summary',
      'Chef with fifteen years in kit…',
      '# Experience',
      'Executive Chef @ The Alder Room | 2019–present | Portland, OR (2)',
      'Sous Chef @ Hotel Vesper | 2014–2019 | Seattle, WA (2)',
      '# Education',
      'Associate of Applied Science, Culinary Arts @ Oregon Coast Culinary Institute | 2010 |  (0)',
      '# Certificates',
      'ServSafe Manager, renewed 2024',
      '# Languages',
      'Italian (native), English (fluent), Spanish (kitchen)'
    ])
    expect(importDrift(text, data).missing).toEqual([])
  })

  it('dates in a column on the left', async () => {
    const { data, text } = await read('europass', from)
    expect(contact(data)).toBe('Ingrid Solberg / Civil Engineer / ingrid.solberg@example.no / +47 22 55 01 72 / Oslo, Norway')
    expect(outline(data)).toEqual([
      '# Experience',
      'Project Engineer @ Fjordbygg AS, Oslo | Aug 2018 – Present |  (2)',
      'Junior Engineer @ Nordvei Consulting, Bergen | Jan 2015 – Jul 2018 |  (1)',
      '# Education',
      'MSc Civil Engineering @ Norwegian University of Science and Technology | 2010 – 2015 |  (0)',
      '# Digital Skills',
      'AutoCAD, Civil 3D, Revit, Python',
      '# Language Skills',
      'Norwegian: mother tongue',
      'English: C1'
    ])
    expect(importDrift(text, data).ok).toBe(true)
  })

  it('job titles in capitals under headings that are not', async () => {
    const { data, text } = await read('sales', from)
    expect(contact(data)).toBe('KAREN WHITFIELD /  / karen.whitfield@example.com / 404-555-0126 /  / https://linkedin.com/in/karenwhitfield')
    expect(outline(data)).toEqual([
      '# Career Highlights',
      "President's Club four years running",
      '$18M in new business since 2016',
      '# Experience',
      'REGIONAL SALES MANAGER @ Summit Medical Supply | May 2019 – Present | Atlanta, GA (2)',
      'ACCOUNT EXECUTIVE @ Brightline Diagnostics | February 2014 – April 2019 | Atlanta, GA (1)',
      '# Education',
      'B.A. Communications @ Georgia State University | 2013 |  (0)',
      '# Volunteer Work',
      'Atlanta Community Food Bank, weekly since 2018'
    ])
    expect(importDrift(text, data).ok).toBe(true)
  })
})

describe('text the rules can’t sort', () => {
  it('keeps a summary that has no heading', () => {
    const d = parseResumeText('Ana Ruiz\nana@example.com | Lima, Peru\nTeacher with ten years in public schools and a habit of rebuilding the timetable.\nEducation\nMA Education, PUCP\t2012')
    expect(d.sections[0]).toMatchObject({ kind: 'text', title: 'Summary', body: expect.stringContaining('Teacher with ten years') })
  })
  it('keeps everything when there are no headings at all', () => {
    const text = 'Ana Ruiz\nana@example.com\n' + Array.from({ length: 12 }, (_, i) => `Line number ${i} about something${i} particular`).join('\n')
    expect(importDrift(text, parseResumeText(text)).missing).toEqual([])
  })
})
