import { describe, expect, it } from 'vitest'
import { townOnly } from '../src/shared/resume/address'
import { importDrift, parseResumeText, pdfResumeText, wordHeadings } from '../src/shared/resume/importer'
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
const top = 'Ananya Ramesh\nananya@mail.test | 98765 43210\n\n'
const typed = (text: string): string[] => outline(parseResumeText(top + text, false))
const basics = (text: string): string[] => {
  const b = parseResumeText(text, false).basics
  return [b.name, b.headline, b.email, b.phone, b.location]
}

/** Resumes in English the way they are written in India. The people and most employers are invented. */
describe('the top of the page', () => {
  it('knows "BIO-DATA" and "CURRICULAM VITAE" for the title of the page, not a name', () => {
    for (const title of ['BIO-DATA', 'Bio Data', 'RESUME', 'CURRICULUM VITAE', 'Curriculam Vitae', 'CV'])
      expect([title, ...basics(`${title}\nMr. Rahul Verma\nSales Executive\nMob: 98765 43210\nEmail ID :- rahul@mail.test\n\nOBJECTIVE\nTo work hard.`)]).toEqual([title, 'Rahul Verma', 'Sales Executive', 'rahul@mail.test', '98765 43210', ''])
  })

  it('takes a name set like the headings of a Word file for a name', () => {
    const lines = ['CURRICULUM VITAE', 'Rahul Verma', 'rahul@mail.test', 'Career Objective', 'To work hard.', 'EDUCATION', 'B.Com, Osmania University, 2015', 'Personal Details', 'Gender\t: Male']
    const looks = ['0||center|1|', '0|||1|', '', '0|||1|', '', '0|||1|', '', '0|||1|', '']
    expect(parseResumeText(wordHeadings(lines.join('\n'), looks), false).basics.name).toBe('Rahul Verma')
  })

  it('reads phone numbers written five and five, and two of them', () => {
    for (const phone of ['98765 43210', '+91 98765 43210', '+91-9876543210', '(+91) 9876543210', '9876543210', '98765 43210 / 91234 56780', '9876543210, +91-9123456780']) expect(basics(`Rahul Verma\n${phone}\nrahul@mail.test\n\nOBJECTIVE\nTo work hard.`)[3]).toBe(phone)
  })

  it('keeps an address whole, over two lines too, and never as the summary or the headline', () => {
    const at = (address: string): string => {
      const d = parseResumeText(`Rahul Verma\n${address}\nMobile: 98765 43210\n\nOBJECTIVE\nTo work hard.`, false)
      expect([d.basics.headline, outline(d)]).toEqual(['', ['# Summary', 'To work hard.']])
      return d.basics.location
    }
    expect(at('Flat 12, Green Meadows, Whitefield, Bengaluru - 560066, Karnataka')).toBe('Flat 12, Green Meadows, Whitefield, Bengaluru - 560066, Karnataka')
    expect(at('Address: B-204, Sai Residency, Sector 21,\nGurugram, Haryana – 122016')).toBe('B-204, Sai Residency, Sector 21, Gurugram, Haryana – 122016')
    expect(at('Kochi')).toBe('Kochi')
    expect(at('Address: Thoothukudi')).toBe('Thoothukudi')
  })

  it('leaves only the town of such an address where a street has no place', () => {
    expect(townOnly('Flat 12, Green Meadows, Whitefield, Bengaluru - 560066, Karnataka')).toBe('Bengaluru, Karnataka')
    expect(townOnly('B-204, Sai Residency, Sector 21, Gurugram, Haryana – 122016')).toBe('Gurugram, Haryana')
    expect(townOnly('Krishna Nivas, Near SBI Bank, Thiruvananthapuram 695 014')).toBe('Thiruvananthapuram')
    expect(townOnly('Kochi, Kerala, India')).toBe('Kochi, Kerala, India')
  })
})

describe('schools', () => {
  it('reads a table by the names of its columns, in any order', () => {
    expect(
      typed('EDUCATIONAL QUALIFICATION\nCourse\tInstitution\tBoard/University\tYear of Passing\tPercentage/CGPA\nB.Tech (CSE)\tModel Engineering College\tCUSAT\t2024\t8.4\nXII\tDelhi Public School\tCBSE\t2020\t91.2%\nX\tDelhi Public School\tCBSE\t2018\t94')
    ).toEqual(['# Education', 'B.Tech (CSE) @ Model Engineering College, CUSAT | 2024 | ', '  CGPA: 8.4', 'XII @ Delhi Public School, CBSE | 2020 | ', '  91.2%', 'X @ Delhi Public School, CBSE | 2018 | ', '  94%'])
    expect(typed('ACADEMICS\nS.No\tYear\tDegree\tBranch\tInstitute\tCGPA/%\n1\t2024\tB.E.\tCivil\tRidgeview Institute of Technology\t7.1/10\n2\t2020\tHSC\tScience\tHoly Cross School\t82%')).toEqual([
      '# Education',
      'B.E., Civil @ Ridgeview Institute of Technology | 2024 | ',
      '  CGPA: 7.1/10',
      'HSC, Science @ Holy Cross School | 2020 | ',
      '  82%'
    ])
  })

  it('knows B.Tech, B.Com, SSLC, Plus Two and 12th for what was passed, and the marks for marks', () => {
    expect(
      typed(
        'Education :-\n• Passed MBA (Marketing) from Amity University in 2016 with 68%.\n• B.Com completed from University of Rajasthan in the year 2014 with 6.5 CGPA\n• Plus Two from Govt. HSS Aluva in 2011 with 72%\n• 10th from Govt. HSS Aluva in 2009 with first class'
      )
    ).toEqual([
      '# Education',
      'MBA (Marketing) @ Amity University | 2016 | ',
      '  68%',
      'B.Com @ University of Rajasthan | 2014 | ',
      '  6.5 CGPA',
      'Plus Two @ Govt. HSS Aluva | 2011 | ',
      '  72%',
      '10th @ Govt. HSS Aluva | 2009 | ',
      '  first class'
    ])
    expect(typed('EDUCATION\nX\t2017\nDelhi Public School, CBSE\nPercentage: 60.91%')).toEqual(['# Education', 'X @ Delhi Public School, CBSE | 2017 | ', '  Percentage: 60.91%'])
  })
})

describe('jobs', () => {
  it('reads "Worked as … in … from …", either way round', () => {
    const job = (line: string): string => typed(`WORK EXPERIENCE\n${line}\n• Handled 90 calls a day`)[1]
    expect(job('Working as a Staff Nurse in Lakeside Hospital, Kochi from March 2021 to Till Date')).toBe('Staff Nurse @ Lakeside Hospital | March 2021 to Till Date | Kochi')
    expect(job('Currently working with Zenith Softtech Pvt. Ltd., Pune as a Developer since June 2021')).toBe('Developer @ Zenith Softtech Pvt. Ltd. | June 2021 – Present | Pune')
    expect(job('Himalaya Foods Pvt Ltd, Jaipur as Store Incharge from 01.06.2019 to 31.03.2022')).toBe('Store Incharge @ Himalaya Foods Pvt Ltd | 01.06.2019 to 31.03.2022 | Jaipur')
    // A team is no employer.
    expect(typed('WORK EXPERIENCE\nNurse, Lakeside Hospital\t2019 – 2021\n• Worked as a team with four doctors in 2020')).toEqual(['# Experience', 'Nurse @ Lakeside Hospital | 2019 – 2021 | ', '  Worked as a team with four doctors in 2020'])
  })

  it('reads a form with a tab before each colon, and drops only the words over the duties', () => {
    expect(
      typed("EMPLOYMENT DETAILS\nOrganization\t: Himalaya Foods Pvt Ltd\nDesignation\t: Area Sales Manager\nPeriod\t: Apr'20 To Till Now\nProject: Rural Reach\nRoles and Responsibilities:-\n• Opened 60 outlets\n• Handled 14 sales officers")
    ).toEqual(['# Employment Details', "Area Sales Manager @ Himalaya Foods Pvt Ltd | Apr'20 To Till Now | ", '  Project: Rural Reach', '  Opened 60 outlets', '  Handled 14 sales officers'])
  })

  it('reads a table of jobs, with a column each for from and to', () => {
    expect(typed('Work Exp:-\nS.No\tName of the Company\tDesignation\tFrom\tTo\tLocation\n1\tHimalaya Foods Pvt Ltd\tTelecaller\t06/2021\tTill Date\tNoida\n2\tSunrise Beverages\tCashier\t01/2019\t05/2021\tDelhi')).toEqual([
      '# Work Exp',
      'Telecaller @ Himalaya Foods Pvt Ltd | 06/2021 – Till Date | Noida',
      'Cashier @ Sunrise Beverages | 01/2019 – 05/2021 | Delhi'
    ])
  })

  it('starts a job at each number, and a project at each title', () => {
    expect(typed('EXPERIENCE\n1. PGT Physics, Little Flower School\n04/2024 – Till Date\n• Taught classes XI and XII\n2. TGT Mathematics, Green Valley School\n01/2021 – 04/2024\n• Class teacher of 42 students')).toEqual([
      '# Experience',
      'PGT Physics @ Little Flower School | 04/2024 – Till Date | ',
      '  Taught classes XI and XII',
      'TGT Mathematics @ Green Valley School | 01/2021 – 04/2024 | ',
      '  Class teacher of 42 students'
    ])
    expect(typed('PROJECTS UNDERTAKEN\nTitle: Smart Attendance System\n• Used Python\nTitle: Library Management System\n• Used Java')).toEqual(['# Projects Undertaken', 'Smart Attendance System @  |  | ', '  Used Python', 'Library Management System @  |  | ', '  Used Java'])
  })
})

describe('what is about the person', () => {
  const personal = 'Father’s Name\t: Ramesh Kumar\nDate of Birth\t: 14/08/2002\nLanguages Known\t: English, Hindi\nHobbies\t: Cricket, Travelling\nPermanent Address\t: 12/4, Temple Road, Madurai'
  const said = ['Father’s Name: Ramesh Kumar', 'Date of Birth: 14/08/2002', 'Languages Known: English, Hindi', 'Hobbies: Cricket, Travelling', 'Permanent Address: 12/4, Temple Road, Madurai']

  it('is a section of its own, whatever it is called, and never the town', () => {
    for (const title of ['PERSONAL DETAILS', 'Personal Information:', 'PERSONAL PROFILE', 'Personal Bio-Data:-', 'PERSONAL DOSSIER']) {
      const d = parseResumeText(`${top}OBJECTIVE\nTo work hard.\n\n${title}\n${personal}`, false)
      expect([title, d.basics.location, outline(d).slice(3)]).toEqual([title, '', said])
    }
  })

  it('leaves out only what stands at the top already', () => {
    expect(typed(`Personal Details\nName: Ananya Ramesh\nMobile: 98765 43210\nEmail: ananya@mail.test\n${personal}\nPAN: ABCDE1234F`)).toEqual(['# Personal Details', ...said, 'PAN: ABCDE1234F'])
  })

  it('closes with a declaration, with a heading or without', () => {
    const oath = 'I hereby declare that the information given above is true to the best of my knowledge.'
    for (const head of ['', 'DECLARATION\n']) expect(typed(`STRENGTHS\n• Quick learner\n\nPERSONAL DETAILS\n${personal}\n\n${head}${oath}\nPlace: Madurai\nDate:`).slice(-2)).toEqual(['# Declaration', `${oath} Place: Madurai Date:`])
  })
})

it('knows the main sections where some headings are in capitals and some are not', () => {
  const d = typed('CAREER OBJECTIVE:-\nTo work hard.\nEducational Qualification:-\nB.Com, Osmania University, 2015\nWORK EXPERIENCE:-\nCashier, Big Basket Mart, 2016 – 2018\nTechnical Skills:-\nTally, Excel\nPersonal Details:-\nGender: Male\nDeclaration:-\nAll of this is true.')
  expect(d.filter((l) => l.startsWith('#'))).toEqual(['# Summary', '# Education', '# Experience', '# Skills', '# Personal Details', '# Declaration'])
  // A label under a heading in capitals is not one of them.
  expect(typed('SKILLS\nLanguages\nEnglish, Hindi\nEXPERIENCE\nCashier, Big Basket Mart, 2016 – 2018').filter((l) => l.startsWith('#'))).toEqual(['# Skills', '# Experience'])
})

it('says nothing went missing for the words of a table or a form', () => {
  const text = `BIO-DATA\nName: Ananya Ramesh\nE-Mail ID: ananya@mail.test\nMob. No: 98765 43210\n\nACADEMIC QUALIFICATION\nQualification\tInstitution\tYear of Passing\tPercentage\nB.Com\tOsmania University\t2015\t65%\nWORK EXPERIENCE\nOrganization\t: Himalaya Foods\nDesignation\t: Cashier\nPeriod\t: 2016 – 2018\nRoles and Responsibilities:\n• Closed the till and counted the stock\nCurrently working as a Clerk in City Hall since 2019\nCOMPUTER KNOWLEDGE\nTally, Excel`
  const read = parseResumeText(text, false)
  expect(importDrift(text, read)).toMatchObject({ missing: [], added: [] })
  // A dash written another way is no loss either, but a line that is gone is.
  expect(importDrift('EXPERIENCE\nCashier, Big Basket Mart, 2016-present', parseResumeText('Rahul Verma\nEXPERIENCE\nCashier, Big Basket Mart, 2016 – present', false)).missing).toEqual([])
  expect(importDrift(`${text}\nOpened two stores in Pune`, read).missing).toEqual(['opened', 'two', 'stores', 'pune'])
})

describe('tables in a PDF', () => {
  type Run = [x: number, y: number, text: string]
  const page = (...runs: Run[]): object[] => runs.map(([x, y, str]) => ({ str, hasEOL: true, transform: [10, 0, 0, 10, x, y], width: str.length * 5, height: 10, fontName: 'f' }))
  const head: Run[] = [[50, 750, 'Ananya Ramesh'], [50, 735, 'ananya@mail.test'], [50, 700, 'EDUCATION']]
  // Cell by cell, as a PDF has them; "Year of" stands over "Passing".
  const names: Run[] = [[55, 680, 'Course'], [200, 680, 'Institution'], [350, 680, 'Year of'], [350, 667, 'Passing'], [450, 680, 'Percentage']]
  const row = (y: number, course: string[], school: string[], year: string, marks: string): Run[] => [...course.map((t, i): Run => [55, y - i * 13, t]), ...school.map((t, i): Run => [200, y - i * 13, t]), [350, y, year], [450, y, marks]]
  const schools = ['# Education', 'M.Tech in Software Engineering @ Ridgeview Institute of Technology | 2024 | ', '  83%', 'Class X @ Holy Cross Matriculation School | 2016 | ', '  79%']

  it('reads the rows whole, though their cells take two lines', () => {
    const text = pdfResumeText([page(...head, ...names, ...row(645, ['M.Tech in Software', 'Engineering'], ['Ridgeview Institute of', 'Technology'], '2024', '83%'), ...row(610, ['Class X'], ['Holy Cross Matriculation', 'School'], '2016', '79%'), [50, 570, 'SKILLS'], [50, 555, 'Python, Java, SQL'])])
    expect(outline(parseResumeText(text))).toEqual([...schools, '# Skills', ': Python, Java, SQL'])
  })

  it('goes on with the table on the next page', () => {
    const text = pdfResumeText([page(...head, ...names), page(...row(780, ['M.Tech in Software', 'Engineering'], ['Ridgeview Institute of', 'Technology'], '2024', '83%'), ...row(745, ['Class X'], ['Holy Cross Matriculation', 'School'], '2016', '79%'), [50, 700, 'SKILLS'], [50, 685, 'Python, Java, SQL'])])
    expect(outline(parseResumeText(text))).toEqual([...schools, '# Skills', ': Python, Java, SQL'])
  })

  it('goes on with a list on the next page, though its bullets are only drawn', () => {
    const text = pdfResumeText([page([50, 750, 'Ananya Ramesh'], [50, 735, 'ananya@mail.test'], [50, 700, 'EXPERIENCE'], [50, 685, 'Cashier, Big Basket Mart, 2016 – 2018'], [68, 670, 'Balanced the till'], [68, 655, 'Trained new staff']), page([68, 780, 'Counted the stock'], [50, 760, 'Clerk, City Hall, 2014 – 2016'], [68, 745, 'Filed the papers'], [68, 730, 'Answered the phone'], [50, 710, 'Helper, Corner Cafe, 2013'], [68, 695, 'Made tea'])])
    expect(outline(parseResumeText(text))).toEqual(['# Experience', 'Cashier @ Big Basket Mart | 2016 – 2018 | ', '  Balanced the till', '  Trained new staff', '  Counted the stock', 'Clerk @ City Hall | 2014 – 2016 | ', '  Filed the papers', '  Answered the phone', 'Helper @ Corner Cafe | 2013 | ', '  Made tea'])
  })
})
