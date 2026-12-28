import { describe, expect, it } from 'vitest'
import { parseResumeText, wordHeadings } from '../src/shared/resume/importer'
import type { ResumeData } from '../src/shared/resume/types'

/** "title @ employer | dates | place" with what stands under it, below the name of its section. */
const outline = (d: ResumeData): string[] =>
  d.sections.flatMap((s) => [
    `# ${s.title}`,
    ...(s.kind === 'entries'
      ? s.items.flatMap((e) => [`${e.title} @ ${e.subtitle} | ${e.date} | ${e.location}`, ...e.bullets.map((b) => `  ${b}`)])
      : s.kind === 'skills'
        ? s.items.map((r) => `${r.label}: ${r.value}`)
        : s.kind === 'list'
          ? s.items.map((l) => l.text)
          : [s.body])
  ])
const top = 'Karen Whitfield\nkaren@mail.test | 404-555-0126\n\n'
const typed = (text: string): string[] => outline(parseResumeText(top + text, false))

/** The people here are invented; how they set things out is taken from the Word templates of career centers. */
describe('jobs, as Word templates have them', () => {
  it('keeps the supervisor, the preceptor and the hours with the job above them', () => {
    expect(
      typed(
        'EXPERIENCE\nKia Drug\t\t\tJanuary 2024 – Present\nPharmacy Intern\nVestal, NY\nPreceptor: A.B. Jones, Pharm.D., Pharmacy Manager\n\nFresh Basket Market\tMay 2021 – August 2023\nCashier\nSupervisor: Dana Whitlock, 404-555-0130\tHours per week: 25\n• Balanced a drawer of $4,000 every shift\nMay we contact your current supervisor? Yes\n\nABC Company, Washington, DC, 40 hours\nFinancial Manager, February 2019 – April 2021\nPlanned and tracked a budget of $2 million for three offices.'
      )
    ).toEqual([
      '# Experience',
      'Pharmacy Intern @ Kia Drug | January 2024 – Present | Vestal, NY',
      '  Preceptor: A.B. Jones, Pharm.D., Pharmacy Manager',
      'Cashier @ Fresh Basket Market | May 2021 – August 2023 | ',
      '  Supervisor: Dana Whitlock, 404-555-0130',
      '  Hours per week: 25',
      '  Balanced a drawer of $4,000 every shift',
      '  May we contact your current supervisor? Yes',
      'Financial Manager @ ABC Company | February 2019 – April 2021 | Washington, DC',
      '  40 hours',
      '  Planned and tracked a budget of $2 million for three offices.'
    ])
  })
  it('puts back the line break that got lost behind the town', () => {
    expect(typed('CLINICAL EXPERIENCE\nBroome Pediatrics\t\t\tJohnson City, NY Pediatric Primary Care\t\tAugust 2023 – December 2023\n• Saw 8 children a day\nTisch Hospital, NYU Langone Health\tNew York, NY Career Program Intern\tMay 2023 – Present\n• Followed nurses in intensive care')).toEqual([
      '# Clinical Experience',
      'Pediatric Primary Care @ Broome Pediatrics | August 2023 – December 2023 | Johnson City, NY',
      '  Saw 8 children a day',
      'Career Program Intern @ Tisch Hospital, NYU Langone Health | May 2023 – Present | New York, NY',
      '  Followed nurses in intensive care'
    ])
  })
  it('keeps jobs apart that have only a date under them', () => {
    expect(typed('PROFESSIONAL EXPERIENCE\nCashier, Fresh Basket Market, Austin, TX\nJune 2023 – Present\n\nShift Lead, Chipotle, Iowa City, IA\nAugust 2021 – May 2023\nFront Desk Agent, Hampton Inn, La Crosse, WI\nMay 2020 – August 2020')).toEqual([
      '# Experience',
      'Cashier @ Fresh Basket Market | June 2023 – Present | Austin, TX',
      'Shift Lead @ Chipotle | August 2021 – May 2023 | Iowa City, IA',
      'Front Desk Agent @ Hampton Inn | May 2020 – August 2020 | La Crosse, WI'
    ])
  })
  it('reads a job in one line of commas, upright lines that aren’t the usual one, and a form', () => {
    expect(typed('WORK HISTORY\nCashier, Target, Austin, TX, June 2023 – Present\n• Rang up 200 customers a day\nServer │Olive Garden, Austin, TX\tMay 2020 – August 2021\n• Served 12 tables at once')).toEqual([
      '# Experience',
      'Cashier @ Target | June 2023 – Present | Austin, TX',
      '  Rang up 200 customers a day',
      'Server @ Olive Garden | May 2020 – August 2021 | Austin, TX',
      '  Served 12 tables at once'
    ])
    expect(typed('EXPERIENCE\nCompany: Target\nPosition: Cashier\nDates: June 2021 – May 2023\nLocation: Austin, TX\n• Rang up 200 customers a day\n\nCompany: Olive Garden\nPosition: Server\nDates: May 2020 – June 2021\nLocation: Austin, TX\n• Served 12 tables at once')).toEqual([
      '# Experience',
      'Cashier @ Target | June 2021 – May 2023 | Austin, TX',
      '  Rang up 200 customers a day',
      'Server @ Olive Garden | May 2020 – June 2021 | Austin, TX',
      '  Served 12 tables at once'
    ])
  })
  it('takes “Volunteer” under a dated name for what someone was there, and the ward for the job', () => {
    expect(typed('Leadership & Involvement\nHabitat for Humanity | Des Moines, IA\t\tAugust 2021 – May 2023\nVolunteer\n• Built two houses\nTechX Case Competition\tBinghamton, NY\nFinalist – 2nd Place\tOctober 2020\n• Presented to a panel of six\nAwards & Honors\nDean’s List\tFall 2021')).toEqual([
      '# Leadership & Involvement',
      'Volunteer @ Habitat for Humanity | August 2021 – May 2023 | Des Moines, IA',
      '  Built two houses',
      'Finalist – 2nd Place @ TechX Case Competition | October 2020 | Binghamton, NY',
      '  Presented to a panel of six',
      '# Awards & Honors',
      'Dean’s List, Fall 2021'
    ])
    expect(typed('CLINICAL EXPERIENCE\nMedical/Surgical: Lourdes Hospital, Binghamton, NY\tSpring 2023\nCommunity Health: Barnes-Kasson Home Health, Susquehanna, PA\tFall 2022')).toEqual([
      '# Clinical Experience',
      'Medical/Surgical @ Lourdes Hospital | Spring 2023 | Binghamton, NY',
      'Community Health @ Barnes-Kasson Home Health | Fall 2022 | Susquehanna, PA'
    ])
  })
})

describe('schools, as Word templates have them', () => {
  it('puts the degree with its university and the school in it', () => {
    expect(typed('EDUCATION\nBinghamton University\t\tAugust 2021 – Present\nSchool of Pharmacy and Pharmaceutical Sciences\nPharm.D. Candidate\n\nBinghamton University\tAugust 2017 – May 2021\nHarpur College of Arts and Sciences\nBachelor of Science in Biological Sciences\n3.75/4.00 GPA')).toEqual([
      '# Education',
      'Pharm.D. Candidate @ Binghamton University, School of Pharmacy and Pharmaceutical Sciences | August 2021 – Present | ',
      'Bachelor of Science in Biological Sciences @ Binghamton University, Harpur College of Arts and Sciences | August 2017 – May 2021 | ',
      '  3.75/4.00 GPA'
    ])
  })
  it('does not take the date of the Dean’s List for the degree’s, nor the next school for the last degree’s', () => {
    expect(
      typed(
        'EDUCATION:\nBinghamton University\tExpected Graduation: May 2025\nBachelor of Science in Psychology | GPA: 3.75/4.00 | Dean’s List: Fall 2023\nMinor in Spanish\tMay 2025\n\nStony Brook University\tStony Brook, NY\nDoctor of Nursing Practice\tMay 2021\nBachelor of Science, Nursing\tMay 2018\nCumulative GPA: 3.64/4.00\nBroome Community College\tBinghamton, NY\nAssociate in Science, Health Sciences\tMay 2015'
      )
    ).toEqual([
      '# Education',
      'Bachelor of Science in Psychology @ Binghamton University | Expected Graduation: May 2025 | ',
      '  GPA: 3.75/4.00',
      '  Dean’s List: Fall 2023',
      '  Minor in Spanish, May 2025',
      'Doctor of Nursing Practice @ Stony Brook University | May 2021 | Stony Brook, NY',
      'Bachelor of Science, Nursing @ Stony Brook University | May 2018 | Stony Brook, NY',
      '  Cumulative GPA: 3.64/4.00',
      'Associate in Science, Health Sciences @ Broome Community College | May 2015 | Binghamton, NY'
    ])
  })
  it('keeps a long row of courses under its label', () => {
    expect(typed('EDUCATION\nBusiness Management, Associate Degree\nWestern Technical College, La Crosse, WI\tMay 2024\n\nRelated Coursework:\nHuman Resources Management | Business Law | Financial Accounting I | Principles of Marketing')).toEqual([
      '# Education',
      'Business Management, Associate Degree @ Western Technical College | May 2024 | La Crosse, WI',
      '  Related Coursework: Human Resources Management, Business Law, Financial Accounting I, Principles of Marketing'
    ])
  })
})

describe('names of sections in Word files', () => {
  it('leaves out what is said about them', () => {
    expect(typed('PROFESSIONAL WORK EXPERIENCE (REQUIRED)\nCashier, Target\t2021 – 2023\n• Rang up 200 customers a day\nEDUCATION (Required for positions with an education requirement):\nHigh School Diploma, Lincoln High School\t2020\nSOFTWARE | TOOLS\nExcel\nCanva\nQuickBooks\nTRAINING (OPTIONAL)\nFood Safety, 2022').filter((l) => l.startsWith('#'))).toEqual([
      '# Experience',
      '# Education',
      '# Software | Tools',
      '# Training'
    ])
  })
  it('knows them with an “or” in them, and in the plural', () => {
    expect(typed('EDUCATION\nThe University of Iowa\tMay 2024\nBBA, Marketing\nMinor in Spanish\nACADEMIC OR RESEARCH EXPERIENCES\nTreasurer\nChess Club, Iowa City, IA\tJune 2022 – May 2024\n• Kept the books\nACTIVITIES OR LEADERSHIP & ADDITIONAL EXPERIENCES\nVolunteer\nRed Cross, Austin, TX\tJune 2021 – May 2022\n• Gave out meals')).toEqual([
      '# Education',
      'BBA, Marketing @ The University of Iowa | May 2024 | ',
      '  Minor in Spanish',
      '# Academic or Research Experiences',
      'Treasurer @ Chess Club | June 2022 – May 2024 | Iowa City, IA',
      '  Kept the books',
      '# Activities or Leadership & Additional Experiences',
      'Volunteer @ Red Cross | June 2021 – May 2022 | Austin, TX',
      '  Gave out meals'
    ])
  })
  it('does not lose an employer in capitals over the next section', () => {
    expect(typed('EMPLOYMENT HISTORY\nPROJECT MANAGER\t2020 – 2023\nTURNER CONSTRUCTION\n\nSERVICE TECHNICIAN\t2016 – 2020\nCOMFORT AIR\n\nEDUCATION\nGED\t2015')).toEqual(['# Experience', 'PROJECT MANAGER @ TURNER CONSTRUCTION | 2020 – 2023 | ', 'SERVICE TECHNICIAN @ COMFORT AIR | 2016 – 2020 | ', '# Education', 'GED @  | 2015 | '])
  })
})

describe('headings told by how they are set', () => {
  /** A line and its look, as importer.rs gives them. */
  const set = (rows: [string, string][]): string[] => outline(parseResumeText(wordHeadings(rows.map((r) => r[0]).join('\n') + '\n', rows.map((r) => r[1])), false))
  const [name, head, bold, plain] = ['36|||1|', '28|||1|', '22|||1|', '22|||0|']
  const person: [string, string][] = [['Karen Whitfield', name], ['karen@mail.test | 404-555-0126', plain]]
  it('knows a heading by its look, whatever it says', () => {
    expect(
      set([...person, ['Summary', head], ['Cashier with six years at busy stores.', plain], ['Where I’ve Worked', head], ['Cashier, Target\tJune 2021 – Present', bold], ['• Rang up 200 customers a day', plain], ['What I Do Best', head], ['Spanish, cash handling, calm under pressure', plain], ['Education', head], ['GED\t2019', plain]])
    ).toEqual(['# Summary', 'Cashier with six years at busy stores.', '# Where I’ve Worked', 'Cashier @ Target | June 2021 – Present | ', '  Rang up 200 customers a day', '# What I Do Best', 'Spanish, cash handling, calm under pressure', '# Education', 'GED @  | 2019 | '])
  })
  it('does not take an employer in capitals for one where the headings look different', () => {
    expect(
      set([...person, ['EXPERIENCE', head], ['KEY ACCOUNT MANAGER', bold], ['NORTHGATE FOODS', plain], ['Jan 2019 – Mar 2022', plain], ['REGIONAL SALES MANAGER', bold], ['SUMMIT MEDICAL SUPPLY', plain], ['Jul 2015 – Jul 2019', plain], ['LANGUAGES', head], ['Spanish', plain]])
    ).toEqual(['# Experience', 'KEY ACCOUNT MANAGER @ NORTHGATE FOODS | Jan 2019 – Mar 2022 | ', 'REGIONAL SALES MANAGER @ SUMMIT MEDICAL SUPPLY | Jul 2015 – Jul 2019 | ', '# Languages', 'Spanish'])
  })
  it('says nothing by the look where employers share it', () => {
    const rows: [string, string][] = [...person, ['Work History', bold], ['Charge Nurse', plain], ['Saint Brendan Hospital', bold], ['2023 – Present', plain], ['• Led 6 nurses', plain], ['Registered Nurse', plain], ['Kaiser Permanente', bold], ['2019 – 2023', plain], ['• Trained 12 nurses', plain], ['Education', bold], ['BSN, Emory University\t2019', plain], ['Skills', bold], ['Epic, Triage', plain], ['References', bold], ['Available upon request', plain]]
    expect(set(rows)).toEqual(['# Experience', 'Charge Nurse @ Saint Brendan Hospital | 2023 – Present | ', '  Led 6 nurses', 'Registered Nurse @ Kaiser Permanente | 2019 – 2023 | ', '  Trained 12 nurses', '# Education', 'BSN @ Emory University | 2019 | ', '# Skills', ': Epic, Triage', '# References', 'Available upon request'])
  })
  it('leaves text without looks as it is', () => {
    expect(wordHeadings('EXPERIENCE\nTARGET\n')).toBe('EXPERIENCE\nTARGET\n')
  })
})

describe('references', () => {
  const both = ['# References', 'Dana Whitlock, Store Manager, Fresh Basket Market, 404-555-0130, dana@mail.test', 'Omar Haddad, Instructor, Lincoln High School, 404-555-0131, omar@mail.test']
  it('makes one line of each person in a block', () => {
    expect(typed('REFERENCES\nDana Whitlock\nStore Manager, Fresh Basket Market\n404-555-0130\ndana@mail.test\n\nOmar Haddad\nInstructor, Lincoln High School\n404-555-0131\nomar@mail.test')).toEqual(both)
  })
  it('also where two people stand side by side', () => {
    expect(typed('REFERENCES\nDana Whitlock\tOmar Haddad\nStore Manager, Fresh Basket Market\tInstructor, Lincoln High School\n404-555-0130\t404-555-0131\ndana@mail.test\tomar@mail.test')).toEqual(both)
  })
  it('leaves other ways of writing them', () => {
    expect(typed('REFERENCES\nAvailable upon request')).toEqual(['# References', 'Available upon request'])
    expect(typed('REFERENCES\nDana Whitlock, Store Manager, 404-555-0130\nOmar Haddad, Instructor, 404-555-0131')).toEqual(['# References', 'Dana Whitlock, Store Manager, 404-555-0130', 'Omar Haddad, Instructor, 404-555-0131'])
  })
})

it('reads a link and what comes after it', () => {
  expect(parseResumeText('Karen Whitfield\nkaren@mail.test; (404) 555-0126\nlinkedin.com/in/karenw; Portfolio\n\nEXPERIENCE\nCashier, Target\t2021 – 2023', false).basics.links.map((l) => l.url)).toEqual(['https://linkedin.com/in/karenw'])
})
