import { CITIES, JOB_TOWNS } from './cities'
import { COUNTRIES, STATES } from './regions'
import { isAction } from './verbs'
import { MONTH, MONTHS } from './when'

/** Words that make a line a job title. */
export const JOB_WORD =
  /\b(?:engineer|developer|manager|director|analyst|designer|nurse|consultant|assistant|associate|coordinator|specialist|generalist|administrator|architect|scientist|researcher|teacher|instructor|tutor|lecturer|professor|accountant|bookkeeper|auditor|controller|officer|lead|leader|head|supervisor|foreman|superintendent|technician|mechanic|electrician|plumber|welder|carpenter|machinist|installer|inspector|surveyor|estimator|representative|intern|trainee|apprentice|editor|(?:copy|script|screen)?writer|producer|photographer|chef|cook|baker|barista|bartender|server|waiter|waitress|host|hostess|housekeeper|cleaner|janitor|custodian|executive|strategist|marketer|merchandiser|recruiter|programmer|operator|therapist|hygienist|pharmacist|paramedic|midwife|physician|counsell?or|social worker|caregiver|carer|aide|nanny|attorney|solicitor|paralegal|agent|adviser|advisor|broker|underwriter|teller|clerk|cashier|receptionist|secretary|president|partner|planner|scheduler|dispatcher|buyer|driver|handler|picker|packer|stocker|loader|worker|labou?rer|guard|stylist|librarian|registrar|trainer|coach|attendant|ambassador|(?<!co-)operative|practitioner|warden|porter|courier|joiner|bricklayer|roofer|painter|fitter|surgeon|doctor|dentist|economist|chemist|biologist|gardener|groundskeeper|landscaper|groomer|handyman|maintainer|assembler|fabricator|millwright|pipefitter|roustabout|deckhand|detailer|lifeguard|firefighter|investigator|examiner|adjuster|appraiser|assessor|processor|tester|modeler|trader|banker|actuary|facilitator|liaison|translator|interpreter|transcriptionist|phlebotomist|nutritionist|dietitian|florist|optometrist|educator|chaplain|pastor|steward|concierge|valet|butler|\w+(?:ologist|ician|grapher))s?\b/i
/** More of them, sure only at the top of a post. */
const TITLE_WORD =
  /\b(?:reps?|tech|crew|(?:team|crew|staff) member|modell?er|intern(?:ship)?|externship|co-?op|apprenticeship|fellow|fellowship|resident|residency|lpn|rn|lvn|cna|pta|cota|crna|np|app|eit|professionals?|providers?|owner|master|sme|sdr|bdr|vp|svp|avp|mgr|supvr|hand|helper|help|expert|evangelist|advocate|principal|dean|provost|minister|coder|scribe|biller|collector|grader|sorter|grinder|captain|pilot|mate|sales|leasing|counsel|judge|deputy|sergeant|marshal|monitor|faculty|substitute|adjunct|volunteer|maintenance|consulting|person|pro|closer|contributor|artist|dba|ba|pm|qa|chief|detective|negotiator|transcriber|pgt|tgt|prt|hod|agm|dgm|jrf|toolmaker|salesperson|entrepreneur|extender|counterperson|delivery|recycler|lookout|runner|rider|dasher|player|performer|dancer|model|musician|champion|opening|openings)s?\b/i

const words = (s: string): Set<string> => new Set(s.split(' '))
/** Said at the top of a post without naming anybody: kinds of work, departments, headings. */
const PLAIN = words(
  'full part time full-time part-time fulltime parttime contract contractor temporary temp permanent perm casual seasonal freelance per diem prn regular exempt non-exempt nonexempt hourly salaried salary salaries pay wage ' +
    'remote remotely hybrid on-site onsite site in-person person office home based work working day days night nights evening evenings weekend weekends shift shifts 1st 2nd 3rd first second third rotating flexible schedule hours week month year entry mid level mid-senior ' +
    'w2 c2c 1099 hire multiple openings opening vacancy vacancies urgent immediate immediately new now hiring wanted needed ' +
    'and or of the to a an in at for with by from no not any all other others more less etc us our your you we i ' +
    'engineering marketing sales operations finance financial accounting human resources hr people product products design customer success support service services legal nursing patient care supply chain store stores it information technology data security ' +
    'administration administrative admin healthcare health medical retail education manufacturing production maintenance facilities logistics warehouse warehousing research development r&d business corporate clinical general professional technical management creative ' +
    'communications procurement quality assurance analytics strategy program programs project projects hospitality food beverage construction software hardware digital media e-commerce ecommerce ' +
    'job jobs role roles position positions title posting post description descriptions summary overview details detail information info responsibilities responsibility duties requirements requirement qualifications qualification skills experience purpose function functions objective ' +
    'objectives benefits benefit perks compensation about company team teams department departments division category location locations type types id number requisition req ref reference code status employment employer organization organisation unit area field level grade band ' +
    'key main primary essential basic minimum preferred required additional opportunity opportunities scope introduction intro background profile mission vision values culture who what why how where when apply today join is are will be this that it start date posted closing deadline ' +
    'my me network messaging notifications premium careers career explore learn task tasks headquarters hq center centre provider providers eligible previous transparency solution solutions foundation system systems monday mon tuesday tue wednesday wed thursday thu friday fri saturday sat sunday sun am pm get know making innovating client clients ' +
    'brief consider scheduled external internal target text principal machine learning travel paid training availability goal goals address questionnaire staff union nonunion bonus sign-on commission weekly overtime plus tips daily great open house walk-in interviews interview ' +
    'recruitment notification advertisement advt requires require walkin drive mega venue ' +
    'yes no none tbd n/a na equal eeo eoe inclusion diversity statement disclaimer notice note important please read'
)
const REGIONS = words(
  'al ak az ar ca co ct de fl ga hi id il in ia ks ky la me md ma mi mn ms mo mt ne nv nh nj nm ny nc nd oh ok or pa ri sc sd tn tx ut vt va wa wv wi wy dc on qc bc ab mb sk ns nb nl pe nsw vic qld uk us usa uae eu emea apac nz ' +
    'alabama alaska arizona arkansas california colorado connecticut delaware florida georgia hawaii idaho illinois indiana iowa kansas kentucky louisiana maine maryland massachusetts michigan minnesota mississippi missouri montana nebraska nevada ohio oklahoma oregon ' +
    'pennsylvania tennessee texas utah vermont virginia washington wisconsin wyoming ontario quebec alberta manitoba saskatchewan england scotland wales ireland britain canada australia zealand india singapore germany france spain netherlands philippines pakistan nigeria kenya ' +
    'yorkshire lancashire kent surrey essex sussex cheshire hampshire devon cornwall norfolk suffolk dorset somerset cumbria merseyside midlands berkshire hertfordshire oxfordshire cambridgeshire derbyshire lincolnshire staffordshire warwickshire worcestershire gloucestershire ' +
    'nottinghamshire leicestershire northamptonshire buckinghamshire bedfordshire wiltshire shropshire northumberland victoria queensland tasmania maharashtra karnataka telangana gujarat punjab haryana kerala kingdom states'
)
const TOWNS = words(
  'london manchester birmingham leeds glasgow edinburgh liverpool bristol sheffield cardiff belfast newcastle nottingham leicester cambridge oxford reading brighton southampton dublin cork galway ' +
    'boston chicago houston phoenix philadelphia dallas austin jacksonville columbus charlotte indianapolis seattle denver nashville detroit portland memphis louisville baltimore milwaukee albuquerque tucson fresno sacramento atlanta omaha raleigh miami oakland minneapolis tampa ' +
    'cleveland pittsburgh cincinnati orlando newark buffalo richmond spokane boise tulsa wichita honolulu anchorage brooklyn manhattan queens bronx hoboken stamford hartford providence rochester ' +
    'toronto montreal vancouver calgary edmonton ottawa winnipeg halifax sydney melbourne brisbane perth adelaide canberra auckland wellington ' +
    'bengaluru bangalore mumbai delhi hyderabad chennai pune kolkata gurgaon gurugram noida ahmedabad berlin munich hamburg amsterdam paris madrid barcelona lisbon zurich dubai manila lagos nairobi ' +
    'new york san francisco los angeles diego jose antonio las vegas st saint louis paul fort worth el paso kansas city salt lake long beach santa ana clara monica cruz north south east west central northern southern eastern western greater metro metropolitan area bay county region downtown'
)
/** Whole names of towns and states, such as "Navi Mumbai" and "Uttar Pradesh". */
const NAMED_PLACES = new Set([...CITIES, ...JOB_TOWNS, ...STATES, ...COUNTRIES, 'Delhi NCR', 'NCR', 'Pan India', 'PAN India', 'Bombay', 'Madras', 'Calcutta', 'Baroda', 'Vizag', 'Nasik', 'Zirakpur', 'Panchkula', 'Bhiwandi', 'Manesar', 'Vapi', 'Anand', 'Salem', 'Hosur', 'Tiruppur', 'Siliguri', 'Kota', 'Ajmer', 'Bikaner', 'Bareilly', 'Moradabad', 'Aligarh', 'Gorakhpur', 'Panipat', 'Sonipat', 'Kolhapur', 'Solapur', 'Bhavnagar', 'Jamnagar', 'Bhilai', 'Bilaspur', 'Jabalpur', 'Ujjain', 'Dhanbad', 'Bokaro', 'Durgapur', 'Rourkela', 'Cuttack', 'Nellore', 'Kakinada', 'Kurnool', 'Shimla', 'Jammu', 'Srinagar', 'Ooty', 'Palakkad', 'Alappuzha'].map((x) => x.toLowerCase()))
const parts = (s: string): string[] => s.toLowerCase().match(/[\p{L}\p{N}&][\p{L}\p{N}&'’-]*/gu) ?? []
/** "Austin, TX 78701", "Greater Seattle Area", "Remote (UK)", "Delhi / NCR", "Bengaluru/Bangalore". */
const isPlace = (l: string): boolean => {
  const bare = l.replace(/\([^)]*\)/g, ' ').replace(/\b(?:\d{5}(?:-\d{4})?|[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2})\b/g, ' ').trim()
  const pieces = bare.split(/,\s*|\s+[-–]\s+|\s*\/\s*/).filter((x) => x.trim())
  // "ME" is Maine, "me" isn't.
  const known = (x: string): boolean => NAMED_PLACES.has(x.trim().toLowerCase()) || (parts(x).length > 0 && parts(x).every((w) => TOWNS.has(w) || (REGIONS.has(w) && (w.length > 3 || x.includes(w.toUpperCase())))))
  return pieces.length > 0 && (pieces.every(known) || (pieces.length > 1 && known(pieces[pieces.length - 1]) && !/\b(?:university|college|school|hospital|academy|institute|clinic)\b/i.test(pieces[0]) && parts(pieces[0]).length < 5 && !JOB_WORD.test(bare) && !/\b(?:inc|llc|co|corp|ltd|limited)\b/i.test(bare)))
}
/** Buttons, ratings, pay and dates: what a job site puts around a title and an employer. */
const AROUND = new RegExp(
  `^(?:${[
    '[-–] ?job post|share|saved?|follow(?:ing)?|message|print|report(?: this)? ?(?:job)?|copy link|sign in|log in|next|previous|dismiss|hide|close|back|menu|search|skip to .*|back to .*|(?:view|see|show) (?:all|more|less|similar|match|your)\\b.*|share (?:this )?(?:job|role|position)|refer a friend|logo',
    '(?:easy |quick |1-click )?apply\\b.{0,40}|applied(?: (?:on|\\d).{0,30})?',
    '.*\\d.*\\b(?:applicants?|clicked apply|reviews?|ratings?|out of 5(?: stars)?|followers|connections?|alumni|employees)\\b.{0,30}|(?:applicants?|followers|connections|alumni|employees|(?:(?:all|company|employee|read|see|write an?|no) )*(?:reviews?|ratings?)(?: yet)?)|\\d(?:\\.\\d+)?\\s*[★⭐]?|[★⭐].*',
    '(?:promoted|sponsored|responses managed|actively|no longer accepting|urgently hiring|hiring (?:now|multiple|immediately)|multiple hires|featured|verified|viewed|be (?:an early|among)|via)\\b.{0,60}',
    '(?:re)?posted\\b.*|.*\\bago|(?:just )?(?:today|yesterday)|(?:closes?|closing|starts?|starting|apply by|deadline)\\b.{0,40}|\\d{1,2} \\w+ \\d{4}|\\w+ \\d{1,2},? \\d{4}|\\d+[/.-]\\d+[/.-]\\d+',
    '(?:exp(?:erience)?[ .:–-]*)?\\d{1,2}\\+?(?: ?(?:[-–]|to) ?\\d{1,2}\\+?)? ?(?:years?|yrs?)\\.?(?: (?:of )?exp(?:erience)?)?|freshers?(?: only)?',
    '(?:salary )?not (?:disclosed|mentioned|specified)(?: by recruiter)?|unpaid|as per (?:industry|market|company)\\b.*|best in (?:the )?industry|(?:(?:inr|rs|₹|ctc|salary|stipend)[ .:]*)?\\d[\\d,.]* ?(?:k|l|lacs?|lakhs?|cr)?(?: ?(?:[-–]|to) ?(?:rs\\.? ?|₹ ?)?\\d[\\d,.]*)? ?(?:lacs?|lakhs?|lpa|l\\.p\\.a|crores?|cr|k|p\\.? ?a|p\\.? ?m)\\b.*',
    'openings?(?: ?: ?\\d+)?|(?:register|login) to apply|send me jobs like this|i(?: a|[\'’])m interested|job match score|early applicant|key ?skills|job highlights|work experience|walk-?in(?: drive| interview)?s?|hiring office located in .*|(?:temp\\. )?wfh\\b.*|immediate joiners?(?: only| preferred)?',
    '(?:(?:up to|from|starting(?: at| from)?|pay|salary|rate|hourly|make|earn|est\\.?)[: ]+)?[$£€₹] ?\\d.*|\\d.*\\b(?:per|an?) (?:hour|annum|year|week|month)\\b.*|.*\\((?:employer|glassdoor) est\\.?\\).*|#?[A-Z]{0,4}[-_ ]?\\d[\\d-]{3,}'
  ].join('|')})$`,
  'i'
)
/** Where the text of the post begins on a job site's page. */
const TEXT_STARTS = /^(?:about the job|full job description|job details|job description)$/i
/** Where the page goes on without the post: other jobs, the employer's page, the site's own links. */
const TEXT_ENDS =
  /^(?:set alert for similar jobs|(?:similar|related|recommended|more|other) jobs|more jobs .{0,40}|jobs you may .*|people also viewed|about the company|see more jobs like this|looking for talent\??|report (?:this )?job|about company|(?:roles|services) you might be interested in|beware of imposters!?|hiring lab|job search faster .*|if you require alternative methods of application.*|create a job alert|apply for this job|share this job.{0,20}|interested in building your career .*)$/i
/** What a site or a sender puts around a title: "Now hiring:", "(Remote)", "- job post". */
const TITLE_LEAD = /^(?:(?:job|position|posting|role) title|title|role|position|job|now hiring|we(?:'re|’re| are) hiring|hiring|job opening|open position|vacancy|urgent(?:ly)?(?: (?:hiring|required|opening|requirement))?|walk-? ?in)\s*(?:[:!–-]+|\|+)\s*/i
/** "Required: Excel, scheduling" asks for skills, "Required: Store Manager" for somebody. */
const WANTED_LEAD = /^(?:urgently )?(?:required?|wanted|need(?:ed)?)(?:\s*(?:[:!–-]+|\|+)\s*|\s+(?:an?\s+|\d+\s+)?)(?=\S)/i
/** "Urgent opening for", "Walk-in interview for the post of", "We are hiring for", "Cedar Foods is looking for a". */
const HEADING = /^(?:(?:relevant|required|work|minimum|years of|professional|preferred|desired) (?:\w+ )?(?:experience|skills?|qualifications?|education)\b.*|certifications?\b.*|licen[sc]es?\b.*|requirements?|experience|qualifications?|skills?|education|responsibilit(?:y|ies)|duties|job (?:description|details|summary)|location|salary|overview|about\b.*|search (?:jobs?|by|for)\b.*|how to apply.*|what .*|who .*|you\b.*|we\b.*)$/i
const HIRING_LEAD =
  /^(?:(?:(?:we(?:'re|’re| are)|now|urgently|currently) )+hiring(?: (?:an?|\d+))?|.{2,40}? is (?:now |currently |urgently )?(?:hiring(?: for)?|looking for|recruiting(?: for)?)(?: an?)?|(?:(?:very|most|urgent(?:ly)?|immediate(?:ly)?|excellent|great|exciting|mega|direct|new|current|multiple|bulk|jobs?|career|walk-? ?in|we(?:'re|’re| are)|we have|now|an?|the) )*(?:hiring|openings?|vacanc(?:y|ies)|requirements?|required?|looking|needed?|wanted|opportunit(?:y|ies)|drives?|interviews?|walk-? ?ins?|recruitment|positions?|posts?|jobs?) (?:of|for|as)(?: (?:the )?(?:post|position|role|profile)s? (?:of|for))?(?: an?| the)?) (?=\S)/i
/** "We are hiring a Receptionist for Harbor Dental", "Now hiring Cooks with two years of experience": the title ends there. */
const HIRING_FOR = /^((?:(?:we(?:'re|’re| are)|now|urgently|currently) )+hiring (?!(?:for|of|as) )(?:(?:an?|\d+) )?\S+(?: (?!(?:for|with) )\S+)*) (?:for|with) \S.*$/i
/** "for our client", "in a leading hospital", "with an MNC": who it is for, without a name. */
const FOR_SOMEONE = /\s+(?:for|with|in)\s+(?:(?:an?|our|one of (?:our|the)|the)\s+)?(?:(?:leading|reputed|renowned|well[- ]known|top)\s\S.*|(?:(?:us|uk|our|top|big|various|multiple|direct|esteemed|prestigious)\s+){0,2}(?:clients?|mncs?)\b.*)$/i
/** "(3-5 yrs)", "- 2 to 4 years", "| Immediate joiners". */
/** "- $2,150/wk", "$21.00 per hour" up to the end or up to "at Harbor House". */
const PAY_TAIL = /\s*[-–(*,]*\s*(?:(?:[Uu]p to|UP TO|[Ss]tarting|[Mm]ake|[Ee]arn) )?[$£€₹] ?\d(?:(?! (?:at|@) [A-Z]).)*(?=$| (?:at|@) [A-Z])/
const CALL_TAIL = /[\s–,|@-]*(?:\b(?:call|contact|whats ?app)\b\D{0,25})?(?:\+?91[ -]?)?[6-9]\d{4}[ -]?\d{5}\W*$/i
const WHEN_TAIL = /\s*(?:[-–,|(]\s*)*(?:(?:with\s+)?\d{1,2}\+?\s*(?:yrs?\s*)?(?:(?:[-–]|to)\s*\d{1,2}\+?\s*)?(?:years?|yrs?)\b(?:\s+(?:of\s+)?exp(?:erience)?)?|(?<=[-–,|(]\s*)(?:immediate(?:ly)? join\w*.*|freshers?\b.*|urgent\w*|wfh|work from home|walk-?in\b.*))[\s).]*$/i
const TITLE_TAIL =
  /(?:\s*\([^)]*\b(?:remote|hybrid|on-?site|in-?office|m\/f\/d|m\/w\/d|f\/m\/x|full[- ]time|part[- ]time|contract|temporary|permanent|shift|nights?|days?|evenings?|weekends?)\b[^)]*\)|\s*[-–] ?job post(?:ing)?)\s*$/i
/** "Acme, Inc.", "Acme (India) Pvt. Ltd.", "Acme Private Limited". */
export const LEGAL = /(?<!&),?\s+(?:\((?:india|i|p|pvt|opc)\.?\)\s*|(?:pvt|private|opc|p)(?:\.\s*|\s+))*(?:incorporated|inc|l\.?l\.?c|ltd|limited|l\.?l\.?p|plc|corp|co|p\.?c|n\.a|pvt)\.?$|\s+\((?:india|pvt)\.?\)$/i
/** Words that name an employer even with a town after them: "Rosemount Lodge Care Home, Harrogate". */
const ORG =
  /\b(?:home|school|schools|academy|college|university|hospital|clinic|cent(?:re|er)|group|services|trust|council|hotel|restaurant|surgery|practice|house|store|stores|solutions|systems?|company|agency|bank|foundation|library|museum|studios?|partners|associates|consultants|architects|engineers|designers|advisors|advisers|planners|producers|solicitors|warehouse|health|healthcare|medical|staffing|technologies|industries|international|logistics|district|county|inc|llc|llp|ltd|co|corp)\.?$/i

const NAME = "(?:[\\p{Lu}0-9]|[a-z]{1,2}(?=\\p{Lu}))[\\p{L}\\p{N}&.'’-]*(?: (?:(?:&|of|the|and|for) )*[\\p{Lu}0-9][\\p{L}\\p{N}&.'’-]*){0,5}"
const NOT_COMPANY =
  /^(?:the(?:$| (?:team|company|role|job|position|post|ideal|successful|candidate|university|hospital|school|clinic|client|firm|store|person|department|work|right|opportunity|salary|business|organi[sz]ation|office|shift|schedule|benefits|day|next|following|first|new)\b)|this|our(?! lady)|we|you|your|it|us|he|she|they|a|an|about|role|job|position|company|team|remote|hybrid|on-?site|full|part|what|who|why|how|there|here|benefits|salary|location|share|save|apply|easy|show|new|now|posted|reposted|promoted|urgent|permanent|contract|requirements|responsibilities|qualifications|overview|description|department(?! of)|please|as|if|in|at(?!&)|join|eeo|eoe|equal|applications?|applicants?|candidates?|interested|eligible|freshers?|walk-?in|venue|date|time|greetings|dear|hi|hello|regards|thanks|qualification|experience|linkedin|indeed|glassdoor|monster|ziprecruiter|reed|totaljobs|naukri|foundit|shine|internshala|seek|handshake)\b/i

/** "Aéropostale" begins with an A, not with the word "a". */
const bare = (c: string): string => c.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
/** "Marlow Partners" and "Hart Associates" are firms, though a partner and an associate are people. */
const isFirm = (c: string): boolean => new RegExp(`^${NAME}$`, 'u').test(c) && !NOT_COMPANY.test(bare(c)) && (!JOB_WORD.test(c.replace(/ \w+$/, (w) => (ORG.test(w) ? '' : w))) || (ORG.test(c) && /['’]/.test(c)))
/** "Bankers Life", "Doctors Hospital" */
const peopleOf = (l: string): boolean => /^[A-Z]\w+s [A-Z]/.test(l) && JOB_WORD.test(l.split(' ')[0])
/** "Reproductive Medicine Associates (RMA Network)", "Baker Consultants LLC", "The Chefs' Warehouse": job words, but no job. */
const firmLike = (l: string): boolean => LEGAL.test(l) || peopleOf(l) || (ORG.test(l) && /['’]/.test(l)) || /\b(?:partners|associates|consultants|architects|engineers|designers|advisors|advisers|planners|producers|solicitors|builders)(?: \([^)]*\))?$/i.test(l)
/** "JOURNEYMAN ELECTRICIAN" said quietly; short words such as RN and HR stay as they are. */
const calm = (t: string): string => (/[a-z]/.test(t) ? t : t.replace(/[A-Z]{4,}/g, (w) => w[0] + w.slice(1).toLowerCase()))
const escaped = (c: string): string => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const bars = (l: string): string[] => l.split(/\s+(?:\|+|·|•)\s+/)
const dashes = (l: string): string[] => l.split(/\s+[-–—]\s+/)
/** Says when, where, how much or what kind, and neither who nor what for. */
const silent = (l: string): boolean => AROUND.test(l) || bars(l).flatMap(dashes).every((x) => AROUND.test(x) || isPlace(x) || parts(x).every((w) => PLAIN.has(w) || /^\d+$/.test(w)))

/** "Urgently looking for || Store Manager || Pune": what is said before the title. */
function plainLead(t: string): string {
  let said = t.replace(HIRING_FOR, '$1').replace(TITLE_LEAD, '')
  const wanted = said.replace(WANTED_LEAD, '')
  if (JOB_WORD.test(wanted.split(/[,;]/)[0])) said = wanted
  const lead = said.match(HIRING_LEAD)?.[0] ?? ''
  const rest = said.slice(lead.length)
  // "Harbor House is hiring an outgoing person to…" is a sentence, not a title.
  return lead && rest.length > 2 && rest.length < 90 && /^[A-Z\d.]/.test(rest) && !/[a-z]{3}[.!?]$|\b(?:to|who|that|their|they|has|have|will)\b/.test(rest) ? rest : said
}
/** "Store Manager, Seabrook, NH", "Store Manager - Pune", "Store Manager (Pune)" without the place. */
function plainPlace(t: string): string {
  const m = t.match(/^(.*[^\s,@/|(–-])(?:\s*[-–,@/|(]+\s*|\s+(?:in|at)\s+)([^-–,@/|()]+)\)?$/)
  if (!m || m[1].length < 3 || !isPlace(m[2])) return t
  // A state or a country says little by itself: "Seabrook, NH" goes as one.
  const town = m[1].match(/^(.*[^\s,@/|(–-])\s*[-–,@/|(]+\s*([A-Z][^-–,@/|()]+)$/)
  if (town && !JOB_WORD.test(town[2]) && !TITLE_WORD.test(town[2]) && parts(m[2]).every((w) => REGIONS.has(w)) && parts(town[2]).length < 4) return town[1]
  return (m[1].match(/\(/g)?.length ?? 0) > (m[1].match(/\)/g)?.length ?? 0) ? t : m[1]
}
/** "Copper Kettle in Salem, OR $15 an hour" is Copper Kettle. */
function bareName(t: string): string {
  const less = plainPlace(t.replace(PAY_TAIL, ''))
  return less === t ? t : bareName(less)
}
/** A title without what was put around it: "Urgent opening for Store Manager - Pune (3-5 yrs)" is a Store Manager. */
function plainTitle(t: string): string {
  for (let was = ''; was !== t; ) {
    was = t
    t = plainLead(t).replace(TITLE_TAIL, '').replace(PAY_TAIL, '')
    const less = t.length < 110 ? t.replace(CALL_TAIL, '').replace(FOR_SOMEONE, '').replace(WHEN_TAIL, '') : t
    t = plainPlace(less.length > 2 ? less : t)
  }
  return t
}
/** Between two sentences: not after "Sr.", "St." or "Asst.". */
const NEXT_SENTENCE = /(?<=[\p{L}\p{N}]{3}\)?[.!]+)(?<!\b(?:asst|assoc|coord|dept|govt|exec|admin|tech|engg|mgr|supv|snr|grad|dip|req|exp|gen|min|max|approx|sal|ltd|inc|pvt)\.)\s+(?=\S)/iu
/** "Kitchen Porter needed asap", "Accountant required for our Pune office", but not "as required". */
const WANTED_TAIL = /(?<!\b(?:as|be|if|when|where|not|no|experience|clearance|licen[sc]e))\s+(?:(?:is|are) )?(?:urgently |immediately )?(?:needed|required|wanted)\b/i
/** The job in a title that goes on: "Kitchen Porter needed asap", "1. Store Manager". A `chat` says more than that in the same
 *  breath: "2 waiters and 1 cook for a restaurant in Pune". */
function onlyTitle(t: string, chat = false): string {
  const said = t.replace(/^\d{1,2}[.)]\s+/, '')
  // "Registered Nurse (license required)"
  const open = said.replace(/\([^)]*\)|\[[^\]]*\]/g, (x) => '_'.repeat(x.length))
  const long = parts(said).length > 8
  const ends = [open.search(WANTED_TAIL), long ? open.search(NEXT_SENTENCE) : -1].filter((i) => i >= 0)
  if (!ends.length && !chat) return said
  const first = said.slice(0, ends.length ? Math.min(...ends) : undefined).replace(/[\s.!]+$/, '')
  const [job] = (chat ? first.replace(/\s*\(.*$/, '') : first).split(/\s+(?:for|with|having|in|at)\s|,\s|\s+and\s+\d|[\s,–-]+no (?:\w+ )?experience\b/i)
  const names = (x: string): boolean => JOB_WORD.test(x) || TITLE_WORD.test(x)
  if (chat) return names(job) && parts(job).length < 7 ? job : ''
  return [job, first].find(names) ?? (long ? '' : said)
}
/** "Orbit Staffing hiring for Cedar Foods" is about Cedar Foods. "Hiring for a leading client" says nobody, so it's about Orbit Staffing. */
function forWhom(l: string): string {
  const [, by, who] = l.match(/^(.+?)\s+hiring for\s+(.+)$/i) ?? []
  if (!by) return l
  return /\b(?:clients?|leading|reputed|renowned|mncs?|top|based|compan(?:y|ies)|best|various|multiple|well|major|group of|one|us|our|we|an?|firm|industry|position|post|level|banks?|bpos?|kpos?|co|jobs?|role|for|in|with)\b|\d/i.test(who) || JOB_WORD.test(who) || !isFirm(who.replace(LEGAL, '')) ? by : who
}

/** Four words and more, mostly in small letters: no name. */
function isPhrase(l: string): boolean {
  const said = l.split(' ').filter((w) => !/^(?:of|the|and|for|at|in|by|&)$/.test(w))
  return said.length > 3 && said.filter((w) => /^\p{Ll}{3}/u.test(w)).length > said.length / 2
}
/** "Develop annual sales strategy and goals": what there is to do, from a post that came without its title. */
const isDuty = (l: string): boolean => isPhrase(l) && !JOB_WORD.test(l) && !/^\S+ing (?:staff|crew)\b/i.test(l) && (isAction(l.split(' ')[0].toLowerCase()) || /^\p{Lu}\p{Ll}+ing\b/u.test(l))

/** "5th January, 10 am to 2 pm" */
const DAY_OR_HOUR = new RegExp(`\\b(?:\\d{1,2}(?:st|nd|rd|th)?(?: of)? ${MONTH}|${MONTH} \\d{1,2})\\b|\\b\\d{1,2}(?:[:.]\\d\\d)? ?[ap]\\.?m\\b`, 'i')
/** A name as it stands beside a title or a place: short, begins like one, and asks and says nothing. */
function nameIn(line: string): string {
  let [c] = bars(forWhom(line.replace(/ logo$| +\d(?:\.\d)? ?[★⭐].*$| +\d\.\d \([\d,.k+]+ reviews?\)$/i, '').trim()))
  const [first, ...rest] = dashes(c)
  c = (rest.length && rest.every(silent) ? first : c).replace(/\s*\([^)]*\)$/, '')
  // "Rosemount Lodge Care Home, Harrogate"
  const cut = c.search(/,\s*[^,]+(?:,\s*[^,]+)?$/)
  if (cut > 0 && !/^University of [A-Z]\w+$/.test(c.slice(0, cut)) && (ORG.test(c.slice(0, cut)) || isPlace(c.slice(cut + 1)))) {
    // "Panorama City, CA" is a town.
    if (parts(c.slice(cut + 1)).every((w) => REGIONS.has(w)) && !ORG.test(c.slice(0, cut))) return ''
    c = c.slice(0, cut)
  }
  if (DAY_OR_HOUR.test(c)) return ''
  const firm = LEGAL.test(c) || ORG.test(c)
  c = c.replace(LEGAL, '').replace(LEGAL, '').trim()
  if (!c || c.length > 60 || parts(c).length > 9 || /[!?:;]$|[a-z]{3}\.$|^[\w /#]{3,25}:\s|\b20\d\d\b|['’]s .*\b(?:department|division|team|unit)$/i.test(c) || !(firm ? /^[A-Za-z0-9]/ : /^(?:[A-Z0-9]|[a-z]{1,2}[A-Z]|[a-z][\w-]{2,}$)/).test(bare(c))) return ''
  // "Precision machining for the auto industry" says what they do.
  if (!firm && isPhrase(c)) return ''
  if (silent(c) || NOT_COMPANY.test(bare(c)) || (JOB_WORD.test(c) && !ORG.test(c) && !peopleOf(c))) return ''
  return /\b(?:you|your|we|is|are|will|this|please|must|can|has|have|looking|seeking|hiring|who|what|why|how)\b/i.test(c) ? '' : c
}

const DOES = 'is|are|has|believes|develops|provides|offers|makes|builds|helps|supports|serves|runs|operates|welcomes|values|designs|delivers|creates|manages|owns|brings|connects|employs|produces|manufactures|distributes|speciali[sz]es|embraces|strives|unites|seeks|celebrates|recognizes|participates|maintains'
/** The employer as the text speaks of it: "Acme, Inc. (ACM) is a leading…", "At Acme, we…". Named most often wins, first among equals. */
function namedInText(text: string): string {
  const votes = new Map<string, number>()
  const tail = '(?:,? (?:(?:\\([IP]\\) |\\(India\\) )?(?:Pvt\\.? ?|Private )?(?:Inc|LLC|L\\.L\\.C|Ltd|Limited|LLP|Corp|Co|PLC))\\b\\.?)?(?: \\([^)\\n]{2,40}\\))?'
  for (const [re, worth] of [
    [`(?:^|[.!?:]\\s+)(?:The )?(${NAME})${tail} is (?:currently |now |actively )?(?:hiring|looking|seeking|searching|recruiting)\\b`, 3],
    [`(?:^|[.!?:]\\s+)(?:The )?(${NAME})${tail} (?:is|are) (?:proud to be )?an? (?:[Ee]qual|EEO|EOE)\\b`, 3],
    [`^(?:About|Join|Why) (${NAME})${tail}[!:?]?$`, 3],
    [`\\b(?:[Jj]oin|[Aa]t|[Ww]ith) (${NAME})${tail},? (?:we|as|you|our)\\b`, 3],
    [`(?:^|[.!?:]\\s+)(?:The )?(${NAME})${tail}(?:, [^.\\n]{4,80},)? (?:${DOES})\\b(?! (?:required|preferred|desirable|essential|needed|not|also|an? (?:plus|must|bonus|advantage|asset)))`, 2],
    [`\\b(?:[Oo]ur|[Tt]he) (?:esteemed |prestigious |direct |end )?[Cc]lient,? (${NAME})`, 3],
    [`\\b[Gg]reetings (?:of the day )?from (${NAME})`, 2],
    [`\\p{Lu}[\\p{L}-]+ (?:position|role|opening|vacancy|job) (?:at|with) (${NAME})`, 2],
    [`\\b(?:[Jj]oin|[Ww]ork(?:ing)? (?:at|for|with)|[Cc]areers? (?:at|with)|[Pp]osition (?:at|with)|team at|benefits at) (${NAME})`, 1],
    [`(?:^|[^\\w-])(${NAME})['’]s (?:mission|team|commitment|culture|values|customers|clients|success|growth|vision)\\b`, 1]
  ] as [string, number][])
    for (const m of text.matchAll(new RegExp(re, 'gmu'))) {
      const name = m[1].replace(/(?<=[a-z]{3})\.$/, '').replace(LEGAL, '')
      if (isFirm(name) && nameIn(name)) votes.set(name, (votes.get(name) ?? 0) + worth)
    }
  for (const [c, n] of votes) if (n < 6 && new RegExp(`\\b[Oo]ur ${escaped(c)}\\b|${escaped(c)}, [A-Z]{2}\\b`).test(text)) votes.delete(c)
  const [best] = [...votes].sort((a, b) => b[1] - a[1])
  return best && best[1] > (/^[A-Z]{2,4}$/.test(best[0]) ? 3 : 1) ? best[0] : ''
}

/** "2 - 5 years": Indian job sites put it right under the employer and the stars, over the pay and the town. */
const SPAN = /^(?:exp(?:erience)?\s*[:-]?\s*)?\d{1,2}\s*(?:[-–]|to)\s*\d{1,2}\s*(?:years?|yrs?)\.?(?: (?:of )?exp(?:erience)?)?$/i
/** Title and employer as those sites show them, whatever the title says, and where they stand. */
function onCard(lines: string[]): { title: string; by: string; from: number; to: number } | null {
  // Further down, past its first sentences, a post says how many years it asks for.
  const text = lines.findIndex((l) => l.length > 160 || /^(?:requirements?|qualifications?|skills|responsibilit(?:y|ies)|duties|overview|(?:full )?job (?:description|summary)|about (?:the|this|you)\b.*|what (?:you|we)\b.*)$/i.test(l) || /[a-z]{3}[.;]$/.test(l.replace(LEGAL, '')))
  for (let i = 2; i < Math.min(text < 0 ? lines.length : text, 45); i++) {
    // On a line of its own, or first among others: "2 - 5 years · 3-4.5 Lacs P.A. · Pune".
    const [span, ...more] = bars(lines[i])
    if (!SPAN.test(span) || !(more.length ? more.every(silent) : silent(lines[i + 1] ?? ''))) continue
    let j = i - 1
    while (j > 1 && AROUND.test(lines[j]) && !LEGAL.test(lines[j])) j--
    const [title, by] = [lines[j - 1], lines[j]]
    if ((AROUND.test(title) && !JOB_WORD.test(title)) || /[:!]$/.test(by) || (by.length > 70 && /[a-z]{3}\.$/.test(by.replace(LEGAL, ''))) || by.length > 140 || title.length > 160 || /^[\w /]{3,25}:\s/.test(by) || isPlace(by) || HEADING.test(by) || HEADING.test(title)) continue
    // Who is wanted stands where the employer would, under what they do.
    if (JOB_WORD.test(by) && !JOB_WORD.test(title) && (isPhrase(title) || LEGAL.test(title)) && !ORG.test(by) && !firmLike(by)) continue
    let to = i + 1
    while (to + 1 < lines.length && silent(lines[to + 1])) to++
    return { title, by, from: j - 1, to }
  }
  return null
}

const OPENING =
  /\b(?:(?:hiring|recruiting|looking|searching|openings?|requirements?|vacanc(?:y|ies)|positions?|posts?|profile|role|opportunit(?:y|ies)|interviews?|walk-? ?ins?|drive|invited|required)\s+(?:for|of|as)|hiring|recruiting|appointing|requires?|needs?|seeking)\s+(?:(?:the\s+)?(?:following\s+)?(?:post|position|role|profile|job)s?\s+(?:of|for|as)\s*:?\s+)?(?:(?:an?|the|our(?:\s+(?:next|first))?|multiple|\d+)\s+)*["“'‘]?([A-Z][^\n.;!?:]{2,90})/g
/** The job in "We have an urgent requirement for Java Developers with our client" and "Applications are invited for the post of Clerk". */
function openingIn(post: string): string {
  // "…a great fit for a Medical Assistant position at Cedar Clinic"
  for (const m of [...post.matchAll(OPENING), ...post.matchAll(/\b(?:an?|our|the|this)\s+((?:\p{Lu}[\p{L}&/-]*\s+){1,5})(?:position|role|opening|opportunity|vacancy|job)\b/gu)]) {
    const [said] = m[1].split(/\s+(?:with|at|in|for|to|who|having|from|based|on|which|that|is|are|by|as|role|position|post|profile|job|openings?|vacancy|candidates?|professionals?|we|will)\b|[,("”’|–]|\s-\s/i)
    const role = said.trim()
    // It ends in what somebody is, or begins with it: "Accounts Executive", "Head of Sales".
    const is = [role.split(/[\s/-]+/).at(-1)!, ...(/ of /.test(role) ? [role.split(' of ')[0]] : [])]
    if (role.length > 2 && role.split(/\s+/).length < 8 && is.some((w) => JOB_WORD.test(w)) && !firmLike(role) && !silent(role)) return calm(role)
  }
  return ''
}

/** A post without the stars a chat puts around bold words. */
const unstarred = (post: string): string => post.replace(/(?<![\w*])\*{1,3}(?=\S)([^*\n]*[^*\s])\*{1,3}(?!\w)/g, '$1').replace(/(?<![\w_])_(?=\S)([^_\n]*[^_\s])_(?!\w)/g, '$1')

/** "Office Manager at Harbor House, Inc." */
const AT = /\s(?:at|@)\s/
/** A sentence about work somewhere, and no title: "Join us at", "We are hiring at". */
const SAYS = /\b(?:i|me|we|you|your|our|us|is|are|join|looking|hiring|work|working|careers?|jobs?|apply|opening|interviews?)\b/i
/** How somebody ends a mail. */
const SIGNED = /^(?:(?:(?:many|best|kind|kindest|warm|warmest|with) )*(?:thanks|thank you|regards|wishes|sincerely|cheers|best)(?: (?:and|&) (?:(?:best|kind|warm) )?regards)?|yours (?:sincerely|truly|faithfully)|thanks in advance)[\s,.!–-]*$/i

/** The company and job title a post names, each empty unless it is plain. */
export function readPost(post: string): { company: string; role: string } {
  post = unstarred(post.replace(/[^\S\r\n]{3,}/g, '  '))
  const whole = post
    .split(/\r?\n/)
    .map((l) => l.replace(/#(?=[A-Za-z])/g, '').replace(/^[^\p{L}\p{N}($£€₹]+|(?<![*\s\p{Extended_Pictographic}\uFE0F\u200D])[*\s\p{Extended_Pictographic}\uFE0F\u200D]+$/gu, ''))
    // "(Affiliated to CBSE)" stands between a school and what it is looking for.
    .filter((l) => l && !/^\([^()]*\)$/.test(l))
  // A chat says it all in one line, first who is wanted: "Hiring!! Delivery boys needed in Andheri. Bike must. 15-20k".
  const chats = new Set<string>()
  const chat = (l: string): string => {
    const all = whole.length < 4 && post.length < 500 && parts(l).length > 8 ? l.split(NEXT_SENTENCE) : []
    const first = all.map((x) => x.replace(/[.!]+$/, '')).find((x) => !silent(x))
    if (!first || all.length < 2 || !onlyTitle(plainTitle(first), true)) return l
    chats.add(first)
    return first
  }
  // A post that came as one paragraph says who and what at its start or in its sentences.
  const all = whole.map((l) => chat(l).slice(0, 300))
  // "Thanks,\nTom Beck\nTalent Acquisition Specialist": who sent it is not who they are looking for.
  const bye = all.findIndex((l, i) => i > 1 && i >= all.length - 9 && SIGNED.test(l))
  const [lines, sender] = bye < 0 ? [all, []] : [all.slice(0, bye), all.slice(bye + 1)]
  const said = (re: RegExp, n: number): string => lines.slice(0, n).map((l) => l.match(re)?.[1].trim() ?? '').find((x) => x && x.length < 80) ?? ''
  // Job sites say who and what outright: in a label, on a button, over a logo, before the stars.
  const saved = lines.map((l) => l.match(/^Save (.{3,90}?)\s+at (.{2,60})$/)).find(Boolean)
  const rated = lines.findIndex((l) => /^\d(?:\.\d)?\s*[★⭐]?$|^\d(?:\.\d)? out of 5/.test(l))
  const card = saved ? null : onCard(lines)
  let company =
    forWhom(said(/^(?:(?:company|employer|organi[sz]ation)(?:[’']s)?(?: name)?|name of (?:the )?(?:company|organi[sz]ation|employer))\s*:\s*(.+)$/i, 15)) ||
    (card && forWhom(card.by)) ||
    saved?.[2] ||
    said(/^See who (.+) has hired for this role/i, 60) ||
    said(/^(.+) logo$/i, 40) ||
    (rated > 0 && rated < 40 && nameIn(lines[rated - 1])) ||
    said(/^posted\b.{0,40}? by (.+?)(?:\s{2,}.*)?$/i, 15)
  company = company.replace(LEGAL, '')
  // Indeed marks the title itself.
  let role = saved?.[1] ?? calm(plainTitle(said(/^(.{3,100}?)\s*[-–] ?job post$/i, 20)))
  if (card) role = calm(plainTitle(card.title))

  /** Talked about as a company somewhere in the post, so not a town, a skill or a button. */
  const spokenOf = (c: string): boolean => {
    const name = escaped(c)
    const verbs = 'makes|builds|helps|supports|serves|provides|offers|runs|operates|believes|welcomes|values|participates|celebrates|monitors|sells|designs|develops|delivers|creates|manages|owns|works|brings|connects|powers|gives|cares|employs|produces|manufactures|distributes|speciali[sz]es|exists|started|began|grew'
    // "Our Payments team": a part of the company, not the company.
    return (
      !new RegExp(`\\b[Oo]ur ${name}\\b`).test(post) &&
      new RegExp(`\\b(?:[Aa]t|[Jj]oin|[Aa]bout|[Ww]hy) ${name}(?![\\w-])|(?:^|[^\\w-])${name}(?:['’]s\\b| (?:is|are|has|have|was|were|will|does)\\b(?! (?:required|preferred|desirable|essential|needed|not|also|an? (?:plus|must|bonus|advantage|asset))))|(?:^|[.!?]\\s+)${name} (?:${verbs})\\b`, 'm').test(post)
    )
  }
  /** The post may shorten it: "Rosemount Lodge is…" vouches for "Rosemount Lodge Care Home". */
  const firm = (c: string): string => {
    const ws = isFirm(c) ? c.split(' ') : []
    for (let n = ws.length; n > 0 && (n > 1 || ws.length === 1); n--) if (spokenOf(ws.slice(0, n).join(' '))) return ORG.test(c) ? c : ws.slice(0, n).join(' ')
    return ''
  }

  // "Office Manager at Harbor House, Inc.", and then the text. With another name below it, that is more likely the employer.
  const [, what = '', where = ''] = (lines.length > 2 && lines[0].length < 170 && lines[0].match(/^(?:job application for )?(.{3,110})\s+(?:at|@)\s+(?!law$)(.{2,90})$/i)) || []
  const titleLike = JOB_WORD.test(what) || TITLE_WORD.test(what) || (parts(what).length > 1 && !/(?:^|\s)(?!(?:with|and|for|the)\b)\p{Ll}{3,}/u.test(what))
  let headline = ''
  const who = !company && !role && titleLike && !/location:/i.test(what) && !silent(what) && !SAYS.test(what) ? ([where, bareName(where)].map(nameIn).filter(Boolean).sort((a, b) => a.length - b.length)[0] ?? '') : ''
  const known = (c: string, l: string): boolean => LEGAL.test(l) || ORG.test(l) || spokenOf(c)
  if (who && (/\p{Lu}/u.test(who) || spokenOf(who))) {
    const below = nameIn(lines[1])
    if (!below || (known(who, where) && !known(below, lines[1]))) {
      company = who
      const title = calm(onlyTitle(plainTitle(what)))
      // "Exciting Opportunity at Harbor House" names the job further down.
      if (JOB_WORD.test(what) || !/\b(?:opportunit(?:y|ies)|openings?|vacanc(?:y|ies)|drive|careers?|jobs|hiring|recruitment)\b/i.test(title)) role = title
      else headline = title
    }
  }

  // The top of the post, before its text.
  const start = lines.findIndex((l) => TEXT_STARTS.test(l))
  const top = start > 0 ? lines.slice(Math.max(0, start - 16), start) : lines.slice(0, 8)
  const clean = (l: string): string => {
    // "Mega walk-in drive || Customer Support Executive"
    const all = bars(plainLead(l))
    const [t, ...more] = all.slice(Math.max(0, all.findIndex((x) => !silent(x))))
    return [plainTitle(t), ...more].join(' | ')
  }
  const theirs = (l: string): boolean => !!company && l.replace(/ logo$/i, '').replace(LEGAL, '') === company
  /** "Hands-on experience with…", "Bachelor's degree in…": what is asked for, not who. */
  const asks = /\bexperience(?:d)? (?:in|with|of|as|on|working|required|is)\b|\b(?:years?|yrs?) (?:of )?exp|\bdegree\b|\b(?:should|must|knowledge of|ability to|able to|responsible for|proficien\w*|understanding of|familiar\w*|bachelor\w*|graduates? (?:in|with)|b\.? ?tech|expert in)\b|\bmaster['’]?s\b/i
  const could = (l: string): boolean => {
    const [t] = bars(clean(l))
    return dashes(t)[0].length < 90 && t.length < 160 && !(l === lines[0] ? /[!?:]$/ : /[.!?:]$/).test(t) && !(t.length > 60 && (l === lines[0] ? /[!?:]$/ : /[a-z]{3}[.!?:]$/).test(l)) && !/^(?:about|share|save|apply|to|the .* recruiters$)\b|\b(?:is|are|we|you|your|our|hiring|looking)\b|^[\w /#]{3,25}:\s/i.test(t) && !(l !== lines[0] && asks.test(t.replace(/\([^)]*\)/g, ''))) && !silent(t) && !theirs(l)
  }
  const find = (re: RegExp): number => top.findIndex((l) => could(l) && re.test(bars(clean(l))[0]) && (!firmLike(l) || AT.test(l)))
  // "Team Member" over "Circle K", whatever further down sounds more like a title.
  const second = nameIn(top[1] ?? '')
  const paired = !!second && could(top[0]) && !firmLike(top[0]) && (TITLE_WORD.test(top[0]) || ORG.test(top[1]) || LEGAL.test(top[1]) || spokenOf(second))
  let at = card ? -1 : role ? top.findIndex((l) => clean(l) === role) : paired ? 0 : find(JOB_WORD)
  if (at < 0 && !role) at = find(TITLE_WORD)
  // "Dear candidate, we are hiring for…" says it in a sentence, over whatever line further down sounds like a title.
  if (at > 1 && !role) {
    role = openingIn(whole.slice(0, lines.indexOf(top[at])).join('\n'))
    if (role) at = -1
  }
  // "Cedar Co-operative Bank Ltd., Satara" over a notice: nobody is hired as a bank.
  const first = top.findIndex((l) => !silent(l) && !theirs(l))
  if (!company && first >= 0 && first !== at && !AT.test(top[first])) {
    const name = top[first].replace(/,\s*[A-Z][\w ]+$/, '')
    if (/\b(?:school|college|university|hospital|academy|institute|bank|hotel)$/i.test(name.replace(LEGAL, ''))) company = nameIn(name)
  }
  if (at < 0 && !role) {
    // No such word in it: the first line that says something, with a place, a button or an employer beside it.
    at = top.findIndex((l) => !silent(l) && !theirs(l))
    if (at >= 0 && !(could(top[at]) && /^[\p{Lu}\p{N}]/u.test(top[at]) && !NOT_COMPANY.test(top[at]) && (company || top[at] !== clean(top[at]) || (at + 1 < top.length && (silent(top[at + 1]) || nameIn(top[at + 1])))))) at = -1
  }
  if (at >= 0) {
    const [title, ...more] = bars(clean(top[at]))
    // "Platform Engineer at Acme"
    const [, what, who = ''] = title.match(/^(.+?)\s+(?:at|@)\s+(?!Law$)((?:[A-Z0-9]|[a-z]{1,2}[A-Z0-9]).*)$/) ?? ['', title]
    if (!role) {
      // "Platform Engineer - Acme", "Summer 2027 - Engineering Co-op"
      const pieces = dashes(what)
      const i = pieces.findIndex((x) => JOB_WORD.test(x) || TITLE_WORD.test(x))
      // "RN" alone says too little: "RN - Surgical Acute II".
      const short = i >= 0 && pieces[i].length < 5 && i + 1 < pieces.length && !silent(pieces[i + 1])
      role = calm(onlyTitle(clean(short ? `${pieces[i]} - ${pieces[i + 1]}` : (pieces[i] ?? (silent(pieces[0]) ? what : pieces[0]))), chats.has(top[at])).replace(/\s+(?:job|opportunity|position|opening|needed|wanted)(?: in .*)?$/i, '').replace(/([a-z]{3})\.$/, '$1').trim())
    }
    const [next = '', then = ''] = more
    const below = top.slice(at + 1).find((l) => !AROUND.test(bars(l)[0]) && !l.startsWith(what)) ?? ''
    const over = top.slice(0, at).reverse().filter((l) => !silent(l))
    // "Meridian Precision Pvt. Ltd.", and under it what they do.
    const above = over.find((l) => LEGAL.test(l) && !AT.test(l)) ?? over[0] ?? ''
    const known = (ls: string[]): string => ls.map((x) => firm(nameIn(x))).find(Boolean) ?? ''
    company ||= known([who]) || (isPlace(then) && nameIn(next)) || known(more) || nameIn(below.replace(/^at (?=[A-Z])/, '')) || nameIn(who) || nameIn(above) || known([...dashes(what).slice(1), ...top.slice(at + 1, at + 4)])
  }
  if (isDuty(role)) role = ''
  const label = said(/^(?:(?:job|position|posting|role) (?:title|name)|title|(?:job )?role|(?:job )?position|(?:job )?profile|designation|post(?: name)?|name of (?:the )?post|(?:we(?:'re|’re| are) )?hiring(?: for)?|(?:job )?openings?(?: for)?|vacanc(?:y|ies)|requirement)\s*:\s*(.+)$/i, 15)
  // "Role: To manage the setup of accounts" says what to do, not what the job is called.
  if (label && !silent(label) && !/^to\s/i.test(label)) role ||= calm(onlyTitle(plainTitle(label)))
  // No title of its own: "We're looking for a Junior Data Engineer to join…".
  role ||= openingIn(whole.join('\n')) || headline
  company ||= nameIn(said(/^(?:school|hospital|hotel|client)(?: name)?\s*:\s*(.+)$/i, 15)) || namedInText(whole.join('\n'))
  if (!company && sender.length) company = sender.flatMap((l) => bars(l)).map((l) => (firmLike(l) || ORG.test(l) ? nameIn(l) : '')).find(Boolean) ?? ''
  // "Ltd" alone, "Ltd. Lakewood India", "Solve complex problems".
  company = company.replace(/^(?:(?:pvt|private)\b\.?\s*)?(?:ltd|limited)\b\.?\s*|^(?:pvt|private|inc|corp|co|llc)\.?$/i, '')
  if (/^\p{L}+(?: \p{Ll}[\p{L}’']*){2,}$/u.test(company) && isAction(company.split(' ')[0].toLowerCase())) company = ''
  return { company: company === role ? '' : company, role }
}

/** The title and the employer in a page's own title, when the page shows that title too: "Office Manager | Harbor House | LinkedIn",
 *  "Office Manager at Harbor House", "Harbor House hiring Office Manager in Boston, MA". */
function titled(title: string, lines: string[]): { company: string; role: string; sure?: boolean } | null {
  const there = lines.slice(0, 80).map((l) => l.toLowerCase())
  const shows = (t: string): boolean => there.includes(t.trim().toLowerCase())
  const head = title.replace(/^\(\d+\+?\) */, '').replace(/^job application for /i, '')
  const [, by = '', what = ''] = head.match(/^(.{2,60}?) (?:is )?hiring (.{3,120}?) in [^|]+/i) ?? []
  if (what && shows(what)) return { role: what, company: by, sure: true }
  const [, who = '', at = ''] = head.match(/^(.{3,120}) (?:at|@) (.{2,60}?)(?: [|–—-] .*)?$/) ?? []
  if (who && shows(who)) return { role: who, company: at }
  // "Sales Associate - Nights - Harbor House - Boston, MA": the longest beginning that the page shows is the title.
  const pieces = head.split(/( +[|–—·-] +)/)
  for (let n = pieces.length; n > 0; n -= 2) {
    const role = pieces.slice(0, n).join('')
    if (role.length < 3 || !shows(role)) continue
    // Then a town, a department, the employer, the site.
    const rest = pieces.slice(n + 1).map((x) => x.trim()).filter((x) => /\w/.test(x) && !silent(x) && !/^(?:linkedin|indeed|glassdoor|naukri|monster|ziprecruiter|foundit|shine|dice|wellfound)\b/i.test(x))
    return { role, company: rest.find((x) => there.some((l) => l.includes(x.toLowerCase()))) ?? rest.find(nameIn) ?? '' }
  }
  return null
}

/** A heading that names a job, not a part of the page. The page's `first` one does so without a word known from titles too. */
export const isTitle = (h: string, first = false): boolean =>
  /[-–] ?job post$/i.test(h) ||
  (h.length > 2 && h.length < 160 && !silent(h) && !HEADING.test(h) && !TEXT_STARTS.test(h) && !/^(?:careers?|jobs?|join|about|why|welcome|how|what|similar|related|more|people|set|sign|log)\b/i.test(h) && (JOB_WORD.test(h) || TITLE_WORD.test(h) || (first && h.length < 90 && !/\b(?:jobs|results?|careers?|cookies?|linkedin|indeed|glassdoor|naukri|monster)\b|[.!?]$/i.test(h))))
/** The same from a page. `titles` are its headings that name a job, and `links` the words that lead somewhere. */
export function readPage({ title, lines, titles, links }: { title: string; lines: string[]; titles: string[]; links: string[] }): { company: string; role: string } {
  const told = titled(title, lines)
  const head = told?.role || titles.find((h) => /[-–] ?job post$/i.test(h)) || titles[0]
  if (!head) return readPost(lines.join('\n'))
  const role = calm(plainTitle(head.replace(/\s*[-–] ?job post$/i, '')))
  const at = Math.max(0, lines.findIndex((l) => l === head || l.startsWith(head)))
  // The employer's name leads to its page, right below the title or right above it.
  const beside = [1, -1, 2, -2, 3, -3, 4, -4].map((d) => lines[at + d] ?? '').filter((l) => links.includes(l) && l !== head)
  // "Mission Health" could be anything, but not where the text speaks of it as well. Next to the title, or to its stars, most names will do.
  const plausible = (l: string): boolean => l.length < 60 && !AROUND.test(l) && !isPlace(l)
  const spoken = (l: string): boolean => plausible(l) && lines.filter((x) => x.includes(l)).length > 1
  const starred = [lines[at - 1], lines[at + 1]].map((l) => l?.match(/^(.{2,60}?) \d(?:\.\d)? ?[★⭐]/)?.[1] ?? '')
  const next = [lines[at + 1], lines[at - 1]].filter((l) => l && beside.includes(l) && !silent(l))
  const company = (told?.sure && told.company.replace(LEGAL, '')) || [told?.company ?? '', ...starred, ...beside].map((l) => nameIn(l) || (spoken(l) ? l.replace(LEGAL, '') : '')).find(Boolean) || [...starred, ...next].find((l) => l && plausible(l)) || readPost(lines.slice(Math.max(0, at - 3)).join('\n')).company
  return { company: company.toLowerCase() === role.toLowerCase() ? '' : company, role }
}

/** The words of a phone's screen without its clock and the buttons that stand around a post. */
export const withoutPhone = (words: string): string => {
  const lines = words.split('\n')
  return lines.filter((l, i) => !(i < 2 && /^\d{1,2}[:.]\d\d(?: ?[ap]m)?\W*$/i.test(l.trim())) && !/^\W*(?:easy apply|apply(?: now)?|saved?|share|follow)\W*$/i.test(l)).join('\n').trim() || words
}

/** The post alone, out of a whole page that was copied with everything around it. Anything else stays as it is.
 *  `known` is who and what it is, for a page that says so more clearly than its text. */
export function justPost(text: string, known?: { company: string; role: string }): string {
  const lines = text.split(/\r?\n/).map((l) => l.trim())
  let start = lines.findIndex((l) => /^(?:about the job|full job description)$/i.test(l))
  // Elsewhere "Job description" is part of the post, but not under a card with the employer, the years and the pay.
  const card = start < 0 ? onCard(lines.filter(Boolean).map((l) => l.slice(0, 300))) : null
  if (card) {
    const at = lines.indexOf(card.title)
    start = lines.findIndex((l, i) => i > at + 3 && i < at + 40 && /^job description:?$/i.test(l))
  }
  const after = lines.findIndex((l, i) => i > start + 3 && TEXT_ENDS.test(l))
  // Without a beginning, only what comes after most of the text is sure to be the page's.
  const end = after > (start < 0 ? lines.length * 0.6 : 0) ? after : lines.length
  const { company, role } = known ?? readPost(text)
  // The few lines of a post copied from its title on are its own.
  const whole = (start > (known ? 0 : 6) || (!!card && start > 0)) && !!company && !!role
  // Who and what it is for, where only the page around it said so.
  if (known && !whole && role && !lines.slice(0, 12).some((l) => l.includes(role))) return [role, company, '', ...lines.slice(Math.max(0, start + 1), end)].filter((l, i) => l || i > 1).join('\n').trim()
  if (!whole && end === lines.length) return text
  if (!whole) return lines.slice(0, end).join('\n').trim()
  const facts = lines
    .slice(Math.max(0, start - 16), start)
    .flatMap(bars)
    .filter((x) => isPlace(x) || SPAN.test(x) || /^[$£€₹] ?\d|^\d.*\b(?:lacs?|lakhs?|lpa|p\.a)\b/i.test(x) || /^(?:remote|hybrid|on-?site|(?:full|part)[- ]time|contract|temporary|internship)$/i.test(x))
  return [role, company, [...new Set(facts)].join(' · '), '', ...lines.slice(start + 1, end).filter((l) => !/^skills highlighted with\b/i.test(l))].filter((l, i) => l || i > 2).join('\n').trim()
}

const DATES = [
  /\b(?<y>20\d\d)-(?<m>\d\d)-(?<d>\d\d)/,
  new RegExp(`\\b(?<d>\\d{1,2})(?:st|nd|rd|th)?(?: of)? ${MONTH.replace('(', '(?<n>')}(?:,? (?<y>20\\d\\d))?`, 'i'),
  new RegExp(`\\b${MONTH.replace('(', '(?<n>')} (?<d>\\d{1,2})(?:st|nd|rd|th)?\\b(?:,? (?<y>20\\d\\d))?`, 'i'),
  /\b(?<a>\d{1,2})[/.-](?<b>\d{1,2})[/.-](?<y>20\d\d|\d\d)\b/
]
/** What a post says right before the last day to apply. */
const LAST_DAY =
  /\b(?:clos(?:ing|e) dates?|applications? (?:will |window [^.\n]{0,40}?)?(?:close|closes|closing|due|deadline)|application window[^.\n]{0,30}?close|deadline (?:to apply|for (?:applications|applying|submission|[^.\n]{0,20}?consideration))|deadline(?=\s*[:–-])|(?:posting|vacancy|advert|job|position|post|recruitment) (?:will )?clos(?:es|ing|e)|closes(?=\s*(?:on|at|:))|apply (?:by|before|on or before|no later than)|applications? (?:must|should|will) be (?:received|submitted|accepted)[^.\n]{0,30}?(?:by|before|until|through|no later than)|accepting applications (?:until|through)|(?:last|final) (?:date|day)(?: (?:to apply|for applications|(?:for|of|to)\b)|(?=\s*(?:[:–-]|is\b)))|open until(?! filled)|(?:job )?(?:posting|post) (?:end|expiration|expiry) date)(?=([^\n]{0,60}(?:\n[^\n]{0,40})?))/gi
/** The same as a sentence: "Send your resume to Ana by 5 pm on January 9". First the word before the day, then what comes before that. */
const BY = /\b(?:by|before|no later than|until|through)\b(?=([^\n]{0,60}))/gi
const SENDING =
  /\b(?:apply|(?:submit|send|e-?mail|forward|upload|complete|accept)(?:s|ing)?\b.{0,160}?\b(?:r[eé]sum[eé]s?|cvs?|applications?|candidates|cover letters?|letters? of (?:interest|intent)|materials)|applications? (?:\w+ ){0,3}?(?:received|submitted|sent))\b.{0,160}$/i
/** All that may stand between that and the day: "is 5 pm on Monday,". */
const BEFORE_DAY = words('is are will be on by at the of no later than before until through end close business day date dates noon midnight am pm a.m p.m est edt et cst cdt ct pst pdt pt mst gmt bst ist aest aedt acst acdt awst time pacific eastern central local monday tuesday wednesday thursday friday saturday sunday mon tue tues wed thu thur thurs fri sat sun this for position job role posting post advert vacancy anticipated window close closes assuring full consideration and open opening from to midday or online application applications submission submitting receipt receiving registration register form forms resume resumes cv cvs')

/** A match of DATES as YYYY-MM-DD, or nothing where it can't be meant. */
function dayOf(m: Record<string, string>, dayFirst: boolean, now: Date): string {
  let [month, day] = m.n ? [MONTHS.indexOf(m.n.slice(0, 3).toLowerCase()) + 1, Number(m.d)] : m.a ? (dayFirst ? [Number(m.b), Number(m.a)] : [Number(m.a), Number(m.b)]) : [Number(m.m), Number(m.d)]
  // 18/01 can only be read one way.
  if (m.a && month > 12) [month, day] = [day, month]
  let year = Number(m.y ?? 0)
  if (year && year < 100) year += 2000
  if (!year) {
    // Without a year it's the next one there is, or one just gone.
    year = now.getFullYear()
    if (new Date(year, month - 1, day).getTime() < now.getTime() - 60 * 86_400_000) year++
  }
  const at = new Date(year, month - 1, day)
  // Something else, or a stand-in such as 2099.
  if (at.getMonth() !== month - 1 || Math.abs(at.getTime() - now.getTime()) > 370 * 86_400_000) return ''
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

const WALK_IN = /\bwalk(?:[- ]in(?:s|g)?|ins?)\b(?! (?:closets?|coolers?|freezers?|fridges?|customers?|clients|patients?|guests?|traffic|clinics?|tubs?|appointments?|leads|cent(?:er|re)s?)\b)([^]{0,240})/gi
/** "Date: 11 Jan to 13 Jan" further down on the poster of a walk-in. A little picture before it can be read as a number. */
const ITS_DAYS = /^[^\p{L}\n]{0,8}(?:(?:interview|drive|walk-? ?in|event) )?(?:days? (?:&|and) )?(?:dates?|days?)(?: (?:&|and) time)?\s*[:–-]([^\n]{4,90})/gimu
/** "Walk-in interview", "walk-in drive": the days may stand further on. Of other walk-ins ("booked clients and walk-ins. The
 *  position starts…") only what the same sentence says, or a "Date:" after it. The day of the notice itself is none. */
function ofWalkIn(t: string): string {
  const [said] = /^[\s-]*(?:interviews?|drive|hiring|recruitment|selection)\b/i.test(t) ? [t] : t.split(/(?<!\b(?:pvt|ltd|inc|co|corp|no|rd|st|dr|mrs?|ms|[a-z]))[.!?]\s+(?!(?:dates?|days?|tim(?:e|ings?)|venue|on|from)\b|\d)/i)
  return `${said}\n${t.slice(said.length).match(/\bdates?\s*[:–-][^]*/i)?.[0] ?? ''}`.replace(/\bdated\W*(?:\d{1,2}\W+[a-z]+\W+\d{4}|\S+)/gi, ' ')
}
/** A walk-in is over with its last day: "Walk-in from 24th to 27th December", "Date: 26.12.2026 and 29.12.2026". */
function walkInDay(post: string, dayFirst: boolean, now: Date): string {
  const lastIn = (near: string): string => {
    let [last, end] = ['', 0]
    for (;;) {
      const next = DATES.map((re) => near.slice(end).match(re)).filter((x) => !!x).sort((a, b) => a!.index! - b!.index!)[0]
      // Days of one walk-in stand close together: "20th Dec till 22nd Dec".
      if (!next || (last && next.index! > 30)) return last
      const more = next.groups!.n && /^\p{L}/u.test(next[0]) ? near.slice(end + next.index! + next[0].length).match(/^(?:\s*(?:,|&|and|to|till|until|[-–])\s*\d{1,2}(?:st|nd|rd|th)?(?!\d|[:.]\d|\s*[ap]\.?m))+/i)?.[0] ?? '' : ''
      last = dayOf({ ...next.groups!, ...(more && { d: more.match(/\d+/g)!.at(-1)! }) }, dayFirst, now) || last
      end += next.index! + next[0].length + more.length
    }
  }
  const all = [...post.matchAll(WALK_IN)]
  // Not past the next part of the post, where another day may stand.
  const near = all.map((m) => m[1].split(/\n[^\S\n]*\n|\b(?:about (?:us|the)|posted|joining|batch|pass(?:ed|ing)?[- ]?out|salary|industry|company profile|induction|onboarding|training (?:starts?|begins?|from|on))\b/i)[0]).map(ofWalkIn)
  return [...near, ...(all.length ? [...post.matchAll(ITS_DAYS)].map((m) => m[1]) : [])].map(lastIn).find(Boolean) ?? ''
}

/** The last day to apply, as YYYY-MM-DD, where the post names one. `dayFirst` settles 03/04/2027. */
export function closingDay(post: string, dayFirst = false, now = new Date()): string {
  const sent = [...post.matchAll(BY)].filter(({ index }) => SENDING.test(post.slice(Math.max(0, index - 330), index).split(/\n|[.!?]\s/).at(-1)!))
  for (const { 1: near, index } of [...post.matchAll(LAST_DAY), ...sent]) {
    // "Open and closing dates: 4/18/27 – 4/28/27"
    const from = /open(?:ing)?\W+(?:and|&|to)?\W*$/i.test(post.slice(0, index)) ? near.search(/\d\s*(?:to|[-–])\s*\w/) + 1 : 0
    const first = DATES.map((re) => near.slice(from).match(re)).filter((x) => !!x).sort((a, b) => a!.index! - b!.index!)[0]
    const m = first?.groups
    if (!m || (!from && !(near.slice(0, first.index).toLowerCase().match(/[a-z.]*[a-z]/g) ?? []).every((w) => BEFORE_DAY.has(w)))) continue
    const day = dayOf(m, dayFirst, now)
    if (day) return day
  }
  return walkInDay(post, dayFirst, now)
}

/** What only an employer writes. */
const EMPLOYER = [
  /\b(?:we(?: are|'re)|is|are) (?:currently |now |actively )?(?:looking for|searching for|seeking|hiring|recruiting)\b/i,
  /\byou(?:'ll| will|'re| are| have| bring| must| should)\b/i,
  /\b(?:ideal|successful|right|qualified|selected|strong) (?:candidate|applicant)s?\b/i,
  /\bequal (?:employment )?opportunit|\b(?:regardless of|without regard to)\b|\breasonable accommodation/i,
  /\b(?:apply (?:now|today|online|by|at|here|via|through)|(?:to|how to) apply|(?:send|submit|email|upload) (?:us )?(?:your|a) (?:\w+ )?(?:resume|cv|application))\b/i,
  /\b(?:join (?:us|our|the team)|about (?:us|the (?:role|job|company|position|team|opportunity))|our (?:team|company|mission|clients?|patients|guests|customers))\b/i,
  /\b(?:job (?:description|summary|title|type|details|id|purpose)|position (?:summary|overview|title|description)|employment type|reports? to|(?:salary|pay|hiring) range|essential (?:functions|duties))\b/i,
  /\binterested candidates?\b|\bcandidates? (?:who|with|having|can|may|should|must|will)\b|\b(?:share|forward|drop|mail|whats ?app) (?:us )?(?:your|their|his|her|the)? ?(?:updated |latest |detailed )?(?:resumes?|cvs?|profiles?|bio-?data)\b|\bapplications are invited\b|\blast date\b/i,
  /\b(?:urgent(?:ly)?|immediate(?:ly)?) (?:hiring|opening|requirement|required|vacanc)|\b(?:hiring|openings?|requirements?|vacanc(?:y|ies)) (?:for|of)\b|\b(?:no\.?|number) of (?:openings|positions|posts|vacancies)\b|\bwalk-?in (?:interview|drive|date|venue)|\bimmediate joiners?\b|\bfreshers? (?:can|may|are|welcome)\b/i,
  /\b(?:industry type|role category|functional area|key ?skills|openings|applicants|eligibility|stipend|who can apply|desired candidate profile|(?:job )?location|qualifications?|ctc|salary|experience(?: required)?) ?:/i,
  /\b(?:must (?:have|be|possess)|(?:is|are) (?:required|preferred|a plus)|(?:minimum|at least) (?:of )?\w+ years?|\d\+ years?)\b/i,
  /\b(?:what (?:we offer|you(?:'ll| will)|we(?:'re| are) looking)|who (?:you|we) are|nice to have|(?:preferred|minimum|basic|required) (?:qualifications|skills|education)|(?:benefits|perks)(?: include|:))/i
]
const YEARS_THERE = /\b(?:19|20)\d\d\s*(?:-|–|—|to)\s*(?:(?:[a-z]{3,9}\.?\s+|\d{1,2}\/)?(?:19|20)\d\d|present|current|now|today)\b/gi

/** A file or a pasted text that is a job post, not a resume. In doubt it is a resume, which is what mostly comes in. */
export function isJobPost(text: string): boolean {
  const plain = text.replace(/[’‘]/g, "'")
  const top = plain.split(/\r?\n/).filter((l) => l.trim()).slice(0, 8).join('\n')
  if ((plain.match(YEARS_THERE)?.length ?? 0) > 1 || (/\S@\S+\.\w/.test(top) && /\d{3}.{0,3}\d{3,4}|\bphone\b/i.test(top))) return false
  // A school's template that nobody has filled in yet: "YOUR NAME", then advice on what to write.
  if (/^\W*(?:your|first|full|firstname|first and last) ?(?:name|lastname)\b|\[[^\]\n]{0,30}\b(?:phone|e-?mail|name)\b[^\]\n]{0,30}\]/im.test(top.split('\n').slice(0, 4).join('\n'))) return false
  return employerSigns(plain) > 1
}
/** How many of the things only an employer writes are in it, whatever else it looks like. */
export const employerSigns = (text: string): number => {
  const plain = text.replace(/[’‘]/g, "'")
  return EMPLOYER.filter((sign) => sign.test(plain)).length
}
