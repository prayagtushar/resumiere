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
      e('B.S., Computer Science and Statistics', 'Hillcrest College, *summa cum laude*', '2015 – 2019', '', [])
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

export const samples: Record<string, ResumeData> = {
  classic,
  executive,
  'two-column': twoColumn,
  modern,
  compact,
  academic,
  minimal
}

export function sampleFor(template: string): ResumeData {
  return structuredClone(samples[template] ?? classic)
}
