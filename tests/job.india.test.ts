import { describe, expect, it } from 'vitest'
import { applyAddress, askedSubject } from '../src/shared/resume/byMail'
import { extractKeywords, matchJob } from '../src/shared/resume/jd'
import { closingDay, isJobPost, justPost, readPost } from '../src/shared/resume/readPost'

/** Job posts the way Indian job sites, recruiters and chat groups write them. All of them are made up. */
const asked = (post: string): string[] => extractKeywords(post).map((k) => k.name)
const day = (post: string): string => closingDay(post, true, new Date(2026, 11, 28))

const naukri = `Skip to main content
Jobs
Companies
Services
Search jobs here
Accounts Executive
Suryodaya Infratech Private Limited
3.8
(142 Reviews)
2 - 5 years
3-4.5 Lacs P.A.
Pune
Send me jobs like this
Posted: 3 days ago
Openings: 2
Applicants: 100+
Save
Apply
Job match score
Early Applicant
Keyskills
Location
Work Experience
Job highlights
Commerce graduate with 2-5 years in accounts
Job description
Roles and Responsibilities
Maintain day to day accounts in Tally Prime.
Prepare GST returns and TDS returns.
Bank reconciliation and vendor payments.
Desired Candidate Profile
B.Com with 2 years of experience in accounts.
Good knowledge of MS Excel.
Perks and Benefits
Provident Fund, Gratuity, Mediclaim
Role: Accounts Executive / Operator
Industry Type: Real Estate
Department: Finance & Accounting
Employment Type: Full Time, Permanent
Role Category: Accounting & Taxation
Education
UG: B.Com in Any Specialization
Key Skills
Skills highlighted with '‘ are preferred keyskills
Tally ERP
GST
TDS
Bank Reconciliation
Report this job
About company
Suryodaya Infratech builds homes in Pune.
Similar jobs
Accounts Assistant
Nirmal Agro Foods`

describe('a page copied from an Indian job site', () => {
  it('is cut down to the post, with title, employer and the facts on top', () => {
    const post = justPost(naukri)
    expect(post.split('\n').slice(0, 5)).toEqual(['Accounts Executive', 'Suryodaya Infratech', '2 - 5 years · 3-4.5 Lacs P.A. · Pune', '', 'Roles and Responsibilities'])
    expect(post).toContain('Key Skills\nTally ERP\nGST')
    for (const not of ['Search jobs', 'Openings', 'highlighted', 'Report this job', 'Nirmal']) expect(post).not.toContain(not)
    for (const text of [naukri, post]) expect(readPost(text)).toEqual({ company: 'Suryodaya Infratech', role: 'Accounts Executive' })
    expect(justPost(post)).toBe(post)
  })
  it('asks for Tally, GST and TDS, and not for its own labels', () => {
    const names = asked(justPost(naukri))
    expect(names).toEqual(expect.arrayContaining(['Tally', 'GST', 'TDS', 'reconciliation', 'Excel']))
    expect(names).not.toContain('real estate')
    const { keywords } = matchJob(justPost(naukri), 'Accountant\nTally ERP 9, GST filing, MS Excel')
    expect(keywords.filter((k) => k.found).map((k) => k.name).sort()).toEqual(['Excel', 'GST', 'Tally'])
  })
  it('is read whatever stands between the title and the years', () => {
    const text = 'Handle walk-in customers.\nMaintain the daily register.'
    const cards: [card: string, company: string, role: string][] = [
      ['Business Development\nCopperleaf Foods\n4.1\n1.2K+ Reviews\n1 - 4 Yrs\nNot Disclosed\nJaipur', 'Copperleaf Foods', 'Business Development'],
      ['Quality Control Chemist\nLotus Chemicals Limited\nEarly Applicant\n3-5 Years\nINR 4 - 6 LPA\nVapi, Gujarat', 'Lotus Chemicals', 'Quality Control Chemist'],
      ['Rating Analyst\nbluepeak advisory services pvt ltd\n0 to 2 Yrs\nNoida, Greater Noida, Delhi / NCR', 'bluepeak advisory services', 'Rating Analyst'],
      ['Sales Officer\nOrbit Staffing (India) Pvt. Ltd. hiring for a leading FMCG client\n2 - 7 years\nBest in Industry\nKolkata', 'Orbit Staffing', 'Sales Officer'],
      ['Service Engineer\nOrbit Staffing hiring for Marigold Motors\n2 - 4 years\nNot Disclosed\nMumbai (All Areas)', 'Marigold Motors', 'Service Engineer']
    ]
    for (const [card, company, role] of cards) for (const more of [`\n${text}`, `\nPosted: Just now\nRegister to apply\nLogin to apply\nJob description\n${text}`]) expect(readPost(card + more), card).toEqual({ company, role })
  })
  it('knows the wage and the years are not the title', () => {
    expect(readPost('Warehouse Supervisor\nShree Balaji Logistics\nBhiwandi, Maharashtra\n₹20,000 - ₹28,000 a month - Full-time\nJob details\nFull job description\nWe need a supervisor for our godown.')).toEqual({ company: 'Shree Balaji Logistics', role: 'Warehouse Supervisor' })
    // Years further down belong to what is asked for.
    expect(readPost('Office Manager\nCedar Clinic\n\nYou will run the front desk.\nWork Experience\nOffice work\n2 - 5 years\nPune').company).toBe('Cedar Clinic')
  })
})

describe('a post from a recruiter, a chat or a notice', () => {
  it('from a recruiter names the client, the skills and where to write', () => {
    const mail = `Dear Candidate,

Greetings from TalentBridge Consultants!!

We have an urgent requirement for Java Developer with our client Kaveri Softech, Hyderabad.

Job Details:
Experience: 3 to 6 Years
Location: Hyderabad (Hybrid)
Notice Period: Immediate to 30 days
CTC: 8 - 14 LPA

Mandatory Skills: Core Java, Spring Boot, Microservices, SQL

If interested, please share your updated resume to priya.n@talentbridge.example along with the below details:
Total Experience:
Current CTC:`
    expect(readPost(mail)).toEqual({ company: 'Kaveri Softech', role: 'Java Developer' })
    // "Notice Period" is not the small print, so what comes after it still counts.
    expect(asked(mail)).toEqual(expect.arrayContaining(['Java', 'Spring', 'microservices', 'SQL']))
    expect([applyAddress(mail), isJobPost(mail)]).toEqual(['priya.n@talentbridge.example', true])
    expect(readPost(mail.replace(' with our client Kaveri Softech, Hyderabad', '')).company).toBe('TalentBridge Consultants')
  })
  it('from a chat, with stars around its bold words', () => {
    const chat = `*URGENT HIRING!!* 🚨

*Company:* Vardhman Healthcare Pvt. Ltd.
*Position:* Staff Nurse
*Location:* Lucknow, Uttar Pradesh
*Qualification:* GNM / B.Sc Nursing
*Experience:* 1-3 years
*Salary:* 18k - 25k per month

Freshers can also apply.
Interested candidates can share their CV at hr@vardhmanhealth.example or WhatsApp 98765 43210`
    expect(readPost(chat)).toEqual({ company: 'Vardhman Healthcare', role: 'Staff Nurse' })
    expect(asked(chat)).toEqual(expect.arrayContaining(['GNM', 'B.Sc Nursing']))
    expect(asked(chat)).not.toContain('recruiting')
    expect([applyAddress(chat), isJobPost(chat)]).toEqual(['hr@vardhmanhealth.example', true])
  })
  it('from somebody who shares it, with pictures and hash signs', () => {
    const shared = `🚀 We're #Hiring | Sales Executive 🚀

Tejas Motors is looking for a dynamic Sales Executive to join our growing team!

📍 Location: Nagpur
💼 Experience: 0-2 Years

What you'll do:
✅ Handle walk-in customers and test drives
✅ Maintain leads in CRM

📩 Send your CV to jobs@tejasmotors.example with the subject line "Sales Executive - Nagpur"

#Hiring #SalesJobs`
    expect(readPost(shared)).toEqual({ company: 'Tejas Motors', role: 'Sales Executive' })
    expect(asked(shared)).toEqual(['CRM'])
    expect([applyAddress(shared), askedSubject(shared)]).toEqual(['jobs@tejasmotors.example', 'Sales Executive - Nagpur'])
  })
  it('of a walk-in interview, a school and a bank', () => {
    expect(readPost('WALK-IN INTERVIEW\n\nOrchid Hospitality Pvt Ltd is hiring Front Office Executive for its hotel in Goa.\n\nDate: 5th January 2027\nVenue: Orchid Residency, MG Road, Panaji')).toEqual({ company: 'Orchid Hospitality', role: 'Front Office Executive' })
    const school = 'GREENFIELD PUBLIC SCHOOL, DEHRADUN\n(Affiliated to CBSE)\n\nREQUIRES\n\nPGT Physics\nQualification: M.Sc. Physics with B.Ed.\nExperience: Minimum 3 years in a CBSE school\n\nLast date to apply: 10.01.2027'
    expect(readPost(school)).toEqual({ company: 'GREENFIELD PUBLIC SCHOOL', role: 'PGT Physics' })
    expect([day(school), asked(school).includes('B.Ed')]).toEqual(['2027-01-10', true])
    const bank = 'Sahyadri Co-operative Bank Ltd., Satara\nRECRUITMENT NOTICE\n\nApplications are invited from eligible candidates for the post of Clerk.\n\nNo. of Posts: 25\nAge Limit: 21 to 30 years as on 01.12.2026\nWork: cash handling, account opening\n\nOpening date for online application: 26.12.2026\nClosing date for online application: 20.01.2027'
    expect(readPost(bank)).toEqual({ company: 'Sahyadri Co-operative Bank', role: 'Clerk' })
    expect([day(bank), isJobPost(bank)]).toEqual(['2027-01-20', true])
  })
  it('of an internship, with its last day', () => {
    const intern = "Digital Marketing Internship\nBluemint Media\nActively hiring\nWork from home\nSTART DATE\nImmediately\nDURATION\n3 Months\nSTIPEND\n₹ 8,000 - 12,000 /month\nAPPLY BY\n15 Jan' 27\nPosted 2 days ago\nAbout the internship\n1. Plan and post on Instagram\n2. Work on SEO of the website\nWho can apply\nOnly those candidates can apply who are available for 3 months"
    expect(readPost(intern)).toEqual({ company: 'Bluemint Media', role: 'Digital Marketing Internship' })
    expect([day(intern), isJobPost(intern)]).toEqual(['2027-01-15', true])
  })
})

describe('the last day to apply, said the Indian way', () => {
  it('is read, and other days are not', () => {
    for (const l of ['Last date: 10/01/2027', 'Last date of application is 10th January 2027', 'Last date for submission of application: 10-01-2027', 'Apply on or before 10 Jan 2027', 'Last Date to Register - 10 January 2027']) expect(day(`Clerk\nCedar Bank\n\n${l}`), l).toBe('2027-01-10')
    for (const l of ['Age as on 10.01.2027', 'The last day of employment is 10 January 2027']) expect(day(l), l).toBe('')
  })
})

describe('a title without what was put around it', () => {
  it('is the job, for letters and file names', () => {
    const titles: Record<string, string> = {
      'Urgent Requirement for Store Manager': 'Store Manager',
      'Hiring for Marketing Manager in Leading Hospital of India': 'Marketing Manager',
      'Immediate Openings for Java Developers with our client': 'Java Developers',
      'Walk-in interview for the post of Lab Technician': 'Lab Technician',
      'Wanted: Accountant': 'Accountant',
      'Sales Executive - Pune (3-5 yrs)': 'Sales Executive',
      'Accountant - Immediate Joiners': 'Accountant',
      'Front Desk Executive | 0-2 Years': 'Front Desk Executive',
      'HR Executive - call Meera 98765 43210': 'HR Executive',
      'Branch Operations Manager, Seabrook, NH': 'Branch Operations Manager',
      'Customer Support Executive @ Navi Mumbai': 'Customer Support Executive'
    }
    for (const [title, role] of Object.entries(titles)) expect(readPost(`${title}\nCopperleaf Foods\n\nYou will keep the books and meet clients.`), title).toEqual({ company: 'Copperleaf Foods', role })
  })
  it('stays whole where the words are its own', () => {
    for (const title of ['Applied Scientist', 'Utilization Review Nurse', 'Rating Analyst', 'Senior Copywriter', 'Head of Sales, India', 'Co-op Student Engineer']) expect(readPost(`${title}\nCopperleaf Foods\nAustin, TX\n\nYou will work with a small team.`).role, title).toBe(title.replace(', India', ''))
  })
  it('is no title where only skills are asked for', () => {
    expect(readPost('Required: Excel, scheduling').role).toBe('')
  })
})

describe('what Indian posts ask for by name', () => {
  it('counts the same thing said in two ways', () => {
    const met = (post: string, resume: string): boolean => matchJob(`Requirements:\n- ${post}`, resume).keywords.every((k) => k.found || !!k.coveredBy)
    for (const [post, resume] of [
      ['Working knowledge of Tally Prime for accounts', 'Kept accounts in Tally ERP 9'],
      ['Filing of GSTR and TDS returns', 'Filed GST returns and TDS on time'],
      ['Experience in direct taxation', 'Prepared income tax returns'],
      ['B.Pharma', 'B. Pharm, 2021'],
      ['Handling of PF and ESI', 'Looked after statutory compliances'],
      ['Telecalling experience', 'Tele caller for a loan company'],
      ['HTML5 and CSS3', 'HTML, CSS'],
      ['Experience with manual testing and automation testing', 'Software testing, test automation']
    ] as const) expect(met(post, resume), post).toBe(true)
  })
  it('does not take letters for more than they are', () => {
    expect(asked('Registered Nurse\nHarbor Clinic, Fresno, CA\n\nRequirements:\n- CA license\n- BLS')).not.toContain('chartered accountant')
    expect(asked('Bank Teller\nHarbor Bank\n\nYou will tally cash drawers at the end of the day.')).not.toContain('Tally')
    expect(asked('Requirements:\n- Knowledge of TDS and pH of drinking water')).not.toContain('TDS')
  })
})

describe('the last day of a walk-in', () => {
  it.each([
    ['Walk-in Date: 2 Jan 2027\nTime: 10 AM to 4 PM\nVenue: 12, Lake Road, Pune', '2027-01-02'],
    ['WALK IN 2nd Jan 2027 (10 A.M TO 1.00 P.M)', '2027-01-02'],
    ['Candidates can attend the walk in at our office. Date: 30.12.2026 to 5.1.2027 Time: 10am to 4pm', '2027-01-05'],
    ['Please come directly for the walk-in. Date: 30.12.2026 (Wednesday) and 02.01.2027 (Saturday), 10 am', '2027-01-02'],
    ['Walk-in interviews from 30th December to 2nd January', '2027-01-02'],
    ['Walkin 28th, 29th & 30th Dec 2026, 10 am onwards', '2026-12-30'],
    // A poster, as the Mac reads it: the little calendar became a number.
    [`WALK-IN DRIVE\nMeridian Precision Pvt. Ltd.\n${'CNC machining for the auto industry. '.repeat(7)}\nSalary: 18,000 - 26,000 per month\n17 Date: 11 Jan to 13 Jan 2027\nTime: 10 AM to 4 PM`, '2027-01-13'],
    // The last day to apply is said, so that is it.
    ['Last date to apply: 9 January 2027. Walk-in on 2 January 2027', '2027-01-09'],
    // With the month first, the last day has none of its own.
    ['Walk-in drive: Jan 4 to 8, 2027', '2027-01-08'],
    ['Walk-in interviews January 4 - 8', '2027-01-08'],
    ['Walk-in: January 4th, 5th and 6th, 2027, 10 am to 4 pm', '2027-01-06'],
    ['Walk-in interview January 4, 10 am to 2 pm', '2027-01-04'],
    ['Interested candidates may walk in directly to the below mentioned venue. Harbor Business Services Pvt. Ltd. 2nd Floor, Lake Road, Pune. Time- 10 am to 1pm Date- 2nd Jan 2027 and 5th Jan 2027', '2027-01-05'],
    // The day of the notice and the first day of the training aren't its days.
    ['WALK-IN-INTERVIEW\nNotice No. 14/2026 dated 28.12.2026\nEligible candidates may appear on 15.01.2027 at 10:30 AM', '2027-01-15'],
    ['Walk-in interview on 4 January, training starts 11 January', '2027-01-04']
  ])('%s', (post, last) => expect(day(post)).toBe(last))
  it.each([
    'Walk-in, Monday to Saturday between 10 am and 4 pm.',
    'Walk-in for the 2026 batch only, joining on 4 January 2027',
    'Clean the walk-in cooler every evening. New shifts from 4 January 2027',
    'You will look after booked clients and walk-ins. The position starts January 18, 2027.',
    'Serve members who walk in or drive up. Training class begins January 25, 2027.',
    'Fit kitchens and walk-in wardrobes across Yorkshire. Start on 11 January 2027.',
    'Long periods of walking and standing.\nPosted on 27/12/2026',
    `Shift Lead\n${'We sell tools. '.repeat(20)}\nDate: 4 January 2027`
  ])('none in: %s', (post) => expect(day(post)).toBe(''))
})
