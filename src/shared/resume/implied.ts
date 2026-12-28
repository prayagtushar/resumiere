/**
 * Naming one thing shows a wider one as well: a nurse who lists Epic knows electronic records, and who builds
 * in React writes JavaScript. A line each: what a post asks for, then what shows it, the best first; with a +
 * it takes both, each named or shown.
 */
const TABLE = `
  JavaScript: TypeScript, React, Next.js, Angular, Vue, Nuxt, Svelte, SvelteKit, Node.js, Express, NestJS, React Native, jQuery, Redux, D3, Three.js, Lightning Web Components
  TypeScript: NestJS
  Python: Django, Flask, FastAPI, pandas, NumPy, scikit-learn, PyTorch, TensorFlow, Keras, pytest, Airflow
  Java: Spring, Hibernate, Java EE, JSP, Servlets, EJB, JPA, JUnit, Struts, JSF
  C#: .NET, Entity Framework, LINQ, WPF, WCF, Blazor, Unity
  .NET: C#, Entity Framework, ADO.NET, LINQ, WCF, WPF, Blazor
  PHP: Laravel, CodeIgniter, CakePHP, Yii
  Ruby: Ruby on Rails
  Swift: SwiftUI
  Kotlin: Jetpack Compose
  Dart: Flutter
  Go: Gin
  Rust: Actix, Axum, Tokio
  Elixir: Phoenix
  MATLAB: Simulink
  SQL: PostgreSQL, MySQL, SQL Server, SQLite, MariaDB, T-SQL, PL/SQL, stored procedures, BigQuery, Snowflake, Redshift, Teradata, DB2
  HTML: React, Next.js, Angular, Vue, Svelte, jQuery, Bootstrap, Tailwind, front-end development, web development
  CSS: Tailwind, Sass, Bootstrap, React, Next.js, Angular, Vue, Svelte, front-end development
  JSON: REST, GraphQL
  React: Next.js, Remix, Redux
  Vue: Nuxt
  Svelte: SvelteKit
  Node.js: Express, NestJS, Fastify
  iOS: SwiftUI, UIKit, Swift, Objective-C, Xcode, TestFlight, Core Data
  Android: Jetpack Compose, Android Studio
  MVC: Ruby on Rails, Laravel, CodeIgniter, CakePHP, Struts
  ORM: Hibernate, Entity Framework, Prisma, JPA
  AWS: EC2, S3, Lambda, ECS, EKS, CloudFormation, DynamoDB, Redshift, SQS
  GCP: BigQuery
  cloud computing: AWS, Azure, GCP
  Kubernetes: EKS, Helm, OpenShift, Istio, ArgoCD
  Docker: Kubernetes
  Serverless: Lambda
  infrastructure as code: Terraform, Pulumi, CloudFormation, Ansible
  CI/CD: GitHub Actions, Jenkins, CircleCI, GitLab, Azure DevOps, ArgoCD
  DevOps: SRE, Kubernetes, Terraform, Ansible, infrastructure as code, CI/CD, Jenkins
  Unix: Linux
  Linux: Unix
  virtualization: VMware, Hyper-V, Citrix
  Windows: Windows Server, Active Directory, SCCM
  Windows Server: Active Directory
  operating systems: Windows, macOS, Linux, Unix, Windows Server
  configuration management: Ansible, Puppet, SCCM
  NoSQL: MongoDB, DynamoDB, Cassandra, Redis, Neo4j
  relational databases: PostgreSQL, MySQL, SQL Server, Oracle, MariaDB, DB2, SQL
  database design: data modeling
  data modeling: database design
  data warehouse: Snowflake, Redshift, BigQuery, Teradata
  data pipelines: ETL, Airflow, dbt, data engineering
  ETL: Informatica, SSIS, DataStage, Airflow, dbt, data pipelines
  data integration: ETL
  data quality: data governance
  data governance: data quality
  data engineering: data pipelines, ETL, Airflow
  big data: Hadoop, Spark, Hive, Databricks, Flink
  business intelligence: Tableau, Power BI, Looker, Qlik, Cognos, SAP BusinessObjects
  data visualization: Tableau, Power BI, Looker, Looker Studio, Qlik, D3
  dashboards: Tableau, Power BI, Looker, Looker Studio, Qlik
  MIS reporting: dashboards, Power BI, Tableau
  machine learning: scikit-learn, PyTorch, TensorFlow, Keras, XGBoost, deep learning, NLP, computer vision, MLOps
  deep learning: PyTorch, TensorFlow, Keras
  generative AI: LLM, RAG, prompt engineering, LangChain, LlamaIndex, OpenAI, Anthropic
  LLM: RAG, LangChain, LlamaIndex, prompt engineering, OpenAI, Anthropic, generative AI
  AI tools: generative AI, LLM, prompt engineering, OpenAI, Anthropic
  data science: machine learning
  algorithms: data structures, machine learning
  data structures: algorithms
  statistics: statistical analysis, biostatistics, SPSS, Stata, SAS, Minitab, JMP, A/B testing
  statistical analysis: statistics, biostatistics, SPSS, Stata, SAS, Minitab, JMP, GraphPad Prism
  quantitative analysis: statistical analysis
  data analysis: statistical analysis, data science, quantitative analysis, data mining, Tableau, Power BI, pandas, Looker, Google Analytics, SPSS
  Git: GitHub, GitLab, Bitbucket, GitHub Actions
  GitHub: GitHub Actions
  version control: Git, GitHub, GitLab, Bitbucket
  unit testing: Jest, JUnit, pytest, Vitest, TestNG, TDD
  end-to-end testing: Cypress, Playwright, Selenium
  test automation: Selenium, Cypress, Playwright, Appium, TestNG, Jest, JUnit, pytest
  software testing: test automation, unit testing, integration testing, end-to-end testing, performance testing, Selenium, Cypress, Playwright
  debugging: troubleshooting
  scripting: shell scripting, Python, Bash, PowerShell, Perl, Ruby, Groovy, VBScript
  shell scripting: Bash
  Bash: shell scripting
  multithreading: concurrency
  concurrency: multithreading
  mainframe: COBOL, JCL, CICS
  object-oriented programming: Java, C#, C++, Kotlin, Swift, Ruby, .NET, Spring
  software development: back-end development, front-end development, full-stack development, mobile development, web development, Python, Java, JavaScript, TypeScript, C#, C++, Go, Ruby, PHP
  web development: front-end development, full-stack development, HTML, React, Next.js, Angular, Vue, WordPress, Django, Laravel, Ruby on Rails
  front-end development: full-stack development, React, Next.js, Angular, Vue, Svelte, CSS, Tailwind
  full-stack development: front-end development + back-end development
  back-end development: full-stack development, Node.js, Express, NestJS, Django, Flask, FastAPI, Spring, .NET, Laravel, Ruby on Rails, Phoenix, Gin, microservices, API design
  mobile development: iOS, Android, React Native, Flutter, SwiftUI
  responsive design: Bootstrap, Tailwind
  web services: REST, SOAP
  SOA: microservices, web services
  distributed systems: microservices, Kafka
  event-driven: Kafka, RabbitMQ, SQS
  Agile: Scrum, Kanban, CSM
  Scrum: CSM
  monitoring: observability, Prometheus, Grafana, Datadog, New Relic, Splunk
  observability: Prometheus, Grafana, Datadog, New Relic, OpenTelemetry
  cybersecurity: information security, SIEM, penetration testing, vulnerability management, network security, CISSP, CISM, CompTIA Security+
  information security: cybersecurity, SIEM, vulnerability management, network security, CISSP, CISM, CompTIA Security+
  security: cybersecurity, network security, CISSP, CompTIA Security+
  network security: firewalls, VPN
  SIEM: Splunk
  network administration: routing and switching, LAN/WAN, Cisco, CCNA, CompTIA Network+, TCP/IP, DNS, DHCP, VPN, firewalls, network security
  routing and switching: CCNA, Cisco
  LAN/WAN: routing and switching, CCNA, network administration
  TCP/IP: routing and switching, CCNA, CompTIA Network+, DNS, DHCP, network administration
  identity and access management: Okta, SSO, OAuth, Active Directory
  system administration: Windows Server, Active Directory, SCCM, Intune
  hardware troubleshooting: CompTIA A+
  technical support: help desk, hardware troubleshooting, CompTIA A+
  help desk: Zendesk, Freshdesk, Intercom, ServiceNow, technical support
  ITSM: ServiceNow, ITIL, incident management, problem management
  incident management: incident response, ITSM, ITIL, ServiceNow
  problem management: ITSM, ITIL
  disaster recovery: business continuity, backups
  business continuity: disaster recovery
  performance testing: JMeter, LoadRunner
  UX: user research, usability testing
  user research: usability testing
  usability testing: user research
  UI design: Figma, Sketch, Adobe XD, design systems
  prototyping: Figma, Sketch, Adobe XD
  product management: roadmap, product strategy, PRDs

  Microsoft Office: Excel, Word, PowerPoint, Outlook, Microsoft Access, VLOOKUP, pivot tables
  Excel: Microsoft Office, VLOOKUP, pivot tables, VBA
  Word: Microsoft Office
  PowerPoint: Microsoft Office
  Outlook: Microsoft Office
  Google Workspace: Google Sheets
  Google Sheets: Google Workspace
  scheduling: appointment scheduling, calendar management, HotSchedules, 7shifts
  calendar management: appointment scheduling
  appointment scheduling: calendar management, Calendly
  presentations: sales presentations, public speaking, product demonstrations, PowerPoint
  public speaking: presentations, sales presentations
  typing: data entry, 10-key
  data entry: 10-key
  back office: data entry, administrative support
  document management: document control, SharePoint, record keeping
  document control: document management
  record keeping: document management, medical records, bookkeeping
  documentation: technical writing, charting, report writing, SOPs, record keeping, medical records
  report writing: financial reporting, MIS reporting, technical writing
  technical writing: knowledge base, SOPs
  administrative support: office management, calendar management, front desk, appointment scheduling, travel arrangements, document management, insurance verification
  answering phones: call center, front desk
  front desk: Opera PMS
  confidentiality: HIPAA
  expense reports: Concur, Expensify

  Adobe Creative Suite: Photoshop, Illustrator, InDesign, Premiere Pro, After Effects, Lightroom, Adobe XD
  graphic design: Photoshop, Illustrator, InDesign, Canva, CorelDRAW, Adobe Creative Suite, typography, packaging design
  marketing materials: graphic design, copywriting
  web design: Webflow, Squarespace, Wix
  video production: video editing, Premiere Pro, Final Cut Pro, DaVinci Resolve, After Effects
  video editing: Premiere Pro, Final Cut Pro, DaVinci Resolve, After Effects, video production
  motion graphics: animation, After Effects, Cinema 4D
  animation: motion graphics, After Effects, Cinema 4D, Blender, 3ds Max
  photography: Lightroom
  3D modeling: SolidWorks, SketchUp, Blender, Rhino 3D, Revit, CATIA, Creo, Autodesk Inventor, Fusion 360, Siemens NX, 3ds Max, Cinema 4D, ZBrush
  content creation: content writing, copywriting, video production, photography, content marketing
  content writing: copywriting, content creation
  copywriting: content writing
  content management systems: WordPress, Drupal, Joomla, Sitecore, Contentful, Webflow, Squarespace, Wix
  digital marketing: SEO, PPC, paid media, Google Ads, Meta Ads, LinkedIn Ads, SEM, email marketing, social media, content marketing
  marketing campaigns: email marketing, paid media, Google Ads, Meta Ads
  marketing automation: HubSpot, Marketo, Pardot, Salesforce Marketing Cloud, ActiveCampaign, Braze, Klaviyo
  email marketing: Mailchimp, Constant Contact, Klaviyo, Braze
  newsletters: email marketing
  paid media: PPC, Google Ads, Meta Ads, LinkedIn Ads, SEM
  PPC: Google Ads, SEM, paid media
  media planning: paid media, advertising
  SEM: PPC, Google Ads, paid media
  SEO: Semrush, Ahrefs, Google Search Console
  advertising: media planning, PPC, paid media, Google Ads, Meta Ads, LinkedIn Ads, SEM
  social media: Hootsuite, Sprout Social, Sprinklr, community management, influencer marketing
  brand management: brand strategy
  brand strategy: brand management
  market research: competitive analysis
  competitive analysis: market research
  e-commerce: Shopify, Magento, WooCommerce, BigCommerce, Amazon Seller Central

  CRM: Salesforce, HubSpot, Zoho, Dynamics 365, Blackbaud, DonorPerfect
  lead generation: prospecting, cold calling, LinkedIn Sales Navigator, ZoomInfo
  prospecting: cold calling, lead generation, LinkedIn Sales Navigator, ZoomInfo
  inside sales: cold calling
  outside sales: territory management
  channel sales: dealer management
  dealer management: channel sales
  upselling: cross-selling
  cross-selling: upselling
  sales presentations: product demonstrations
  account management: customer success, client relationships
  client relationships: account management, customer success, tenant relations
  customer success: account management, customer retention
  customer service: customer success, call center, help desk, front desk, live chat, technical support, table service, tenant relations, client relationships, complaint handling
  complaint handling: conflict resolution
  conflict resolution: complaint handling, mediation
  mediation: conflict resolution
  retail: store management, store operations, merchandising
  store operations: store management
  stocking: stock rotation, merchandising
  inventory management: cycle counts, stock rotation
  point of sale: Toast POS, Square POS, Clover POS, Aloha POS, Oracle MICROS, Lightspeed POS, cash handling
  cash handling: point of sale, petty cash
  payments: cash handling, point of sale, billing, invoicing

  food safety: ServSafe, HACCP
  food service: table service, food preparation, cooking, kitchen management, restaurant management, bartending, barista, catering
  food preparation: cooking, baking, kitchen management
  cooking: kitchen management
  hospitality: hotel operations, table service, bartending, restaurant management, catering, Opera PMS
  hotel operations: Opera PMS

  ERP: NetSuite, SAP, Oracle, Dynamics 365, JD Edwards, Microsoft Dynamics GP
  bookkeeping: QuickBooks, Xero, Tally, general ledger, journal entries
  general ledger: journal entries, month-end close, bookkeeping
  journal entries: general ledger
  month-end close: journal entries, accruals
  reconciliation: bookkeeping, month-end close
  accounts payable: Bill.com
  invoicing: billing, accounts receivable
  billing: invoicing
  collections: accounts receivable
  payroll: ADP, Gusto, Paychex, Paycom, Paylocity
  cost control: food cost, labor cost, P&L management
  budgeting: financial planning, P&L management
  financial planning: FP&A, budgeting, forecasting
  FP&A: financial planning, budgeting + forecasting
  taxation: tax preparation, GST, TDS
  tax preparation: taxation
  lending: loan processing
  loan processing: lending
  investment management: portfolio management, wealth management
  portfolio management: investment management, wealth management
  wealth management: investment management
  financial management: budgeting, P&L management
  financial analysis: financial modeling, variance analysis, valuation
  financial modeling: valuation
  financial reporting: financial statements, month-end close
  financial statements: financial reporting
  internal controls: SOX
  auditing: internal controls, SOX
  due diligence: mergers and acquisitions
  risk management: risk assessment
  risk assessment: risk management
  compliance: HIPAA, OSHA, SOX, regulatory affairs, statutory compliance, employment law, DOT regulations, building codes, environmental compliance, GMP, HACCP
  contract management: contract negotiation, contract drafting
  legal research: Westlaw, LexisNexis
  legal writing: contract drafting
  litigation: depositions, e-discovery, Relativity
  e-discovery: Relativity
  estate planning: probate
  intellectual property: patents, trademarks

  HRIS: Workday, ADP, BambooHR, UKG, Paycom, Paylocity, PeopleSoft, SAP SuccessFactors, Gusto, Paychex
  recruiting: talent acquisition, applicant tracking systems, iCIMS, job boards, Naukri
  talent acquisition: recruiting
  talent management: succession planning, workforce planning
  succession planning: talent management
  workforce planning: talent management, resource planning, capacity planning
  employee relations: labor relations
  labor relations: employee relations
  interviewing: recruiting
  applicant tracking systems: iCIMS
  learning and development: staff training, instructional design
  staff training: learning and development
  coaching: mentoring, staff training
  mentoring: coaching, precepting, tutoring
  team leadership: store management, restaurant management, sales management, kitchen management, salon management, technical leadership
  operations management: store operations, store management, restaurant management, hotel operations
  project management: PMP, CAPM, program management
  project planning: project management, Microsoft Project
  project scheduling: Microsoft Project, Primavera P6
  process improvement: continuous improvement, lean manufacturing, Six Sigma, kaizen, 5S, quality improvement
  continuous improvement: process improvement, Six Sigma, kaizen, lean manufacturing, 5S
  resource planning: capacity planning, workforce planning
  capacity planning: resource planning
  quality control: quality assurance, statistical process control
  quality assurance: quality control, software testing, test automation, quality management systems
  quality management systems: ISO 9001, ISO 13485, AS9100, IATF 16949
  root cause analysis: corrective actions, FMEA
  corrective actions: root cause analysis
  KPIs: OKRs

  supply chain: logistics, procurement, purchasing, demand planning
  logistics: shipping and receiving, freight forwarding, route planning, dispatching, fleet management, supply chain, import and export
  procurement: purchasing, strategic sourcing, purchase orders, SAP Ariba, Coupa
  purchasing: procurement, purchase orders, strategic sourcing
  strategic sourcing: procurement
  purchase orders: purchasing, procurement, accounts payable
  import and export: customs clearance, freight forwarding
  customs clearance: import and export
  freight forwarding: import and export
  warehouse: order picking, shipping and receiving, forklift, RF scanners, warehouse management system, pallet jack, reach truck
  material handling: forklift, pallet jack, reach truck, loading and unloading
  forklift: reach truck
  DOT regulations: electronic logs, pre-trip inspections, DOT medical card
  manufacturing: lean manufacturing, GMP, machining, assembly, CNC, injection molding, production planning, fabrication
  lean manufacturing: Six Sigma, kaizen, 5S, value stream mapping
  kaizen: lean manufacturing
  value stream mapping: lean manufacturing
  machine operation: CNC, machining, injection molding
  machining: CNC, Mastercam
  CNC: Mastercam
  equipment maintenance: preventive maintenance, HVAC, automotive repair
  preventive maintenance: equipment maintenance
  automotive repair: ASE certification
  HVAC: refrigeration, EPA certification
  refrigeration: HVAC
  aircraft maintenance: avionics
  facilities maintenance: facilities management
  facilities management: facilities maintenance
  work orders: CMMS
  power tools: hand tools
  hand tools: power tools
  workplace safety: OSHA, hazardous materials handling
  construction: carpentry, concrete, roofing, drywall, masonry, construction management
  construction management: construction administration, subcontractor management, Procore, Buildertrend
  cost estimating: quantity takeoffs, BOQ, quantity surveying, Xactimate, quoting, bidding
  BOQ: quantity surveying, quantity takeoffs
  quantity surveying: BOQ, quantity takeoffs
  bidding: tendering, RFPs, cost estimating
  tendering: bidding, RFPs
  RFPs: proposal writing, tendering, bidding
  quoting: cost estimating
  blueprint reading: schematics, technical drawings
  schematics: blueprint reading, technical drawings
  technical drawings: blueprint reading, schematics, CAD, AutoCAD, SolidWorks
  property management: Yardi, AppFolio, leasing, tenant relations
  real estate: real estate license, property management, leasing, multifamily
  CAD: AutoCAD, SolidWorks, Revit, CATIA, Creo, Autodesk Inventor, Siemens NX, Fusion 360, MicroStation, Civil 3D, SketchUp, Rhino 3D, Tekla
  BIM: Revit, Navisworks, Tekla
  GIS: ArcGIS
  FEA: ANSYS
  mechanical design: SolidWorks, CATIA, Creo, Autodesk Inventor, Siemens NX
  structural design: STAAD Pro, ETABS, SAP2000
  PCB design: Altium
  PLCs: Allen-Bradley, Studio 5000, FactoryTalk
  SCADA: HMI, Wonderware, FactoryTalk
  HMI: SCADA, Wonderware, FactoryTalk
  embedded systems: firmware, microcontrollers, Embedded C, RTOS
  firmware: embedded systems, microcontrollers, Embedded C
  microcontrollers: embedded systems, Embedded C
  FPGA: VHDL, Verilog
  hydrology: HEC-RAS, SWMM
  hydraulics: HEC-RAS
  stormwater: SWMM, StormCAD

  electronic health records: Epic, Cerner, Meditech, Allscripts, athenahealth, eClinicalWorks, NextGen Healthcare, PointClickCare
  medical records: electronic health records, charting, Epic, Cerner, Meditech, Allscripts, athenahealth, eClinicalWorks, NextGen Healthcare, PointClickCare
  charting: electronic health records, Epic, Cerner, PointClickCare
  patient care: patient assessment, medication administration, wound care, vital signs, personal care, RN, LPN, CNA
  patient assessment: triage
  personal care: CNA
  acute care: critical care, med-surg, emergency department, telemetry
  critical care: CCRN
  emergency department: CEN, TNCC
  care planning: treatment planning, case management
  treatment planning: care planning
  care coordination: case management, discharge planning
  medical billing: revenue cycle management
  medical coding: ICD-10, CPT coding
  ICD-10: medical coding
  CPT coding: medical coding
  revenue cycle management: medical billing
  medication administration: injections, IV therapy, immunizations
  specimen collection: phlebotomy
  injections: immunizations
  infection control: sterile technique, sterile processing
  sterile technique: sterile processing
  sterile processing: sterile technique
  chronic disease management: diabetes care
  primary care: family medicine, internal medicine
  family medicine: primary care
  laboratory testing: microbiology, molecular biology, PCR, ELISA, HPLC, chromatography, cell culture, flow cytometry
  molecular biology: PCR
  chromatography: HPLC
  analytical chemistry: HPLC, chromatography, mass spectrometry
  clinical trials: clinical research, Good Clinical Practice
  clinical research: clinical trials, Good Clinical Practice
  Good Clinical Practice: clinical research, clinical trials
  public health: epidemiology
  pharmacy: dispensing, compounding, CPhT, B.Pharm, D.Pharm, M.Pharm
  dispensing: pharmacy, CPhT
  mental health: psychiatry, psychotherapy, LCSW, LMFT, LPC, substance abuse treatment
  counseling: psychotherapy, LPC, LMFT, LCSW
  social work: LCSW
  applied behavior analysis: BCBA, RBT
  radiology: X-ray, CT scans, MRI, mammography, ARRT
  ultrasound: echocardiography, RDMS
  rehabilitation: physical therapy, occupational therapy, speech therapy
  personal training: group fitness, strength and conditioning
  group fitness: personal training
  strength and conditioning: personal training
  translation: language interpretation
  language interpretation: translation

  childcare: early childhood
  early childhood: childcare
  child development: early childhood
  lesson planning: curriculum development
  curriculum development: instructional design
  instructional design: e-learning
  e-learning: instructional design
  learning management systems: Canvas LMS, Blackboard, Google Classroom, Schoology, Moodle
  fundraising: grant writing, Blackbaud, DonorPerfect
  proposal writing: RFPs, grant writing, tendering, bidding
  nonprofit: fundraising, grant writing
  event planning: event marketing, trade shows

  CPR: BLS
  LPN: RN
  CNA: RN, LPN
  ADN: BSN, MSN
  BSN: B.Sc Nursing, MSN
  GNM: B.Sc Nursing, BSN
  ANM: GNM, B.Sc Nursing
  B.Pharm: M.Pharm
  D.Pharm: B.Pharm, M.Pharm
  EIT: PE license
  CCNA: CCNP, CCIE
  CCNP: CCIE
  PHR: SPHR
  SHRM-CP: SHRM-SCP
  LMSW: LCSW
  EMT: paramedic
  CAPM: PMP
  driver's license: CDL
`

/** What a post asks for, and the names that show it. */
export const IMPLIED_BY = new Map(
  TABLE.trim()
    .split(/\s*\n\s*/)
    .map((l) => {
      const at = l.indexOf(': ')
      return [l.slice(0, at), l.slice(at + 2).split(', ')] as const
    })
)

/** The name in a resume that shows this one: "React", or "React and Node.js" for who does both ends. */
export function impliedBy(name: string, named: { has(name: string): boolean }): string | undefined {
  const has = (n: string): boolean => named.has(n)
  for (const way of IMPLIED_BY.get(name) ?? []) {
    const both = way.split(' + ')
    const shown = both.map((n) => (has(n) ? n : both.length > 1 ? IMPLIED_BY.get(n)?.find(has) : undefined))
    if (shown.every(Boolean)) return shown.join(' and ')
  }
  return undefined
}
