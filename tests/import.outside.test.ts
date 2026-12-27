import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { importDrift, parseResumeText, pdfLinks, pdfResumeText, type PdfLink } from '../src/shared/resume/importer'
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
  const links: PdfLink[][] = []
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    pages.push((await page.getTextContent()).items)
    links.push(pdfLinks(await page.getAnnotations()))
  }
  const text = pdfResumeText(pages, links)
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
      'Senior Product Manager @ Brightpay | Jan 2021 – Present |  (3)',
      'Product Manager @ Harbour Bank | Sep 2017 – Dec 2020 |  (2)',
      '# Education',
      'BSc Economics @ University of Leeds | 2013 – 2016 |  (0)',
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
      'Executive Chef @ The Alder Room | 2019 – present | Portland, OR (2)',
      'Sous Chef @ Hotel Vesper | 2014 – 2019 | Seattle, WA (2)',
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
      '# Education and Training',
      'MSc Civil Engineering @ Norwegian University of Science and Technology | 2010 – 2015 |  (0)',
      '# Digital Skills',
      ': AutoCAD, Civil 3D, Revit, Python',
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

describe('links behind words', () => {
  it('reads the addresses, and dates drawn before the text', async () => {
    const { data } = await read('links', 'PDF')
    expect(contact(data)).toBe('Owen Castellan /  / owen.castellan@example.com /  / Leeds, UK / https://www.linkedin.com/in/owencastellan / https://github.com/ocastellan / https://castellan.design')
    expect(outline(data)).toEqual([
      '# Experience',
      'Front-End Developer @ Millbrook Digital | 2020 – Present |  (2)',
      '# Projects',
      'Website Redesign @  |  |  (1)',
      '# Education',
      'BSc Computer Science @ University of Leeds | 2016 – 2019 |  (0)'
    ])
    const [job, project] = data.sections.flatMap((s) => (s.kind === 'entries' ? s.items : []))
    expect(job.bullets[0]).toBe('Rebuilt the docs so new hires ship in their first week')
    expect(project.url).toBe('https://github.com/ocastellan/redesign')
  })

  const line = (str: string, x: number, y: number, size = 10): object => ({ str, hasEOL: true, transform: [size, 0, 0, size, x, y], width: str.length * size * 0.5, height: size, fontName: 'f' })
  it('puts a profile linked from an icon beside the contact line', () => {
    const page = [line('Ana Ruiz', 50, 750, 20), line('ana@example.com', 50, 725), line('Education', 50, 700), line('MA Education, PUCP', 50, 685)]
    const icon = { url: 'https://www.linkedin.com/in/anaruiz/', rect: [140, 722, 150, 732] }
    expect(pdfResumeText([page], [[icon]])).toContain('ana@example.com | https://www.linkedin.com/in/anaruiz')
    // An employer's page is not hers.
    expect(pdfResumeText([page], [[{ ...icon, url: 'https://www.linkedin.com/company/pucp' }]])).not.toContain('linkedin')
  })
  it('leaves out what stands at the top or foot of page two', () => {
    const one = [line('Luca Moretti', 50, 750, 20), line('luca@example.com | (503) 555-0119', 50, 725), line('EXPERIENCE', 50, 700, 12), line('Chef, The Alder Room', 50, 685), line('2019 – Present', 400, 685)]
    const two = [line('Line Cook, Trattoria Nove', 50, 700), line('2010 – 2014', 400, 700), line('Cooked for 80 guests a night', 50, 685), line('Ran the grill on weekends', 50, 670), line('Trained two apprentices', 50, 655)]
    for (const said of ['Page 2 of 2', '2', 'Luca Moretti | Page 2', 'Luca Moretti · Page 2', 'Moretti, 2', 'Résumé of Luca Moretti, page 2', 'Luca Moretti (503) 555-0119'])
      for (const y of [780, 20]) expect(pdfResumeText([one, y > 700 ? [line(said, 50, y), ...two] : [...two, line(said, 50, y)]]).split('\n').slice(-5).join('\n'), `${said} at ${y}`).toBe(pdfResumeText([one, two]).split('\n').slice(-5).join('\n'))
    // A line of the resume that happens to have the number in it stays.
    expect(pdfResumeText([one, [...two, line('Moretti Prize, 2 years running', 50, 20)]])).toContain('Moretti Prize')
  })
  it('leaves dates in a column of their own', () => {
    const page = [line('Clerk, City Hall', 50, 700), line('Filed the archive', 50, 685), line('BA History', 400, 700), line('2010 – 2014', 400, 688)]
    expect(pdfResumeText([page]).split('\n')).toContain('2010 – 2014')
  })
})

describe('entries outside Experience', () => {
  it('keeps roles under Leadership and Volunteering as roles', () => {
    const d = parseResumeText('Ana Ruiz\nana@example.com\nEXPERIENCE\nAnalyst\t2020 – 2022\nAcme\n• Built reports\nLEADERSHIP\nTreasurer\t2019 – 2021\nHabitat Chapter\tColumbus, OH\n• Managed an $85,000 budget\nFounder\t2018 – 2021\nThrift Exchange\tColumbus, OH\n• Started a resale pop-up\nCERTIFICATIONS\nCPA, 2020\nLean Six Sigma, 2021', false)
    expect(outline(d)).toEqual(['# Experience', 'Analyst @ Acme | 2020 – 2022 |  (1)', '# Leadership', 'Treasurer @ Habitat Chapter | 2019 – 2021 | Columbus, OH (1)', 'Founder @ Thrift Exchange | 2018 – 2021 | Columbus, OH (1)', '# Certifications', 'CPA, 2020', 'Lean Six Sigma, 2021'])
  })
  it('does not take a dated description for the name of a project', () => {
    const d = parseResumeText('Ana Ruiz\nana@example.com\nPROJECTS\nTokenset\tgithub.com/ana/tokenset\nDesign-token compiler · 2024\n• Used by 40 teams', false)
    expect(outline(d)).toEqual(['# Projects', 'Tokenset @ Design-token compiler | 2024 |  (1)'])
  })
})

describe('the way career centres lay out Word resumes', () => {
  const d = parseResumeText(
    [
      'Nora Whitlock\t(555) 010–0142',
      '18 Alder Lane, Grass Valley, CA 95945 ● nora@example.com',
      '____________________________',
      'SUMMARY OF SKILLS',
      '• Calm with customers',
      '• Fast with spreadsheets',
      'EDUCATION',
      'Larkspur State University\t\t   \tGrass Valley, CA',
      'Bachelor of Science, Economics\t\tExpected Graduation: May 2027',
      'Minor: Spanish',
      'GPA: 3.65 | Dean’s List (3 semesters)',
      'Associate of Arts, Business\tMay 2024',
      'RELEVANT EXPERIENCE',
      'College Relations Intern                    June 2025 – August 2025',
      'Bellweather Corporation, San Luis Obispo, CA',
      '• Ran 12 campus events',
      'Trabuco Signs, Inc., Lake Forest, California',
      'Shop Manager\t\tJune 2023 – May 2024',
      '• Cut waste 15%',
      'ADDITIONAL EXPERIENCE',
      'Cashier\tMay 2022 – May 2023',
      'Corner Grocer - Nevada City, CA',
      '• Trained 4 new hires',
      'LEADERSHIP EXPERIENCE',
      'Treasurer, Chess Club\tJanuary 2025 – Present',
      '• Kept a $4,000 budget',
      'SKILLS & INTERESTS',
      'Software: Excel, Stata',
      'Interests: Chess, hiking'
    ].join('\n'),
    false
  )
  it('reads the name, phone and home address off shared lines', () => {
    expect(contact(d)).toBe('Nora Whitlock /  / nora@example.com / (555) 010–0142 / 18 Alder Lane, Grass Valley, CA 95945')
  })
  it('keeps headings apart, whole towns, and what each degree came with', () => {
    expect(outline(d)).toEqual([
      '# Summary of Skills',
      'Calm with customers',
      'Fast with spreadsheets',
      '# Education',
      'Bachelor of Science, Economics @ Larkspur State University | Expected Graduation: May 2027 | Grass Valley, CA (3)',
      'Associate of Arts, Business @ Larkspur State University | May 2024 | Grass Valley, CA (0)',
      '# Relevant Experience',
      'College Relations Intern @ Bellweather Corporation | June 2025 – August 2025 | San Luis Obispo, CA (1)',
      'Shop Manager @ Trabuco Signs, Inc. | June 2023 – May 2024 | Lake Forest, California (1)',
      '# Additional Experience',
      'Cashier @ Corner Grocer | May 2022 – May 2023 | Nevada City, CA (1)',
      '# Leadership Experience',
      'Treasurer @ Chess Club | January 2025 – Present |  (1)',
      '# Skills & Interests',
      'Software: Excel, Stata',
      'Interests: Chess, hiking'
    ])
    const degree = d.sections[1]
    expect(degree.kind === 'entries' && degree.items[0].bullets).toEqual(['Minor: Spanish', 'GPA: 3.65', 'Dean’s List (3 semesters)'])
  })
})

describe('the same, as a PDF', () => {
  const pdf = (lines: string[]): string[] => outline(parseResumeText(['Nora Whitlock', 'nora@example.com | (555) 010 - 0142', ...lines].join('\n')))
  it('starts the next job when the bullet before it has no full stop', () => {
    expect(
      pdf(['EXPERIENCE', 'Bellweather Corporation, Lake Forest, CA', 'Shop Manager\tJune 2023 – May 2024', '• Took orders from ten clients a day by phone and email', 'Trabuco Signs, Inc., San Luis Obispo, CA', 'Site Manager\tMay 2021 – June 2023', '• Ran the crew', 'Construction Assistant', 'Alder Landscaping\tJune 2018 – August 2018', '• Laid paths'])
    ).toEqual(['# Experience', 'Shop Manager @ Bellweather Corporation | June 2023 – May 2024 | Lake Forest, CA (1)', 'Site Manager @ Trabuco Signs, Inc. | May 2021 – June 2023 | San Luis Obispo, CA (1)', 'Construction Assistant @ Alder Landscaping | June 2018 – August 2018 |  (1)'])
  })
  it('joins a skill row that wrapped, and keeps the months of a summer job', () => {
    expect(
      pdf(['EXPERIENCE', 'Camp Coach\tMay - August, 2022 - 2023 (Seasonal)', 'Pinewood Day Camp', '• Led 40 campers', 'SKILLS', 'Technical: Salesforce, WordPress, Microsoft Access, Adobe Photoshop, Amazon Web', 'Services', 'Languages: Spanish'])
    ).toEqual(['# Experience', 'Camp Coach (Seasonal) @ Pinewood Day Camp | May – August, 2022 – 2023 |  (1)', '# Skills', 'Technical: Salesforce, WordPress, Microsoft Access, Adobe Photoshop, Amazon Web Services', 'Languages: Spanish'])
  })
  it('breaks a line where the text goes back to the left', () => {
    const at = (str: string, x: number, y: number): object => ({ str, hasEOL: false, transform: [10, 0, 0, 10, x, y], width: str.length * 5, height: 10, fontName: 'f' })
    expect(pdfResumeText([[at('Advanced Packaging', 50, 700), at('June 2019', 400, 700), at('Design Intern', 50, 686)]])).toBe('Advanced Packaging\tJune 2019\nDesign Intern')
  })
})

describe('designs that set a side column', () => {
  it('a LinkedIn profile saved as a PDF', async () => {
    const { data, text } = await read('linkedin', 'PDF')
    expect(contact(data)).toBe(
      'Dana Whitcombe / Operations Manager at Larkfield Foods | Supply Chain and Warehouse Operations | Lean Six Sigma Green Belt / dana.whitcombe@example.com / 614-555-0137 / Columbus, Ohio, United States / https://www.linkedin.com/in/dana-whitcombe-4b7a1190 / https://danawhitcombe.example.com'
    )
    expect(outline(data)).toEqual([
      '# Summary',
      'I run food plants that hit the…',
      '# Experience',
      'Operations Manager @ Larkfield Foods | March 2021 – Present | Columbus, Ohio, United States (4)',
      'Shift Supervisor @ Larkfield Foods | October 2018 – February 2021 | Columbus, Ohio, United States (2)',
      'Warehouse Team Lead, Inbound Receiving and Returns, Midwest Distribution Center @ Brightline Logistics | June 2015 – September 2018 | Dayton, Ohio Metropolitan Area (1)',
      'Cashier @ Corner Market Co-op | May 2013 – May 2015 |  (0)',
      '# Education',
      'Bachelor of Science - BS, Business Administration and Management @ Larkspur State University | 2011 – 2015 |  (0)',
      'High School Diploma @ Alder Creek High School | September 2007 – June 2011 |  (0)',
      '# Skills',
      ': Supply Chain Management, Team Leadership, Inventory Control',
      '# Languages',
      'English (Native or Bilingual)',
      'Spanish (Limited Working)',
      '# Certifications',
      'Lean Six Sigma Green Belt',
      'OSHA 30-Hour General Industry Safety and Health',
      'ServSafe Manager',
      '# Honors & Awards',
      '2022 Plant Safety Award'
    ])
    // The time LinkedIn counts and its page numbers are not the person's words.
    expect(JSON.stringify(data)).not.toMatch(/Page \d of|10 months|years \d/)
    expect(importDrift(text, data).ok).toBe(true)
  })

  it('a design with letters set apart and icons before the contact details', async () => {
    const { data, text } = await read('canva', 'PDF')
    expect(contact(data)).toBe('OLIVIA MARSDEN / EVENT PLANNER / olivia.marsden@example.com / (503) 555-0164 / Portland, OR 97214 / https://linkedin.com/in/olivia-marsden-events')
    expect(outline(data)).toEqual([
      '# Summary',
      'Event planner with nine years …',
      '# Experience',
      'Senior Event Planner @ Alder & Finch Events | 2021 – PRESENT |  (3)',
      'Event Coordinator @ Rosewater Hall | 2017 – 2021 |  (2)',
      'Banquet Server @ Hotel Vesper | 2015 – 2017 |  (1)',
      '# Education',
      'BA Hospitality Management @ Larkspur State University | 2011 – 2015 |  (0)',
      '# Skills',
      ': Budgets, Vendor contracts, Floor plans, Menu planning, Social Tables',
      '# Languages',
      'English (native)',
      'Spanish (conversational)',
      '# Certificates',
      'Certified Meeting Professional, 2022',
      'Food Handler Card, 2024'
    ])
    expect(importDrift(text, data)).toMatchObject({ missing: [], ok: true })
  })
})

describe('job and employer, whichever comes first', () => {
  const jobs = (...lines: string[]): string[] => outline(parseResumeText(['Ana Ruiz', 'ana@example.com', 'EXPERIENCE', ...lines].join('\n'), false)).slice(1)
  it('puts the job first when it is plain which is which', () => {
    expect(jobs('Harbour Signs, Inc., Shop Manager\tMay 2021 – Present', '• Ran the shop', 'Corner Cafe, Barista | Leeds, UK\t2019 – 2021', '• Made coffee')).toEqual(['Shop Manager @ Harbour Signs, Inc. | May 2021 – Present |  (1)', 'Barista @ Corner Cafe | 2019 – 2021 | Leeds, UK (1)'])
  })
  it('gives a second job at one place its employer and town', () => {
    expect(jobs('Chess Society\tReno, NV', 'President\tMay 2023 – Present', '• Doubled membership', 'Member\tMay 2021 – May 2023', '• Played for the B team')).toEqual(['President @ Chess Society | May 2023 – Present | Reno, NV (1)', 'Member @ Chess Society | May 2021 – May 2023 | Reno, NV (1)'])
  })
  it('keeps a note such as Seasonal with the job', () => {
    expect(jobs('Cashier\tMay 2024 – August 2024', 'Seasonal\tReno, NV', '• Ran a till')[0]).toMatch(/^Cashier \(Seasonal\) @/)
  })
})

describe('where a job was', () => {
  const jobs = (...lines: string[]): string[] => outline(parseResumeText(['Ana Ruiz', 'ana@example.com', 'EXPERIENCE', ...lines, '• Ran the shop'].join('\n'))).slice(1)
  it('knows the towns of Colorado, though "Co" also ends the name of a company', () => {
    expect(jobs('Shop Manager', 'Harbour Signs', 'Jun 2023 - Present\tDenver, CO')).toEqual(['Shop Manager @ Harbour Signs | Jun 2023 – Present | Denver, CO (1)'])
    expect(jobs('Shop Manager\tJun 2023 - Present', 'Harbour Signs, Co.\tBoulder, CO')).toEqual(['Shop Manager @ Harbour Signs, Co. | Jun 2023 – Present | Boulder, CO (1)'])
  })
  it('takes a town on a line of its own for the job above it', () => {
    expect(jobs('Shop Manager', 'Harbour Signs', 'Jun 2023 - Present', 'Reno, NV')).toEqual(['Shop Manager @ Harbour Signs | Jun 2023 – Present | Reno, NV (1)'])
    expect(jobs('Shop Manager', 'Harbour Signs', 'Jun 2023 - Present', 'Remote')).toEqual(['Shop Manager @ Harbour Signs | Jun 2023 – Present | Remote (1)'])
  })
})

describe('contact lines', () => {
  const top = (...lines: string[]): string => contact(parseResumeText([...lines, 'EDUCATION', 'BA History\t2020'].join('\n'), false))
  it('does not take a town or an address on the web for what someone does', () => {
    expect(top('Ben Ode', 'Reno • 89501', '(555) 010-0142 • ben@example.com')).toBe('Ben Ode /  / ben@example.com / (555) 010-0142 / Reno 89501')
    expect(top('Ben Ode', 'linkedin.com/in/benode', 'ben@example.com')).toBe('Ben Ode /  / ben@example.com /  /  / https://linkedin.com/in/benode')
  })
  it('reads a link whose address has a stray %', () => {
    const line = (str: string, x: number, y: number): object => ({ str, hasEOL: true, transform: [10, 0, 0, 10, x, y], width: str.length * 5, height: 10, fontName: 'f' })
    const page = [line('Sam Rivera', 50, 750), line('Email', 50, 735), line('EXPERIENCE', 50, 700), line('Cook, Blue Fern Cafe', 50, 685)]
    for (const url of ['mailto:%EMAIL%', 'mailto:sam%@example.com', 'mailto:jos%E9@example.com']) expect(() => pdfResumeText([page], [[{ url, rect: [48, 732, 80, 747] }]])).not.toThrow()
  })
})

describe('files made to waste time', () => {
  const quick = (work: () => unknown): number => {
    const start = performance.now()
    work()
    return performance.now() - start
  }
  it('text placed far off the page, and long lines that almost match', () => {
    const line = (str: string, x: number, y: number, size = 10): object => ({ str, hasEOL: true, transform: [size, 0, 0, size, x, y], width: str.length * size * 0.5, height: size, fontName: 'f' })
    const far = [line('Ana Ruiz', 50, 750, 20), line('EDUCATION', 50, 700), line('MA Education, PUCP', 50, 685), line('EXPERIENCE', 1e12, 700), line('Clerk, City Hall', 1e12, 685), line('SKILLS', Infinity, 700)]
    expect(quick(() => pdfResumeText([far]))).toBeLessThan(500)
    expect(pdfResumeText([far])).toContain('MA Education, PUCP')
    const wide = [...far.slice(0, 3), line('EXPERIENCE', 14000, 700), line('Clerk, City Hall', 14000, 685)]
    expect(quick(() => pdfResumeText([wide]))).toBeLessThan(500)
    for (const s of ['a@', 'a.b/', '(1', '·2020(', '- ', 'aa.'].map((x) => x.repeat(4000)))
      expect(quick(() => pdfResumeText([[line('Ana Ruiz', 50, 750, 20), ...Array.from({ length: 12 }, (_, i) => line(s, 50, 700 - i * 12))]]))).toBeLessThan(2500)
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
