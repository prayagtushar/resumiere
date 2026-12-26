import { MONTH, MONTHS } from './when'

/** Words that make a line a job title. */
export const JOB_WORD =
  /\b(?:engineer|developer|manager|director|analyst|designer|nurse|consultant|assistant|associate|coordinator|specialist|generalist|administrator|architect|scientist|researcher|teacher|instructor|tutor|lecturer|professor|accountant|bookkeeper|auditor|controller|officer|lead|leader|head|supervisor|foreman|superintendent|technician|mechanic|electrician|plumber|welder|carpenter|machinist|installer|inspector|surveyor|estimator|representative|intern|trainee|apprentice|editor|writer|producer|photographer|chef|cook|baker|barista|bartender|server|waiter|waitress|host|hostess|housekeeper|cleaner|janitor|custodian|executive|strategist|marketer|merchandiser|recruiter|programmer|operator|therapist|hygienist|pharmacist|paramedic|midwife|physician|counsell?or|social worker|caregiver|carer|aide|nanny|attorney|solicitor|paralegal|agent|adviser|advisor|broker|underwriter|teller|clerk|cashier|receptionist|secretary|president|partner|planner|scheduler|dispatcher|buyer|driver|handler|picker|packer|stocker|loader|worker|labou?rer|guard|stylist|librarian|trainer|coach|attendant|ambassador|operative|practitioner|warden|porter|courier|joiner|bricklayer|roofer|painter|fitter|surgeon|doctor|dentist|economist|chemist|biologist|gardener|groundskeeper|landscaper|groomer|handyman|maintainer|assembler|fabricator|millwright|pipefitter|roustabout|deckhand|detailer|lifeguard|firefighter|investigator|examiner|adjuster|appraiser|assessor|processor|tester|modeler|trader|banker|actuary|facilitator|liaison|translator|interpreter|transcriptionist|phlebotomist|nutritionist|dietitian|florist|optometrist|educator|chaplain|pastor|steward|concierge|valet|butler|\w+(?:ologist|ician|grapher))s?\b/i
/** More of them, sure only at the top of a post. */
const TITLE_WORD =
  /\b(?:reps?|tech|crew|(?:team|crew|staff) member|modell?er|intern(?:ship)?|externship|co-?op|apprenticeship|fellow|fellowship|resident|residency|lpn|rn|lvn|cna|pta|cota|crna|np|app|eit|professionals?|providers?|owner|master|sme|sdr|bdr|vp|svp|avp|mgr|supvr|hand|helper|help|expert|evangelist|advocate|principal|dean|provost|minister|coder|scribe|biller|collector|grader|sorter|grinder|captain|pilot|mate|sales|leasing|counsel|judge|deputy|sergeant|marshal|monitor|faculty|substitute|adjunct|volunteer|maintenance|consulting|person|pro|closer|contributor|artist|dba|ba|pm|qa|chief|detective|negotiator|transcriber|toolmaker|salesperson|entrepreneur|extender|counterperson|delivery|recycler|lookout|runner|rider|dasher|player|performer|dancer|model|musician|champion|opening|openings)s?\b/i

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
const parts = (s: string): string[] => s.toLowerCase().match(/[\p{L}\p{N}&][\p{L}\p{N}&'’-]*/gu) ?? []
/** "Austin, TX 78701", "Greater Seattle Area", "Remote (UK)". */
const isPlace = (l: string): boolean => {
  const bare = l.replace(/\([^)]*\)/g, ' ').replace(/\b(?:\d{5}(?:-\d{4})?|[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2})\b/g, ' ').trim()
  const pieces = bare.split(/,\s*|\s+[-–/]\s+/).filter((x) => x.trim())
  // "ME" is Maine, "me" isn't.
  const known = (x: string): boolean => parts(x).length > 0 && parts(x).every((w) => TOWNS.has(w) || (REGIONS.has(w) && (w.length > 3 || x.includes(w.toUpperCase()))))
  return pieces.length > 0 && (pieces.every(known) || (pieces.length > 1 && known(pieces[pieces.length - 1]) && parts(pieces[0]).length < 5 && !JOB_WORD.test(bare) && !/\b(?:inc|llc|co|corp)\b/i.test(bare)))
}
/** Buttons, ratings, pay and dates: what a job site puts around a title and an employer. */
const AROUND = new RegExp(
  `^(?:${[
    '[-–] ?job post|share|saved?|follow(?:ing)?|message|print|report(?: this)? ?(?:job)?|copy link|sign in|log in|next|previous|dismiss|hide|close|back|menu|search|skip to .*|back to .*|(?:view|see|show) (?:all|more|less|similar|match|your)\\b.*|share (?:this )?(?:job|role|position)|refer a friend|logo',
    '(?:easy |quick |1-click )?(?:apply|applied)\\b.{0,40}',
    '.*\\b(?:applicants?|clicked apply|reviews?|ratings?|out of 5(?: stars)?|followers|connections?|alumni|employees)\\b.{0,30}|\\d(?:\\.\\d+)?\\s*[★⭐]?|[★⭐].*',
    '(?:promoted|sponsored|responses managed|actively|no longer accepting|urgently hiring|hiring (?:now|multiple|immediately)|multiple hires|featured|verified|viewed|be (?:an early|among)|via)\\b.{0,60}',
    '(?:re)?posted\\b.*|.*\\bago|(?:just )?(?:today|yesterday)|(?:closes?|closing|starts?|starting|apply by|deadline)\\b.{0,40}|\\d{1,2} \\w+ \\d{4}|\\w+ \\d{1,2},? \\d{4}|\\d+[/.-]\\d+[/.-]\\d+',
    '(?:(?:up to|from|starting(?: at| from)?|pay|salary|rate|hourly|make|earn|est\\.?)[: ]+)?[$£€₹] ?\\d.*|\\d.*\\b(?:per|an?) (?:hour|annum|year|week|month)\\b.*|.*\\((?:employer|glassdoor) est\\.?\\).*|#?[A-Z]{0,4}[-_ ]?\\d[\\d-]{3,}'
  ].join('|')})$`,
  'i'
)
/** Where the text of the post begins on a job site's page. */
const TEXT_STARTS = /^(?:about the job|full job description|job details|job description)$/i
/** Where the page goes on without the post: other jobs, the employer's page, the site's own links. */
const TEXT_ENDS =
  /^(?:set alert for similar jobs|(?:similar|related|recommended|more|other) jobs|more jobs .{0,40}|jobs you may .*|people also viewed|about the company|see more jobs like this|looking for talent\??|report (?:this )?job|hiring lab|job search faster .*|if you require alternative methods of application.*|create a job alert|apply for this job|share this job.{0,20}|interested in building your career .*)$/i
/** What a site or a sender puts around a title: "Now hiring:", "(Remote)", "- job post". */
const TITLE_LEAD = /^(?:(?:job|position|posting|role) title|title|role|position|now hiring|we(?:'re|’re| are) hiring|hiring|job opening|open position|vacancy|urgent)\s*[:!–-]\s*/i
const TITLE_TAIL =
  /(?:\s*\([^)]*\b(?:remote|hybrid|on-?site|in-?office|m\/f\/d|m\/w\/d|f\/m\/x|full[- ]time|part[- ]time|contract|temporary|permanent|shift|nights?|days?|evenings?|weekends?)\b[^)]*\)|\s*[-–] ?job post(?:ing)?)\s*$/i
const LEGAL = /,?\s+(?:incorporated|inc|l\.?l\.?c|ltd|limited|l\.?l\.?p|plc|corp|co|p\.?c|n\.a)\.?$/i
/** Words that name an employer even with a town after them: "Rosemount Lodge Care Home, Harrogate". */
const ORG =
  /\b(?:home|school|schools|academy|college|university|hospital|clinic|cent(?:re|er)|group|services|trust|council|hotel|restaurant|surgery|practice|house|store|stores|solutions|systems?|company|agency|bank|foundation|library|museum|studios?|partners|associates|consultants|architects|engineers|designers|advisors|advisers|planners|producers|solicitors|warehouse|health|healthcare|medical|staffing|technologies|industries|international|logistics|district|county|inc|llc|llp|ltd|co|corp)\.?$/i

const NAME = "(?:[A-Z0-9]|[a-z]{1,2}(?=[A-Z]))[\\w&.'’-]*(?: (?:(?:&|of|the|and|for) )*[A-Z0-9][\\w&.'’-]*){0,5}"
const NOT_COMPANY =
  /^(?:the(?:$| (?:team|company|role|job|position|post|ideal|successful|candidate|university|hospital|school|clinic|client|firm|store|person|department|work|right|opportunity|salary|business|organi[sz]ation|office|shift|schedule|benefits|day|next|following|first|new)\b)|this|our(?! lady)|we|you|your|it|us|he|she|they|a|an|about|role|job|position|company|team|remote|hybrid|on-?site|full|part|what|who|why|how|there|here|benefits|salary|location|share|save|apply|easy|show|new|now|posted|reposted|promoted|urgent|permanent|contract|requirements|responsibilities|qualifications|overview|description|department(?! of)|please|as|if|in|at|join|eeo|eoe|equal|linkedin|indeed|glassdoor|monster|ziprecruiter|reed|totaljobs|naukri|seek|handshake)\b/i

/** "Marlow Partners" and "Hart Associates" are firms, though a partner and an associate are people. */
const isFirm = (c: string): boolean => new RegExp(`^${NAME}$`).test(c) && !NOT_COMPANY.test(c) && (!JOB_WORD.test(c.replace(/ \w+$/, (w) => (ORG.test(w) ? '' : w))) || (ORG.test(c) && /['’]/.test(c)))
/** "Bankers Life", "Doctors Hospital" */
const peopleOf = (l: string): boolean => /^[A-Z]\w+s [A-Z]/.test(l) && JOB_WORD.test(l.split(' ')[0])
/** "Reproductive Medicine Associates (RMA Network)", "Baker Consultants LLC", "The Chefs' Warehouse": job words, but no job. */
const firmLike = (l: string): boolean => LEGAL.test(l) || peopleOf(l) || (ORG.test(l) && /['’]/.test(l)) || /\b(?:partners|associates|consultants|architects|engineers|designers|advisors|advisers|planners|producers|solicitors|builders)(?: \([^)]*\))?$/i.test(l)
/** "JOURNEYMAN ELECTRICIAN" said quietly; short words such as RN and HR stay as they are. */
const calm = (t: string): string => (/[a-z]/.test(t) ? t : t.replace(/[A-Z]{4,}/g, (w) => w[0] + w.slice(1).toLowerCase()))
const escaped = (c: string): string => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const bars = (l: string): string[] => l.split(/\s+(?:\||·|•)\s+/)
const dashes = (l: string): string[] => l.split(/\s+[-–—]\s+/)
/** Says when, where, how much or what kind, and neither who nor what for. */
const silent = (l: string): boolean => bars(l).flatMap(dashes).every((x) => AROUND.test(x) || isPlace(x) || parts(x).every((w) => PLAIN.has(w) || /^\d+$/.test(w)))

/** A name as it stands beside a title or a place: short, begins like one, and asks and says nothing. */
function nameIn(line: string): string {
  let [c] = bars(line.replace(/ logo$/i, '').trim())
  const [first, ...rest] = dashes(c)
  c = (rest.length && rest.every(silent) ? first : c).replace(/\s*\([^)]*\)$/, '')
  // "Rosemount Lodge Care Home, Harrogate"
  const cut = c.search(/,\s*[^,]+(?:,\s*[^,]+)?$/)
  if (cut > 0 && (ORG.test(c.slice(0, cut)) || isPlace(c.slice(cut + 1)))) {
    // "Panorama City, CA" is a town.
    if (parts(c.slice(cut + 1)).every((w) => REGIONS.has(w)) && !ORG.test(c.slice(0, cut))) return ''
    c = c.slice(0, cut)
  }
  c = c.replace(LEGAL, '').replace(LEGAL, '').trim()
  if (!c || c.length > 60 || parts(c).length > 9 || /[!?:;]$|[a-z]{3}\.$|^[\w /#]{3,25}:\s|\b20\d\d\b|['’]s .*\b(?:department|division|team|unit)$/i.test(c) || !/^(?:[A-Z0-9]|[a-z]{1,2}[A-Z]|[a-z][\w-]{2,}$)/.test(c)) return ''
  if (silent(c) || NOT_COMPANY.test(c) || (JOB_WORD.test(c) && !ORG.test(c) && !peopleOf(c))) return ''
  return /\b(?:you|your|we|is|are|will|this|please|must|can|has|have|looking|seeking|hiring|who|what|why|how)\b/i.test(c) ? '' : c
}

const DOES = 'is|are|has|believes|develops|provides|offers|makes|builds|helps|supports|serves|runs|operates|welcomes|values|designs|delivers|creates|manages|owns|brings|connects|employs|produces|manufactures|distributes|speciali[sz]es|embraces|strives|unites|seeks|celebrates|recognizes|participates|maintains'
/** The employer as the text speaks of it: "Acme, Inc. (ACM) is a leading…", "At Acme, we…". Named most often wins, first among equals. */
function namedInText(text: string): string {
  const votes = new Map<string, number>()
  const tail = '(?:,? (?:Inc|LLC|L\\.L\\.C|Ltd|LLP|Corp|Co|PLC)\\b\\.?)?(?: \\([^)\\n]{2,40}\\))?'
  for (const [re, worth] of [
    [`(?:^|[.!?:]\\s+)(?:The )?(${NAME})${tail} is (?:currently |now |actively )?(?:hiring|looking|seeking|searching|recruiting)\\b`, 3],
    [`(?:^|[.!?:]\\s+)(?:The )?(${NAME})${tail} (?:is|are) (?:proud to be )?an? (?:[Ee]qual|EEO|EOE)\\b`, 3],
    [`^(?:About|Join|Why) (${NAME})${tail}[!:?]?$`, 3],
    [`\\b(?:[Jj]oin|[Aa]t|[Ww]ith) (${NAME})${tail},? (?:we|as|you|our)\\b`, 3],
    [`(?:^|[.!?:]\\s+)(?:The )?(${NAME})${tail}(?:, [^.\\n]{4,80},)? (?:${DOES})\\b(?! (?:required|preferred|desirable|essential|needed|not|also|an? (?:plus|must|bonus|advantage|asset)))`, 2],
    [`\\b(?:[Jj]oin|[Ww]ork(?:ing)? (?:at|for|with)|[Cc]areers? (?:at|with)|[Pp]osition (?:at|with)|team at|benefits at) (${NAME})`, 1],
    [`(?:^|[^\\w-])(${NAME})['’]s (?:mission|team|commitment|culture|values|customers|clients|success|growth|vision)\\b`, 1]
  ] as [string, number][])
    for (const m of text.matchAll(new RegExp(re, 'gm'))) if (isFirm(m[1]) && nameIn(m[1])) votes.set(m[1], (votes.get(m[1]) ?? 0) + worth)
  for (const c of votes.keys()) if (new RegExp(`\\b[Oo]ur ${escaped(c)}\\b|${escaped(c)}, [A-Z]{2}\\b`).test(text)) votes.delete(c)
  const [best] = [...votes].sort((a, b) => b[1] - a[1])
  return best && best[1] > (/^[A-Z]{2,4}$/.test(best[0]) ? 3 : 1) ? best[0] : ''
}

/** The company and job title a post names, each empty unless it is plain. */
export function readPost(post: string): { company: string; role: string } {
  const lines = post.split(/\r?\n/).map((l) => l.replace(/^[^\p{L}\p{N}($£€]+|[*\s]+$/gu, '')).filter(Boolean)
  const said = (re: RegExp, n: number): string => lines.slice(0, n).map((l) => l.match(re)?.[1].trim() ?? '').find((x) => x && x.length < 80) ?? ''
  // Job sites say who and what outright: in a label, on a button, over a logo, before the stars.
  const saved = lines.map((l) => l.match(/^Save (.{3,90}?)\s+at (.{2,60})$/)).find(Boolean)
  const rated = lines.findIndex((l) => /^\d(?:\.\d)?\s*[★⭐]?$|^\d(?:\.\d)? out of 5/.test(l))
  let company =
    said(/^(?:company|employer|organi[sz]ation)(?: name)?\s*:\s*(.+)$/i, 15) ||
    saved?.[2] ||
    said(/^See who (.+) has hired for this role/i, 60) ||
    said(/^(.+) logo$/i, 40) ||
    (rated > 0 && rated < 40 && nameIn(lines[rated - 1])) ||
    said(/^posted\b.{0,40}? by (.+?)(?:\s{2,}.*)?$/i, 15)
  company = company.replace(LEGAL, '')
  let role = saved?.[1] ?? ''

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

  // The top of the post, before its text.
  const start = lines.findIndex((l) => TEXT_STARTS.test(l))
  const top = start > 0 ? lines.slice(Math.max(0, start - 16), start) : lines.slice(0, 8)
  const clean = (l: string): string => l.replace(TITLE_LEAD, '').replace(TITLE_TAIL, '')
  const theirs = (l: string): boolean => !!company && l.replace(/ logo$/i, '').replace(LEGAL, '') === company
  const could = (l: string): boolean => {
    const [t] = bars(clean(l))
    return dashes(t)[0].length < 90 && t.length < 160 && !(l === lines[0] ? /[!?:]$/ : /[.!?:]$/).test(t) && !/^(?:about|share|save|apply)\b|\b(?:is|are|we|you|your|our|hiring|looking)\b|^[\w /#]{3,25}:\s/i.test(t) && !silent(t) && !theirs(l)
  }
  const find = (re: RegExp): number => top.findIndex((l) => could(l) && re.test(bars(clean(l))[0]) && !firmLike(l))
  // "Team Member" over "Circle K", whatever further down sounds more like a title.
  const second = nameIn(top[1] ?? '')
  const paired = !!second && could(top[0]) && !firmLike(top[0]) && (TITLE_WORD.test(top[0]) || ORG.test(top[1]) || LEGAL.test(top[1]) || spokenOf(second))
  let at = role ? top.findIndex((l) => clean(l) === role) : paired ? 0 : find(JOB_WORD)
  if (at < 0 && !role) at = find(TITLE_WORD)
  if (at < 0 && !role) {
    // No such word in it: the first line that says something, with a place, a button or an employer beside it.
    at = top.findIndex((l) => !silent(l) && !theirs(l))
    if (at >= 0 && !(could(top[at]) && /^[\p{Lu}\p{N}]/u.test(top[at]) && !NOT_COMPANY.test(top[at]) && (company || top[at] !== clean(top[at]) || (at + 1 < top.length && (silent(top[at + 1]) || nameIn(top[at + 1])))))) at = -1
  }
  if (at >= 0) {
    const [title, ...more] = bars(clean(top[at]))
    // "Platform Engineer at Acme"
    const [, what, who = ''] = title.match(/^(.+?)\s+(?:at|@)\s+((?:[A-Z0-9]|[a-z]{1,2}[A-Z]).*)$/) ?? ['', title]
    if (!role) {
      // "Platform Engineer - Acme", "Summer 2027 - Engineering Co-op"
      const pieces = dashes(what)
      const i = pieces.findIndex((x) => JOB_WORD.test(x) || TITLE_WORD.test(x))
      // "RN" alone says too little: "RN - Surgical Acute II".
      const short = i >= 0 && pieces[i].length < 5 && i + 1 < pieces.length && !silent(pieces[i + 1])
      role = calm(clean(short ? `${pieces[i]} - ${pieces[i + 1]}` : (pieces[i] ?? (silent(pieces[0]) ? what : pieces[0]))).replace(/\s*[-–(*,]*\s*(?:up to |starting |make |earn )?[$£€₹] ?\d.*$/i, '').replace(/\s+(?:job|opportunity|position|opening|needed|wanted)(?: in .*)?$/i, '').replace(/([a-z]{3})\.$/, '$1').trim())
    }
    const [next = '', then = ''] = more
    const below = top.slice(at + 1).find((l) => !AROUND.test(bars(l)[0]) && !l.startsWith(what)) ?? ''
    const above = top.slice(0, at).reverse().find((l) => !silent(l)) ?? ''
    const known = (ls: string[]): string => ls.map((x) => firm(nameIn(x))).find(Boolean) ?? ''
    company ||= known([who]) || (isPlace(then) && nameIn(next)) || known(more) || nameIn(below.replace(/^at (?=[A-Z])/, '')) || nameIn(who) || nameIn(above) || known([...dashes(what).slice(1), ...top.slice(at + 1, at + 4)])
  }
  const label = said(/^(?:(?:job|position|posting|role) title|title|role|position)\s*:\s*(.+)$/i, 15)
  if (label && !silent(label)) role ||= label
  // No title of its own: "We're looking for a Junior Data Engineer to join…".
  role ||= post.match(/\b(?:looking for|seeking|hiring|recruiting|appoint) (?:an? |our (?:next |first )?)((?:[A-Z][\w/&-]* ?){1,6})/g)?.map((m) => m.replace(/^.*?(?=[A-Z])/, '').trim()).find((x) => JOB_WORD.test(x)) ?? ''
  company ||= namedInText(lines.join('\n'))
  return { company: company === role ? '' : company, role }
}

/** The post alone, out of a whole page that was copied with everything around it. Anything else stays as it is. */
export function justPost(text: string): string {
  const lines = text.split(/\r?\n/).map((l) => l.trim())
  const start = lines.findIndex((l) => /^(?:about the job|full job description)$/i.test(l))
  const after = lines.findIndex((l, i) => i > start + 3 && TEXT_ENDS.test(l))
  // Without a beginning, only what comes after most of the text is sure to be the page's.
  const end = after > (start < 0 ? lines.length * 0.6 : 0) ? after : lines.length
  const { company, role } = readPost(text)
  // The few lines of a post copied from its title on are its own.
  const whole = start > 6 && !!company && !!role
  if (!whole && end === lines.length) return text
  if (!whole) return lines.slice(0, end).join('\n').trim()
  const facts = lines
    .slice(Math.max(0, start - 16), start)
    .flatMap(bars)
    .filter((x) => isPlace(x) || /^[$£€₹] ?\d/.test(x) || /^(?:remote|hybrid|on-?site|(?:full|part)[- ]time|contract|temporary|internship)$/i.test(x))
  return [role, company, [...new Set(facts)].join(' · '), '', ...lines.slice(start + 1, end)].filter((l, i) => l || i > 2).join('\n').trim()
}

const DATES = [
  /\b(?<y>20\d\d)-(?<m>\d\d)-(?<d>\d\d)/,
  new RegExp(`\\b(?<d>\\d{1,2})(?:st|nd|rd|th)?(?: of)? ${MONTH.replace('(', '(?<n>')}(?:,? (?<y>20\\d\\d))?`, 'i'),
  new RegExp(`\\b${MONTH.replace('(', '(?<n>')} (?<d>\\d{1,2})(?:st|nd|rd|th)?\\b(?:,? (?<y>20\\d\\d))?`, 'i'),
  /\b(?<a>\d{1,2})[/.](?<b>\d{1,2})[/.](?<y>20\d\d|\d\d)\b/
]
/** What a post says right before the last day to apply. */
const LAST_DAY =
  /\b(?:clos(?:ing|e) dates?|applications? (?:will |window [^.\n]{0,40}?)?(?:close|closes|closing|due|deadline)|application window[^.\n]{0,30}?close|deadline (?:to apply|for (?:applications|applying|submission|[^.\n]{0,20}?consideration))|deadline(?=\s*[:–-])|(?:posting|vacancy|advert|job|position|post|recruitment) (?:will )?clos(?:es|ing|e)|closes(?=\s*(?:on|at|:))|apply (?:by|before|no later than)|applications? (?:must|should|will) be (?:received|submitted|accepted)[^.\n]{0,30}?(?:by|before|until|through|no later than)|accepting applications (?:until|through)|(?:last|final) (?:date|day) (?:to apply|for applications)|open until(?! filled)|(?:job )?(?:posting|post) (?:end|expiration|expiry) date)(?=([^\n]{0,60}(?:\n[^\n]{0,40})?))/gi
/** The same as a sentence: "Send your resume to Ana by 5 pm on January 9". First the word before the day, then what comes before that. */
const BY = /\b(?:by|before|no later than|until|through)\b(?=([^\n]{0,60}))/gi
const SENDING =
  /\b(?:apply|(?:submit|send|e-?mail|forward|upload|complete|accept)(?:s|ing)?\b.{0,160}?\b(?:r[eé]sum[eé]s?|cvs?|applications?|candidates|cover letters?|letters? of (?:interest|intent)|materials)|applications? (?:\w+ ){0,3}?(?:received|submitted|sent))\b.{0,160}$/i
/** All that may stand between that and the day: "is 5 pm on Monday,". */
const BEFORE_DAY = words('is are will be on by at the of no later than before until through end close business day date dates noon midnight am pm a.m p.m est edt et cst cdt ct pst pdt pt mst gmt bst time pacific eastern central local monday tuesday wednesday thursday friday saturday sunday mon tue tues wed thu thur thurs fri sat sun this for position job role posting post advert vacancy anticipated window close closes assuring full consideration and open opening from to midday')

/** The last day to apply, as YYYY-MM-DD, where the post names one. `dayFirst` settles 03/04/2027. */
export function closingDay(post: string, dayFirst = false, now = new Date()): string {
  const sent = [...post.matchAll(BY)].filter(({ index }) => SENDING.test(post.slice(Math.max(0, index - 330), index).split(/\n|[.!?]\s/).at(-1)!))
  for (const { 1: near, index } of [...post.matchAll(LAST_DAY), ...sent]) {
    // "Open and closing dates: 4/18/27 – 4/28/27"
    const from = /open(?:ing)?\W+(?:and|&|to)?\W*$/i.test(post.slice(0, index)) ? near.search(/\d\s*(?:to|[-–])\s*\w/) + 1 : 0
    const first = DATES.map((re) => near.slice(from).match(re)).filter((x) => !!x).sort((a, b) => a!.index! - b!.index!)[0]
    const m = first?.groups
    if (!m || (!from && !(near.slice(0, first.index).toLowerCase().match(/[a-z.]*[a-z]/g) ?? []).every((w) => BEFORE_DAY.has(w)))) continue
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
    if (at.getMonth() !== month - 1 || Math.abs(at.getTime() - now.getTime()) > 370 * 86_400_000) continue
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  }
  return ''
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
  /\b(?:must (?:have|be|possess)|(?:is|are) (?:required|preferred|a plus)|(?:minimum|at least) (?:of )?\w+ years?|\d\+ years?)\b/i,
  /\b(?:what (?:we offer|you(?:'ll| will)|we(?:'re| are) looking)|who (?:you|we) are|nice to have|(?:preferred|minimum|basic|required) (?:qualifications|skills|education)|(?:benefits|perks)(?: include|:))/i
]
const YEARS_THERE = /\b(?:19|20)\d\d\s*(?:-|–|—|to)\s*(?:(?:[a-z]{3,9}\.?\s+|\d{1,2}\/)?(?:19|20)\d\d|present|current|now|today)\b/gi

/** A file or a pasted text that is a job post, not a resume. In doubt it is a resume, which is what mostly comes in. */
export function isJobPost(text: string): boolean {
  const plain = text.replace(/[’‘]/g, "'")
  const top = plain.split(/\r?\n/).filter((l) => l.trim()).slice(0, 8).join('\n')
  if ((plain.match(YEARS_THERE)?.length ?? 0) > 1 || (/\S@\S+\.\w/.test(top) && /\d{3}.{0,3}\d{3,4}/.test(top))) return false
  return EMPLOYER.filter((sign) => sign.test(plain)).length > 1
}
