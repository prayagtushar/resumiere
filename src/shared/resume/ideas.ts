import { gapsIn } from './gaps'

/**
 * Bullets and skills to start from, for people who don't know what to write. Every number and name in a
 * bullet is a [gap], so nothing here can be sent as it is: what was really done goes in there.
 */
export interface Ideas {
  /** "Registered nurse": what the job is called in the list. */
  name: string
  bullets: string[]
  skills: string[]
}

/** In the order titles are tried, so "Nursing Assistant" comes before "Nurse" and a plain "Manager" comes last. */
const JOBS: [name: string, title: RegExp, skills: string, bullets: string][] = [
  [
    'Nursing assistant or carer',
    /\b(?:(?:nursing|nurse|nurse's) (?:assistant|aide)|cna|care ?giver|care (?:assistant|worker|aide)|health ?care assistant|hca|home (?:health )?(?:aide|carer)|carer|support worker|personal support|psw|patient care|(?:psychiatric|critical|acute|direct) care tech\w*|care tech(?:nician)?$|ward (?:boy|attendant|assistant)|resident(?:ial)? (?:care|aide))\b/i,
    'Personal care, Vital signs, Patient transfers, Mobility support, CPR and first aid, Dementia care, Charting, Infection control, Meal preparation, Medication reminders, Hoyer lift, Companionship',
    `Helped [number] residents a shift with washing, dressing, meals and getting around
Took vital signs for [number] patients a shift and told the nurse about changes early
Cared for clients with [condition] in their own homes, [number] visits a week
Moved patients safely with a lift, with no injuries in [time]
Kept the families of [number] residents informed about their day and needs
Trained [number] new aides on care routines and safety
Kept a perfect attendance record for [time]`
  ],
  [
    'Medical assistant',
    /\b(?:medical (?:assistant|receptionist|secretary|office|biller|coder|records|scribe)|(?:him|inpatient|outpatient|certified|hospital|clinical) coder|veterinary (?:tech\w*|assistant|nurse)|vet tech\w*|(?:ultrasound|radiolog\w+|imaging|ct|mri|dialysis) tech\w*|sterile processing|clinical assistant|phlebotom\w*|patient (?:access|services?|coordinator)|sonograph\w*|radiograph\w*|x-?ray tech\w*|surgical tech\w*)\b/i,
    'Vital signs, Patient intake, Electronic health records, Phlebotomy, Injections, EKG, Appointment scheduling, Medical billing, Insurance verification, HIPAA, Medical terminology, Sterilization',
    `Prepared [number] patients a day for [number] doctors, taking histories and vital signs
Drew blood and ran [test] for [number] patients a day
Cut the average wait from [time] to [time] by [method]
Kept the records of [number] patients up to date in [tool], following privacy rules
Checked insurance and got approvals for [number] procedures a week
Kept [number] exam rooms stocked, clean and ready
Trained [number] new assistants on intake and records`
  ],
  [
    'Doctor or advanced practitioner',
    /\b(?:physician|doctor|surgeon|nurse practitioner|physician(?:'s)? assistant|general practitioner|anesthetist|psychiatrist|(?:medical|surgical|chief) resident|(?:medical|house) officer|(?:junior|senior) resident(?! \w)|(?:cardio|uro|neuro|dermato|radio|onco|gastroentero|nephro|pulmono|endocrino|rheumato|hemato|anesthesio|ophthalmo|gyna?eco|patho|immuno)logist|veterinarian|veterinary (?:surgeon|doctor|physician)|optometrist)\b/i,
    'Diagnosis, Treatment planning, Patient care, Electronic health records, Emergency medicine, Clinical research, Patient education, Prescribing, Teaching, Quality improvement',
    `Saw [number] patients a day in [unit]
Diagnosed and treated [number] patients a week with [condition]
Performed [number] procedures a year, including [procedure]
Taught and supervised [number] residents and students
Cut the time from arrival to treatment from [time] to [time] by [method]
Published [number] papers on [topic]
Led a team of [number] nurses, assistants and technicians`
  ],
  [
    'Nurse',
    /\b(?:nurse|nursing|r\.?n\.?|l[pv]n|gnm|anm|midwife|midwifery)\b/i,
    'Patient assessment, Medication administration, IV therapy, Care planning, Patient education, Charting, Epic, Cerner, BLS, ACLS, Wound care, Telemetry, Triage, Infection control',
    `Cared for [number] patients a shift on a [number]-bed [unit] unit
Gave medication to [number] patients a shift, charting in [tool]
Led shifts of [number] nurses and aides as charge nurse
Trained [number] new nurses through their first [time]
Cut patient falls on the unit [percent] by [method]
Taught [number] patients and families a week to manage [condition] at home
Planned discharges for [number] patients a week with doctors, pharmacists and social workers`
  ],
  [
    'Pharmacist or pharmacy technician',
    /\bpharm(?:acy|acist| tech\w*)\b/i,
    'Prescription filling, Medication dispensing, Patient counseling, Insurance claims, Inventory management, Compounding, Controlled substances, Drug interactions, Immunizations, Pharmacy software, HIPAA',
    `Filled [number] prescriptions a day with an error rate below [percent]
Counseled [number] patients a day on doses and side effects
Solved insurance rejections for [number] patients a week
Gave [number] vaccinations in one season
Cut out-of-stock medicines [percent] by reordering earlier
Trained [number] technicians on [tool] and safety checks`
  ],
  [
    'Dental assistant or hygienist',
    /\b(?:dental|dentist|(?<!industrial )hygienist|orthodont\w+)\b/i,
    'Chairside assistance, Dental cleanings, X-rays, Sterilization, Patient education, Impressions, Dentrix, Appointment scheduling, Infection control, Charting',
    `Set up and assisted [number] procedures a day, from fillings to extractions
Cleaned teeth for [number] patients a day and explained home care
Took [number] X-rays a week, meeting safety standards
Sterilized instruments and set up [number] treatment rooms
Raised the share of patients who came back for checkups to [percent] with reminder calls
Calmed nervous patients, including [number] children a week, before treatment`
  ],
  [
    'Physical, occupational or speech therapist',
    /\b(?:(?:physical|occupational|speech|respiratory|massage|radiation)[ -]?(?:and [\w ]+)?(?:therap\w+|language)|speech[ -]language\w*|physio\w*|chiropract\w+)\b/i,
    'Patient evaluation, Treatment planning, Manual therapy, Therapeutic exercise, Rehabilitation, Gait training, Home exercise programs, Pediatrics, Geriatrics, Documentation, Electronic medical records',
    `Treated [number] patients a day recovering from [condition]
Brought [percent] of patients to their goals within [time]
Evaluated [number] new patients a week and wrote their treatment plans
Taught patients and families home exercises, cutting missed sessions by [percent]
Worked with doctors and nurses on plans for [number] patients leaving the hospital
Supervised [number] assistants and students`
  ],
  [
    'Paramedic or firefighter',
    /\b(?:emt|paramedic|emergency medical|ambulance|fire ?fight(?:er|ing)|fire (?:captain|service))\b/i,
    'Emergency care, CPR and AED, Trauma care, Patient assessment, Airway management, Triage, Emergency driving, Fire suppression, Equipment checks, Radio communication, Report writing',
    `Answered [number] emergency calls a month, arriving within [time] on average
Gave emergency care to [number] patients a week, on scene and on the way to the hospital
Led a crew of [number] at [event]
Trained [number] people in CPR and first aid
Checked and restocked [number] vehicles before every shift
Inspected [number] buildings for fire safety`
  ],
  [
    'Resident assistant or student leader',
    /\b(?:resident(?:ial)? (?:assistant|advis[eo]r)|residence (?:hall|life)|community assistant|(?:peer|student) (?:mentor|advis[eo]r|ambassador)|orientation (?:leader|assistant)|housing ambassador)\b/i,
    'Event planning, Conflict resolution, Peer support, Crisis response, Public speaking, CPR and first aid, Scheduling, Record keeping, Campus resources, Google Workspace',
    `Supported [number] residents on a floor of first-year students
Planned [number] events a term, with [number] students coming on average
Settled [number] disputes between roommates before they reached the office
Answered emergency calls on [number] nights a month
Welcomed [number] new students during orientation week
Pointed [number] students a term to tutoring, counseling and health services`
  ],
  [
    'Camp or childcare worker',
    /\b(?:child ?care|day ?care|nanny|baby ?sitt\w+|au pair|preschool|pre-k|early (?:childhood|years|learning)|nursery|camp (?:counsel+or|leader|instructor|coach|director|staff)|after[- ]school|playworker|childminder)\b/i,
    'Child supervision, Activity planning, CPR and first aid, Early childhood development, Behavior guidance, Meal preparation, Safeguarding, Record keeping, Potty training, Talking with parents',
    `Cared for [number] children aged [number] to [number]
Planned [number] activities a week for learning, play and time outdoors
Led a group of [number] children on trips, games and swimming
Kept the parents of [number] children informed about meals, naps and milestones
Helped [number] children get ready for school with letters and numbers
Cooked daily for [number] children, including those with allergies and special diets
Worked [time] without an accident or complaint`
  ],
  [
    'Teaching assistant',
    /\b(?:(?:teach(?:ing|er|er's|ers)|classroom|learning support|graduate|instructional) (?:assistant|aide)|para(?:professional|educator)|sen(?:co)? assistant)\b/i,
    'Classroom support, Small-group teaching, Behavior support, Special needs support, Lesson preparation, Reading support, Supervision, Record keeping, First aid, Google Classroom',
    `Supported a class of [number] students aged [number] to [number]
Coached [number] students one to one who needed extra help in [subject]
Led small reading groups that moved [number] students up a level
Prepared materials for [number] lessons a week
Supervised up to [number] students at breaks and on trips
Graded [number] assignments a week and gave written feedback
Recorded the progress of [number] students and shared it with the teacher every week`
  ],
  [
    'Tutor',
    /\b(?:tutor(?:ing)?|supplemental instruction)\b/i,
    'One-to-one teaching, Lesson planning, Test preparation, Study skills, Math, Reading and writing, Online tutoring, Progress tracking, Homework help, Zoom',
    `Tutored [number] students in [subject], raising grades from [grade] to [grade]
Prepared [number] students for [test], with [percent] passing
Planned [number] sessions a week around what each student found hard
Kept [percent] of students for [time] or longer
Met with the parents of [number] students every month about progress and next steps`
  ],
  [
    'Teacher',
    /\b(?:teacher|teaching|educator|(?<!(?:fitness|yoga|swim|swimming|pilates|ski|gym|dance|zumba|spin) )instructor|(?:process|soft[- ]?skills?|technical|product|sales|voice|accent|language|english|software|skills?|computer|safety) trainer|instructional (?:design\w*|coach\w*)|curriculum (?:design\w*|develop\w*|specialist)|lecturer|professor|faculty|head of (?:year|department)|principal(?: of)?(?=$|,)|headteacher)\b/i,
    'Lesson planning, Classroom management, Curriculum development, Differentiated instruction, Assessment, Google Classroom, Special education, IEPs, Parent communication, Data-driven instruction, Smartboards',
    `Taught [subject] to [number] students a year in grades [number] to [number]
Raised the share of students passing [test] from [percent] to [percent]
Planned lessons for mixed abilities, including [number] students with learning plans
Started a [club] that [number] students joined
Wrote a [subject] unit that [number] other teachers now use
Mentored [number] new teachers through their first year
Met with the parents of [number] students each term about progress and goals`
  ],
  [
    'Social worker or counselor',
    /\b(?:social (?:work|worker|services)|case ?(?:manager|worker)|counsel+(?:or|ing)|psycholog\w+|psychotherap\w+|mental health|therapist|behaviou?r(?:al)? \w+|youth (?:worker|leader)|outreach worker|probation|parole|(?:career|life|leadership|executive|family|parent|recovery) coach)\b/i,
    'Case management, Counseling, Crisis intervention, Needs assessment, Care planning, Group facilitation, Community resources, Motivational interviewing, Safeguarding, Advocacy, Report writing',
    `Managed a caseload of [number] clients with needs from housing to mental health
Connected [number] families a month with housing, food and health services
Helped [percent] of clients reach [goal] within [time]
Ran [number] support groups a week for [group]
Answered crisis calls and made safety plans with [number] people
Wrote [number] assessments and reports a month for courts, schools and other agencies
Built a list of [number] local services that the whole team uses`
  ],
  [
    'UX or product designer',
    /^(?!.*\b(?:developer|programmer)\b).*\b(?:ux|ui(?! engineer)|user (?:experience|interface|research\w*)|(?:product|interaction|service|experience|digital) design\w*)\b/i,
    'Figma, User research, Wireframing, Prototyping, Usability testing, Design systems, Interaction design, Information architecture, Accessibility, Journey mapping, HTML and CSS',
    `Redesigned [feature], raising completion from [percent] to [percent]
Ran [number] interviews and usability tests, and shipped [number] changes from them
Designed [product] from first sketch to launch with a team of [number]
Built a design system used by [number] designers and developers
Cut support questions about [feature] by [percent] with clearer screens
Tested [number] prototypes before any code was written
Fixed [number] problems so [product] works with screen readers and the keyboard`
  ],
  [
    'Research or lab assistant',
    /\b(?:lab(?:oratory)? (?:tech\w*|assistant|scientist|analyst|manager|aide)|(?:medical|clinical) (?:technologist|laboratory)|research (?:assistant|associate|fellow|scientist|technician|intern|coordinator)|clinical research|(?!data )\b(?<!data )scientist|chemist|(?:micro)?biologist|histo\w*|cytotech\w*|specimen \w+|post-?doc\w*|ph\.?d\.? (?:student|candidate|researcher)|researcher)\b/i,
    'Data analysis, Sample preparation, Lab safety, Quality control, Microscopy, PCR, Cell culture, Statistics, Literature review, Record keeping, Calibration, Excel, SPSS, R',
    `Designed and ran [number] experiments on [topic] that showed [result]
Ran [number] tests a day on [equipment], following [standard]
Prepared and logged [number] samples a week without a mix-up
Analyzed data from [number] participants in [tool]
Cut the time for each test from [time] to [time] by [method]
Calibrated and maintained [number] instruments
Wrote [number] papers with the team and presented at [event]`
  ],
  [
    'Security guard',
    /\b(?:security (?:guard|officer|supervisor|personnel)|(?:loss prevention|asset protection)|bouncer|door (?:supervisor|staff)|surveillance|park ranger)\b/i,
    'Patrols, Access control, CCTV monitoring, Incident reports, De-escalation, First aid and CPR, Emergency response, Crowd control, Visitor screening, Loss prevention, Guard license, Radio communication',
    `Protected a site with [number] staff and visitors a day
Patrolled [number] floors and watched [number] cameras every shift
Checked IDs and bags for up to [number] people a day
Handled [number] incidents without an injury by staying calm and calling for help early
Cut theft [percent] by [method]
Wrote [number] incident reports a month for managers, police and insurers
Trained [number] guards on site rules and first aid`
  ],
  [
    'Police or corrections officer',
    /\b(?:police|sheriff|deputy sheriff|correction(?:s|al)? officer|prison officer|detective|patrol officer|state trooper|border)\b/i,
    'Patrol, Investigations, Report writing, De-escalation, Community policing, Evidence handling, Interviewing, First aid, Traffic enforcement, Crisis intervention, Court testimony',
    `Answered [number] calls a shift in an area of [number] people
Investigated [number] cases and closed [percent] of them
Wrote reports and gave evidence in [number] court cases
Built ties with [number] schools and community groups
Trained [number] new officers in the field
Supervised [number] inmates a shift without a serious incident`
  ],
  [
    'Military service member',
    /\b(?:u\.?s\.? (?:army|navy|air force|marine\w*|coast guard)|army|navy|marine corps|air force|coast guard|national guard|sergeant|infantry\w*|petty officer|platoon|squad leader|soldier|corporal|lieutenant|military)\b/i,
    'Team leadership, Training and instruction, Logistics, Operations planning, Equipment maintenance, Security clearance, Risk assessment, Safety, First aid, Radio communication',
    `Led a team of [number] in [place], responsible for their training and safety
Trained [number] people on [task], with [percent] qualifying the first time
Maintained equipment worth [amount], with [percent] ready at all times
Planned transport and supplies for [number] people
Kept stock and records worth [amount] through [number] inspections without a loss
Earned the [award] for [reason]`
  ],
  [
    'Barista',
    /\b(?:barista|coffee)\b/i,
    'Espresso preparation, Latte art, Customer service, Cash handling, POS systems, Food safety, Opening and closing, Equipment cleaning, Stock ordering, Upselling',
    `Made up to [number] drinks an hour at the busiest times
Knew the orders of [number] regular customers by heart
Opened the shop [number] days a week, with the till and machines ready on time
Trained [number] baristas on espresso and milk
Raised food sales [percent] by suggesting what goes with each drink
Cut milk waste [percent] by [method]
Scored [percent] on [number] hygiene inspections in a row`
  ],
  [
    'Bartender',
    /\b(?:bar ?tender|bar ?back|bar (?:staff|person)|barman|barmaid|mixologist|sommelier)\b/i,
    'Cocktail making, Beer and wine knowledge, POS systems, Cash handling, Responsible alcohol service, Stock control, Menu development, Upselling, Customer service, Opening and closing',
    `Served up to [number] guests a night at a [number]-seat bar
Created [number] cocktails for the menu, which made up [percent] of drink sales
Took [amount] a night, with a till that balanced
Cut waste [percent] by measuring pours and tracking stock
Checked IDs and refused service when needed, with no violations in [time]
Trained [number] bar staff on recipes and service`
  ],
  [
    'Restaurant or hotel manager',
    /\b(?:(?:restaurant|food service|food (?:and|&) beverage|f&b|caf[eé]|hospitality|banquet|front[- ]of[- ]house|hotel|bar|kitchen|catering) (?:general |front office )?(?:manager|supervisor|lead|director|operations)|(?:director|manager|head) of (?:catering|food (?:service|and beverage|& beverage)|restaurants?|banquets?)|ma[iî]tre d'?)/i,
    'Restaurant operations, Staff scheduling, Hiring and training, Food cost control, P&L management, Inventory management, Health and safety, Supplier negotiation, Customer service, POS systems, Event planning',
    `Ran a [number]-seat restaurant with [amount] in yearly sales
Led a team of [number] and cut turnover from [percent] to [percent]
Brought food cost down to [percent] by renegotiating with [number] suppliers
Raised the online rating from [number] to [number] in [time]
Kept labor at [percent] of sales with better scheduling
Grew weekday sales by [percent] with [method]
Passed every health inspection in [time]`
  ],
  [
    'Cook or chef',
    /\b(?:chef|cook|kitchen|baker|bakery|pastry|culinary|commis?|cake decorat\w+|food prep\w*|dishwasher|butcher)\b/i,
    'Food preparation, Menu planning, Food safety, Food cost control, Recipe development, Kitchen management, Stock ordering, Knife skills, Allergen awareness, Baking, Grilling, Plating',
    `Cooked up to [number] meals a service in a kitchen of [number]
Ran the [station] station and kept orders under [time]
Cut food cost from [percent] to [percent] by [method]
Created [number] dishes for the menu, including [dish], a top seller
Trained [number] cooks on recipes, safety and prep
Ordered stock for a kitchen with [amount] in weekly sales
Scored [percent] on health inspections`
  ],
  [
    'Fast food crew member',
    /\b(?:crew ?(?:member|leader|trainer)|fast food|(?:food service|restaurant) (?:worker|team member|associate|attendant)|food service|drive[- ]th(?:ru|rough)|cafeteria|canteen)\b/i,
    'Food preparation, Cash handling, POS systems, Drive-through service, Food safety, Cleaning and sanitation, Order accuracy, Stocking, Customer service, Opening and closing',
    `Served [number] customers an hour at the counter and drive-through
Kept orders under [time] at the lunch rush
Worked [number] stations, from grill to register
Trained [number] new crew members
Closed the restaurant [number] nights a week, including the cash count and cleaning
Became shift lead within [time]`
  ],
  [
    'Server or host',
    /\b(?:waiter|waitress|wait ?staff|waiting staff|(?<!(?:ad|game|media|web|sql) )server(?![ -](?:admin\w*|engineer\w*|hardware|side|software|dev\w*|support|tech\w*|operations))|food runner|dining room \w+|steward|(?<!(?:air|show|tv|radio|podcast) )host(?:ess)?|busser|catering(?! sales)|banquet(?! sales))\b/i,
    'Table service, POS systems, Menu knowledge, Wine and drinks knowledge, Upselling, Cash handling, Food safety, Reservations, Allergen awareness, Event service',
    `Served up to [number] tables a shift in a [number]-seat restaurant
Sold [amount] a shift on average, [percent] above the team
Knew a menu of [number] dishes, including allergens and wine pairings
Took [amount] a night in cash and card payments without errors
Seated [number] guests a night and kept waits under [time]
Trained [number] new servers
Served at events for up to [number] guests`
  ],
  [
    'Housekeeper, cleaner or janitor',
    /\b(?:house ?keep(?:er|ing)|house ?(?:man|person)|environmental services|clean(?:er|ing)|janitor\w*|custodian|(?<!dining )room attendant|maid|laundry)\b/i,
    'Deep cleaning, Room turnover, Laundry, Floor care, Sanitation, Chemical safety, Waste disposal, Carpet cleaning, Supply ordering, Inspections, Minor repairs',
    `Cleaned [number] rooms a shift, with [percent] passing inspection the first time
Cleaned and locked up a building of [number] square feet every night
Handled cleaning chemicals safely, with no incidents in [time]
Trained [number] new cleaners on routines and safety
Cut supply costs [percent] by tracking what was used
Reported [number] repairs a week early, so fewer rooms were out of use`
  ],
  [
    'Hotel front desk agent',
    /\b(?:hotel(?! (?:maintenance|engineer\w*|airport|shuttle|security|sales|marketing|account\w*))|guest (?:services?|relations?)|concierge|night audit\w*|reservations?|front desk (?:agent|associate|clerk))\b/i,
    'Check-in and check-out, Reservations, Guest relations, Opera PMS, Upselling, Cash handling, Night audit, Complaint handling, Phone etiquette, Local knowledge',
    `Checked [number] guests in and out a day at a [number]-room hotel
Sold room upgrades worth [amount] a month
Settled [percent] of guest complaints on the spot
Raised the hotel’s review score from [number] to [number] by [method]
Balanced the night audit for [amount] in daily sales
Trained [number] new front desk staff`
  ],
  [
    'Cashier',
    /\b(?:cashier|check-?out|till operator)\b/i,
    'Cash handling, POS systems, Customer service, Returns and refunds, Cash reconciliation, Opening and closing, Stocking shelves, Loyalty programs, Upselling, Loss prevention',
    `Served [number] customers a shift, with a till that balanced at the end
Took cash and card payments worth [amount] a day
Kept lines under [time] at busy times by calling in help early
Signed up [number] customers a month for the loyalty program
Resolved returns and complaints at the counter, passing on fewer than [number] a week
Trained [number] new cashiers on the register, returns and closing
Opened and closed the store [number] days a week`
  ],
  [
    'Store or retail manager',
    /\b(?:(?:store|shop|retail|department|branch|floor|assistant store) (?:general )?(?:manager|supervisor|lead(?:er)?|director)|shift (?:lead(?:er)?|supervisor|manager)|key ?holder|visual merchandis\w+)\b/i,
    'Store operations, Staff scheduling, Hiring and training, Inventory management, Visual merchandising, P&L management, Loss prevention, Sales forecasting, KPI tracking, Cash control, Customer service',
    `Ran a store with [amount] in yearly sales and a team of [number]
Grew sales [percent] in a year by [method]
Hired and trained [number] staff, and kept yearly turnover at [percent]
Cut stock losses from [percent] to [percent] with weekly counts
Kept labor at [percent] of sales with better schedules
Raised the store’s customer score from [number] to [number]
Promoted [number] team members to lead roles`
  ],
  [
    'Retail sales associate',
    /\b(?:retail|(?:personal|in-store) shopper|(?:sales|store|shop|customer|showroom|grocery|produce|perishable|deli|selling) (?:associate|assistant|clerk|advis[eo]r|worker|team member)|(?:beauty|fashion|fragrance) (?:advis[eo]r|consultant|specialist)|merchandis(?:er|ing)|sales ?(?:person|floor))\b/i,
    'Customer service, POS systems, Product knowledge, Merchandising, Upselling, Stock replenishment, Inventory counts, Cash handling, Returns and refunds, Loss prevention',
    `Helped [number] customers a day find the right [product]
Beat the monthly sales target of [amount] in [number] of [number] months
Sold [number] items per customer on average by suggesting what goes together
Set up displays for [number] product launches
Restocked [number] items a shift and kept the sales floor tidy
Trained [number] new team members on products, the register and store standards
Cut stock losses by [percent] with weekly counts and better labels`
  ],
  [
    'IT support or system administrator',
    /\b(?:i\.?t\.? (?!.*(?:project|recruit|sales))(?:\w+ )?(?:support|technician|specialist|manager|analyst|administrator|director|intern|officer)|help ?desk|service desk|desktop support|technical support|(?:system|systems|network|server|database|windows|linux|unix|storage|backup|middleware|exchange|citrix|vmware|salesforce) (?:administrator|admin|engineer|technician|operator)|network operations engineer|noc engineer|desktop engineer|hardware (?:engineer|technician)|unified communications? \w+|sys ?admin|security admin\w*|dba|computer (?:technician|repair)|telecom\w*)\b/i,
    'Windows and macOS, Active Directory, Microsoft 365, Networking, Help desk ticketing, Remote support, Hardware repair, VPN, ServiceNow, Linux, Backups, User accounts, CompTIA A+',
    `Solved [number] tickets a week, [percent] on the first contact
Supported [number] staff in [number] offices, in person and remotely
Set up laptops and accounts for [number] new starters a month
Cut repeat tickets [percent] by writing [number] how-to guides
Kept servers and backups running, with [percent] uptime
Moved [number] mailboxes to [system] without losing a day
Rolled out updates to [number] devices`
  ],
  [
    'Account or customer success manager',
    /\b(?:(?:key |national |strategic |client )?account (?:manager|director|coordinator|supervisor)|key accounts? \w+|customer success|client (?:partner|manager|success|relations?)|relationship manager|customer (?:onboarding|experience) manager)\b/i,
    'Account management, Customer onboarding, Renewals, Upselling and cross-selling, Salesforce, HubSpot, Contract negotiation, Business reviews, Churn reduction, Forecasting, Product training',
    `Managed [number] accounts worth [amount] a year
Renewed [percent] of contracts, worth [amount]
Grew revenue from existing accounts [percent] by [method]
Took [number] new customers from signing to first use, in [time] on average
Cut churn from [percent] to [percent] by checking in earlier
Ran quarterly reviews with the [number] largest accounts
Passed on customer requests that led to [number] product changes`
  ],
  [
    'Customer service representative',
    /\b(?:customer (?:service|support|care|experience|relations|advis[eo]r)|call cent(?:er|re)|contact cent(?:er|re)|client (?:services?|support)|help ?line|support (?:agent|representative|specialist|associate|advis[eo]r)|telephone|telemarket\w+|tele ?call\w*|voice process|process (?:associate|executive)|bpo|escalations? \w+)\b/i,
    'Phone support, Live chat, Email support, CRM software, Zendesk, Salesforce, Complaint handling, De-escalation, Order processing, Data entry, Upselling, Typing',
    `Answered [number] calls, chats and emails a day, with a satisfaction score of [percent]
Solved [percent] of issues on the first contact
Cut the average reply time from [time] to [time] by writing answers to common questions
Kept [percent] of customers who called to cancel
Handled the hardest cases for a team of [number]
Spotted a repeated problem with [product] and worked with [team] on a fix that cut complaints by [percent]
Trained [number] new hires on [tool] and call handling`
  ],
  [
    'Data entry clerk',
    /\b(?:data entry|computer operator|back ?office|typist|transcription\w*|records? (?:clerk|specialist|coordinator))\b/i,
    'Data entry, Excel, Typing, Data cleaning, Databases, Google Sheets, Record keeping, Quality checks, Confidentiality, Microsoft Office',
    `Entered [number] records a day at [percent] accuracy
Cleared a backlog of [number] forms in [time]
Set up checks in Excel that caught [number] mistakes a week
Cleaned up [number] old records before a move to [tool]
Handled private records of [number] clients, following company and legal rules`
  ],
  [
    'Cybersecurity analyst',
    /\b(?:cyber\w*(?: security)?|information security|infosec|(?:security|soc|threat) (?:analyst|engineer|architect|consultant|specialist)|penetration test\w*|ethical hack\w*)\b/i,
    'Incident response, SIEM, Splunk, Vulnerability management, Network security, Penetration testing, Risk assessment, Firewalls, Cloud security, ISO 27001, NIST, Python, Security training',
    `Watched [number] systems and looked into [number] alerts a week
Led the response to [number] incidents, containing them within [time]
Found and closed [number] weaknesses before they were used
Cut clicks on test phishing emails from [percent] to [percent] with training
Took the company through [standard] certification
Wrote detection rules that cut false alarms by [percent]`
  ],
  [
    'Data scientist or machine learning engineer',
    /\b(?:data scien\w+|machine learning|deep learning|ml engineer|mlops|ai (?:engineer|researcher|specialist|developer)|nlp|computer vision|statistician|quant(?:itative)? \w+)\b/i,
    'Python, SQL, Machine learning, Statistics, scikit-learn, PyTorch, TensorFlow, Pandas, A/B testing, Data visualization, Feature engineering, Spark, NLP, MLOps',
    `Built a model that predicts [what] with [percent] accuracy, used by [team]
Put [number] models into production, making [number] predictions a day
Raised [goal] by [percent] in a test with [number] customers
Cut training time from [time] to [time] by [method]
Explained results to [group] and won support for [number] changes
Cleaned and labeled [number] records for training`
  ],
  [
    'Data engineer',
    /\b(?:data (?:engineer\w*|platform|architect|warehouse)|etl|analytics engineer|big data|database developer)\b/i,
    'SQL, Python, Spark, Airflow, dbt, Snowflake, Kafka, Data modeling, ETL, BigQuery, AWS, Data quality, Docker',
    `Built pipelines that move [number] records a day from [number] sources
Cut the nightly run from [time] to [time] by [method]
Set up [number] checks that catch bad data before [team] sees it
Modeled [area] data so that [number] teams report the same numbers
Cut warehouse costs by [amount] a year
Moved [number] tables from [system] to [tool] without downtime`
  ],
  [
    'Data analyst',
    /\b(?:data (?:analy\w+|specialist|coordinator)|business intelligence|bi (?:analyst|developer)|(?:reporting|insights?|web|marketing|people|product) analy\w+|analytics)\b/i,
    'SQL, Excel, Tableau, Power BI, Python, Dashboards, Data cleaning, Statistics, Data visualization, A/B testing, Google Analytics, R, Looker, Reporting',
    `Built dashboards in [tool] that [number] people use every week
Analyzed [number] records and found [result], which saved [amount]
Automated a weekly report, saving [time] a week
Ran [number] A/B tests that raised [goal] by [percent]
Cleaned and joined data from [number] systems
Answered [number] questions a week from [team] with SQL
Trained [number] colleagues to use [tool]`
  ],
  [
    'QA tester',
    /\b(?:qa|quality assurance (?:engineer|analyst|tester)|quality analyst|(?:testing|automation test\w*) engineer|software test\w*|test (?:engineer|analyst|lead|automation)|tester|sdet)\b/i,
    'Test planning, Manual testing, Test automation, Selenium, Cypress, Jira, Regression testing, API testing, Postman, SQL, Bug reporting, Performance testing, Agile',
    `Tested [number] releases a year on [number] devices and browsers
Automated [number] test cases, cutting release testing from [time] to [time]
Found [number] serious bugs before customers did
Wrote [number] test plans with developers and product managers
Cut bugs reported by customers by [percent]
Trained [number] testers on [tool]`
  ],
  [
    'DevOps or cloud engineer',
    /\b(?:dev ?(?:sec)?ops|sre|site reliability|(?:cloud|aws|azure|gcp|kubernetes|platform|infrastructure|release|build) (?:(?:infrastructure|platform|operations|solutions?) )?(?:engineer|architect|administrator|specialist|consultant|lead)|solutions architect)\b/i,
    'AWS, Azure, Docker, Kubernetes, Terraform, CI/CD, Linux, Monitoring, Python, Ansible, Jenkins, GitHub Actions, Networking',
    `Cut deployment time from [time] to [time] by automating [process]
Kept [system] up [percent] of the time for [number] users
Moved [number] services to [tool], saving [amount] a year
Set up monitoring that cut the time to find faults from [time] to [time]
Wrote infrastructure as code for [number] environments
Led the response to [number] incidents while on call
Cut cloud costs [percent] by [method]`
  ],
  [
    'Product manager',
    /\b(?:product (?:manager|owner|lead|management|director|marketing manager)|(?:head|director|vp) of product)\b/i,
    'Product roadmaps, User research, Prioritization, User stories, A/B testing, Analytics, Agile, Jira, SQL, Market research, Go-to-market, Stakeholder management',
    `Led [product] from idea to launch with a team of [number], reaching [number] users in [time]
Raised [goal] from [percent] to [percent] by [method]
Talked to [number] customers a month and set the roadmap by what they needed
Launched [feature], which brought in [amount] in its first year
Stopped [number] projects that weren’t paying off, freeing [time] for better ones
Ran [number] experiments a quarter
Set priorities for [number] teams`
  ],
  [
    'Software developer',
    /\b(?:software|programmer|full[- ]?stack|front[- ]?end|back[- ]?end|(?:web|mobile|ios|android|app|application|game|java|javascript|python|php|ruby|react|\.net|c#|c\+\+|wordpress|salesforce|integration|embedded|firmware|junior|senior|lead) develop\w+|developer|(?:ios|android|mobile|java|python|react|web|embedded|firmware|engineering|founding) (?:engineer\w*|manager)|swe|sde|tech(?:nical)? lead|mobile app\w* (?:\w+ )?engineer|ui engineer|member (?:of )?technical staff|mts|coder)\b/i,
    'JavaScript, TypeScript, Python, Java, React, Node.js, SQL, Git, REST APIs, AWS, Docker, CI/CD, Automated testing, Agile',
    `Built [feature], now used by [number] people a month
Cut page load time from [time] to [time] by [method]
Designed an API that handles [number] requests a day
Moved [system] to [tool], saving [amount] a year
Wrote tests that raised coverage to [percent] and cut bugs in releases by [percent]
Fixed [number] bugs a month and cut crashes by [percent]
Reviewed code for and mentored [number] junior developers`
  ],
  [
    'Hair stylist or beautician',
    /\b(?:hair\w*|stylist|barber|cosmetolog\w+|beaut(?:y|ician)\w*|nail (?:tech\w*|artist)|a?esthetician|make-?up|salon|spa)\b/i,
    'Haircutting, Coloring, Styling, Client consultations, Product sales, Sanitation, Appointment booking, Makeup, Waxing, Nail care, Cosmetology license',
    `Served [number] clients a week, [percent] of them regulars
Built a client base of [number] in [time]
Sold [amount] a month in products
Brought in [number] new clients a month through [channel]
Styled hair for [number] weddings and photo shoots
Passed [number] hygiene inspections in a row
Trained [number] assistants`
  ],
  [
    'Photographer or video editor',
    /\b(?:photo\w*|video\w*|film\w*|camera\w*|cinematograph\w+|motion (?:designer|graphics)|animator|(?<!insurance )(?:assistant |associate |executive )?producer|sound (?:engineer|designer|technician)|audio)\b/i,
    'Adobe Premiere Pro, Lightroom, Photoshop, After Effects, Final Cut Pro, Lighting, Camera operation, Color grading, Sound recording, Storyboarding, Client relations',
    `Shot and edited [number] videos for [client], watched [number] times
Photographed [number] events a year, with pictures ready within [time]
Planned shoots with budgets up to [amount] and crews of [number]
Cut editing time from [time] to [time] by [method]
Built a library of [number] images the team uses every week
Won [award] for [project]`
  ],
  [
    'Architect or interior designer',
    /\b(?:(?<!software |solutions? |data |cloud |enterprise |systems? |technical |security )architect(?:ure|ural)?(?: (?:designer|assistant|intern|drafter))?|interior (?:design\w*|decorat\w+)|landscape architect\w*|drafts?(?:er|man|person|ing)|draughts(?:man|person)|(?:auto ?)?cad (?:operator|technician|designer)|(?:kitchen|cabinet) design\w*|urban (?:design\w*|planner))\b/i,
    'AutoCAD, Revit, SketchUp, Building codes, Construction documents, Space planning, 3D rendering, Client presentations, Site visits, Project coordination, LEED',
    `Designed [number] projects of up to [number] square feet
Prepared drawings and permits for [number] projects, approved the first time
Coordinated engineers, contractors and officials on a project worth [amount]
Presented designs to clients and won [number] projects
Cut changes during construction [percent] by checking models earlier
Chose materials and furniture within a budget of [amount]`
  ],
  [
    'Graphic designer',
    /\b(?:graphic\w*|(?:visual|brand|print|packaging|creative|web|senior|junior|freelance|multimedia) design\w*|illustrat\w+|art (?:director|director's)|creative director|(?<!(?:mechanical|truss|piping|electrical|structural|tool|network|system|systems|floral|lighting) )designer|artist)\b/i,
    'Adobe Photoshop, Adobe Illustrator, Adobe InDesign, Figma, Branding, Typography, Layout, Logo design, Print production, Social media graphics, Packaging, Canva',
    `Designed [number] pieces a month for print, web and social media
Led the rebrand of [client], from logo to packaging
Built templates that cut design time from [time] to [time]
Designed a campaign that raised [goal] by [percent]
Handled [number] projects at once and met every deadline
Worked with [number] clients from first brief to final files
Prepared files for print runs of up to [number]`
  ],
  [
    'Social media manager',
    /\b(?:social media|community manager|content creat\w+|influencer|tiktok|instagram)\b/i,
    'Content calendars, Instagram, TikTok, LinkedIn, Canva, Video editing, Copywriting, Community management, Paid social, Analytics, Influencer outreach, Photography',
    `Grew [channel] from [number] to [number] followers in [time]
Planned and posted [number] times a week on [number] channels
Filmed and edited [number] videos, the best with [number] views
Raised engagement [percent] by [method]
Worked with [number] creators on campaigns that brought in [amount]
Brought [number] visits a month to the website from social media
Answered comments and messages within [time]`
  ],
  [
    'Fundraiser or nonprofit worker',
    /\b(?:fund ?rais\w+|(?<!(?:business|corporate|dealer|commercial|software|product|training|career|workforce|talent|leadership|organi[sz]ational|web|application|market|professional|land|economic) )(?:development|donor|major gifts?|grants?) (?:officer|director|coordinator|associate|manager|relations|writer)|philanthrop\w+|non-?profit|charity|volunteer (?:coordinator|manager)|community (?:outreach|organizer|engagement))\b/i,
    'Grant writing, Donor relations, Event planning, Volunteer management, Public speaking, Donor databases, Community outreach, Budgeting, Email campaigns, Major gifts',
    `Raised [amount] in [time] from [number] donors
Wrote [number] grant applications and won [amount]
Organized an event for [number] guests that raised [amount]
Recruited and led [number] volunteers
Brought back [number] past donors by [method]
Kept [percent] of donors giving year after year`
  ],
  [
    'Writer, editor or journalist',
    /\b(?:(?<!service )writ(?:er|ing)|copywrit\w+|editor|editorial|journalis\w+|(?<!court )reporter|proofread\w+|author|blogger|translator|interpreter|content (?:editor|designer|specialist))\b/i,
    'Copywriting, Editing, Proofreading, Research, Interviewing, SEO writing, WordPress, AP style, Fact-checking, Content strategy, Adobe InDesign, Newsletters',
    `Wrote [number] articles a week for [number] readers
Edited [number] pieces a month, all on deadline
Interviewed [number] people for stories on [topic]
Wrote a story on [topic] that reached [number] readers
Built a style guide used by [number] writers
Rewrote [number] help pages, cutting support questions by [percent]`
  ],
  [
    'Communications or PR officer',
    /\b(?:(?<!(?:unified|data|radio|satellite) )communications?(?! (?:engineer|technician))|public (?:relations|affairs|information)|pr (?:manager|specialist|officer|executive|account|assistant|intern|director)|press (?:officer|secretary)|media relations|publicist|spokes\w+)\b/i,
    'Press releases, Media relations, Internal communications, Crisis communications, Copywriting, Newsletters, Speechwriting, Social media, Event planning, Content strategy',
    `Won [number] news stories in outlets including [outlet]
Wrote press releases, speeches and newsletters for [number] readers
Answered [number] questions from the press during [event]
Raised the open rate of the staff newsletter from [percent] to [percent]
Organized [number] press events and interviews
Built a list of [number] journalists who cover [topic]`
  ],
  [
    'Marketing specialist',
    /\b(?:marketing|marketer|brand (?:manager|ambassador|strategist|specialist)|seo|sem|ppc|growth|campaign\w*|digital strateg\w+|content (?:strateg\w+|manager|lead)|advertis\w+|media (?:buyer|planner)|market research\w*)\b/i,
    'Google Analytics, SEO, Email marketing, Social media, Content marketing, Google Ads, HubSpot, Campaign management, Copywriting, Canva, Market research, A/B testing, Mailchimp',
    `Ran campaigns with a budget of [amount] that brought in [number] leads
Grew website visits from [number] to [number] a month in [time]
Raised email open rates from [percent] to [percent] by testing subject lines
Cut the cost of each lead [percent] by moving budget to [channel]
Launched [product] with [team], reaching [number] customers in [time]
Wrote [number] articles, [number] of them on the first page of Google
Reported results to [group] every month and changed plans to match`
  ],
  [
    'Real estate agent or property manager',
    /\b(?:real estate|realtor|estate agent|lettings?|leasing|property (?:manager|management|administrator|consultant)|apartment)\b/i,
    'Property listings, Negotiation, Lease management, Market analysis, Contracts, Open houses, Tenant relations, CRM software, MLS, Budgeting, Real estate license',
    `Sold [number] homes worth [amount] in [time]
Sold listings in [number] days on average, against [number] for the area
Managed [number] homes with [percent] occupied
Collected [percent] of rent on time
Won [percent] of business through referrals
Negotiated leases and repairs, saving owners [amount] a year
Held [number] open houses and followed up with every visitor`
  ],
  [
    'Insurance agent or claims handler',
    /\b(?:insurance|claims?|underwrit\w+|actuar\w+|adjuster)\b/i,
    'Claims processing, Policy sales, Underwriting, Risk assessment, Customer service, Negotiation, CRM software, Renewals, Regulatory compliance, Property and casualty license',
    `Handled [number] open claims at a time, closing [percent] within [time]
Sold [number] policies a month, worth [amount] a year in premiums
Renewed [percent] of policies
Settled claims worth [amount] a year within company guidelines
Caught [number] false claims worth [amount]
Explained cover in plain words to [number] clients a week`
  ],
  [
    'Bank teller or loan officer',
    /\b(?:teller|personal banker|kyc|relationship banker|(?<!investment )bank(?:er|ing)? (?:associate|clerk|assistant|manager|officer|representative)|loan (?:officer|processor|specialist)|mortgage \w+|credit union)\b/i,
    'Cash handling, Account opening, Customer service, Fraud prevention, Loan processing, KYC checks, Cross-selling, Regulatory compliance, Wire transfers, Balancing',
    `Served [number] customers a day and balanced a drawer of [amount]
Opened [number] accounts a month, [percent] over target
Processed [number] loan applications a month, from first meeting to approval
Flagged [number] suspicious transactions, preventing [amount] in losses
Introduced [number] customers a month to loans, cards and savings accounts
Trained [number] new tellers on cash handling and security`
  ],
  [
    'Bookkeeper or payroll clerk',
    /\b(?:book-?keep\w+|accounts? (?:payable|receivable|assistant|clerk|administrator)|(?<!key )accounts (?:executive|officer|manager)|a[pr] (?:specialist|caller|analyst)|payroll|billing|invoic\w+|accounting (?:clerk|assistant|technician)|purchase ledger|credit control\w*)\b/i,
    'QuickBooks, Xero, Accounts payable, Accounts receivable, Bank reconciliation, Payroll, Invoicing, Excel, Month-end close, Expense tracking, Sales tax, Sage',
    `Kept the books for a business with [amount] in yearly sales
Reconciled [number] bank and card accounts every month
Processed [number] invoices a month and cut late payments by [percent]
Ran payroll for [number] employees, on time every pay period
Collected [amount] in overdue payments within [time]
Closed each month within [number] working days
Moved [number] years of books from [tool] to [tool] without losing a day`
  ],
  [
    'Financial analyst',
    /\b(?:financ(?:e|ial) (?:analyst|associate|manager|director|planning|plan\w*|reporting|advis[eo]r|consultant|assistant|intern|officer|business partner)|fp&a|investment\w*|equity|credit analyst|treasury|wealth|portfolio (?:manager|analyst)|cfo|risk (?:analyst|manager)|trader|hedge fund|venture capital)\b/i,
    'Financial modeling, Excel, Forecasting, Budgeting, Variance analysis, Financial reporting, Power BI, SQL, Valuation, PowerPoint, SAP, Tableau',
    `Built the yearly budget for a business of [amount] with [number] department heads
Forecast monthly revenue to within [percent] of the actual figure
Found [amount] in yearly savings by reviewing [area]
Built the model behind an investment of [amount]
Cut the time to prepare monthly reports from [time] to [time] with [tool]
Presented results to [group] every month
Advised [number] clients with [amount] in savings`
  ],
  [
    'Accountant',
    /\b(?:accountan\w+|accounting|articled? (?:assistant|clerk|trainee)|articleship|c\.?p\.?a\.?|audit\w*|tax\b.*|controller|comptroller)\b/i,
    'Financial reporting, GAAP, Month-end close, Account reconciliation, Tax preparation, Audit support, Excel, QuickBooks, NetSuite, SAP, Budgeting, Journal entries',
    `Closed the books each month in [number] days, down from [number]
Prepared financial statements for [number] companies under [standard]
Reconciled [number] accounts a month, worth [amount]
Prepared [number] tax returns a season, all filed on time
Found and corrected [amount] in billing errors
Supported [number] yearly audits with no major findings
Built an Excel model for [task] that saves [time] a month`
  ],
  [
    'Lawyer or paralegal',
    /\b(?:paralegal|legal|law (?:clerk|firm)|lawyer|attorney|solicitor|barrister|(?:general|associate|corporate) counsel|compliance \w+|court|notary)\b/i,
    'Legal research, Drafting, Case management, Contract review, Discovery, Court filings, Westlaw, LexisNexis, Client interviews, Document management, Compliance',
    `Supported [number] lawyers on [number] cases at a time
Drafted [number] contracts, motions and letters a month, most approved without changes
Reviewed [number] documents for discovery in [tool]
Filed court papers for [number] cases without missing a deadline
Negotiated [number] contracts worth [amount]
Won or settled [percent] of [number] cases
Set up a filing system that cut search time from [time] to [time]`
  ],
  [
    'HR specialist or recruiter',
    /\b(?:hr|human resources?|recruit\w*|talent|people (?:operations|partner|manager|coordinator|ops)|staffing|onboarding|benefits|(?:employee|industrial) relations|(?:training|learning)(?: (?:and|&) development)? (?:specialist|coordinator|manager|officer|consultant)|learning (?:and|&) development|corporate trainer|diversity)\b/i,
    'Recruiting, Interviewing, Onboarding, Employee relations, Applicant tracking systems, Workday, Benefits administration, Payroll, Performance reviews, Employment law, Training, Policy writing',
    `Filled [number] roles a year, in [time] on average
Cut the time to hire from [time] to [time] by [method]
Ran onboarding for [number] new hires a month
Supported [number] employees with pay, benefits and leave
Cut first-year turnover from [percent] to [percent]
Settled [number] workplace issues fairly and within the law
Trained [number] managers on interviews and feedback`
  ],
  [
    'Event planner',
    /\b(?:events?|conferences?|wedding\w*|meeting planner|venue) ?(?:planner|coordinator|manager|assistant|specialist|organi[sz]er|director|planning|intern|staff)?\b/i,
    'Event planning, Vendor management, Budgeting, Venue selection, Contract negotiation, On-site coordination, Guest lists, Sponsorship, Marketing, Logistics, Eventbrite',
    `Planned [number] events a year for up to [number] guests
Managed budgets of up to [amount], finishing [percent] under
Negotiated with venues and suppliers, saving [amount]
Brought in [number] sponsors worth [amount]
Raised guest ratings from [number] to [number]
Led [number] staff and volunteers on the day`
  ],
  [
    'Project manager or coordinator',
    /\b(?:project (?:manager|coordinator|lead|leader|management|officer|administrator|assistant|director|controller)|program(?:me)? (?:manager|coordinator|officer|director|lead)|pmo|scrum master|delivery (?:manager|lead|head|director)|agile coach|implementation \w+|chief of staff)\b/i,
    'Project planning, Scheduling, Budget management, Risk management, Stakeholder management, Agile, Scrum, Jira, Microsoft Project, Asana, Reporting, Vendor management, PMP',
    `Delivered [number] projects worth [amount], on time and within budget
Led a team of [number] from [number] departments
Finished [project] [time] early by [method]
Tracked risks weekly and caught [number] problems before they cost money
Cut costs [percent] by renegotiating with [number] suppliers
Kept [number] stakeholders informed with one weekly report
Introduced [tool], saving [time] a week in meetings`
  ],
  [
    'Sales representative',
    /\b(?:sales(?!force)\w*|account executive|business develop\w+|bdr|sdr|bd[em]|account rep\w*|medical rep\w*|relationship (?:officer|executive)|territory|closer|partnerships?)\b/i,
    'Prospecting, Cold calling, Negotiation, Lead generation, Salesforce, HubSpot, Pipeline management, Product demos, Closing, Territory planning, Forecasting, Account management',
    `Sold [amount] a year, [percent] of target
Won [number] new accounts in [time], including [client]
Made [number] calls a day and booked [number] meetings a week
Grew the territory from [amount] to [amount] in [time]
Cut the average time to close from [time] to [time] by [method]
Ranked [number] out of [number] reps
Trained [number] new reps on [product]`
  ],
  [
    'Supply chain or purchasing specialist',
    /\b(?:logistics|supply chain|procurement|purchas\w+|buyer|sourcing|dispatch\w*|freight|import|export|customs|(?:demand|supply|materials?|inventory) (?:planner|planning|manager|control\w*|analyst)|production (?:planner|planning|control\w*))\b/i,
    'Procurement, Inventory management, Vendor management, Contract negotiation, Demand planning, Freight and shipping, SAP, ERP systems, Excel, Forecasting, Import and export',
    `Coordinated [number] shipments a week to [number] countries
Negotiated with [number] suppliers and saved [amount] a year
Cut late deliveries from [percent] to [percent] by [method]
Planned stock for [number] products with [percent] less inventory
Chose a new carrier that cut freight costs by [percent]
Tracked orders worth [amount] a year in [tool]
Solved [percent] of customs and delivery problems the same day`
  ],
  [
    'Business analyst or consultant',
    /\b(?:business (?:analyst|systems|process|consultant|operations analyst)|(?:management|strategy|it|technology|operations|associate|senior) consult\w+|consultant|consulting|strateg(?:y|ist)|process improvement|systems analyst|research analyst|operations analyst|policy (?:analyst|advis[eo]r)|analyst)\b/i,
    'Requirements gathering, Process mapping, Data analysis, Excel, SQL, Stakeholder interviews, User stories, Jira, Power BI, Presentations, User acceptance testing, Gap analysis',
    `Interviewed [number] people and wrote the requirements for [system]
Mapped [process] and cut its time from [time] to [time]
Advised [number] clients on [topic], saving them [amount]
Built the business case for an investment of [amount]
Tested [system] with [number] users before launch
Presented findings to [group], who acted on [number] of [number] recommendations`
  ],
  [
    'Driver or courier',
    /\b(?:(?<!(?:fork ?lift|reach truck) )driver|courier|(?<!(?:service|software|project|digital|solutions?|product|labou?r and|transformation|it|agile|program(?:me)?) )deliver(?:y|ies)(?! and solutions?)|truck\w*(?! (?:mechanic|tech\w*|repair\w*|load\w*|unload\w*))|trucking|cdl|hgv|lorry|chauffeur|ride ?share|postal|mail carrier|postman)\b/i,
    'Safe driving, Route planning, Vehicle inspections, Loading and unloading, GPS navigation, Customer service, CDL Class A, Logbooks, DOT regulations, Cash handling',
    `Delivered [number] packages a day, [percent] on time
Drove [number] miles a year without an at-fault accident
Planned routes that saved [time] a day
Inspected the vehicle before every trip and passed [number] roadside checks
Carried loads worth up to [amount], with no damage claims in [time]
Earned a customer rating of [number] out of 5`
  ],
  [
    'Warehouse worker',
    /\b(?:warehouse\w*|store ?keeper|stores? in-?charge|stores (?:assistant|executive|officer|manager|clerk)|stock(?:er|ing|room|er\/\w+)?|stock (?:clerk|associate|assistant|controller)|picker|packer|pick(?:er)?[ /]pack\w*|fork ?lift|fulfil+ment|order (?:picker|selector|filler)|material handler|shipping|receiving|inventory (?:clerk|associate|specialist|assistant)|package handler|(?:un)?loader|mover)\b/i,
    'Order picking, Packing and shipping, Forklift, RF scanners, Inventory counts, Loading and unloading, Receiving, Pallet jack, Warehouse management systems, Safety procedures, Quality checks',
    `Picked and packed [number] orders a shift at [percent] accuracy
Loaded and unloaded [number] trucks a day, safely and on time
Drove a forklift for [time] without an accident
Stocked [number] cases a shift, with shelves full before opening
Counted stock and tracked down [amount] in missing items
Cut packing time [percent] by rearranging [area]
Trained [number] new hires on scanners and safety`
  ],
  [
    'Electrician, plumber or HVAC technician',
    /\b(?:electrician\w*|electrical (?:technician|apprentice|installer)|plumb\w+|hvac|pipe ?fitter|gas (?:engineer|fitter)|refrigeration|solar|(?:field|installation) (?:technician|service)|(?:field|installation|cable|fiber|fibre|alarm|low[- ]voltage) (?:\w+ )?tech\w*|installer)\b/i,
    'Installation, Troubleshooting, Blueprint reading, Electrical code, Plumbing systems, HVAC repair, Preventive maintenance, Testing equipment, Safety procedures, Estimating, Customer service',
    `Installed [system] in [number] homes and businesses
Found and fixed faults on [number] calls a week, [percent] on the first visit
Finished jobs worth up to [amount], on time and to code
Passed [number] inspections without a correction
Quoted jobs and won [percent] of them
Answered emergency calls within [time]
Trained [number] apprentices`
  ],
  [
    'Mechanic',
    /\b(?:mechanic|auto(?:motive)? \w+|lube tech\w*|(?:service|diesel|truck|vehicle|aircraft|bike|tire|tyre) (?:technician|tech|fitter|repair\w*|mechanic|advis[eo]r))\b/i,
    'Engine diagnostics, Brake repair, Electrical systems, Preventive maintenance, Diagnostic scanners, Tire service, Transmission repair, Diesel engines, Estimates, ASE certification, Customer service',
    `Serviced [number] vehicles a week, from oil changes to engine rebuilds
Diagnosed faults with [tool] and fixed [percent] on the first visit
Cut return visits [percent] by test-driving after every repair
Kept a fleet of [number] vehicles on the road
Explained repairs and costs to [number] customers a day in plain words
Trained [number] apprentices`
  ],
  [
    'Construction worker or site supervisor',
    /\b(?:construction|labou?rer|carpent(?:er|ry)|joiner|roof(?:er|ing)|mason|bricklayer|painter|decorator|drywall|plasterer|til(?:er|ing)|floor(?:er|ing)|scaffold\w+|foreman|superintendent|site (?:manager|supervisor|engineer|worker)|estimator|quantity surveyor|heavy equipment|crane)\b/i,
    'Blueprint reading, Carpentry, Framing, Concrete, Power tools, Heavy equipment, Site safety, OSHA 10, Scaffolding, Demolition, Scheduling, Estimating',
    `Completed [number] building projects worth up to [amount]
Read drawings and set out work for a crew of [number]
Finished a [amount] project [time] ahead of schedule
Kept the site safe, with no lost-time injuries in [time]
Ordered materials and cut waste by [percent]
Trained [number] apprentices on tools and safety`
  ],
  [
    'Maintenance worker or groundskeeper',
    /\b(?:maintenance|handyman|facilit(?:y|ies)|caretaker|grounds ?keep\w+|groundsman|landscap\w+|garden\w*|building (?:engineer|superintendent)|lawn)\b/i,
    'Preventive maintenance, Electrical repairs, Plumbing, HVAC, Painting, Carpentry, Work orders, Equipment repair, Groundskeeping, Safety inspections, Power tools, Contractor management',
    `Kept [number] buildings running, from heating and plumbing to lights and locks
Closed [number] work orders a week, most within [time]
Set up a maintenance schedule that cut breakdowns by [percent]
Repaired [equipment] in-house, saving [amount] a year
Looked after [number] acres of grounds all year
Passed every safety inspection in [time]
Managed contractors on projects worth [amount]`
  ],
  [
    'Production or factory worker',
    /\b(?:machine operator|machinist|cnc|weld(?:er|ing)|fabricat\w+|assembl(?:er|y)\w*|sheet metal|(?:ship ?)?fitter|production (?:worker|operator|associate|technician|line|assistant)|manufacturing (?:associate|technician|operator)|factory|packag\w+|quality (?:inspector|control|tech\w*)|production (?:officer|executive|in-?charge)|operator|line (?:worker|lead))\b/i,
    'Machine operation, Quality inspection, Assembly, Blueprint reading, CNC machines, Welding, Precision measuring, Preventive maintenance, Lean manufacturing, 5S, Safety procedures, Forklift',
    `Ran [number] machines making [number] parts a shift
Kept scrap below [percent] by checking parts every [time]
Set up machines for new jobs in [time], down from [time]
Worked [number] days without a lost-time injury
Trained [number] operators on setup and safety
Suggested a change to [process] that saved [amount] a year
Read drawings and measured parts to within [number] mm`
  ],
  [
    'Engineer',
    /\b(?:engineer\w*|surveyor|cad|(?:mechanical|piping|electrical|structural|tool) design\w*)\b/i,
    'AutoCAD, SolidWorks, Technical drawings, Testing, Quality control, Root cause analysis, Project management, MATLAB, Revit, Safety standards, Lean manufacturing, Excel',
    `Designed [number] parts in [tool], from first drawing to production
Cut the cost of [product] [percent] by [method]
Ran tests to [standard] and fixed [number] faults before launch
Managed [number] projects worth [amount] with contractors and suppliers
Cut downtime on [equipment] [percent] by finding the root cause
Checked drawings and calculations for a team of [number]`
  ],
  [
    'Fitness trainer, coach or lifeguard',
    /\b(?:(?:personal|fitness|athletic) (?:trainer|instructor|coach)|fitness|gym|yoga|pilates|(?:head |assistant |sports |football |basketball |soccer |swim(?:ming)? |volleyball |baseball |softball |track |tennis )coach|coach|life ?guard|swim\w*|sports?|recreation)\b/i,
    'Personal training, Group classes, Program design, Client assessments, CPR and AED, Injury prevention, Strength training, Nutrition basics, Sports coaching, Water rescue, Sales',
    `Trained [number] clients a week, with [percent] staying for [time] or longer
Led [number] classes a week for up to [number] people
Coached a team of [number] to [result]
Guided [number] clients to goals such as [result]
Sold [number] training packages worth [amount]
Watched a pool with up to [number] swimmers and kept everyone safe`
  ],
  [
    'Flight attendant or travel agent',
    /\b(?:flight attendant|cabin crew|air hostess|travel (?:agent|consultant|advis[eo]r|coordinator)|tour (?:guide|manager|operator)|airline|airport)\b/i,
    'Passenger safety, Customer service, Emergency procedures, First aid and CPR, In-flight service, Conflict resolution, Trip planning, Booking systems, Amadeus, Languages',
    `Looked after up to [number] passengers a flight, [number] flights a month
Led safety checks and briefings for crews of [number]
Handled [number] medical and safety incidents calmly, by the book
Planned [number] trips a month within each client’s budget
Led tours for groups of up to [number], with a rating of [number] out of 5
Sold [amount] a month on board`
  ],
  [
    'Librarian or museum worker',
    /\b(?:librar\w+|archiv\w+|museum\w*|curator|gallery|exhibitions?)\b/i,
    'Cataloging, Research help, Library systems, Collection development, Program planning, Archiving, Digital resources, Exhibitions, Children’s programs, Grant writing',
    `Helped [number] visitors a day find books, records and answers
Ran [number] programs a month for [number] people
Cataloged [number] items in [tool]
Moved [number] records online, so people can search them from home
Chose new books within a yearly budget of [amount]
Curated [number] exhibitions seen by [number] visitors`
  ],
  [
    'Receptionist',
    /\b(?:receptionist|front (?:desk|office)|switchboard)\b/i,
    'Phone systems, Appointment scheduling, Customer service, Visitor management, Microsoft Office, Data entry, Booking systems, Mail handling, Payment handling, Filing',
    `Welcomed [number] visitors a day and got each one to the right person
Answered about [number] calls a day
Booked appointments for [number] staff in [tool] with almost no double bookings
Cut missed appointments [percent] by reminding people the day before
Took payments worth [amount] a week
Kept the records of [number] clients up to date and private
Trained [number] colleagues to cover the front desk`
  ],
  [
    'Administrative assistant or office manager',
    /\b(?:admin\w*|office (?:assistant|manager|clerk|coordinator|worker|staff)|(?:executive|personal|virtual) assistant|secretar\w+|clerical|clerk|assistant to|pa|ea|(?<!operations )coordinator|(?<!student )assistant(?! (?:manager|director|vice|general|professor|controller|engineer)))\b/i,
    'Calendar management, Microsoft Office, Google Workspace, Travel arrangements, Meeting minutes, Expense reports, Data entry, Filing and records, Purchasing, Invoicing, Event planning',
    `Managed calendars, travel and expenses for [number] managers
Arranged [number] meetings a week, with notes sent the same day
Moved [number] paper files to [tool], so records take seconds to find
Processed [number] invoices a month with no late fees
Cut office supply costs [percent] by comparing suppliers
Planned events for up to [number] people within budget
Wrote a guide to [task] that [number] new starters have used`
  ],
  [
    'Intern or trainee',
    /\b(?:intern\w*|trainee|apprentice\w*|student|work[- ]study|placement|summer|co-?op|volunteer)\b/i,
    'Microsoft Office, Google Workspace, Research, Excel, Data entry, Presentations, Report writing, Social media, Scheduling, Customer service, Canva',
    `Researched [topic] and wrote a report that [team] used to [goal]
Took over [task] within the first [time]
Built a spreadsheet to track [what], saving [time] a week
Presented [project] to [group] at the end of the placement
Handled [task] for a team of [number]
Earned an offer to come back after [time]`
  ],
  [
    'Operations or general manager',
    /\b(?:operations?|(?:general|plant|area|regional|district|production|service|team|unit) (?:manager|supervisor|director|head|lead(?:er)?)|supervisor|manager|director|head of|chief|founder|co-?founder|owner|president|c[eto]o|managing|executive|entrepreneur|self[- ]employed|lead(?:er)?)\b/i,
    'Operations management, Team leadership, Budgeting, P&L management, Process improvement, KPI tracking, Hiring, Strategic planning, Vendor management, Inventory management, Excel, Lean Six Sigma',
    `Ran an operation of [amount] a year with [number] staff in [number] locations
Grew revenue from [amount] to [amount] in [time]
Cut yearly costs [amount] by [method]
Raised output by [percent] without adding staff
Built a team of [number], with yearly turnover under [percent]
Rewrote [process], cutting errors by [percent]
Owned a yearly budget of [amount] and reported to [group]`
  ]
]

const ANY = `Trained [number] new team members on [task]
Cut the time [task] takes from [time] to [time]
Saved [amount] a year by [method]
Raised [goal] by [percent] in [time]
Led a team of [number] on [project]
Introduced [tool], which cut mistakes by [percent]
Wrote a guide to [task] that a team of [number] uses
Handled [number] requests a week, most within [time]
Earned a promotion to [role] after [time]`

const EDUCATION = `GPA: [number] out of 4.0
Dean’s List for [number] semesters
Relevant coursework: [course], [course] and [course]
Wrote a thesis on [topic]
Won a scholarship given to [number] of [number] students
Worked [number] hours a week while studying full time
Led the [club], with [number] members
Captained the [sport] team
Studied abroad in [place] for [time]`

const PROJECTS = `Built [what] with [tool], now used by [number] people
Solved [problem] for [group]
Finished it in [time] with a team of [number]
Cut the time to [task] from [time] to [time]
Tested it with [number] people and changed [what] as a result
Won [award] at [event]
Presented it to [group]`

const VOLUNTEERING = `Raised [amount] for [cause]
Served [number] meals a week at [place]
Organized [number] volunteers for [event]
Grew the [club] from [number] to [number] members
Managed a budget of [amount] for the [club]
Taught [skill] to [number] people
Collected and sorted [number] donations
Mentored [number] young people for [time]
Gave [number] hours a month for [time]
Led a committee of [number] that planned [event]`

const lines = (text: string): string[] => text.split('\n')
const ideas = ([name, , skills, bullets]: (typeof JOBS)[number]): Ideas => ({ name, skills: skills.split(', '), bullets: lines(bullets) })

/** Every job there are ideas for, by name. */
export const allJobs = (): Ideas[] => JOBS.map(ideas).sort((a, b) => a.name.localeCompare(b.name))

/** Work at a computer, whatever else the title sounds like. */
const COMPUTERS =
  /(?<![\w.])(?:software|java(?:script)?|j2ee|jee|\.net|dot ?net|asp(?:\.net)?|c#|c\+\+|php|python|golang|scala|cobol|node\.?js|react(?:\.?js)?|angular(?:\.?js)?|android|ios|salesforce|sap|abap|oracle|sql|pl\/sql|mysql|postgres\w*|mongodb|db2|sybase|teradata|dba|share ?point|drupal|magento|liferay|pega|tibco|mulesoft|servicenow|rpa|mainframe|firmware|siebel|web ?(?:methods|logic|sphere)|jboss|tomcat|kubernetes|kafka|hadoop|big data|informatica|cognos|documentum|solaris|aix|unix|linux|wintel|vmware|citrix|active directory|sccm|(?:solutions?|technical|tech|enterprise|application|integration|platform|cloud|azure|aws|data|network|systems?|security|test|automation) architect)(?!\w)/i
/** The kinds of jobs that are done there. An architect of software draws no houses, an SQL server waits on nobody. */
const AT_ONE = new Set([
  'Teacher', 'Tutor', 'UX or product designer', 'IT support or system administrator', 'Account or customer success manager', 'Cybersecurity analyst', 'Data scientist or machine learning engineer', 'Data engineer', 'Data analyst', 'QA tester', 'DevOps or cloud engineer', 'Product manager',
  'Software developer', 'Graphic designer', 'Writer, editor or journalist', 'Marketing specialist', 'Project manager or coordinator', 'Sales representative', 'Business analyst or consultant', 'Intern or trainee'
])
/** "Principal, Software Engineer": how senior somebody is says nothing of what they do. */
const LEVEL = /^(?:(?:senior|sr\.?|junior|jr\.?|associate|principal|staff|assistant vice president|vice president|avp|vp)\s*)+$/i

const kindOf = (title: string): (typeof JOBS)[number] | undefined => JOBS.find(([name, re]) => re.test(title) && (AT_ONE.has(name) || !COMPUTERS.test(title)))

/** What a job title comes down to ("Senior RN, Cardiac ICU" is a nurse), or null when nothing here fits it. */
export function jobLike(title: string): Ideas | null {
  const whole = title.replace(/[’]/g, "'")
  // What comes after a comma or in brackets is where, not what: "Manager, Coffee Shop" is still tried whole when the first part says nothing.
  const first = whole.split(/\s*[,(|–—]|\s+-\s+|\s+(?:at|for)\s+/).find((p) => p.trim() && !LEVEL.test(p.trim())) ?? whole
  const other = COMPUTERS.test(whole) ? (/\b(?:admin\w*|support)\b/i.test(whole) ? 'IT support or system administrator' : 'Software developer') : ''
  const found = kindOf(first) ?? kindOf(whole) ?? JOBS.find(([name]) => name === other)
  return found ? ideas(found) : null
}

const BRITISH: Record<string, string> = Object.fromEntries(
  (
    'analyzed analysed behavior behaviour cataloged catalogued cataloging cataloguing color colour colored coloured coloring colouring counseled counselled counseling counselling ' +
    'counselor counsellor labeled labelled labor labour license licence math maths modeled modelled modeling modelling organized organised pediatrics paediatrics ' +
    'prioritization prioritisation program programme programs programmes sterilization sterilisation sterilized sterilised tire tyre visualization visualisation'
  )
    .match(/\S+ \S+/g)!
    .map((pair) => pair.split(' '))
)
const AMERICAN = new RegExp(`\\b(?:${Object.keys(BRITISH).join('|')})\\b`, 'gi')
/** The same words as they are spelled outside the United States. */
export const inBritish = (text: string): string =>
  text.replace(AMERICAN, (w) => {
    const to = BRITISH[w.toLowerCase()]
    return w[0] < 'a' ? to[0].toUpperCase() + to.slice(1) : to
  })

export type IdeaKind = 'work' | 'education' | 'projects' | 'volunteer'

/** Ideas that fit any entry in a section like this. */
export const anyIdeas = (kind: IdeaKind): string[] => lines({ work: ANY, education: EDUCATION, projects: PROJECTS, volunteer: VOLUNTEERING }[kind])

/** An idea in pieces, so its gaps can stand out. */
export function ideaParts(text: string): { text: string; gap: boolean }[] {
  const out: { text: string; gap: boolean }[] = []
  let at = 0
  for (const g of gapsIn(text)) {
    if (g.at > at) out.push({ text: text.slice(at, g.at), gap: false })
    out.push({ text: g.text, gap: true })
    at = g.at + g.text.length
  }
  if (at < text.length) out.push({ text: text.slice(at), gap: false })
  return out
}
