import type { Basics, Column, Entry, ResumeData, Section } from './types'

let n = 0
const id = (): string => `s${++n}`

const e = (
  title: string,
  subtitle: string,
  date: string,
  location: string,
  bullets: string[],
  url = '',
  urlLabel = ''
): Entry => ({ id: id(), title, subtitle, date, location, url, urlLabel, bullets })

const entries = (title: string, items: Entry[], column?: Column): Section => ({ id: id(), kind: 'entries', title, items, column })
const text = (title: string, body: string, column?: Column): Section => ({ id: id(), kind: 'text', title, body, column })
const skills = (title: string, rows: [string, string][], column?: Column): Section => ({
  id: id(),
  kind: 'skills',
  title,
  column,
  items: rows.map(([label, value]) => ({ id: id(), label, value }))
})
const list = (title: string, items: string[], column?: Column): Section => ({
  id: id(),
  kind: 'list',
  title,
  column,
  items: items.map((t) => ({ id: id(), text: t }))
})
const basics = (b: Omit<Basics, 'links'> & { links: [string, string][] }): Basics => ({
  ...b,
  links: b.links.map(([label, url]) => ({ id: id(), label, url }))
})

const classic: ResumeData = {
  basics: basics({
    name: 'Jane Doe',
    headline: 'Backend Engineer',
    email: 'jane@example.com',
    phone: '+1 555 0100',
    location: 'Seattle, WA',
    links: [['GitHub', 'https://github.com/jane']]
  }),
  sections: [
    text('Summary', 'Backend engineer with 6 years of experience building payment and data systems at scale. Comfortable owning services end to end, from design reviews to on-call, and mentoring engineers new to distributed systems.'),
    entries('Experience', [
      e('Senior Software Engineer', 'Acme Corp', '2022 – Present', 'Remote', [
        'Cut API latency 40% by redesigning the caching layer for the orders service (12k requests/s).',
        'Led a team of 4 shipping the billing platform rewrite, migrating 2M accounts with zero downtime.',
        'Introduced service-level objectives and alerting that reduced paging incidents by half.',
        'Mentored 3 engineers through their first on-call rotations and design reviews.',
        'Drove the move from a monolith to 6 services, with a shared deploy pipeline that ships 40 times a week.'
      ]),
      e('Software Engineer', 'Globex Systems', '2019 – 2022', 'Seattle, WA', [
        'Built the event pipeline (Kafka, Go) that powers real-time fraud scoring for 8M transactions a day.',
        'Replaced a nightly batch job with streaming updates, cutting report freshness from 24 hours to 5 minutes.',
        'Wrote the internal library for idempotent payment retries, now used by 11 services.',
        'Cut cloud spend by $22k a month by right-sizing clusters and archiving cold data.'
      ]),
      e('Software Engineering Intern', 'Initech', 'Summer 2018', 'Austin, TX', [
        'Automated test-environment provisioning with Terraform, cutting setup time from two days to one hour.'
      ])
    ]),
    entries('Projects', [
      e('QueueLens', 'Go, React', '', '', ['Open-source dashboard for inspecting Kafka consumer lag; 1.2k GitHub stars and 30 contributors.'], 'https://example.com/queuelens'),
      e('Ledger Sim', 'Rust', '', '', ['Double-entry ledger simulator used to load-test accounting invariants at 50k writes per second.'], 'https://example.com/ledgersim')
    ]),
    entries('Education', [e('B.S. Computer Science', 'State University', '2019', 'Corvallis, OR', [])]),
    list('Certifications', ['AWS Certified Solutions Architect – Associate (2023)', 'Certified Kubernetes Application Developer (2022)']),
    skills('Skills', [
      ['Languages', 'Go, TypeScript, Rust, Python, SQL'],
      ['Systems', 'Kafka, PostgreSQL, Redis, gRPC, Kubernetes'],
      ['Cloud', 'AWS (ECS, Lambda, RDS), Terraform, Datadog']
    ])
  ]
}

const executive: ResumeData = {
  basics: basics({
    name: 'Marcus Bell',
    headline: '',
    email: 'marcus.bell@example.com',
    phone: '+1 (555) 017-4412',
    location: 'Columbus, OH',
    links: [['LinkedIn', 'https://linkedin.com/in/marcusbell']]
  }),
  sections: [
    entries('Education', [
      e('B.B.A., Supply Chain Management; GPA 3.8 / 4.0', 'Lakeview University', '2017 – 2021', 'Columbus, OH', [
        '**Coursework:** Operations Research, Managerial Accounting, Negotiation, Business Analytics',
        '**Honors:** Beta Gamma Sigma; captain of the case competition team, 2nd of 40 teams at the Midwest Operations Challenge'
      ])
    ]),
    entries('Experience', [
      e('Senior Operations Analyst', 'Ridgeway Freight Co.', 'Jul 2023 – Present', 'Columbus, OH', [
        'Redesigned inbound dock scheduling across 6 warehouses, cutting average truck wait time from 52 to 19 minutes.',
        'Built a weekly demand-planning model in Excel and SQL that reduced stockouts on the top 200 products by 23%.',
        'Negotiated carrier contracts worth $14M a year, saving 8% against prior rates without changing service levels.',
        'Present quarterly network reviews to the COO and regional vice presidents.',
        'Mentor two junior analysts and run the team’s monthly SQL and Excel training sessions.'
      ]),
      e('Operations Analyst', 'Ridgeway Freight Co.', 'Jul 2021 – Jun 2023', 'Columbus, OH', [
        'Remapped picking routes in the flagship warehouse, raising picks per hour by 17% during peak season.',
        'Led the rollout of handheld scanners to 300 associates and trained 25 shift leads to support them.',
        'Automated the daily on-time delivery report, saving the regional team about 6 hours a week.'
      ]),
      e('Strategy Intern', 'Northgate Consulting', 'Jun 2020 – Aug 2020', 'Chicago, IL', [
        'Sized a $2.1B market for refrigerated last-mile delivery for a regional grocery client.',
        'Built pricing scenarios that became the core of the final client recommendation.'
      ])
    ]),
    entries('Selected Projects', [
      e('Warehouse Heat Map', 'Tableau, SQL', '', '', [
        'Dashboard showing travel distance per pick by aisle; used by site managers to re-slot 1,400 fast-moving items.',
        'Re-slotting from the dashboard cut walking time per order by 11% in the first quarter.'
      ], 'https://example.com/heatmap', 'Demo'),
      e('Carrier Scorecard', 'Excel, Power Query', '', '', [
        'Monthly scorecard ranking 30 carriers on cost, damage and on-time rate, now part of every contract review.'
      ], 'https://example.com/scorecard', 'Template')
    ]),
    entries('Leadership', [
      e('Treasurer', 'Lakeview Habitat for Homes Chapter', '2019 – 2021', 'Columbus, OH', [
        'Managed an $85,000 annual budget and organized 12 build days with more than 400 volunteers.'
      ]),
      e('Founder', 'Campus Thrift Exchange', '2018 – 2021', 'Columbus, OH', [
        'Started a student resale pop-up that kept 3 tons of clothing out of landfill and funded $11,000 in scholarships.'
      ])
    ]),
    entries('Volunteering', [
      e('Volunteer Tax Preparer', 'Community Tax Assistance Program', '2022 – Present', 'Columbus, OH', [
        'Prepare and file about 120 returns each season for low-income families, free of charge.'
      ])
    ]),
    skills('Skills', [
      ['Analytics', 'Excel (advanced), SQL, Tableau, Power BI, Python (pandas)'],
      ['Operations', 'Lean Six Sigma Green Belt, S&OP, inventory optimization, vendor negotiation'],
      ['Languages', 'English (native), Portuguese (fluent)']
    ])
  ]
}

const twoColumn: ResumeData = {
  basics: basics({
    name: 'Lina Haddad',
    headline: 'iOS Engineer',
    email: 'lina.haddad@example.com',
    phone: '+1 (555) 019-6630',
    location: 'Denver, CO',
    links: [
      ['GitHub', 'https://github.com/linahaddad'],
      ['Portfolio', 'https://linahaddad.dev']
    ]
  }),
  sections: [
    entries('Experience', [
      e('iOS Engineer', 'Pulsepoint Fitness', 'Jun 2023 - Present', 'Denver, CO', [
        'Rebuilt the workout player in SwiftUI, cutting the crash rate from 1.8% to 0.2% of sessions.',
        'Shipped the Apple Watch companion app, now used by 90,000 athletes every week.',
        'Cut cold launch time from 2.6 s to 0.9 s by lazy-loading video and trimming startup work.',
        'Run the team’s accessibility reviews; VoiceOver now covers every core screen.'
      ]),
      e('Mobile Developer', 'Brightloop Studio', 'Jul 2021 - May 2023', 'Remote', [
        'Built 9 client apps in Swift and Kotlin, from food ordering to museum audio guides.',
        'Created a shared design-system package that cut new-app setup from two weeks to three days.',
        'Set up CI with fastlane so every merge publishes a TestFlight build for clients to try.'
      ]),
      e('Engineering Intern', 'Cedar Health', 'Jun 2020 - Aug 2020', 'Boston, MA', [
        'Prototyped a medication-reminder app that was tested with 40 patients in a clinical pilot.',
        'Wrote the pilot’s usage report, which led the team to fund a full version.'
      ])
    ]),
    entries('Projects', [
      e('Tide Tables', 'Swift, WidgetKit, Core Location', '', '', [
        'Offline tide and sunrise app for sailors with **25,000 downloads** and a 4.8-star rating.',
        'Wrote a small prediction engine that works without a connection for 3,000 coastal stations.',
        'Home-screen widgets update in the background without draining the battery.'
      ], 'https://example.com/tide-tables', 'App Store'),
      e('Pixel Garden', 'Godot, GDScript', '', '', [
        'Cozy farming game built in a 48-hour game jam; placed **3rd of 210** entries.',
        'Later released a full version on itch.io with 12,000 plays.'
      ], 'https://example.com/pixel-garden', 'itch.io')
    ]),
    entries('Education', [
      e('Coastal State University', 'B.S., Computer Engineering', '2017 - 2021', 'Denver, CO', [
        'Minor in Music Technology',
        '**Senior project:** a gesture-controlled synthesizer built with an Apple Watch and Core Motion'
      ])
    ], 'side'),
    list('Talks', [
      '*SwiftUI Performance in Practice*, Denver iOS Meetup, 2024',
      '*Designing for VoiceOver*, A11y Camp, 2023'
    ], 'side'),
    skills('Skills', [
      ['Languages', 'Swift, Kotlin, TypeScript, SQL'],
      ['Apple', 'SwiftUI, UIKit, WatchKit, Core Data'],
      ['Tooling', 'Instruments, fastlane, Firebase, Figma'],
      ['Practices', 'Accessibility, performance, testing']
    ], 'side'),
    list('Awards', ['Swift Student Challenge Winner (2020)', 'Associate Android Developer (2022)'], 'side'),
    list('Languages', ['English and Arabic (native)', 'French (conversational)'], 'side')
  ]
}

const modern: ResumeData = {
  basics: basics({
    name: 'Maya Chen',
    headline: 'Product Engineer • Frontend & Design Systems',
    email: 'maya.chen@example.com',
    phone: '+1 (555) 013-7788',
    location: 'San Francisco, CA',
    links: [['Portfolio', 'https://example.com/maya']]
  }),
  sections: [
    text('Profile', 'Product engineer who bridges design and engineering. Five years shipping consumer web apps, most recently leading a design system used by 40 engineers across 6 product teams.'),
    entries('Experience', [
      e('Staff Frontend Engineer', 'Lumen Health', 'Mar 2023 – Present', 'San Francisco, CA', [
        'Led the design system (React, TypeScript, Storybook) adopted by 6 teams, cutting new-screen build time by about 40%.',
        'Rebuilt patient onboarding, raising completion from 61% to 78% across 300k monthly sign-ups.',
        'Set up visual-regression testing that catches roughly 25 UI bugs a month before release.',
        'Partnered with design leads to run accessibility audits; reached WCAG 2.2 AA on all core flows.'
      ]),
      e('Senior Frontend Engineer', 'Parcel & Co.', 'Jan 2021 – Feb 2023', 'Remote', [
        'Shipped the merchant dashboard used by 20k small businesses to track orders and returns.',
        'Moved the app from client rendering to server rendering, improving largest contentful paint from 3.8 s to 1.6 s.',
        'Introduced a feature-flag workflow so product managers could run A/B tests without deploys.'
      ]),
      e('Frontend Engineer', 'Brightside Studio', 'Jun 2019 – Dec 2020', 'Oakland, CA', [
        'Built marketing sites and web apps for 14 clients, from early sketches to production.',
        "Created the studio's component starter kit, reducing project setup from a week to a day."
      ])
    ]),
    entries('Selected Projects', [
      e('Tokenset', 'Open-source design-token compiler', '2024', '', ['Converts Figma variables into CSS, iOS and Android themes; 2.4k weekly npm downloads.'], 'https://example.com/tokenset'),
      e('Contrast Checker', 'Browser extension', '2022', '', ['Flags low-contrast text on any page and suggests the nearest accessible color; 15k users.'], 'https://example.com/contrast')
    ]),
    list('Speaking & Leadership', [
      '**Speaker**, Frontend Systems Summit 2024 – "Design Tokens That Survive a Rebrand"',
      '**Mentor**, Code Bridge (2021 – present) – coached 12 career-switchers into first frontend roles',
      '**Organizer**, SF Design Systems Meetup – monthly talks for 150+ members'
    ]),
    entries('Education', [e('B.A. Cognitive Science, minor in Computer Science', 'University of California', '2015 – 2019', 'Berkeley, CA', [])]),
    skills('Skills', [
      ['Frontend', 'React, TypeScript, Next.js, CSS architecture, Storybook, Testing Library'],
      ['Design', 'Figma, design tokens, prototyping, accessibility (WCAG 2.2), usability testing'],
      ['Tooling', 'Node.js, Playwright, GitHub Actions, Vercel, Datadog RUM']
    ])
  ]
}

const compact: ResumeData = {
  basics: basics({
    name: 'Sam Rivera',
    headline: 'Senior Data Engineer',
    email: 'sam.rivera@example.com',
    phone: '+1 (555) 014-3321',
    location: 'Chicago, IL',
    links: [
      ['Website', 'https://example.com/samrivera'],
      ['LinkedIn', 'https://linkedin.com/in/samrivera']
    ]
  }),
  sections: [
    text('Summary', 'Data engineer with 9 years building batch and streaming pipelines for retail and logistics. Owns data platforms end to end: ingestion, modeling, quality checks and the dashboards people actually use.'),
    entries('Experience', [
      e('Senior Data Engineer', 'Freightline', '2022 – Present', 'Chicago, IL', [
        'Designed the lakehouse (Spark, Delta Lake, dbt) that replaced 4 legacy warehouses; cut monthly compute cost by $38k.',
        'Built streaming shipment tracking (Kafka, Flink) processing 22M events a day with under 30 s end-to-end delay.',
        'Introduced data contracts and automated quality checks, reducing broken dashboards from weekly to rare.',
        'Lead a team of 5 engineers; run hiring loops and the weekly architecture review.',
        'Built a self-serve ingestion framework that lets analysts add new sources in a day instead of a sprint.',
        'Cut warehouse query costs 28% by adding clustering, materialized aggregates and usage-based alerts.'
      ]),
      e('Data Engineer', 'Cartwheel Retail', '2019 – 2022', 'Chicago, IL', [
        'Migrated 600 Airflow jobs from on-prem Hadoop to AWS, finishing two months ahead of schedule.',
        'Modeled the sales and inventory marts used by 200 analysts; standardized metric definitions across teams.',
        'Built a demand-forecasting feature store that improved forecast accuracy for 3,000 stores by 9%.',
        'Set up on-call runbooks and lineage tracking, halving the time to diagnose failed pipelines.'
      ]),
      e('Data Engineer', 'Northbeam Insurance', '2017 – 2019', 'Milwaukee, WI', [
        'Automated claims ingestion from 14 partner formats, cutting manual processing time by 70%.',
        'Built the first CI pipeline for SQL transformations with unit tests and code review.',
        'Partnered with actuaries to deliver a loss-ratio model feed refreshed hourly instead of weekly.'
      ]),
      e('BI Developer', 'Northbeam Insurance', '2015 – 2017', 'Milwaukee, WI', [
        'Delivered 40+ executive dashboards in Tableau and maintained the reporting warehouse.',
        'Trained 60 business users on self-service reporting through monthly workshops.'
      ])
    ]),
    entries('Projects', [
      e('dbt-slo', 'Python', '', '', ['Open-source package that tracks data-freshness objectives for dbt models; used by 300+ teams.'], 'https://example.com/dbt-slo'),
      e('Rail Delay Explorer', 'DuckDB, Observable', '', '', ['Public dashboard analyzing 10 years of commuter-rail delays; featured in a local newspaper.'], 'https://example.com/rail'),
      e('Schema Diff', 'Go', '', '', ['CLI that compares warehouse schemas across environments and flags breaking changes in pull requests.'], 'https://example.com/schemadiff')
    ]),
    list('Leadership', ['Speaker, Data Council 2024 ("Data Contracts in Practice")', 'Mentor, Chicago Women in Data (2021 – present)', 'Organizer, Chicago dbt Meetup']),
    entries('Education', [
      e('M.S. Computer Science', 'University of Illinois', '2015', 'Urbana, IL', []),
      e('B.S. Mathematics', 'Marquette University', '2013', 'Milwaukee, WI', [])
    ]),
    list('Certifications', ['AWS Certified Data Analytics – Specialty (2023)', 'Databricks Certified Data Engineer Professional (2022)', 'dbt Analytics Engineering (2021)']),
    skills('Skills', [
      ['Languages', 'Python, SQL, Scala, Bash'],
      ['Processing', 'Spark, Flink, Kafka, dbt, Airflow'],
      ['Storage', 'Delta Lake, Snowflake, PostgreSQL'],
      ['Cloud', 'AWS, Databricks, Terraform'],
      ['Quality', 'Great Expectations, data contracts'],
      ['BI', 'Tableau, Looker, Observable']
    ])
  ]
}

const academic: ResumeData = {
  basics: basics({
    name: 'Elena Park, Ph.D.',
    headline: 'Postdoctoral Researcher, Department of Computer Science, Lakeside University',
    email: 'elena.park@example.edu',
    phone: '+1 (555) 012-9090',
    location: '',
    links: [
      ['Website', 'https://example.com/epark'],
      ['Google Scholar', 'https://example.com/scholar']
    ]
  }),
  sections: [
    text('Research Interests', 'Human-centered machine learning, interpretability of language models, and evaluation methods for AI systems used in healthcare.'),
    entries('Education', [
      e('Ph.D., Computer Science', 'Lakeside University', '2019 – 2024', '', [
        '*Dissertation:* Measuring What Matters: Clinician-Grounded Evaluation of Language Models. Advisor: Prof. A. Okafor'
      ]),
      e('B.S., Computer Science and Statistics', 'Hillcrest College, summa cum laude', '2015 – 2019', '', [])
    ]),
    entries('Appointments', [
      e('Postdoctoral Researcher', 'Lakeside University, Human-AI Interaction Lab', '2024 – now', '', []),
      e('Research Intern', 'Meridian AI Research, Responsible AI team', 'Summer 2022', '', [])
    ]),
    list('Selected Publications', [
      '**E. Park**, J. Alvarez, and A. Okafor. Clinician-grounded benchmarks for medical question answering. *Proceedings of the Conference on Fairness and Evaluation in AI*, 2024. **Best Paper Award.**',
      '**E. Park** and R. Singh. When do explanations help? A user study of saliency maps in radiology triage. *Journal of Interactive Machine Learning*, 12(3):45–67, 2023.',
      'L. Moreau, **E. Park**, and A. Okafor. Calibrated abstention for language models in high-stakes settings. *Workshop on Trustworthy ML*, 2023.',
      '**E. Park**, T. Nguyen, and A. Okafor. Auditing annotation disagreement in clinical NLP datasets. *Findings of the Association for Language Processing*, 2022.',
      '**E. Park** and A. Okafor. A taxonomy of failure modes in clinical summarization. *Workshop on Health NLP*, 2021.',
      'M. Ito, **E. Park**, and S. Grant. Learning to defer to experts under distribution shift. *Transactions on Machine Learning Research*, 2021.'
    ]),
    skills('Grants & Awards', [
      ['2024', 'Best Paper Award, Conference on Fairness and Evaluation in AI'],
      ['2021 – 2024', 'Graduate Research Fellowship, National Science Agency ($138,000)'],
      ['2019', 'Departmental Fellowship, Lakeside University']
    ]),
    skills('Invited Talks', [
      ['2024', 'Evaluating language models with clinicians in the loop. Northshore Medical AI Seminar.'],
      ['2023', 'When explanations mislead. Lakeside University Statistics Colloquium.'],
      ['2022', 'Disagreement is data: rethinking gold labels. Meridian AI Research Reading Group.']
    ]),
    entries('Teaching', [
      e('Instructor of Record', 'CS 389: Human-Centered Machine Learning (45 students)', 'Fall 2023', '', []),
      e('Teaching Assistant', 'CS 229: Machine Learning; CS 106: Data Structures', '2020 – 2022', '', [])
    ]),
    text('Service', 'Reviewer for FairEval (2023–2024), JIML (2023), TrustML Workshop (2022–2023). Organizer, Lakeside Women in Computing mentoring program (2020–2023). Graduate representative, CS Department Hiring Committee (2022). Mentor for 5 undergraduate research assistants, two now in Ph.D. programs.')
  ]
}

const minimal: ResumeData = {
  basics: basics({
    name: 'Tomás Lindqvist',
    headline: 'Data Platform Engineer',
    email: 'tomas.lindqvist@example.net',
    phone: '+1 555 0142',
    location: 'Denver, CO',
    links: [['GitHub', 'https://github.com/tlindqvist-example'], ['Website', 'https://example.net']]
  }),
  sections: [
    text('Profile', 'Data engineer who builds pipelines people trust. Seven years turning messy event streams into clean, documented tables for analysts, finance and machine learning teams.'),
    entries('Experience', [
      e('Senior Data Engineer', 'Bluepeak Logistics', '2022 – Present', 'Denver, CO', [
        'Rebuilt the shipment events pipeline on Flink and Iceberg, cutting data delay from 6 hours to 4 minutes.',
        'Introduced data contracts and dbt tests for 140 tables; broken dashboards fell from weekly to twice a quarter.',
        'Cut warehouse spend by 31% ($410k a year) by clustering hot tables and retiring 60 unused models.',
        'Mentor two engineers and run the monthly data reliability review.'
      ]),
      e('Data Engineer', 'Harborline Health', '2019 – 2022', 'Remote', [
        'Built the HIPAA-compliant ingestion layer for 12 clinic systems using Airflow and Postgres CDC.',
        'Wrote the deduplication service that matches 9M patient records nightly at 99.7% precision.',
        'Created the on-call runbook adopted by three other data teams.'
      ]),
      e('Analytics Engineer', 'Fernway Retail', '2017 – 2019', 'Boulder, CO', [
        'Moved 40 hand-built Excel reports into a tested dbt project with daily refresh.',
        'Built the inventory forecast model that reduced stockouts by 18% in pilot stores.',
        'Trained 25 store managers to use self-serve dashboards in Looker.'
      ])
    ]),
    entries('Projects', [
      e('Lakehouse cost explorer', 'TypeScript, DuckDB', '', '', ['Internal tool showing per-team warehouse spend; used weekly by 30 engineering leads.']),
      e('tidewater', 'Rust, Arrow', '', '', ['Open-source CLI that profiles Parquet files and flags schema drift; 900 GitHub stars.'], 'https://github.com/tlindqvist-example/tidewater')
    ]),
    entries('Education', [e('B.S. Applied Mathematics', 'Front Range State University', '2017', 'Fort Collins, CO', [])]),
    skills('Skills', [
      ['Languages', 'Python, SQL, Rust, Scala'],
      ['Data', 'Flink, Spark, Kafka, dbt, Airflow, Iceberg, Snowflake'],
      ['Cloud', 'AWS (S3, EMR, Glue), Terraform, Docker']
    ]),
    list('Certifications', ['Snowflake SnowPro Core (2023)', 'AWS Certified Data Engineer – Associate (2024)']),
    list('Speaking', ['“Contracts before dashboards”, Rocky Mountain Data Meetup (2024)', '“Streaming without tears”, Data Council community track (2023)'])
  ]
}

const sidebar: ResumeData = {
  basics: basics({
    name: 'Nadia Okoro',
    headline: 'Senior Product Designer',
    email: 'nadia.okoro@example.com',
    phone: '+1 (555) 016-2290',
    location: 'Toronto, ON',
    links: [['Portfolio', 'https://example.com/nadia'], ['LinkedIn', 'https://linkedin.com/in/nadia-okoro-example']]
  }),
  sections: [
    text('Profile', 'Product designer with 8 years turning research into shipped features for fintech and health apps. Known for clear prototypes, tidy design systems and working closely with engineers from kickoff to launch.'),
    entries('Experience', [
      e('Senior Product Designer', 'Maplewood Bank', '2021 – Present', 'Toronto, ON', [
        'Led the redesign of mobile onboarding; account opening completion rose from 54% to 71%.',
        'Built and maintain the design system used by 9 product squads across iOS, Android and web.',
        'Run monthly usability sessions with customers and share findings in a 10-minute video digest.',
        'Mentor two mid-level designers and review all payment-flow designs before handoff.'
      ]),
      e('Product Designer', 'Clearwell Health', '2018 – 2021', 'Remote', [
        'Designed the appointment booking flow, cutting phone bookings by 35% in the first year.',
        'Partnered with clinicians to simplify the intake form from 42 questions to 18.',
        'Introduced accessibility reviews; every release now meets WCAG 2.1 AA.'
      ]),
      e('UX Designer', 'Brightpath Studio', '2016 – 2018', 'Toronto, ON', [
        'Delivered research, wireframes and visual design for 12 client websites and apps.',
        'Created the studio’s usability testing kit, still used for every project.'
      ])
    ]),
    entries('Selected Projects', [
      e('Budget Buddy', 'Personal finance app concept', '2023', '', ['Case study on helping first-time earners plan a monthly budget; featured in a design newsletter.'], 'https://example.com/budget-buddy', 'Case study'),
      e('Clinic Signage System', 'Wayfinding for 6 clinics', '2020', '', ['Signage and maps that reduced front-desk direction questions by about half.'])
    ]),
    skills('Skills', [
      ['Design', 'Interaction design, prototyping, design systems, accessibility'],
      ['Research', 'Usability testing, interviews, journey mapping'],
      ['Tools', 'Figma, FigJam, Framer, Maze, Jira']
    ], 'side'),
    entries('Education', [e('B.Des. Interaction Design', 'Ontario College of Art', '2012 – 2016', 'Toronto, ON', [])], 'side'),
    list('Certifications', ['Certified Usability Analyst (2019)', 'Nielsen Norman UX Certificate (2020)'], 'side'),
    list('Languages', ['English (native)', 'French (professional)', 'Yoruba (conversational)'], 'side')
  ]
}

const timeline: ResumeData = {
  basics: basics({
    name: 'Daniel Reyes',
    headline: 'Clinical Nurse Manager',
    email: 'daniel.reyes@example.com',
    phone: '+1 (555) 013-4471',
    location: 'Phoenix, AZ',
    links: [['LinkedIn', 'https://linkedin.com/in/daniel-reyes-example']]
  }),
  sections: [
    text('Summary', 'Registered nurse with 11 years in emergency and critical care, the last four leading a 38-person unit. Focused on safe staffing, calm handoffs and training new nurses who stay.'),
    entries('Experience', [
      e('Clinical Nurse Manager, Emergency Department', 'Desert Valley Medical Center', '2021 – Present', 'Phoenix, AZ', [
        'Lead 38 nurses and techs across three shifts in a 44-bed emergency department seeing 70,000 visits a year.',
        'Cut average door-to-provider time from 41 to 24 minutes by redesigning triage and fast-track flow.',
        'Reduced first-year nurse turnover from 31% to 12% with a structured preceptor program.',
        'Chair the unit safety huddle; medication errors reported fell 28% over two years.'
      ]),
      e('Charge Nurse, Intensive Care Unit', 'Saguaro Regional Hospital', '2016 – 2021', 'Tempe, AZ', [
        'Coordinated care for 20 ICU beds per shift and managed staffing during the 2020 surge.',
        'Trained 60 nurses on a new sepsis protocol; time to antibiotics improved by 35 minutes.',
        'Served on the hospital’s rapid response team for five years.'
      ]),
      e('Staff Nurse, Emergency Department', 'Saguaro Regional Hospital', '2013 – 2016', 'Tempe, AZ', [
        'Provided emergency care for adult and pediatric patients, including trauma and stroke cases.',
        'Earned the hospital’s Daisy Award for compassionate care (2015).'
      ])
    ]),
    entries('Education', [
      e('Master of Science in Nursing, Leadership', 'Arizona State University', '2019 – 2021', 'Tempe, AZ', []),
      e('Bachelor of Science in Nursing', 'Grand Canyon University', '2009 – 2013', 'Phoenix, AZ', [])
    ]),
    skills('Licenses', [
      ['Nursing', 'Registered Nurse, Arizona (multistate compact)'],
      ['Specialty', 'CEN (Certified Emergency Nurse), CCRN'],
      ['Support', 'ACLS, PALS, TNCC instructor']
    ]),
    skills('Skills', [
      ['Leadership', 'Staffing and scheduling, budgeting, coaching, Joint Commission readiness'],
      ['Systems', 'Epic, Pyxis, Kronos']
    ])
  ]
}

const engineer: ResumeData = {
  basics: basics({
    name: 'Alex Kim',
    headline: '',
    email: 'alex.kim@example.edu',
    phone: '(555) 010-7781',
    location: 'Ann Arbor, MI',
    links: [['GitHub', 'https://github.com/alexkim-example'], ['LinkedIn', 'https://linkedin.com/in/alexkim-example']]
  }),
  sections: [
    entries('Education', [
      e('University of Michigan', 'B.S.E. in Computer Science, GPA 3.8/4.0', 'Aug 2022 – May 2026', 'Ann Arbor, MI', [
        'Coursework: Data Structures, Operating Systems, Computer Networks, Databases, Machine Learning'
      ])
    ]),
    entries('Experience', [
      e('Software Engineering Intern', 'Northwind Logistics', 'May 2025 – Aug 2025', 'Chicago, IL', [
        'Built a route-cost API in Go serving 3k requests per minute, replacing a nightly batch export.',
        'Cut p95 latency of the shipment search page from 1.9 s to 450 ms by adding a Postgres index and caching.',
        'Wrote integration tests that caught two billing regressions before release.'
      ]),
      e('Undergraduate Research Assistant', 'Systems Lab, University of Michigan', 'Jan 2024 – Present', 'Ann Arbor, MI', [
        'Profiled a distributed key-value store and found a lock contention issue costing 18% throughput.',
        'Automated benchmark runs on a 16-node cluster with Python and Ansible.'
      ]),
      e('Teaching Assistant, Data Structures', 'University of Michigan', 'Aug 2023 – Dec 2023', 'Ann Arbor, MI', [
        'Held weekly office hours and lab sections for 120 students; rewrote two autograder test suites.'
      ])
    ]),
    entries('Projects', [
      e('Tiny Raft', 'Rust, gRPC', '2025', '', [
        'Raft consensus implementation with leader election, log replication and snapshotting.',
        'Survives random node crashes in a 1,000-run fault-injection test.'
      ], 'https://github.com/alexkim-example/tiny-raft', 'GitHub'),
      e('Course Planner', 'TypeScript, React, SQLite', '2024', '', [
        'Web app that checks degree requirements and suggests schedules; used by 900 students.'
      ], 'https://example.com/planner', 'Live')
    ]),
    skills('Technical Skills', [
      ['Languages', 'Go, Rust, Python, TypeScript, C++, SQL'],
      ['Frameworks', 'React, Node.js, Flask, gRPC'],
      ['Tools', 'Git, Docker, Linux, Postgres, AWS, GitHub Actions']
    ])
  ]
}

const bold: ResumeData = {
  basics: basics({
    name: 'Jordan Blake',
    headline: 'Growth Marketing Manager',
    email: 'jordan.blake@example.com',
    phone: '+1 (555) 018-3345',
    location: 'Austin, TX',
    links: [['LinkedIn', 'https://linkedin.com/in/jordan-blake-example'], ['Portfolio', 'https://example.com/jordan']]
  }),
  sections: [
    text('Summary', 'Growth marketer with 7 years building acquisition and lifecycle programs for B2B software. Pairs creative campaigns with careful measurement, and enjoys turning messy funnels into steady, predictable pipeline.'),
    entries('Experience', [
      e('Growth Marketing Manager', 'Fieldnote Software', '2022 – Present', 'Austin, TX', [
        'Own a $1.8M annual paid budget across search, social and review sites; cost per qualified lead down 32%.',
        'Launched a product-led trial flow that now drives 41% of new revenue.',
        'Built lifecycle email journeys that lifted trial-to-paid conversion from 9% to 14%.',
        'Manage two marketers and an agency; set quarterly goals with sales leadership.'
      ]),
      e('Senior Marketing Specialist', 'Hollow Pine Analytics', '2019 – 2022', 'Remote', [
        'Grew organic traffic from 40k to 210k monthly visits with a content and SEO program.',
        'Ran 60+ landing page experiments; the winning templates raised sign-ups by 23%.',
        'Coordinated three product launches with sales, product and customer success.'
      ]),
      e('Marketing Coordinator', 'Lumen Events', '2017 – 2019', 'Austin, TX', [
        'Promoted 25 conferences a year; email list grew from 8k to 31k subscribers.'
      ])
    ]),
    skills('Skills', [
      ['Channels', 'Paid search, paid social, SEO, lifecycle email, webinars'],
      ['Analytics', 'Google Analytics 4, Looker Studio, SQL, A/B testing'],
      ['Tools', 'HubSpot, Salesforce, Webflow, Figma']
    ]),
    entries('Education', [e('B.B.A. Marketing', 'University of Texas at Austin', '2013 – 2017', 'Austin, TX', [])]),
    list('Achievements', ['Fieldnote “Impact Award” for the trial launch (2023)', 'Speaker, SaaS Growth Summit (2024)'])
  ]
}

export const samples: Record<string, ResumeData> = {
  classic,
  executive,
  'two-column': twoColumn,
  modern,
  compact,
  academic,
  minimal,
  sidebar,
  timeline,
  engineer,
  bold
}

export function sampleFor(template: string): ResumeData {
  return structuredClone(samples[template] ?? classic)
}

/** The name a resume's file gets: "Jordan Ellis Resume", also for JORDAN ELLIS, RN. None before there is a name of one's own. */
export function resumeFileName(person: string): string | null {
  const who = person.split(',')[0].replace(/[/\\:]/g, '-').replace(/^[.\s]+/, '').trim().slice(0, 80)
  if (!who || Object.values(samples).some((d) => d.basics.name === person)) return null
  if (who !== who.toUpperCase() || !/\p{Lu}{3}/u.test(who)) return `${who} Resume`
  // Initials and "III" stay in capitals; "DE LA" becomes small.
  const word = (w: string, at: number): string =>
    /^(?:II|III|IV|VI*)$/.test(at ? w : '') || (w.length < 3 && !/[AEIOUY]/.test(w.normalize('NFD'))) ? w : at && /^(?:DE|DEL|DER|LA|DA|DI|VAN|VON)$/.test(w) ? w.toLowerCase() : w[0] + w.slice(1).toLowerCase()
  return `${who.replace(/\p{L}+/gu, word)} Resume`
}
