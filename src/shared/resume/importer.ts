import type { Entry, ResumeData, Section } from './types'
import { STREET, streetOf } from './address'
import { evenDash } from './alike'
import { redactContacts } from './redact'
import { opensWithAction } from './score'
import { newId } from './types'

type Kind = 'summary' | 'experience' | 'education' | 'projects' | 'skills' | 'list' | 'contact'

const HEADINGS: [RegExp, Kind, string][] = [
  [/^summary of qualifications$/i, 'summary', ''],
  [/^(personal |professional |career |executive )?(summary|profile|objective|statement|overview|about( me)?)$/i, 'summary', 'Summary'],
  [/^summary of skills$|^skills summary$/i, 'list', ''],
  [/^(contact|contact (me|info|information|details)|personal (details|info|information)|get in touch)$/i, 'contact', 'Contact'],
  [/^research interests$/i, 'summary', 'Research Interests'],
  [/^(academic |faculty |research )?appointments$|^teaching( experience)?$|^research experience$/i, 'experience', ''],
  [/^(work |professional |relevant |industry |clinical |career |other |additional )?(experience|employment( history)?|work history|career history|internships?)$/i, 'experience', 'Experience'],
  [/^education(\s*(and\b|&|\/).*)?$|^academics?$|^academic (background|history|qualifications)$/i, 'education', 'Education'],
  [/^(relevant|technical|research|class|course|recent|notable|featured|student|independent|professional|other|additional|school|university) projects$/i, 'projects', ''],
  [/^(personal |selected |side |academic |key )?projects?$|^open[ -]source( contributions)?$/i, 'projects', 'Projects'],
  [/^(technical |core |key |professional |relevant |hard |soft |top |related |computer |software |it |other |additional |transferable |general )?skills(\s*(and\b|&|\/).*)?$|^technologies$|^tech(nical)? stack$|^tools$/i, 'skills', 'Skills'],
  [/^(professional|work|career) background$/i, 'experience', 'Experience'],
  [/^(core |key |technical )?(competenc(ies|e)|strengths|proficiencies)$|^areas? of expertise$|^expertise$/i, 'skills', ''],
  [/^volunteer(ing)? experience$/i, 'list', ''],
  [/^honou?rs-awards$/i, 'list', 'Honors & Awards'],
  [/^(additional|other) (information|details)$/i, 'list', ''],
  [/^(?!.*\bwith\b)(?:[\p{L}'’]+(?:\s*[&/,-]\s*|\s+)){1,6}experience$/iu, 'experience', ''],
  [/^(?:(?:relevant|related|selected|academic|student|campus|community|extra-?curricular|professional|leadership|athletic|volunteer|and|&) )*(?:coursework|course work|courses|involvement|organi[sz]ations|activities|memberships)$/i, 'list', ''],
  [/^(certifications?|certificates?|licen[sc]es?|awards?( (and|&) honou?rs)?|honou?rs|achievements|publications|talks|languages|interests|activities|volunteer(ing)?( experience)?|leadership|extracurriculars?|(career |key |selected |professional )?(highlights|accomplishments|achievements)|volunteer work|hobbies|training|professional development|community( involvement| service)?|courses|coursework|(invited )?talks|speaking( (and|&) .*)?|presentations|grants( (and|&) awards)?|(selected )?publications|service|patents|memberships|affiliations|references)$/i, 'list', '']
]

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/
const PHONE = /\+\d{1,3}(?:[\s.\u2010-\u2012-]?\(?\d{2,4}\)?){3,5}|(?<!\d)(?:\+?\d{1,3}[\s.\u2010-\u2012-]?)?\(?\d{2,4}\)?(?:\s?[.\u2010-\u2013-]\s?|\s)?\d{3,4}(?:\s?[.\u2010-\u2013-]\s?|\s)?\d{3,4}/
// A written-out https address counts whatever it ends in.
const URL = /\bhttps?:\/\/[^\s|,()]+|\b(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|io|dev|org|net|me|app|co|ai|in|xyz|tech|site)(?:\/[^\s|,]*)?/gi
// Whole month names or their abbreviations: "mar[a-z]*" would read "Marketing 2013" as a date.
const MONTH = '\\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|spring|summer|fall|autumn|winter|month)\\b\\.?'
// "March 2021", "Summers 2022" or "03/2021"; "20XX" in a template still to be filled in.
const WHEN = `(?:(?:${MONTH.replace('spring|summer|fall', 'springs?|summers?|falls?')},?\\s*|\\b(?:0?[1-9]|1[0-2])[/.])?(?:19\\d{2}|20[\\dX]{2})\\b)`
// "Expected Graduation: May 2027" is a date, not a title and a date.
const LEAD = '(?:\\b(?:(?:expected|anticipated|projected|estimated)(?:\\s+(?:graduation|completion))?(?:\\s+date)?|graduat(?:ion|ed|ing)(?:\\s+date)?|awarded|class of)(?:\\s*[:,]|\\s+in)?\\s+)?'
// "May - August, 2022": the months of a summer job.
const DATE = new RegExp(`${LEAD}(?:${MONTH}\\s*[-\\u2010-\\u2014–]\\s*(?=${MONTH}))?${WHEN}(?:\\s*(?:[-\\u2010-\\u2014–]|to)\\s*(?:${WHEN}|present|current|now|today|ongoing))?`, 'i')
const ENDS_IN_RANGE = new RegExp(`${WHEN}\\s*(?:[-\\u2010-\\u2014–]|to)\\s*(?:${WHEN}|present|current|now|today|ongoing)\\)?$`, 'i')
/** What a list item starts with. Letters are the ones a symbol font draws as a circle, an arrow or a tick. */
const MARK = '[•·∙⋅▪●◦○■□◆◇❖❑❒☐▶►▸➤➢➔→»›‣⁃✓✔✦§*\\u2013\\u2014\\u2212\\uE000-\\uF8FF-]\\s*|[oØüvq]\\s+(?=\\p{Lu})'
const BULLET = new RegExp(`^(?:${MARK})+`, 'u')
/** Ends a heading that was printed before: "EXPERIENCE (continued)" at the top of page two. */
const CONTINUED = /[\s,(–—-]+cont(?:inued|['’.]?d?)\.?\)?$/i

/** Ends a line in capitals that isn't set like the headings, such as a job title; in a PDF also a bullet
 *  or a long line known to be whole. */
const NOT_HEADING = '\u2060'
/** Where a line changes from one font to another at a comma: "**Intern, Mergers & Acquisitions**, Deloitte"
 *  has its employer after the second comma, and only the bold type tells. */
const SEAM = '\u2063'
const unmarked = (s: string): string => s.replace(/[\u2060\u2063]/g, '')

const clean = (s: string): string =>
  unmarked(s)
    .replace(/[\u2010-\u2012]/g, '-')
    .replace(/(^|\s)[\u00C0-\u00FF\u0180-\u024F\u0370-\u04FF\uE000-\uF8FF](?=\s|$|[A-Z0-9+(])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()

function headingKind(line: string, allowGeneric = true): [Kind, string] | null {
  const l = line.replace(/[:|]+$/, '').trim()
  const known = l.replace(NOT_HEADING, '').trim()
  if (known.length > 50 || /[.@\t]/.test(known)) return null
  // "Skills & Certifications" keeps its second half.
  for (const [re, kind, title] of HEADINGS) if (re.test(known)) return [kind, (!/\s(&|and)\s|\//i.test(known) && title) || headingTitle(known)]
  if (known.length > 40) return null
  // "Licenses & Certifications", "Awards and Recognition": a pair counts when one half is known.
  const halves = known.split(/\s+(?:&|and)\s+|\s*\/\s*/i)
  if (halves.length === 2 && known.split(/\s+/).length <= 5 && /^\p{Lu}/u.test(known) && !jobScore(known)) {
    const kinds = halves.map((h) => HEADINGS.find(([re]) => re.test(h))?.[1])
    // In capitals that aren't the headings', both halves have to be.
    if (l.endsWith(NOT_HEADING) ? kinds.every(Boolean) : kinds.includes('list') || kinds.every(Boolean)) return [kinds.find((k) => k === 'experience' || k === 'education') ?? 'list', headingTitle(known)]
  }
  if (l.endsWith(NOT_HEADING)) return null
  if (allowGeneric && /^[A-Z][A-Z &/+-]{2,}$/.test(l) && l.split(/\s+/).length <= 5 && !jobScore(l)) return ['list', titleCase(l)]
  return null
}

const headingTitle = (l: string): string => (l === l.toUpperCase() || /^\p{Ll}/u.test(l) ? titleCase(l) : l)

/** States and provinces, then countries, as an address ends. */
const STATES = new Set(
  (
    'Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|District of Columbia|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming|D.C.|D.C|' +
    'Alberta|British Columbia|Manitoba|New Brunswick|Newfoundland and Labrador|Nova Scotia|Ontario|Prince Edward Island|Quebec|Saskatchewan|New South Wales|Queensland|South Australia|Tasmania|Victoria|Western Australia|NSW|QLD|VIC|TAS|ACT'
  ).split('|')
)
const COUNTRIES = new Set(
  (
    'USA|US|U.S.|United States|United States of America|Puerto Rico|UK|U.K.|United Kingdom|England|Scotland|Wales|Northern Ireland|Ireland|Canada|Australia|New Zealand|India|Pakistan|Bangladesh|Sri Lanka|Nepal|China|Hong Kong|Taiwan|Japan|South Korea|Singapore|Malaysia|Indonesia|Thailand|Vietnam|Philippines|UAE|United Arab Emirates|Saudi Arabia|Qatar|Kuwait|Bahrain|Oman|Jordan|Lebanon|Israel|Turkey|Egypt|Morocco|Tunisia|Algeria|Nigeria|Ghana|Kenya|Uganda|Tanzania|Rwanda|Ethiopia|Zambia|Zimbabwe|Botswana|Namibia|South Africa|' +
    'Germany|France|Spain|Portugal|Italy|Netherlands|The Netherlands|Belgium|Luxembourg|Switzerland|Austria|Denmark|Sweden|Norway|Finland|Iceland|Poland|Czech Republic|Czechia|Slovakia|Slovenia|Hungary|Romania|Bulgaria|Serbia|Croatia|Greece|Cyprus|Malta|Ukraine|Estonia|Latvia|Lithuania|Russia|Mexico|Guatemala|Honduras|El Salvador|Nicaragua|Costa Rica|Panama|Cuba|Jamaica|Bahamas|Barbados|Trinidad and Tobago|Haiti|Dominican Republic|Colombia|Venezuela|Ecuador|Peru|Bolivia|Chile|Argentina|Uruguay|Paraguay|Brazil'
  ).split('|')
)
/** Two capitals after a comma are a state or a country, but not these. */
const NOT_REGION = /^(?:HR|IT|QA|UX|UI|AI|ML|BI|VP|RN|TV|PC|CS|EE|BS|BA|GM|PM|II|IV|VI)$/
const NOT_CITY = /\b(inc|llc|ltd|co|corp|corporation|company|group|bank|hospital|center|centre|club|association)\b/i
const CITY = /^\p{Lu}[\p{L}.'’-]*(?: (?:\p{Lu}[\p{L}.'’-]*|of|on|de|del|la|do|the)){0,4}$/u

/** "Austin, TX", "Leeds, England, United Kingdom" or "Washington, D.C. 20001". */
const isPlace = (s: string): boolean => {
  if (s.length > 80) return false
  const parts = s.replace(/\s\d{5}(?:-\d{4})?$/, '').split(/,\s*/)
  const end = parts[parts.length - 1]
  const region = COUNTRIES.has(end) || (parts.length === 2 && (STATES.has(end) || (/^[A-Z]{2}$/.test(end) && !NOT_REGION.test(end))))
  // Not of the last part: "CO" is Colorado there, not a company.
  return parts.length > 1 && parts.length < 4 && region && parts.every((p, i) => CITY.test(p) && (i === parts.length - 1 || !NOT_CITY.test(p))) && !SCHOOL.test(parts[0]) && !ROLE.test(parts[0])
}
/** A place that isn't a town and its state: "Greater Seattle Area", "Ohio", "Remote". */
const isArea = (s: string): boolean =>
  isPlace(s) || STATES.has(s) || COUNTRIES.has(s) || /^(?:remote|hybrid|on-?site)$/i.test(s) || /^(?:Greater|Metro) \p{Lu}[\p{L} .'’-]{2,40}$/u.test(s) || /^\p{Lu}[\p{L} .,'’-]{2,50} (?:Area|Metroplex|Region)(?:, [\p{L} ]{4,30})?$/u.test(s)

const REMOTE = /^\(?(?:remote|hybrid|on-?site)\)?$/i

function splitLocation(part: string): [string, string] {
  if (part.length > 200) return [part, '']
  // "French Hospital, San Luis Obispo, CA": the commas say where the city starts.
  for (const m of [...part.matchAll(/(?:,|\s[-–—])\s+/g)].slice(-3)) {
    const end = part.slice(m.index + m[0].length)
    if (m.index && (isPlace(end) || REMOTE.test(end))) return [part.slice(0, m.index), end]
  }
  const prefixed = part.match(/^(.+)\s+((?:San|Santa|Los|Las|New|Salt|St\.|Saint|El|Fort|Palo|Mountain|Long|Grand|Kansas|Ann|Baton|Boca|Cedar|Coral|Corpus|Des|Green|Little|Myrtle|Oak|Overland|Port|Rancho|Rapid|Round|Sioux|Thousand|Virginia|Winston|Ann Arbor|Oklahoma|Jersey|Rio|San Luis|Sao|São|Hong|Kuala|Tel|Buenos|Mexico|Abu|Cape) [A-Z][a-z.]+,\s*[A-Z]{2})$/)
  const m = prefixed ?? part.match(/^(.+)\s+([A-Z][a-z.]+,\s*[A-Z]{2}|\(?(?:Remote|Hybrid)\)?)$/)
  return m && (isPlace(m[2]) || REMOTE.test(m[2])) ? [m[1], m[2].replace(/^\(|\)$/g, '')] : [part, '']
}

const titleCase = (s: string): string => s.toLowerCase().replace(/(?<![\p{L}'’])\p{L}+/gu, (w, i: number) => (i && /^(and|or|of|in|the|for|to|with|at)$/.test(w) ? w : w[0].toUpperCase() + w.slice(1)))

function linkLabel(url: string): string {
  if (/github\.com/i.test(url)) return 'GitHub'
  if (/linkedin\.com/i.test(url)) return 'LinkedIn'
  if (/gitlab\.com/i.test(url)) return 'GitLab'
  return 'Portfolio'
}

/** A printed link label ("Demo", "Case study"): its address is in the PDF's link, not its text. */
const LINK_WORD = /^(demo|live|live demo|github|gitlab|code|source|repo|website|site|web|case study|app store|play store|template|docs|paper|slides|video|link|portfolio|preprint|pdf)$/i

/** The right-aligned part of a header line (after a tab), when it names a place:
 *  "Northwind<tab>Porto • northwind.dev" holds the place "Porto". */
function placeAfterTab(line: string): string {
  const tab = line.lastIndexOf('\t')
  // A date column on the left (Academic, Timeline) is not a name with a place beside it.
  if (tab < 0 || !/\p{L}/u.test(line.slice(0, tab).replace(DATE, ''))) return ''
  const right = line.slice(tab + 1).replace(DATE, ' ').replace(URL, ' ')
  const first = right.split(/\s*[•·|]\s*/).map(clean).filter(Boolean)[0] ?? ''
  if (isArea(first)) return first
  return first.length <= 40 && first.split(/\s+/).length <= 5 && !/[.!?;]$|:/.test(first) && !DETAIL.test(first) && !GRADUATION.test(first) && !TERMS.test(first) && jobScore(first) < 2 && /\p{L}/u.test(first) && !LINK_WORD.test(first) ? first : ''
}

const ROLE =
  /\b(engineer|developer|manager|director|analyst|designer|nurse|consultant|assistant|associate|coordinator|specialist|administrator|architect|scientist|researcher|teacher|tutor|instructor|lecturer|professor|accountant|officer|lead|head of|supervisor|technician|representative|intern|internship|editor|writer|producer|chef|cashier|clerk|driver|president|founder|owner|partner|advis[eo]r|trainer|therapist|pharmacist|physician|attorney|lawyer|paralegal|agent|strategist|marketer|recruiter|programmer|operator|mechanic|electrician|executive(?! (?:summary|profile|overview))|coach|counsell?or|lifeguard|receptionist|barista|bartender|wait(?:er|ress)|caregiver|nanny|babysitter|treasurer|secretary|chair(?:man|woman|person)|captain|ambassador|attendant|apprentice|trainee|mentor|planner|buyer|merchandiser|photographer|videographer|journalist|reporter|copywriter|translator|interpreter|librarian|paramedic|dentist|hygienist|veterinarian|auditor|bookkeeper|controller|broker|realtor|underwriter|teller|inspector|estimator|foreman|superintendent|machinist|installer|welder|plumber|carpenter|labou?rer|dispatcher|janitor|custodian|housekeeper|stylist|webmaster)\b/i
/** Words that are a job only where a title has them, at its end: "Team Leader", not "Leader Bank". */
const ROLE_END =
  /(?:^|[\s/-])(?:server|cook|baker|host|hostess|guard|leader|member|volunteer|scout|runner|picker|packer|worker|player|athlete|artist|musician|actor|dancer|fellow|chair|aide|rep|stocker|greeter|usher|referee|umpire|carer|tech|[cv]p|[se]vp|c[efotm]o|rn|lpn|cna|emt)$/i

/** How surely a phrase names a job: 2 when it starts or ends with one ("Shop Manager", "Director of Sales"),
 *  1 when there is one somewhere in it ("Marketing Internship Program"). */
function jobScore(s: string): 0 | 1 | 2 {
  if (s.length > 160) return 0
  const said = s.replace(/\([^()]*\)/g, ' ').split(',')[0].replace(/\s+(?:I{1,3}|IV|V|\d)\s*$/, '').trim()
  const first = said.split(/\s(?:of|for|to|at|in|on|with|&|and|-|–|—)\s|[/:]/)[0].trim()
  const ends = (t: string): boolean => ROLE_END.test(t) || ROLE.test(t.split(/[\s/-]/).pop() ?? '')
  return ends(first) || ends(said) || /^head of /i.test(said) ? 2 : ROLE.test(s) ? 1 : 0
}
const SCHOOL = /\b(university|college|institute|school|academy|polytechnic|universit\p{L}+)\b/iu

/** What a degree came with: a line under it, not another degree or school. */
const DETAIL =
  /^\(?(?:[a-z]+ ){0,2}G\.?P\.?A\b|^[\d./]+ G\.?P\.?A\b|^(?:dean|president|provost|chancellor)[’']?s?[’']? list|^(?:summa|magna|cum) |^(?:minors?|majors?|concentrations?|emphasis|speciali[sz]ation)(?: in |, )|^(?:honou?rs|awards?|scholarships?|minors?|majors?|(?:double )?concentrations?|speciali[sz]ation|emphasis|thesis|dissertation|activities|(?:relevant |related |selected )?(?:coursework|courses))\b[^:]{0,20}:|^(?:relevant|related|selected) [a-z/ ]{0,30}(?:coursework|courses):?$|^(?:[\w’'.-]+ ){1,4}(?:scholarship|scholar)\b/i
const COURSES = /(?:coursework|courses):?$/i
const GRADUATION = /^(?:expected|anticipated)?\s*(?:graduation)?\s*(?:date)?:?$/i
const DEGREE = /\b(?:bachelor|master|associate|doctor|ph\.?d|[bm]\.?[as]c?\.?|mba|bba|bfa|mfa|b\.?eng|m\.?eng|ll[bm]|minor|diploma|certificate|ged)\b/i
/** A line that starts with one: "Bachelor of Arts, Spanish". */
const DEGREE_FIRST = /^(?:(?:executive |dual |double |joint )?(?:bachelor|master|associate|doctor|diploma)[’']?s?\b|(?:ph\.?d|[bm]\.?[as]c?|mba|bba|bfa|mfa|b\.?eng|m\.?eng|ll[bm]|ged)\b\.?|certificate in\b)/i
/** Said of a job, not the name of an employer. */
const TERMS = /^(?:seasonal|part[- ]time|full[- ]time|temporary|temp|contract|permanent|casual|per diem|on[- ]call|fixed[- ]term)$/i

/** Which of two names is the job and which the employer, to look at again once the whole resume is read. */
interface Guess {
  entry: Entry
  /** How the two were set, such as on one line or on two with the date on the second. */
  shape: string
  sure: boolean
  /** The employer came first. */
  turned: boolean
}

/** "Harbour Signs, Inc., Shop Manager": the part that names a job is the title, the rest the employer. */
function splitJob(s: string): { title: string; rest: string; turned: boolean } | null {
  const parts = s.replace(/,\s+(?=(?:inc|llc|ltd|co|corp|plc|llp|pty)\b)/gi, '\u0001').split(s.includes(', ') ? /,\s+/ : /\s+-\s+|:\s+/).map((p) => p.replaceAll('\u0001', ', '))
  if (parts.length < 2 || parts.length > 6) return null
  const jobs = parts.map((p) => p.split(/\s+/).length <= 8 && jobScore(p) === 2)
  const from = jobs.indexOf(true)
  const to = jobs.lastIndexOf(true) + 1
  if (from < 0 || to - from === parts.length || jobs.slice(from, to).includes(false)) return null
  const rest = [...parts.slice(0, from), ...parts.slice(to)]
  // "Charge Nurse, Cardiac ICU, Dell Seton Medical Center": a department goes with the job.
  const own = !from && rest.length > 1 && EMPLOYER.test(rest[rest.length - 1]) && !rest.slice(0, -1).some((p) => EMPLOYER.test(p)) ? rest.splice(0, rest.length - 1) : []
  return { title: [...parts.slice(from, to), ...own].join(', '), rest: rest.join(', '), turned: from > 0 }
}
const EMPLOYER = /\b(?:university|college|school|institute|hospital|clinic|cent(?:er|re)|inc|llc|ltd|corp|company|group|bank|foundation|association|society|agency|church|library|museum|hotel|restaurant)\b/i

/** The dates of a header: "Fall 2023 & Spring 2024" whole, when a cell holds nothing else. */
function dateOf(joined: string): string {
  const dates = new RegExp(DATE, 'gi')
  const longest = [...joined.matchAll(dates)].reduce((best, m) => (m[0].length > best.length ? m[0] : best), '')
  return longest && (joined.split(/[\t|]/).map((c) => c.trim()).find((c) => c.length > longest.length && c.length < 80 && !/[^\s,;&/–—-]/.test(c.replace(dates, '').replace(/\band\b/gi, ''))) ?? longest)
}

function entryFrom(rows: string[], body: string[], kind: Kind, guesses: Guess[]): Entry {
  const education = kind === 'education'
  // Company and place first, then the role and its dates (Executive): the dated line is the title.
  // Not "Go, React · 2024" under a project's name: there the date trails a description.
  const trailing = rows.length >= 2 && new RegExp(`\\S\\s*·\\s*${DATE.source}\\s*$`, 'i').test(rows[1])
  const second = rows.length >= 2 && !trailing && !DATE.test(rows[0]) && DATE.test(rows[1]) && !BULLET.test(rows[1])
  const header = second ? [rows[1], rows[0], ...rows.slice(2)] : rows
  const joined = header.join(' | ')
  let date = dateOf(joined)
  const urls = joined.match(URL) ?? []
  const rest = joined.replace(`(${date})`, '|').replace(date, '|').replace(URL, '|')
  // A tab separates what a line sets left and right (company | place, title | link).
  const lines = rest.split(/\s*\|\s*|\t/).map(clean).filter((p) => /[\p{L}\p{N}]/u.test(p) && !LINK_WORD.test(p))
  // The first line is the title and its date; a place sits right of a later line.
  const beside = header.slice(1).map(placeAfterTab).filter(Boolean)
  let location = beside.find(isArea) ?? beside[0] ?? ''
  const parts: string[] = []
  const add = (part: string): void => {
    const [name, place] = location ? [part, ''] : splitLocation(part)
    if (place) location = place
    if (name && name !== location) parts.push(clean(name).replace(/(?:[,;:]|\s[-–—])+$/, ''))
  }
  for (const line of lines) {
    if (location && line === location) continue
    if (!location && (isPlace(line) || (parts.length ? isArea(line) : REMOTE.test(line)))) {
      location = line
      continue
    }
    const [head, loc] = splitLocation(line)
    if (loc && !location) location = loc
    // "Bachelor of Science – Marketing" is one name; "Bachelor of Science – Leeds College" is two.
    const after = head.split(/\s*[–—]\s*/).slice(1)
    const whole = education && DEGREE.test(head) && !after.some((p) => SCHOOL.test(p) || DETAIL.test(p))
    head.split(whole ? /\s*[•·∙▪●◆■]\s*|\s{2,}|\t/ : /\s*[•·∙▪●◆■–—]\s*|\s{2,}|\t/).filter(Boolean).forEach(add)
  }
  let named = parts.filter((p) => p && p !== location && !/^(remote|hybrid)$/i.test(p))
  // "Expected Graduation" on one line and the date on the next.
  const lead = date && named.length > 1 ? named.find((p) => GRADUATION.test(p)) : undefined
  if (lead) {
    named = named.filter((p) => p !== lead)
    date = `${lead} ${date}`
  }
  // "Cashier<tab>May 2024 (Seasonal)": said of the job, not an employer.
  const note = named.findIndex((p, i) => i > 0 && (/^\([^()]+\)$/.test(p) || TERMS.test(p)))
  const aside = note > 0 ? ` (${named.splice(note, 1)[0].replace(/^\(|\)$/g, '')})` : ''
  const details = education && named.some((p) => !DETAIL.test(p)) ? named.filter((p) => DETAIL.test(p)) : []
  named = named.filter((p) => !details.includes(p))
  let shape = 'rows'
  let sure = false
  let turned = false
  // "Intern, Mergers & Acquisitions, Deloitte": where the bold type ends.
  const bold = named.length === 1 && joined.includes(SEAM) ? clean(joined.split(SEAM)[0].split(/\t|\s\|\s/).pop()!).replace(/,$/, '') : ''
  if (bold && named[0].startsWith(`${bold}, `)) {
    named = [bold, named[0].slice(bold.length + 2)]
    shape = 'line'
  }
  // "Product Designer at Freightline".
  const at = named.length === 1 ? named[0].match(/^(.{3,60}?)\s+(?:at|@)\s+(\p{Lu}.{1,60})$/u) : null
  if (at && (!named[0].includes(', ') || jobScore(at[1]) === 2)) named = [at[1], at[2]]
  const job = !education && (named.length === 1 || named.every((p) => jobScore(p) < 2)) ? named.map(splitJob).find(Boolean) : null
  if (job) {
    const i = named.findIndex((p) => splitJob(p))
    named = [job.title, ...named.slice(0, i), job.rest, ...named.slice(i + 1)]
    ;[shape, sure, turned] = ['line', true, job.turned]
  }
  // "Title, Company" on one line (Compact): one comma, two short names.
  const pair = named.length === 1 ? named[0].split(', ') : []
  if (pair.length === 2 && (!education || SCHOOL.test(pair[1])) && pair.every((p) => p.length > 2 && p.split(/\s+/).length <= 5) && !pair.every((p) => jobScore(p) === 2) && !/[;!?]/.test(named[0])) {
    named = pair
    shape = 'line'
  }
  // "Associate of Science, Culinary Arts, Oregon Institute, Honors College": from the first school on.
  const said = named.length === 1 ? named[0].split(', ') : []
  const school = said.findIndex((p, i) => i > 0 && SCHOOL.test(p))
  if (school > 0 && (!SCHOOL.test(said[0]) || DEGREE.test(said[0]))) named = [said.slice(0, school).join(', '), said.slice(school).join(', ')]
  // The form wants what you did first, then where: put them that way round when it's plain which is which.
  if (named.length >= 2 && !sure) {
    const [a, b] = education ? named.map((p) => (DEGREE.test(p) ? 2 : 0)) : named.map(jobScore)
    const swap = b > a || (a < 2 && SCHOOL.test(named[0]) && !SCHOOL.test(named[1]))
    if (swap) named = [named[1], named[0], ...named.slice(2)]
    sure = a !== b || swap
    turned = swap
  }
  // Anything left over goes under the entry rather than missing.
  const extra = named.slice(3)
  const fits = extra.join(', ').length <= 40
  const entry = {
    id: newId(),
    title: `${named[0] ?? ''}${aside}`,
    subtitle: named.slice(1, fits ? undefined : 3).join(', '),
    date: evenDash(clean(date)),
    location,
    url: urls[0] ? (urls[0].startsWith('http') ? urls[0] : `https://${urls[0]}`) : '',
    urlLabel: urls[0] ? urls[0].replace(/^https?:\/\/(www\.)?/, '') : '',
    bullets: [...(fits ? [] : extra), ...details, ...body].map((b) => clean(b.replace(BULLET, ''))).filter(Boolean)
  }
  if (!education && kind !== 'projects' && named.length > 1 && !aside) guesses.push({ entry, shape: `${shape} ${second}`, sure, turned })
  return entry
}

/** A resume sets all its jobs one way: where some are plainly "employer, job", the unclear ones are too. */
function settle(guesses: Guess[]): void {
  const turned = new Map<string, number>()
  for (const g of guesses) if (g.sure) turned.set(g.shape, g.turned ? (turned.get(g.shape) ?? 0) + 1 : -Infinity)
  for (const g of guesses) {
    const { title, subtitle } = g.entry
    if (!g.sure && turned.get(g.shape)! > 1 && !EMPLOYER.test(subtitle) && !/^[A-Z]{2,5}$/.test(subtitle)) Object.assign(g.entry, { title: subtitle, subtitle: title })
  }
}

const SELF = /\b(?:freelance|self[- ]employed|independent)\b/i
/** A sentence about the work, though nothing marks it as a bullet: "Opened the store five mornings a week". */
const isProse = (l: string): boolean =>
  !/\t|\s[|•·]\s/.test(l) && !ENDS_IN_RANGE.test(l) && !DEGREE_FIRST.test(l) && l.split(' ').length > 3 && (l.length > 90 || /[a-z0-9%)][.;!]$/.test(l) || /^(?:responsible for|in charge of|duties included|made|took|gave|kept|sold|met|dealt|found|brought|put|oversaw) /i.test(l) || (opensWithAction(l) && !/^(?:registered|advanced|associated|combined|united|applied|related|selected|accredited|chartered) /i.test(l) && /^\S+(?: \S+){0,3} (?:an?|the|and|of|for|with|to|in|on|at|by|from|our|all|up|as|over|\d\S*) /i.test(l)))

function entries(lines: string[], wrapped: boolean, kind: Kind = 'experience', guesses: Guess[] = []): Entry[] {
  const education = kind === 'education'
  const out: Entry[] = []
  let header: string[] = []
  let body: string[] = []
  /** The body so far is sentences without bullets. */
  let prose = false
  /** The employer that heads a run of jobs, for the ones after the first. */
  let employer: { name: string; place: string } | null = null
  /** The school that heads a run of degrees. */
  let school: { name: string; place: string } | null = null
  /** Under "Relevant coursework:", where the courses go. */
  let listing = -1
  const flush = (): void => {
    if (header.length || body.length) {
      const e = entryFrom(header, body, kind, guesses)
      // What the header names, without its dates and places.
      const names = header.map((h) => clean(h.replace(DATE, '').replace(/\t.*$/, ''))).filter((h) => /\p{L}/u.test(h) && h !== e.location)
      const line = names.length === 1 ? names[0] : ''
      if (names.length >= 2 && jobScore(names[0]) < 2 && jobScore(names[1]) && e.subtitle) employer = { name: e.subtitle, place: e.location }
      // "Staff Nurse, Medical ICU" is a second job there; "Cashier, Harbour Hotel" is not.
      else if (employer && line && DATE.test(header.join(' ')) && jobScore(line) && !SELF.test(line) && !(splitJob(line) && (e.location || EMPLOYER.test(e.subtitle)))) {
        const aside = e.title.match(/ \([^()]*\)$/)?.[0] ?? ''
        Object.assign(e, { title: line + (line.includes(aside) ? '' : aside), subtitle: employer.name, location: e.location || employer.place })
      } else employer = null
      if (education) {
        if (header.length > 1 && SCHOOL.test(names[0] ?? '') && e.subtitle) school = { name: e.subtitle, place: e.location }
        else if (school && e.title && !e.subtitle && !SCHOOL.test(e.title) && DEGREE.test(e.title)) Object.assign(e, { subtitle: school.name, location: e.location || school.place })
        else if (header.length > 1 || !DEGREE.test(e.title)) school = null
      }
      out.push(e)
    }
    header = []
    body = []
    prose = false
    listing = -1
  }
  for (const [i, raw] of lines.entries()) {
    // The rows of a course list go on one line with its label.
    if (listing >= 0 && raw.length < 80 && !DATE.test(raw) && !SCHOOL.test(raw) && !DETAIL.test(raw) && !COURSES.test(raw) && !DEGREE_FIRST.test(raw)) {
      const courses = raw.split('\t').map((c) => clean(c.replace(BULLET, ''))).filter(Boolean)
      body[listing] += (body[listing].includes(': ') ? ', ' : ': ') + courses.join(', ')
      continue
    }
    listing = -1
    const isBullet = BULLET.test(raw)
    if (isBullet) {
      body.push(raw)
      prose = false
      if (education && COURSES.test(raw)) listing = body.push(body.pop()!.replace(/:\s*$/, '')) - 1
      continue
    }
    if (education && header.length) {
      const dated = DATE.test(header.join(' '))
      if (DETAIL.test(raw) && (dated || !DATE.test(raw)) && !SCHOOL.test(raw)) {
        body.push(...raw.split(/\t|\s\|\s/))
        if (COURSES.test(raw)) listing = body.push(body.pop()!.replace(/:\s*$/, '')) - 1
        continue
      }
      // A second degree, though its dates are missing.
      if (DEGREE_FIRST.test(raw) && header.some((h) => DEGREE.test(h))) flush()
      // The date under "Minor: Spanish" is still the degree's.
      if (!dated && DATE.test(raw) && !clean(raw.replace(DATE, ''))) {
        header.push(raw)
        continue
      }
      // The school may come after "Minor: Spanish".
      if (body.length && !SCHOOL.test(header.join(' ')) && SCHOOL.test(raw) && !DATE.test(raw)) {
        header.push(raw)
        continue
      }
    }
    // A wrapped bullet continues on the next line. After a finished sentence, a line
    // starting in lower case still continues it, unless it reads as an entry header
    // (a lowercase project name with a link, date or " · " separator).
    const looksLikeHeader = raw.match(URL) || DATE.test(raw) || /\s[·∙•|]\s/.test(raw)
    // Word text never wraps; a tab there separates an entry's title from its date.
    // "Employer | Title | 2017 – 2020", or a name with its dates alone on the next line, starts the next one.
    const next = lines[i + 1] ?? ''
    const newEntry = (/\s[|·•]\s/.test(raw) && DATE.test(raw)) || (/^\p{Lu}/u.test(raw) && raw.length < 100 && ENDS_IN_RANGE.test(raw)) || (/^\p{Lu}/u.test(raw) && raw.length < 90 && DATE.test(next) && !/[\p{L}\d]/u.test(next.replace(DATE, '')))
    // "Harbour Signs, Inc., Lake Forest, CA" or "Site Manager", with the dates on the line below.
    const heads = /^\p{Lu}/u.test(raw) && raw.length < 90 && DATE.test(next) && !BULLET.test(next) && (!!splitLocation(raw)[1] || (jobScore(raw) && raw.split(/\s+/).length <= 6 && next.includes('\t'))) && !/[,;]$/.test(body[body.length - 1]?.trim() ?? '')
    if (wrapped && body.length && !newEntry && !heads && !raw.includes('\t') && !body[body.length - 1].endsWith(NOT_HEADING) && (!/[.!?)]$/.test(body[body.length - 1].trim()) || (/^[a-z(]/.test(raw) && !looksLikeHeader))) {
      body[body.length - 1] += ` ${raw}`
      continue
    }
    // What was done there is often set as plain sentences under the entry's header.
    if (header.length && (!body.length || prose) && (isProse(raw) || (raw.length > 60 && /[.!]$/.test(raw)))) {
      body.push(raw)
      prose = true
      continue
    }
    if (header.length > 12 || (!body.length && header.length && DATE.test(header.join(' ')) && DATE.test(raw))) flush()
    // The town may have the line under the dates to itself.
    if (!body.length && header.length > 1 && isArea(clean(raw)) && !header.some((h) => h.split('\t').some((c) => isArea(clean(c))))) {
      header.push(raw)
      continue
    }
    // A date on its own line (a timeline's date column) does not complete a header.
    const named = header.filter((h) => h.replace(DATE, '').replace(/[\s,–—-]/g, '')).length
    if (body.length || (named >= 2 && DATE.test(header.join(' ')) && !DATE.test(raw))) {
      if (!body.length && named >= 2 && !DATE.test(raw) && raw.length > 60) {
        body.push(raw)
        continue
      }
      flush()
    }
    header.push(raw)
  }
  flush()
  return out.filter((e) => e.title || e.bullets.length)
}

/** Layouts with headings in a left column (Minimal) put "SKILLS Languages Python"
 *  on one line. Split a known heading in capitals off the start of such a line. */
function splitHeading(line: string): string[] {
  if (headingKind(line, false)) return [line]
  // "SUMMARY OF SKILLS", "LEADERSHIP DEVELOPMENT": one heading, not a heading and its first words.
  if (/^[A-Z][A-Z &/+-]+$/.test(line) && /^[A-Z]+\s*(?:&|\/|AND |OF )|\s(?:EXPERIENCE|SKILLS|PROJECTS|ACTIVITIES|INVOLVEMENT|DEVELOPMENT|ORGANIZATIONS|QUALIFICATIONS|HISTORY|TRAINING|AWARDS|COURSEWORK)$/.test(line)) return [line]
  const words = line.split(' ')
  for (let n = Math.min(4, words.length - 1); n >= 1; n--) {
    const head = words.slice(0, n).join(' ')
    const rest = words.slice(n).join(' ')
    if (/^[A-Z][A-Z &/+-]+$/.test(head) && headingKind(head, false) && (words.length > 5 || rest !== rest.toUpperCase() || /\d/.test(rest))) return [head, rest]
  }
  return [line]
}

export interface PdfItem {
  fontName?: string
  str?: string
  hasEOL?: boolean
  transform?: number[]
  width?: number
  height?: number
}

/** A PDF page's text as lines, with a tab where a line jumps across the page (a
 *  right-aligned date or place), as Word text has. */
export function pdfItemsText(items: readonly unknown[]): string {
  let out = ''
  let end: number | null = null
  let y: number | null = null
  for (const t of items as PdfItem[]) {
    const s = t.str ?? ''
    if (s.trim() && t.transform && end !== null && y !== null && Math.abs(t.transform[5] - y) < 2) {
      const size = t.height || Math.abs(t.transform[0]) || 10
      if (t.transform[4] - end > size * 1.5) out = out.replace(/[ \t]+$/, '') + '\t'
    }
    out += s
    if (s.trim() && t.transform) {
      end = t.transform[4] + (t.width ?? 0)
      y = t.transform[5]
    }
    if (t.hasEOL) {
      out += '\n'
      end = y = null
    }
  }
  return out
}

/** A run of text on one line, up to the next wide gap. */
interface Cell {
  text: string
  x: number
  end: number
  y: number
  size: number
  font: string
}

interface Row extends Cell {
  page: number
  /** Where its words start, after a bullet. */
  words: number
  /** The font its last words are set in. */
  last: string
  cells: Cell[]
  /** The same, split at every gap wider than a space. */
  pieces: Cell[]
  heading?: boolean
  /** Its letters were set apart, and the gaps between its words are lost. */
  run?: boolean
  /** Known to go on from the line above. */
  goesOn?: boolean
}

/** A link on a PDF page: the address, and the box it covers. */
export interface PdfLink {
  url: string
  rect: number[]
}

/** The web and mail links among a page's annotations. */
export const pdfLinks = (annotations: readonly unknown[]): PdfLink[] =>
  (annotations as { url?: string; rect?: number[] }[]).flatMap((a) => (a.url && a.url.length <= 2048 && a.rect && /^(https?|mailto):/i.test(a.url) ? [{ url: a.url, rect: a.rect }] : []))

// Words that only stand for an address. The Word reader (importer.rs, LINK_LABEL) has the same list.
const LINK_LABEL =
  /(?<![\p{L}\p{N}@./-])(?:(?:my|view|visit|personal|project|live|source) )?(?:linked ?in|github|gitlab|behance|dribbble|portfolio|web ?site|web ?page|home ?page|site|web|blog|demo|code|repo(?:sitory)?|source|case study|app store|play store|docs|paper|slides|video|link|preprint|pdf|e-?mail)(?: (?:profile|page|link|site|repo|code|demo|me))?(?![\p{L}\p{N}@/-]|\.\p{L})/giu
/** The person's own page, not a project's or an employer's: its last part is their handle. */
const PROFILE = /^https?:\/\/(?:[\w-]+\.)?(?:linkedin\.com\/in|github\.com|gitlab\.com)\/([^/?#]+)\/?(?:[?#].*)?$/i
const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** "sam%40example.com" as it is meant; an address with a stray % as it stands. */
const decoded = (s: string): string => {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}
const address = (url: string): string => (/^mailto:/i.test(url) ? decoded(url.slice(7).split('?')[0]) : url.replace(/^(https?:\/\/[^/]+|.*linkedin\.com\/in\/[^/]+)\/$/, '$1'))

/** How many more addresses may be put into the text, so a small file can't grow into a huge one. */
type Room = { left: number }

/** A line with the addresses its link labels stand for: "LinkedIn | Code" reads as two addresses. */
function showLinks(text: string, items: PdfItem[], links: readonly PdfLink[], room: Room): string {
  const seen = items.filter((t) => t.str?.trim() && t.transform)
  const y = seen[0]?.transform?.[5] ?? 0
  const here = links.filter((l) => y >= l.rect[1] - 2 && y <= l.rect[3])
  if (!here.length || BULLET.test(text)) return text
  // Where each letter sits; `text` holds the same letters, only its spaces differ.
  const xs = seen.flatMap((t) => [...t.str!].flatMap((c, i, all) => (c.trim() ? [t.transform![4] + ((i + 0.5) / all.length) * (t.width ?? 0)] : [])))
  const letters = (s: string): number => [...s.replace(/\s/g, '')].length
  const edits: { at: number; end: number; url: string }[] = []
  for (const { url, rect } of here) {
    const handle = url.match(PROFILE)?.[1]
    const words = [...text.matchAll(LINK_LABEL)]
    if (handle) words.push(...text.matchAll(new RegExp(`(?<![\\p{L}\\p{N}./-])(?:in/|[@/])?${escapeRe(handle)}(?![\\p{L}\\p{N}/-])`, 'giu')))
    for (const m of words) {
      const before = text.slice(0, m.index)
      const after = text.slice(m.index + m[0].length)
      // Inside a sentence the word is part of what it says.
      if (/(?:^|\s)\p{Ll}+ $/u.test(before) || /^ \p{Ll}/u.test(after)) continue
      const from = xs[letters(before)] ?? 0
      const to = xs[letters(before) + letters(m[0]) - 1] ?? 0
      const middle = (from + to) / 2
      // A link much wider than the label belongs to more than the label: "Website Redesign".
      if (middle < rect[0] || middle > rect[2] || rect[2] - rect[0] > (to - from) * 1.5 + 15) continue
      if (room.left > 0 && !edits.some((e) => m.index < e.end && m.index + m[0].length > e.at)) edits.push({ at: m.index, end: m.index + m[0].length, url: address(url) }) && room.left--
    }
  }
  return edits.sort((a, b) => b.at - a.at).reduce((t, e) => t.slice(0, e.at) + e.url + t.slice(e.end), text)
}

const HEADING_WORDS = 'about academic activities additional affiliations and areas awards background career certifications clinical community competencies contact core development education employment executive experience expertise history honors industry information interests involvement key languages leadership licenses me memberships objective of organizations other patents personal presentations professional proficiencies profile projects publications qualifications recognition references relevant research selected service skills statement strengths summary teaching technical technologies tools training volunteer volunteering work'
  .split(' ')
  .sort((a, b) => b.length - a.length)

/** "PROFESSIONALPROFILE" as two words, when nothing but heading words make it up. */
function headingWords(joined: string): string | null {
  let rest = joined.toLowerCase()
  const words: string[] = []
  while (rest) {
    const w = rest[0] === '&' ? '&' : HEADING_WORDS.find((x) => rest.startsWith(x))
    if (!w) return null
    words.push(w)
    rest = rest.slice(w.length)
  }
  return joined === joined.toUpperCase() ? words.join(' ').toUpperCase() : titleCase(words.join(' '))
}

const startOf = (t: PdfItem): number => t.transform?.[4] ?? 0
const endOf = (t: PdfItem): number => startOf(t) + (t.width ?? 0)
const sizeOf = (t: PdfItem): number => t.height || Math.abs(t.transform?.[0] ?? 0) || 10
const seenIn = (line: readonly PdfItem[]): PdfItem[] => line.filter((t) => t.str?.trim() && t.transform)
const most = <T>(list: readonly T[], of: (t: T) => number): number => list.reduce((m, t) => Math.max(m, of(t)), -Infinity)

/** Letters set apart ("P R O F I L E") as words again. */
function closeLetters(line: PdfItem[]): { line: PdfItem[]; run: boolean } {
  const seen = seenIn(line)
  let run = false
  if (seen.some((t) => /^(?:\S ){3,}\S$/u.test(t.str!.trim()))) {
    const closed = line.map((t) => {
      const s = t.str?.trim() ?? ''
      if (!/^(?:\S )+\S$/u.test(s)) return t
      const joined = s.replace(/ /g, '')
      const words = headingWords(joined)
      if (!words && /[\p{L}]{8}/u.test(joined)) run = true
      return { ...t, str: words ?? joined.replace(/[•·▪●|]/g, ' $& ').trim() }
    })
    // The gap where the font changes is no wider than the ones between the letters.
    const spaces = closed.map((t, i) => (t.str?.trim() || !closed[i - 1]?.str?.trim() || !closed[i + 1]?.str?.trim() || startOf(closed[i + 1]) - endOf(closed[i - 1]) > sizeOf(closed[i + 1]) * 0.3 ? t : { ...t, str: '' }))
    return { line: spaces, run }
  }
  // Set so wide that every letter is a piece of its own: only the widest gaps are between words.
  if (seen.length > 3 && seen.length < 60 && seen.every((t) => [...t.str!.trim()].length === 1)) {
    const gaps = seen.slice(1).map((t, i) => startOf(t) - endOf(seen[i]))
    const usual = [...gaps].sort((a, b) => a - b)[gaps.length >> 1]
    const size = sizeOf(seen[0])
    if (usual > size * 0.1 && usual < size * 3) {
      const str = seen.map((t, i) => (i && gaps[i - 1] > usual * 1.5 ? ' ' : '') + t.str!.trim()).join('')
      return { line: [{ ...seen[0], str, width: endOf(seen[seen.length - 1]) - startOf(seen[0]), hasEOL: false }], run }
    }
  }
  return { line, run }
}

/** Puts a SEAM where the words a line starts with are set in one font and what follows their comma in another. */
function markSeam(line: PdfItem[]): PdfItem[] {
  const seen = seenIn(line)
  const far = seen.findIndex((t, i) => i > 0 && startOf(t) - endOf(seen[i - 1]) > sizeOf(t) * 1.5)
  const cell = far < 0 ? seen : seen.slice(0, far)
  const at = cell.findIndex((t) => t.fontName !== cell[0].fontName)
  if (at < 1 || cell.slice(at).some((t) => t.fontName === cell[0].fontName)) return line
  const before = cell.slice(0, at).map((t) => t.str).join('')
  if (!/\p{L}{3}/u.test(before) || !(/,\s*$/.test(before) || /^\s*,/.test(cell[at].str!))) return line
  return line.map((t) => (t === cell[at] ? { ...t, str: SEAM + t.str } : t))
}

/** Two columns that each have headings of their own: the x between them, and how far up and down they run. */
interface Split {
  at: number
  top: number
  bottom: number
}

/** A line drawn with characters. */
const RULE = /^[_=*\s-]{4,}$/

/** A picture from a symbol font: a phone, an envelope, or a bullet Word drew with Wingdings. */
const ICON = /[\p{Co}\p{So}\u0000-\u0008\u000E-\u001F]\uFE0F?/u
const BEFORE_WORDS = new RegExp(`^(?:${ICON.source}\\s*|${MARK})+`, 'u')

/** What a first look at a page tells about its columns. */
interface Guide {
  /** Where text lines up down the page. A gap before one of these is a jump to that column, however small. */
  stops: number[]
  /** Headings set in a column of their own on the left: where the text beside them starts, and how they are set. */
  labels: { at: number; font: string; size: number } | null
}
const NO_GUIDE: Guide = { stops: [], labels: null }
const lookOf = (c: { font: string; size: number }): string => `${c.font} ${c.size.toFixed(1)}`
/** Set like the side headings, or smaller: a long word may have been shrunk to fit. */
const isLabel = ({ labels }: Guide, c: { font: string; size: number; end: number }): boolean => !!labels && c.end < labels.at - 1 && c.font === labels.font && c.size < labels.size + 0.2 && c.size > labels.size * 0.5

function guideOf(page: readonly Row[]): Guide {
  if (page.length > 400) return NO_GUIDE
  // Where a line starts, or goes on after a gap no space between two words would leave.
  const starts = page.flatMap((r) => r.pieces.filter((_, i) => i || !ONLY_MARK.test(r.pieces[0].text)).map((c) => ({ x: c.x, first: c === r.pieces[0] || (c === r.pieces[1] && ONLY_MARK.test(r.pieces[0].text)), wide: r.cells.some((o) => o.x === c.x) })))
  if (starts.length > 2000) return NO_GUIDE
  const near = (x: number): typeof starts => starts.filter((s) => Math.abs(s.x - x) < 1.5)
  const stops = [...new Set(starts.filter((s) => !s.first && near(s.x).length > 1 && near(s.x).some((o) => o.first || o.wide)).map((s) => s.x))]
  const firsts = starts.filter((s) => s.first)
  const at = firsts.reduce((best, s) => (near(s.x).filter((o) => o.first).length > near(best).filter((o) => o.first).length ? s.x : best), firsts[0]?.x ?? 0)
  // Beside the text, not above it: a heading there ends before the text starts.
  const beside = page.flatMap((r) => (r.pieces[0].end < at - 1 && r.pieces[0].text.length <= 40 && !DATE.test(r.pieces[0].text) && (!r.pieces[1] || Math.abs(r.pieces[1].x - at) < 1.5) ? [r.pieces[0]] : []))
  const known = beside.filter((c) => headingKind(c.text, false))
  const alike = (c: Cell): number => known.filter((k) => lookOf(k) === lookOf(c)).length
  const look = known.reduce((best, k) => (alike(k) > alike(best) ? k : best), known[0])
  if (!look || alike(look) < 2 || near(at).length < 5) return { stops, labels: null }
  // Most of the page's headings are there. "Languages" beside "Spanish" may only be a row of the skills.
  const all = page.filter((r) => headingKind(r.pieces[0].text, false)).length
  // And little else is: a side column has text of its own under its headings.
  const [labels, others] = [beside.filter((c) => c.font === look.font), beside.filter((c) => c.font !== look.font)]
  return { stops, labels: alike(look) * 2 > all && others.length * 2 <= labels.length ? { at, font: look.font, size: look.size } : null }
}
const ONLY_MARK = /^(?:[^\p{L}\p{N}]*|[oØüvq])$/u

/** A heading that takes two lines in its column, "RELEVANT" over "COURSEWORK", as one. */
function joinLabels(page: Row[], guide: Guide): Row[] {
  if (!guide.labels) return page
  const out: Row[] = []
  let above: Row | null = null
  let y = 0
  for (const r of page) {
    if (!isLabel(guide, r) || DATE.test(r.text)) {
      out.push(r)
      continue
    }
    const gap = (y - r.y) / r.size
    if (above && gap > 0.5 && gap < 1.45) above.text += `${/[/-]$/.test(above.text) ? '' : ' '}${r.text.toUpperCase()}`
    else out.push((above = { ...r, text: r.text.toUpperCase(), heading: true }))
    y = r.y
  }
  return out
}

/** The same lines as pdfItemsText, with where each one sits. `split` keeps two columns on one line apart. */
function rows(items: readonly unknown[], page: number, links: readonly PdfLink[], room: Room, split: Split | null, guide = NO_GUIDE): Row[] {
  const out: Row[] = []
  let line: PdfItem[] = []
  const close = (): void => {
    const { line: whole, run } = closeLetters(line)
    const closed = markSeam(whole)
    line = []
    const seen = seenIn(closed)
    if (!seen.length) return
    const plain = (some: PdfItem[]): string => pdfItemsText(some.map((t) => ({ ...t, hasEOL: false }))).trim()
    /** The line in parts, cut where `jumps` says the gap before a piece of text is one. */
    const cut = (jumps: (t: PdfItem, gap: number) => boolean): Cell[] => {
      const parts: PdfItem[][] = [[]]
      let end = Infinity
      for (const t of closed) {
        if (t.str?.trim() && t.transform) {
          if (startOf(t) - end > 0 && jumps(t, startOf(t) - end)) parts.push([])
          end = endOf(t)
        }
        parts[parts.length - 1].push(t)
      }
      return parts.flatMap((some) => {
        const own = seenIn(some)
        return own.length ? [{ text: plain(some), x: startOf(own[0]), end: most(own, endOf), y: own[0].transform![5], size: most(own, sizeOf), font: own[0].fontName ?? '' }] : []
      })
    }
    const pieces = cut((t, gap) => gap > sizeOf(t) * 0.7)
    // Nothing but a bullet stands before the words of a list.
    const from = ONLY_MARK.test(pieces[0].text) ? pieces[1]?.x ?? Infinity : -Infinity
    const cells = cut((t, gap) => gap > sizeOf(t) * 1.5 || (gap > sizeOf(t) * 0.7 && startOf(t) > from + 1 && guide.stops.some((x) => Math.abs(x - startOf(t)) < 1.5)))
    let text = showLinks(cells.map((c) => c.text).join('\t'), closed, links, room)
    // Where the words start: past a bullet or an icon.
    const lead = text.match(BEFORE_WORDS)?.[0] ?? ''
    let skip = [...lead.replace(/\s/g, '')].length
    let words = startOf(seen[0])
    let font = seen[0].fontName ?? ''
    let size = 0
    for (const t of seen) {
      const letters = [...t.str!]
      const n = letters.filter((c) => c.trim()).length
      if (size) {
        size = Math.max(size, sizeOf(t))
        continue
      }
      if (skip >= n) {
        skip -= n
        continue
      }
      let at = 0
      while (skip > 0 || !letters[at].trim()) if (letters[at++].trim()) skip--
      words = startOf(t) + (at / letters.length) * (t.width ?? 0)
      font = t.fontName ?? ''
      size = sizeOf(t)
    }
    if (lead && !BULLET.test(text)) text = (headingKind(text.slice(lead.length), false) ? '' : '• ') + text.slice(lead.length)
    // A heading in small capitals can come out torn: "RELATED EXPERIENC E".
    if (text.length <= 40 && text === text.toUpperCase() && /(?:^| )[B-HJ-Z](?: |$)/.test(text) && !headingKind(text, false)) text = headingWords(text.replace(/ /g, '')) ?? text
    if (text && !RULE.test(text)) out.push({ text, x: startOf(seen[0]), words, end: most(seen, endOf), y: seen[0].transform![5], size: size || sizeOf(seen[0]), font, last: seen[seen.length - 1].fontName ?? '', cells, pieces, page, run })
  }
  let before: PdfItem | undefined
  for (const t of items as PdfItem[]) {
    if (t.str?.trim() && t.transform) {
      const y = t.transform[5]
      if (before && line.length) {
        // Not every line says where it ends, such as a large name with small print right under it.
        // Lower down and not further along is a new one.
        const back = before.transform![5] - y > (t.height || 10) * 0.8 && startOf(t) < endOf(before)
        const across = split && y < split.top && y > split.bottom && startOf(before) < split.at !== startOf(t) < split.at
        const label = (own: PdfItem[]): boolean => isLabel(guide, { font: own[0].fontName ?? '', size: most(own, sizeOf), end: most(own, endOf) })
        const beside = guide.labels && startOf(t) > guide.labels.at - 1.5 && endOf(before) < guide.labels.at - 1 && label(seenIn(line))
        if (back || across || beside) close()
      }
      before = t
    }
    line.push(t)
    if (t.hasEOL) close()
  }
  close()
  return out
}

/** The size most of the text is set in. */
function bodySize(all: readonly Cell[]): number {
  const count = new Map<string, number>()
  for (const r of all) count.set(r.size.toFixed(1), (count.get(r.size.toFixed(1)) ?? 0) + 1)
  return Number([...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0)
}

const isHeading = (r: Row): boolean => r.heading ?? !!headingKind(r.text, false)

/** Finds a side column by its headings: they share no width with the headings of the other column. */
function findSplit(page: readonly Row[]): Split | null {
  const cells = page.flatMap((r) => r.cells)
  if (cells.length > 1500) return null
  const body = bodySize(cells)
  const heads = cells.filter((c) => headingKind(c.text, false)).sort((a, b) => a.x - b.x)
  if (heads.length > 40) return null
  const alike = (a: Cell, b: Cell): boolean => a.font === b.font || Math.min(a.size, b.size) > body + 0.4
  let best: (Split & { rows: number }) | null = null
  let reach = heads[0]?.end ?? 0
  for (const h of heads.slice(1)) {
    if (h.x - reach > 10 && h.x - heads[0].x > 60)
      for (let at = h.x - 1; at > reach; at -= Math.max(4, (h.x - reach) / 150)) {
        const across = cells.filter((c) => c.x < at - 2 && c.end > at + 2).map((c) => c.y)
        const top = -most(across.filter((y) => y > h.y), (y) => -y)
        const bottom = most(across.filter((y) => y < h.y), (y) => y)
        const held = cells.filter((c) => c.y < top && c.y > bottom)
        const [left, right] = [held.filter((c) => c.x < at), held.filter((c) => c.x >= at)]
        const [lefts, rights] = [heads.filter((c) => left.includes(c)), heads.filter((c) => right.includes(c))]
        // Labels in a table ("Languages" beside "Spanish") have nothing of their own under them.
        const lead = (own: Cell[], h: Cell): boolean => own.some((c) => !heads.includes(c) && c.y < h.y && h.y - c.y < h.size * 3.5 && c.x < h.end + 20)
        if (held.length > (best?.rows ?? 0) && lefts.some((l) => lead(left, l) && rights.some((r) => alike(l, r) && lead(right, r)))) best = { at, top, bottom, rows: held.length }
      }
    reach = Math.max(reach, h.end)
  }
  return best
}

/** Headings share one look. Where some are known by name, the rest set the same way are headings
 *  too ("Professional Background"); capitals tell the parser so. */
function styleHeadings(all: Row[]): Row[] {
  const size = bodySize(all)
  const headings = new Set<string>()
  const sets = new Map<string, Row[]>()
  for (const r of all) {
    if (BULLET.test(r.text)) continue
    const set = sets.get(lookOf(r))
    if (set) set.push(r)
    else sets.set(lookOf(r), [r])
  }
  for (const [style, set] of sets) {
    const known = set.filter((r) => headingKind(r.text, false)).length
    const plain = set.every((r) => r.text.length <= 40 && !/[\t@.]/.test(r.text) && !DATE.test(r.text))
    if (known && plain && (set[0].size > size + 0.4 || known / set.length > 0.5)) headings.add(style)
  }
  return all.map((r) => {
    if (r.heading) return r
    if (!BULLET.test(r.text) && headings.has(lookOf(r))) return { ...r, text: r.text.toUpperCase(), heading: true }
    return headings.size && r.text === r.text.toUpperCase() && /\p{L}/u.test(r.text) ? { ...r, text: r.text + NOT_HEADING, heading: false } : r
  })
}

const ONLY_DATE = new RegExp(`^${DATE.source}$`, 'i')

/** What stands in a narrow column on the left may take a few lines: "August 2022 –" over "Present", or
 *  "Programming" over "Languages". Put together, and beside the text it is set next to, nothing else can take it. */
function sideCells(page: Row[]): Row[] {
  const out: Row[] = []
  const rest = (r: Row): Row => ({ ...r, text: r.text.slice(r.text.indexOf('\t') + 1), x: r.cells[1].x, words: r.cells[1].x, cells: r.cells.slice(1) })
  // Where headings have a look of their own, "Languages" without it is a label.
  const styled = page.some((r) => r.heading)
  const isHead = (r: Row): boolean => (styled ? !!r.heading : isHeading(r))
  // Above the first heading stand a name and an address, not a table.
  let table = page[0]?.page > 0
  for (let i = 0; i < page.length; i++) {
    const r = page[i]
    const first = r.cells[0]
    table ||= isHead(r)
    let said = first.text
    let end = first.end
    let n = 1
    /** The text beside it, back up at its first line. */
    const beside = (): boolean => {
      const t = page[i + n]
      return !!t && !BULLET.test(t.text) && !isHead(t) && !ONLY_DATE.test(unmarked(t.text)) && !isArea(unmarked(t.text)) && Math.abs(t.y - r.y) < 3 && t.x > end && page.slice(i, i + n).every((l) => l.cells.length === 1 && !isHead(l) && !BULLET.test(l.text))
    }
    for (; n < 4 && !ONLY_DATE.test(said) && !beside(); n++) {
      const [above, next] = [page[i + n - 1].cells[0], page[i + n]?.cells[0]]
      const gap = next ? (above.y - next.y) / first.size : 0
      if (!next || Math.abs(next.x - first.x) > 2 || gap < 0.5 || gap > 1.7 || next.text.length > 25) break
      said += (/[/-]$/.test(said) ? '' : ' ') + next.text
      end = Math.max(end, next.end)
    }
    const dated = ONLY_DATE.test(said)
    if ((dated || (table && said.length < 60)) && beside()) {
      const t = page[i + n]
      out.push({ ...t, text: `${said}\t${t.text}`, x: r.x, words: r.x, cells: [first, ...t.cells] })
      i += n
    } else if (dated && n > 1 && r.cells.length > 1) {
      out.push({ ...r, text: `${said}\t${rest(r).text}` }, ...page.slice(i + 1, i + n).filter((l) => l.cells.length > 1).map(rest))
      i += n - 1
    } else out.push(r)
  }
  return out
}

/** Dates and towns set on the right are sometimes drawn before or after everything else: back beside the line they share. */
function placeDates(page: Row[]): Row[] {
  const lone = (r: Row): boolean => (DATE.test(r.text) && !/[\p{L}\p{N}]/u.test(r.text.replace(DATE, ''))) || isPlace(unmarked(r.text))
  const moved = new Set<Row>()
  page.forEach((r, i) => {
    if (!lone(r)) return
    // Part of a column of its own: the line before or after sits right above or below it.
    if ([page[i - 1], page[i + 1]].some((n) => n && !lone(n) && Math.abs(n.x - r.x) < 2 && Math.abs(n.y - r.y) < r.size * 4)) return
    const beside = page.filter((o) => o !== r && !lone(o) && Math.abs(o.y - r.y) < 3 && o.end < r.x).sort((a, b) => b.end - a.end)[0]
    if (!beside) return
    beside.text += `\t${r.text}`
    beside.end = r.end
    beside.cells = [...beside.cells, ...r.cells]
    moved.add(r)
  })
  return page.filter((r) => !moved.has(r))
}

/** Text boxes come in the order they were drawn. Where that jumps back up the page, read them by where they sit. */
function readingOrder(part: Row[]): Row[] {
  // Going up to a column further right is how columns are read.
  const lost = part.length < 1500 && part.some((r, i) => i > 0 && r.y - part[i - 1].y > r.size * 0.5 && part.slice(0, i).some((p) => p.y < r.y + r.size && p.end > r.x + 2))
  if (!lost) return part
  const boxes: Row[][] = []
  for (const [i, r] of part.entries()) {
    const p = part[i - 1]
    if (p && p.y - r.y > -2 && p.y - r.y < Math.max(p.size, r.size) * 2.2 && r.x < p.end && p.x < r.end) boxes[boxes.length - 1].push(r)
    else boxes.push([r])
  }
  // A date or a place in a box of its own belongs to the line it stands beside.
  const kept = boxes.filter((box) => {
    if (box.length > 2 || box.some((r) => r.text.length > 40)) return true
    const beside = box.map((r) => part.find((o) => !box.includes(o) && Math.abs(o.y - r.y) < Math.max(o.size, r.size) * 0.4 && (o.end < r.x || o.x > r.end)))
    if (!beside.every((o) => o)) return true
    box.forEach((r, i) => {
      const o = beside[i]!
      o.text = o.x < r.x ? `${o.text}\t${r.text}` : `${r.text}\t${o.text}`
      o.end = Math.max(o.end, r.end)
      o.x = Math.min(o.x, r.x)
    })
    return false
  })
  const top = (box: Row[]): number => Math.round(box[0].y / 4)
  return kept.sort((a, b) => top(b) - top(a) || a[0].x - b[0].x).flat()
}

/** A profile or email linked only from an icon goes with the line beside it. */
function addIconLinks(page: Row[], links: readonly PdfLink[]): void {
  const all = page.map((r) => r.text).join('\n').toLowerCase()
  for (const { url, rect } of links) {
    const to = address(url)
    const mark = url.match(PROFILE)?.[1] ?? (url.startsWith('mailto:') ? to : '')
    if (!mark || all.includes(mark.toLowerCase())) continue
    const middle = (rect[1] + rect[3]) / 2
    const near = page.filter((r) => !BULLET.test(r.text) && !headingKind(r.text)).sort((a, b) => Math.abs(a.y - middle) - Math.abs(b.y - middle))[0]
    if (near && Math.abs(near.y - middle) < near.size * 2) near.text += ` | ${to}`
  }
}

const PAGE_NUMBER = /^[\s|·•–—-]*(?:page\s+\d{1,3}(?:\s*(?:of|\/)\s*\d{1,3})?|\d{1,3}\s*(?:of|\/)\s*\d{1,3})[\s|·•–—-]*$/i

/** "Page 2 of 3", and the name repeated at the top of page two, are not part of anyone's career. */
function dropPageLines(pages: Row[][]): Row[][] {
  const front = pages[0] ?? []
  const name = front.length ? tokens(biggest(front).text) : []
  const top = new Set(front.slice(0, Math.max(0, front.findIndex(isHeading))).flatMap((r) => tokens(r.text)))
  return pages.map((page, n) => {
    const ys = [...page].sort((a, b) => b.y - a.y)
    const outer = [...ys.slice(0, 3), ...ys.slice(-2)]
    return page.filter((r) => {
      if (!outer.includes(r)) return true
      if (PAGE_NUMBER.test(r.text) || ((r === ys[0] || r === ys[ys.length - 1]) && r.text.replace(/[\s|·•–—-]/g, '') === String(n + 1))) return false
      const said = tokens(r.text.replace(/(?<!\p{L})(?:page|resume|résumé|curriculum vitae|cv|continued)(?!\p{L})/giu, ''))
      // "Moretti, 2": the last name will do beside the number of the page.
      const signed = (r === ys[0] || r === ys[ys.length - 1]) && said.length > 0 && said.every((w) => name.includes(w)) && new RegExp(`(?<!\\d)${n + 1}(?!\\d)`).test(r.text)
      return !(n && name.length > 1 && (signed || (name.every((w) => said.includes(w)) && said.every((w) => top.has(w)))))
    })
  })
}

/** The largest words on the page that could be a name. */
function biggest(page: readonly Row[]): Row {
  return page.reduce((best, r) => (!isHeading(r) && r.text.replace(/[^\p{L}]/gu, '').length > 3 && (r.size > best.size * 1.02 || best.text.replace(/[^\p{L}]/gu, '').length < 4 || isHeading(best)) ? r : best))
}

/** "OLIVIAMARSDEN", whose letters were set apart, where the words are written out somewhere else: olivia.marsden@… */
function spaceOut(all: Row[]): Row[] {
  if (!all.some((r) => r.run)) return all
  const seen = new Map<string, string>()
  for (const r of all) {
    if (r.run) continue
    const words = (r.text.match(/[\p{L}\p{N}]+/gu) ?? []).slice(0, 60)
    for (let i = 0; i < words.length; i++) for (let n = 2; n <= 4 && i + n <= words.length; n++) seen.set(words.slice(i, i + n).join('').toLowerCase(), words.slice(i, i + n).join(' '))
  }
  return all.map((r) => {
    if (!r.run) return r
    const text = r.text.replace(/\p{L}{8,}/gu, (w) => {
      const found = seen.get(w.toLowerCase())
      return found ? (found === found.toLowerCase() ? (w === w.toUpperCase() ? found.toUpperCase() : titleCase(found)) : found) : w
    })
    return { ...r, text }
  })
}

/** A line that is nothing but an email, an address on the web or a phone number. */
function isDetail(line: string): boolean {
  if (line.length > 200) return false
  const said = line.replace(/^[^\w+(]+/, '').replace(/\W+$/, '')
  return /^[^\s@]+@[^\s@]+$/.test(said) || /^[^\s/]+\.[a-z]{2,}(?:\/\S*)?$/i.test(said) || /^\+?[\d(][\d\s().-]{6,}$/.test(said)
}
/** "linkedin.com/in/olivia-" with the rest of the address on the next line. */
const cutAddress = (p: Row, r: Row): boolean => /(?:https?:\/\/|www\.|\w\.(?:com|org|net|io|me|co)\/|@)\S*[-/_.@]$|@[\w-]*$/i.test(p.text) && /^[\w%@./-]+(?:\s|$)/.test(r.text)
/** "• Led…", "GPA: 3.65" or "Minor: Spanish": never the rest of the line above. */
const startsNew = (r: Row): boolean => BULLET.test(r.text) || DETAIL.test(r.text) || /^\p{Lu}[\p{L} ]{1,24}:/u.test(r.text)
/** The room a line's first word takes, with the space before it. */
const firstWord = (r: Row): number => ((r.end - r.words) / r.text.length) * (r.text.split(' ')[0].length + 1)
const startsLow = (r: Row): boolean => /^\p{Ll}+[,;:.)]*(?: |$)/u.test(r.text)

/** What the shape of a column tells: how far its lines reach, and whether one only starts where it does because the
 *  line above was full. */
function shapeOf(column: readonly Row[]): { wraps(p: Row, r: Row): boolean; reach(r: Row): number } {
  /** The closest two lines of one size sit, and how many sit further apart: more room starts something new. */
  const tight = new Map<number, number>()
  const apart = new Map<number, number>()
  const gapOf = (p: Row, r: Row): number => (p.y - r.y) / r.size
  const pairs = column.slice(1).flatMap((r, i) => {
    const gap = gapOf(column[i], r)
    return column[i].page === r.page && gap > 0.9 && gap < 2.5 && Math.abs(column[i].size - r.size) < 0.6 && !isHeading(column[i]) && !isHeading(r) ? [{ size: Math.round(r.size), gap }] : []
  })
  for (const { size, gap } of pairs) tight.set(size, Math.min(gap, tight.get(size) ?? 9))
  for (const { size, gap } of pairs) if (gap > tight.get(size)! * 1.2) apart.set(size, (apart.get(size) ?? 0) + 1)
  const wide = most(column, (r) => r.end) + most(column, (r) => -r.x)
  /** How far the text that starts at this point reaches, if enough lines get there to tell. */
  const edges = new Map<number, { end: number; full: boolean }>()
  const edge = (r: Row): { end: number; full: boolean } => {
    const key = Math.round(r.x / 4)
    let e = edges.get(key)
    if (!e) {
      const near = column.filter((o) => Math.abs(o.x - r.x) < 50)
      const end = most(near, (o) => o.end)
      edges.set(key, (e = { end, full: near.filter((o) => o.end > end - r.size * 4).length > 2 }))
    }
    return e
  }
  const wraps = (p: Row, r: Row): boolean => {
    if (cutAddress(p, r)) return true
    const { end, full } = edge(p)
    if (startsLow(r) && p.end - p.x > (end - p.x) / 2 && !/\S[@/]\S+$/.test(p.text)) return true
    const size = Math.round(r.size)
    if (/(?:,|&|\b(?:and|of|for|the|with|in|to|or|at|by|from))$/i.test(p.text) && !isDetail(r.text)) return true
    if (isDetail(p.text) || isDetail(r.text) || (p.page === r.page && gapOf(p, r) > (tight.get(size) ?? 9) * 1.15)) return false
    if (Math.abs(r.x + r.end - p.x - p.end) < 4 && Math.abs(r.x - p.x) > 0.1) return p.end - p.x > wide * 0.85
    // In a narrow column every line is short: there only lines closer than the rest belong together.
    if (end - p.x < p.size * 20 && (apart.get(size) ?? 0) < 2) return false
    return full && p.end + firstWord(r) > end - 1
  }
  return { wraps, reach: (r) => edge(r).end }
}

/** Bullets drawn as shapes leave no character behind, only an indent. */
function markBullets(all: Row[]): Row[] {
  if (all.length > 1500 || all.some((r) => BULLET.test(r.text))) return all
  const near = (a: number, b: number): boolean => Math.abs(a - b) < 1.5
  const margin = (x: number): boolean => all.filter((r) => near(r.x, x)).length >= 3
  const { wraps } = shapeOf(all)
  /** It opens like a bullet, or would have fitted on the line before: started on purpose. */
  const fresh = (prev: Row, r: Row): boolean => prev.text.includes('\t') || opensWithAction(r.text) || !wraps(prev, r)
  let indent: number | null = null
  return all.map((r, i) => {
    const prev = all[i - 1]
    if (!prev) return r
    if (indent !== null && near(r.x, indent)) return fresh(prev, r) ? { ...r, text: `• ${r.text}` } : { ...r, goesOn: true }
    const step = r.x - prev.x
    indent = step > 6 && step < 45 && margin(prev.x) && fresh(prev, r) ? r.x : null
    return indent === null ? r : { ...r, text: `• ${r.text}` }
  })
}

/** Lines that only broke because the column ended, back in one piece. `column`: more of the lines it is made of. */
function joinWraps(all: Row[], column: Row[] = all): Row[] {
  const { wraps, reach } = shapeOf(column)
  const margin = most(column, (r) => r.end)
  /** Text beside a label or a date that went on under itself, not a date or a town on the right: those are short. */
  const under = (p: Row, r: Row): boolean => {
    const beside = p.cells[p.cells.length - 1]
    return p.cells.length > 1 && r.cells.length === 1 && Math.abs(r.x - beside.x) < 2 && beside.end - beside.x > p.size * 14 && p.end + firstWord(r) > margin - r.size * 0.5
  }
  /** A title that went on under itself, with its date or town on the right of the first line. */
  const onward = (p: Row, r: Row): boolean => {
    const [title, right] = p.cells
    return !!right && p.cells.length === 2 && r.cells.length === 1 && !p.heading && !isHeading(r) && !startsNew(r) && Math.abs(r.x - title.x) < 1.5 && r.font === title.font && Math.abs(r.size - title.size) < 0.3 && p.page === r.page && p.y - r.y > 0 && p.y - r.y < r.size * 1.5 && title.end + firstWord(r) > right.x - r.size * 1.6 && right.end > margin - r.size * 2
  }
  const joins = (p: Row, r: Row): boolean => {
    // The last word of a line, though it is the name of a section too: "… relating to academic" / "courses".
    const tail = !r.heading && startsLow(r) && p.last === r.font && p.end - p.x > 100
    if (isHeading(p) || (isHeading(r) && !tail) || r.text.includes('\t') || BULLET.test(r.text)) return false
    if (r.goesOn) return true
    const gap = p.page === r.page ? (p.y - r.y) / r.size : 1
    if (gap <= 0 || gap > 2.2 || Math.abs(p.size - r.size) > 0.6) return false
    const alike = p.last === r.font || startsLow(r)
    if (p.text.includes('\t') && alike && !startsNew(r) && under(p, r)) return true
    // Under the words of a bullet, not under the bullet itself.
    if (p.words > p.x + 3 && Math.abs(r.x - p.words) < 2) return alike || p.end - p.words > (reach(p) - p.words) * 0.6
    // A line with a date on its right went as far as it was meant to.
    if (p.text.includes('\t') || !(alike || cutAddress(p, r))) return false
    const flushRight = Math.abs(r.end - p.end) < 1 && Math.abs(r.x - p.x) > 1
    const centred = Math.abs(r.x + r.end - p.x - p.end) < 4
    // At the margin, or a little in from it.
    const below = r.x - p.x > -r.size * 0.4 && r.x - p.x < 45
    return !flushRight && (below || centred) && wraps(p, r)
  }
  const out: Row[] = []
  for (const r of all) {
    const p = out[out.length - 1]
    if (p && onward(p, r)) Object.assign(p, { text: p.text.replace('\t', () => ` ${r.text}\t`), y: r.y, cells: [{ ...p.cells[0], end: r.end }, p.cells[1]] })
    else if (p && joins(p, r)) Object.assign(p, { text: p.text + (cutAddress(p, r) || /\p{L}-$/u.test(p.text) ? '' : ' ') + r.text, end: r.end, y: r.y, page: r.page, last: r.last })
    else out.push({ ...r })
  }
  return out
}

/** The parser can't see the page, and would take what follows a bullet for more of it. */
const markWhole = (r: Row): Row => ((BULLET.test(r.text) || r.text.length > 60) && !r.text.includes('\t') ? { ...r, text: r.text + NOT_HEADING } : r)

const SPAN = '(?:less than a year|\\d+ (?:years?|months?)(?: \\d+ months?)?)'
const DATED_SPAN = new RegExp(`\\s*\\(${SPAN}\\)$`, 'i')
const ONLY_SPAN = new RegExp(`^${SPAN}$`, 'i')
const CONTACT_LABEL = /\s*\((?:mobile|home|work|linkedin|company|personal|portfolio|blog|rss feed|other)\)$/i

/** LinkedIn's "Save to PDF" gives a company, a title, dates and a place a line each, told apart only by
 *  size. Here they are set out the way a resume has them, without the time LinkedIn counts from the dates. */
function fromLinkedIn(main: Row[], side: Row[]): void {
  const say = (r: Row, text: string): Row => ({ ...r, text: text.replaceAll(NOT_HEADING, '') })
  const bullet = (r: Row): Row => ({ ...r, text: (BULLET.test(r.text) ? '' : '• ') + r.text.replaceAll(NOT_HEADING, '') + NOT_HEADING })
  const body = bodySize(main)
  const parts: Row[][] = []
  for (const r of main) isHeading(r) || !parts.length ? parts.push([r]) : parts[parts.length - 1].push(r)
  const out = parts.flatMap((part) => {
    const kind = isHeading(part[0]) ? headingKind(part[0].text)?.[0] : ''
    const rows = part.slice(1)
    if (kind === 'education') {
      // A school, then "Degree, Field · (2011 - 2015)".
      return [part[0], ...rows.flatMap((r, i): Row[] => {
        const above = rows[i - 1]
        if (r.size > body + 0.4) return rows[i + 1]?.size <= body + 0.4 ? [] : [r]
        if (!(above?.size > body + 0.4)) return [bullet(r)]
        const m = r.text.length < 300 ? r.text.match(/^(.*?)[\s·]*\(([^()]*\d{4}[^()]*)\)\W*$/) : null
        const degree = m ? m[1] : r.text
        return degree ? [say(r, m ? `${degree}\t${m[2]}` : degree), say(above, above.text)] : [say(above, `${above.text}\t${m![2]}`)]
      })]
    }
    if (kind !== 'experience') return part
    const dated = rows.flatMap((r, i) => (i && DATED_SPAN.test(say(r, r.text).text) && DATE.test(r.text) ? [i] : []))
    // Each role: the row its title is on, and where it starts when a company stands above it.
    const roles = dated.map((at, n) => {
      const title = at - 1
      const total = ONLY_SPAN.test(say(rows[title], rows[title - 1]?.text ?? '').text) ? 1 : 0
      const over = title - 1 - total
      const company = over >= 0 && (total || !n || rows[over].size > rows[title].size + 0.2) ? over : -1
      return { at, title, company, start: company < 0 ? title : company }
    })
    if (!roles.length) return part
    let company = ''
    return [part[0], ...rows.slice(0, roles[0].start), ...roles.flatMap(({ at, title, company: over }, n) => {
      if (over >= 0) company = rows[over].text
      const rest = rows.slice(at + 1, roles[n + 1]?.start)
      const near = rest[0] && isArea(say(rest[0], rest[0].text).text)
      return [
        say(rows[title], `${rows[title].text}\t${say(rows[at], rows[at].text).text.replace(DATED_SPAN, '')}`),
        ...(company || near ? [say(rows[title], near ? `${company}\t${rest[0].text}` : company)] : []),
        ...rest.slice(near ? 1 : 0).map(bullet)
      ]
    })]
  })
  main.splice(0, main.length, ...out)
  const contact = side.findIndex((r) => headingKind(r.text)?.[0] === 'contact')
  for (let i = contact + 1; i < side.length && !isHeading(side[i]); i++) side[i].text = side[i].text.replace(NOT_HEADING, '').replace(CONTACT_LABEL, '')
}

const SHORT_SPAN = '(?:\\d+ yrs?(?: \\d+ mos?)?|\\d+ mos?|less than a year)'
const PAGE_DATED = new RegExp(`\\s+·\\s+${SHORT_SPAN}$`, 'i')
const HIRED = '(?:permanent |temporary )?(?:full-time|part-time|contract|freelance|self-employed|internship|apprenticeship|seasonal|temporary)'
const PAGE_TOTAL = new RegExp(`^(?:${HIRED}\\s+·\\s+)?${SHORT_SPAN}$`, 'i')
const ONLY_HIRED = new RegExp(`^${HIRED}$`, 'i')
const THEN_HIRED = new RegExp(`\\s+·\\s+${HIRED}$`, 'i')
const PAGE_PLACE = /\s+·\s+(?:remote|hybrid|on-?site)$/i
const PAGE_BUTTON =
  /^(?:show (?:all|more|less|credential)\b.{0,40}|(?:…|\.\.\.)?\s*see (?:more|less)|contact info|[\d,]+\+? (?:connections?|followers?|endorsements?)|endorsed by .{0,80}|(?:he\/him|she\/her|they\/them)|· \d(?:st|nd|rd))$/i

/** A profile copied from LinkedIn's page. Each job there is a title, "Company · Full-time",
 *  "Jun 2020 - Present · 5 yrs 7 mos" and a place, a line each, or a company with its roles under it.
 *  Here they are set out as in `fromLinkedIn`. Any other text comes back as it was. */
export function fromLinkedInPage(text: string): string {
  const isDated = (l: string): boolean => l.length < 80 && PAGE_DATED.test(l) && DATE.test(l)
  const all = text.slice(0, 500_000).split(/\r?\n/).map((l) => l.trim())
  if (!all.some(isDated)) return text
  const isName = (l = ''): boolean => l.length > 0 && l.length < 60 && !BULLET.test(l) && !/[.!?:]$|^skills:/i.test(l) && !isArea(l.replace(PAGE_PLACE, ''))
  const bullet = (l: string): string => (BULLET.test(l) ? l : `• ${l}`)
  const lines = all.filter((l) => l && !PAGE_BUTTON.test(l))
  const out: string[] = []
  let kind = ''
  let company = ''
  let jobs = 0
  // Lines wait here until it's known what they are: a job's own text, or the title and company of the next.
  let waiting: string[] = []
  const settle = (): void => {
    const list = kind === 'skills' || kind === 'list'
    const items: string[] = []
    for (const l of waiting) {
      const issued = list && !jobs && l.match(/^issued (?:by (.+?) · )?(\p{L}+ \d{4}|\d{4})(?: · .*)?$/iu)
      if (issued) {
        const from = issued[1] ?? items.pop()
        items.push(`${items.pop() ?? ''}, ${from} (${issued[2]})`.replace(/^, /, ''))
      } else if (list && items.length && /^credential id |proficiency$/i.test(l)) items.push(`${items.pop()}${/^cred/i.test(l) ? `, ${l}` : ` (${l})`}`)
      else items.push(l)
    }
    if (kind === 'skills' && items.length) out.push(`• ${items.map((l) => l.replace(BULLET, '')).join(', ')}`)
    else out.push(...(jobs || list ? items.map(bullet) : items.map((l) => (kind === 'education' && /^(?:grade|activities and societies):/i.test(l) ? bullet(l) : l))))
    waiting = []
  }
  for (let i = 0; i < lines.length; i++) {
    const heading = headingKind(lines[i], false)
    if (heading) {
      settle()
      out.push(lines[i])
      ;[kind, company, jobs] = [heading[0], '', 0]
      continue
    }
    if (!isDated(lines[i])) {
      waiting.push(lines[i])
      continue
    }
    if (ONLY_HIRED.test(waiting.at(-1) ?? '')) waiting.pop()
    let title = waiting.pop() ?? ''
    const total = [1, 2].find((n) => PAGE_TOTAL.test(waiting.at(-n) ?? ''))
    if (total) company = waiting.splice(-total - 1)[0]
    else if (THEN_HIRED.test(title) || isName(waiting.at(-1))) {
      company = title.replace(THEN_HIRED, '')
      title = waiting.pop() ?? ''
    }
    settle()
    jobs++
    const place = (lines[i + 1] ?? '').replace(PAGE_PLACE, '')
    const near = isArea(place)
    out.push(`${title}\t${lines[i].replace(PAGE_DATED, '')}`)
    if (company || near) out.push(near ? `${company}\t${place}` : company)
    if (near) i++
  }
  settle()
  return out.join('\n')
}

/** A whole PDF as text to import: like pdfItemsText, plus what only the layout tells. */
export function pdfResumeText(pages: readonly (readonly unknown[])[], links: readonly (readonly PdfLink[])[] = []): string {
  const room: Room = { left: 500 }
  // No page is wider or taller than 200 inches; text placed beyond that was never seen by anyone.
  pages = pages.map((items) => (items as PdfItem[]).filter((t) => !t.transform || [t.transform[4], t.transform[5], t.width ?? 0, t.height ?? 0].every((n) => Math.abs(n) <= 14400)))
  const plain = pages.map((items, n) => (n < 10 ? rows(items, n, [], room, null) : []))
  const own = plain.map(guideOf)
  // Page two may have a single heading beside the text, and is set like page one.
  const labels = own.find((g) => g.labels)?.labels ?? null
  const guides = own.map((g) => ({ ...g, labels }))
  const found = plain.map((p, n) => (guides[n].labels ? null : findSplit(p)))
  const first = found.find((s) => s)
  // Page two may go on in the same columns without a heading to show for it.
  const splits = found.map((s, n) => {
    const cells = first ? plain[n].flatMap((r) => r.cells) : []
    return s ?? (cells.length && cells.filter((c) => c.x < first!.at - 2 && c.end > first!.at + 2).length < cells.length / 20 ? { at: first!.at, top: Infinity, bottom: -Infinity } : null)
  })
  let page = pages.map((items, n) => joinLabels(rows(items, n, links[n] ?? [], room, splits[n], guides[n]), guides[n]))
  addIconLinks(page[0] ?? [], (links[0] ?? []).slice(0, 50))
  page = dropPageLines(page)
  // Judged over the whole file: page two may have a single heading.
  const flat = styleHeadings(spaceOut(page.flat()))
  const column = (r: Row): 'left' | 'right' | null => {
    const s = splits[r.page]
    return s && r.y < s.top && r.y > s.bottom ? (r.x < s.at ? 'left' : 'right') : null
  }
  // The column with the jobs in it is the one to read first; failing that, the one with more to say.
  const weight = (side: 'left' | 'right'): number => flat.reduce((n, r) => (column(r) === side ? n + (isHeading(r) && headingKind(r.text)?.[0] === 'experience' ? 1e6 : r.text.length) : n), 0)
  const wide = weight('left') > weight('right') ? 'left' : 'right'
  const lay = (part: Row[]): Row[] => markBullets(readingOrder(placeDates(sideCells(part))))
  const main: Row[] = []
  const side: Row[] = []
  const head: Row[] = []
  for (let n = 0; n < pages.length; n++) {
    const all = flat.filter((r) => r.page === n)
    const s = splits[n]
    const outside = all.filter((r) => !column(r))
    main.push(...lay(outside.filter((r) => !s || r.y >= s.top)), ...lay(all.filter((r) => column(r) === wide)))
    const beside = lay(all.filter((r) => column(r) && column(r) !== wide))
    // On page one, what stands above the side column's first heading goes with the name.
    if (!n) head.push(...beside.splice(0, Math.max(0, beside.findIndex(isHeading))))
    side.push(...beside)
    const below = s ? outside.filter((r) => r.y <= s.bottom) : []
    // A side column that ends above other text isn't one that runs down the page.
    if (below.length) main.push(...side.splice(0), ...lay(below))
  }
  head.unshift(...main.splice(0, Math.max(0, main.findIndex(isHeading))))
  const [top, body, rest] = [joinWraps(nameFirst(head), [...head, ...main]), joinWraps(main).map(markWhole), joinWraps(side).map(markWhole)]
  if (rest.some((r) => /linkedin\.com\/in\/\S+ \(LinkedIn\)|^\(LinkedIn\)/i.test(r.text))) fromLinkedIn(body, rest)
  return [...top, ...body, ...rest].map((r) => r.text).join('\n')
}

/** The name is set largest. Whatever was drawn before it, it comes first. */
function nameFirst(head: Row[]): Row[] {
  if (!head.length) return head
  const big = biggest(head)
  const others = head.filter((r) => r !== big)
  const i = head.indexOf(big)
  // "OLIVIA" on one line and "MARSDEN" on the next.
  const next = head[i + 1]
  const two = next && !/\s/.test(big.text.replace(NOT_HEADING, '').trim()) && next.text.split(' ').length < 3 && Math.abs(next.size - big.size) < big.size * 0.05 && big.y - next.y < big.size * 1.8 && /^[\p{L} .'’\u2060-]+$/u.test(next.text)
  if (!two && big.size < most(others, (r) => r.size) * 1.1) return head
  const name = two ? { ...big, text: `${big.text.replace(NOT_HEADING, '')} ${next.text}` } : big
  return [name, ...head.slice(i + (two ? 2 : 1)), ...head.slice(0, i)]
}

/** Lines that read as roles: some unbulleted, dated header lines, each followed by bullets. */
function looksLikeEntries(ls: string[], title = ''): boolean {
  const bullet = ls.map((l) => BULLET.test(l))
  const dated = ls.map((l) => DATE.test(l))
  // A header line is short, unless its date stands apart on the right.
  const header = (i: number): boolean => i < ls.length && !bullet[i] && (ls[i].length < 90 || (ls[i].length < 200 && ls[i].includes('\t')))
  if (
    ls.some(
      (_, i) =>
        header(i) &&
        ((dated[i] && bullet[i + 1]) ||
          (header(i + 1) && dated[i + 1] && bullet[i + 2]) ||
          // The dates first, then the organisation, then what was done there.
          (dated[i] && header(i + 1) && !dated[i + 1] && (bullet[i + 2] || (header(i + 2) && !dated[i + 2] && bullet[i + 3] && !/\p{L}{3}/u.test(ls[i].split('\t')[0].replace(DATE, ''))))))
    )
  )
    return true
  // "Feed the Town, Volunteer" over what was done there, with no dates.
  const plain = ls.filter((_, i) => !bullet[i])
  if (plain.length && !bullet[0] && bullet[ls.length - 1] && plain.length <= bullet.length - plain.length && plain.every((l) => l.length < 90 && /^\p{Lu}/u.test(l) && !/[.:;,]$/.test(l))) return true
  // Clubs and volunteering, a line each with the dates on the right.
  const onRight = ls.filter((l, i) => dated[i] && l.includes('\t') && !/\p{L}{3}/u.test(l.slice(l.lastIndexOf('\t')).replace(DATE, '')))
  return ROLES_IN.test(title) && !bullet.includes(true) && ls.length <= 2 * onRight.length && ls.every((l) => l.length < 200)
}
const ROLES_IN = /volunteer|leadership|involvement|activit|organi[sz]ation|membership|affiliation|community|service|athletic|experience|clubs?\b|societ|military/i

/** A date range wrapped in a narrow column ("Jan 2021 – Feb" / "2023") back on one line. */
function joinWrappedDates(lines: string[]): string[] {
  const out: string[] = []
  const open = new RegExp(`(?:[-–—]|\\bto|[-–—]\\s*${MONTH})\\s*$`, 'i')
  const close = new RegExp(`^(?:(?:${MONTH}\\s*)?(?:19|20)\\d{2}|present|current|now|today)\\b`, 'i')
  for (const l of lines) {
    const prev = out[out.length - 1]
    if (prev !== undefined && open.test(prev) && DATE.test(prev) && close.test(l) && prev.length < 40) out[out.length - 1] = `${prev} ${l}`
    else out.push(l)
  }
  return out
}

/** Rows of tabs or spaces that push a date to the right are one gap. */
const tidy = (l: string): string => l.replace(/\f/g, '').trim().replace(/\s+/g, (gap) => (gap.includes('\t') || gap.length > 3 ? '\t' : gap))

const BETWEEN = /\s*[|│•·∙●▪◆⋅\t]\s*/

/** "Software: Excel, Word," and "Access" on the next line: one row that did not fit. */
const joinRows = (ls: string[]): string[] =>
  ls.reduce<string[]>((out, l) => {
    const prev = out[out.length - 1]
    if (prev?.includes(':') && prev.length > 60 && !prev.endsWith(NOT_HEADING) && !l.includes(':') && !BULLET.test(l)) out[out.length - 1] = `${prev} ${l}`
    else out.push(l)
    return out
  }, [])

const LEVEL = /^\(?(?:basic|beginner|elementary|intermediate|advanced|expert|proficient|fluent|native|conversational|working|professional|bilingual|mother tongue|limited|\d+\+? ?(?:years|yrs)|[abc][12]\b)/i

function skillRows(ls: string[], wrapped: boolean): { label: string; value: string }[] {
  const lines = (wrapped ? joinRows(ls) : ls).map((l) => l.replace(BULLET, ''))
  const cells = lines.map((l) => l.split('\t').map(clean).filter(Boolean)).filter((c) => c.length)
  // One skill to a line or a cell, as web builders set them: a single row, comma separated.
  const all = cells.flat()
  if (all.length >= 3 && all.every((v) => !/[,:]/.test(v) && v.split(' ').length <= 4) && !cells.some((c) => c.length === 2 && LEVEL.test(c[1]))) return [{ label: '', value: all.join(', ') }]
  const rows = cells.flatMap((c) => {
    // "Software<tab>SAS, R": the left says what the right lists.
    if (c.length === 2 && !/[,:]/.test(c[0]) && c[0].split(' ').length <= 4 && (/[,:]/.test(c[1]) || c[1].split(' ').length > 4 || LEVEL.test(c[1]))) return [{ label: c[0], value: c[1] }]
    return (c.length > 1 && c.every((v) => v.includes(':')) ? c : [c.join(c[0].endsWith(':') ? ' ' : ', ')]).map((v) => {
      const at = v.indexOf(':')
      return at < 0 ? { label: '', value: v } : { label: clean(v.slice(0, at)), value: clean(v.slice(at + 1)) }
    })
  })
  // Labels set in their own column come out on a line of their own:
  // "Languages" then "Python, SQL". Pair them back up.
  const isLabel = (r: { label: string; value: string }): boolean => !r.label && r.value.split(' ').length <= 3 && !r.value.includes(',')
  const under = new Set<{ label: string; value: string }>()
  const paired = rows.filter((row, i) => {
    const next = rows[i + 1]
    if (!isLabel(row) || !next || next.label || isLabel(next)) return true
    next.label = row.value
    under.add(next)
    return false
  })
  if (!wrapped || under.size < 2) return paired
  // Where each one has its label above it, a line without one is the rest of the line before.
  return paired.reduce<typeof rows>((out, row) => {
    const prev = out[out.length - 1]
    if (prev && !row.label && under.has(prev)) prev.value += ` ${row.value}`
    else out.push(row)
    return out
  }, [])
}

/** What stands between items set one after the other: "Hydrology | Building Design | GIS". */
const BESIDE = /\s+[|•·●▪]\s+/

/** The items of a plain list. What stands on the right follows a comma, unless it is an item of its own. */
function listItems(ls: string[], wrapped: boolean): string[] {
  const whole: string[] = []
  for (const l of ls) {
    const prev = whole[whole.length - 1] ?? ''
    const goesOn = (BULLET.test(prev) && !/[.!?\u2060]$/.test(prev)) || (BESIDE.test(prev) && /^\p{Ll}/u.test(l))
    if (wrapped && goesOn && !BULLET.test(l)) whole[whole.length - 1] = `${prev} ${l}`
    else whole.push(l)
  }
  // A section set in rows holds an item between every two marks. Two in a row may be a thing and
  // where it was, and one row among longer items ("ACLS · BLS · PALS") is best left as it is.
  const rows = whole.map((l) => l.replace(BULLET, '').replaceAll('\t', ' ').split(BESIDE).map(clean).filter(Boolean))
  const apart = (r: string[]): boolean => !r.some((p) => p.length > 90 || EMAIL.test(p) || PHONE.test(p) || DATE.test(p))
  // Once the first row holds three, the ones it went on in may hold fewer.
  if (rows.length && rows[0].length > 2 && rows.every((r, i) => (r.length > 1 || i === rows.length - 1) && apart(r))) return rows.flat()
  // "Chevron Scholarship, October 2018 | Dean's List, Fall 2019": each with a date of its own.
  if (rows.length && rows[0].length > 1 && rows.flat().every((p) => p.length <= 90 && DATE.test(p) && /\p{L}{3}/u.test(p.replace(DATE, '')))) return rows.flat()
  return whole.flatMap((l) => {
    const cells = l.replace(BULLET, '').split('\t').map(clean).filter(Boolean)
    const own = cells.length > 1 && cells.every((c) => DATE.test(c) && /\p{L}{3}/u.test(c.replace(DATE, '')))
    return own || !cells.length ? cells : [cells.reduce((a, b) => a + (/[:,;–—-]$/.test(a) ? ' ' : ', ') + b)]
  })
}

const LONGEST = 3000

/** Text files and old Word resumes break lines by hand at the edge of the page: puts those back together. */
function unwrap(lines: string[]): string[] {
  const out: string[] = []
  const indent = (l: string): number => l.length - l.trimStart().length
  const gap = /\t|\s{4}/
  // How the paragraph at hand began, and its last line.
  let first = ''
  let above = ''
  for (const l of lines) {
    const line = l.trim()
    const word = line.split(/\s/)[0].slice(0, 200)
    const under = BULLET.test(first.trim()) && indent(l) > indent(first)
    const midSentence = /^\p{Ll}/u.test(line) && !/^\p{Ll}/u.test(first.trim()) && !/[.!?:;|]$/.test(above) && !/^\p{Ll}+\p{Lu}/u.test(word) && !EMAIL.test(word) && !word.match(URL)
    // A line only runs on when the one above it is full. A wide gap sets a date on the right.
    if (line && (under || midSentence) && (out[out.length - 1]?.length ?? 0) < LONGEST && above.length > 45 && above.length < 130 && !BULLET.test(line) && !gap.test(line) && !gap.test(above.trim().replace(BULLET, ''))) out[out.length - 1] += `${/\p{L}-$/u.test(above) ? '' : ' '}${line}`
    else {
      out.push(l)
      first = l
    }
    above = l.trimEnd()
  }
  return out
}

/** Words a heading starts with when it takes two lines in a narrow column. */
const HALF = /^(?:professional|work|employment|career|related|relevant|clinical|teaching|research|technical|computer|volunteer|community|leadership|additional|other|key|core|educational|academic|military|[\p{L} ]+(?: &| and|\/))$/iu

/** Old Word resumes, and tables with the headings in their left cells: "EDUCATION:<tab>Master of Science" as two lines. */
function sideHeadings(lines: string[]): string[] {
  const caps = (l: string): boolean => l === l.toUpperCase()
  const split = (l: string): [string, string] => (l.includes('\t') ? [l.slice(0, l.indexOf('\t')), l.slice(l.indexOf('\t') + 1)] : [l, ''])
  const known = lines.map(split).filter(([h]) => headingKind(h, false))
  const beside = known.filter(([, rest]) => rest)
  const alone = known.filter(([, rest]) => !rest)
  // "Languages<tab>Spanish" may be a row of the skills. Not where the jobs or the schools are set that way too.
  const all = beside.length > Math.max(1, alone.length) && beside.some(([h]) => /^(?:experience|education)$/.test(headingKind(h, false)![0]))
  const inCaps = known.some(([h]) => caps(h))
  if (!beside.length || (!all && !(inCaps && alone.every(([h]) => caps(h))))) return lines
  const out: string[] = []
  let inSkills = false
  for (const l of lines) {
    const [head, rest] = split(l)
    const generic = all && head.endsWith(':')
    // "CLINICAL" on the line above "EXPERIENCE:", with or without text of its own on the right.
    const [over, right] = split(out[out.length - 1] ?? '')
    const two = HALF.test(over) ? headingKind(`${over} ${head}`, generic) : null
    const kind = !inCaps || caps(head) ? two ?? headingKind(head, generic) : null
    if (kind && !rest) inSkills = kind[0] === 'skills'
    // "COMMUNITY SERVICE<tab>2019 – 2020" is an entry, unless every heading has its text beside it.
    if (!kind || !rest || (!all && (inSkills || !/\p{L}/u.test(rest.replace(DATE, ''))))) {
      out.push(l)
      continue
    }
    inSkills = false
    if (two) out.pop()
    out.push(...[two ? `${over} ${head}` : head, two ? right : '', rest].filter(Boolean))
  }
  return out
}

/** `wrapped`: long lines are broken to fit a page, as in a PDF. Word text has whole paragraphs. */
export function parseResumeText(input: string, wrapped = true): ResumeData {
  // No resume runs this long, nor does a line in one; a file made to stall the import might.
  const given = input.slice(0, 500_000).split(/\r?\n/).flatMap((l) => (l.length > LONGEST ? l.match(new RegExp(`.{1,${LONGEST}}`, 'gsu'))! : [l]))
  const tidied = joinWrappedDates((wrapped ? given : unwrap(given)).map(tidy).filter((l) => l && !RULE.test(l)))
  const lines = wrapped ? tidied.flatMap((l, i) => (i ? splitHeading(l) : [l])) : sideHeadings(tidied)
  const found = lines.findIndex((l, i) => i > 0 && headingKind(l, false))
  const firstHeading = found < 0 ? Math.min(lines.length, 6) : found
  const top = lines.slice(0, firstHeading)
  // Advice at the top of a Word template is not a name, nor are the contact details above one:
  // that is the first short line in capitals or Title Case.
  const opening = top[0]?.replace(EMAIL, '').replace(PHONE, '').split(BETWEEN).map(clean).find(Boolean) ?? ''
  if (STREET.test(opening) || isPlace(opening) || !/\p{L}{2}/u.test(opening) || (top[0]?.length > 60 && /[.!?:]$/.test(clean(top[0])))) {
    const at = top.findIndex((l) => /^(?:\p{Lu}[\p{L}.'’-]*(?: |$)){2,4}$/u.test(clean(l)))
    if (at > 0) top.unshift(...top.splice(at, 1))
  }
  // Contact details with a heading of their own (a side column) belong with the ones at the top.
  const contactAt = lines.findIndex((l) => headingKind(l, false)?.[0] === 'contact')
  const contactEnd = contactAt < 0 ? -1 : lines.findIndex((l, i) => i > contactAt && headingKind(l))
  const contactLines = contactAt < 0 ? [] : lines.slice(contactAt + 1, contactEnd < 0 ? undefined : contactEnd)
  const topText = unmarked([...top, ...contactLines].join(' | '))

  // An email's domain is not a website.
  const urls = [...new Set(topText.replace(new RegExp(EMAIL, 'g'), ' ').match(URL) ?? [])]
  const email = topText.match(EMAIL)?.[0] ?? ''
  const phone = clean(topText.replace(EMAIL, ' ').match(PHONE)?.[0] ?? '')
  let name = clean(top[0]?.replace(EMAIL, '').replace(PHONE, '').split(BETWEEN)[0] ?? '')
  const second = clean(top[1] ?? '')
  // "San Luis Obispo • 93405" and "linkedin.com/in/ana" are not what someone does.
  const details = STREET.test(second) || /\b\d{5}(?:-\d{4})?$/.test(second) || EMAIL.test(second) || PHONE.test(second) || isArea(second) || !/\p{L}/u.test(second.replace(URL, ''))
  // LinkedIn headlines run long: "Operations Manager | Supply Chain | Lean Six Sigma", with the town below.
  const short = second.length < 80 || (second.length < 240 && second.includes(' | ') && isArea(clean(top[2] ?? '')))
  let headline = !details && short && !/[.!?]$/.test(second) ? second : ''
  const words = name.split(' ')
  if (words.length > 4 && !headline && !/,/.test(name)) {
    headline = words.slice(2).join(' ')
    name = words.slice(0, 2).join(' ')
  }
  const parts = topText.split(BETWEEN).map(clean)
  const street = parts.find((p) => STREET.test(p)) ?? ''
  const zip = parts.findIndex((p) => /^\d{5}(?:-\d{4})?$/.test(p))
  const town = zip > 0 && CITY.test(parts[zip - 1]) && parts[zip - 1] !== name ? `${parts[zip - 1]} ${parts[zip]}` : undefined
  const place = parts
    .map((p) => p.replace(STREET, '').replace(/^,\s*/, ''))
    .find((p) => (/^\p{Lu}[\p{L} .'’-]+,\s*(?:\p{Lu}[\p{L} .]+(?:\s\d{5}(?:-\d{4})?)?|\d{5})$/u.test(p) || isArea(p)) && !EMAIL.test(p) && p !== headline && p !== name) ?? town
  const location = street && place && !street.endsWith(place) ? `${street}, ${place}` : street || place || ''
  // Sentences under the name with no heading: a summary. Better there than lost.
  const loose = top.slice(1).filter((l, i) => !STREET.test(l) && !(town && l.includes(parts[zip])) && !(i === 0 && headline) && !EMAIL.test(l) && !PHONE.test(l) && !(l.match(URL) && l.length < 90) && clean(l) !== place && clean(l) !== name)

  const sections: Section[] = loose.join(' ').length > 40 ? [{ id: newId(), kind: 'text', title: 'Summary', body: clean(loose.join(' ')) }] : []
  let current: { kind: Kind; title: string; lines: string[]; heading?: string } | null = null
  const headings: string[] = []
  const guesses: Guess[] = []
  const push = (): void => {
    if (!current || !current.lines.length) return
    const { kind, title, lines: ls } = current
    if (kind === 'contact') return
    headings[sections.length] = current.heading ?? title
    if (kind === 'summary' && ls.filter((l) => BULLET.test(l)).length < 2) sections.push({ id: newId(), kind: 'text', title, body: clean(ls.map((l) => l.replace(BULLET, '')).join(' ')) })
    else if (kind === 'skills') sections.push({ id: newId(), kind: 'skills', title, items: skillRows(ls, wrapped).map((r) => ({ id: newId(), ...r })) })
    // Leadership or Volunteering set as roles (a dated header over bullets) stay entries.
    else if (kind === 'summary' || (kind === 'list' && !looksLikeEntries(ls, title)) || (kind === 'experience' && !ls.some((l) => BULLET.test(l) || DATE.test(l) || /[.!]$/.test(l)))) sections.push({ id: newId(), kind: 'list', title, items: listItems(ls, wrapped).map((text) => ({ id: newId(), text })) })
    else sections.push({ id: newId(), kind: 'entries', title, items: entries(ls, wrapped, kind, guesses) })
  }
  // Headings keep one style through a resume. Once they are in capitals, a
  // Title Case "Languages" is a skill label, not a new section.
  // With no heading anywhere, the rest still has to land somewhere it can be seen.
  if (found < 0 && lines.length > top.length) {
    const rest = lines.slice(top.length)
    current = looksLikeEntries(rest) ? { kind: 'experience', title: 'Experience', lines: [] } : { kind: 'list', title: 'Imported text', lines: [] }
  }
  let capsHeadings: boolean | null = null
  const caps = (l: string): boolean => l === l.toUpperCase() && /[A-Z]/.test(l)
  for (const line of lines.slice(top.length)) {
    const again = line.length < 80 && CONTINUED.test(line) && headingKind(line.replace(CONTINUED, ''))
    if (again && again[0] === current?.kind) continue
    const l = again ? line.replace(CONTINUED, '') : line
    const h = capsHeadings && !caps(l) ? null : headingKind(l)
    if (h) {
      capsHeadings ??= caps(l)
      push()
      current = { kind: h[0], title: h[1], lines: [], heading: headingTitle(clean(l.replace(/[:|]+$/, ''))) }
    } else current?.lines.push(l)
  }
  push()
  settle(guesses)
  // "Relevant Experience" and "Additional Experience" would both be "Experience": keep their own names.
  const titles = sections.map((s) => s.title)
  sections.slice(0, 100).forEach((s, i) => {
    if (headings[i] && sections.some((o) => o !== s && o.title.toLowerCase().includes(s.title.toLowerCase()))) titles[i] = headings[i]
  })
  sections.forEach((s, i) => (s.title = titles[i]))

  return {
    basics: {
      name,
      headline,
      email,
      phone,
      location,
      links: urls.slice(0, 4).map((u) => ({ id: newId(), label: linkLabel(u), url: u.startsWith('http') ? u : `https://${u}` }))
    },
    sections
  }
}

const str = { type: 'string' } as const
const obj = (properties: Record<string, unknown>) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false })

export function aiParseSchema(): Record<string, unknown> {
  const entry = obj({ title: str, subtitle: str, date: str, location: str, url: str, bullets: { type: 'array', items: str } })
  return obj({
    basics: obj({ name: str, headline: str, email: str, phone: str, location: str, links: { type: 'array', items: obj({ label: str, url: str }) } }),
    sections: {
      type: 'array',
      items: obj({
        title: str,
        kind: { type: 'string', enum: ['text', 'entries', 'skills', 'list'] },
        body: str,
        entries: { type: 'array', items: entry },
        skills: { type: 'array', items: obj({ label: str, value: str }) },
        items: { type: 'array', items: str }
      })
    }
  })
}

export const AI_PARSE_SYSTEM =
  'You convert resume text into structured JSON. Copy wording exactly: never rewrite, summarize, improve or invent anything. Keep every bullet. Put dates as written. Use "entries" for jobs, education and projects (title = role/degree/project, subtitle = organisation or tech), "skills" for label: value rows, "list" for simple items, "text" for a summary paragraph. Fill unused fields with empty strings or empty arrays. <email>, <phone> and <street> stand for details that were left out: copy them as they are, each into the field it belongs in.'

interface AiParsed {
  basics: { name: string; headline: string; email: string; phone: string; location: string; links: { label: string; url: string }[] }
  sections: { title: string; kind: 'text' | 'entries' | 'skills' | 'list'; body: string; entries: Omit<Entry, 'id' | 'urlLabel'>[]; skills: { label: string; value: string }[]; items: string[] }[]
}

export function fromAiParse(p: AiParsed): ResumeData {
  return {
    basics: { ...p.basics, links: (p.basics.links ?? []).map((l) => ({ id: newId(), ...l })) },
    sections: (p.sections ?? []).map((s): Section => {
      if (s.kind === 'text') return { id: newId(), kind: 'text', title: s.title, body: s.body }
      if (s.kind === 'skills') return { id: newId(), kind: 'skills', title: s.title, items: s.skills.map((r) => ({ id: newId(), ...r })) }
      if (s.kind === 'list') return { id: newId(), kind: 'list', title: s.title, items: s.items.map((text) => ({ id: newId(), text })) }
      return { id: newId(), kind: 'entries', title: s.title, items: s.entries.map((e) => ({ id: newId(), ...e, urlLabel: e.url.replace(/^https?:\/\/(www\.)?/, '') })) }
    })
  }
}

/** What the AI gets to sort a resume: its text, with placeholders for the email, the phone and the
 *  street. `read` turns the answer into a resume with the real ones back in their places. */
export function aiImport(text: string, found: ResumeData['basics']): { prompt: string; read(p: AiParsed): ResumeData } {
  const { text: sent, restore } = redactContacts(unmarked(text), [found.email, found.phone], streetOf(found.location))
  const back = <T>(v: T): T =>
    (typeof v === 'string' ? restore(v) : Array.isArray(v) ? v.map(back) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, back(x)])) : v) as T
  return {
    prompt: `Resume text:\n\n${sent}`,
    read(p) {
      const made = back(fromAiParse(p))
      return { ...made, basics: { ...made.basics, email: made.basics.email || found.email, phone: made.basics.phone || found.phone } }
    }
  }
}

const tokens = (s: string): string[] => (s.toLowerCase().normalize('NFKC').match(/[\p{L}\p{N}][\p{L}\p{N}'’+#.-]*[\p{L}\p{N}+#]|[\p{L}\p{N}]/gu) ?? []).filter((w) => w.length > 2)

// Headings and link labels may be renamed (Profile → Summary); only content must survive.
const LABELS = new Set(
  'career objective executive employment technologies stack personal details information profile summary about contact selected technical professional relevant key core experience employment work history education skills projects certifications awards honors publications languages interests links portfolio website github linkedin https http www'.split(' ')
)

function contentText(d: ResumeData): string {
  const b = d.basics
  const parts = [b.name, b.headline, b.email, b.phone, b.location, ...b.links.map((l) => l.url)]
  for (const s of d.sections) {
    parts.push(s.title)
    if (s.kind === 'text') parts.push(s.body)
    if (s.kind === 'entries') for (const e of s.items) parts.push(e.title, e.subtitle, e.date, e.location, e.url, ...e.bullets)
    if (s.kind === 'skills') for (const r of s.items) parts.push(r.label, r.value)
    if (s.kind === 'list') for (const l of s.items) parts.push(l.text)
  }
  return parts.join('\n')
}

/** Words the AI cleanup dropped from the source, or added that were never in it.
 *  The prompt asks for exact copying; this checks it did. */
export function importDrift(source: string, data: ResumeData): { missing: string[]; added: string[]; ok: boolean } {
  const words = (t: string): Set<string> => new Set(tokens(t).filter((w) => !LABELS.has(w)))
  const inSource = words(source)
  const inOut = words(contentText(data))
  const missing = [...inSource].filter((w) => !inOut.has(w))
  const added = [...inOut].filter((w) => !inSource.has(w))
  // A few strays are normal (a word split across lines, a heading the AI named).
  const limit = Math.max(3, inSource.size * 0.03)
  return { missing, added, ok: missing.length <= limit && added.length <= limit }
}
