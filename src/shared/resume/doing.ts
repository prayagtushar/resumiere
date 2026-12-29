/**
 * How people write that they have done a thing. A post names a skill, "scheduling"; a resume says
 * "Scheduled 40 nurses across three shifts". A line each: the skill, then what shows it.
 *   ~plan   the verb in every form: plan, plans, planned, planning
 *   …       up to four words in between
 *   →       the same, but none of them "for", "to", "in" and the like: "managed payroll for 120 employees" leads nobody
 *   |       one or the other      /   another way to say it
 *   RUN     one of the groups below
 */
const GROUPS: Record<string, string> = {
  RUN: '~manage|~run|~lead|~oversee|~handle|~direct|~head|~coordinate|~supervise|~own|~organize|~organise|~keep|~look after|~take care of|responsible for|in charge of',
  LEAD: '~manage|~lead|~oversee|~supervise|~direct|~head|~run|~build|~grow|~motivate|responsible for|in charge of',
  MAKE: '~build|~make|~write|~prepare|~create|~develop|~design|~produce|~set up|~draw up|~put together|~compile|~plan|~do|~draft',
  TEACH: '~train|~teach|~coach|~mentor|~guide|~show|~instruct|~onboard|~orient',
  STAFF:
    'staff|teams?|crews?|employees?|colleagues?|hires?|starters?|joiners?|associates?|reps?|agents?|servers?|nurses?|cashiers?|technicians?|volunteers?|interns?|people|team members?|drivers?|cooks?|workers?|engineers?|developers?|' +
    'operators?|assistants?|graduates?|apprentices?|supervisors?|managers?|baristas?|teachers?|officers?|analysts?|designers?|bartenders?|waiters?|clerks?|coordinators?|specialists?|subcontractors?|electricians?|welders?|mechanics?|tellers?|cleaners?|housekeepers?|aides?|carers?|caregivers?|guards?|recruits|trainees?|stylists?|instructors?|tutors?|trainers?|' +
    'attendants?|receptionists?|advisors?|advisers?|consultants?|recruiters?|accountants?|pharmacists?|scientists?|carpenters?|plumbers?|painters?|laborers?|labourers?|bakers?|dishwashers?|hosts?|paramedics?|firefighters?|soldiers?|lifeguards?|pickers?|packers?|loaders?',
  NEW: 'new(?! (?:\\w+ )?(?:models?|networks?|algorithms?|systems?|jobs))',
  GUESTS: 'customers?|guests?|clients?|shoppers?|visitors?|patrons?|callers?|diners?|members?|buyers?|tenants?|passengers?|users?|students?|families',
  STORE: '(?<!(?:to|app|play|data|key|value|object|machine|job|weld|welding|body|repair|fabrication|fab|tool|paint|print|wood|maintenance|electrical) )(?:stores?|shops?)',
  MONEY: '[$£€]\\d[\\d,.]*[kmb]?',
  TONGUES: 'english|spanish|french|german|italian|portuguese|mandarin|cantonese|chinese|arabic|hindi|urdu|punjabi|tamil|telugu|bengali|marathi|gujarati|kannada|malayalam|japanese|korean|russian|polish|vietnamese|tagalog|turkish|sign language'
}

/** Good relationships with colleagues or suppliers are none with clients, unless those are named too. */
const RELATIONS =
  "relationships? (?:with|between|among|across) (?:[^\\s.;]+ ){0,8}(?:clients?|customers?|guests?|patients?|famil(?:y|ies)|residents?|donors?|buyers?|tenants?|owners?|prospects?)|" +
  "(?<!(?:vendor|supplier|contractor|internal|team|staff|working) )relationships?(?! (?:with|between|among|across) (?:[^\\s.;]+ ){0,5}(?:colleagues?|co-?workers?|team(?:s|mates)?|staff|peers|employees|subordinates|management|managers?|supervisors?|departments?|vendors?|suppliers?|(?:sub)?contractors?)\\b)"
/** Those of code, deals or candidates move no data. */
const PIPELINES =
  '(?<!\\b(?:ci/cd|cd|jenkins|devops|github actions|deployment|delivery|release|build|test|testing|sales|talent|hiring|recruiting|candidate|donor|lead|project) )pipelines?' +
  '(?! of (?:[^\\s.;]+ ){0,5}(?:leads?|candidates?|prospects?|talent|donors?|sponsors?|deals?|opportunities|sales)\\b)'

const TABLE = `
  calendar management: RUN|~juggle|~maintain … calendars?|diary|diaries
  appointment scheduling: ~book|~schedule|~set|~make|~confirm|~arrange … appointments?|visits?|patients?|consultations?
  travel arrangements: ~book|~arrange|~plan|~organize|~organise … travel|trips?|flights?|hotels?
  expense reports: ~process|~file|~submit|~approve|~check|~reconcile … expenses?
  meeting minutes: ~take|~write … minutes|notes
  correspondence: ~write|~answer|~draft|~reply to|~handle|~send|~type … letters?|emails?|mail|messages?
  presentations: ~give|~deliver|~make|~prepare|~build … presentations?|talks?|slides?|decks?|demos? / ~speak at|presented|presenting|~pitch / ~explain|~share|~report … results|findings|insights … to
  data entry: ~enter|~type|~key|~input|~log … data|records?|orders?|forms?|entries|invoices?|claims?|accounts?|receipts?
  typing: words a minute|words per minute|wpm|typed
  record keeping: ~keep|~maintain|~update|~file|~log|~record|~document … (?<!(?:attendance|safety|driving|perfect|clean|track) )records|logs?|files?|charts?|books|paperwork|registers? / ~track … attendance|records|hours
  document management: ~file|~organize|~organise|~scan|~archive|~index|~digitize|~sort … documents?|files|records?|contracts?|paperwork|pages|papers
  administrative support: ~support|~assist|~help … executives?|directors?|office|managers?|partners?|department|lawyers?|attorneys?|doctors?|physicians?|principals?|leadership / ~file|~scan|~copy|~sort … documents?|mail|paperwork|forms?|letters? / administrative assistant|office assistant|secretary|receptionist
  front desk: receptionist|reception / ~greet|~check in|~welcome … visitors?|guests?|patients?|clients?
  answering phones: ~answer|~take|~handle|~field|~route … calls?|phones? / receptionist|switchboard
  office management: RUN … office|offices / office manager
  office equipment: copiers?|printers?|scanners?
  mail handling: ~sort|~open|~deliver|~distribute … mail|post|parcels?|packages?
  confidentiality: confidential|sensitive|private … records?|information|data|files?|documents?|matters / confidential / privacy|discretion|discreet|discreetly|hipaa|gdpr / and private(?=[,.;\\n]|$)
  marketing materials: ~design|~make|~create|~write|~produce … flyers?|brochures?|posters?|banners?|handouts?
  graphic design: ~design|~draw|~make|~create|~lay out … logos?|posters?|flyers?|brochures?|banners?|graphics|packaging|menus?|ads?|labels?|layouts?|cards?|signs?|illustrations?|covers?
  web design: ~design|~redesign|~build|~launch|~create|~make … websites?|sites?|webpages?|web pages|landing pages?|online stores?
  interior design: ~choose|~pick|~select|~specify … furniture|finishes|furnishings
  illustration: ~illustrate|~draw / illustrator
  photography: ~photograph|photographer / ~shoot … photos?|portraits?|weddings?|products?|events?
  video editing: ~edit … videos?|films?|clips|reels|footage|episodes?
  animation: ~animate
  video production: ~film|~shoot|~edit|~produce|~make … videos?|films?|clips|reels|footage|episodes?
  copywriting: ~write|~edit … copy|ads?|headlines?|landing pages?|slogans?|taglines?|scripts?|descriptions?
  proofreading: ~proofread / ~edit|~check … articles?|copy|reports?|pages|manuscripts?|texts?
  journalism: ~report|~write|~cover … stories|articles?|news|features / reporter|journalist
  content writing: ~write … posts?|articles?|blogs?|copy|guides?|newsletters?|web ?pages?
  content creation: ~write|~make|~film|~shoot|~edit|~produce|~create|~post … posts?|videos?|articles?|blogs?|copy|photos?|stories|reels|podcasts?|content|guides?|newsletters?|press releases?|speeches|scripts?
  content strategy: content calendars?|editorial calendars?|content plans? / ~plan … posts?|content|articles?
  content marketing: ~write|~publish|~run … articles?|blogs?|newsletters?|guides?|posts?
  digital marketing: ~run|~manage|~launch|~plan … ads?|campaigns?|newsletters?
  email marketing: newsletters? / ~send|~write|~run … emails? … readers|subscribers|customers|people|donors
  advertising: ~place|~run|~buy|~write|~design … ads?|adverts?|advertisements?|advertising
  marketing campaigns: ~run|~launch|~plan|~lead|~create|~manage|~build|~organize … campaigns?|promotions?
  marketing strategy: ~write|~set|~plan|~build|~develop … marketing plans?|marketing strategy|campaigns?
  brand management: ~launch|~build|~refresh|~protect|~run … brands?
  social media: Instagram|Facebook|TikTok|Twitter|YouTube|Pinterest|Snapchat|followers|hashtags?
  competitive analysis: ~research|~study|~analyze|~analyse|~track|~compare … competitors?|rivals
  market research: ~research|~study|~survey|~analyze|~analyse … markets?|competitors?|buyers?|trends?|shoppers? / focus groups?
  lead generation: ~generate|~bring in|~find|~create|~gather|~win|~capture|~qualify|~source|~add … leads?|prospects?|sign-?ups?|inquiries|enquiries
  public relations: ~pitch|~place|~write|~win|~secure … stories|press|coverage|journalists|reporters|media
  press releases: ~write|~send|~draft … press|releases?
  event planning: ~plan|~run|~organize|~organise|~host|~coordinate|~put on|~arrange|~set up … events?|conferences?|weddings?|parties|fairs?|fundraisers?|galas?|festivals?|concerts?|dinners?|banquets?|retreats?|shows?|tournaments?|workshops?|open houses?
  trade shows: trade fairs?|expos?|booths?
  fundraising: ~raise … MONEY / ~raise … money|funds|donations? / donors?|donations?|fundraisers?
  grant writing: ~write|~win|~secure|~submit|~draft … grants?
  grant management: ~manage|~report on|~track|~spend … grants?
  volunteer management: LEAD|~recruit|~train|~schedule|~coordinate → volunteers?
  community outreach: ~reach|~visit|~meet|~sign up|~work with … families|residents|neighbors|neighbours|schools|churches|communities|community
  public speaking: ~speak at|~speak before / ~speak to … groups?|audiences?|crowds?|schools? / ~give|~deliver … talks?|speech|speeches|lectures?|keynotes?|presentations? / presented|~lecture
  account management: RUN|~grow|~renew|~serve|~support … accounts?|book of business|portfolio / account manager|account executive
  business development: ~win|~sign|~bring in|~open|~land|~close|~find|~grow|~add … clients?|accounts?|deals?|contracts?|partners?|customers?|business|territory|markets?
  prospecting: cold calls?|cold calling|door to door|~prospect / ~find|~call|~visit|~research|~contact … prospects?|leads?
  cold calling: cold calls?|cold called|~call … strangers|prospects|leads
  inside sales: ~make|~dial|~place … calls? … ~book|~set|~sell|~close|~win / sales calls?|outbound calls?|telesales|telemarketing
  outside sales: field sales|door to door / ~visit … customers?|clients?|accounts?|buyers?
  closing sales: ~close … deals?|sales?|contracts?|accounts?
  sales goals: ~beat|~exceed|~meet|~hit|~reach|~surpass|~top|~pass … quotas?|targets?|goals?|plan / of quota|above quota|over quota|of target|above target|over target|of goal|above goal|over goal|of plan|above plan|over plan / ~raise|~grow|~increase|~lift|~boost|~double … sales|revenue
  sales presentations: presented|presenting|~pitch|~demo … buyers?|clients?|customers?
  sales strategy: ~write|~set|~plan|~build|~change … sales … plans?|strategy|approach
  sales management: LEAD|~coach|~hire|~train → sales (?:team|staff|reps?|force|people|associates|department|floor)|reps?|account executives / sales manager
  territory management: RUN|~cover|~grow … territory|territories|region
  customer retention: ~retain|~keep|~renew|~win back … GUESTS|accounts?|contracts? / churn|renewals?|regulars
  contract negotiation: ~negotiate|~renegotiate … contracts?|leases?|terms|agreements?|deals?|rates?|prices?
  negotiation: ~negotiate|~renegotiate
  client relationships: ~manage|~build|~grow|~advise|~keep|~look after|~win|~develop|~maintain … clients?|(?<!(?:user|media|email|bank|expense) )accounts?(?! (?:payable|receivable|records?|information|permissions?))|${RELATIONS} / ~retain|~win|~keep … customers
  product demonstrations: ~demo / ~demonstrate … products?|features?|equipment|software|devices?|machines?|tools?|vehicles?|cars? / demos?
  product knowledge: ~recommend|~explain|~demo|~demonstrate|~present … products?|wines? / right products?|right size / ~train|~teach … products? / ~know … menus?|products?|catalog
  quoting: ~quote / ~write|~prepare|~give|~send … quotes?|estimates?|bids?
  bidding, tendering: ~bid / ~write|~prepare|~win|~submit|~price … bids?|tenders?
  proposal writing: ~write|~prepare|~draft|~win|~submit … proposals?|bids?|tenders?|rfps?
  retail: STORE|shoppers?|cashier|boutique|sales floor / ~sell … clothes|clothing|shoes|furniture|jewelry|jewellery|cosmetics|groceries|toys|retail products?|hair products?|in products
  store management: LEAD → STORE|branch|branches|boutique|locations? / store manager|shop manager|branch manager
  store operations: LEAD|~open|~close … STORE|branch|sales floor
  merchandising: ~merchandise / ~build|~set|~set up|~arrange|~design|~make|~change|~stock|~dress … displays?|windows?|shelves|endcaps?|planograms?|racks?
  stocking: ~stock|~restock|~replenish|~fill … shelves|shelf|store|displays?|aisles?|stock|freezers?|floor / ~restock|~replenish / ~stock … cases?|items?|products?|boxes|pallets?|goods|merchandise|groceries|supplies|rooms?|carts?|vehicles? / ~keep … stocked
  loss prevention: shrink|shrinkage|theft|shoplifting|shoplifters?
  point of sale: registers?|tills?|checkout|cashier / ~ring up
  cash handling: ~handle|~count|~take|~balance|~deposit|~manage|~run|~close out|~reconcile|~process … cash|drawers?|tills?|registers?|deposits?|takings|payments? / ~cash out|~close out / cashier|bank teller / ~count|~handle|~close out|~deposit … MONEY
  cross-selling: ~cross-sell
  upselling: ~upsell|~cross-sell / ~suggest|~recommend … add-ons|extras|upgrades?|desserts?|wine|warranties
  customer service: ~help|~serve|~assist|~greet|~welcome|~support|~advise … GUESTS / ~answer|~resolve|~solve|~handle|~take|~settle … GUESTS … questions?|calls?|complaints?|requests?|issues?|orders?|problems?|concerns? / ~answer|~take|~handle … calls?|complaints?|chats / ~serve|~seat|~wait on … tables?|diners?|patients?|residents?|families / ~greet|~welcome|~counsel|~advise … patients?|families|parents|residents? / ~follow up with … GUESTS
  customer satisfaction: satisfaction|nps|csat|five-star|stars|online reviews?|positive reviews?|ratings? / ~cut|~reduce|~resolve … complaints? / customer scores?|review scores?|guest scores?|survey scores?|patient scores?|feedback scores?|\\d\\.\\d out of (?:5|five|10|ten)|compliments
  customer success: ~onboard|~renew|~keep|~train … customers?|accounts?|clients?
  complaint handling: ~resolve|~handle|~solve|~answer|~address|~settle|~calm|~defuse … complaints?|concerns?|upset|angry
  mediation: ~mediate
  conflict resolution: ~resolve|~settle|~handle|~defuse|~calm|~mediate|~solve … conflicts?|disputes?|complaints?|disagreements?|arguments?|upset|angry|concerns?|fights?|grievances? / ~de-escalate|~mediate / ~settle … issues? / ~handle|~resolve|~solve … (?:workplace|employee|staff|customer|guest|tenant|client|parent) … issues?|problems?
  live chat: chats?
  call center: calls? a day|calls? per day|calls? a shift|calls? per shift|calls? an hour|calls? per hour|calls? a week / ~answer|~take|~handle|~field|~make … calls? … a day|per day|a shift|per shift|an hour|per hour|a week|per week|daily
  restaurant management: LEAD → restaurants?|dining room|café|cafe|kitchen / restaurant manager
  kitchen management: LEAD → kitchens?|brigade|cooks? / head chef|executive chef|sous chef|kitchen manager
  food safety: food|kitchen … safe|safely|safety|temperatures?|allergens? / health inspections?|kitchen inspections?|temperature logs?
  food preparation: ~prepare|~prep|~chop|~cook|~make|~slice|~portion|~plate|~butcher … food|meals?|ingredients|vegetables?|salads?|dishes|sandwiches|sauces?|covers|plates|fish|meat|soups?|pizzas?
  cooking: ~cook|~grill|~roast|~braise|~fry / chef / ~work|~run … line|grill|fryer|sauté|saute
  baking: ~bake / baker|pastry
  menu planning: ~write|~plan|~design|~develop|~build|~create|~change|~cost … menus?|specials?|recipes?|dishes
  food service: ~serve|~carry|~plate|~bus|~wait … tables?|meals?|food|covers|diners?|orders?|guests? / waiter|waitress|server / drive (?:through|thru)|fast food|lunch rush|dinner rush
  table service: ~serve|~wait|~bus … tables?|diners?|guests?|covers / waiter|waitress|server
  food cost: food … costs?|waste
  labor cost: labor|labour|overtime|staffing … costs? / overtime
  bartending: ~mix|~pour|~make|~serve … cocktails?|drinks?|beers?|wines? / bartender
  barista: ~make|~pull|~pour … coffees?|espresso|lattes?
  catering: ~cater / ~serve|~cook … events?|weddings?|banquets?|parties
  hotel operations: hotel|inn|resort
  hospitality: guests?|hotel|restaurant|diners? / ~welcome|~greet|~host|~seat … visitors?|diners?
  housekeeping: ~clean|~make up|~prepare|~turn over … rooms?|beds?|suites? / ~keep … rooms?|houses?|homes? … clean|tidy|spotless
  cleaning: ~clean … rooms?|kitchens?|tables?|floors?|equipment|machines?|surfaces|areas?|offices?|bathrooms?|restrooms?|stations?|stores?|windows|vehicles?|cars|houses?|homes?|buildings?|sites?|bars?|counters?|dishes|tools|instruments|units?|spaces?|cages|toys|after|up / ~sanitize|~sanitise|~disinfect|~sweep|~mop|~scrub|~tidy|~vacuum / ~keep … rooms?|kitchens?|floors?|stations?|stores?|areas?|shop|equipment|sites?|trucks?|vehicles?|counters?|shelves|bathrooms?|restrooms? … clean|tidy|spotless|sanitary / hygiene inspections?
  laundry: ~wash|~fold|~iron|~press … linens?|clothes|laundry|uniforms?|towels?|sheets
  P&L management: profits?|margins?|profitability|profitable
  cost control: ~cut|~reduce|~lower|~keep|~hold|~save|~trim|~bring|~control … costs?|spend|spending|expenses?|waste|overtime|budget / under budget|below budget|within budget / ~save|~cut … MONEY / ~find|~identify … savings
  budgeting: ~budget / MONEY … (?<!(?:within|on|under|below) )budget / RUN|~plan|~track|~control … budgets?
  forecasting: ~forecast / ~predict|~project|~plan … demand|sales|revenue|costs?|needs|cash|spend|volumes?
  financial planning: ~budget|~forecast / MAKE|~manage … budgets?|forecasts?
  financial modeling: ~model … revenue|cash|costs?|deals?|valuations?|scenarios? / ~build|~make … models?
  financial reporting: ~prepare|~write|~produce|~compile|~file|~close|~present|~send|~report … financial|financials|monthly|quarterly|annual|weekly … reports?|statements?|accounts|books|results|numbers|close / month-?end|year-?end
  financial analysis: ~analyze|~analyse|~model|~review|~compare … costs?|financials?|budgets?|spend|spending|cash|margins?|profits?|profitability|revenue|variances?|investments?
  financial management: ~manage|~control|~oversee|~track … budgets?|finances|funds|spend|spending
  financial statements: ~prepare|~close|~review … statements?|books|accounts
  cash flow: ~forecast|~manage|~plan|~track … cash
  journal entries: ~post|~book|~record … entries|journals?
  month-end close: ~close … books|month / month-?end
  reconciliation: ~reconcile / ~balance|~match … accounts?|books|drawers?|tills?|registers?|statements?|ledgers?|invoices?
  accounts payable: ~pay|~process|~code|~match|~approve|~enter … invoices?|bills?|vendors?|suppliers?
  accounts receivable: ~collect|~chase|~recover|~follow up … payments?|invoices?|balances?|debts?|accounts? / overdue|past-due … payments?|invoices?|balances?|accounts?
  invoicing: ~invoice|~bill / ~send|~issue|~process|~prepare … invoices?|bills?
  billing: ~bill|~invoice / ~send|~issue|~process|~prepare … bills?|invoices?
  payments: ~take|~process|~handle|~collect|~accept|~post|~make … payments?|cards?|deposits?|transactions?|checks|cheques|rent
  collections: ~collect|~recover|~chase … payments?|debts?|balances?|accounts?|rent|money|invoices?|MONEY
  bookkeeping: ~keep|~do|~balance|~reconcile … books|ledgers?|accounts / bookkeeper|QuickBooks|Xero
  payroll: ~pay … STAFF / timesheets?
  variance analysis: variances?|actuals
  auditing: ~audit|auditor / ~review|~check|~inspect … records?|books|files|charts|statements|controls|timesheets?
  internal controls: ~audit|~test|~write|~set up … controls?
  tax preparation: ~prepare|~file|~do|~complete … tax|taxes|returns?
  loan processing, lending: ~process|~close|~review|~underwrite|~approve … loans?|mortgages?|applications?
  claims processing: ~process|~review|~handle|~settle|~adjust|~pay|~close … claims?
  banking: teller|banker|bank
  recruiting, talent acquisition: ~hire|~recruit|~headhunt|recruiter / ~interview|~screen|~source|~find … candidates?|applicants? / ~fill … roles?|positions?|openings?|vacancies|jobs|seats
  interviewing: interviewed|interviewing / ~interview … candidates?|applicants?
  onboarding: ~onboard|~orient / ~train|~welcome … NEW / ~set up … new … STAFF
  employee relations: ~handle|~resolve|~investigate|~settle|~advise|~mediate … grievances?|employees?|staff|managers?|disputes?
  benefits administration: ~enroll|~manage|~run|~explain|~administer … benefits|insurance|enrollment|pensions?
  performance management: performance reviews?|annual reviews?|yearly reviews?|appraisals?|performance evaluations? / ~review|~evaluate|~assess|~appraise|~rate … staff|employees?|performance|teams?|nurses?|reps?
  learning and development: TEACH … STAFF / ~train … NEW / MAKE|~run|~deliver|~lead … training|courses?|workshops?|onboarding
  staff training: TEACH … STAFF / ~train … NEW / (?:hire|hired|hiring) and (?:train|trained|training)
  coaching: ~mentor|~coach|~tutor / ~guide|~develop → STAFF / ~train|~teach … graduates?|interns?|trainees?|apprentices?|reps?|juniors? / one-on-ones? / ~train|~teach … STAFF / (?:hire|hired|hiring) and (?:train|trained|training)
  team leadership: ~manage|~lead|~oversee|~supervise|~direct|~head|~grow|~build|~motivate|responsible for|in charge of → STAFF|shifts?|department|unit(?! tests?) / ~run → shifts?|crews?|teams?|department|unit(?! tests?) / ~promote (?:\\d+|two|three|four|five|six|several|some) (?:of|team|staff|crew|people|employees|associates|reps|nurses|cooks|servers) / promoted to … lead|leader|supervisor|manager|foreman|head|director / and a (?:team|staff|crew) of / hire(?:,| and) (?:train|lead|manage|coach|schedule|develop)|hired(?:,| and) (?:trained|led|managed|coached|scheduled|developed)|hiring(?:,| and) (?:training|leading|managing|coaching|scheduling|developing) / (?<!\\b(?:the|with|under|for|to|by|from|notif\\w+|inform\\w*|assist\\w*|support\\w*|help\\w*|told|alert\\w*) (?:\\w+ ){0,4})(?:supervisor(?!:)|foreman|(?:team|shift|crew|group) lead|(?:team|shift|crew) leader|crew chief|charge nurse) / (?<![^\\n])(?:(?:assistant|senior|deputy|area) )?(?:store|shop|branch|restaurant|general|warehouse|plant|kitchen|floor|duty|night|nurse) manager
  scheduling: ~schedule / RUN|MAKE … schedules?|rotas?|rosters? / ~fill|~cover|~assign|~plan … shifts? / ~arrange|~book|~set up|~coordinate … meetings?|appointments?|interviews? / RUN|~maintain|~juggle … calendars?|diary|diaries
  project management: RUN|~deliver|~complete|~finish|~launch|~plan … projects?(?! (?:manager|lead|coordinator)) / (?<!\\b(?:with|under|for|to|by|from|notif\\w+|inform\\w*|assist\\w*|support\\w*|help\\w*|told):? (?:(?!as )\\w+ ){0,3})project (?:manager|coordinator|lead) / promoted to (?:\\w+ )?project (?:manager|coordinator|lead) / projects? … on time|on budget|under budget|on schedule
  program management: RUN|~start|~build|~launch|~create … programs?|programmes? / program manager|programme manager|program coordinator|program director
  project planning: ~plan … projects?|work|rollouts?|builds?|launch|launches|moves? / project plans?|timelines?|milestones?|gantt
  project scheduling: timelines?|milestones?|gantt / ~schedule … projects?|crews?|trades|work|jobs
  change management: ~lead|~manage|~guide|~run|~roll out|~train|~bring|~plan … change|switch|move|rollout|transition|migration|merger / ~move|~switch|~migrate|~roll out … new / ~introduce … systems?|tools?|software|process|processes
  operations management: LEAD → operations|STORE|restaurants?|plants?|warehouses?|sites?|branch|branches|locations?|units?(?! tests?)|departments?|shifts?|floor|facility / operations manager
  strategic planning: ~write|~set|~build|~lead|~develop|~shape|~draw up|~create … strategy|strategic|roadmap|business plan|annual plan
  process improvement, continuous improvement: ~improve|~streamline|~simplify|~redesign|~rewrite|~rework|~automate|~speed up|~optimize|~optimise|~overhaul|~standardize|~standardise|~fix|~change … process|processes|procedures?|workflows?|steps|checklists?|forms?|operations|handoffs?|routes?|layout|system / ~cut|~reduce|~shorten|~save|~halve … time|times|hours|minutes|days|weeks|steps|delays?|waits?|turnaround|backlog / ~automate|~streamline / ~cut|~reduce|~lower|~halve … errors?|mistakes?|scrap|waste|downtime|breakdowns?|rework|late|no-shows|return visits / ~cut|~reduce|~shorten|~bring … from … minutes|hours|days|weeks|months / ~suggest|~propose|~introduce|~set up|~start … changes?|ideas?|systems?|tools?|checklists?|templates?|schedules? … saved|saving|cut|cutting / minutes|hours|days|weeks|months … down from
  business analysis: ~gather|~write|~collect|~map|~document … requirements|processes|user stories|needs / business analyst
  stakeholder management: ~report to|~brief|~update|~present to|~keep|~advise|~work with … executives?|board|directors?|leadership|leaders|partners|investors|sponsors?|stakeholders?
  policy development: ~write|~draft|~develop|~update|~create … policy|policies|rules|guidelines?
  risk management: ~assess|~identify|~reduce|~manage|~mitigate|~lower|~spot … risks?|exposure|hazards?
  risk assessment: ~assess|~identify|~spot … risks?|hazards?
  compliance: compliant / ~comply with / ~pass|~prepare for|~lead|~clear … audits?|inspections?|surveys? / HIPAA|OSHA|GDPR|SOX|regulations / ~follow … rules|regulations?|laws?|standards?|protocols? / ~meet … (?:safety|legal|food|health|industry|federal|state|local|regulatory) … standards?|rules|requirements|codes? / (?:up|and|work|jobs|built|wired|installed) to code|within the law|building codes?|privacy rules|no violations|without a violation|no findings|no major findings / ~bring|~take|~lead|~guide … through … certification|accreditation|audits? / nist|gmp|fda|pci|soc ?2|iso \\d+
  quality control: ~inspect|~check|~test|~sample|~measure|~grade … parts?|products?|batch|batches|items?|units?|goods|samples?|quality|welds?|orders?|work|pieces / defects?|scrap|rework|rejects?
  quality assurance: ~test … releases?|builds?|software|features?|products?|code|apps?|changes|parts?|batch|batches / ~write|~automate … tests? / bugs|defects?
  quality improvement: ~cut|~reduce|~lower|~raise|~improve|~lift|~bring|~drop … falls|infections?|errors?|readmissions?|defects?|complaints?|outcomes?|scores?|quality|returns?|injuries|scrap|satisfaction|ratings?
  root cause analysis: root causes?|post-?mortems? / ~trace|~find|~track down … cause|causes|source|reason|fault
  product development: ~develop|~launch|~design|~bring … products?|prototypes?|product lines?|models?|features?
  KPIs: ~track|~measure|~report|~monitor … targets?|metrics?|numbers|results|performance|goals?
  go-to-market: ~launch … products?|markets?|lines?
  SOPs: ~write|~rewrite|~update|~create|~document|~draft … procedures?|manuals?|checklists?|guides?|playbooks?|handbooks?|instructions|processes
  workshops: ~run|~teach|~lead|~host|~give … class|classes|sessions?|seminars?
  report writing: ~write|~prepare|~compile|~file|~produce|~send|~draft|~build … reports?
  data analysis: ~analyze|~analyse|~study|~mine … data|numbers|figures|results|sales|trends|records|surveys?|metrics|usage|spend|feedback|patterns|logs? / MAKE|~maintain|~run … dashboards?|models?|pivot tables?|queries / ~analyze|~analyse / data analyst
  data science: data scientist / ~build|~train … (?:machine learning|predictive|ml|recommendation|classification|statistical) … models? / models? that (?:predict|recommend|classif|detect)\\w*
  data collection: ~collect|~gather|~record|~survey|~log … data|samples?|responses|information|measurements?|feedback|readings
  data visualization: ~chart|~visualize|~visualise / MAKE … dashboards?|charts?|graphs?
  statistical analysis: regression|statistical|statistics|significance
  procurement, purchasing: ~buy|~purchase|~source|~order|~procure|~negotiate … parts?|supplies|materials?|equipment|goods|food|products?|ingredients|stock|services|vendors?|suppliers? / purchase orders? / buyer
  vendor management: ~manage|~choose|~negotiate with|~renegotiate with|~work with|~move to|~switch|~consolidate|~source|~oversee|~cut|~pick|~replace … vendors?|suppliers?|contractors?
  inventory management: ~count|~track|~order|~manage|~keep|~take|~control|~maintain|~rotate|~reduce … stock|inventory|supplies|parts|skus?
  cycle counts: ~count … stock|inventory|parts|items|skus? / (?:weekly|daily|monthly|yearly|annual|stock|inventory) counts?|stock ?takes?|stock ?taking
  supply chain: ~source|~ship|~order … suppliers?|materials?|parts?|containers?
  logistics: ~ship|~deliver|~route|~dispatch|~transport|~arrange|~plan|~coordinate|~track|~load … shipments?|delivery|deliveries|freight|loads?|trucks?|parcels?|transport|containers?|fleet
  order processing: ~process|~enter|~fill|~take|~handle|~ship … orders?
  order picking: ~pick|~pull … orders?|items?|lines?|units?|cases?|pallets?
  packing: ~pack|~box|~wrap|~package
  shipping and receiving: ~ship|~receive|~unload|~send out|~load|~sign for … orders?|goods|parcels?|shipments?|pallets?|delivery|deliveries|stock|packages?|freight|trucks?
  loading and unloading: ~load|~unload
  material handling: ~move|~load|~lift|~unload|~stack|~stage … pallets?|materials?|boxes|freight|loads?|goods|stock
  route planning: ~plan|~map|~set|~design|~build|~change … routes?
  deliveries: ~deliver … orders?|parcels?|packages?|food|goods|meals?|mail|furniture|loads?|freight|supplies / ~drive|~make … delivery|deliveries|stops|route / driver / ~unload|~receive|~sign for … trucks?|deliveries|delivery|shipments?
  driver's license: ~drive (?:(?:an?|the|up|to|over|more|than|about|company|school|city|tour|large|heavy|delivery|passenger|box|dump|tow|transit|class|[\\d,.]+k?|\\w+-\\w+) ){0,4}(?:miles|trucks?|vans?|cars?|vehicles?|bus|buses|routes?)
  clean driving record: ~drive(?! (?:an? )?(?:fork|reach|pallet)) … without … accidents?|incidents?|tickets?|violations? / miles … without … accidents? / accident-free|no accidents|no at-fault accidents|zero accidents
  dispatching: ~dispatch / ~send|~route|~assign … drivers?|crews?|trucks?|technicians?|units / dispatcher
  fleet management: ~manage|~run|~maintain|~keep … fleet|trucks|vans|vehicles
  warehouse: ~pick|~pack|~load|~unload|~store|~ship|~receive|~stage … orders?|pallets?|goods|stock|trucks?|boxes|parcels?|shipments? / forklift|pallets?
  manufacturing: ~manufacture|production line|assembly line|plant|factory / ~build|~assemble|~run|~operate|~produce … parts?|units?(?! tests?)|products?|components?|machines?|lines?|press|presses
  production planning: ~plan|~schedule … production|runs?|shifts?|lines?
  assembly: ~assemble / ~put together|~build … units?(?! tests?)|parts?|furniture|components?|machines?|kits?|engines?|panels?
  machine operation: ~operate|~run|~set up … machines?|press|presses|lathes?|mills?|cnc|saws?|lines?|equipment|robots? / machine operator|machinist
  machining: ~machine|~mill|~turn|~drill … parts?|steel|metal|aluminum|components? / machinist
  welding: ~weld / welder
  fabrication: ~fabricate / ~cut|~bend|~weld|~form … metal|steel|parts?|sheet|aluminum|frames? / fabricator
  soldering: ~solder
  calibration: ~calibrate
  lean manufacturing: ~cut|~reduce … waste|scrap|changeover|downtime / kaizen|kanban
  equipment maintenance: ~maintain|~service|~repair|~fix|~overhaul|~look after|~rebuild … equipment|machines?|machinery|vehicles?|tools?|engines?|pumps?|trucks?|units?|motors?
  preventive maintenance: ~service|~maintain|~inspect|~lubricate|~grease … machines?|equipment|vehicles?|units?|systems?|engines?|motors?|trucks?|pumps?
  facilities maintenance: ~maintain|~repair|~fix|~look after … buildings?|facility|facilities|offices?|grounds|apartments?|property|properties|units|school|campus / maintenance technician
  work orders: ~complete|~close|~finish … jobs?|repairs?|service calls?|tickets?
  workplace safety: injury|injuries|accidents?|accident-free|incident-free / safety … record|training|meetings?|inspections?|checks?|audits?|talks?|walks?|program|standards?|rules?|procedures?|protocols? / OSHA
  power tools: drills?|saws?|grinders?|sanders?
  blueprint reading: ~read|~work from … drawings|plans|blueprints?|prints
  construction: ~build|~frame|~renovate|~remodel|~install|~pour … homes?|houses?|buildings?|kitchens?|decks?|additions?|roofs?|walls?|bathrooms?|foundations?
  carpentry: ~frame|~trim|~build|~hang|~install … cabinets?|decks?|doors?|walls?|stairs|furniture|windows|trim / carpenter
  plumbing: ~install|~repair|~fix|~replace|~unclog|~clear … pipes?|toilets?|sinks?|drains?|water heaters?|faucets?|leaks?|boilers? / plumber
  electrical work: ~wire|~rewire / ~install|~run|~pull|~replace … wiring|wires?|cables?|conduit|panels?|outlets?|circuits?|lighting|lights / electrician
  HVAC: ~install|~service|~repair … furnaces?|air conditioners?|boilers?|heat pumps?|ducts?|ductwork|chillers?
  painting: ~paint / painter
  concrete: ~pour|~finish … concrete|slabs?|foundations?
  roofing: ~shingle|~roof / roofs?|roofer
  landscaping: ~mow|~plant|~prune|~landscape / lawns?|gardens? / landscaper|gardener
  heavy equipment: excavators?|bulldozers?|backhoes?|loaders?|cranes?
  automotive repair: ~repair|~fix|~service|~replace|~diagnose … cars?|vehicles?|brakes?|engines?|transmissions?|trucks? / mechanic
  security patrols: ~patrol
  access control: ~check|~control … ids?|badges?|visitors?|doors?|gates?|entry
  surveillance: ~watch|~monitor … cameras?|cctv|screens
  emergency response: ~respond to|~answer|~handle|~attend|~treat … emergency|emergencies|alarms?|incidents?|code blues?|codes|fires?|accidents?
  investigations: ~investigate|~look into
  property management: ~manage|~look after|~run|~oversee|~maintain|~rent … property|properties|units?|apartments?|buildings?|tenants?|rentals?|homes
  leasing: ~lease / ~show|~rent|~fill|~sign|~let … apartments?|units?|homes?|tenants?|leases?|properties
  tenant relations: tenants?|residents?
  cost estimating: ~estimate|~quote|~bid / ~write|~prepare|~give|~price … quotes?|estimates?|bids?|jobs?|takeoffs? / estimator
  subcontractor management: LEAD|~hire|~schedule|~coordinate … subcontractors?|crews?|trades|subs|contractors?
  construction management: LEAD|~build|~deliver … sites?|builds?|crews?|construction / site manager|construction manager|superintendent
  site inspections: ~inspect|~walk|~visit … sites?|buildings?|homes?|roofs?|jobs?|projects?
  permitting: ~pull|~get|~obtain|~file|~secure … permits?
  technical writing: ~write|~rewrite|~document|~draft … documentation|docs|manuals?|guides?|specs?|specifications?|instructions|help pages?|help articles? / technical writer
  patient care: ~care for|~look after|~treat|~assess|~nurse|~attend|~help|~see|~monitor|~room|~support|~move|~prepare|~check in|~examine|~visit|~diagnose|~clean teeth for|~calm|~counsel|~bathe|~feed|~serve … patients?|residents? / nurse|caregiver
  patient assessment: ~assess|~triage|~examine|~evaluate … patients?|residents? / ~take|~check|~record … vitals?|vital signs|history|histories|blood pressure
  patient education: ~teach|~show|~explain|~educate|~coach|~advise … patients?|family|families|residents?
  patient safety: falls|bed alarms?|hourly rounds|medication errors?|two identifiers
  medication administration: ~give|~pass|~administer|~scan|~hand out|~draw up … medications?|meds|medicines?|doses?|insulin|tablets
  vital signs: vitals|blood pressure
  IV therapy: ivs?|infusions?|cannulas?
  critical care: icu|intensive care|ventilators?|ventilated
  acute care: med-surg|medical-surgical|step-down|icu|intensive care|emergency department|emergency room|telemetry
  emergency department: emergency room|trauma|er nurse|ed nurse
  phlebotomy: ~draw|~take … blood / blood draws?|venipunctures?|phlebotomist
  specimen collection: ~collect|~draw|~take|~label … specimens?|samples?|blood|swabs?
  laboratory testing: ~run|~perform|~do|~process|~test|~analyze|~analyse … tests?|assays?|samples?|specimens?|cultures?|panels?
  triage: ~triage|~prioritize|~prioritise … patients?|calls?|tickets?|cases? / ~triage / ~look into|~investigate|~sort|~rank … alerts?|tickets?|incidents?|requests?
  infection control: infections?|ppe / ~sterilize|~sterilise|~disinfect
  sterile technique: ~sterilize|~sterilise|sterile
  wound care: wounds?|dressings?|bedsores?
  care planning: care plans?|plans of care
  care coordination: ~coordinate|~arrange|~set up|~organize … care|referrals?|services|discharges?|follow-ups?
  discharge planning: ~discharge / discharges?
  charting: ~chart / ~document … care|visits?|patients?|vitals
  fall prevention: falls
  precepting: ~precept|preceptor / ~train|~orient|~mentor … new … nurses?|graduates?|grads?
  personal care: ~bathe|~dress|~feed|~help|~groom|~lift|~transfer … residents?|patients?|clients? / bathing|toileting|feeding|grooming|dressing
  dementia care: dementia|alzheimer's
  medical records: ~file|~update|~request|~scan|~pull|~chart … charts?|records? / ~keep … records … patients?|residents? / charting / ~keep|~maintain … (?:patient|medical|health) … records|charts|files
  medical billing: ~bill|~code|~submit … claims?|insurance|insurers?
  insurance verification: ~verify|~check|~confirm … insurance|coverage|eligibility|benefits
  pharmacy: pharmacist|prescriptions?
  counseling: ~counsel / counselor|counsellor|therapist
  case management: caseloads? / ~manage|~handle|~carry|~open|~close … cases?|caseload / caseworker|case manager
  dental hygiene: ~clean|~scale|~polish … teeth / dental cleanings?|hygienist
  dental assisting: chairside|dental assistant / ~assist … dentists?|fillings?|extractions?
  crisis intervention: crisis|crises|suicide / ~de-escalate
  treatment planning: treatment plans?
  advocacy: ~advocate|~speak up for|~stand up for
  social work: social worker|caseworker
  classroom management: ~manage|~lead|~run|~teach|~keep … class|classes|classrooms?|students?|pupils?|children|kids|behavior|behaviour / teacher
  lesson planning: ~plan|~write|~prepare|~build … lessons?|units?(?! tests?)|classes / ~plan|~prepare … activities … learning|class|students?|children
  curriculum development: ~write|~develop|~design|~build|~create|~plan|~revise|~rewrite … curriculum|curricula|courses?|units?(?! tests?)|syllabus|syllabi|lessons?
  assessment and feedback: ~grade|~mark|~assess … papers?|tests?|work|essays?|exams?|students?
  special education: ieps?|special needs|disability|disabilities
  tutoring: ~tutor / tutor
  parent communication: ~meet|~call|~update|~email|~write|~keep … parents?|families|guardians?
  childcare: ~look after|~care for|~watch|~supervise … children|kids|toddlers?|infants?|babies / nanny|babysitter
  early childhood: toddlers?|preschool|preschoolers|infants?
  admissions: ~admit / ~interview|~enroll … students?|applicants?|patients?
  academic advising: ~advise … students?
  legal research: ~research … law|laws|cases?|statutes?|precedents?|legal
  legal writing: ~draft|~write … briefs?|motions?|memos?|memoranda|pleadings?|contracts?|letters?
  contract drafting: ~draft|~write|~review … contracts?|agreements?|leases?
  litigation: (?:jury|bench|civil|criminal|court|mock) trials?|(?:to|at|for|through|\\d+) trials?(?! (?:runs?|periods?|balances?|users?|versions?|orders?|batch|lessons?))|depositions?|lawsuits?|hearings? / ~litigate / ~win|~settle|~argue|~try|~defend … cases?|lawsuits? / court (?:papers|filings?|cases?) / ~draft|~write|~file|~argue … motions?|pleadings?
  hair styling: ~cut|~color|~colour|~style … hair|clients? / hairdresser|hairstylist|barber|stylist
  personal training: ~train|~coach … clients?|(?<!(?:team|crew|staff|family|board) )members?
  translation: ~translate … TONGUES|documents?|letters?|contracts?|books?|menus?|articles?|manuals?|brochures?|leaflets?|forms|subtitles?|websites?|emails?|calls?|interviews?|conversations? / ~translate for … GUESTS|patients?|residents?|parents|people|court / translator
  language interpretation: ~interpret … patients?|clients?|families|customers?|parents|visitors|court|hearings?|spanish|sign language / interpreter
  troubleshooting: ~troubleshoot|~diagnose|~debug / ~fix|~repair|~resolve|~solve|~trace … problems?|issues?|faults?|outages?|errors?|bugs?|breakdowns?|failures?|machines?|equipment|networks?|printers?|computers?|jams?|leaks? / ~solve|~resolve|~close … tickets?|requests?|incidents? / ~find … faults?|bugs?|cause
  technical support: ~fix|~solve|~resolve|~answer|~handle|~close|~support|~help … tickets?|users?|laptops?|computers?|printers?|passwords?
  help desk: tickets?|service desk
  knowledge base: ~write|~update … help articles?|support articles?|how-to|how-tos|faqs?
  mentoring: ~mentor / ~coach|~guide|~teach|~train|~support … junior|new|younger|interns?|apprentices?|graduates?|trainees?|students?
  technical leadership: ~lead|~guide|~mentor|~direct … engineers?|developers?|architecture|migration|design reviews?
  cross-functional: ~work with|~partner with|~coordinate with|~lead|across|between … teams|departments|functions|disciplines / ~work with|~partner with … design|engineering|product|marketing|sales|finance|legal|operations|support / from … departments|teams|functions / with|~coordinate|between … engineers?|developers?|designers?|product managers?|marketing|sales|finance|doctors?|physicians?|nurses?|pharmacists?|contractors? … and … engineers?|developers?|designers?|product managers?|marketing|sales|finance|operations|support|legal|nurses?|doctors?|physicians?|therapists?|social workers?|pharmacists?|officials
  product management: product manager|product owner / ~write|~own|~set|~prioritize … roadmap|backlog|specs?
  user research: ~interview|~survey|~watch|~observe|~talk to|~test with … users?|customers?|people|participants?|shoppers?|patients? / usability tests?|usability testing
  UX: ~design|~redesign|~test|~sketch|~simplify … screens?|flows?|interfaces?|apps?|checkout|websites?|prototypes?|forms?|navigation / usability|wireframes? / ~wireframe
  UI design: ~design|~redesign|~draw … screens?|interfaces?|buttons|layouts?|components|mock-?ups?|icons?
  prototyping: ~prototype / prototypes?|mock-?ups?
  documentation: ~document / ~write … docs|documentation|guides?|manuals?|runbooks?|requirements|specs?|procedures?|instructions|sops?|protocols?|test plans? / ~chart|charting / ~keep|~maintain|~update … (?<!(?:attendance|safety|driving|perfect|clean|track) )records|charts?|logs?|files?
  accessibility: wcag|screen readers?|accessible
  performance optimization: ~cut|~reduce|~improve|~lower|~speed up|~halve|~drop … latency|load times?|response times?|memory|page speed|build times?|runtime|queries
  monitoring: ~monitor / alerts?|on-?call|uptime
  incident response: ~respond to|~handle|~run|~lead|~resolve … incidents?|outages?|pages?|alerts? / on-?call|post-?mortems?
  code review: ~review … code|pull requests?|prs?|merge requests?
  unit testing: ~write|~add|~run … unit|automated … tests? / tests? … coverage|test coverage
  software testing: ~test … releases?|builds?|software|features?|code|apps?|changes / ~write|~automate … tests?|test cases?|test plans? / ~run … test cases?|unit tests?|regression tests?|manual tests? / bugs
  test automation: ~automate … tests?|testing|regression
  Agile: sprints?|stand-?ups?|kanban|retrospectives?|backlog|user stories
  Scrum: sprints?|stand-?ups?
  DevOps: ~deploy … services?|releases?|apps?|infrastructure / ~automate … deployments?|infrastructure|pipelines?|deploys?
  microservices: ~split|~break up|~move … monolith|microservices
  system design: ~design|~architect|~redesign … systems?|services?|architecture|platform|pipelines?|schema|database
  API design: ~design|~build|~write … apis?|endpoints?
  back-end development: ~design|~build|~write|~develop … apis?|endpoints?|microservices?|back ?ends?
  web development: ~build|~develop|~launch|~write … websites?|web apps?|sites?|webpages?
  mobile development: ios|android / ~ship|~launch|~build|~develop … apps?
  software development: ~build|~write|~ship|~develop|~code|~program … software|apps?|code|platform / ~build|~ship|~develop|~program … (?<!(?:grant|loan|job|permit|patent|visa|insurance|credit|mortgage|college) )applications?|features?|(?:web|software|internal|automation|command-line|reporting) (?:tools?|services?|systems?) / software engineer|developer|programmer
  scripting: ~script / scripts?
  database administration: ~manage|~tune|~migrate|~back up|~maintain|~run … databases?
  data migration: ~migrate … data|databases?|records?|accounts|customers?|mailboxes|servers?|tables? / ~move … data|databases?|records?|accounts|customers?|mailboxes|servers?|tables?|files … to|into|onto|online
  data engineering: ~build|~maintain|~run … ${PIPELINES}|data warehouse|etl
  data pipelines: ~build|~maintain|~run|~move … ${PIPELINES}
  disaster recovery: ~restore|~recover|~back up
  backups: ~back up|~restore
  scalability: ~scale / ~handle|~serve|~process|~move|~make … requests?|transactions?|events?|messages?|records?|queries|predictions?|users? … a day|a second|per second|per day|an hour|a minute|daily
  high availability: uptime|downtime / ~keep … up|running|online|available … of the time
  A/B testing: ~test … versions?|variants?|headlines?|pages? / experiments?
  SEO: organic traffic|search rankings?|search results
  hardware troubleshooting: ~fix|~repair|~replace|~set up … laptops?|computers?|pcs?|printers?|desktops?|drives?
  system administration: ~manage|~maintain|~run|~set up|~patch … servers?|systems|linux|windows|accounts
`

const PAST: Record<string, string> = Object.fromEntries(
  (
    'lead led,run ran,build built,write wrote|written,rewrite rewrote|rewritten,teach taught,sell sold,upsell upsold,cross-sell cross-sold,buy bought,keep kept,hold held,give gave|given,take took|taken,make made,do did|done,get got,win won,draw drew|drawn,' +
    'speak spoke|spoken,speed sped|speeded,lay laid,ring rang|rung,rebuild rebuilt,drive drove|driven,grow grew|grown,meet met,send sent,pay paid,cut cut,set set,put put,bring brought,oversee oversaw|overseen,see saw|seen,spend spent,find found,feed fed,hang hung,bend bent,shoot shot,sweep swept,' +
    'troubleshoot troubleshot,proofread proofread,read read,input input,beat beat|beaten,hit hit,let let,break broke|broken,stand stood,underwrite underwrote|underwritten,bid bid,split split,choose chose|chosen,know knew|known'
  )
    .split(',')
    .map((p) => p.split(' ') as [string, string])
)
/** They double their last letter: planned, planning. */
const DOUBLED = new Set('plan ship scan prep drop stop map tag log mop trim wrap submit run cut set put get win hit let bid input chat bus skip chop split admit patrol transfer control program unclog'.split(' '))

/** "Plan" and "hires" are things as well as deeds. They are deeds where a line begins and after "and", "to" or "I". */
const STARTS = '(?:(?<![^\\n])|(?<=\\b(?:and|to|or|I|also|we|that|which|who) |[,&;:•–-] ?))'

/** Before these the word is no deed of theirs: "highly motivated", "well organized", "was hired", "trouble shooting", "paid training". */
const SAID_OF_THEM = '(?<!\\b(?:highly|well|very|extremely|self|newly|classically|formally|professionally|fully|specially|was|were|been|being|be|is|are|got|get) )'
const NOT_AFTER: Record<string, string> = {
  shoot: 'trouble',
  train: 'paid|free|formal|mandatory|annual|initial|required|extensive|receiv\\w+|complet\\w+|attend\\w*|support\\w*|through|after|during|safety|sales|job|company|and paid'
}
/** Nor do these come after a deed: "hired by the owner", "motivated team player", "trained nurse", "organized, reliable". */
const NOT_BEFORE: Record<string, string> = {
  motivate: '(?= (?:an?|the|my|our|all|\\d))',
  organize: '(?!,|(?: and)? (?:reliable|detail|efficient|punctual|friendly|hard|motivated|dedicated|responsible|careful|precise|calm|thorough|accurate|person|professional))',
  organise: '(?!,|(?: and)? (?:reliable|detail|efficient|punctual|friendly|hard|motivated|dedicated|responsible|careful|precise|calm|thorough|accurate|person|professional))',
  train: '(?! (?:in|as|nurse|cook|chef|mechanic|technician|engineer|electrician|welder|teacher|designer|developer|analyst|assistant|specialist|barista|bartender|driver|officer|operator|manager)\\b)'
}

function forms(verb: string): string {
  const past = PAST[verb]
  const stem = verb.endsWith('e') && !/(?:ee|oe|ye)$/.test(verb) ? verb.slice(0, -1) : DOUBLED.has(verb) ? verb + verb.at(-1) : verb
  const s = /[^aeiou]y$/.test(verb) ? `${verb.slice(0, -1)}ies` : /(?:s|x|z|ch|sh|do)$/.test(verb) ? `${verb}es` : `${verb}s`
  const ed = past ?? (/[^aeiou]y$/.test(verb) ? `${verb.slice(0, -1)}ied` : /[^aeiou]el$/.test(verb) || verb === 'counsel' || verb === 'model' ? `${stem}l?ed` : `${stem}ed`)
  const ing = `${stem}${/el$/.test(stem) ? 'l?' : ''}ing`
  // "Results oriented" is said of a person, "welcomed and oriented" is done.
  return `(?:${STARTS}(?:${verb}|${s})|${verb === 'orient' ? STARTS : SAID_OF_THEM}(?:${ed})(?! by (?!\\d))${NOT_BEFORE[verb] ?? ''}|${NOT_AFTER[verb] ? `(?<!\\b(?:${NOT_AFTER[verb]}) )` : ''}${ing})`
}

const SPACE = '[^\\S\\n]+'
/** One word or phrase between the bars. Its spaces may be hyphens: "door to door", "door-to-door". */
const phrase = (w: string): string => {
  if (GROUPS[w]) return GROUPS[w].split('|').map(phrase).join('|')
  const [, verb, rest] = /^~([a-z-]+)(.*)$/.exec(w) ?? []
  return (verb ? `(?:${forms(verb)})${rest}` : w).replace(/ /g, `(?:${SPACE}|-)`)
}
/** One way to say it, with up to four words where the dots are. */
const pattern = (way: string): string =>
  way
    .split(/ ([…→]) /)
    .map((part, i) => (i % 2 ? `,?(?:${SPACE}${part === '→' ? '(?!(?:for|to|by|from|across|used|in|at|on|via|through|about)(?![\\w-]))' : ''}[^\\s.;:!?]+){0,4}?${SPACE}` : `(?:${part.split('|').map(phrase).join('|')})`))
    .join('')

const WAYS = new Map(
  TABLE.trim()
    .split('\n')
    .flatMap((l) => {
      const at = l.indexOf(':')
      return l.slice(0, at).trim().split(', ').map((name) => [name, l.slice(at + 1).trim()] as const)
    })
)
export const DOABLE = [...WAYS.keys()]
const made = new Map<string, RegExp>()

/** Where these are, a server is a machine. */
const COMPUTERS = /\b(?:linux|unix|vmware|windows server|sql|aws|azure|virtual machines?|devops|data ?cent(?:er|re)s?|databases?|server[- ]side|networks?)\b/i

/** What a text says that shows a skill without naming it: its sentence, from where it matters. Null when nothing does. */
export function doing(skill: string, whole: string): string | null {
  const ways = WAYS.get(skill)
  if (!ways) return null
  // Thousands of spaces in a row would take minutes to look back over.
  const text = whole.replace(/[^\S\n]{2,}/g, ' ')
  let re = made.get(skill)
  if (!re) made.set(skill, (re = new RegExp(`(?<![\\w-])(?:${ways.split(' / ').map(pattern).join('|')})(?![\\w])`, 'gi')))
  const machines = COMPUTERS.test(text)
  let at = -1
  for (const m of text.replace(/[’‘]/g, "'").matchAll(re))
    if (!(machines && /\bservers?$/i.test(m[0]))) {
      at = m.index
      break
    }
  if (at < 0) return null
  const end = text.indexOf('\n', at)
  const before = text.slice(text.lastIndexOf('\n', at) + 1, at).split(/(?<=[.!?;]) /).at(-1)!
  const said = text.slice(at, end < 0 ? undefined : end).split(/(?<=[^.\s]{2}[.!?;]) /)[0]
  // Far into a long sentence, what comes before it only gets in the way.
  return (before.length < 40 ? before + said : `…${said}`).trim().replace(/[.;]$/, '')
}
