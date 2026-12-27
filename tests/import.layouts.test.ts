import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { parseResumeText, pdfItemsText, pdfResumeText } from '../src/shared/resume/importer'
import type { ResumeData } from '../src/shared/resume/types'

/** "title @ employer | dates | place (bullets)" for each entry, under the name of its section. */
const outline = (d: ResumeData): string[] =>
  d.sections.flatMap((s) => [
    `# ${s.title}`,
    ...(s.kind === 'entries'
      ? s.items.map((e) => `${e.title} @ ${e.subtitle} | ${e.date} | ${e.location} (${e.bullets.length})`)
      : s.kind === 'skills'
        ? s.items.map((r) => `${r.label}: ${r.value}`)
        : s.kind === 'list'
          ? s.items.map((l) => l.text)
          : [s.body])
  ])
const typed = (text: string): ResumeData => parseResumeText(text, false)

/** Resumes in invented people's names, in fixtures/import: the .html and what Chrome printed of it. */
async function printed(name: string): Promise<ResumeData> {
  const doc = await getDocument({ data: new Uint8Array(readFileSync(join(__dirname, 'fixtures/import', `${name}.pdf`))), verbosity: 0 }).promise
  const pages: unknown[][] = []
  for (let i = 1; i <= doc.numPages; i++) pages.push((await (await doc.getPage(i)).getTextContent()).items)
  return parseResumeText(pdfResumeText(pages))
}

describe('designs that used to come out mixed up', () => {
  it('spaced-out headings in the middle of a side column, one of them over two lines', async () => {
    const d = await printed('side-spaced')
    expect([d.basics.name, d.basics.email, d.basics.phone, d.basics.location]).toEqual(['DANA O’NEIL', 'dana.oneil@mail.test', '404-555-0126', 'Atlanta, GA'])
    expect(outline(d)).toEqual([
      '# Experience',
      'PROJECT MANAGER @ Turner Construction | Mar 2021 – Present | Atlanta, GA (2)',
      'TRAINING COORDINATOR @ Ohio State University | Aug 2017 – Feb 2021 | Columbus, OH (1)',
      'TEACHING ASSISTANT @ Lincoln Elementary School | 2014 – 2017 | Dayton, OH (2)',
      '# Skills',
      ': Budgeting, Scheduling, Microsoft Project, Public speaking',
      '# Community Outreach',
      'Organized a yearly drive for the county food bank',
      '# Education & Credentials',
      'BACHELOR OF ARTS IN EDUCATION @ Ohio State University | 2010 – 2014 |  (0)'
    ])
  })
  it('dates that go on below themselves in a column on the left, beside employers in capitals', async () => {
    expect(outline(await printed('dates-left'))).toEqual([
      '# Experience',
      'Warehouse Supervisor @ MIDWEST FREIGHT LINES | September 2021 – Present |  (2)',
      'Forklift Operator @ GREAT LAKES DISTRIBUTION | January 2018 – August 2021 |  (2)',
      'Delivery Driver @ UPS | 2016 – 2017 |  (1)',
      '# Education',
      'High School Diploma @ LINCOLN HIGH SCHOOL | 2016 |  (0)',
      '# Skills',
      ': Forklift, WMS, Excel, OSHA 10'
    ])
  })
  it('headings set just like the text, though not all of them are known by name', async () => {
    expect(outline(await printed('plain-heads'))).toEqual([
      '# Experience',
      'Staff Nurse @ Lakeway Medical Center | June 2021 – Present |  (2)',
      'Certified Nursing Assistant @ Sunrise Senior Living | 2018 – 2021 |  (1)',
      '# Education',
      'Associate Degree in Nursing @ Austin Community College | May 2021 |  (0)',
      '# Nursing Conferences and Workshops',
      'Texas Nurses Association, Austin, 2023',
      '# Community Accomplishments',
      'Started the clinic’s first flu shot day',
      '# Skills',
      ': Epic, Telemetry, Wound care, IV therapy'
    ])
  })
  it('jobs in the middle of the page over lists on the left', async () => {
    const d = await printed('centred')
    expect(outline(d)).toEqual([
      '# Experience',
      'Regional Sales Manager @ SUMMIT MEDICAL SUPPLY | 05/2019 – Present | Atlanta, GA (2)',
      'Account Executive @ BRIGHTLINE DIAGNOSTICS | 06/2015 – 04/2019 | Chicago, IL (2)',
      '# Education',
      'B.A. in Communications @ PENN STATE | 2011 – 2015 |  (0)',
      '# Skills',
      ': Salesforce, Forecasting, Coaching'
    ])
  })

  const at = (str: string, x: number, y: number, width: number, fontName = 'f1'): unknown => ({ str, transform: [10, 0, 0, 10, x, y], width, height: 10, fontName, hasEOL: false })
  it('dates on the right that were drawn before the name on their left', () => {
    const line = (y: number, right: string, left: string): unknown[] => [at(right, 480, y, 60), { ...(at(left, 72, y, 150) as object), hasEOL: true }]
    const text = pdfResumeText([[...line(700, '', 'Karen Whitfield'), ...line(670, '', 'EXPERIENCE'), ...line(650, '2019 – 2021', 'Peabody Children’s Center'), ...line(636, '', 'Infant Room Teacher'), ...line(610, '2017 – 2019', 'Elm Street Preschool'), ...line(596, '', 'Teacher Aide')]])
    expect(text).toContain('Peabody Children’s Center\t2019 – 2021')
    expect(outline(parseResumeText(text)).slice(1)).toEqual(['Infant Room Teacher @ Peabody Children’s Center | 2019 – 2021 |  (0)', 'Teacher Aide @ Elm Street Preschool | 2017 – 2019 |  (0)'])
  })
  it('a date that fills its column up to the name beside it', () => {
    expect(pdfItemsText([at('September 2022-July 2024CERTIFIED NURSING ASSISTANT', 72, 700, 260)])).toBe('September 2022-July 2024 CERTIFIED NURSING ASSISTANT')
    expect(pdfItemsText([at('Lakeway Medical Center', 72, 700, 130), at('Mar 2024 to Sep 2025', 202, 700, 100, 'f2')])).toBe('Lakeway Medical Center Mar 2024 to Sep 2025')
    // Small capitals are drawn in two pieces that belong together.
    expect(pdfItemsText([at('E', 72, 700, 8), at('DUCATION', 80, 700, 50, 'f2')])).toBe('EDUCATION')
  })
})

describe('names of sections', () => {
  const kindOf = (heading: string, line: string): string => {
    const s = typed(`Karen Whitfield\nkaren@mail.test\n\nExperience\nCashier, Target\t2019 – 2021\n• Balanced a drawer of $4,000\n\n${heading}\n${line}`).sections
    return `${s[s.length - 1].title}: ${s[s.length - 1].kind}`
  }
  it('knows everyday ones as skills', () => {
    for (const h of ['Tools & Technologies', 'Language Skills', 'Special Skills', 'Skill Highlights', 'Technical Expertise', 'Areas of Strength', 'Digital Skills', 'Clinical Skills', 'Languages & Technologies', 'Skill Set', 'Specialties']) expect(kindOf(h, 'Excel, QuickBooks, Spanish')).toBe(`${h}: skills`)
    for (const h of ['COMMUNICATION SKILLS', 'SOFTWARE', 'KNOWLEDGE, SKILLS & ABILITIES']) expect(typed(`Karen Whitfield\nkaren@mail.test\n\nEXPERIENCE\nCashier, Target\t2019 – 2021\n• Balanced a drawer\n\n${h}\nExcel, QuickBooks, Spanish`).sections[1].kind).toBe('skills')
  })
  it('knows the ones for jobs and schools', () => {
    for (const h of ['Previous Employment', 'Professional History', 'Positions Held', 'Earlier Career', 'Clinical Rotations', 'Student Teaching']) expect(kindOf(h, 'Line Cook, The Varsity\t2015 – 2019\n• Cooked for 300 guests')).toMatch(/: entries$/)
    for (const h of ['Educational Background', 'Academic Credentials', 'Formal Education', 'Schooling']) expect(kindOf(h, 'High School Diploma, Roosevelt High School\t2014')).toBe('Education: entries')
  })
  it('knows the ones that are lists', () => {
    for (const h of ['Board Appointments', 'Professional Affiliations', 'Military Service', 'Speaking Engagements', 'Continuing Education', 'Community Outreach', 'Professional Certifications', 'Licensure', 'Recognition', 'Security Clearance', 'Assessments', 'Civic Involvement', 'Languages Spoken', 'Awards, Honors & Activities'])
      expect(kindOf(h, 'Treasurer of the Eastside Food Co-op')).toBe(`${h}: list`)
  })
  it('does not take a skill or a line of a list for one', () => {
    const d = typed('Karen Whitfield\nkaren@mail.test\n\nEXPERIENCE\nCashier, Target\t2019 – 2021\n• Balanced a drawer\n\nSKILLS\nCustomer Service\nSafety Training\nPublic Speaking\nSocial Media\nMicrosoft Project')
    expect(outline(d).slice(2)).toEqual(['# Skills', ': Customer Service, Safety Training, Public Speaking, Social Media, Microsoft Project'])
    // The Word template with small words over each line.
    expect(outline(typed('Karen Whitfield\nkaren@mail.test\nSkills & Abilities\nsales\n· Sold 30 store cards in one month.\nleadership\n· Trained three new cashiers.\nExperience\ncashier | target | june 2019 – present\n· Rang up 200 customers a shift.'))).toEqual(['# Skills & Abilities', 'sales: Sold 30 store cards in one month.', 'leadership: Trained three new cashiers.', '# Experience', 'cashier @ target | june 2019 – present |  (1)'])
  })
})

describe('dates, however they are written', () => {
  const dates =
    'June 2019 – August 2021|06/15/2019 – 08/30/2021|6/1/2019 - Present|June 15, 2019 – August 30, 2021|June 15th, 2019 - Present|15 June 2019 – 30 August 2021|06/19 – 08/21|6/19-8/21|06/19 to Present|Jun ’19 – Aug ’21|’19 – ’21|2019-06 to 2021-08|2019 – 21|2019-20|2019/2020|02/2021-10/2023|2/2021-Present|Jan–Mar 2020|Since 2019|2019 –|June 2019 – Now|June 2019 – Till date|June 2019 to date|Q1 2020 – Q3 2021|Fall 2019 – Spring 2020|Winter Break 2019|Mid-2019 – Early 2021|06.2019 – 08.2021|Jun-2019 to Aug-2021|Jun-19 – Aug-21|June 2019 – Present (2 yrs 3 mos)|June 2019 through August 2021|June 2019 thru Present|June 2019 until August 2021|Summers 2018 & 2019|December 2019|2019'.split('|')
  const even = (s: string): string => s.replace(/\s*[-–]\s*/g, '-')
  it.each([
    ['on the right', (x: string) => `Cashier, Target, Austin, TX\t${x}`],
    ['on a line below', (x: string) => `Cashier\nTarget, Austin, TX\n${x}`],
    ['after a bar', (x: string) => `Cashier | Target | ${x}`],
    ['in front', (x: string) => `${x}\tCashier\nTarget, Austin, TX`],
    ['in brackets', (x: string) => (x.includes('(') ? `Cashier, Target\t${x}` : `Cashier, Target (${x})`)]
  ])('%s', (_, header) => {
    for (const date of dates) {
      const jobs = typed(`Karen Whitfield\nkaren@mail.test | 404-555-0126\n\nEXPERIENCE\n${header(date)}\n• Balanced a drawer of $4,000 every shift\n• Trained 3 new cashiers\n\nLine Cook, The Varsity, Atlanta, GA\tJan 2015 – May 2019\n• Cooked for 300 guests on Saturdays`).sections[0]
      const [first, second] = jobs.kind === 'entries' ? jobs.items : []
      expect([date, first.title, first.subtitle, even(first.date), first.bullets.length, second.title]).toEqual([date, 'Cashier', 'Target', even(date), 2, 'Line Cook'])
    }
  })
  it('says from when to when without "From"', () => {
    expect(outline(typed('Karen Whitfield\nkaren@mail.test\n\nEXPERIENCE\nCashier, Target\tFrom June 2019 to August 2021\n• Balanced a drawer'))[1]).toBe('Cashier @ Target | June 2019 to August 2021 |  (1)')
  })
  it('does not take part of a phone number or a grade for one', () => {
    const d = typed('Karen Whitfield\nkaren@mail.test | 512-555-2019\n\nEDUCATION\nBachelor of Science, Ohio State University\tMay 2015\nGPA: 3.5')
    expect(d.basics.phone).toBe('512-555-2019')
    expect(outline(d)[1]).toBe('Bachelor of Science @ Ohio State University | May 2015 |  (1)')
  })
})

describe('the top of the page', () => {
  const top = (lines: string): ResumeData['basics'] => typed(`${lines}\n\nSUMMARY\nCashier with 4 years at busy stores and a steady hand.\n\nEXPERIENCE\nCashier, Target\t2019 – 2021\n• Balanced a drawer`).basics
  const contact = 'karen.whitfield@mail.test | 404-555-0126 | Atlanta, GA'
  it('reads every digit of a phone number', () => {
    for (const phone of ['(404) 555-0126', '404.555.0126', '4045550126', '+1 (404) 555-0126', '1-404-555-0126', 'Cell: 404-555-0126', '404 · 555 · 0126', '215∙123∙4567', '404/555-0126', '+44 20 7946 0958', '07700 900123', '+91 98765 43210', '+61 412 345 678', '+33 6 12 34 56 78', '+971 50 123 4567'])
      for (const line of [`${phone} | karen@mail.test | Atlanta, GA`, `1420 Peach St NE, Atlanta, GA 30309, ${phone}, karen@mail.test`]) {
        const b = top(`Karen Whitfield\n${line}`)
        expect([phone, b.phone.replace(/\D/g, ''), b.email]).toEqual([phone, phone.replace(/\D/g, ''), 'karen@mail.test'])
        expect(b.location).toMatch(/Atlanta, GA(?: 30309)?$/)
      }
  })
  it('knows a name from what the page is called', () => {
    for (const lines of ['RESUME\nKaren Whitfield', 'Curriculum Vitae\nKaren Whitfield', 'R E S U M E\nKaren Whitfield', 'General Purpose Resume\nKaren Whitfield', 'Resume of Karen Whitfield', 'Karen Whitfield – Resume', 'Karen Whitfield, CV', 'Name: Karen Whitfield', 'Whitfield, Karen', 'Karen\nWhitfield']) expect([lines, top(`${lines}\n${contact}`).name]).toEqual([lines, 'Karen Whitfield'])
    expect(top(`KAREN ANNE\nWHITFIELD\n${contact}`).name).toBe('KAREN ANNE WHITFIELD')
  })
  it('keeps letters after a name with it, and a job out of it', () => {
    expect(top(`Karen Whitfield, RN, BSN\n${contact}`).name).toBe('Karen Whitfield, RN, BSN')
    expect(top(`Karen Whitfield, Shift Lead\n${contact}`)).toMatchObject({ name: 'Karen Whitfield', headline: 'Shift Lead', location: 'Atlanta, GA' })
    expect(top(`Karen Whitfield\nResume Writer\n${contact}`)).toMatchObject({ name: 'Karen Whitfield', headline: 'Resume Writer' })
    expect(top(`Karen\nCashier\n${contact}`)).toMatchObject({ name: 'Karen', headline: 'Cashier' })
  })
})

describe('headers of jobs and schools', () => {
  const under = (section: string, text: string): string[] => outline(typed(`Karen Whitfield\nkaren@mail.test\n\n${section}\n${text}`)).slice(1)
  it('one name in capitals is no heading, though it starts like one', () => {
    expect(under('EXPERIENCE', 'PROJECT MANAGER\t2018 – Present\nTurner Construction\n• Delivered 14 projects on time\nCOMMUNITY HOSPITAL\nCHARGE NURSE\t2015 – 2018\n• Led a unit of 28 beds')).toEqual(['PROJECT MANAGER @ Turner Construction | 2018 – Present |  (1)', 'CHARGE NURSE @ COMMUNITY HOSPITAL | 2015 – 2018 |  (1)'])
    expect(under('EDUCATION', 'CERTIFICATE IN LOGISTICS\nPENN STATE\n2016\nHIGH SCHOOL DIPLOMA\nLINCOLN HIGH SCHOOL\n2012')).toEqual(['CERTIFICATE IN LOGISTICS @ PENN STATE | 2016 |  (0)', 'HIGH SCHOOL DIPLOMA @ LINCOLN HIGH SCHOOL | 2012 |  (0)'])
  })
  it('knows jobs that no other word gives away', () => {
    for (const job of ['Phlebotomist', 'Radiologic Technologist', 'Paraprofessional', 'Personal Banker', 'Esthetician', 'Dishwasher', 'HR Generalist', 'Warehouse Package Handler', 'Crew Chief', 'Groundskeeper', 'Licensed Clinical Psychologist', 'RN, ICU']) expect(under('EXPERIENCE', `Quest Diagnostics\t2019 – 2021\n${job}\n• Kept daily notes`)).toEqual([`${job} @ Quest Diagnostics | 2019 – 2021 |  (1)`])
  })
  it('a degree and its school on one line, either first', () => {
    expect(under('EDUCATION', 'BA, History at Emory University\t2015\nVirginia Tech – B.S. Biology\t2012\nMBA, Penn State\t2010')).toEqual(['BA, History @ Emory University | 2015 |  (0)', 'B.S. Biology @ Virginia Tech | 2012 |  (0)', 'MBA @ Penn State | 2010 |  (0)'])
  })
  it('the MA of "Medford, MA" is a state', () => {
    expect(under('EDUCATION', 'University of Pennsylvania, Philadelphia, PA\nMaster of Professional Nursing, May 2020\nHonors: Dean’s List\nTufts University, Medford, MA\nBachelor of Arts in Child Development, May 2016')).toEqual(['Master of Professional Nursing @ University of Pennsylvania | May 2020 | Philadelphia, PA (1)', 'Bachelor of Arts in Child Development @ Tufts University | May 2016 | Medford, MA (0)'])
  })
  it('an employer with dates of its own over the jobs there', () => {
    expect(under('EXPERIENCE', 'Peabody Terrace Children’s Center, Cambridge, MA\t2015 – 2019\nInfant Room Teacher (Jan. 2017 – Aug. 2019)\n• Planned the day for 9 infants\nFloating Teacher (Sept. 2015 – Jan. 2017)\n• Filled in on five teams')).toEqual(['Infant Room Teacher @ Peabody Terrace Children’s Center | Jan. 2017 – Aug. 2019 | Cambridge, MA (1)', 'Floating Teacher @ Peabody Terrace Children’s Center | Sept. 2015 – Jan. 2017 | Cambridge, MA (1)'])
  })
  it('a department stays with the job when the hospital stands above', () => {
    expect(under('EXPERIENCE', 'St. Peter’s Hospital, Atlanta, GA\nStudent Nurse – Obstetrics\tSpring 2020\n• Gave medication')).toEqual(['Student Nurse – Obstetrics @ St. Peter’s Hospital | Spring 2020 | Atlanta, GA (1)'])
  })
  it('a town without its state, and one right behind the name of a shop', () => {
    expect(under('EXPERIENCE', 'Target, Atlanta — Cashier\nJUNE 2019 - PRESENT\nRing up 200 customers a shift.')).toEqual(['Cashier @ Target | JUNE 2019 – PRESENT | Atlanta (1)'])
    expect(under('EXPERIENCE', 'June 2019 - Present\nChick-fil-A, Marietta - Crew Member\n• Took orders at the counter')).toEqual(['Crew Member @ Chick-fil-A | June 2019 – Present | Marietta (1)'])
    expect(under('EXPERIENCE', 'Sales Associate, Head Start Shoes Philadelphia, PA\t2019 – 2021\n• Helped 60 customers a day')).toEqual(['Sales Associate @ Head Start Shoes | 2019 – 2021 | Philadelphia, PA (1)'])
  })
  it('a project keeps its name first', () => {
    expect(under('PROJECTS', 'School Garden — Volunteer lead\n• Built six raised beds')).toEqual(['School Garden @ Volunteer lead |  |  (1)'])
  })
  it('the last word of a sentence is no job', () => {
    expect(under('EXPERIENCE', 'Case Worker, County of Essex\t2015 – 2018\nReferred employers for customized training and literacy\nGrants.\nClerk, City of Newark\t2012 – 2015\nFiled 90 permits a week.')).toEqual(['Case Worker @ County of Essex | 2015 – 2018 |  (1)', 'Clerk @ City of Newark | 2012 – 2015 |  (1)'])
  })
})

describe('lists', () => {
  it('bullets on lines of their own, above their words', () => {
    expect(outline(typed('Karen Whitfield\nkaren@mail.test\n\nEXPERIENCE\nCashier, Target\t2019 – 2021\n•\nBalanced a drawer of $4,000\n•\nTrained 3 new cashiers'))[1]).toBe('Cashier @ Target | 2019 – 2021 |  (2)')
  })
  it('skills with dots between them, and names that are always in capitals', () => {
    expect(outline(typed('Karen Whitfield\nkaren@mail.test\n\nSKILLS\nAWS • Python • Docker • SQL\n\nCERTIFICATIONS\nHVAC\nOSHA 10\nCPR')).slice(1)).toEqual([': AWS, Python, Docker, SQL', '# Certifications', 'HVAC', 'OSHA 10', 'CPR'])
  })
  it('a date on the line below a certificate goes with it', () => {
    expect(outline(typed('Karen Whitfield\nkaren@mail.test\n\nCertifications and Licenses\nServSafe\nJune 2022 to June 2027\nDriver’s License')).slice(1)).toEqual(['ServSafe, June 2022 to June 2027', 'Driver’s License'])
  })
  it('roles told in sentences stay roles', () => {
    expect(outline(typed('Karen Whitfield\nkaren@mail.test\n\nLEADERSHIP AND ACTIVITIES\nSecretary, Student Nurses\tDecember 2019 – present\nDevelop and carry out the budget. Advise the board about money and keep its minutes.\nBoard Member, Newman Council\tJanuary 2018 – December 2019\nPlanned Operation Santa Claus and other projects for the parish.')).slice(1)).toEqual(['Secretary @ Student Nurses | December 2019 – present |  (1)', 'Board Member @ Newman Council | January 2018 – December 2019 |  (1)'])
  })
})

describe('resumes from other sites', () => {
  it('Indeed', () => {
    const d = typed(
      'Karen Whitfield\nCashier / Customer Service\nAtlanta, GA 30309\nkarenwhitfield4_x7k@indeedemail.com\n+1 404 555 0126\nDependable cashier with 4 years at busy grocery stores. Looking for a full-time position close to home.\nAuthorized to work in the US for any employer\n\nWork Experience\n\nCashier\nTarget - Atlanta, GA\nJune 2019 to Present\n• Ring up 200 customers a shift\n\nCrew Member\nChick-fil-A - Marietta, GA\nMarch 2017 to May 2019\nTook orders at the counter and the drive-thru\nCleaned tables and restocked supplies\n\nEducation\n\nHigh school diploma or GED\nRoosevelt High School - Atlanta, GA\nAugust 2013 to May 2017\n\nSkills\n• Cash handling (4 years)\n• POS (4 years)\n• Customer service\n• Microsoft Excel (1 year)\n\nAssessments\nCustomer focus & orientation — Proficient\nOctober 2021'
    )
    expect(d.basics).toMatchObject({ name: 'Karen Whitfield', headline: 'Cashier / Customer Service', phone: '+1 404 555 0126', location: 'Atlanta, GA 30309' })
    expect(outline(d).slice(2)).toEqual([
      '# Experience',
      'Cashier @ Target | June 2019 to Present | Atlanta, GA (1)',
      'Crew Member @ Chick-fil-A | March 2017 to May 2019 | Marietta, GA (2)',
      '# Education',
      'High school diploma or GED @ Roosevelt High School | August 2013 to May 2017 | Atlanta, GA (0)',
      '# Skills',
      ': Cash handling (4 years), POS (4 years), Customer service, Microsoft Excel (1 year)',
      '# Assessments',
      'Customer focus & orientation — Proficient, October 2021'
    ])
  })
})
