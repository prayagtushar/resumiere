import { describe, expect, it } from 'vitest'
import { contentChecks, layoutChecks } from '../src/shared/resume/checks'
import { draftLetter, draftMail, draftSummary, spokenTitle, yearsLike } from '../src/shared/resume/draft'
import { dropItem, hasItem, withItem } from '../src/shared/resume/editing'
import { canDraft } from '../src/shared/resume/exports'
import { gapsIn } from '../src/shared/resume/gaps'
import { allJobs, anyIdeas, ideaParts, inBritish, jobLike } from '../src/shared/resume/ideas'
import { shownBy, skillsLeftOut } from '../src/shared/resume/jd'
import { letterBlocks, letterGaps, letterOutline } from '../src/shared/resume/letter'
import { takesAn } from '../src/shared/resume/letterReuse'
import { bulletHint } from '../src/shared/resume/score'
import { samples } from '../src/shared/resume/samples'
import type { Entry, ResumeData, ResumeDoc } from '../src/shared/resume/types'

const entry = (title: string, subtitle: string, date: string, bullets: string[] = []): Entry => ({ id: title + date, title, subtitle, date, location: '', url: '', urlLabel: '', bullets })
const resume = (jobs: Entry[], skills: [string, string][] = [], schools: Entry[] = []): ResumeData => ({
  basics: { name: 'Ines Duarte', headline: '', email: '', phone: '', location: '', links: [] },
  sections: [
    { id: 'x', kind: 'entries', title: 'Experience', items: jobs },
    { id: 'e', kind: 'entries', title: 'Education', items: schools },
    { id: 'k', kind: 'skills', title: 'Skills', items: skills.map(([label, value], i) => ({ id: `k${i}`, label, value })) }
  ]
})
const doc = (data: ResumeData): ResumeDoc => ({ format: 'resume-builder', version: 1, template: 'classic', font: null, data })

/** What a person might put in a gap. */
const VALUE: Record<string, string> = { '[number]': '12', '[percent]': '30%', '[amount]': '$40,000', '[time]': 'two weeks' }
const filled = (idea: string): string => ideaParts(idea).map((p) => (p.gap ? (VALUE[p.text] ?? 'Harbor') : p.text)).join('')

describe('ideas for bullets and skills', () => {
  const jobs = allJobs()
  const lines = [...jobs.flatMap((j) => j.bullets), ...anyIdeas('work'), ...anyIdeas('volunteer')]

  it('leave every fact to the person', () => {
    for (const line of [...lines, ...anyIdeas('education'), ...anyIdeas('projects')]) {
      expect(gapsIn(line).length, line).toBeGreaterThan(0)
      // A gap the app doesn't know would go out unnoticed.
      expect(gapsIn(line).length, line).toBe((line.match(/\[/g) ?? []).length)
      expect(line.replace(/out of [\d.]+$/, ''), line).not.toMatch(/\d|[.;]$/)
    }
  })

  it('pass the app’s own advice on writing once they are filled in', () => {
    for (const line of lines) {
      expect(line.length, line).toBeLessThan(125)
      const hint = bulletHint(filled(line), [filled(line)], 'Experience')
      expect(hint === null || hint.startsWith('Add a number'), `${hint}: ${line}`).toBe(true)
    }
  })

  it('have enough for every job, and nothing twice', () => {
    expect(jobs.length).toBeGreaterThan(70)
    for (const j of jobs) {
      expect(j.bullets.length, j.name).toBeGreaterThan(4)
      expect(new Set(j.skills.map((s) => s.toLowerCase())).size, j.name).toBe(j.skills.length)
      expect(j.skills.length, j.name).toBeGreaterThan(8)
    }
  })

  it.each([
    ['Senior RN, Cardiac ICU', 'Nurse'],
    ['Certified Nursing Assistant', 'Nursing assistant or carer'],
    ['Server', 'Server or host'],
    ['Server Administrator', 'IT support or system administrator'],
    ['Restaurant Manager', 'Restaurant or hotel manager'],
    ['Assistant Store Manager', 'Store or retail manager'],
    ['Sales Associate', 'Retail sales associate'],
    ['Sales Representative', 'Sales representative'],
    ['Senior Software Engineer', 'Software developer'],
    ['Civil Engineer', 'Engineer'],
    ['Teacher’s Aide', 'Teaching assistant'],
    ['High School Teacher', 'Teacher'],
    ['Personal Trainer', 'Fitness trainer, coach or lifeguard'],
    ['Delivery Driver', 'Driver or courier'],
    ['Delivery Manager', 'Project manager or coordinator'],
    ['Business Development Manager', 'Sales representative'],
    ['Development Coordinator', 'Fundraiser or nonprofit worker'],
    // Work at a computer, whatever else the title sounds like.
    ['SQL Server Developer', 'Software developer'],
    ['Java Architect', 'Software developer'],
    ['Solution Architect', 'Software developer'],
    ['Principal, Software Engineer', 'Software developer'],
    ['Senior UI Developer', 'Software developer'],
    ['UI/UX Designer', 'UX or product designer'],
    ['Weblogic Administrator', 'IT support or system administrator'],
    ['Oracle DBA', 'IT support or system administrator'],
    ['SAP HR Consultant', 'Business analyst or consultant'],
    ['JavaScript Tutor', 'Tutor'],
    ['Security Engineer', 'Cybersecurity analyst'],
    ['Azure Architect', 'DevOps or cloud engineer'],
    // And the other way round.
    ['Senior Server, Harbor Grill', 'Server or host'],
    ['Principal', 'Teacher'],
    ['Architect', 'Architect or interior designer'],
    ['Service Delivery Manager', 'Project manager or coordinator'],
    ['Truck Mechanic', 'Mechanic'],
    ['Forklift Driver', 'Warehouse worker'],
    ['Veterinary Technician', 'Medical assistant'],
    ['Food Service Manager', 'Restaurant or hotel manager'],
    ['Assistant General Manager', 'Operations or general manager'],
    ['Vice President, Business Development', 'Sales representative'],
    ['Mechanical Designer', 'Engineer'],
    ['Instructional Designer', 'Teacher'],
    ['Court Reporter', 'Lawyer or paralegal'],
    // As titles are written in India.
    ['Accounts Executive', 'Bookkeeper or payroll clerk'],
    ['Key Accounts Manager', 'Account or customer success manager'],
    ['Computer Operator', 'Data entry clerk'],
    ['Telecaller', 'Customer service representative'],
    ['Medical Representative', 'Sales representative'],
    ['Stores Executive', 'Warehouse worker'],
    ['Resident Medical Officer', 'Doctor or advanced practitioner'],
    ['Operations Manager', 'Operations or general manager'],
    ['Executive Chef', 'Cook or chef'],
    ['Administrative Assistant', 'Administrative assistant or office manager'],
    ['Resident Assistant', 'Resident assistant or student leader'],
    ['Marketing Intern', 'Marketing specialist'],
    ['Summer Intern', 'Intern or trainee']
  ])('know that “%s” is a %s', (title, name) => expect(jobLike(title)?.name).toBe(name))

  it('are spelled the British way for a resume on A4', () => {
    expect(inBritish('Cataloged [number] items and kept labor at [percent]')).toBe('Catalogued [number] items and kept labour at [percent]')
    expect(inBritish('Social worker or counselor')).toBe('Social worker or counsellor')
    // Whole words only, and every gap stays one the app knows.
    expect(inBritish('Programmed a laboratory robot')).toBe('Programmed a laboratory robot')
    for (const line of lines) expect(gapsIn(inBritish(line)).map((g) => g.text), line).toEqual(gapsIn(line).map((g) => g.text))
    expect(lines.concat(jobs.flatMap((j) => j.skills)).map(inBritish).join(' ')).not.toMatch(/\b\w+(?:iz(?:e|ed|ing|ation)|yzed)\b/)
  })

  it('fall back on any job for a title that says nothing', () => {
    for (const t of ['', 'Member', 'Harbor', 'B.S. Computer Science']) expect(jobLike(t)).toBeNull()
  })
})

describe('gaps', () => {
  it('are the words ideas use, and not other brackets', () => {
    expect(gapsIn('Trained [number] new hires on [task]').map((g) => [g.text, g.at])).toEqual([['[number]', 8], ['[task]', 30]])
    expect(gapsIn('Harbor et al., “Tides” [J1], see [notes](https://harbor.test) and [sic]')).toEqual([])
    expect(gapsIn('[number](https://harbor.test)')).toEqual([])
  })

  it('are listed in the review, each with its field', () => {
    const data = resume([entry('Barista', 'Harbor Coffee', '2024 – Present', ['Trained [number] baristas on [task]', 'Opened the shop five days a week', 'Cut milk waste by [percent]'])])
    const found = contentChecks(doc(data)).find((c) => c.id === 'gaps')
    expect(found).toMatchObject({ level: 'warning', title: '3 gaps to fill in' })
    expect(found!.at).toEqual([`${data.sections[0].kind === 'entries' && data.sections[0].items[0].id}.bullet.0`, `${data.sections[0].kind === 'entries' && data.sections[0].items[0].id}.bullet.2`])
    expect(contentChecks(doc(samples.classic)).some((c) => c.id === 'gaps')).toBe(false)
  })

  it('are found on the page of a LaTeX resume', () => {
    expect(layoutChecks({ pages: 1, lastPageLines: 0, lastPageFill: 0.9, text: 'Trained [number] new hires' })[0]).toMatchObject({ id: 'placeholder' })
  })
})

describe('skills', () => {
  it('that the jobs mention and the list leaves out', () => {
    const data = resume([entry('Office Assistant', 'Harbor Dental', '2022 – Present', ['Built Excel sheets for payroll and handled event planning', 'Updated clients in Salesforce and Excel'])], [['Software', 'Salesforce, Outlook']])
    const left = skillsLeftOut(data)
    expect(left[0]).toBe('Excel')
    expect(left).toContain('Event planning')
    expect(left).not.toContain('Salesforce')
  })

  it('that are only words are left alone', () => {
    const spring = resume([entry('Treasurer', 'Harbor College', '2024', ['Planned the Spring banquet for 90 guests with committee C'])])
    expect(skillsLeftOut(spring)).not.toContain('Spring')
    expect(skillsLeftOut(spring)).not.toContain('C')
    expect(skillsLeftOut(resume([entry('Developer', 'Harbor', '2024', ['Moved a Java service to Spring'])]))).toContain('Spring')
  })

  it('go into a list and out of it', () => {
    expect(withItem('', 'Excel')).toBe('Excel')
    expect(withItem('QuickBooks (Online, Desktop),', 'Excel')).toBe('QuickBooks (Online, Desktop), Excel')
    expect(hasItem('QuickBooks (Online, Desktop), excel', 'Excel')).toBe(true)
    expect(hasItem('QuickBooks (Online, Desktop)', 'Desktop')).toBe(false)
    expect(dropItem('QuickBooks (Online, Desktop), Excel; Word', 'excel')).toBe('QuickBooks (Online, Desktop), Word')
  })
})

describe('a first summary', () => {
  const now = new Date(2026, 11, 25)

  it('says the job, for how long, the skills and the best result', () => {
    const data = resume(
      [
        entry('Executive Chef', 'The Alder Room', 'September 2019 – Present', ['Trained nine line cooks', 'Cut food cost from 34% to 27% by changing suppliers']),
        entry('Sous Chef', 'Hotel Vesper, Inc.', 'February 2014 – September 2019', ['Ran banquets of up to 400 covers'])
      ],
      [['Kitchen', 'Menu costing, butchery, pastry'], ['Languages', 'Italian (native), English (fluent)']]
    )
    expect(draftSummary(data, now)).toBe('Executive Chef with 12 years of experience, now at The Alder Room. Skilled in menu costing, butchery and pastry. Cut food cost from 34% to 27% by changing suppliers.')
  })

  it('counts only years in the same line of work, and two jobs at once as one', () => {
    const bar = [entry('Software Engineer', 'Harbor', '2023 – Present'), entry('Bartender', 'The Anchor', '2015 – 2023')]
    expect(yearsLike(bar, now)).toBe(3)
    expect(yearsLike([entry('Tutor', 'A', 'Jan 2020 – Jan 2024'), entry('Math Tutor', 'B', '06/2021 – 06/2025')], now)).toBe(5)
    expect(yearsLike([entry('Tutor', 'A', 'June – August 2024')], now)).toBe(0)
    expect(yearsLike([entry('Tutor', 'A', 'a while ago')], now)).toBe(0)
  })

  it('counts the month a job ended, and not the one that is still running', () => {
    const years = (...dates: string[]): number => yearsLike(dates.map((d) => entry('Tutor', 'A', d)), now)
    expect(years('Jan 2020 – Dec 2022')).toBe(3)
    expect(years('Jul 2024 – Present', 'Jan 2023 – Jun 2024')).toBe(3)
    expect(years('Jan 2022 – Present')).toBe(4)
    expect(years('2020 – 2022')).toBe(2)
    expect(draftMail(resume([entry('Tutor', 'Harbor School', 'Jan 2020 – Dec 2022')]), { company: '', role: '', post: '' }, now)).toContain('I am a tutor with 3 years of experience')
  })

  it('knows a language people speak from what only sounds like one', () => {
    const skilled = (value: string): string => draftSummary(resume([entry('Developer', 'Harbor', '2021 – Present')], [['', value]]), now)!
    expect(skilled('Tally, Marathi, English')).toContain('Skilled in Tally.')
    expect(skilled('React Native, Figma')).toContain('Skilled in React Native and Figma.')
  })

  it('works for a student without a job yet', () => {
    const school = (date: string): ResumeData => resume([], [['', 'Java, Python, SQL']], [entry('B.S. Computer Science', 'Harbor State University', date)])
    expect(draftSummary(school('2023 – 2027'), now)).toBe('Student at Harbor State University (B.S. Computer Science), skilled in Java, Python and SQL. Looking for a first role in [area].')
    expect(draftSummary(school('May 2026'), now)).toMatch(/^Recent graduate of Harbor State University \(B\.S\. Computer Science\)/)
    expect(draftSummary(school('2012'), now)).toMatch(/^Graduate of/)
  })

  it('leaves out what it can’t tell, and never takes a line with a gap in it', () => {
    expect(draftSummary(resume([entry('Barista', 'Harbor Coffee Co.', '', ['Trained [number] baristas in 2 weeks', 'Learned 40 recipes', 'Manage a team of 6'])]), now)).toBe('Barista, most recently at Harbor Coffee Co.')
    expect(draftSummary(resume([]), now)).toBeNull()
    expect(canDraft(resume([]))).toBe(false)
    expect(canDraft(resume([entry('Barista', '', '')]))).toBe(true)
  })

  it('has something to say for every sample', () => {
    for (const [id, data] of Object.entries(samples)) {
      const text = draftSummary(data, now)!
      expect(text, id).toMatch(/^\S.{40,330}\.$/)
      expect(text, id).not.toMatch(/undefined|null|\.\.|\( ?\)| ,/)
    }
  })
})

describe('a first letter', () => {
  const now = new Date(2026, 11, 25)
  const chef = resume(
    [
      entry('Executive Chef', 'The Alder Room', 'September 2019 – Present', ['Trained nine line cooks', 'Cut food cost from 34% to 27% by changing suppliers', 'Built weekly schedules in Excel for a team of 22', 'Trained [number] waiters', 'Responsible for the walk-in']),
      entry('Sous Chef', 'Hotel Vesper', 'February 2014 – September 2019', ['Ran banquets of up to 400 covers'])
    ],
    [['Kitchen', 'Menu costing, butchery, Excel']]
  )
  const post = 'We need a kitchen manager.\nRequirements:\n- Scheduling a team of 20\n- Excel\n- Food safety'

  it('says who writes, what they did that fits, and leaves the rest open', () => {
    const body = draftLetter(chef, { company: 'Harbor Table', role: 'Kitchen Manager', post }, now)
    expect(body).toMatch(/^I am applying for the Kitchen Manager position at Harbor Table\. I am an executive chef with 12 years of experience, now at The Alder Room\. \[One sentence: why this job/)
    const list = letterBlocks(body).find((b) => 'list' in b) as { list: string[] }
    // What the post asks for comes before what only sounds good.
    expect(list.list[0]).toBe('Built weekly schedules in Excel for a team of 22')
    expect(list.list).toHaveLength(3)
    // Those lines show what is asked for already, so there is nothing to add.
    expect(body).not.toMatch(/You ask for/)
    expect(body).not.toMatch(/\[number\]|Responsible for/)
    expect(letterGaps(body).length).toBeLessThan(3)
  })

  it('leaves room for what the post wants to read in it', () => {
    const said = (asks: string): string => draftLetter(chef, { company: 'Harbor Table', role: 'Kitchen Manager', post: `${post}\n\nHow to apply\n${asks}` }, now)
    const plain = draftLetter(chef, { company: 'Harbor Table', role: 'Kitchen Manager', post }, now)
    const added = (asks: string): string => said(asks).split('\n\n').filter((p) => !plain.split('\n\n').includes(p)).join('\n\n')
    expect(added('Your cover letter should tell us about a time you calmed an upset guest, and must include your salary expectations.')).toBe(
      '[About a time you calmed an upset guest: what happened, what you did and how it ended, in two or three sentences.] My salary expectation is [amount].'
    )
    expect(added('Please mention your earliest start date and notice period in your cover letter.')).toBe('My notice period is [weeks]. I could start on [date].')
    expect(added('Please state your availability in your cover letter.')).toBe('I am available [days and times].')
    // Asked for elsewhere, or not at all, it stays out of the letter.
    expect(added('Please send your resume and a cover letter.')).toBe('')
    expect(added('Please email your resume and salary requirements.')).toBe('')
  })

  it('says which licenses you have in a finished sentence, and picks lines that each show something else', () => {
    const nurse = resume(
      [
        entry('Charge Nurse', 'Larkspur Medical Center', '2021 – Present', ['Trained 14 new graduates on the step-down unit', 'Trained 9 travel nurses on the step-down unit', 'Cut patient falls by 38% in one year', 'Scheduled 40 nurses across three shifts']),
        entry('Registered Nurse', 'Maple Ridge Hospital', '2018 – 2021', ['Cared for 6 patients a shift'])
      ],
      [['Licenses', 'RN, BLS and ACLS'], ['Systems', 'Epic, Pyxis']]
    )
    const post = 'Clinical Nurse Leader\nRequirements:\n- Active RN license\n- BLS and ACLS\n- Staff training\n- Scheduling\n- Epic and Pyxis\n- CCRN'
    const body = draftLetter(nurse, { company: 'Silver Birch', role: 'Clinical Nurse Leader', post }, now)
    expect(body).toMatch(/\n\nI have the RN license, ACLS and BLS you ask for\. You also ask for Pyxis and Epic\. \[One sentence: where you used both\.\]\n/)
    const { list } = letterBlocks(body).find((b) => 'list' in b) as { list: string[] }
    expect(list.filter((l) => /^Trained/.test(l))).toHaveLength(1)
    expect(list).toContain('Scheduled 40 nurses across three shifts')
    // The email has the licenses too, and nothing to fill in.
    const mail = draftMail(nurse, { company: 'Silver Birch', role: 'Clinical Nurse Leader', post }, now)
    expect(mail).toMatch(/I have the RN license, ACLS and BLS you ask for\./)
    expect(letterGaps(mail)).toHaveLength(0)
  })

  it('claims no license or degree that isn’t there yet', () => {
    const post = 'Staff Accountant\nRequirements:\n- CPA\n- CFA\n- PMP certification\n- Notary public'
    const has = (skills: [string, string][], schools: Entry[] = []): string => draftMail(resume([entry('Accountant', 'Harbor Books', '2021 – Present', ['Closed the books for 12 clients a month'])], skills, schools), { company: '', role: 'Staff Accountant', post }, now)
    expect(has([['Licenses', 'CPA, Notary public']])).toMatch(/I have the CPA license and notary commission you ask for\./)
    expect(has([['Licenses', 'CPA candidate, PMP (in progress), notary public']])).toMatch(/I have the notary commission you ask for\./)
    expect(has([['Licenses', 'Passed CFA Level I; CPA exam in May']])).not.toMatch(/you ask for\./)
    const nurse = 'Nurse\nRequirements:\n- Bachelor of Science in Nursing\n- BLS'
    const school = (date: string): string => draftMail(resume([entry('Nursing Assistant', 'Harbor Clinic', '2023 – Present', ['Cared for 12 patients a shift'])], [['Licenses', 'BLS']], [entry('Bachelor of Science in Nursing', 'Harbor State University', date)]), { company: '', role: 'Nurse', post: nurse }, now)
    expect(school('2018 – 2022')).toMatch(/I have the BSN and BLS|I have the BLS and BSN/)
    expect(school('Expected May 2027')).toMatch(/I have the BLS you ask for\./)
    expect(school('2024 – 2028')).toMatch(/I have the BLS you ask for\./)
  })

  describe('a license', () => {
    const post = 'Assistant\nRequirements:\n- RN license\n- BLS\n- CDL Class A\n- CNA certification\n- PMP certification\n- CPA\n- CPR certification\n- Driver’s license'
    const said = (more: Partial<ResumeData>): string => {
      const data = resume([entry('Assistant', 'Harbor Clinic', '2022 – Present', ['Welcomed 20 patients a day'])])
      return /I have the (.*) you ask for/.exec(draftMail({ ...data, ...more, sections: [...data.sections, ...(more.sections ?? [])] }, { company: '', role: 'Assistant', post }, now))?.[1] ?? ''
    }
    const listed = (text: string): string => said({ sections: [{ id: 'l', kind: 'list', title: 'Certifications', items: [{ id: 'l1', text }] }] })
    const inRow = (value: string): string => said({ sections: [{ id: 'r', kind: 'skills', title: 'Licenses', items: [{ id: 'r1', label: '', value }] }] })
    const told = (body: string): string => said({ sections: [{ id: 't', kind: 'text', title: 'Summary', body }] })

    it.each([
      'NCLEX-RN scheduled for March 2027',
      'NCLEX-RN: March 2027',
      'Awaiting NCLEX-RN',
      'RN license application submitted',
      'RN license in process (Texas)',
      'CDL Class A permit',
      'Enrolled in CDL school',
      'In CDL training until February 2027',
      'CNA course, finishing June 2027',
      'CPA track',
      'Passed 2 of 4 CPA sections',
      'Preparing for the PMP',
      'PMP course completed',
      'Provisional driving licence'
    ])('isn’t claimed on the way to it: %s', (text) => {
      expect(listed(text)).toBe('')
      expect(inRow(text)).toBe('')
    })
    it.each(['BLS, valid until 05/2024', 'BLS, exp. 05/2024', 'BLS valid through May 31, 2024', 'BLS, expires 2025', 'BLS (2019 – 2021)'])('isn’t claimed once it has run out: %s', (text) => {
      expect(listed(text)).toBe('')
      expect(inRow(text)).toBe('')
    })
    it.each([
      ['Passed the NCLEX-RN in June 2024', 'RN license'],
      ['BLS, valid until 05/2028', 'BLS'],
      ['BLS, expires 2026', 'BLS'],
      ['BLS (2025 – 2027)', 'BLS'],
      ['CDL Class A, hazmat', 'CDL'],
      ['CPR training, 2025', 'CPR certificate']
    ])('is claimed when it is there: %s', (text, name) => {
      expect(listed(text)).toBe(name)
      expect(inRow(text)).toBe(name)
    })
    it('keeps its own state in a row of several', () => {
      expect(inRow('BLS, exp. 05/2027, CPA, in progress, CDL Class A')).toBe('BLS and CDL')
      expect(inRow('RN, BLS (2025), PMP, March 2024')).toBe('RN license, BLS and PMP')
    })
    it('is read from a sentence with other things in it, too', () => {
      for (const no of ['New graduate nurse. NCLEX-RN scheduled for January 2027.', 'Currently in CDL school, finishing in March.', 'Accountant who has passed 2 of 4 CPA sections.']) expect(told(no), no).toBe('')
      expect(told('RN with 8 years in critical care, staff training and process improvement.')).toBe('RN license')
      expect(told('Licensed RN with a strong track record in a school.')).toBe('RN license')
      expect(told('CPA with 12 years in tax preparation and a training program of my own.')).toBe('CPA license')
      expect(said({ basics: { ...resume([]).basics, headline: 'Nursing student, NCLEX-RN in March' } })).toBe('')
      expect(said({ basics: { ...resume([]).basics, headline: 'School Nurse, RN' } })).toBe('RN license')
    })
  })

  it('takes nobody else’s license for yours', () => {
    const post = 'Clinic Manager\nRequirements:\n- RN license\n- CPA\n- BLS and ACLS\n- PMP certification'
    const has = (title: string, ...bullets: string[]): string => /I have the (.*) you ask for/.exec(draftMail(resume([entry(title, 'Harbor House', '2019 – Present', bullets)]), { company: '', role: 'Clinic Manager', post }, now))?.[1] ?? ''
    for (const other of ['Supervised 12 registered nurses on two floors', 'Prepared the year-end files for the CPA', 'Trained 40 colleagues in BLS', 'Work with an RN and two aides', 'Held a weekly call with our CPA firm']) expect(has('Office Manager', other), other).toBe('')
    expect(has('RN Recruiter', 'Hired 40 nurses in one year')).toBe('')
    expect(has('Registered Nurse', 'Cared for 6 patients a shift')).toBe('RN license')
    expect(has('Office Manager', 'Earned the PMP in 2021', 'Certified in ACLS and BLS')).toBe('ACLS, BLS and PMP')
  })

  it('works without a post, a company or a role', () => {
    const body = draftLetter(chef, { company: '', role: '', post: '' }, now)
    expect(body).toMatch(/the \[Role\] position at \[Company\]/)
    expect(body).toMatch(/- Cut food cost from 34% to 27%/)
    expect(body).not.toMatch(/You ask for/)
  })

  it('leaves gaps for results nobody wrote down, and is an outline for an empty resume', () => {
    const thin = draftLetter(resume([entry('Barista', 'Harbor Coffee', '2025 – Present')]), { company: 'The Alder Room', role: 'Server', post: '' }, now)
    expect(thin).toMatch(/I am a barista, now at Harbor Coffee\./)
    expect(letterGaps(thin)).toHaveLength(3)
    const job = { company: 'The Alder Room', role: 'Server', post: '' }
    expect(draftLetter(resume([]), job, now)).toBe(letterOutline(job))
  })

  it('says a job title in lower case inside a sentence, and leaves names alone', () => {
    const said = { 'Registered Nurse': 'registered nurse', 'Senior ICU Nurse': 'senior ICU nurse', 'Java Developer': 'Java developer', 'Spanish Teacher': 'Spanish teacher', 'VP of Sales': 'VP of sales', 'CASHIER': 'cashier', 'Co-Founder': 'co-founder', 'Head Start Teacher': 'Head Start teacher', 'iOS Engineer II': 'iOS engineer II', 'Uber Driver': 'Uber driver' }
    for (const [title, spoken] of Object.entries(said)) expect(spokenTitle(title), title).toBe(spoken)
  })

  it('has every sample write a letter without a slip', () => {
    for (const [id, data] of Object.entries(samples)) expect(draftLetter(data, { company: 'Harbor Table', role: 'Manager', post }, now), id).not.toMatch(/undefined|null|\.\.| ,|\*\*|I am an? an? /)
  })

  it('knows a from an', () => {
    for (const w of ['Executive', 'HR', 'iOS', 'Hourly', 'Underwriter', 'RN', 'Usher']) expect(takesAn(w), w).toBe(true)
    for (const w of ['UX', 'University', 'User', 'VP', 'European', 'Barista', 'Utility']) expect(takesAn(w), w).toBe(false)
  })

  it('knows which lines a post is after', () => {
    expect(shownBy('Required: Excel, scheduling', ['Built schedules in Excel', 'Kept Excel sheets', 'Cooked']).map((l) => !!l.worth)).toEqual([true, true, false])
    const [both, one] = shownBy('Required: Excel, scheduling', ['Built staff scheduling in Excel', 'Kept Excel sheets']).map((l) => l.worth)
    expect(both).toBeGreaterThan(one)
  })
})
