/**
 * What job posts ask for outside software, a line each: the name, then other ways people write it.
 * A * stands for up to five words, a # for a number.
 */

/** Licenses and certificates. */
export const CREDENTIALS = `
  RN: registered nurse, registered nurses, RN license, RN licensure
  LPN: LVN, licensed practical nurse, licensed practical nurses, licensed vocational nurse, licensed vocational nurses
  CNA: certified nursing assistant, certified nurse assistant, certified nurse aide, STNA
  nurse practitioner: APRN, FNP, ARNP, advanced practice registered nurse, CRNP
  physician assistant: PA-C
  BSN: bachelor of science in nursing, bachelor's degree in nursing
  B.Sc Nursing: BSc Nursing, B.Sc. Nursing, B.Sc (Nursing), BSc (Nursing), B.Sc. (Nursing)
  MSN: master of science in nursing, master's degree in nursing
  ADN: associate degree in nursing, associate's degree in nursing
  BLS: basic life support, BCLS, basic cardiac life support
  ACLS: advanced cardiac life support, advanced cardiovascular life support
  PALS: pediatric advanced life support
  NRP: neonatal resuscitation program, neonatal resuscitation
  TNCC: trauma nursing core course
  CCRN
  CNOR
  CEN: certified emergency nurse
  ARRT: American Registry of Radiologic Technologists
  RDMS: ARDMS
  CST: certified surgical technologist
  RRT: registered respiratory therapist
  EMT: emergency medical technician
  paramedic: EMT-P, paramedic license, paramedic certification
  medical assistant certification: certified medical assistant, CCMA, registered medical assistant
  CPhT: certified pharmacy technician, PTCB
  B.Pharm: B.Pharma, BPharm, B. Pharm, B. Pharma, bachelor of pharmacy
  D.Pharm: D.Pharma, DPharm, D. Pharm, diploma in pharmacy
  M.Pharm: M.Pharma, MPharm, M. Pharm, master of pharmacy
  GNM: general nursing and midwifery
  ANM: auxiliary nurse midwife, auxiliary nursing and midwifery
  MBBS: M.B.B.S, M.B.B.S.
  BDS: B.D.S, B.D.S.
  DMLT: diploma in medical laboratory technology
  nursing council registration: registered with the nursing council, state nursing council
  AHPRA registration: AHPRA, AHPRA registered, registered with AHPRA, registration with AHPRA, Australian Health Practitioner Regulation Agency
  NMC registration: NMC PIN, NMC registered, registered with the NMC, registered with NMC, registration with the NMC, Nursing and Midwifery Council
  HCPC registration: HCPC, HCPC registered, registered with the HCPC, registration with the HCPC, Health and Care Professions Council
  DEA license: DEA registration, DEA certification, DEA
  board certification: board certified, board eligible, board-eligible
  LCSW: licensed clinical social worker, LICSW
  LMSW: licensed master social worker
  LMFT: licensed marriage and family therapist
  LPC: licensed professional counselor, LMHC, licensed mental health counselor, LPCC
  BCBA: board certified behavior analyst
  RBT: registered behavior technician
  CPR: cardiopulmonary resuscitation, AED
  first aid
  ServSafe: food handler card, food handler's card, food handlers card, food handler certification, food handler certificate, food handler permit, food handler's permit, food handlers permit, food manager certification, food protection manager
  QTS: qualified teacher status
  teaching certificate: teaching license, teacher certification, teaching certification, teaching credential, certified teacher, teacher license
  B.Ed: B.Ed., B. Ed, BEd, bachelor of education
  D.El.Ed: D.El.Ed., D.Ed, D.Ed.
  CTET: central teacher eligibility test, TET, teacher eligibility test
  UGC NET: NET/SET, NET/SLET, CSIR NET, UGC-NET
  CPA: certified public accountant
  chartered accountant: chartered accountancy, qualified CA, CA Inter, CA Intermediate, CA Final, semi-qualified CA, CA
  company secretary: qualified CS, CS Inter, CS Executive, CS
  cost accountant: ICWA, ICWAI, cost and management accountant, cost & management accountant
  CFA: chartered financial analyst
  CFP: certified financial planner
  CIA: certified internal auditor
  CISA: certified information systems auditor
  enrolled agent
  ACCA
  Series 7: Series 63, Series 65, Series 66, Series 6, FINRA license, FINRA licenses, FINRA registration, FINRA registrations, FINRA registered
  NMLS: mortgage license
  insurance license: property and casualty license, P&C license, life and health license, life insurance license, health insurance license, licensed insurance agent
  IRDA certification: IRDAI certification, IRDAI, IRDA
  NISM certification: NISM, AMFI certification, AMFI
  real estate license: licensed real estate agent, licensed realtor, brokerage license
  notary: notary public
  bar admission: admitted to the bar, state bar, bar license, licensed attorney, licensed to practice law, member of the bar
  Juris Doctor: Juris Doctorate, J.D.
  PMP: project management professional
  CAPM
  CSM: certified scrum master, scrum master certification
  SHRM-CP: SHRM certification, SHRM certified
  SHRM-SCP
  PHR: professional in human resources
  SPHR
  CSCP: certified supply chain professional
  PE license: professional engineer, PE certification, PE registration, professional engineering license, PE
  EIT: engineer in training, FE exam, engineering intern certification
  registered architect: architect license, licensed architect
  LEED: LEED AP, LEED certification, LEED accreditation
  CISSP: certified information systems security professional
  CISM
  CompTIA Security+: Security+
  CompTIA A+: A+ certification, A+ certified
  CompTIA Network+: Network+
  CCNA
  CCNP
  CCIE
  ITIL
  CDL: commercial driver's license, commercial drivers license, commercial driver license, Class A license, Class B license
  driver's license: drivers license, driver license, driving licence, driving license, driver's licence
  clean driving record: good driving record, safe driving record, acceptable driving record, satisfactory driving record, driving record, MVR, motor vehicle record, motor vehicle report
  DOT medical card: DOT physical, medical examiner's certificate, DOT med card
  hazmat endorsement: hazmat, hazardous materials endorsement, hazardous materials * endorsement, hazardous materials * endorsements
  TWIC: TWIC card
  EPA certification: EPA 608, EPA Section 608, EPA universal, EPA Universal certification
  ASE certification: ASE certified, ASE certifications, ASE
  journeyman license: journeyman, journeyman electrician, journeyman plumber, master electrician, master plumber
  A&P license: A&P certification, airframe and powerplant, A&P mechanic
  cosmetology license: cosmetologist license, barber license, barbering license, hair stylist license, licensed cosmetologist, licensed barber, licensed cosmetologists
  esthetician license: licensed esthetician, esthetics license
  massage therapy license: licensed massage therapist, LMT
  guard card: security guard license, guard license, security license
  security clearance: secret clearance, top secret clearance, top secret, TS/SCI, public trust, DoD clearance, active clearance, secret security clearance
  alcohol server certification: alcohol server permit, TIPS certified, TIPS certification, BASSET, RBS certification
`

/** Software people use outside software companies. */
export const PROGRAMS = `
  Microsoft Office: MS Office, Office 365, Microsoft 365, Office suite, Microsoft Suite, MS Office Suite, O365
  Word: Microsoft Word, MS Word
  PowerPoint: Power Point, PPT
  Outlook: Microsoft Outlook, MS Outlook
  Microsoft Teams: MS Teams, Teams
  Microsoft Access: MS Access
  Microsoft Project: MS Project
  Visio
  SharePoint
  Google Workspace: G Suite, GSuite, Google Suite, Google Docs, Google Drive
  Google Sheets
  Google Classroom
  Zoom
  Slack
  Asana
  Trello
  Monday.com
  Airtable
  Smartsheet
  Zapier
  Miro
  DocuSign
  Adobe Acrobat
  Google Ads: AdWords
  Meta Ads: Facebook Ads
  LinkedIn Ads
  Marketo
  Pardot
  Mailchimp
  Constant Contact
  Klaviyo
  Hootsuite
  Sprout Social
  Semrush
  Ahrefs
  Google Tag Manager: GTM
  Adobe Analytics
  Canva
  Adobe Creative Suite: Adobe Creative Cloud, Creative Cloud, Adobe Suite
  Photoshop
  Illustrator
  InDesign
  Lightroom
  Premiere Pro: Adobe Premiere
  After Effects
  Final Cut Pro
  Blender
  LinkedIn Sales Navigator: Sales Navigator
  ZoomInfo
  Zendesk
  Freshdesk
  Intercom
  OpenTable
  Toast POS: Toast
  Opera PMS
  QuickBooks
  Tally: Tally ERP, Tally ERP 9, Tally.ERP 9, Tally.ERP9, TallyPrime, Tally Prime
  Zoho: Zoho Books, Zoho CRM, Zoho One
  Xero
  Sage
  NetSuite
  SAP
  Oracle: Oracle ERP, Oracle EBS, Oracle Financials
  Dynamics 365: Microsoft Dynamics, MS Dynamics, Dynamics CRM
  JD Edwards: JDE
  Hyperion
  Concur: SAP Concur
  Bloomberg
  Workday
  ADP
  Naukri: Naukri.com
  Paychex
  Paycom
  Paylocity
  UKG: Kronos, UltiPro
  PeopleSoft
  BambooHR
  SAS
  SPSS
  Stata
  Minitab
  Alteryx
  Qlik: QlikView, Qlik Sense
  VBA: Excel macros
  Yardi
  AppFolio
  AutoCAD
  Civil 3D: AutoCAD Civil 3D
  Revit
  SolidWorks
  SketchUp
  CATIA
  Creo
  Autodesk Inventor
  MicroStation
  ANSYS
  Simulink
  LabVIEW
  Altium
  Bluebeam: Bluebeam Revu
  Procore
  Primavera P6: Primavera
  HEC-RAS
  SWMM
  StormCAD
  Epic: Epic charting, Epic EHR, Epic EMR
  Cerner
  Meditech
  Dentrix
  Eaglesoft
  Westlaw

  Canvas LMS: Canvas Learning Management System
  Blackboard
  PowerSchool
  Infinite Campus
  Schoology
  Moodle
  Seesaw
  Calendly
  Basecamp
  ClickUp
  Microsoft Planner: MS Planner
  Google Forms
  SurveyMonkey
  Qualtrics
  Typeform

  Google Search Console
  Looker Studio: Google Data Studio
  Salesforce Marketing Cloud: ExactTarget, SFMC, Sales Force Marketing Cloud
  ActiveCampaign
  Braze
  Sprinklr
  Magento: Adobe Commerce
  WooCommerce
  BigCommerce
  Squarespace
  Wix
  Drupal
  Amazon Seller Central: Seller Central
  Adobe XD
  CorelDRAW
  DaVinci Resolve
  Pro Tools
  Cinema 4D
  3ds Max: 3D Studio Max
  ZBrush

  Salesloft
  Outreach.io
  Gorgias
  Five9
  Genesys
  RingCentral
  Avaya

  7shifts
  Resy
  Square POS: Square Point of Sale
  Clover POS
  Aloha POS: NCR Aloha
  Oracle MICROS: MICROS POS, MICROS Simphony
  Lightspeed POS
  Restaurant365
  HotSchedules
  Mindbody

  SAP Ariba: Ariba
  Coupa
  Kinaxis
  Blue Yonder: JDA
  Microsoft Dynamics GP: Great Plains, Dynamics GP
  Sage 300: Timberline
  Bill.com
  Expensify
  Gusto
  SAP SuccessFactors: SuccessFactors, SAP Success Factors
  iCIMS
  Blackbaud: Raiser's Edge, Raisers Edge
  DonorPerfect

  Siemens NX: Unigraphics
  Mastercam
  Fusion 360
  Rhino 3D: Rhinoceros 3D
  Lumion
  Enscape
  Navisworks
  Tekla
  STAAD Pro: STAAD.Pro, STAAD
  ETABS
  SAP2000
  Studio 5000: RSLogix, RSLogix 5000
  FactoryTalk
  Wonderware
  ArcGIS: ArcMap, Esri
  Trimble
  Buildertrend
  Xactimate
  CCC ONE
  Mitchell Estimating
  ServiceTitan
  Housecall Pro
  Jobber

  PointClickCare
  Allscripts: Veradigm
  NextGen Healthcare: NextGen EHR
  Open Dental
  Pyxis
  Omnicell
  REDCap
  GraphPad Prism
  JMP
  NVivo
  LexisNexis: Lexis Advance
  Clio
  Relativity
  Sitecore
  Contentful
  Allen-Bradley
`

/** Everyday work, by where it is done. */
export const EVERYDAY = `
  calendar management: calendars, calendar coordination, diary management, schedule meetings, scheduling meetings, coordinate meetings, meeting coordination, arrange meetings, arranging meetings
  appointment scheduling: schedule appointments, scheduling appointments, scheduled appointments, book appointments, booking appointments, appointment setting, patient scheduling, schedule patients, scheduling patients
  travel arrangements: travel booking, travel planning, travel coordination, arrange * travel, arranged * travel, arranging * travel, book * travel, booked * travel, book * trips, booked * trips, itineraries
  expense reports: expense report, expense reporting, expense tracking, expense management
  meeting minutes: take minutes, took minutes, taking minutes, minute taking
  board meetings: board meeting
  correspondence
  presentations: presentation decks
  data entry: data input, enter data, entering data
  back office: back-office, back office operations, back end operations, non-voice process, non voice process
  10-key: ten-key
  typing: WPM, typing speed, keyboarding, English typing, Hindi typing
  record keeping: recordkeeping, records management, accurate records, maintain records, maintaining records
  document management: document preparation, file management, filing, document filing, scanning documents, scan documents
  document control: document controller
  administrative support: administrative assistance, administrative duties, administrative tasks, clerical, clerical support, clerical duties, clerical tasks, secretarial
  front desk: reception, receptionist, greet visitors, greeted visitors, greeting visitors
  answering phones: answer phones, answered phones, answer * calls, answered * calls, answering * calls, screen * calls, screened * calls, phone calls, switchboard, phone etiquette, telephone etiquette, multi-line phone, multi-line phones
  office management: office administration, office operations
  office equipment: copiers, fax machines, fax machine, photocopiers
  mail handling: mail processing, sort mail, sorting mail, distribute mail, incoming mail
  confidentiality: confidential information, confidential, discretion, discreet

  3D modeling: 3D modelling, 3D rendering, 3D models
  motion graphics: motion design
  animation: animator, 2D animation, 3D animation, character animation
  typography
  print production: press checks, prepress, pre-press
  packaging design: package design, packaging
  graphic design: graphic designer
  marketing materials: marketing collateral, brochures, flyers, promotional materials, sales collateral
  web design: website design, web designing
  interior design
  illustration
  photography
  video production: videography, videographer, shoot video
  video editing: edit videos, edited videos, editing videos, video editor
  storytelling
  copywriting: write copy, writing copy
  proofreading: proofread, copy editing, copyediting, copy-editing
  journalism: news writing, reporting news
  content strategy
  content marketing
  content creation: create content, creating content, created content, content development, social media content
  content writing: content writer, article writing, blog writing, blog posts, blogging, blogs
  content management systems: CMS, content management system
  digital marketing: online marketing, internet marketing, digital campaigns
  email marketing: email campaigns, email campaign
  newsletters: newsletter
  paid media: paid acquisition, paid social, paid advertising
  PPC: pay-per-click, paid search
  SEM: search engine marketing
  advertising: ad campaigns, digital advertising, display advertising
  media planning: media buying, media plans
  lifecycle marketing
  marketing automation
  marketing campaigns: campaign management, campaign performance, campaigns
  marketing strategy: marketing strategies, marketing plans, marketing plan
  product marketing
  influencer marketing: influencers, influencer
  event marketing: experiential marketing, field marketing
  social media: social media management, social media marketing, Instagram, Facebook, TikTok
  community management: online community
  brand strategy
  brand management: brand guidelines, brand awareness, branding
  market research: market analysis, market trends, market intelligence, consumer insights, focus groups
  competitive analysis: competitor analysis, competitive intelligence, competitor research, competitive research, competitive landscape
  lead generation: generate leads, generated leads, generating leads, qualified leads
  landing pages: landing page
  e-commerce: online store, online sales
  public relations: media relations
  press releases: press release
  event planning: event coordination, event management, plan * events, planned * events, planning * events, coordinate * events, coordinated * events, coordinating * events, organize * events, organized * events, organise * events, organised * events
  trade shows: trade show, tradeshows
  fundraising: donor relations, donor cultivation, donor stewardship, major gifts, annual giving, donors
  grant writing: grant proposals, grant applications
  grant management: grants management, grant administration, grant reporting
  volunteer management: volunteer coordination, manage volunteers, coordinate volunteers, recruit volunteers
  community outreach: community engagement, community relations, outreach
  nonprofit: non-profit, non-profits, nonprofits
  public speaking

  account management: account manager, manage accounts, managing accounts, key accounts, strategic accounts
  business development: develop new business, new business development
  prospecting: prospect for, prospect new
  cold calling: cold calls, cold called
  outside sales: field sales, territory sales, door-to-door, direct sales
  inside sales: phone sales, telephone sales, telesales, telemarketing, telecalling, tele calling, tele-calling, telecaller, telecallers, tele caller
  consultative selling: consultative sales, solution selling, solution sales, value-based selling
  closing sales: close sales, closing deals, close deals, closed deals, closed sales
  sales presentations: sales presentation, sales pitches
  sales goals: sales targets, sales target, sales goal, sales quota, sales quotas, sales plan, quota, quotas
  sales strategy: sales strategies, sales planning
  sales management: sales team management, manage * sales team, sales leadership
  territory management: sales territory
  sales pipeline: pipeline management
  channel sales: channel partners, channel partner, channel management, channel development
  dealer management: dealer network, dealer development, dealer relations, dealers, distributor management, distributors, distribution network, distribution channels
  corporate sales: institutional sales
  FMCG: fast moving consumer goods, fast-moving consumer goods, CPG, consumer packaged goods
  insurance sales: bancassurance, sell insurance, selling insurance, life insurance sales
  B2B: business-to-business
  B2C: business-to-consumer
  CRM: CRM software, customer relationship management
  customer retention: client retention
  contract negotiation: contract negotiations, negotiate * contracts, negotiated * contracts, negotiating * contracts
  negotiation: negotiations, negotiate, negotiated, negotiating
  client relationships: customer relationships, client relations, customer relations, relationship building, relationship management, building relationships, build relationships
  product demonstrations: product demos, demos, demonstrate products
  product knowledge: knowledge of products
  quoting: price quotes, sales quotes, prepare quotes, quotations
  proposal writing: proposals, proposal development, proposal preparation
  RFPs: RFP, RFP responses, requests for proposal, request for proposal, requests for proposals
  bidding: bids, bid preparation, bid management, bid process, bid documents, bid packages
  tendering: tender documents, tender preparation, e-tendering
  retail: retail management, retail sales, retail experience
  store management: store manager, manage a store, retail store management
  merchandising: visual merchandising, merchandise displays, product displays, floor displays, floor sets, planograms, planogram, merchandiser, merchandisers
  apparel: garments, garment, textiles, textile
  stocking: restocking, restock, stock shelves, stocking shelves, stocked shelves, replenishment, replenish
  loss prevention: shrink, shrinkage, asset protection, theft prevention
  point of sale: POS, POS systems, POS system, cash register, cash registers, cashier, cashiering
  cash handling: cash management, handle cash, handled cash, handling cash, handles cash, bank deposits, balance registers, balanced registers, cash drawer, cash drawers, cash control, cash transactions
  upselling: upsell, upsold, add-on sales, suggestive selling, suggestive sales
  cross-selling: cross-sell, cross-sold, cross-sales
  store operations: store opening, opening and closing duties, opening and closing procedures, open and close the store, opened and closed the store, opening and closing the store
  customer service: customer support, customer care, guest service, guest services, client service, customer experience, guest relations, customer assistance, guest experience
  customer satisfaction: CSAT, satisfaction score, satisfaction scores, guest satisfaction, client satisfaction
  customer success
  conflict resolution: de-escalation, conflict management, dispute resolution
  complaint handling: complaints, complaint resolution, complaint management, customer concerns, guest concerns
  mediation
  live chat: chat support, chats, chat process
  call center: call centre, contact center, contact centre, inbound calls, outbound calls, BPO, voice process, international voice, domestic voice, inbound process, outbound process, inbound and outbound, inbound/outbound
  SaaS

  restaurant management: restaurant operations, restaurant manager, restaurant general manager, front of house, FOH
  kitchen management: kitchen operations, kitchen manager, back of house, BOH
  HACCP: HAACP
  food safety: food hygiene, food safety standards, food safety regulations, safe food handling, food handling
  food preparation: food prep, knife skills, meal preparation, meal prep, prepare food, preparing food, prep cook
  cooking: line cook, line cooks, culinary, grilling, cook meals, cooking meals
  baking: pastry, pastries, bread making
  menu planning: menu development, menu design, menus, recipe development
  food service: foodservice, food and beverage, F&B, food & beverage, serving food, serve food
  food cost: food costs, food cost control
  portion control
  table service: waiting tables, wait tables, waited tables, fine dining, full-service restaurant, taking orders, take orders, order taking
  bartending: bartender, mixology, cocktails, craft cocktails
  barista: espresso, coffee preparation, latte art
  catering: banquets, banquet
  hotel operations: hotel management, front office, guest check-in, check-in and check-out, hotel experience
  hospitality: hospitality industry, hospitality management, hospitality experience
  housekeeping
  cleaning: sanitizing, janitorial, sanitation, custodial, mopping, sweeping, vacuuming, disinfecting
  laundry
  stock rotation: rotate stock, FIFO

  P&L management: P&L, P&Ls, profit and loss, P & L, profitability
  cost control: cost reduction, control costs, controlling costs, controlled costs, cost savings, expense control, cost management, cost containment, reduce costs, reduced costs
  labor cost: labor costs, labour cost, labour costs, labor cost control, labor management
  budgeting: budget management, budgets, budget
  forecasting: forecasts, forecast
  financial planning
  FP&A: financial planning and analysis, financial planning & analysis
  financial modeling: financial modelling, financial models, financial model
  financial reporting: financial reports
  financial analysis
  financial management: fiscal management
  financial statements: balance sheets, balance sheet, income statements, finalization of accounts, finalisation of accounts, accounts finalization, accounts finalisation
  cash flow: cash flow management, cash flow analysis, cash flow forecasting
  working capital: working capital management
  general ledger: GL
  journal entries: journal entry, voucher entry, voucher entries, vouchers, vouching
  month-end close: month-end, monthly close, month-end closing, close * books, closing * books, closed * books, year-end close
  reconciliation: reconciliations, reconcile, reconciled, reconciles, reconciling
  accounts payable: AP, A/P
  accounts receivable: AR, A/R
  invoicing: invoices, invoice processing, invoice
  billing
  payments: payment, payment processing
  petty cash: petty cash management, petty cash handling
  collections: debt collection, past due accounts, past-due accounts, delinquent accounts, collection calls
  bookkeeping
  payroll
  fixed assets: fixed asset
  depreciation
  accruals
  variance analysis: variances, variance
  cost accounting
  public accounting
  revenue recognition: ASC 606
  tax preparation: tax returns, tax return, income tax returns, ITR filing, VAT returns
  taxation: tax compliance, tax planning, tax research, sales tax, use tax, income tax, corporate tax, direct tax, direct taxation, direct taxes, indirect tax, indirect taxation, indirect taxes
  GST: GST returns, GST return, GST filing, GSTR, goods and services tax
  TDS: TDS returns, TDS return, TDS filing, tax deducted at source
  statutory compliance: statutory compliances, labour law compliance, PF and ESI, PF & ESI, PF/ESI, PF, ESI, ESIC, EPFO
  auditing: audit, audits, auditors, statutory audit, tax audit, stock audit
  internal controls: internal control, financial controls
  SOX: Sarbanes-Oxley
  GAAP: U.S. GAAP
  IFRS
  credit analysis: credit risk, credit reports
  lending: loan origination, mortgage lending, consumer lending, commercial lending, mortgages, loans, consumer loans, commercial loans
  loan processing: loan documentation, loan processor
  banking: retail banking, teller, CASA
  investment management: asset management
  portfolio management
  wealth management
  mutual funds: mutual fund
  investment banking
  mergers and acquisitions: M&A, mergers & acquisitions
  retirement planning
  valuation: valuations
  due diligence
  underwriting
  property and casualty: P&C insurance, commercial insurance
  claims processing: insurance claims, process claims, processing claims, medical claims, claims management, claims handling, claims adjusting
  ERP: ERP system, ERP systems, enterprise resource planning
  pivot tables: pivot table, PivotTables
  VLOOKUP: XLOOKUP, vlookups

  talent acquisition
  recruiting: recruitment, recruit, recruited, hire * train, hire and onboard, hired * trained, screen applicants, screen candidates, screened applicants, screened candidates, hiring, sourcing candidates, headhunting, head hunting, head-hunting, campus hiring, campus recruitment
  job boards: job portals, job portal
  interviewing: conduct interviews, conducting interviews, conducted interviews, interview candidates, interviewed candidates
  applicant tracking systems: applicant tracking system, Greenhouse ATS, Taleo
  onboarding: onboard, onboarded, offboarding, new hire orientation, new employee orientation, joining formalities, induction
  labor relations: labour relations, industrial relations, collective bargaining, union relations
  employee relations: grievance handling, grievance redressal, employee grievances
  employment law: labor laws, labor law, employment laws, employment regulations
  leave administration: leave management, leaves of absence
  benefits administration: benefits enrollment, open enrollment, administer * benefits, administered * benefits
  performance management: performance reviews, performance review, performance evaluations, performance evaluation, performance appraisals
  talent management: talent development
  succession planning
  workforce planning
  learning and development: L&D, training programs, training program, employee development, staff development, training needs, training need identification
  staff training: train new, trained new, training new, trained #, train * associates, train * staff, trained * staff, training * staff, trained * associates, train * team, trained * team, training and development
  coaching: coach, coached
  team leadership: team management, people management, staff management, lead * team, led * team, leading * team, lead * crew, lead #, led #, manage * team, managed * team, managing * team, supervise, supervises, supervised, supervising, supervision, staff supervision, supervisory
  scheduling: weekly schedules, weekly schedule, staff schedules, work schedules, employee schedules, staff rota, weekly rota, rotas, rostering, staff scheduling, employee scheduling, schedule * staff, schedule * employees, schedule * team
  HRIS: HRMS

  project management: manage projects, managing projects, managed projects
  program management
  project planning: project plans, project plan, project coordination, project execution
  project scheduling: project schedules, project schedule, construction schedules
  change management
  operations management: business operations, operational excellence, daily operations, day-to-day operations
  strategic planning: strategy development, business strategy, strategic plans, strategic plan
  continuous improvement: continuous process improvement
  process improvement: process improvements, improve processes, improved processes, process optimization
  business analysis: business analyst, requirements gathering, gather requirements, gathering requirements, business requirements, requirements analysis
  stakeholder management: stakeholder engagement, stakeholder relations, manage stakeholders, managing stakeholders, stakeholder communication, engage stakeholders
  resource planning: resource allocation, resource management
  capacity planning
  policy development: develop policies, developing policies, policy implementation, policy analysis
  risk management: risk mitigation, manage risk
  risk assessment: risk assessments, risk analysis
  risk modeling: risk models, risk model
  compliance: regulatory compliance, regulatory requirements
  regulatory affairs: regulatory submissions
  quality control: QC, quality checks, quality inspection, quality inspections, final inspection, final inspections, incoming inspection, incoming inspections, in-process inspection, in-process inspections
  quality assurance: QA
  quality management systems: QMS, quality management system, ISO standards
  ISO 9001
  ISO 13485
  AS9100
  IATF 16949: TS 16949
  NABH
  NABL
  quality improvement: performance improvement, quality initiatives
  root cause analysis: root cause
  corrective actions: corrective action, CAPA, corrective and preventive actions, corrective and preventive action, corrective and preventative actions
  product strategy
  product discovery
  product development: new product development
  roadmap: roadmaps, roadmapping
  OKRs: OKR
  KPIs: KPI, key performance indicators
  PRDs: PRD
  go-to-market: GTM strategy, GTM
  SOPs: SOP, standard operating procedures
  workshops: facilitate workshops, facilitating workshops, run workshops
  report writing: write reports, writing reports, written reports, incident reports, incident report, incident reporting
  data analysis: analyze data, analyse data, analyzed data, analysed data, analyzing data, data analytics, analyze * data
  data collection: collect data, collecting data, collected data, data gathering
  data visualization: data visualisation, visualize data
  statistical analysis: statistical significance, statistical methods, statistical modeling
  statistics
  quantitative analysis: quantitative research
  qualitative research: qualitative analysis
  dashboards: dashboard
  MIS reporting: MIS reports, MIS report, MIS, management information system
  business intelligence: BI tools, BI
  fraud prevention: fraud detection

  procurement: sourcing
  purchasing
  strategic sourcing
  purchase orders: purchase order
  vendor management: manage vendors, managing vendors, vendor relationships, vendor relations, supplier relationships, supplier management, vendor development, vendor negotiation
  contract management: contract administration, contracts management, manage contracts, contract review
  inventory management: inventory control, inventory, stock control, manage inventory, stock management, store keeping, storekeeping, stores management
  cycle counts: cycle count, cycle counting, inventory counts, physical inventory, stocktakes, stocktaking
  logistics
  supply chain: supply chain management
  demand planning: demand forecasting
  production planning: production scheduling, production schedules, production schedule, master scheduling
  customs clearance: customs compliance, customs brokerage, customs documentation
  freight forwarding: freight forwarder
  import and export: international shipping, import export, import/export, export documentation, import documentation, shipping documentation, EXIM
  warehouse: warehousing
  order processing: order entry, process orders, processing orders, processed orders, order management
  forklift: forklifts, fork lift, forklift operation
  reach truck: reach trucks
  pallet jack: pallet jacks
  RF scanners: RF scanner, RF scanning, RF guns, RF gun
  warehouse management system: warehouse management systems, WMS
  order picking: picking, pickers, order fulfillment, order fulfilment
  packing: packers, packaging, pack orders, packing orders
  shipping and receiving: shipping & receiving, shipping/receiving, receiving and shipping, goods in, shipping, receive shipments, receiving shipments, receive deliveries, receiving deliveries
  loading and unloading: load and unload, loading/unloading, loading & unloading, loaded * trucks, unloaded * trucks, unload trucks, load trucks, unloading trucks, loading trucks, unload freight
  material handling: materials handling, move materials, moving materials, freight handling
  bills of lading: bill of lading, BOL, BOLs
  route planning
  deliveries: delivery routes, deliver packages, package delivery, route delivery, delivery driver
  dispatching: dispatch
  pre-trip inspections: pre-trip inspection, pre-trip, vehicle inspections, vehicle inspection
  DOT regulations: DOT compliance, FMCSA, hours of service, FMCSR
  electronic logs: ELD, electronic logging
  fleet management: fleet maintenance

  manufacturing: manufacturing environment, production environment
  assembly: assembly line, assemble parts, assembling, assemble products
  machine operation: operate machinery, operating machinery, machine operator, operate * machines, operated * machines, operating * machines, operate * machine
  CNC: CNC machining, CNC machines, CNC machine, CNC programming, G-code
  machining: machinist, lathe, lathes, milling machines, milling machine
  welding: welder, MIG, TIG
  fabrication: metal fabrication, sheet metal
  soldering
  injection molding
  5S
  lean manufacturing: lean principles, lean methodologies, lean methodology
  Six Sigma: Lean Six Sigma, Green Belt, Black Belt, DMAIC
  kaizen
  value stream mapping
  statistical process control: SPC
  FMEA: PFMEA, DFMEA
  GMP: cGMP, GMPs, good manufacturing practices, good manufacturing practice
  precision measurement: calipers, micrometers, measuring instruments, precision instruments
  calibration: calibrate, calibrating
  GD&T: geometric dimensioning and tolerancing
  PLCs: PLC, plc, PLC programming, programmable logic controllers
  instrumentation: instrumentation and control, I&C
  SCADA
  HMI: HMIs, HMI programming, human-machine interface
  hydraulic systems: hydraulics and pneumatics, hydraulic and pneumatic
  pneumatics: pneumatic systems
  robotics: robots
  equipment maintenance: equipment repair, equipment repairs, machine maintenance, repair equipment, maintain equipment, maintenance and repair, maintenance and repairs, repairs and maintenance
  preventive maintenance: preventative maintenance
  facilities maintenance: building maintenance, facility maintenance
  facilities management: facility management
  work orders: work order, maintenance requests
  CMMS: computerized maintenance management system, computerized maintenance management systems, computerized maintenance management software
  OSHA: OSHA 10, OSHA 30
  hazardous materials handling: handling * hazardous materials, handle * hazardous materials, disposal of * hazardous materials, transport * hazardous materials, transporting * hazardous materials, hazardous materials regulations, hazardous waste
  workplace safety: health and safety, safety rules, safety procedures, safety policies, safety standards, safety regulations, safety compliance, safety protocols, safety training, safe work practices, PPE, personal protective equipment
  power tools
  hand tools
  blueprint reading: blueprints, read blueprints, reading blueprints
  schematics: wiring diagrams, schematic diagrams
  technical drawings: engineering drawings, mechanical drawings
  construction: construction industry, commercial construction, residential construction
  carpentry: wood framing, finish carpentry
  plumbing
  electrical work: electrical wiring, wiring, electrical systems, electrical repairs, electrical repair, electrical installation
  HVAC: HVAC systems, air conditioning, heating and cooling
  refrigeration: refrigeration systems
  painting
  drywall
  masonry: bricklaying
  concrete: concrete work
  roofing
  heavy equipment: heavy machinery, excavator, excavators, bulldozer, backhoe, skid steer
  pest control
  landscaping: groundskeeping, grounds maintenance, lawn care, gardening, irrigation
  automotive repair: auto repair, vehicle repair, vehicle maintenance, brakes, diesel engines, diesel engine
  aircraft maintenance
  avionics
  security patrols: patrol, patrols, patrolling
  access control
  surveillance: CCTV, security cameras
  emergency response: respond to emergencies, first responder, emergency preparedness, emergency management
  law enforcement
  investigations: investigation, investigate

  property management: apartment management, property manager
  multifamily
  leasing: lease agreements, lease renewals, lease administration, leases
  tenant relations: resident relations, tenants
  real estate

  CAD: computer-aided design, computer aided design, CAD software, CADD
  BIM: building information modeling
  FEA: finite element analysis
  GIS: QGIS, geographic information systems, geographic information system
  civil engineering: civil design
  mechanical engineering
  electrical engineering: electrical design
  chemical engineering
  structural engineering
  industrial engineering
  environmental engineering
  systems engineering
  geotechnical engineering: geotechnical
  transportation engineering: roadway design, traffic engineering, highway design
  process engineering
  mechanical design
  land development: site development, site design
  stormwater: storm water, storm sewer, storm sewers
  drainage: drainage plans, drainage reports
  grading plans: site grading, grading and drainage
  erosion control: SWPPP, SWPPPs, stormwater pollution prevention
  hydrology: hydrologic
  hydraulics: hydraulic calculations
  water treatment: wastewater treatment, wastewater
  surveying: topographic surveys, topographic survey, land surveying
  permitting: permits, permit applications
  building codes: building code, code compliance
  cost estimating: cost estimates, cost estimate, cost estimation, estimating, estimation, rate analysis
  BOQ: bill of quantities, bills of quantities
  quantity surveying: quantity surveyor
  quantity takeoffs: takeoffs, quantity take-offs
  RFIs: RFI
  submittals
  change orders: change order
  subcontractor management: subcontractors, subcontractor
  construction administration
  construction management
  site inspections: site visits, site inspection, field inspections
  structural design: structural analysis
  commissioning
  technical writing: technical documentation, technical reports, technical report writing
  environmental compliance: environmental regulations, EPA regulations
  PCB design: PCB layout, printed circuit boards, printed circuit board, circuit design
  embedded systems: embedded software
  firmware: firmware development
  microcontrollers: microcontroller
  FPGA: FPGAs
  VHDL
  Verilog: SystemVerilog, System Verilog
  power systems: power distribution, power generation
  process validation: IQ/OQ/PQ, equipment validation

  patient care: care for * patients, cared for * patients, caring for * patients, care of patients, direct patient care
  patient assessment: head-to-toe assessments, assess patients, assessed patients, physical assessments, patient assessments, nursing assessments
  patient education: educate patients, educates patients, educated patients, teach patients, taught patients, patient teaching
  patient safety
  medication administration: administer * medications, administers * medications, administered * medications, administering * medications, give medications, gave medications, medication pass, administer medication
  medication management: medication reconciliation
  IV therapy: IV, IVs, IV insertion
  vital signs: vitals
  telemetry: tele, cardiac monitoring, cardiac monitors, cardiac rhythms
  med-surg: medical-surgical, medical/surgical, med/surg
  acute care
  critical care: intensive care
  emergency department: emergency room, emergency care, emergency medicine
  labor and delivery: postpartum, maternity, perinatal
  obstetrics: OB/GYN, OBGYN, OB-GYN, gynecology
  operating room: perioperative, scrub in, circulating
  PACU: post-anesthesia care unit
  surgery: surgical, surgeries, postoperative
  pediatrics: pediatric, paediatric, paediatrics
  geriatrics: geriatric, elderly care, older adults
  oncology: cancer care, chemotherapy
  cardiology: cardiovascular, cardiac care
  neurology: neurological
  orthopedics: orthopedic, orthopaedic
  dermatology
  radiology: medical imaging, diagnostic imaging
  anesthesia: anesthesiology
  primary care
  family medicine: family practice
  internal medicine
  urgent care
  outpatient care: outpatient, ambulatory care
  home health: home health care, home healthcare, home care, in-home care
  hospice: hospice care, palliative care, end-of-life care
  long-term care: skilled nursing, nursing home, nursing homes, assisted living
  dialysis: hemodialysis
  rehabilitation: rehab
  physical therapy: physiotherapy, physical therapist
  occupational therapy: occupational therapist
  speech therapy: speech-language pathology, speech language pathology, speech pathologist
  respiratory therapy: respiratory care, ventilators, ventilator management, mechanical ventilation
  X-ray: X-rays, radiography, radiographs
  CT scans: CT scan, computed tomography, CT imaging, CT technologist
  MRI: magnetic resonance imaging
  ultrasound: sonography, sonographer
  echocardiography: echocardiograms, echocardiogram
  EKG: ECG, EKGs, ECGs, electrocardiogram
  mammography
  phlebotomy: blood draws, venipuncture, draw blood
  specimen collection: collect specimens, collecting specimens, specimens
  laboratory testing: lab tests, laboratory tests, lab testing, laboratory procedures, diagnostic testing
  immunizations: vaccinations, vaccines, immunization
  injections
  triage
  infection control: infection prevention, universal precautions, standard precautions, bloodborne pathogens
  sterile technique: aseptic technique
  sterile processing: sterilization, instrument sterilization
  wound care
  pain management
  radiation therapy
  nuclear medicine
  sports medicine: athletic training
  infusion therapy: infusions
  care planning: care plans, care plan, plan of care, plans of care
  care coordination: coordination of care, coordinate care, coordinating care, care management
  discharge planning: discharge instructions, discharge teaching
  fall prevention
  rapid response
  chronic disease management: chronic conditions, chronic disease
  diabetes care: diabetes, diabetes management, diabetes education
  charting: clinical documentation, medical documentation, electronic charting, patient charting, progress notes, SOAP notes
  electronic health records: EHR, EMR, electronic medical records, electronic health record, electronic medical record
  eClinicalWorks
  athenahealth
  PACS
  HIPAA: HIPPA
  medical terminology
  medical records
  medical billing
  medical coding: medical coder
  ICD-10: ICD-10-CM
  CPT coding: CPT codes, HCPCS
  revenue cycle management: revenue cycle
  insurance verification: verify insurance, insurance eligibility, prior authorization, prior authorizations
  utilization review: utilization management
  telehealth: telemedicine
  nutrition: dietary, dietetics
  dental assisting: chairside assisting, chairside, dental assistant
  dental hygiene: dental hygienist
  pharmacy: prescriptions, prescription
  dispensing: medication dispensing, dispense medications
  compounding: sterile compounding, IV compounding
  veterinary care: veterinary, veterinary medicine, animal care, animal handling
  clinical trials: clinical trial, clinical studies
  clinical research
  Good Clinical Practice: Good Clinical Practices, GCP, ICH-GCP
  public health
  epidemiology: epidemiological
  precepting: precepts, precepted, preceptor, orient new, oriented new
  personal care: activities of daily living, ADLs, washing * dressing, bathing
  companionship: companion care
  dementia care: dementia, Alzheimer's
  mental health: behavioral health, behavioural health
  psychiatry: psychiatric, psychiatric care
  psychotherapy: CBT, cognitive behavioral therapy, DBT, psychotherapist
  counseling: counselling, group therapy, individual therapy, family therapy, counselor
  substance abuse treatment: substance abuse, substance use, addiction, chemical dependency
  applied behavior analysis: ABA, ABA therapy, behavior technician
  autism: autism spectrum disorder
  developmental disabilities: intellectual disabilities, intellectual and developmental disabilities
  social work: social services, social worker
  child welfare: foster care, child protective services
  case management: caseload, case manager, caseloads
  crisis intervention: crisis management
  treatment planning: treatment plans, treatment plan
  trauma-informed care
  advocacy: patient advocacy, client advocacy

  microbiology
  molecular biology: DNA extraction, gel electrophoresis
  PCR: qPCR, RT-PCR, polymerase chain reaction
  cell culture: cell biology, tissue culture
  HPLC
  chromatography: gas chromatography, liquid chromatography
  mass spectrometry: LC-MS, LC/MS, LCMS, GC-MS, GC/MS
  flow cytometry
  ELISA: immunoassays
  LIMS
  bioinformatics
  genomics
  biostatistics
  pharmacology
  analytical chemistry
  organic chemistry
  laboratory safety: lab safety

  lesson planning: lesson plans, lesson plan, plan lessons, planned lessons, plan and deliver, plan * lessons, planned * lessons
  curriculum development: curriculum design, curriculum planning, curriculum
  classroom management: behaviour management, behavior management
  differentiated instruction: differentiate instruction, differentiated learning, adapt lessons, adapt teaching, adaptive teaching, adapted lessons
  assessment and feedback: formative assessment, assess and mark, marking, mark and give feedback, student assessment, progress monitoring
  special education: special educational needs, special needs, IEPs, IEP
  safeguarding: child protection
  academic intervention: plan intervention, small-group intervention, intervention groups
  literacy instruction: reading instruction, phonics
  tutoring: tutored, tutor
  online teaching: virtual instruction, remote instruction, online instruction, distance learning
  instructional design: course development
  e-learning: online courses
  learning management systems: learning management system, LMS
  academic advising: student advising
  admissions
  form tutor: pastoral care
  parent communication: parent-teacher conferences, parents' evenings, contact with parents, communicate with parents, communicated with parents
  early childhood: early years, preschool, early childhood education
  childcare: child care, infants, toddlers, nanny, daycare
  child development

  legal research
  legal writing: draft pleadings, drafting pleadings, pleadings, legal documents, legal drafting
  litigation: trial preparation, discovery requests
  depositions
  e-discovery: electronic discovery
  contract drafting: draft contracts, drafting contracts, draft * agreements, drafting * agreements
  family law
  estate planning: wills and trusts
  probate
  corporate law
  intellectual property
  patents: patent, patent applications, patent prosecution
  trademarks: trademark

  hair styling: haircuts, haircutting, hair cutting, hair coloring, hair color, hairstyling
  skin care: skincare, facials
  waxing
  makeup: make-up application
  nail care: manicures, pedicures
  massage therapy
  salon management: salon manager
  personal training: personal trainer
  group fitness: fitness classes
  strength and conditioning
  lifeguarding: lifeguard

  Spanish
  French
  German
  Portuguese
  Mandarin: Mandarin Chinese
  Cantonese
  Arabic
  Hindi
  Italian
  Japanese
  Korean
  Russian
  Vietnamese
  Tagalog
  Polish
  American Sign Language: ASL
  translation: translating, translator
  language interpretation: interpreting services, interpretation services, medical interpreter

  troubleshooting: troubleshoot, troubleshot, troubleshoots
  technical support: tech support, IT support, desktop support
  help desk: service desk, ticketing, ticketing system, support tickets, tickets
  knowledge base: help center, help centre, help articles
`

/**
 * What short names stand for, where none of the skill's other names says it. Posts spell many of them out, and then
 * the words decide: "Computer Based Training (CBT)" is no therapy, and "Executive Leadership Team (ELT)" loads no data.
 */
export const STANDS_FOR = `
  QA: quality assurance analyst analysis assessment engineer
  QC: quality control controller check
  AP: accounts payable
  AR: accounts receivable
  PHP: hypertext preprocessor
  SQL: structured query language
  CSS: cascading style sheets
  XML: extensible markup language
  JSON: javascript object notation
  REST: representational state transfer
  SOAP: simple object access protocol
  JEE: java enterprise edition
  JSP: java server pages
  EJB: enterprise java beans
  JPA: java persistence api
  JSF: java server faces
  MVC: model view controller
  WCF: windows communication foundation
  WPF: windows presentation foundation
  AJAX: asynchronous javascript xml
  ORM: object relational mapping
  RTOS: real time operating system
  VLSI: very large scale integration
  ECS: elastic container service
  EKS: elastic kubernetes service
  ELK: elasticsearch logstash kibana
  SQS: simple queue service
  JCL: job control language
  CICS: customer information control system
  ETL: extract transform load
  ELT: extract load transform
  SSIS: sql server integration services
  SSRS: sql server reporting services
  CUDA: compute unified device architecture
  SCCM: system center configuration manager
  SRE: site reliability engineering
  SSO: single sign on
  SIEM: security information event management
  ITSM: information technology it service management
  ITIL: information technology infrastructure library
  VPN: virtual private network
  LAN: local area network
  WAN: wide area network
  DNS: domain name naming system service server
  DHCP: dynamic host configuration protocol
  TS: typescript
  CCNA: cisco certified network associate
  CCNP: cisco certified network professional
  CCIE: cisco certified internetwork expert
  CISM: certified information security manager
  CAPM: certified associate project management
  FNP: family nurse practitioner
  ARNP: advanced registered nurse practitioner
  CRNP: certified registered nurse practitioner
  CCRN: critical care registered nurse
  RDMS: registered diagnostic medical sonographer
  ARDMS: american registry diagnostic medical sonography sonographers
  CCMA: certified clinical medical assistant
  PTCB: pharmacy technician certification board
  MBBS: bachelor medicine surgery
  BDS: bachelor dental surgery
  DEA: drug enforcement administration agency
  CPR: cardiopulmonary cardio pulmonary resuscitation
  AED: automated automatic external defibrillator
  ICWA: institute cost works accountants
  ACCA: association chartered certified accountants
  NMLS: nationwide mortgage licensing system
  IRDA: insurance regulatory development authority
  NISM: national institute securities markets
  SPHR: senior professional human resources
  EIT: engineer training
  LEED: leadership energy environmental design
  TWIC: transportation workers worker identification credential
  ASE: automotive service excellence
  SAP: systems applications products
  ADP: automatic data processing
  UKG: ultimate kronos group
  SAS: statistical analysis system software
  SPSS: statistical package social sciences
  VBA: visual basic applications
  PPC: pay per click
  RFP: request proposal
  RFI: request information
  BPO: business process outsourcing
  SaaS: software service
  HACCP: hazard analysis critical control points
  FIFO: first in out
  PF: provident fund
  ESI: employees state insurance
  ESIC: employees state insurance corporation
  SOX: sarbanes oxley
  GAAP: generally accepted accounting principles
  IFRS: international financial reporting standards
  CASA: current account savings
  HRIS: human resources information system
  HRMS: human resources management system
  CAPA: corrective preventive action
  OKR: objectives key results
  PRD: product requirements document
  BOL: bill lading
  ELD: electronic logging device
  CNC: computer numerical control
  MIG: metal inert gas
  TIG: tungsten inert gas
  FMEA: failure mode effects analysis
  PFMEA: process failure mode effects analysis
  DFMEA: design failure mode effects analysis
  SCADA: supervisory control data acquisition
  HMI: human machine interface
  CMMS: computerized computer maintenance management system
  OSHA: occupational safety health administration act
  HVAC: heating heat ventilation ventilating air conditioning
  CCTV: closed circuit television
  CADD: computer aided design drafting
  SWPPP: stormwater storm water pollution prevention plan
  BOQ: bill quantities
  FPGA: field programmable gate array
  IV: intravenous
  PACU: post anesthesia care unit
  EKG: electrocardiogram
  ECG: electrocardiogram
  PACS: picture archiving communication system
  HIPAA: health insurance portability accountability act
  DBT: dialectical behavior therapy
  PCR: polymerase chain reaction
  HPLC: high performance pressure liquid chromatography
  LIMS: laboratory information management system
  IEP: individualized individual education program plan
  LWC: lightning web components
  FMCSR: federal motor carrier safety regulations
  FMCSA: federal motor carrier safety administration
  HCPCS: healthcare common procedure coding system
`
