import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { extractKeywords, matchJob, resumeText, texText } from '../src/shared/resume/jd'
import { samples } from '../src/shared/resume/samples'

const JD = `Senior Backend Engineer, Payments

About the role
You'll build the payments platform that moves billions of dollars. Our payments services run on Go and PostgreSQL.

Requirements:
- 5+ years building backend services in Go or Java
- Strong experience with PostgreSQL and Redis
- Experience with Kafka and event-driven microservices
- Familiar with Kubernetes (k8s), Docker and Terraform on AWS
- You write unit tests and care about observability
- Experience with payments, ledgers or reconciliation

Nice to have:
- gRPC and GraphQL
- Experience with Rust
- Background in fraud detection or risk models; risk models at scale
`

const doc = { format: 'resume-builder', version: 1, template: 'classic', font: null, data: samples.classic } as const

describe('job description matching', () => {
  it('finds skills, aliases and required vs nice-to-have', () => {
    const k = Object.fromEntries(extractKeywords(JD).map((x) => [x.name, x]))
    expect(k.Go.required).toBe(true)
    expect(k.Kubernetes.mentions).toBe(2)
    expect(k.PostgreSQL.required).toBe(true)
    expect(k.gRPC.required).toBe(false)
    expect(k.Rust.required).toBe(false)
    expect(k['event-driven']).toBeDefined()
    expect(k.payments).toBeDefined()
    expect(k['risk modeling']?.required).toBe(false)
    expect(k.R).toBeUndefined()
    expect(k.C).toBeUndefined()
  })

  it('does not match substrings or trip over C++/Node.js', () => {
    const names = extractKeywords('We use C++ and Node.js; going forward, Javascript and React Native.\nreact native again').map((k) => k.name)
    expect(names).toEqual(expect.arrayContaining(['C++', 'Node.js', 'JavaScript', 'React Native']))
    expect(names).not.toContain('Go')
    expect(names).not.toContain('React')
  })

  it('scores the resume and lists what is missing', () => {
    const m = matchJob(JD, resumeText(doc as never))
    const found = (n: string) => m.keywords.find((k) => k.name === n)?.found
    expect(found('Go')).toBe(true)
    expect(found('Kafka')).toBe(true)
    expect(found('Kubernetes')).toBe(true)
    expect(found('GraphQL')).toBe(false)
    expect(m.keywords.find((k) => k.name === 'Java')?.coveredBy).toBe('Go')
    expect(m.years).toContain('5+ years')
    expect(m.score).toBeGreaterThan(30)
    expect(m.score).toBeLessThan(100)
  })

  it('takes one skill for another only where the post offers a choice', () => {
    const covered = (post: string, resume: string): string[] => matchJob(post, resume).keywords.filter((k) => k.coveredBy).map((k) => k.name).sort()
    expect(covered('- Experience with AWS, Docker and CI/CD', 'AWS')).toEqual([])
    expect(covered('- Go or Java, Docker, and Kafka', 'Go')).toEqual(['Java'])
    expect(covered('- One of AWS, GCP, or Azure', 'GCP')).toEqual(['AWS', 'Azure'])
    expect(covered('- React/Vue and PostgreSQL', 'Vue')).toEqual(['React'])
    expect(covered('- Kubernetes and Terraform, on call one week or less', 'Terraform')).toEqual([])
  })

  it('reads text out of LaTeX source', () => {
    const t = texText('\\documentclass{article}\\usepackage{x}\\begin{document}\\textbf{Kafka} and \\href{https://x}{PostgreSQL} % Redis\n\\end{document}')
    expect(t).toContain('Kafka')
    expect(t).toContain('PostgreSQL')
    expect(t).not.toContain('Redis')
    expect(t).not.toContain('usepackage')
  })
})

describe('job post false positives', () => {
  it('ignores ordinary phrases that look like tech names, and the benefits section', () => {
    const jd = [
      'About the role',
      'Own our go-to-market analytics and report to the C-suite after our Series C raise.',
      'Based in Phoenix, AZ. Spring 2026 internship available. Excel in a fast-paced team.',
      'Requirements',
      '- 3+ years with React and TypeScript',
      '- R&D experience is welcome',
      'Benefits',
      '- Health insurance, dental and equity',
      '- Health insurance for dependants and equity refreshers'
    ].join('\n')
    const names = extractKeywords(jd).map((k) => k.name.toLowerCase())
    for (const bad of ['go', 'c', 'r', 'phoenix', 'spring', 'excel', 'health insurance', 'equity']) expect(names, bad).not.toContain(bad)
    expect(names).toEqual(expect.arrayContaining(['react', 'typescript']))
  })

  it('keeps licences and units from short non-tech postings, matched case-sensitively', () => {
    const jd = 'Requirements: NMC registration, ACLS, ICU experience. Remote in the US, EST hours. Send your CV ASAP.'
    const names = extractKeywords(jd).map((k) => k.name)
    expect(names).toEqual(expect.arrayContaining(['NMC registration', 'ACLS', 'ICU']))
    for (const bad of ['US', 'EST', 'CV', 'ASAP']) expect(names).not.toContain(bad)
    const m = matchJob('Must have QTS and SEND experience.', 'Please send me the timetable. QTS awarded 2016.')
    expect(m.keywords.find((k) => k.name === 'QTS')!.found).toBe(true)
    expect(m.keywords.find((k) => k.name === 'SEND')!.found).toBe(false)
  })
})

describe('job match leaves out noise', () => {
  const post = `Senior Backend Engineer - Payments
We are looking for a Senior Backend Engineer to join our Payments team.
Requirements:
- Strong experience with Go and Kafka
- Excellent communication skills
- Experience with PCI DSS compliance is a plus`
  const names = extractKeywords(post).map((k) => k.name.toLowerCase())

  it('drops seniority fragments of the job title', () => {
    expect(names.some((n) => /\bsenior\b/.test(n))).toBe(false)
  })

  it('keeps acronyms written together as one term', () => {
    expect(names).toContain('pci dss')
    expect(names).not.toContain('pci')
  })

  it('leaves out traits every post asks for', () => {
    expect(extractKeywords(post).find((k) => k.name === 'communication')).toBeUndefined()
  })

  it('counts a spelled-out credential as the acronym', () => {
    const r = matchJob('Requirements:\n- Current RN license; BSN required', 'Registered Nurse. Bachelor of Science in Nursing, 2013.')
    expect(r.keywords.map((k) => [k.name, k.found])).toEqual([['RN', true], ['BSN', true]])
  })

  it('drops the overlapping half of a three-word title', () => {
    const k = extractKeywords('Supply Chain Analyst\nJoin us as a Supply Chain Analyst.').map((x) => x.name.toLowerCase())
    expect(k).not.toContain('chain analyst')
  })

  it('finds a term in its singular or plural form', () => {
    const r = matchJob('Truck Driver\nYou keep the truck clean and look the truck over before each trip.', 'Drove trucks for six years.')
    expect(r.keywords.find((k) => k.name === 'truck')).toMatchObject({ kind: 'term', found: true })
  })
})

describe('a post pasted as one paragraph', () => {
  it('still tells required from nice to have', () => {
    const k = extractKeywords('Requirements: Go, Kafka and Terraform. Nice to have: Elixir.')
    const need = (n: string): boolean | undefined => k.find((x) => x.name === n)?.required
    expect([need('Go'), need('Kafka'), need('Terraform'), need('Elixir')]).toEqual([true, true, true, false])
  })
})

/** Invented posts, written the way job boards and company sites write them. */
describe('posts as people paste them', () => {
  const read = (name: string): { required: string[]; nice: string[] } => {
    const k = extractKeywords(readFileSync(join(__dirname, 'fixtures/posts', `${name}.txt`), 'utf8'))
    return { required: k.filter((x) => x.required).map((x) => x.name), nice: k.filter((x) => !x.required).map((x) => x.name) }
  }
  it('engineering, from a job board', () => {
    const { required, nice } = read('frontend')
    expect(required).toEqual(expect.arrayContaining(['React', 'TypeScript', 'Next.js', 'GraphQL', 'CI/CD', 'state management']))
    expect(nice.sort()).toEqual(['Node.js', 'Python', 'Storybook', 'back-end development', 'design systems'])
    // The company, contractions and what the office uses are not skills.
    expect([...required, ...nice].join(' ')).not.toMatch(/lumen|we're|ES6|Slack|Notion/i)
  })
  it('data, with labelled fields', () => {
    const { required, nice } = read('data')
    expect(required).toEqual(expect.arrayContaining(['SQL', 'Snowflake', 'A/B testing', 'Excel', 'dashboards']))
    expect(nice).toEqual(['dbt'])
    expect(required.join(' ')).not.toMatch(/harbor|\bIL\b|communication/i)
  })
  it('marketing, in paragraphs: a hint such as “ideally” covers only its own words', () => {
    const { required, nice } = read('marketing')
    expect(required).toEqual(expect.arrayContaining(['HubSpot', 'SEO', 'Google Ads', 'Google Analytics', 'copywriting', 'SQL']))
    expect(nice).toEqual(expect.arrayContaining(['Webflow', 'Salesforce', 'B2B']))
    expect(required.join(' ')).not.toMatch(/fernway/i)
  })
  it('reads a post that lost its line breaks', () => {
    const lines = [
      'Shift: Day',
      'Req #: 14260',
      'Why work here',
      'Paid vacation and holidays, health insurance and a 401(k) plan',
      'Opportunity for growth within the company',
      'What to expect',
      'Troubleshoot the packing lines and keep the logs',
      'Staff scheduling for the night shift',
      'What we ask for',
      'Forklift license and two years in a warehouse',
      'Comfortable with Microsoft Office tools and in Windows and Linux environments',
      'Knowledge of lean manufacturing is a plus',
      'You will report to the plant manager and work closely with the maintenance crew on the second floor'
    ]
    const names = (text: string): string[] => extractKeywords(`Line Lead\nHarbor Packing\n\n${text}`).filter((k) => k.kind !== 'term').map((k) => k.name).sort()
    const right = ['Linux', 'Microsoft Office', 'Windows', 'forklift', 'lean manufacturing', 'scheduling', 'troubleshooting', 'warehouse']
    expect(names(lines.join('\n'))).toEqual(expect.arrayContaining(right))
    expect(names(lines.join(' '))).toEqual(expect.arrayContaining(right))
    // What is only nice to have does not make the rest of the page so.
    const nice = extractKeywords(`Line Lead\nHarbor Packing\n\n${lines.join(' ')}`).filter((k) => !k.required).map((k) => k.name)
    expect(nice).toContain('lean manufacturing')
    expect(nice).not.toContain('troubleshooting')
  })
  it('reads bullets that went on in one line, and hyphens with a space', () => {
    const post = 'Sales Lead\n\n· Keeps the team on track to the plan and the numbers of the region up to date for everybody involved· Enters what customers say into Salesforce· Handles customer complaints with the cross- functional team· Runs the e- commerce site and its weekly campaigns'
    expect(extractKeywords(post).map((k) => k.name)).toEqual(expect.arrayContaining(['Salesforce', 'complaint handling', 'cross-functional', 'e-commerce']))
  })
  it('nursing: required and preferred on one line', () => {
    const { required, nice } = read('nurse')
    expect(required).toEqual(expect.arrayContaining(['RN', 'BLS', 'ACLS', 'triage', 'IV therapy', 'patient education']))
    expect(nice.sort()).toEqual(['BSN', 'PALS'])
    expect(required.join(' ')).not.toMatch(/brendan|hospital|\bII\b/i)
  })
  it('product', () => {
    const { required, nice } = read('pm')
    expect(required).toEqual(expect.arrayContaining(['roadmap', 'user research', 'OKRs', 'Jira', 'stakeholder management']))
    expect(nice.sort()).toEqual(['KYC', 'PSD2', 'fraud prevention', 'payments'])
  })
})

/** Ordinary jobs, with the benefits, salaries and legal lines such posts carry. */
describe('posts for every kind of job', () => {
  const posts: Record<string, { need: string[]; nice?: string[] }> = {
    'store-manager': { need: ['cash handling', 'scheduling', 'loss prevention', 'merchandising', 'payroll', 'point of sale'] },
    'med-surg-nurse': { need: ['telemetry', 'med-surg', 'Epic', 'RN', 'discharge planning', 'BLS', 'ACLS'], nice: ['CMSRN', 'PCCN'] },
    'maths-teacher': { need: ['GCSE', 'lesson planning', 'safeguarding', 'QTS', 'classroom management'] },
    'staff-accountant': { need: ['month-end close', 'reconciliation', 'accounts payable', 'GAAP', 'Excel', 'general ledger'] },
    'warehouse-lead': { need: ['forklift', 'cycle counts', 'OSHA', 'shipping and receiving', 'pallet jack'] },
    'marketing-coordinator': { need: ['social media', 'Mailchimp', 'WordPress', 'Canva', 'event planning'], nice: ['SEO', 'Google Ads'] },
    'customer-support': { need: ['customer service', 'Zendesk', 'troubleshooting', 'billing'] },
    'civil-engineer': { need: ['Civil 3D', 'drainage', 'stormwater', 'erosion control'] },
    'software-developer': { need: ['C#', '.NET', 'Angular', 'SQL Server', 'code review'] },
    'executive-assistant': { need: ['calendar management', 'travel arrangements', 'expense reports', 'confidentiality'] },
    'care-uk': { need: ['personal care'], nice: ['NVQ', 'dementia care'] },
    'data-entry': { need: ['data entry', 'typing', 'Excel', '10-key', 'HIPAA'] },
    designer: { need: ['packaging design', 'print production', 'Illustrator', 'InDesign'], nice: ['After Effects', 'photography'] },
    devops: { need: ['Terraform', 'AWS', 'Kubernetes', 'CI/CD', 'incident response'] },
    electrician: { need: ['blueprint reading', 'OSHA', 'NEC', "driver's license"] },
    hr: { need: ['ADP', 'payroll', 'recruiting', 'onboarding', 'FMLA'], nice: ['SHRM-CP', 'PHR'] },
    'pm-construction': { need: ['Procore', 'RFIs', 'submittals', 'change orders'], nice: ['LEED'] },
    sales: { need: ['Salesforce', 'prospecting', 'cold calling', 'forecasting'] },
    'admin-uk': { need: ['typing', 'answering phones', 'Microsoft Office'] },
    cook: { need: ['food safety', 'food preparation'] },
    driver: { need: ['CDL', 'clean driving record'], nice: ['hazmat endorsement'] },
    onepara: { need: ['Python', 'SQL', 'Airflow', 'dbt'], nice: ['Spark', 'AWS'] },
    social: { need: ['LCSW', 'case management', 'crisis intervention', 'treatment planning'], nice: ['Spanish'] }
  }
  for (const [name, want] of Object.entries(posts))
    it(name, () => {
      const k = extractKeywords(readFileSync(join(__dirname, 'fixtures/posts', `${name}.txt`), 'utf8'))
      const names = (required: boolean): string[] => k.filter((x) => x.required === required).map((x) => x.name)
      expect(names(true)).toEqual(expect.arrayContaining(want.need))
      expect(names(false)).toEqual(expect.arrayContaining(want.nice ?? []))
      // Perks, pay and what the law makes them say are not skills.
      expect(k.map((x) => x.name).join(' | ')).not.toMatch(/401|dental|insurance(?! verification)|vision|paid time off|PTO|equal opportunity|EEO|veteran|salary|full-time|benefits(?! admin)/i)
      expect(k.length).toBeLessThan(30)
    })
})

it('reads a post that uses words every object knows', () => {
  const post = 'Requirements: TypeScript, constructor injection, toString, valueOf, __proto__ and hasOwnProperty. constructor constructor CONSTRUCTOR toString'
  expect(() => matchJob(post, 'constructor TypeScript toString')).not.toThrow()
  expect(matchJob(post, 'TypeScript').keywords.find((k) => k.name === 'TypeScript')?.found).toBe(true)
})

describe('words that mean something else', () => {
  const names = (post: string): string[] => extractKeywords(post).map((k) => k.name)
  it('reads what a restaurant asks for', () => {
    const found = names('General Manager\nThe Copper Ladle\n\nWhat you do:\n- Own the P&L and keep labor cost under 30%\n- Hire, train and schedule a team of 40\n- Run nightly close in Toast and bookings in OpenTable\n\nRequirements:\n- ServSafe Manager certification\n- Conversational Spanish is a plus')
    expect(found).toEqual(expect.arrayContaining(['P&L management', 'labor cost', 'Toast POS', 'OpenTable', 'ServSafe', 'Spanish', 'scheduling', 'staff training']))
  })
  it('tells a word from a tool of that name', () => {
    expect(names('Security Officer\n\nRequirements:\n- Active TS/SCI clearance\n- Able to react quickly and go above and beyond')).not.toEqual(expect.arrayContaining(['TypeScript']))
    expect(names('Security Officer\n\nRequirements:\n- Able to react quickly to alarms')).not.toContain('React')
    expect(names('Extrusion Technician\n\nDuties:\n- Clean the blender between batches\n- Meet with our recruiter Ruby Holt')).not.toEqual(expect.arrayContaining(['Blender']))
    expect(names('Finance Rep\n\nWe are a full-stack technology services company.\nDuties:\n- Answer phones')).not.toContain('full-stack development')
    expect(names('Backend Developer\n\nRequirements:\n- Ruby\n- Rails and PostgreSQL')).toContain('Ruby')
    expect(names('Data Analyst\n\nRequirements:\n- SQL\nNice to have:\n- dbt')).toContain('dbt')
  })
  it('knows an abbreviation from a word with the same letters', () => {
    const says = (line: string): string[] => extractKeywords(`Assistant Manager\nHarbor House\n\nRequirements\n- ${line}\n- Scheduling`).map((k) => k.name)
    const pairs: [string, string, string][] = [
      ['B.Ed', 'Two years on a 32-bed step-down unit', 'BEd or D.El.Ed and a love of teaching'],
      ['front-end development', 'Run all Front End operations, from the registers to the service desk', 'Front-end work in React and CSS'],
      ['Agile', 'Stay agile and adapt in a fast-paced environment', 'Two years in agile development with sprints'],
      ['journal entries', 'Take gift cards, food stamps and WIC vouchers', 'Post vouchers and keep the ledger in order'],
      ['call center', 'Plan inbound and outbound shipments with carriers', 'Handle inbound and outbound calls all day'],
      ['MIS reporting', 'Degree in computer science, MIS or a related field', 'Prepare MIS and sales reports each week'],
      ['PLCs', 'Part of Fennimore plc, a company with offices in 12 countries', 'Repair of plc and electrical equipment'],
      ['SOAP', 'Write SOAP notes after each visit', 'Integrate REST and SOAP services'],
      ['iOS', 'Set up Cisco IOS and IOS-XE routers', 'Publish our iOS app'],
      ['job boards', 'With reference to your profile on job portals we have an opening', 'Post openings on job boards and call applicants'],
      ['relational databases', 'Keep the customer database clean', 'Good knowledge of RDBMS'],
      ['mobile development', 'Show guests online banking and mobile applications', 'Build mobile applications in Kotlin and Flutter'],
      ['Core Data', 'Keep core data of products up to date', 'Swift, UIKit and Core Data']
    ]
    for (const [name, no, yes] of pairs) {
      expect(says(no), no).not.toContain(name)
      expect(says(yes), yes).toContain(name)
    }
  })
  it('reads a word in its sentence', () => {
    const says = (line: string): string[] => extractKeywords(`Office Assistant\nHarbor House\n\nRequirements\n- ${line}\n- Typing`).map((k) => k.name)
    const pairs: [name: string, no: string[], yes: string[]][] = [
      [
        'team leadership',
        ['Work independently with minimal supervision', 'Works under the direct and indirect supervision of the pharmacist', 'Able to work with little or no supervision', 'This position has no supervisory responsibilities', 'Supervisory Responsibilities: None', 'Report changes to the supervising physician', '500 hours of supervised practice', 'Supervise children at play'],
        ['Provide clinical supervision to CNAs', 'Two years of supervisory experience', 'Carry out supervisory responsibilities in line with our policies', 'Supervises the day-to-day work of six technicians', 'Supervise student workers', 'Hired, trained and supervised 12 cashiers', 'Will lead the team on the night shift']
      ],
      ['confidentiality', ['The job may change at the company’s sole discretion', 'Good judgment and discretion', 'Apply now to have a confidential conversation!'], ['Handle sensitive information with discretion', 'Keep confidential records', 'Use discretion and confidentiality']],
      ['learning and development', ['Complete our paid training program', 'Graduate of a medical assistant training program', 'Attend all training programs', 'Take part in your own learning and development'], ['Design training programs for new staff', 'Conduct employee training programs', 'Three years in learning and development']],
      ['mentoring', ['Receive one-on-one mentorship', 'Mentorship opportunities with senior staff', 'Structured mentorship'], ['Provide mentorship to junior staff', 'Coaching and mentoring new nurses']],
      ['scheduling', ['Flexible scheduling', 'Flexible work schedules'], ['Scheduling appointments for four doctors', 'Prepare work schedules for the crew']],
      ['help desk', ['Sell tickets to the summer concerts', 'Pull orders by their pick tickets', 'Collect parking tickets'], ['Close support tickets within a day', 'Log every issue in our ticketing system']],
      ['loss prevention', ['Shrink-wrap pallets for loading'], ['Keep shrink under 1%']],
      ['quality improvement', ['Write performance improvement plans and warnings'], ['Lead performance improvement projects on the unit']],
      ['account management', ['Manage accounts payable and receivable'], ['Manage accounts in the Midwest']],
      ['CI/CD', ['Able to pass a CI polygraph', 'Take part in CI activities on the plant floor'], ['Build pipelines in GitLab CI and Python']],
      ['document management', ['Sit near the filing cabinets', 'Final filing date: May 2'], ['Copying, scanning and filing']],
      ['pharmacy', ['Explain prescription lenses to customers', 'Service adhesive dispensing equipment'], ['Fill prescriptions and call doctors about refills']],
      ['counseling', ['Eight free counseling sessions a year', 'Meet the financial counselor about your bill'], ['Family counseling after a loss']],
      ['procurement', ['Sourcing and screening candidates on job portals', 'Event sourcing and CQRS'], ['Sourcing raw materials from new vendors', 'Procurement of spare parts']],
      ['manufacturing', ['Keep Linux servers up in a production environment'], ['Two years in a fast-paced production environment', 'Knowledge of manufacturing']],
      ['landscaping', ['Suture removal, ear irrigation and dressing of wounds'], ['Repair irrigation lines and pumps']],
      ['order picking', ['Picking up parts from the supplier'], ['Picking and packing orders']],
      ['event planning', ['Tools for security information and event management (SIEM)'], ['Event management for up to 300 guests']],
      ['resource planning', ['Any enterprise resource planning system'], ['Resource planning for four crews']],
      ['Word', ['Email your resume in MS Word format'], ['Good with Excel and Word']],
      ['budgeting', ['Budget: 5-6 LPA'], ['Keep the event within budget']],
      ['recruiting', ['Hiring Java developers for our Pune office', 'Mode of hiring: permanent', 'Kaveri Recruitment Consultancy Pvt Ltd'], ['Hiring and training of new staff', 'Two years of bulk hiring and campus hiring']],
      ['social media', ['Follow us on Facebook and Instagram', 'Facebook | Twitter | LinkedIn'], ['Plan our Facebook and Instagram posts']],
      ['incident response', ['On-call every other weekend for the clinic'], ['On-call for our production systems on AWS and Kubernetes']],
      ['IV therapy', ['Electrical Engineer IV', 'Move up the career ladder II-IV', 'A level IV trauma center', 'Skilled in IV sedation'], ['Start IV lines', 'Medications given: oral, IV, IM', 'Pharmacy IV compounding']],
      ['Google Tag Manager', ['Own our GTM strategy with sales'], ['Set up tags in GTM and Google Analytics']],
      ['go-to-market', ['Set up tags in GTM and Google Analytics'], ['Own our GTM strategy with sales']],
      ['iOS', ['Routers running IOS, NX-OS and JunOS'], ['Build IOS apps in Swift']],
      ['ETL', ['Prepare expense reports for ELT members'], ['Build ELT jobs in Snowflake']],
      ['Java EE', ['Teach the JEE Main syllabus to grade 12'], ['Java and JEE']],
      ['AWS', ['Combo pipe welder, AWS certified'], ['AWS certified architect']],
      ['LLM', ['Juris Doctor or LLM in Tax'], ['Prompt an LLM to sort generative results']],
      ['SEM', ['Look at samples with SEM, TEM and XRD'], ['SEO and SEM campaigns']],
      ['fundraising', ['Care for living organ donors'], ['Write to donors twice a year']],
      ['pharmacy', ['Examine patients and writing prescriptions'], ['Fill prescriptions']],
      ['procurement', ['Help with staffing, sourcing, interviewing and training'], ['Sourcing of materials from two suppliers']],
      ['labor relations', ['Covered by a collective bargaining agreement'], ['Take part in collective bargaining with two unions']],
      ['HVAC', ['Prompt freezer and refrigeration storage of food'], ['HVAC and refrigeration repairs']],
      ['P&L management', ['Deliver outstanding guest service and financial profitability'], ['Answer for the profitability of the branch']],
      ['taxation', ['A state with no state income tax'], ['File income tax for small firms']],
      ['ISO 9001', ['We are an ISO 9001:2008 certified company'], ['Work within an ISO 9001 quality management system', 'Keep our ISO 9001 records']],
      ['negotiation', ['We negotiate the best pay for you'], ['Negotiate prices with suppliers']],
      ['budgeting', ['Work out power budgets of the board'], ['Prepare budgets for three branches']],
      ['construction', ['Portfolio construction and risk models'], ['Five years in construction']],
      ['React', ['Know why they react that way'], ['Build pages in React']],
      ['Git', ['Plan GIT tours and visas'], ['Good with Git']],
      ['Excel', ['A commitment to excel'], ['Reports in Excel']],
      ['UX', ['HP-UX and AIX servers'], ['UX and wireframes in Figma']],
      ['curriculum development', ['Send your curriculum vitae'], ['Write curriculum for grades 6 to 8']],
      ['social media', ['Follow Harbor Careers on these social media channels'], ['Run our social media channels']]
    ]
    for (const [name, no, yes] of pairs) {
      for (const l of no) expect(says(l), l).not.toContain(name)
      for (const l of yes) expect(says(l), l).toContain(name)
    }
  })
  it('believes a post that spells a short name out in other words', () => {
    const names = (...lines: string[]): string[] => extractKeywords(`Assistant\nHarbor House\n\nRequirements\n${lines.map((l) => `- ${l}`).join('\n')}\n- Typing`).map((k) => k.name)
    expect(names('Complete the Computer Based Training (CBT) for therapists', 'Finish each CBT in time')).not.toContain('psychotherapy')
    expect(names('Trauma therapy', 'Cognitive Behavioral Therapy (CBT)')).toContain('psychotherapy')
    expect(names('Agile team, scrum ceremonies', 'Meet the Customer Success Manager (CSM) weekly')).not.toContain('CSM')
    expect(names('Certified Scrum Master (CSM)')).toContain('CSM')
    expect(names('Python scripts for payroll', 'Certified Payroll Professional (CPP)')).not.toContain('C++')
    expect(names('SAP (Special Access Programs) eligible', 'Report to the SAP office')).not.toContain('SAP')
    // Another word for the right thing is still the right thing.
    expect(names('Advanced Care Life Support (ACLS)', 'National Mortgage Licensing Service (NMLS)', 'Computer Aided Drafting (CADD)')).toEqual(expect.arrayContaining(['ACLS', 'NMLS', 'CAD']))
    expect(names('Good Clinical Practice (GCP)', 'Work on clinical trials')).not.toContain('GCP')
    expect(names('AWS or GCP (Google Cloud Platform)')).toContain('GCP')
  })
  it('names what the post names, and lets its neighbour show it', () => {
    const post = (l: string): string => `Assistant\nHarbor House\n\nRequirements\n- ${l}\n- Typing`
    for (const [line, name, not, held] of [
      ['Six Sigma projects', 'Six Sigma', 'lean manufacturing', ''],
      ['Knowledge of ISO 9001', 'ISO 9001', 'quality management systems', ''],
      ['CCNP required', 'CCNP', 'CCNA', 'CCIE'],
      ['Purchasing of kitchen goods', 'purchasing', 'procurement', 'Procurement'],
      ['Cross-selling to members', 'cross-selling', 'upselling', 'Upselling'],
      ['Answer customer complaints', 'complaint handling', 'conflict resolution', 'Conflict resolution'],
      ['Knowledge of TCP/IP', 'TCP/IP', 'network administration', 'CCNA'],
      ['Direct and indirect tax', 'taxation', 'tax preparation', 'Tax preparation']
    ] as const) {
      const names = extractKeywords(post(line)).map((k) => k.name)
      expect(names, line).toContain(name)
      expect(names, line).not.toContain(not)
      if (held) expect(matchJob(post(line), `Assistant\nSkills\n${held}`).keywords.find((k) => k.name === name)?.coveredBy, line).toBeTruthy()
    }
    // Knowing the lower certificate is not holding the higher one.
    expect(matchJob(post('CCNP required'), 'Engineer\nCCNA').keywords.find((k) => k.name === 'CCNP')).toMatchObject({ found: false, coveredBy: undefined })
  })
  it('keeps the post’s own word where the name of the skill is another', () => {
    const as = (l: string): Record<string, unknown> => Object.fromEntries(extractKeywords(`Assistant\nHarbor House\n\nRequirements\n- ${l}`).map((k) => [k.name, k.as]))
    expect(as('Cashier work and physical inventory, cashier in a busy store')).toMatchObject({ 'point of sale': 'Cashier', 'cycle counts': 'physical inventory' })
    expect(as('Budgets, registered nurse, standard operating procedures and scheduling of staff')).toEqual(expect.objectContaining({ budgeting: undefined, RN: undefined, SOPs: undefined, scheduling: undefined }))
  })
  it('takes a word that stands alone in a list on a resume at its word', () => {
    for (const [asked, name] of [['Fabrication of metal parts', 'fabrication'], ['Translation of documents', 'translation'], ['Gather and document business requirements', 'business requirements']] as const) {
      const jd = `Coordinator\nHarbor House\n\nRequirements\n- ${asked}`
      const asks = extractKeywords(jd).filter((k) => k.kind !== 'term').map((k) => k.name)
      expect(asks.length, name).toBeGreaterThan(0)
      expect(matchJob(jd, `Skills: Cooking, ${asked.includes('business') ? 'Business Requirements' : name}, Reading`).keywords.filter((k) => k.found).map((k) => k.name), name).toEqual(expect.arrayContaining([asks[0]]))
    }
  })
  it('asks a recruiter for no programming, and a firm for nothing its name says', () => {
    const recruiter = names('IT Recruiter\nHarbor Staffing\n\nRequirements:\n- Find Java and .NET people\n- Reports in Excel')
    expect(recruiter).toContain('Excel')
    expect(recruiter).not.toContain('Java')
    expect(names('Java Developer Recruitment Drive\nHarbor House\n\nRequirements:\n- Java and Spring')).toContain('Java')
  })
  describe('a name that needs its capitals', () => {
    const post = 'Office Manager\nHarbor House\n\nRequirements:\n- Advanced Excel, Word and Outlook\n- Tally, GST and TDS\n- Epic\n- Oracle\n- Java, Spring and Swagger'
    const found = (resume: string): string[] => matchJob(post, resume).keywords.filter((k) => k.found).map((k) => k.name).sort()
    it.each([
      ['EXCEL', ['Excel']],
      ['MS EXCEL', ['Excel']],
      ['ms-excel', ['Excel']],
      ['Tools: word, excel, outlook', ['Excel', 'Outlook', 'Word']],
      ['MS OFFICE (WORD, EXCEL)', ['Excel', 'Word']],
      ['TALLY', ['Tally']],
      ['tally, gst, tds', ['GST', 'TDS', 'Tally']],
      ['ORACLE 12c', ['Oracle']],
      ['Java, spring, swagger', ['Java', 'Spring', 'Swagger']]
    ])('is one in a list on a resume however it is typed: %s', (row, names) => expect(found(row)).toEqual(names))
    it('is one in a list where the post has it in small letters', () => {
      const dev = 'Backend Developer\nHarbor House\n\nRequirements:\n- Python, SQL, Docker and AWS\n- Security, monitoring, documentation and caching'
      expect(matchJob(dev, 'Skills: Monitoring, Documentation, Caching').keywords.filter((k) => k.found).map((k) => k.name).sort()).toEqual(['caching', 'documentation', 'monitoring'])
    })
    it.each([
      ['Proficient in MS EXCEL and TALLY.', ['Excel', 'Tally']],
      ['Good knowledge of ms excel for reports.', ['Excel']],
      ['Charted in EPIC for 6 patients a shift.', ['Epic']]
    ])('is one in a sentence where it can’t be a word: %s', (line, names) => expect(found(line)).toEqual(names))
    it('is still a word in any other sentence', () => {
      for (const line of ['We excel at service and spread the word about it.', 'Kept a tally of 40 sales, an epic outlook.', 'TRAINED STAFF TO EXCEL AND TO KEEP THEIR WORD', 'Opened the pool every spring.']) expect(found(line), line).toEqual([])
    })
  })
  it('gives a resume its due for the same words', () => {
    const shows = (line: string, name: string): boolean => matchJob(`Manager\nHarbor House\n\nRequirements\n- ${{ 'learning and development': 'Learning and development', mentoring: 'Mentoring', recruiting: 'Recruiting', 'team leadership': 'Team management', confidentiality: 'Confidentiality', scheduling: 'Scheduling' }[name]}`, `Harbor House\n${line}`).keywords.some((k) => k.name === name && k.found)
    for (const [line, name] of [
      ['Designed our training program for 40 new hires', 'learning and development'],
      ['Built and ran the mentorship program for new nurses', 'mentoring'],
      ['Led hiring for three stores', 'recruiting'],
      ['Hired, trained and supervised 12 cashiers', 'team leadership'],
      ['Handled payroll with discretion', 'confidentiality'],
      ['Wrote weekly work schedules for 30 staff', 'scheduling']
    ] as const)
      expect(shows(line, name), line).toBe(true)
    expect(shows('Completed a training program in food safety', 'learning and development')).toBe(false)
    expect(shows('Worked under the supervision of the head chef', 'team leadership')).toBe(false)
  })
  it('leaves a license to whoever holds it', () => {
    const asks = (line: string): string[] => extractKeywords(`Nursing Assistant\nHarbor House\n\nWhat you will do\n- ${line}\n- Bathing and feeding residents`).map((k) => k.name)
    for (const l of ['Care for residents under the direction and supervision of a registered nurse or a licensed practical nurse', 'Record weights as delegated by the RN', 'Report any change to the nurse on duty or to the RN', 'Assist the registered nurse during dressing changes', 'Work alongside registered nurses and doctors']) {
      expect(asks(l), l).not.toContain('RN')
      expect(asks(l), l).not.toContain('LPN')
    }
    for (const l of ['Active RN license', 'Registered Nurse (RN) in good standing', 'Under the direction of the manager, the registered nurse plans the care', 'Work under the supervision of a doctor, RN license required']) expect(asks(l), l).toContain('RN')
  })
  it('knows the company’s story from what it wants', () => {
    const asks = (line: string): string[] => names(`Payroll Clerk\nHarbor House\n\n${line}\n\nRequirements\n- Typing`)
    for (const l of [
      'Lakeside Medical Center is a 443-bed, full-service, acute care hospital that serves four towns.',
      'Harlan Search is a leading executive search firm, specializing in recruitment for the oncology sector.',
      'Their mission is to deliver first-rate roofing projects and customer service to every town.',
      'For over 75 years, the group has been a name in hospitality.',
      'Eastgate is a 501(c)(3) nonprofit organization.',
      'Its clients come from banking, insurance, retail, healthcare and logistics.',
      'Customer experience is at the heart of all we do.'
    ])
      expect(asks(l), l).toEqual(asks('Hello.'))
    // The same sentence may turn to the person.
    expect(asks('Harlan Foods, a leading food service distributor, is looking for somebody to run payroll and onboarding.')).toEqual(expect.arrayContaining(['payroll', 'onboarding']))
    expect(asks('Harlan Foods, a leading food service distributor, is looking for somebody to run payroll and onboarding.')).not.toContain('food service')
    expect(asks('We are seeking someone with a hand for upholstery and carpentry.')).toContain('carpentry')
  })
  it('stops reading where the recruiter signs', () => {
    const found = names('Java Developer\nHarbor Labs\n\nRequirements\n- Java and Spring Boot\n- SQL\n\nThanks & Regards,\nMeera Pillai\nTalent Acquisition Executive\nLogistics and Payroll Division')
    expect(found).toEqual(expect.arrayContaining(['Java', 'Spring', 'SQL']))
    for (const n of ['recruiting', 'logistics', 'payroll']) expect(found).not.toContain(n)
    // Said in passing, it ends nothing.
    expect(names('Clerk\nHarbor Labs\n\nWith regard to skills we ask for:\n- Payroll\n- Typing')).toContain('payroll')
  })
  it('counts network and security work as technical', () => {
    expect(names('Network Engineer\nHarbor House\n\nRequirements\n- Firewalls, VPN and DNS\n- Network monitoring and security')).toEqual(expect.arrayContaining(['monitoring', 'security']))
    expect(names('Night Guard\nHarbor House\n\nRequirements\n- Calm in every season\n- Interest in national security')).not.toContain('security')
  })
  it('knows a name that is written with a space more or less', () => {
    const it = (line: string): string[] => extractKeywords(`Web Developer\nHarbor House\n\nRequirements\n- ${line}\n- Git and Docker`).map((k) => k.name)
    expect(it('Java Script, Type Script, My SQL, Mongo DB and J Query')).toEqual(expect.arrayContaining(['JavaScript', 'TypeScript', 'MySQL', 'MongoDB', 'jQuery']))
    expect(it('Java Script and My SQL')).not.toEqual(expect.arrayContaining(['Java']))
    expect(it('Knowledge of PL / SQL and TCP / IP')).toEqual(expect.arrayContaining(['PL/SQL', 'TCP/IP']))
    expect(it('Proficient in ASP. NET and VB script')).toEqual(expect.arrayContaining(['.NET', 'VBScript']))
    expect(it('Three years as a Dot Net developer')).toContain('.NET')
    expect(it('Strong OO design skills')).toContain('object-oriented programming')
    expect(it('SQLServer, Springboot, PowerApps and Civil3D')).toEqual(expect.arrayContaining(['SQL Server', 'Spring', 'Power Apps', 'Civil 3D']))
    expect(it('Trouble shooting, on-boarding, up-selling and book keeping')).toEqual(expect.arrayContaining(['troubleshooting', 'onboarding', 'upselling', 'bookkeeping']))
    expect(it("Valid drivers' license")).toContain("driver's license")
    expect(it('Knowledge of HIPPA rules')).toContain('HIPAA')
    // Two everyday words are not one name.
    expect(it('Assist in design changes, pick up open shifts, share success factors')).toEqual(expect.not.arrayContaining(['InDesign', 'OpenShift', 'SAP SuccessFactors']))
  })

  it('takes from a post only words that ask for something', () => {
    const terms = (post: string): string[] => extractKeywords(post).filter((k) => k.kind === 'term').map((k) => k.name)
    const post = (title: string, ...lines: string[]): string => `${title}\nHarbor House\n\nRequirements\n${lines.map((l) => `- ${l}`).join('\n')}`
    expect(terms(post('Maintenance Technician', 'Streamline operations', 'Stellar writing', 'Minor repairs', 'Failure analysis'))).toEqual(['minor repairs', 'failure analysis'])
    expect(terms(post('Overnight Hotel Associate, Pune', 'Work overnight in Pune', 'An overnight hotel in Pune', 'Two years in a hotel'))).toEqual(['hotel'])
    // Letters of a form, a degree nobody can add, and a condition of the job.
    expect(terms(post('Java Developer', 'Education: BE/BTECH/MCA from IIT or NIT', 'Current CTC, expected CTC, DOB', 'F2F interview required', 'Experience with JMS'))).toEqual(['JMS'])
    expect(terms(post('Store Associate', 'FLSA status: Exempt', 'A TB test is required', 'Service is in our DNA', 'MVP savings card', 'Knowledge of WIC'))).toEqual(['WIC'])
    expect(terms(post('Nurse', 'BLS (AHA) required', 'FLOAT POOL OR ICU', 'Openings in TX FL NY'))).toEqual(['ICU'])
    expect(terms(post('HIM Coder', 'Knowledge of AHA Coding Clinic guidelines'))).toEqual(['AHA'])
  })

  it('takes people at work for no skill', () => {
    const asks = (title: string, ...lines: string[]): string[] => extractKeywords(`${title}\nHarbor House\n\nRequirements\n${lines.map((l) => `- ${l}`).join('\n')}`).map((k) => k.name)
    expect(asks('Frontend Developer', 'Collaborate with back-end developers and the UX team', 'React and CSS')).toEqual(expect.not.arrayContaining(['back-end development', 'UX']))
    expect(asks('Data Analyst', 'Work closely with FP&A and marketing teams', 'SQL')).not.toContain('financial planning')
    expect(asks('Shift Lead', 'Assist the Store Manager with deliveries', 'Tasks as delegated by the Store Manager')).not.toContain('store management')
    // What one has been, what the job is, and a license.
    expect(asks('Shift Lead', 'Two years of experience as a store manager')).toContain('store management')
    expect(asks('Senior Platform Engineer', 'As a backend engineer on our team, you will write Go and Python')).toContain('back-end development')
    expect(asks('Highway Engineer', 'Registered Professional Engineer')).toContain('PE license')
    expect(asks('Project Manager', 'Work with cross-functional teams')).toContain('cross-functional')
    expect(asks('Shift Lead', 'Work with the manager to train new team members')).toContain('staff training')
  })

  it('leaves pitches and descriptions of the place alone', () => {
    const asks = (line: string, title = 'Team Member'): string[] => extractKeywords(`${title}\nHarbor House\n\n${line}\n\nRequirements\n- Typing`).map((k) => k.name)
    expect(asks('Whether you have worked as a cashier, a cook or in retail, we would like to meet you.')).toEqual(['typing'])
    expect(asks('Whether you’re at the counter or on the phone, you’ll deliver great customer service.')).toContain('customer service')
    expect(asks('Key services include cardiology, critical care and orthopedics.', 'Practice Nurse')).toEqual(['typing'])
    expect(asks('Join us at Oak Forest Health & Rehab Center.')).toEqual(['typing'])
    expect(asks('A growing wealth management firm with offices in five towns.')).toEqual(['typing'])
    expect(asks('We get people ready for the Workday.')).toEqual(['typing'])
    expect(asks('Experience with the Workday HCM system')).toContain('Workday')
    expect(asks('What is the makeup of the team? Currently four people.')).toEqual(['typing'])
    expect(asks('The recruiting website may ask for this during any phase of the application or hiring process.')).toEqual(['typing'])
    expect(asks('Databases: Sybase ASE and MySQL', 'Database Administrator')).toEqual(expect.not.arrayContaining(['ASE certification']))
    // A web developer’s post is technical, however few tools it names.
    expect(asks('Write clean, scalable code and good documentation.', 'Web Developer')).toEqual(expect.arrayContaining(['scalability', 'documentation']))
  })

  it('knows who pays a contractor from payroll work', () => {
    const asks = (line: string): string[] => extractKeywords(`HR Executive\nHarbor House\n\nRequirements\n- ${line}\n- Typing`).map((k) => k.name)
    for (const line of ['You will be on the payroll of Acme Services', 'Work on our payroll at the client site', 'Name of the payroll company']) expect(asks(line), line).not.toContain('payroll')
    for (const line of ['Prepare monthly payroll', 'Work on payroll processing', 'Payroll and TDS']) expect(asks(line), line).toContain('payroll')
  })

  it('asks for nothing the post does without', () => {
    const asks = (line: string): string[] => extractKeywords(`Delivery Driver\nHarbor House\n\nRequirements\n- ${line}\n- Clean driving record`).filter((k) => k.name !== 'clean driving record').map((k) => k.name)
    for (const no of ['No CDL required', 'CDL not required', 'A CDL is not needed', 'You can work part time and no Commercial Drivers License is required', 'Non-CDL route', 'No cold calling!', 'No hazmat or CDL needed', 'We do not require a security clearance', 'No prior experience with Excel needed', 'Commercial driver’s license required? No'])
      expect(asks(no), no).toEqual([])
    for (const yes of ['CDL required', 'No nights, no weekends, CDL required', 'No experience necessary. CDL required', 'You will not only hold a CDL but keep it']) expect(asks(yes), yes).toEqual(['CDL'])
    expect(extractKeywords('Accountant\nHarbor House\n\nRequirements\n- Excel\n- CPA not required but a plus').find((k) => k.name === 'CPA')?.required).toBe(false)
  })
  it('knows what is only welcome from what is required', () => {
    const asks = (line: string): string => {
      const k = extractKeywords(`Warehouse Associate\nCascade Freight\n\nRequirements\n- ${line}\n- Able to lift 50 lbs`).find((x) => x.name === 'forklift')
      return !k ? 'no' : k.required ? 'required' : 'nice'
    }
    for (const nice of [
      'Forklift experience is welcome but not essential as full training is given',
      'Forklift experience helpful but not required',
      'A forklift licence is not essential but would be useful',
      'Forklift experience would be beneficial',
      'Knowledge of forklift operation is helpful',
      'Experience with a forklift is optional'
    ])
      expect(asks(nice), nice).toBe('nice')
    for (const no of ['You don’t need forklift experience', 'Forklift licence not essential', 'Forklift licence (not required)', 'Forklift licence: not required', 'Forklift experience isn’t required', 'Forklift experience is not a requirement']) expect(asks(no), no).toBe('no')
    for (const yes of ['Forklift licence (essential)', 'Forklift licence', 'You are helpful and hold a forklift licence', 'Good with a forklift, and be helpful to drivers']) expect(asks(yes), yes).toBe('required')
  })
  it('takes the law that health posts have to name for no skill', () => {
    const post = 'Staff Nurse\nCalder Vale NHS Trust\n\nYou will care for patients on a busy ward.\n\nThis post is exempt from the Rehabilitation of Offenders Act 1974, so a criminal record check is needed.'
    expect(extractKeywords(post).map((k) => k.name)).not.toContain('rehabilitation')
    expect(extractKeywords(`${post}\n- Experience in rehabilitation`).map((k) => k.name)).toContain('rehabilitation')
  })
  it('says one way how many years they want, and never takes an age for them', () => {
    const years = (...lines: string[]): string[] => matchJob(`Store Manager\nHarbor House\n\nRequirements\n${lines.map((l) => `- ${l}`).join('\n')}`, '').years
    expect(years('Three (3) to five (5) years of retail experience', '1 yr experience with Excel')).toEqual(['3–5 years', '1 year'])
    expect(years('At least two years in retail', '2 years of experience with a register')).toEqual(['2 years'])
    expect(years('5+ years experience', '3-5 years experience preferred')).toEqual(['5+ years'])
    expect(years('Must be at least 18 years or older', 'Minimum age 21 years', '18+ years-old with a license', '16 years of age', 'At least 21 years’ old', 'Must be at least 21 years old')).toEqual([])
    expect(years('At least 18 years of experience in construction')).toEqual(['18 years'])
    expect(years('Zero (0) to two (2) years of experience', 'A degree and zero years of experience')).toEqual(['0–2 years'])
  })
  it('knows who nurses and therapists are registered with, in a long line too', () => {
    const asked = (l: string): string[] => names(`Registered Nurse\nHarbor Hospital\n\nRequirements:\n- ${l}`)
    expect(asked('Current AHPRA registration as a Registered Nurse with no restrictions on practice')).toContain('AHPRA registration')
    expect(asked('You must be a registered nurse with a valid NMC PIN and experience in acute care')).toContain('NMC registration')
    expect(asked('Registration with the HCPC as a physiotherapist is essential for this role')).toContain('HCPC registration')
  })
  it('knows a language from a dish', () => {
    const line = (l: string): string[] => names(`Line Cook\n\nRequirements:\n- ServSafe\n- ${l}`)
    for (const l of ['Spanish', 'Spanish is a plus', 'Spanish/English', 'Spanish preferred', 'Fluent Spanish', 'Bilingual (Spanish)', 'Speaks Spanish']) expect(line(l), l).toContain('Spanish')
    expect(line('Prepare French fries and salads')).not.toContain('French')
    expect(line('French fries, burgers')).not.toContain('French')
    expect(line('Polish silver and glasses')).not.toContain('Polish')
    expect(line('Polish glasses')).not.toContain('Polish')
  })
  it('tells a team from what it does', () => {
    const asked = (l: string): string[] => names(`Unit Lead\n\nWhat you will do\n- ${l}\n- Epic`)
    expect(asked('Work with physicians, pharmacy and case management on safe discharges')).toEqual(['Epic', ...asked('Work with physicians on safe discharges').filter((n) => n !== 'Epic')])
    for (const l of ['Collaborate cross-functionally with logistics, procurement and sales', 'Partners closely with product management', 'Working in partnership with quality assurance']) for (const n of ['pharmacy', 'logistics', 'procurement', 'product management', 'quality assurance']) expect(asked(l), l).not.toContain(n)
    // What is done there, or with others.
    for (const [l, n] of [['3 years of experience in case management', 'case management'], ['Work with vendors to negotiate contracts', 'contract negotiation'], ['Experience working with logistics', 'logistics'], ['Work with our quality control software', 'quality control'], ['Partner with recruiting on procurement', 'procurement']]) expect(asked(l), l).toContain(n)
  })
  it("leaves out an employer's own letters", () => {
    expect(names('Customer Service Technician\nD.R. Holbrook\n\nRequirements:\n- Knowledge of DRH standards required\n- Drywall repair')).not.toContain('DRH')
  })
  it('knows the employer from a tool of the same name', () => {
    const post = (company: string, line: string): string[] => names(`Backend Engineer\n${company}\n\n${company} builds software that teams love. ${company} is growing.\n\nRequirements:\n- PostgreSQL\n- ${line}`)
    expect(post('GitLab', 'Reviews code on GitLab every day')).not.toContain('GitLab')
    expect(post('GitLab', 'Experience with GitLab')).toContain('GitLab')
    expect(post('Procore Technologies', 'Loves what Procore stands for')).not.toContain('Procore')
    expect(post('Acme', 'GitLab')).toContain('GitLab')
    // Only a part of its name: the skill is still a skill.
    expect(post('Agile Resources', 'Agile methods')).toContain('Agile')
  })
  it('takes how people are hired for no skill, in jobs that aren’t about it', () => {
    const asked = (l: string): string[] => names(`Line Cook\n\nRequirements:\n- ServSafe\n- ${l}`)
    for (const l of ['Please let us know during the recruiting process', 'Our Talent Acquisition team can help', 'We are currently recruiting for this role', 'A phone call with the recruiting team', 'Sign-on and recruitment incentive', 'Hiring range: $20 to $24', 'Must pass a background investigation', 'This policy applies to all terms and conditions of employment, including recruiting, hiring, placement and promotion'])
      expect(asked(l), l).toEqual(['ServSafe'])
    expect(names('Store Manager\n\nWhat you will do\n- Hiring, training and scheduling a team of 12')).toContain('recruiting')
    expect(names('Recruiter\n\nRequirements:\n- 3 years of full-cycle recruiting')).toContain('recruiting')
    expect(names('Developer\n\nWhat you will do\n- Investigate bugs in TypeScript')).not.toContain('investigations')
    expect(names('HR Partner\n\nWhat you will do\n- Investigate employee complaints')).toContain('investigations')
  })
  it('goes on reading after the perks', () => {
    const found = names('Billing Clerk\n\nWhat we offer\n- Dental and vision\n- 401k\n\nWhat Is Required (Qualifications)\n- Medical billing with ICD-10 and CPT codes\n- QuickBooks')
    expect(found).toEqual(expect.arrayContaining(['medical billing', 'QuickBooks']))
  })

  it('knows a certificate by what is said about it, whatever its letters are', () => {
    const kind = (post: string, name: string): string | undefined => extractKeywords(post).find((k) => k.name === name)?.kind
    expect(kind('Clinical Nurse Leader\nNice to have\n- CNL certification', 'CNL')).toBe('credential')
    expect(kind('Installer\nRequirements\n- Must be certified in AMPP', 'AMPP')).toBe('credential')
    expect(kind('Administrator\nRequirements\n- Experience with SSL certificates', 'SSL')).not.toBe('credential')
  })
})
