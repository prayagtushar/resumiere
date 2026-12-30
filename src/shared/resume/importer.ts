import type { Entry, ResumeData, Section } from './types'
import { STREET, streetOf } from './address'
import { evenDash } from './alike'
import { CITIES } from './cities'
import { redactContacts } from './redact'
import { COUNTRIES, STATES } from './regions'
import { opensWithAction } from './score'
import { newId } from './types'

type Kind = 'summary' | 'experience' | 'education' | 'projects' | 'skills' | 'list' | 'contact'

const HEADINGS: [RegExp, Kind, string][] = [
  [/^summary of qualifications$|^qualifications? summary$|^highlights? of qualifications$|^(?:professional |personal )?(?:bio|biography|introduction)$|^(?:career|professional) (?:goals?|focus)$/i, 'summary', ''],
  [/^(?:(?:personal|professional|career|executive|employment|job|resume|profile|brief) )?(?:summary|profile|objective|statement|overview|about(?: me)?)$|^summary statement$/i, 'summary', 'Summary'],
  [/^summary of skills$|^skills summary$/i, 'list', ''],
  [/^(contact|contact (me|info|information|details)|personal (details?|info|information|data|particulars|dossier|vitae|bio[ -]?data)|bio[ -]?data|get in touch)$/i, 'contact', 'Contact'],
  [/^declaration$|^(?:career|professional|profile|executive) (?:synopsis|snapshot)$/i, 'summary', ''],
  [/^research interests$/i, 'summary', 'Research Interests'],
  [/^(academic |faculty |research )?appointments$|^(?:student )?teaching( experience)?$|^research experience$|^clinical (?:rotations|placements)$|^clinicals$|^practicums?$/i, 'experience', ''],
  [/^(?:(?:work|professional|relevant|related|career|other|additional|previous|prior|past|recent|current|selected|earlier|job) )*(?:experiences?|employment(?: history| experience| record)?|(?:work|career|job|professional) history|internships?|externships?)$/i, 'experience', 'Experience'],
  [/^work(?:ing)? exp\.?$|^experience (?:details|summary|profile)$|^employment (?:record|profile)$|^positions held$|^organi[sz]ational (?:experience|history|details)$|^career (?:progression|path|graph)$|^earl(?:y|ier) career$|^(?:employment|work|job) details$|^professional journey$|^employment (?:chronology|summary)$/i, 'experience', ''],
  [/^education(\s*(and\b|&|\/).*)?$|^academics?$|^(?:academic|education(?:al)?|scholastic) (?:background|history|qualifications?|credentials|record)$|^(?:formal|higher|secondary|graduate|undergraduate|post-?graduate|additional|other|professional) education$|^schooling$|^(?:academic|educational?) (?:profile|details|attainments?|information|records?|summary)$|^(?:(?:professional|technical|academic|educational?|general|other) (?:&|and) )?(?:academic|educational?|technical|professional) qualifications?$|^scholastics$|^(?:institutions|schools) attended(?: with dates)?$|^qualifications obtained(?: with dates)?$/i, 'education', 'Education'],
  [/^(relevant|technical|research|class|course|recent|current|notable|featured|student|independent|professional|other|additional|school|university|team|group|design|engineering|software|freelance|senior|capstone|major|minor|mini|live|industrial|final[- ]year) projects$|^(?:senior|capstone|major|minor|mini|final[- ]year|academic) project$|^projects? (?:work|details|undertaken|handled|executed|completed|done|profile|summary|experience)$|^details of (?:the )?projects?$/i, 'projects', ''],
  [/^(personal |selected |side |academic |key )?projects?$|^open[ -]source( contributions)?$/i, 'projects', 'Projects'],
  [/^(technical |core |key |professional |relevant |hard |soft |top |related |computer |software |it |other |additional |transferable |general )?skills?(\s*(and\b|&|\/).*)?$|^technologies$|^tech(nical)? stack$|^tools$/i, 'skills', 'Skills'],
  [/^(?:language|digital|clinical|culinary|trade|personal|special|speciali[sz]ed|design|programming|lab|laboratory|nursing|medical|job|practical) skills$|^(?:key |technical |core )?skill ?sets?$|^(?:key |core )?skill areas$|^skills? (?:highlights|profile|overview)$/i, 'skills', ''],
  [/^(professional|work|career|employment) background$/i, 'experience', 'Experience'],
  [/^(?:(?:core|key|technical|professional|clinical|computer|software|language|functional|personal) )?(?:competenc(?:ies|e|y)|strengths?|proficienc(?:ies|y)|expertise)$|^areas? of (?:expertise|strengths?|knowledge|speciali[sz]ation|competence|proficiency|focus)$|^(?:technical|computer|software|it) (?:knowledge|summary|literacy|exposure)$|^software (?:known|packages)$|^(?:tools|technologies) known$|^special(?:ties|i[sz]ations)$|^(?:laboratory|lab|research) techniques$/i, 'skills', ''],
  [/^volunteer(ing)? experience$/i, 'list', ''],
  [/^honou?rs-awards$/i, 'list', 'Honors & Awards'],
  [/^(additional|other) (information|details)$|^(?:(?:work|my|current|general) )?availability$/i, 'list', ''],
  [/^(?!.*\bwith\b)(?:[\p{L}'’]+(?:\s*[&/,-]\s*|\s+)){1,6}experiences?$/iu, 'experience', ''],
  [/^(?:(?:relevant|related|selected|academic|student|campus|community|civic|(?:extra|co)[- ]?curricular|professional|leadership|athletic|volunteer|and|&) )*(?:coursework|course work|courses|involvement|organi[sz]ations|associations|activities|memberships|affiliations)$/i, 'list', ''],
  [/^(certifications?|certificates?|licen[sc]es?|awards?( (and|&) honou?rs)?|honou?rs|achievements|publications|talks|languages|interests|activities|volunteer(ing)?( experience)?|leadership|extra[- ]?curriculars?|(career |key |selected |professional )?(highlights|accomplishments|achievements)|volunteer work|hobbies|training|professional development|community( involvement| service)?|courses|coursework|(invited )?talks|speaking( (and|&) .*)?|presentations|grants( (and|&) awards)?|(selected )?publications|service|patents|memberships|affiliations|assessments|references)$/i, 'list', ''],
  // Less common ones, still clear enough on a line of their own.
  [/^licensure$|^credentials$|^(?:professional|board|technical|clinical|industry|other|additional|current|relevant) (?:certifications|certificates|licen[sc]es|licensure|credentials)$|^security clearances?$/i, 'list', ''],
  [/^recognitions?$|^accolades$|^(?:notable|major|personal|academic|athletic|significant|professional|additional|other) (?:highlights|accomplishments|achievements|awards|honou?rs|recognition)$|^scholarships$|^fellowships$/i, 'list', ''],
  [/^(?:community|civic|volunteer|public|university|charity|charitable|church|student|campus|school) (?:outreach|engagement|leadership|contributions|participation)$|^(?:volunteer|university|military|public|professional) service$|^(?:charity|community) work$|^volunteer history$|^volunteerism$/i, 'list', ''],
  [/^(?:continuing|further|executive|medical|military) education$|^(?:professional|additional|speciali[sz]ed|military|other|relevant|vocational) training$|^conferences(?: attended)?$|^workshops$|^seminars$|^speaking (?:engagements?|events)$|^study abroad$/i, 'list', ''],
  [/^military (?:background|history|career|record)$|^(?:board|committee) (?:memberships?|appointments|service|positions|roles)$|^committees$|^clinical hours$|^exhibitions$|^thesis$|^dissertation$/i, 'list', ''],
  [/^(?:professional )?registrations?$|^co[- ]?curriculars?$|^(?:areas?|subjects?) of interests?$|^industrial (?:training|visits?|exposure)$|^in-?plant training$|^(?:trainings?|seminars?|workshops?)(?: (?:attended|undertaken))?$|^referees$/i, 'list', ''],
  [/^languages? (?:known|spoken|abilities)$|^linguistic (?:abilities|proficiency|skills)$|^(?:foreign|additional|other) languages$|^(?:personal|other|outside) interests$|^personal (?:qualities|attributes)$|^(?:professional|character|personal) references$|^(?:key |core |professional |additional |other )?qualifications$/i, 'list', '']
]
/** Names that are as often an item of a list, or a word in one: a heading only in capitals. */
const IN_CAPITALS: [RegExp, Kind][] = [
  [/ SKILLS$|^(?:SOFTWARE|KNOWLEDGE|ABILITIES|TECHNICAL|COMPUTERS?)$| (?:PROFICIENC(?:Y|IES)|EXPERTISE|COMPETENC(?:Y|IES))$/, 'skills'],
  [/ PROJECTS$|^CAPSTONE$/, 'projects'],
  [/^(?:DEGREES?|SCHOOLS?)$/, 'education'],
  [/^GOALS?$/, 'summary']
]

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/
const PHONE = /(?<!\d)(?:\(?\+?\d{1,3}\)?[\s.\u2010-\u2013-]?)?\d{5}[\s.\u2010-\u2013-]\d{5}(?!\d)|\(\+\d{1,3}\)(?:[\s.\u2010-\u2013-]?\d{2,5}){2,5}(?!\d)|\+1[\s.\u2010-\u2013-]?\(?\d{3}\)?[\s.\u2010-\u2013-]*\d{3}[\s.\u2010-\u2013-]*\d{4}(?!\d)|\+(?!1[\s.(-])\d{1,3}(?:[\s.\u2010-\u2013-]?\(?\d{1,5}\)?){2,6}(?!\d)|(?<!\d)(?:\+?\d{1,3}[\s.\u2010-\u2012-]?)?\(?\d{2,4}\)?(?:\s?[.\u2010-\u2013-]\s?|\s)?\d{3,4}(?:\s?[.\u2010-\u2013-]\s?|\s)?\d{3,4}/
/** The same with the word that says what it is: "Cell: 404-555-0126". */
const PHONE_AT = new RegExp(`(?:\\b(?:cell(?:phone)?|mob(?:ile)?|(?:tele)?ph(?:one)?|tel|contact|home|work|[cmpth])\\b\\.?(?: ?(?:no|number)\\b\\.?)?\\s*:?\\s*)?(?:${PHONE.source})`, 'gi')
/** "98765 43210 / 91234 56780": two of them, side by side. */
const PHONES = new RegExp(`(?:${PHONE.source})(?:\\s*[/,]\\s*(?:${PHONE.source}))?`)
const MAIL_AT = new RegExp(`(?:\\b(?:e-?)?mail(?: ?(?:id|address))?\\b\\s*:?\\s*)?${EMAIL.source}`, 'i')
// A written-out https address counts whatever it ends in.
/** A line that ends in a phone number or an email is whole. */
const REACH_END = new RegExp(`(?:${PHONE.source}|${EMAIL.source})\\)?$`)
/** Not "B.Tech", "B.Com" or "ASP.NET", which only look like one. */
const URL = /\bhttps?:\/\/[^\s|,()]+|\b(?!(?:[bm]\.(?:tech|com)|(?:asp|ado|vb|ml|ef)\.net|socket\.io)\b)(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|io|dev|org|net|me|app|co|ai|in|xyz|tech|site)(?:\/[^\s|,]*)?/gi
// Whole month names or their abbreviations: "mar[a-z]*" would read "Marketing 2013" as a date.
const MONTH = '\\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|spring|summer|fall|autumn|winter|month)\\b\\.?'
const YEAR = '(?:19\\d{2}|20[\\dX]{2})'
const DAY = '(?:0?[1-9]|[12]\\d|3[01])'
const NTH = `${DAY}(?:st|nd|rd|th)?`
const NUMBER = '(?:0?[1-9]|1[0-2])'
const NAMED = `${MONTH.replace('spring|summer|fall', 'springs?|summers?|falls?')}(?:\\s+(?:semester|term|quarter|session|break)\\b)?`
/** One day, month or year, the ways people write them. `from`: what it can't stand right behind, such as the rest of a phone number. */
const when = (from: string): string => `(?:${[
  // "March 2021", "Summers 2022", "June 15, 2019", "15 June 2019", "Jun-2019"; "20XX" in a template still to be filled in.
  `(?:(?<![\\d.,/])${NTH}\\s+)?${NAMED},?(?:\\s+${NTH},?(?=\\s+${YEAR}))?\\s*-?\\s*${YEAR}\\b`,
  // "Jun ’19", "Jun-19".
  `${NAMED},?(?:\\s*[’']|-)\\d{2}(?!\\d)`,
  // "03/2021", "06/15/2019", "15.06.2019".
  `${from}(?:${DAY}/${DAY}/|${DAY}\\.${DAY}\\.|${DAY}-${DAY}-|${NUMBER}[/.-])${YEAR}\\b`,
  // "2019-06", "2019-06-15".
  `${from}${YEAR}[/.-](?:0[1-9]|1[0-2])(?:[/.-]${DAY})?(?![\\d/])`,
  `\\b(?:Q[1-4]\\s*|(?:early|mid|late)[\\s-]+)?${YEAR}\\b`
].join('|')})`
const WHEN = when('(?<![\\d/.-])')
const TO = '(?:[-\\u2010-\\u2014–]|to|through|thru|until|till)'
const NOW = '(?:(?:(?:till?|until|up\\s?to)\\s+)?(?:the\\s+)?(?:present(?:\\s+day)?|now|today|date)|current(?:ly)?|ongoing|(?:till?\\s+)?to\\s+date)\\b'
/** "06/19 – 08/21", "’19 – ’21": short dates are only plain as a pair. */
const SHORT = `(?<![\\d/.A-Za-z])(?:${NUMBER}/\\d{2}(?![\\d/])|[’']\\d{2}(?![\\ds]))`
// "Expected Graduation: May 2027" is a date, not a title and a date.
const LEAD = '(?:\\b(?:(?:expected|anticipated|projected|estimated)(?:\\s+(?:graduation|completion))?(?:\\s+date)?|graduat(?:ion|ed|ing)(?:\\s+date)?|awarded|class of|since|from)(?:\\s*[:,]|\\s+in)?\\s+)?'
/** "June 2019 – Present (2 yrs 3 mos)". */
const LASTED = '(?:\\s*\\((?:\\d+\\+?\\s*(?:years?|yrs?|months?|mos?|weeks?)\\.?,?\\s*(?:and\\s+)?){1,2}\\))?'
const END = `(?:\\s*${TO}\\s*(?:${when('')}|${NOW})|\\s*[-\\u2010-\\u2014–/]\\s*(?:${YEAR}|\\d{2}(?=\\s*(?:$|[\\t|,;)\\]•·])))\\b)`
// "May - August, 2022": the months of a summer job.
const DATE = new RegExp(`(?:${LEAD}(?:${MONTH}(?:\\s+${NTH})?\\s*[-\\u2010-\\u2014–]\\s*(?=${MONTH}))?${WHEN}${END}?|${SHORT}\\s*${TO}\\s*(?:${SHORT}|${NOW})|\\bclass of [’']\\d{2}\\b)${LASTED}`, 'i')
const ENDS_IN_RANGE = new RegExp(`(?:${WHEN}${END}|${SHORT}\\s*${TO}\\s*(?:${SHORT}|${NOW}))${LASTED}\\)?\\u2060?$`, 'i')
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
/** Ends a line that is a heading, whatever it says: a Word file tells by its styles, or by how the line is set. */
const IS_HEADING = '\u2062'
/** Without those marks, for whoever reads the text as it is. */
export const unmarked = (s: string): string => s.replace(/[\u2060\u2062\u2063]/g, '')

const clean = (s: string): string =>
  unmarked(s)
    .replace(/[\u2010-\u2012]/g, '-')
    .replace(/(^|\s)[\u00C0-\u00FF\u0180-\u024F\u0370-\u04FF\uE000-\uF8FF](?=\s|$|[A-Z0-9+(])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()

/** What may end a heading: "Objective:", "EDUCATION :-". */
const HEADING_MARK = /\s*(?::\s?[-–—]{0,3}|[:|]+)\s*(?=[\u2060\u2063]*$)/
function headingKind(line: string, allowGeneric = true): [Kind, string] | null {
  const sure = line.endsWith(IS_HEADING)
  const l = line.replace(IS_HEADING, '').replace(HEADING_MARK, '').trim()
  const known = l.replace(NOT_HEADING, '').trim()
  if (known.length > 60 || (!sure && (known.length > 50 || /[.@\t]/.test(known))) || DUTIES.test(known)) return null
  // "Skills & Certifications" keeps its second half.
  for (const [re, kind, title] of HEADINGS) if (re.test(known)) return [kind, (!/\s(&|and)\s|\//i.test(known) && title) || headingTitle(known)]
  if (known.length > 40 && !sure) return null
  // "Licenses & Certifications", "Awards and Recognition": a pair counts when one half is known.
  const parts = known.split(/\s*,\s*(?:and|&)?\s*|\s+(?:&|and|or)\s+|\s*[/|]\s*/i)
  if (parts.length > 1 && parts.length < 5 && known.split(/\s+/).length <= parts.length + 3 && /^\p{Lu}/u.test(known) && !jobScore(known)) {
    const kinds = parts.map((h) => HEADINGS.find(([re]) => re.test(h))?.[1] ?? IN_CAPITALS.find(([re]) => re.test(h.toUpperCase()))?.[1])
    const said = kinds.filter(Boolean).length
    // In capitals that aren't the headings', and in a longer list, all of them have to be.
    if (l.endsWith(NOT_HEADING) || known.includes(',') ? said === parts.length : kinds.includes('list') || said === parts.length)
      return [kinds.find((k) => k === 'experience' || k === 'education') ?? (kinds[0] === 'skills' || (/^languages$/i.test(parts[0]) && kinds[1] === 'skills') ? 'skills' : 'list'), headingTitle(known)]
  }
  if (sure && /\p{L}{3}/u.test(known)) return [IN_CAPITALS.find(([re]) => re.test(known.toUpperCase()))?.[1] ?? 'list', headingTitle(known)]
  if (l.endsWith(NOT_HEADING)) return null
  if (allowGeneric && /^[A-Z][A-Z &/+-]{2,}$/.test(l) && l.split(/\s+/).length <= (HEADING_ENDS.test(l) ? 7 : 5) && !jobScore(l)) return [IN_CAPITALS.find(([re]) => re.test(l))?.[1] ?? 'list', titleCase(l)]
  return null
}

/** "EDUCATION (REQUIRED)", "SKILLS [optional]": what is said about the section is not its name. "Internship (Summer 2019)" is a job. */
function withoutNote(line: string): string {
  const [, head = '', note = '', end = ''] = line.match(/^(.{3,45}?)\s*[([]([^()[\]]{2,120})[)\]](:?\u2062?)$/u) ?? []
  const said = /\b(?:required|optional|if (?:applicable|any|relevant|needed)|selected|(?:most )?recent|delete|list|last \d+ years)\b/i.test(note) || (inCapitals(head) && !DATE.test(note))
  return head && said && !CONTINUED.test(line) && headingKind(head, false) ? head + end : line
}

const headingTitle = (l: string): string => (l === l.toUpperCase() || /^\p{Ll}/u.test(l) ? titleCase(l) : l)

/** Two capitals after a comma are a state or a country, but not these. */
const NOT_REGION = /^(?:HR|IT|QA|UX|UI|AI|ML|BI|VP|RN|TV|PC|CS|EE|BS|BA|GM|PM|II|IV|VI)$/
const NOT_CITY = /\b(inc|llc|ltd|co|corp|corporation|company|group|bank|hospital|center|centre|club|association)\b/i
const CITY = /^\p{Lu}[\p{L}.'’-]*(?: (?:\p{Lu}[\p{L}.'’-]*|of|on|de|del|la|do|the)){0,4}$/u

/** Words that begin a town's name: "Fort Walton Beach", "West Atlanta". */
const TOWN_STARTS = /^(?:San|Santa|Los|Las|New|Salt|St\.?|Saint|El|Fort|Ft\.?|Port|Lake|North|South|East|West|Upper|Lower|Mount|Mt\.?|Palm|Rancho|King|Grand|Old|Glen|Point|Big|Downtown|Greater|Metro|City)\b/
const TOWN_ENDS = /\b(?:City|Beach|Springs|Heights|Falls|Hills?|Park|Township|Village|Grove|Valley|Islands?|Harbor|Lakes?|Point|County|Metro|Area|Junction|Estates|Gardens|Mills|Center)$/
/** "Head Start Shoes Philadelphia": where the town starts, if something else stands before it. 0 for a town by itself. */
function townAt(s: string): number {
  const words = s.split(' ')
  if (words.length < 2 || CITIES.has(s) || TOWN_STARTS.test(s)) return 0
  for (const n of [3, 2, 1]) if (words.length > n && CITIES.has(words.slice(-n).join(' '))) return s.length - words.slice(-n).join(' ').length
  return words.length > 2 && !TOWN_ENDS.test(s) && !/ (?:of|on|de|del|la|do|the) /.test(s) ? s.lastIndexOf(' ') + 1 : 0
}
/** "Austin, TX", "Leeds, England, United Kingdom" or "Washington, D.C. 20001". */
const isPlace = (s: string): boolean => {
  if (s.length > 80) return false
  const parts = s.replace(/\s\d{5}(?:-\d{4})?$/, '').split(/,\s*/)
  const end = parts[parts.length - 1]
  const region = COUNTRIES.has(end) || (parts.length === 2 && (STATES.has(end) || (/^[A-Z]{2}$/.test(end) && !NOT_REGION.test(end))))
  // Not of the last part: "CO" is Colorado there, not a company.
  return parts.length > 1 && parts.length < 4 && region && parts.every((p, i) => CITY.test(p) && (i === parts.length - 1 || !NOT_CITY.test(p))) && !SCHOOL.test(parts[0]) && !ROLE.test(parts[0]) && !townAt(parts[0])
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
  const [, before = '', region = ''] = part.match(/^([^,]+)(,\s*[^,]+)$/) ?? []
  const at = townAt(before)
  if (at && isPlace(before.slice(at) + region)) return [before.slice(0, at).trim(), before.slice(at) + region]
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
  /\b(engineer|developer|manager|director|analyst|designer|nurse|consultant|assistant|associate|coordinator|specialist|administrator|architect|scientist|researcher|teacher|tutor|instructor|lecturer|professor|accountant|officer|lead|head of|supervisor|technician|representative|intern|internship|articleship|apprenticeship|editor|writer|producer|chef|cashier|clerk|driver|president|founder|owner|partner|advis[eo]r|trainer|therapist|pharmacist|physician|attorney|lawyer|paralegal|agent|strategist|marketer|recruiter|programmer|operator|mechanic|electrician|executive(?! (?:summary|profile|overview))|coach|counsell?or|lifeguard|receptionist|barista|bartender|wait(?:er|ress)|caregiver|nanny|babysitter|treasurer|secretary|chair(?:man|woman|person)|captain|ambassador|attendant|apprentice|trainee|mentor|planner|buyer|merchandiser|photographer|videographer|journalist|reporter|copywriter|translator|interpreter|librarian|paramedic|dentist|hygienist|veterinarian|auditor|bookkeeper|controller|broker|realtor|underwriter|teller|inspector|estimator|foreman|superintendent|machinist|installer|welder|plumber|carpenter|labou?rer|dispatcher|janitor|custodian|housekeeper|stylist|webmaster|[a-z]*(?:olog|iatr|otom)ist|[a-z]{3,}ician|[a-z]+ographer|[a-z]*therapist|[a-z]{3,}keeper|(?:sales|repair|handy|door|line|journey|drafts|draughts|crafts|wire|post|sea|delivery |service )(?:man|woman|person)|typist|tele-?caller|compounder|scaffolder|groundworker|mobili[sz]er|commis|jockey|cadet|warden|matron|generalist|surgeon|internist|hospitalist|chemist|physicist|economist|practitioner|clinician|midwife|doula|optometrist|orthodontist|chiropractor|banker|adjuster|appraiser|assessor|examiner|investigator|detective|registrar|scheduler|educator|paraprofessional|paraeducator|facilitator|fundraiser|organi[sz]er|canvasser|telemarketer|salesperson|proofreader|transcriptionist|scribe|coder|biller|drafter|animator|assembler|fabricator|millwright|pipefitter|steamfitter|glazier|mason|bricklayer|roofer|rigger|landscaper|gardener|arborist|florist|groomer|butcher|dishwasher|busser|sommelier|caterer|courier|chauffeur|flagger|surveyor|longshoreman|firefighter|deputy|sergeant|lieutenant|barber|hairdresser|hairstylist|seamstress|upholsterer|chaplain|pastor|missionary|solicitor|barrister|freelancer|contractor|entrepreneur|proctor|perfusionist|dietitian|endodontist|detailer|decorator|cleaner|linguist|negotiator|(?:patient|care|nurse|student|career|health) navigator|tour guide)\b/i
/** Words that are a job only where a title has them, at its end: "Team Leader", not "Leader Bank". */
const ROLE_END =
  /(?:^|[\s/-])(?:server|cook|baker|host|hostess|guard|leader|member|volunteer|scout|runner|picker|packer|worker|player|athlete|artist|musician|actor|dancer|fellow|chair|aide|rep|stocker|greeter|usher|referee|umpire|carer|tech|[cv]p|[se]vp|c[efotm]o|rn|lpn|lvn|cna|crna|emt|slp|lcsw|lmft|csr|admin|advocate|liaison|counsel|principal|dean|chief|resident|pilot|steward|valet|porter|maid|sitter|companion|provider|promoter|demonstrator|faculty|mgr|bcba|expert|tester|handler|helper|peon|doctor|in-?charge|(?:shift|store|floor|ward|section|warehouse|plant|unit|branch) in charge|tele caller|(?:cabin|flight|deck|kitchen|film|ground) crew|(?:office|delivery|pantry) boy|office junior|(?:ward|theatre|nursing|senior|junior) sister|(?:cnc|vmc|tool|die|machine) setter|(?:pattern|station|head|post)[- ]?master|research scholar|news ?reader|(?:plant|unit|zonal|regional|city|business|cluster|department|branch|project|team|vertical|category|section|creative|sales|marketing|hr|finance|operations|state|national|area|territory|cent(?:re|er)) head|maker|holder|builder|cutter|grinder|sander|finisher|painter|tailor|fitter|framer|loader|unloader|sorter|mover|trucker|dealer|seller|trader|processor|operative|person|hand|staff|substitute|crewmember|keyholder|scrum master|soldier|medic|corpsman)$/i

/** How surely a phrase names a job: 2 when it starts or ends with one ("Shop Manager", "Director of Sales"),
 *  1 when there is one somewhere in it ("Marketing Internship Program"). */
function jobScore(s: string): 0 | 1 | 2 {
  if (s.length > 160) return 0
  const said = s.replace(/\([^()]*\)/g, ' ').split(',')[0].replace(/\s+(?:I{1,3}|IV|V|\d)\s*$/, '').trim()
  const first = said.split(/\s(?:of|for|to|at|in|on|with|&|and|-|–|—)\s|[/:]/)[0].trim()
  const ends = (t: string): boolean => ROLE_END.test(t) || ROLE.test(t.split(/[\s/-]/).pop() ?? '')
  return ends(first) || ends(said) || /^(?:head of|(?:RN|LPN|LVN|CNA|CRNA|EMT|[PT]GT|PRT|HOD|[AD]GM)(?: |-|$)|chef de )/i.test(said) ? 2 : ROLE.test(s) ? 1 : 0
}
const SCHOOL = /\b(university|college|institute|school|academy|polytechnic|universit\p{L}+|vidyalaya\p{L}*|vidyapeeth\p{L}*|vidya (?:mandir|niketan|bhavan|vihar)|g?hss|matriculation)\b/iu
/** Schools that go by a name without such a word. Only for the education, where "Berkeley" is no town and "MIT" no word. */
const SHORT_SCHOOL = new RegExp(
  `\\b(?:${[
    '(?:Penn|Ohio|Michigan|Florida|Arizona|Iowa|Kansas|Oklahoma|Oregon|Washington|Colorado|Utah|Boise|Fresno|San Diego|San Jose|San Francisco|Sacramento|Long Beach|Sonoma|Chico|Georgia|Louisiana|Mississippi|Alabama|Arkansas|Kent|Ball|Wichita|Weber|Idaho|Montana|North Carolina|NC|South Dakota|North Dakota|Illinois|Indiana|Missouri|Texas|Tennessee|Murray|Morehead|Appalachian|Wayne|Wright|Cleveland|Youngstown|Portland|Norfolk|Morgan|Salem|Grand Valley|Ferris|Minnesota|St\\. Cloud|Winona|Valdosta|Kennesaw|Angelo|Sam Houston|New Mexico|Cal|California) State',
    '(?:Virginia|Georgia|Texas|Louisiana|Michigan|Tennessee|Montana|Arkansas|Florida|Cal) Tech',
    'UC (?:Berkeley|Davis|Irvine|Los Angeles|Merced|Riverside|San Diego|Santa Barbara|Santa Cruz)|UT (?:Austin|Dallas|Arlington)|Cal Poly|Texas A&M|William (?:&|and) Mary',
    'Johns Hopkins|Carnegie Mellon|Notre Dame|Wake Forest|Caltech|Purdue|Rutgers|Drexel|Gonzaga|Vanderbilt|Baylor|Clemson|Dartmouth|Yale|Harvard|Princeton|Stanford|Cornell|Columbia|Berkeley|Duke|Tufts|Emory|Temple|Villanova|Oxford|Cambridge',
    'MIT|UCLA|USC|NYU|UNC|UVA|LSU|BYU|SMU|TCU|UCSD|UCSB|UCF|USF|FSU|FIU|FAU|ASU|OSU|PSU|MSU|UMass|UConn|SUNY(?: \\w+)?|CUNY(?: \\w+)?|UNLV|UTSA|UTEP|VCU|WVU|RIT|RPI|WPI|NJIT|LSE|UCL|RMIT|UNSW|UBC|TAFE(?: \\w+)?|I?IIT|NIT|IIM|BITS|JNTU\\w*|VTU|IGNOU|AIIMS|XLRI|BHU|JNU'
  ].join('|')})\\b`,
  'i'
)
const isSchool = (s: string): boolean => SCHOOL.test(s) || SHORT_SCHOOL.test(s)

/** What a degree came with: a line under it, not another degree or school. */
const DETAIL =
  /^(?:(?:with|scored|secured|obtained|securing) |aggregate(?: of)?:? )*\d{1,3}(?:\.\d+)? ?%(?: (?:marks|aggregate))?$|^(?:S?C?G\.?P\.?A|CPI|SPI|percentage|percent|marks|aggregate|score)\b\.?(?:\/\w+)?\s*[:–-]?\s*[\d.]+|^(?:(?:with|scored|secured|obtained|securing) )?(?:an? )?(?:\d{1,2}(?:\.\d+)? ?(?:\/ ?10 ?)?(?:S?C?G\.?P\.?A|CPI)\b|(?:S?C?G\.?P\.?A|CPI)\b\.? (?:of )?\d)|^(?:with )?(?:first|second) (?:class|division)\b|^(?:with )?distinction$|^\(?(?:[a-z]+ ){0,2}G\.?P\.?A\b|^[\d./]+ G\.?P\.?A\b|^(?:dean|president|provost|chancellor)[’']?s?[’']? list|^(?:summa|magna|cum) |^(?:minors?|majors?|concentrations?|emphasis|speciali[sz]ation)(?: in |, )|^(?:honou?rs|awards?|scholarships?|minors?|majors?|(?:double )?concentrations?|speciali[sz]ation|emphasis|thesis|dissertation|activities|(?:relevant |related |selected )?(?:coursework|courses))\b[^:]{0,20}:|^(?:relevant|related|selected) [a-z/ ]{0,30}(?:coursework|courses):?$|^(?:[\w’'.-]+ ){1,4}(?:scholarship|scholar)\b/i
const MARKED = /^(?:with|scored|secured|obtained|securing) (?:an? )?(?=\d|S?C?G\.?P\.?A|CPI|first|second)/i
/** A year at school, as the name of a certificate: "X", "12th", "Class XII", "10th Standard". */
const CLASS = /^(?:(?:class|std\.?|standard|grade)\s*)?(?:X|XI|XII|10|11|12)(?:th)?(?:\s*(?:class|std\.?|standard|grade|board))?$/i
/** "Supervisor: Jane Doe, 555-0100": said of the job above it. */
const SAID_OF =
  /^(?:(?:[a-z]+ ){0,2}(?:supervisors?|preceptors?|advis[eo]rs?|mentors?|instructors?|investigators?|chair)|report(?:ed|s|ing) to|reasons? for leaving|(?:hours|hrs)(?: per week| worked)?|(?:starting |ending |final )?(?:salary|wage|pay)(?: grade| rate)?|grade(?: level)?|(?:key |main |job |primary )?(?:duties|responsibilities|achievements|accomplishments)|technologies(?: used)?|tech(?:nology)? stack|environment|tools(?: used)?|skills used|equipment(?: used)?|projects?(?: name| title)?|clients?|team(?: size)?|domain|platforms?|databases?|frameworks?|operating systems?|description|department|ward|unit|bed (?:strength|capacity)|industry|products?|territory|may (?:we |i )?contact(?: (?:(?:your|my|this|the|current|former|previous) ){0,2}(?:supervisor|employer))?)(?: ?\([^()]*\))?\s*[:?](?:\s|$)/i
/** Under a job, however they are set: "ROLES AND RESPONSIBILITIES". */
const DUTIES = /^(?:(?:key|main|core|major|primary|job|work|my) )*(?:roles?|duties|responsibilit(?:y|ies))(?: ?(?:and|&|\/) ?(?:roles?|duties|responsibilit(?:y|ies)))*\s*:?$/i
/** "Key Responsibilities:" over the bullets that say which. */
const OVER_BULLETS = /^(?:(?:key|main|core|major|primary|job|work|notable|selected|my) )*(?:(?:roles?|duties|responsibilit(?:y|ies))(?: ?(?:and|&|\/) ?(?:roles?|duties|responsibilit(?:y|ies)))*|accomplishments|achievements|highlights|deliverables|contributions|result areas|job (?:profile|description))\s*[:–-]*$/i
/** What the first row of a table of schools or of jobs is made of, as resumes in India have them: "Year of Passing", "Board/University", "% of Marks". */
const COLUMN_WORDS = new Set(
  's sl sr no qualification qualifications degree degrees course courses exam exams examination examinations passed class standard level name of the and or in institute institution institutions college school board university organisation organization company employer year passing completion percentage percent cgpa gpa sgpa marks mark grade division result aggregate obtained secured scored specialisation specialization stream subject subjects discipline branch designation position role job title from to duration period date dates location place city responsibilities'.split(' ')
)
const isColumn = (cell: string): boolean => {
  if (cell.length > 45) return false
  const words = cell.toLowerCase().replace(/%/g, ' percent ').match(/[\p{L}\p{N}]+/gu) ?? []
  return words.length > 0 && words.length < 8 && words.every((w) => COLUMN_WORDS.has(w)) && !/^(?:and|or|of|in|the)$/i.test(cell)
}
/** "Organization<tab>Designation<tab>Duration". */
const isTableHead = (line: string): boolean => {
  const cells = line.includes('\t') ? line.split('\t').map(clean).filter(Boolean) : []
  return cells.length > 2 && cells.every(isColumn)
}
type Field = 'number' | 'title' | 'field' | 'at' | 'board' | 'from' | 'to' | 'date' | 'marks' | 'place' | 'did'
/** What the cells below such a name hold. */
function fieldOf(name: string): Field {
  const has = (words: string): boolean => new RegExp(`\\b(?:${words})`, 'i').test(name)
  if (/^(?:s|sl|sr)?\.? ?no\.?$/i.test(name.trim())) return 'number'
  if (/^from$/i.test(name.trim())) return 'from'
  if (/^to$/i.test(name.trim())) return 'to'
  if (has('responsib')) return 'did'
  if (has('year|duration|period|dates?|completion')) return 'date'
  if (/%/.test(name) || has('percent|[cs]?gpa|marks?|grade|division|result|aggregate')) return 'marks'
  if (has('special|stream|subject|discipline|branch')) return 'field'
  if (has('instit|college|school|organi|company|employer')) return 'at'
  if (has('board|univ')) return 'board'
  if (has('location|place|city')) return 'place'
  return 'title'
}
/** A row of such a table, told by the names of its columns. */
function fromTable(cells: string[], fields: readonly Field[]): Entry {
  const at = (f: Field): string => cells.filter((_, i) => fields[i] === f).join(', ')
  // "8.1" under "CGPA" and "82" under "Percentage" say nothing by themselves.
  const [, marks = '', out = ''] = at('marks').match(/^(\d{1,3}(?:\.\d+)?)( ?\/ ?\d+)?$/) ?? []
  const said = !marks ? at('marks') : out ? `${Number(out.replace(/\D/g, '')) < 11 ? 'CGPA' : 'Marks'}: ${marks}${out}` : Number(marks) > 10 ? `${marks}%` : `CGPA: ${marks}`
  return {
    id: newId(),
    title: [at('title'), at('field')].filter(Boolean).join(', '),
    subtitle: [at('at'), at('board')].filter((p, i, all) => p && all.indexOf(p) === i).join(', '),
    date: evenDash([at('date'), [at('from'), at('to')].filter(Boolean).join(' – ')].filter(Boolean).join(', ')),
    location: at('place'),
    url: '',
    urlLabel: '',
    bullets: [said, at('did')].filter(Boolean)
  }
}
const COURSES = /(?:coursework|courses):?$/i
const GRADUATION = /^(?:expected|anticipated)?\s*(?:graduation)?\s*(?:date)?:?$/i
const DEGREE = /\b(?:bachelor|master|associate|doctor|ph\.?d|[bm]\.?[as]c?\.?|mba|bba|bfa|mfa|b\.?eng|m\.?eng|ll[bm]|[bm]\.?ed|[bm]sn|[bm]sw|bsba|[bm]\.?tech|[bm]\.?com|gnm|anm|mph|mpa|a[ds]n|aas|dnp|dpt|ed\.?d|minor|diploma|certificate|ged|hnd|btec|nvq|pgce|a[- ]levels?|gcses?)\b/i
/** Written like this alone: "AS", "md" and "mat" are something else. */
const SHORT_DEGREE = /(?:^|[\s(])(?:B\.?E\.(?=\s|,|$)|B\.E(?=[\s,(]|$)|BE(?= in |,? \(|, )|M\.E\.?|B\.? ?Arch|M\.? ?Arch|[BM]\.? ?Pharma?|[BM]CA|PGDM?(?:CA)?|PGDBA|CA (?:Inter|Final|Foundation)|MBBS|BDS|BAMS|BHMS|[BM]PT|[BMD]MLT|BHM(?:CT)?|BBM|[BM]\.?Voc|D\.?El\.?Ed|[BM]\.?P\.?Ed|[BM]\.?Lib|M\.?Phil|ITI|SSLC|SSC|HSC|PUC|CBSE|ICSE|ISC|Class (?:XII|XI|X|1[0-2])(?:th)?|(?:10|12|X|XII)th|XII|Plus (?:Two|One)|Intermediate|Matriculation|(?:Higher|Senior) Secondary|Secondary School|AA|A\.A\.S?\.?|A\.S\.|AS(?= in | degree\b)|J\.?D\.?|M\.D\.|Pharm\.? ?D\.?|D\.?D\.?S\.?|D\.?M\.?D\.?|D\.?V\.?M\.?|Psy\.?D\.?|Ed\.?S\.?|OTD|AuD|MHA|MDiv|M\.Div\.?|MLI?S|MAT|MPP)(?=$|[\s,)|])/
/** Not the MA of "Medford, MA" or the MS of "Jackson, MS 39201". */
const hasDegree = (s: string): boolean => CLASS.test(s) || DEGREE.test(s.replace(/,\s*M[AS](?=\s*(?:$|[\t|,;)\d\u2060\u2063]))/g, '')) || SHORT_DEGREE.test(s)
/** A line that starts with one: "Bachelor of Arts, Spanish". */
const DEGREE_FIRST = /^(?:(?:executive |dual |double |joint )?(?:bachelor|master|associate|doctor|diploma)[’']?s?\b|(?:ph\.?d|[bm]\.?[as]c?|mba|bba|bfa|mfa|b\.?eng|m\.?eng|ll[bm]|ged|a\.?a\.?s?|a\.s|pharm\.? ?d|j\.?d)\b\.?|certificate in\b)/i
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
  // "Peach State Foods, Vidalia - Cashier": the job stands behind the town.
  if (s.includes(', '))
    parts.splice(0, parts.length, ...parts.flatMap((p) => {
      const [before, ...after] = p.split(/\s+-\s+/)
      return after.length === 1 && jobScore(after[0]) === 2 && !jobScore(before) && !EMPLOYER.test(after[0]) ? [before, after[0]] : [p]
    }))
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

const CARE = new RegExp(`${EMPLOYER.source}|\\b(?:health|medical|care|hospice|living|rehab(?:ilitation)?|schools?)\\b`, 'i')

/** The dates of a header: "Fall 2023 & Spring 2024" whole, when a cell holds nothing else. */
function dateOf(joined: string): string {
  const dates = new RegExp(DATE, 'gi')
  const longest = [...joined.matchAll(dates)].reduce((best, m) => (m[0].length > best.length ? m[0] : best), '')
  const cells = [...joined.split(/[\t|]/), ...[...joined.matchAll(/\(([^()]{4,60})\)/g)].map((m) => m[1])].map((c) => c.trim())
  return longest && (cells.find((c) => c.length > longest.length && c.length < 80 && !/[^\s,;&/–—-]/.test(c.replace(dates, '').replace(/\band\b/gi, ''))) ?? longest)
}

/** Between a degree and its school on one line. */
const JOINED = /,\s+|\s+(?:[-–—]|at|from)\s+/g

function entryFrom(rows: string[], body: string[], kind: Kind, guesses: Guess[]): Entry {
  const education = kind === 'education'
  // Company and place first, then the role and its dates (Executive): the dated line is the title.
  // Not "Go, React · 2024" under a project's name: there the date trails a description.
  const trailing = rows.length >= 2 && new RegExp(`\\S\\s*·\\s*${DATE.source}\\s*$`, 'i').test(rows[1])
  const second = rows.length >= 2 && !trailing && !DATE.test(rows[0]) && DATE.test(rows[1]) && !BULLET.test(rows[1])
  const header = second ? [rows[1], rows[0], ...rows.slice(2)] : rows
  // "ABC Company, Washington, DC, 40 hours", as federal resumes have it.
  let hours = ''
  const joined = header.join(' | ').replace(/\s*(?:[,|(]|\t)\s*(\d{1,2}(?:\s*[-–]\s*\d{1,2})?\+? ?(?:hours|hrs)\.?(?:\s*(?:per|an?|\/)\s*(?:week|wk))?)\)?(?=\s*(?:$|[|,\t]))/i, (_, said: string) => ((hours = said), ''))
  let date = dateOf(joined)
  const urls = joined.match(URL) ?? []
  const rest = joined.replace(`(${date})`, '|').replace(date, '|').replace(URL, '|')
  // A tab separates what a line sets left and right (company | place, title | link).
  const lines = rest.split(/\s*\|\s*|\t/).map((p) => clean(p).replace(/^[•·∙▪●◆■]\s+|\s+[•·∙▪●◆■]$|^[)\]]\s*|\s*[([]$|^[,;]\s*|^\.\s+|\s*[,;]+$/g, '').replace(/(?<=\S)\s+(?:in|during|for)(?: the)?(?: year)?$/, '').replace(/(,\s*[A-Z]{2})\.$/, '$1')).filter((p) => /[\p{L}\p{N}]/u.test(p) && !LINK_WORD.test(p))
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
    if (!location && (isPlace(line) || (parts.length ? isArea(line) || CITIES.has(line) : REMOTE.test(line)))) {
      location = line
      continue
    }
    let [head, loc] = splitLocation(line)
    const [, named = '', town = ''] = (!loc && !location && line.match(/^(.+?),\s+([^,]+?)(\s+[-–—]\s+.+)?$/)) || []
    if (CITIES.has(town)) [head, loc] = [named + line.slice(named.length).replace(/^,\s+/, '').slice(town.length), town]
    if (loc && !location) location = loc
    // "Bachelor of Science – Marketing" is one name; "Bachelor of Science – Leeds College" is two.
    const after = head.split(/\s*[–—]\s*/).slice(1)
    const whole = (education && hasDegree(head) && !after.some((p) => isSchool(p) || DETAIL.test(p))) || (!education && second && after.length === 1 && head === lines[0] && !jobScore(after[0]) && !EMPLOYER.test(after[0]) && lines.slice(1).some((l) => /\p{L}/u.test(splitLocation(l)[0])))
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
  if (at && !education && (jobScore(at[1]) === 2 || !(named[0].includes(', ') || SCHOOL.test(at[1])))) named = [at[1], at[2]]
  const job = !education && (named.length === 1 || named.every((p) => jobScore(p) < 2)) ? named.map(splitJob).find(Boolean) : null
  if (job) {
    const i = named.findIndex((p) => splitJob(p))
    named = [job.title, ...named.slice(0, i), job.rest, ...named.slice(i + 1)]
    ;[shape, sure, turned] = ['line', true, job.turned]
  }
  // "Medical/Surgical: Lourdes Hospital", as nurses list where they trained.
  const ward = !education && kind !== 'projects' && !job && named.length === 1 ? named[0].match(/^([^:]{3,45}):\s+(\p{Lu}.{3,})$/u) : null
  if (ward && CARE.test(ward[2]) && !EMPLOYER.test(ward[1])) [named, shape, sure] = [[ward[1], ward[2]], 'line', true]
  // "Title, Company" on one line (Compact): one comma, two short names.
  const pair = named.length === 1 ? named[0].split(', ') : []
  if (pair.length === 2 && (!education || SCHOOL.test(pair[1])) && pair.every((p) => p.length > 2 && p.split(/\s+/).length <= 5) && !pair.every((p) => jobScore(p) === 2) && !/[;!?]/.test(named[0])) {
    named = pair
    shape = 'line'
  }
  // "Associate of Science, Culinary Arts, Oregon Institute, Honors College", "Penn State – B.S. Biology", "BA, History at Emory University": where the school starts, or ends.
  if (education && named.length && !named.slice(1).some(isSchool)) {
    const all = named[0]
    const cut = [...all.matchAll(JOINED)].find((m) => {
      const left = all.slice(0, m.index)
      const right = all.slice(m.index + m[0].length).split(JOINED)[0]
      return hasDegree(left) ? isSchool(right) || / from /.test(m[0]) : isSchool(left) ? hasDegree(right) : SCHOOL.test(right)
    })
    if (cut) named.splice(0, 1, all.slice(0, cut.index), all.slice(cut.index + cut[0].length))
  }
  // The form wants what you did first, then where: put them that way round when it's plain which is which.
  const degree = education ? named.findIndex(hasDegree) : 0
  if (degree > 1) named = [named[degree], ...named.filter((_, i) => i !== degree)]
  if (named.length >= 2 && !sure && kind !== 'projects') {
    const [a, b] = education ? named.map((p) => (hasDegree(p) ? 2 : 0)) : named.map(jobScore)
    const school = education ? isSchool : (p: string): boolean => SCHOOL.test(p)
    const swap = b > a || (a < 2 && school(named[0]) && !school(named[1]))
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
    date: evenDash(clean(date).replace(/^from\s+(?=\S)/i, '')),
    location,
    url: urls[0] ? (urls[0].startsWith('http') ? urls[0] : `https://${urls[0]}`) : '',
    urlLabel: urls[0] ? urls[0].replace(/^https?:\/\/(www\.)?/, '') : '',
    bullets: [...(fits ? [] : extra), ...details.map((d) => d.replace(MARKED, '')), hours, ...body].map((b) => clean(b.replace(BULLET, ''))).filter(Boolean)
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

/** "Led a team of 6", and "Kept 96% of the units leased". */
const saysDone = (t: string): boolean => opensWithAction(t) || /^(?:Bought|Brought|Dealt|Drew|Fed|Found|Gave|Kept|Made|Met|Oversaw|Paid|Put|Sent|Shot|Sold|Spoke|Took) (?:\p{Ll}|[$\d])/u.test(t)
const SELF = /\b(?:freelance|self[- ]employed|independent)\b/i
/** A sentence about the work, though nothing marks it as a bullet: "Opened the store five mornings a week". */
const isProse = (l: string): boolean =>
  !/\t|\s[|•·]\s/.test(l) && !ENDS_IN_RANGE.test(l) && !DEGREE_FIRST.test(l) && l.split(' ').length > 3 && (l.length > 90 || /[a-z0-9%)][.;!]$/.test(l) || /^(?:responsible for|in charge of|duties included|made|took|gave|kept|sold|met|dealt|found|brought|put|oversaw) /i.test(l) || (saysDone(l) && !/^(?:registered|advanced|associated|combined|united|applied|related|selected|accredited|chartered) /i.test(l) && /^\S+(?: \S+){0,3} (?:an?|the|and|of|for|with|to|in|on|at|by|from|our|all|up|as|over|\d\S*) /i.test(l)))

/** "Broome Pediatrics<tab>Johnson City, NY Pediatric Care<tab>May 2019 – May 2020": the line break after the town got lost. */
function runOn(line: string): string[] {
  const [, before, town, rest] = line.match(/^([^\t]+\t(?:[^\t]*\t)?)(\p{Lu}[\p{L} .'’-]+, [A-Z]{2}) (\p{Lu}.*)$/u) ?? []
  if (!rest || !isPlace(town)) return [line]
  const next = rest.split('\t')[0]
  return !DATE.test(next) && !isArea(next) && (jobScore(next) || (rest.includes('\t') && DATE.test(rest))) ? [before + town, rest] : [line]
}
/** "Company: Target" over "Position: Cashier" and "Dates: 2019 – 2021", as in a form. */
const FORM_LABEL = /^(company|employer|organi[sz]ation|position|job title|title|role|designation|dates?(?: of employment| employed)?|duration|period|location|city|school|institution|university|college|degree)(?: name)?\s*:\s*(?=\S)/i
function withoutLabels(lines: string[]): string[] {
  const labels = new Set(lines.flatMap((l) => l.match(FORM_LABEL)?.[1].toLowerCase() ?? []))
  return labels.size > 1 && FORM_LABEL.test(lines[0]) ? lines.map((l) => l.split('\t').map((c) => c.replace(FORM_LABEL, '')).join('\t')) : lines
}

/** "Worked as a Staff Nurse in Lakeside Hospital, Kochi from March 2021 to Till Date", and "Working with Wipro as a Developer since 2021". */
const WORKED = /^(?:(?:currently|presently|previously|also|i|have|am|was) )*(?:working|worked|served|serving|employed|associated) (?:as (?:an? |the )?(.{3,70}?) (?:in|at|with|for|under) (.{2,90}?)|(?:in|at|with|for) (.{2,90}?) as (?:an? |the )?(.{3,70}?))[\s,(]+(?:from |during |between |for the period )?$/i
const WORKED_AT = /^(\p{Lu}.{2,90}?),? as (?:an? |the )?(.{3,70}?)[\s,(]+(?:from |during |between |for the period )?$/iu
const GOES_ON = new RegExp(`${NOW}$`, 'i')
/** Such a sentence as the header of a job: its title and dates on one line, the employer on the next. */
function worked(line: string): string[] | null {
  const l = unmarked(line.replace(BULLET, '')).replace(/[\s.)]+$/, '')
  const date = l.length < 260 && / as /i.test(l) ? dateOf(l) : ''
  if (!date || !l.endsWith(date)) return null
  const said = l.slice(0, -date.length)
  const [, title = '', at = '', employer = '', role = ''] = said.match(WORKED) ?? (!BULLET.test(line) && !isProse(line) ? ['', '', '', ...(said.match(WORKED_AT)?.slice(1) ?? [])] : [])
  return jobScore(title || role) ? [`${title || role}\t${date.replace(/^from\s+/i, '').replace(/^since\s+(.*)$/i, (_, from: string) => (GOES_ON.test(from) ? from : `${from} – Present`))}`, at || employer] : null
}

/** "Passed B.Com from Delhi University in 2015.", "12th completed from …": the school, without the sentence around it. */
const passed = (line: string): string => {
  const l = line.replace(BULLET, '')
  const said = l.replace(/^(?:have |has )?(?:passed|completed|cleared|done)\s+(?:my |the )?(?=\S)/i, '').replace(/\s+(?:passed|completed|cleared|done)(?=\s+(?:from|in|at)\b)/i, '')
  return said === l && !BULLET.test(line) ? line : said.replace(/\.(?=[\u2060\u2063]*$)/, '')
}

/** "Title: Library System", "Project 2 – Library System": what names a project. */
const PROJECT_NAME = /^(?:(?:(?:project|name|title|topic)(?: (?:name|title))?(?: of (?:the )?project)?)|(?:(?:major|minor|main|mini|final[- ]year|academic|b\.?tech|semester) )?project)(?: ?(?:#|no\.?)? ?(?:\d{1,2}|I{1,3}))?\s*[:–-]\s*(?=\S)/i

/** "Jul 2019<tab>Jun 2021": from and to, in two cells of a table. */
const TWO_DATES = new RegExp(`(${WHEN})\\t(${WHEN}|${NOW})`, 'i')

function entries(given: string[], wrapped: boolean, kind: Kind = 'experience', guesses: Guess[] = []): Entry[] {
  const education = kind === 'education'
  // Schools set as bullets: "• MBA from Amity University in 2016".
  const bulleted = education && given.every((l) => BULLET.test(l)) && given.some((l) => hasDegree(l.replace(BULLET, '')))
  /** How many columns the table has whose first row was seen. */
  let over = 0
  const lines = withoutLabels(
    given.flatMap(runOn).flatMap((l, i, all) => {
      if (isTableHead(l)) over = l.split('\t').filter((c) => clean(c)).length
      if (over && l.split('\t').filter((c) => clean(c)).length === over) return [l]
      if (education && (bulleted || !BULLET.test(l)) && (hasDegree(l) || isSchool(l))) return [passed(l)]
      const said = kind === 'experience' || kind === 'list' ? worked(l) : null
      if (said) return said
      // "1. Sales Executive, Acme" is a job, and "2. Opened 60 new outlets" something done there.
      const [, numbered] = l.match(/^\d{1,2}[.)]\s+(\p{L}.*)$/u) ?? []
      return [(!numbered ? l : DATE.test(numbered) || hasDegree(numbered) || (numbered.length < 90 && (jobScore(numbered) === 2 || ONLY_DATE.test(clean(all[i + 1] ?? '')))) ? numbered : `• ${numbered}`).replace(TWO_DATES, '$1 – $2')]
    })
  )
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
      const names = header.map((h) => clean(h.replace(DATE, '').replace(/^\s*\t/, '').replace(/\t.*$/, ''))).filter((h) => /\p{L}/u.test(h) && h !== e.location)
      const line = names.length === 1 ? names[0] : ''
      if (names.length >= 2 && jobScore(names[0]) < 2 && jobScore(names[1]) && e.subtitle) employer = { name: e.subtitle, place: e.location }
      // "Staff Nurse, Medical ICU" is a second job there; "Cashier, Harbour Hotel" is not.
      else if (employer && line && DATE.test(header.join(' ')) && jobScore(line) && !SELF.test(line) && !(splitJob(line) && (e.location || EMPLOYER.test(e.subtitle)))) {
        const aside = e.title.match(/ \([^()]*\)$/)?.[0] ?? ''
        Object.assign(e, { title: line + (line.includes(aside) ? '' : aside), subtitle: employer.name, location: e.location || employer.place })
      } else employer = null
      if (education) {
        if (header.length > 1 && isSchool(names[0] ?? '') && e.subtitle) school = { name: e.subtitle, place: e.location }
        else if (school && e.title && !e.subtitle && !isSchool(e.title) && hasDegree(e.title)) Object.assign(e, { subtitle: school.name, location: e.location || school.place })
        else if (header.length > 1 || !hasDegree(e.title)) school = null
      }
      out.push(e)
    }
    header = []
    body = []
    prose = false
    listing = -1
  }
  /** What the columns of the table hold whose first row was read. */
  let columns: Field[] = []
  for (const [i, line] of lines.entries()) {
    const next = lines[i + 1] ?? ''
    const row = line.includes('\t') ? line.split('\t').map(clean).filter(Boolean) : []
    if (isTableHead(line)) {
      flush()
      columns = row.map(fieldOf)
      continue
    }
    if (columns.length && row.length === columns.length && !BULLET.test(line)) {
      flush()
      out.push(fromTable(row, columns))
      continue
    }
    const raw = kind === 'projects' ? line.replace(PROJECT_NAME, '') : line
    if (raw !== line && (body.length || header.some((h) => h !== lines[i - 1] || DATE.test(raw)))) flush()
    // The rows of a course list go on one line with its label.
    if (listing >= 0 && (raw.length < 80 || (raw.length < 400 && !/[.!]$/.test(raw) && /[,;|•·].*[,;|•·]/.test(raw))) && !DATE.test(raw) && !isSchool(raw) && !DETAIL.test(raw) && !COURSES.test(raw) && !DEGREE_FIRST.test(raw)) {
      const courses = raw.split(/\t|\s+[|•·]\s+/).map((c) => clean(c.replace(BULLET, ''))).filter(Boolean)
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
    // "Bachelor of Science | GPA: 3.8 | Dean's List: Fall 2019": the date is the list's, not the degree's.
    const cells = education ? raw.split(/\t|\s\|\s/) : []
    const from = cells.findIndex((c, n) => n > 0 && DETAIL.test(c))
    if (from > 0 && !body.length && DATE.test(cells.slice(from).join(' | ')) && !DATE.test(cells.slice(0, from).join(' | '))) {
      if (header.some(hasDegree) && hasDegree(cells[0])) flush()
      header.push(cells.slice(0, from).join('\t'))
      body.push(...cells.slice(from))
      continue
    }
    if (education && header.length) {
      const dated = DATE.test(header.join(' '))
      const label = raw.match(/^\p{Lu}[\p{L}/&’' -]{2,28}(?=:\s)/u)?.[0]
      if ((DETAIL.test(raw) && (dated || !DATE.test(raw)) && !isSchool(raw)) || (label && dated && !hasDegree(label) && !isSchool(label) && !GRADUATION.test(label))) {
        // "Minor in History<tab>May 2020" is one thing.
        for (const [n, c] of cells.entries()) n && ONLY_DATE.test(clean(c)) ? (body[body.length - 1] += `, ${clean(c)}`) : body.push(c)
        if (COURSES.test(raw)) listing = body.push(body.pop()!.replace(/:\s*$/, '')) - 1
        continue
      }
      // A second degree, though its dates are missing.
      if (DEGREE_FIRST.test(raw) && header.some((h) => hasDegree(h))) flush()
      // "Emory University", "School of Nursing" and then the degree.
      if (!body.length && header.length < 4 && header.every((h) => isSchool(h) && !hasDegree(h)) && hasDegree(raw) && !isSchool(raw)) {
        header.push(raw)
        continue
      }
      // The date under "Minor: Spanish" is still the degree's.
      if (!dated && DATE.test(raw) && !clean(raw.replace(DATE, ''))) {
        header.push(raw)
        continue
      }
      // The school may come after "Minor: Spanish". Not where it stands over its degrees.
      if (body.length && !school && !isSchool(header.join(' ')) && isSchool(raw) && !DATE.test(raw)) {
        header.push(raw)
        continue
      }
    }
    if (!education && header.length) {
      const [, what = '', value = ''] = raw.match(/^(role|position|designation|(?:job )?title(?=\s*:)|location|place)\s*[:–-]\s*(\S.*)$/i) ?? []
      if (value && !body.length && (/^(?:location|place)/i.test(what) || !header.some((h) => jobScore(clean(h.replace(DATE, '')))))) {
        header.push(value)
        continue
      }
      if (OVER_BULLETS.test(unmarked(raw)) && (raw.includes(':') || BULLET.test(next))) {
        prose = true
        continue
      }
      if (SAID_OF.test(raw) || value) {
        body.push(...raw.split('\t'))
        prose = true
        continue
      }
      // The job, or its dates, below "Supervisor: Jane Doe".
      if (body.length && body.every((b) => SAID_OF.test(b)) && ((!DATE.test(header.join(' ')) && ONLY_DATE.test(clean(raw))) || (header.length === 1 && !jobScore(header[0]) && !DATE.test(raw) && jobScore(raw) === 2 && raw.length < 60))) {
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
    const newEntry = (/\s[|·•]\s/.test(raw) && DATE.test(raw)) || (/^\p{Lu}/u.test(raw) && raw.length < 100 && ENDS_IN_RANGE.test(raw)) || (/^\p{Lu}/u.test(raw) && raw.length < 90 && DATE.test(next) && !/[\p{L}\d]/u.test(next.replace(DATE, '')))
    // "Harbour Signs, Inc., Lake Forest, CA" or "Site Manager", with the dates on the line below.
    const heads = /^\p{Lu}/u.test(raw) && raw.length < 90 && DATE.test(next) && !BULLET.test(next) && (!!splitLocation(raw)[1] || (jobScore(raw) && raw.split(/\s+/).length <= 6 && next.includes('\t'))) && !/[,;]$/.test(body[body.length - 1]?.trim() ?? '')
    // "Hours per week: 40" is whole too, and so is "Minor in Spanish" over the next school.
    const said = unmarked(body[body.length - 1] ?? '')
    const whole =
      /^(?:\p{Lu}|1[02](?:th)?\b)/u.test(raw) &&
      ((SAID_OF.test(said) && said.length < 70) || REACH_END.test(said) || (education && raw.length < 100 && (isSchool(raw) || DEGREE_FIRST.test(raw) || (DATE.test(raw) && hasDegree(raw))) && !/(?:[,&(–—-]|\b(?:at|of|and|the|from|for|in|with|to|by|a|an))$/i.test(said)))
    if (wrapped && body.length && !whole && !newEntry && !heads && !raw.includes('\t') && !body[body.length - 1].endsWith(NOT_HEADING) && (!/[.!?)]$/.test(body[body.length - 1].trim()) || (/^[a-z(]/.test(raw) && !looksLikeHeader))) {
      body[body.length - 1] += ` ${raw}`
      continue
    }
    // "Grants." under "… for customized training and literacy": the end of that sentence.
    if (body.length && /^\p{L}[^\t|•]{0,38}\p{Ll}\.$/u.test(unmarked(raw)) && raw.split(' ').length < 4 && !DATE.test(raw) && !/\b(?:inc|co|corp|ltd|bros|assoc|dept|univ|intl|mfg|jr|sr)\.$/i.test(raw) && !/[.!?]$/.test(unmarked(body[body.length - 1]).trim())) {
      body[body.length - 1] = `${unmarked(body[body.length - 1])} ${raw}`
      continue
    }
    // What was done there is often set as plain sentences under the entry's header.
    if (header.length && (!body.length || prose) && !(education && hasDegree(raw) && DATE.test(raw)) && (isProse(raw) || (raw.length > 60 && /[.!]$/.test(raw)))) {
      body.push(raw)
      prose = true
      continue
    }
    const complete = !body.length && header.length > 0 && DATE.test(header.join(' '))
    // "Cook, Olive Garden" over its dates, and the next job set the same way. Where the dates come first, they are the next one's.
    const over = !!next && !BULLET.test(next) && !/[\p{L}\d]/u.test(next.replace(DATE, ''))
    if (header.length > 12 || (complete && (DATE.test(raw) || (over && /\p{L}/u.test(header[0].replace(DATE, '')))))) flush()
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
  // "Peabody Center, 2019 – 2022" over "Teacher (2021 – 2022)" and "Aide (2019 – 2021)".
  for (const [i, e] of kind === 'experience' ? out.entries() : []) {
    if (e.bullets.length || e.subtitle || !e.date || !e.title || jobScore(e.title)) continue
    let n = i + 1
    for (; out[n] && jobScore(out[n].title) && !out[n].subtitle && out[n].date; n++) Object.assign(out[n], { subtitle: e.title, location: out[n].location || e.location })
    if (n > i + 1) Object.assign(e, { title: '', date: '' })
  }
  return out.filter((e) => e.title || e.bullets.length)
}

const inCapitals = (l: string): boolean => l === l.toUpperCase() && /[A-Z]/.test(l)

/** Layouts with headings in a left column (Minimal) put "SKILLS Languages Python"
 *  on one line. Split a known heading in capitals off the start of such a line. */
function splitHeading(line: string): string[] {
  if (headingKind(line, false)) return [line]
  // "SUMMARY OF SKILLS", "LEADERSHIP DEVELOPMENT": one heading, not a heading and its first words.
  if (/^[A-Z][A-Z &/+-]+$/.test(line) && /^[A-Z]+\s*(?:&|\/|AND |OF )|\s(?:EXPERIENCE|SKILLS|PROJECTS|ACTIVITIES|INVOLVEMENT|DEVELOPMENT|ORGANIZATIONS|QUALIFICATIONS|HISTORY|TRAINING|AWARDS|COURSEWORK)$/.test(line)) return [line]
  const words = line.split(' ')
  const cell = unmarked(line.split('\t')[0].replace(DATE, '')).trim()
  // The words in capitals it starts with.
  const first = (cell.match(/^(?:[^\s\p{Ll}]+(?:\s+|$))+/u)?.[0] ?? '').split(/\s*[,|·•–—]|\s-\s/)[0].trim()
  // "PROJECT MANAGER, Acme<tab>2018", "CERTIFICATE IN LOGISTICS", "COMMUNITY HOSPITAL": one name in capitals, though its first word is also a heading.
  const oneName = (head: string, rest: string): boolean =>
    /^(?:IN|OF|FOR|AND|TO|WITH|ON|AT|BY)\b/.test(rest) ||
    (inCapitals(first) && jobScore(first) === 2 && (line.endsWith(NOT_HEADING) || !/(?:EXPERIENCE|EMPLOYMENT|HISTORY|BACKGROUND)$/.test(head))) ||
    (inCapitals(cell) && !cell.includes(',') && !/(?:EXPERIENCE|EMPLOYMENT|HISTORY|BACKGROUND|EDUCATION|SUMMARY|PROFILE|OBJECTIVE)$/.test(head))
  for (let n = Math.min(4, words.length - 1); n >= 1; n--) {
    const head = words.slice(0, n).join(' ')
    const rest = words.slice(n).join(' ')
    if (/^[A-Z][A-Z &/+-]+$/.test(head) && headingKind(head, false) && (words.length > 5 || rest !== rest.toUpperCase() || /\d/.test(rest)) && !oneName(head, rest)) return [head, rest]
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

/** Where a date filled its column and the name beside it starts: "2024CERTIFIED", "– PresentDollar General". */
const DATE_THEN = /(?<=(?<!\d)(?:19|20)\d{2}|(?:[-–—]|\bto)\s{0,3}(?:Present|Current|Now|PRESENT|CURRENT|NOW))(?=\p{Lu}\p{L})/gu
const STARTS_DATED = new RegExp(`^${DATE.source}`, 'i')

/** A PDF page's text as lines, with a tab where a line jumps across the page (a
 *  right-aligned date or place), as Word text has. */
export function pdfItemsText(items: readonly unknown[]): string {
  let out = ''
  let end: number | null = null
  let y: number | null = null
  let font: string | undefined
  for (const t of items as PdfItem[]) {
    const s = t.str ?? ''
    if (s.trim() && t.transform && end !== null && y !== null && Math.abs(t.transform[5] - y) < 2) {
      const size = t.height || Math.abs(t.transform[0]) || 10
      if (t.transform[4] - end > size * 1.5) out = out.replace(/[ \t]+$/, '') + '\t'
      else if (t.fontName !== font && /[\p{L}\d]$/u.test(out) && (STARTS_DATED.test(s) || (t.transform[4] - end > 0.3 && /^\p{Lu}{2}/u.test(s)))) out += ' '
    }
    out += s
    if (s.trim() && t.transform) {
      end = t.transform[4] + (t.width ?? 0)
      y = t.transform[5]
      font = t.fontName
    }
    if (t.hasEOL) {
      out += '\n'
      end = y = null
    }
  }
  return out.replace(DATE_THEN, ' ')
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

const HEADING_WORDS = 'about academic accomplishments achievements activities additional affiliations and appointments areas associations awards background board career certificates certifications clinical community competencies computer contact continuing core courses coursework credentials development education employment engagements executive experience expertise extracurricular fellowships grants highlights history hobbies honors industry information interests internships involvement key languages leadership licenses me memberships military objective of organizations other outreach patents personal presentations professional proficiencies profile projects publications qualifications recognition references related relevant research scholarships selected service skills software speaking statement strengths summary teaching technical technologies tools training volunteer volunteering work workshops'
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

/** Dates on the right can be drawn before the name on their left: the pieces of a line by where they stand. */
function inOrder(line: PdfItem[]): PdfItem[] {
  const jumps = (all: PdfItem[]): boolean => all.some((t, i) => i > 0 && startOf(t) < endOf(all[i - 1]) - sizeOf(t))
  const placed = line.filter((t) => t.transform)
  if (!jumps(seenIn(placed))) return line
  const sorted = [...placed].sort((a, b) => startOf(a) - startOf(b))
  return jumps(seenIn(sorted)) ? line : sorted
}
/** Letters set apart ("P R O F I L E") as words again. */
function closeLetters(line: PdfItem[]): { line: PdfItem[]; run: boolean } {
  const seen = seenIn(line)
  let run = false
  // "Q UA L I F I C AT I O N S": the letters of some pairs sit closer.
  const apart = (s: string): boolean => {
    const bits = s.split(' ').map((w) => [...w].length)
    return bits.length > 3 && bits.every((n) => n < 4) && bits.filter((n) => n === 1).length >= bits.length * 0.6
  }
  if (seen.some((t) => apart(t.str!.trim()))) {
    const closed = line.map((t) => {
      const s = t.str?.trim() ?? ''
      if (!/^(?:\S )+\S$/u.test(s) && !apart(s)) return t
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
  const known = beside.filter((c) => !/^\p{Ll}/u.test(c.text) && headingKind(c.text, false))
  const alike = (c: Cell): number => known.filter((k) => lookOf(k) === lookOf(c)).length
  const look = known.reduce((best, k) => (alike(k) > alike(best) ? k : best), known[0])
  if (!look || alike(look) < 2 || near(at).length < 5) return { stops, labels: null }
  // Most of the page's headings are there. "Languages" beside "Spanish" may only be a row of the skills.
  const all = page.filter((r) => headingKind(r.pieces[0].text, false)).length
  // And little else is: a side column has text of its own under its headings.
  const [labels, others] = [beside.filter((c) => c.font === look.font), beside.filter((c) => c.font !== look.font)]
  return { stops, labels: alike(look) * 2 > all && others.length * 2 <= labels.length && alike(look) * 3 >= labels.length && (labels.every((c) => isTitled(c.text)) || !isTitled(look.text)) ? { at, font: look.font, size: look.size } : null }
}
const ONLY_MARK = /^(?:[^\p{L}\p{N}]*|[oØüvq])$/u

/** "Languages Known" fills its cell of a table, and only a narrow gap is left before the next: a jump all the same, where other lines have one. */
function atStops(page: Row[]): Row[] {
  if (page.length > 400) return page
  const pairs = page.filter((r) => r.cells.length === 2 && r.pieces.length === 2)
  const like = (a: Cell, b: Cell): boolean => Math.abs(a.x - b.x) < 1 || Math.abs(a.x + a.end - b.x - b.end) < 2
  return page.map((r) => {
    const [a, b] = r.pieces
    if (r.cells.length !== 1 || r.pieces.length !== 2 || a.text.length > 40 || r.text !== `${a.text} ${b.text}` || pairs.filter((o) => like(o.cells[0], a) && like(o.cells[1], b)).length < 2) return r
    return { ...r, text: `${a.text}\t${b.text}`, cells: [a, b] }
  })
}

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
/** "EDUCATION AND" over "TRAINING", "CORE" over "COMPETENCIES": one heading that didn't fit into a narrow column. */
function joinHeads(all: Row[]): Row[] {
  return all.reduce<Row[]>((out, r) => {
    const p = out[out.length - 1]
    const gap = p ? (p.y - r.y) / r.size : 0
    const alone = (x: Row): boolean => x.cells.length === 1 && x.text.length < 30 && !BULLET.test(x.text) && !DATE.test(x.text)
    const both = p && alone(p) && alone(r) && lookOf(p) === lookOf(r) && gap > 0.5 && gap < 1.8 && (Math.abs(p.x - r.x) < 2 || Math.abs(p.x + p.end - r.x - r.end) < 4) ? `${p.text} ${r.text}` : ''
    const half = both && /\s(?:and|&|of)$/i.test(p.text) ? headingKind(p.text.replace(/\s(?:and|&|of)$/i, ''), false) : null
    const more = both && inCapitals(p.text) === inCapitals(r.text) && !hasDegree(r.text) && !isSchool(r.text) && !jobScore(r.text)
    if (more && (half || (/^(?:and|&|of)$/i.test(r.text) && headingKind(p.text, false)) || headingKind(both, false) || (headingKind(p.text, false) && !headingKind(r.text, false) && HEADING_ENDS.test(r.text)))) Object.assign(p, { text: both, end: Math.max(p.end, r.end), y: r.y, cells: [{ ...p.cells[0], text: both }], pieces: [{ ...p.pieces[0], text: both }] })
    else out.push(r)
    return out
  }, [])
}

function rows(items: readonly unknown[], page: number, links: readonly PdfLink[], room: Room, split: Split | null, guide = NO_GUIDE): Row[] {
  const out: Row[] = []
  let line: PdfItem[] = []
  const close = (): void => {
    const { line: whole, run } = closeLetters(inOrder(line))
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
    // "PROFESSIONAL   EXPERIENCE", with its letters set apart, has room for a tab between its words.
    const apart = cells.length > 1 && cells.length < 6 && cells.every((c, i) => c.text === c.text.toUpperCase() && (!i || c.x - cells[i - 1].end < c.size * 3)) ? cells.map((c) => c.text).join(' ') : ''
    // Words spread over a narrow column so that both its edges are straight: equal gaps, and none of them says anything.
    const gaps = cells.slice(1).map((c, i) => c.x - cells[i].end)
    const spread = (gaps.length > 1 && cells.every((c) => !/\S\s\S/.test(c.text)) && Math.max(...gaps) - Math.min(...gaps) < sizeOf(seen[0]) * 0.2) || (cells.length === 2 && /\p{L},$/u.test(cells[0].text) && !DATE.test(cells[1].text))
    const heading = !!apart && (!!headingKind(apart, false) || HEADING_ENDS.test(apart))
    if (spread || heading) cells.splice(0, cells.length, { ...cells[0], text: cells.map((c) => c.text).join(' '), end: most(cells, (c) => c.end) })
    let text = heading ? apart : showLinks(cells.map((c) => c.text).join('\t'), closed, links, room)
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
  return joinHeads(out)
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
        const [left, right] = [held.filter((c) => c.x < at - 2), held.filter((c) => c.x >= at - 2)]
        const [lefts, rights] = [heads.filter((c) => left.includes(c)), heads.filter((c) => right.includes(c))]
        // Labels in a table ("Languages" beside "Spanish") have nothing of their own under them.
        const lead = (own: Cell[], h: Cell): boolean => own.some((c) => !heads.includes(c) && c.y < h.y && h.y - c.y < h.size * 3.5 && c.x < h.end + 20)
        // A name set in the middle above the columns is no reason to draw the line further left.
        const first = most([...lefts, ...rights], (c) => c.y)
        const below = held.filter((c) => c.y <= first).length
        if (below > (best?.rows ?? 0) && lefts.some((l) => lead(left, l) && rights.some((r) => alike(l, r) && lead(right, r)))) best = { at: -most(right, (c) => -c.x) - 1, top, bottom, rows: below }
      }
    reach = Math.max(reach, h.end)
  }
  return best
}

const isTitled = (t: string): boolean => inCapitals(unmarked(t)) || unmarked(t).split(/[\s/]/).every((w) => w.length < 4 || /^[\p{Lu}\d(]/u.test(w))
/** The rows that have the name of a section. "training" below "Safety" is none where the others start with a capital. */
function namedOnes(all: readonly Row[]): Set<Row> {
  const known = all.filter((r) => !BULLET.test(r.text) && r.cells.length === 1 && headingKind(r.text, false) && !PAGE_TITLE.test(unmarked(r.text)))
  const capital = (r: Row): boolean => !/^\p{Ll}/u.test(r.text)
  return new Set(known.some(capital) ? known.filter(capital) : known)
}
/** Headings share one look. Where some are known by name, the rest set the same way are headings
 *  too ("Professional Background"); capitals tell the parser so. */
function styleHeadings(all: Row[]): Row[] {
  const size = bodySize(all)
  const headings = new Set<string>()
  const sets = new Map<string, Row[]>()
  // "Tools: Excel, Word": a label, and what it is about in another type.
  const mixed = (r: Row): boolean => r.last !== r.font && /:\s|,/.test(r.text)
  for (const r of all) {
    if (BULLET.test(r.text)) continue
    const set = sets.get(lookOf(r))
    if (set) set.push(r)
    else sets.set(lookOf(r), [r])
  }
  const named = namedOnes(all)
  for (const [style, set] of sets) {
    const known = set.filter((r) => named.has(r))
    const plain = set.every((r) => mixed(r) || (r.text.length <= 40 && !/[\t@.]/.test(r.text) && !DATE.test(r.text)))
    // In the size of the text, "Organized a yearly drive for the" is no heading beside "Community Service".
    const alike = set.every((r) => mixed(r) || isTitled(r.text)) || !known.every((r) => isTitled(r.text))
    if (known.length && plain && (set[0].size > size + 0.4 || (alike && known.length / set.length > 0.5))) headings.add(style)
  }
  if (!headings.size) return likeHeadings(all)
  return all.map((r) => {
    if (r.heading) return r
    if (!BULLET.test(r.text) && !mixed(r) && headings.has(lookOf(r)) && !DUTIES.test(unmarked(r.text))) return { ...r, text: r.text.toUpperCase(), heading: true }
    return r.text === r.text.toUpperCase() && /\p{L}/u.test(r.text) ? { ...r, text: r.text + NOT_HEADING, heading: false } : { ...r, heading: false }
  })
}

/** Where headings look just like the text: "Community Outreach" is one if it starts where the known ones do and has their room above it. */
function likeHeadings(all: Row[]): Row[] {
  const room = (i: number): number => (i > 0 && all[i]?.page === all[i - 1].page && all[i - 1].y > all[i].y ? (all[i - 1].y - all[i].y) / all[i].size : 0)
  const named = namedOnes(all)
  const known = all.flatMap((r, i) => (named.has(r) ? [{ r, room: room(i) }] : []))
  const rooms = known.map((k) => k.room).filter((n) => n > 0).sort((a, b) => a - b)
  if (known.length < 2 || !rooms.length) return all
  const usual = rooms[Math.floor(rooms.length / 2)]
  // "… Microsoft" over "Project": the name of a section, but as close to the line above as any other text.
  const tight = new Set(usual > 1.6 ? known.filter((k) => k.room > 0 && k.room < Math.min(usual * 0.72, 1.7)).map((k) => k.r) : [])
  const found = new Set(
    all.filter((r, i) => {
      const said = unmarked(r.text)
      if (r.cells.length > 1 || said.length > 40 || /[\t@.,:;|•\d]/.test(said) || !HEADING_ENDS.test(said) || headingKind(said, false) || room(i) < usual * 0.85 || room(i + 1) * 1.1 > room(i)) return false
      return known.some((k) => !tight.has(k.r) && lookOf(k.r) === lookOf(r) && (Math.abs(k.r.x - r.x) < 2 || Math.abs(k.r.x + k.r.end - r.x - r.end) < 4) && (inCapitals(k.r.text) ? inCapitals(said) : isTitled(said)))
    })
  )
  if (!found.size && !tight.size) return all
  return all.map((r) => (tight.has(r) ? { ...r, heading: false } : found.has(r) || (found.size && known.some((k) => k.r === r)) ? { ...r, text: r.text.toUpperCase(), heading: true } : r))
}

const ONLY_DATE = new RegExp(`^${DATE.source}$`, 'i')
const ENDS_IN_MONTH = new RegExp(`${MONTH}$`, 'i')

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
    // A list set in two columns: short lines of one type, side by side.
    const listed = !dated && [0, 1].every((k) => {
      const [a, b] = [page[i + k], page[i + n + k]]
      return k < n && !!b && a.font === b.font && Math.abs(a.y - b.y) < 3 && b.x > a.end && b.text.length < 40 && !/[,:]/.test(b.text)
    })
    if (!listed && (dated || (table && said.length < 60)) && beside()) {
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

/** Lines that stand right above each other, from the top down. */
const byLine = (cells: readonly Cell[]): Cell[][] =>
  [...cells].sort((a, b) => b.y - a.y || a.x - b.x).reduce<Cell[][]>((out, c) => {
    const line = out[out.length - 1]
    if (line && line[0].y - c.y < 2) line.push(c)
    else out.push([c])
    return out
  }, [])
/** Pieces of text in the columns they stand in: two columns of a table share no part of its width. */
function inColumns(cells: readonly Cell[]): Cell[][] {
  const out: { x: number; end: number; cells: Cell[] }[] = []
  for (const c of [...cells].sort((a, b) => a.x - b.x)) {
    const last = out[out.length - 1]
    if (last && c.x < last.end + 1) {
      last.cells.push(c)
      last.end = Math.max(last.end, c.end)
    } else out.push({ x: c.x, end: c.end, cells: [c] })
  }
  return out.map((o) => o.cells)
}
const oneCell = (cells: readonly Cell[]): string => [...cells].sort((a, b) => b.y - a.y || a.x - b.x).reduce((t, c) => (t ? t + (/\S[-/]$/.test(t) ? '' : ' ') : '') + unmarked(c.text), '')

/** The names over the columns of a table that starts with this line, though "Year of" may stand over "Passing". */
function columnsAt(lines: Cell[][]): { names: string[]; spans: { x: number; end: number }[]; taken: number } | null {
  let found: ReturnType<typeof columnsAt> = null
  for (let n = 1; n <= Math.min(5, lines.length); n++) {
    if (n > 1 && lines[n - 2][0].y - lines[n - 1][0].y > lines[0][0].size * 2) break
    const columns = inColumns(lines.slice(0, n).flat())
    const names = columns.map(oneCell)
    if (columns.length > 2 && names.every(isColumn) && (!found || columns.length >= found.names.length)) found = { names, spans: columns.map((c) => ({ x: Math.min(...c.map((p) => p.x)), end: Math.max(...c.map((p) => p.end)) })), taken: n }
  }
  return found
}

/** The tables with names over their columns, read row by row though their cells take a line, two or three. What isn't in one is left to `rest`. */
function readTables(part: Row[], end: Ending, rest: (rows: Row[]) => Row[]): Row[] {
  const going = end.table
  end.table = undefined
  if (part.length > 1500 || (!going && !part.some((r) => r.pieces.some((p) => isColumn(unmarked(p.text)))))) return rest(part)
  const sections: Row[][] = [[]]
  for (const r of part) isHeading(r) ? sections.push([]) : sections[sections.length - 1].push(r)
  const tables = sections.flatMap((s, i) => (!i && going && tableIn(s, going)) || tableIn(s) || [])
  if (!tables.length) return rest(part)
  const final = tables[tables.length - 1]
  if (final.used.includes(part[part.length - 1])) end.table = final.head
  const used = new Set(tables.flatMap((t) => t.used))
  const out = rest(part.filter((r) => !used.has(r)))
  for (const { rows } of tables) {
    const at = out.findIndex((r) => r.y < rows[0].y)
    out.splice(at < 0 ? out.length : at, 0, ...rows)
  }
  return out
}

interface TableHead {
  names: string[]
  spans: { x: number; end: number }[]
}
/** How a column of text ended on the page before: its last line, and the table it was in. */
interface Ending {
  row?: Row
  table?: TableHead
}

/** The first table among the lines of a section: its rows, and the lines they were made of. `going`: one that started on the page before. */
function tableIn(section: Row[], going?: TableHead): { rows: Row[]; used: Row[]; head: TableHead } | null {
  const start = going && section.length ? 0 : section.findIndex((r) => r.pieces.some((p) => isColumn(unmarked(p.text))))
  if (start < 0) return null
  const region = section.slice(start)
  const lines = byLine(region.flatMap((r) => r.pieces))
  // On a new page the names may be printed again, or something else starts there.
  if (going && (lines[0].length < 3 || columnsAt(lines))) return null
  const first = going ? 0 : lines.findIndex((l) => l.some((c) => isColumn(unmarked(c.text))))
  const head = going ? { ...going, taken: 0 } : columnsAt(lines.slice(first))
  if (!head) return tableIn(section.slice(start + 1))
  const { names, spans, taken } = head
  const middle = (c: { x: number; end: number }): number => (c.x + c.end) / 2
  const under = lines.slice(first + taken)
  // Text that runs across the columns comes after the table.
  const last = under.findIndex((l) => BULLET.test(l[0].text) || l.some((c) => spans.some((s, i) => i > 0 && c.x < middle(spans[i - 1]) && c.end > middle(s))))
  const body = last < 0 ? under : under.slice(0, last)
  const base = region[0]
  const asRow = (texts: string[], y: number): Row => ({ ...base, text: texts.filter(Boolean).join('\t'), y, x: spans[0].x, words: spans[0].x, end: spans[spans.length - 1].end, heading: false, goesOn: false, cells: texts.map((text, i) => ({ ...base.pieces[0], text, y, ...spans[i] })), pieces: [] })
  const top = going ? [] : [asRow(names, lines[first][0].y)]
  const usedBy = (held: ReadonlySet<Cell>): Row[] => region.filter((r) => r.pieces.some((p) => held.has(p)))
  // The rows may all be on the next page.
  if (!body.length) return under.length || going ? null : { rows: top, used: usedBy(new Set(lines.slice(first).flat())), head: { names, spans } }
  const cells = body.flat()
  // The columns, from all that stands in them; where the names are set in the middle, a short word may stand clear of its own.
  const columns: Cell[][] = spans.map(() => [])
  const loose: Cell[] = []
  for (const group of inColumns([...cells, ...spans.map((s, i) => ({ ...cells[0], ...s, text: `\u0000${i}` }))])) {
    const own = group.filter((c) => c.text.startsWith('\u0000')).map((c) => Number(c.text.slice(1)))
    const said = group.filter((c) => !c.text.startsWith('\u0000'))
    if (own.length === 1) columns[own[0]].push(...said)
    else if (own.length) return null
    else loose.push(...said)
  }
  for (const c of loose) {
    const right = spans.findIndex((s) => s.x > c.x)
    const left = right < 0 ? spans.length - 1 : right - 1
    const filled = (i: number): boolean => i < 0 || columns[i].some((o) => Math.abs(o.y - c.y) < 2)
    columns[right >= 0 && filled(left) ? right : Math.max(0, left)].push(c)
  }
  // Each row has one year, or one mark: the lines of its other cells stand beside it.
  const fields = names.map(fieldOf)
  const key = (['date', 'marks', 'number', 'from', 'title'] as Field[]).map((f) => fields.indexOf(f)).find((i) => i >= 0 && columns[i].length) ?? 0
  const anchors = byLine(columns[key]).map((l) => ({ top: l[0].y, bottom: l[0].y, text: l.map((c) => c.text).join(' ') })).reduce<{ top: number; bottom: number; text: string }[]>((out, a) => {
    const prev = out[out.length - 1]
    // "Jan 2020 –" over "Mar 2022" is one.
    if (prev && ((fields[key] === 'date' && (OPEN_DATE.test(unmarked(prev.text)) || DASHED_REST.test(unmarked(a.text)))) || (fields[key] === 'title' && prev.bottom - a.top < cells[0].size * 1.35))) Object.assign(prev, { bottom: a.bottom, text: `${prev.text} ${a.text}` })
    else out.push(a)
    return out
  }, [])
  if (!anchors.length) return null
  // The lines of one cell sit closer than two rows do.
  const tight = Math.min(...columns.flatMap((column) => byLine(column).flatMap((l, i, all) => (i ? [all[i - 1][0].y - l[0].y] : []))))
  const apart = Math.min(...anchors.slice(1).map((a, i) => anchors[i].bottom - a.top)) * 0.93
  const near = tight < apart && tight < cells[0].size * 1.9 ? tight * 1.08 : 0
  const table: Cell[][][] = anchors.map(() => names.map(() => []))
  const rowOf = (top: number, bottom: number): number => {
    const beside = anchors.findIndex((a) => a.top >= bottom - 2 && a.bottom <= top + 2)
    if (beside >= 0) return beside
    const off = anchors.map((a) => Math.abs((a.top + a.bottom) / 2 - (top + bottom) / 2))
    // As near to the row below as to its own: a cell starts at the top of its row.
    return off.findIndex((d) => d < Math.min(...off) + 1)
  }
  columns.forEach((column, i) => {
    const blocks: Cell[][] = []
    for (const line of byLine(column)) {
      const block = blocks[blocks.length - 1]
      const gap = block ? block[block.length - 1].y - line[0].y : Infinity
      if (block && gap < near) block.push(...line)
      else blocks.push([...line])
    }
    for (const block of blocks) table[rowOf(block[0].y, block[block.length - 1].y)][i].push(...block)
  })
  return { rows: [...top, ...table.map((r, i) => asRow(r.map(oneCell), anchors[i].top))], used: usedBy(new Set([...lines.slice(first, first + taken).flat(), ...cells])), head: { names, spans } }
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

/** Jobs that are seldom called just that: the end of "Customer Service" above. */
const NEEDS_MORE = /^(?:representative|manager|assistant|specialist|coordinator|associate|technician|engineer|director|analyst|officer|supervisor|administrator|lead|leader|agent|consultant|operator|clerk|worker|member|intern|developer|designer|executive|aide|attendant|rep|handler|planner|advis[eo]r|counsell?or|instructor|educator|partner|architect|scientist|technologist|practitioner|provider|generalist|chief|expert|staff|person)$/i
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
  for (const size of new Set(pairs.map((p) => p.size))) {
    const gaps = pairs.flatMap((p) => (p.size === size ? [p.gap] : [])).sort((a, b) => a - b)
    // One pair of lines may sit closer than all others: what a few of them share.
    const shared = (g: number): boolean => gaps.filter((o) => o >= g && o < g * 1.06).length >= Math.max(2, gaps.length / 10)
    tight.set(size, gaps.find(shared) ?? gaps[0])
  }
  for (const { size, gap } of pairs) if (gap > tight.get(size)! * 1.2) apart.set(size, (apart.get(size) ?? 0) + 1)
  const right = most(column, (r) => r.end)
  const wide = right + most(column, (r) => -r.x)
  /** How far the text that starts at this point reaches, if enough lines get there to tell. */
  const edges = new Map<number, { end: number; full: boolean }>()
  const edge = (r: Row): { end: number; full: boolean } => {
    const key = Math.round(r.x / 4)
    let e = edges.get(key)
    if (!e) {
      const near = column.filter((o) => Math.abs(o.x - r.x) < 50)
      // The line with the email and the phone number may stick out.
      const text = near.filter((o) => !(EMAIL.test(o.text) || PHONE.test(o.text)))
      const end = most(text.length > 2 ? text : near, (o) => o.end)
      const there = near.filter((o) => o.end > end - r.size * 4)
      // Three short lines of one length are no edge, unless one of them plainly goes on below or the page ends there.
      edges.set(key, (e = { end, full: there.length > 2 && (end > right - r.size * 4 || there.some((o) => startsLow(column[column.indexOf(o) + 1] ?? o))) }))
    }
    return e
  }
  const wraps = (p: Row, r: Row): boolean => {
    // An address, or a phone number, cut at the end of the line.
    if (cutAddress(p, r) || (/\d-$/.test(p.text) && /^\d/.test(r.text))) return true
    // "Employee of the Month, March" over "2019".
    if (ENDS_IN_MONTH.test(unmarked(p.text)) && /^(?:19|20)\d{2}\b/.test(r.text)) return true
    const { end, full } = edge(p)
    if (startsLow(r) && p.end - p.x > (end - p.x) / 2 && !/\S[@/]\S+$/.test(p.text)) return true
    // "… | Mar 2017 – Feb 2019" is whole, and so is a header or a sentence over a line that says what was done.
    if (ENDS_IN_RANGE.test(p.text) || REACH_END.test(unmarked(p.text)) || (DATE.test(p.text) && /[|•·]/.test(p.text) && !!splitLocation(unmarked(p.text))[1]) || (saysDone(r.text) && (/[.!]$/.test(p.text) || DATE.test(p.text) || !!splitLocation(unmarked(p.text))[1]))) return false
    const [over, under] = [unmarked(p.text), unmarked(r.text)]
    // "… in 2020 with 76.9%" over "Intermediate from Kendriya Vidyalaya in 2016": a school each.
    if (DATE.test(over) && DATE.test(under) && hasDegree(under.split(/\s(?:from|at|in|[-–])\s|[,(]/)[0]) && hasDegree(over)) return false
    // "North Carolina A&T" over "State University": no school is called just that.
    if (/^(?:state |high |community |technical )*(?:university|college|school|institute|academy)$/i.test(under) && !isSchool(over) && !hasDegree(over) && !DATE.test(over) && over.length < 40) return true
    const size = Math.round(r.size)
    if ((/(?:,|&|\b(?:and|of|for|the|with|in|to|or|at|by|from))$/i.test(p.text) || /\b(?:than|an?|as|into|per|their|our|its|that|which|is|are|was|were|has|had|have|between|during|including|using|within)$/.test(p.text)) && !isDetail(r.text)) return true
    // "Department: Front Office" is said of the job above it.
    if (SAID_OF.test(under) && !BULLET.test(p.text) && !startsLow(r)) return false
    // "Currently working with Concentrix as a Customer Care" over "Executive from Feb 2023".
    if (/^(?:currently |presently )?(?:working|worked) /i.test(over) && !DATE.test(over) && DATE.test(under)) return true
    // "… (2025) –" over "75%", "with 9.1" over "CGPA."
    if (/\s[-–—]$/.test(over) || (/\d$/.test(over) && !ONLY_DATE.test(over) && /^(?:[CS]?GPA|CPI|marks|percent)\.?$/i.test(under))) return true
    if (isDetail(p.text) || isDetail(r.text) || (DETAIL.test(r.text) && !BULLET.test(p.text) && !startsLow(r)) || (p.page === r.page && gapOf(p, r) > (tight.get(size) ?? 9) * 1.15)) return false
    // "Lockheed Martin, Raleigh, NC", a degree over its school, an employer over "Bookkeeper": the first is whole.
    if (over.length < 60 && !isProse(over) && (splitLocation(over)[1] || (hasDegree(over) && !isSchool(over) && isSchool(under) && under.includes(' ')) || (!jobScore(over) && jobScore(under) === 2 && !under.includes(' ') && !NEEDS_MORE.test(under)))) return false
    if (Math.abs(r.x + r.end - p.x - p.end) < 4 && Math.abs(r.x - p.x) > 0.1) return p.end - p.x > wide * 0.85
    // What the next line completes, where its first word had no room: a list, a degree, "Austin Community" over "College".
    if (/\s[•·|]$/.test(p.text)) return true
    if (p.end + firstWord(r) > end - 1 && !DATE.test(p.text) && !DATE.test(r.text) && !/:/.test(r.text)) {
      const items = (t: string): number => (t.match(/,\s|\s[•·|]\s/g) ?? []).length
      if ((items(p.text) > 1 || (items(p.text) === 1 && items(r.text) > 0)) && !splitLocation(unmarked(p.text))[1] && !isSchool(p.text) && !saysDone(r.text)) return true
      if (isSchool(p.text) && /^\p{Lu}\p{L}+$/u.test(unmarked(r.text)) && !hasDegree(r.text)) return true
      if (/^(?:university|college|school|institute|academy)\b/i.test(r.text) && !isSchool(p.text) && !hasDegree(p.text)) return true
      if (DEGREE_FIRST.test(p.text) && r.text.split(' ').length < 4 && !isSchool(p.text) && !isSchool(r.text) && !hasDegree(r.text) && !isPlace(r.text)) return true
    }
    // In a narrow column every line is short: there only lines closer than the rest belong together.
    if (end - p.x < p.size * 20 && (apart.get(size) ?? 0) < 2) return false
    return full && p.end + firstWord(r) > end - 1
  }
  return { wraps, reach: (r) => edge(r).end }
}

/** Bullets drawn as shapes leave no character behind, only an indent. `before`: the last line of the page before, whose list may go on here. */
function markBullets(all: Row[], before?: Row): Row[] {
  if (all.length > 1500 || all.some((r) => BULLET.test(r.text))) return all
  const near = (a: number, b: number): boolean => Math.abs(a - b) < 1.5
  const margin = (x: number): boolean => all.filter((r) => near(r.x, x) || r.cells.some((c) => near(c.x, x))).length >= 3
  const { wraps } = shapeOf(all)
  /** It opens like a bullet, or would have fitted on the line before: started on purpose. */
  const fresh = (prev: Row, r: Row): boolean => prev.text.includes('\t') || saysDone(r.text) || !wraps(prev, r)
  /** "Excel", "Microsoft Project", "Budgeting" under one another: an item each, though the next might not have fitted beside it. */
  const items = new Set<Row>()
  for (let i = 0; i < all.length; ) {
    let to = i + 1
    while (to < all.length && near(all[to].x, all[i].x) && all[to].font === all[i].font && all[to].page === all[i].page) to++
    const block = all.slice(i, to)
    if (block.length > 1 && block.every((r) => r.cells.length === 1 && /^[\p{Lu}\d]/u.test(r.text) && r.text.split(' ').length < 5 && !/(?:,|&|\b(?:and|of|for|the|with|in|to|or))$/i.test(r.text))) block.forEach((r) => items.add(r))
    i = to
  }
  const left = -most(all, (r) => -r.x)
  const middle = (left + most(all, (r) => r.end)) / 2
  const centred = (r: Row): boolean => r.x > left + 45 && Math.abs((r.x + r.end) / 2 - middle) < 3
  /** Set in the middle: a line next to it has the same middle and starts somewhere else, or it has the middle of the column and nothing else starts there. */
  const amid = (i: number): boolean => {
    const r = all[i]
    // "High School Diploma" over "Lincoln High School" may start at one point by chance: the line after them tells.
    for (const step of [-1, 1]) for (let k = i + step; all[k]?.page === r.page && Math.abs(all[k].x + all[k].end - r.x - r.end) < 2; k += step) if (Math.abs(all[k].x - r.x) > 3) return true
    return r.x > left + 3 && Math.abs((r.x + r.end) / 2 - middle) < 3 && !all.some((o) => o !== r && near(o.x, r.x))
  }
  let indent: number | null = before && before.words - before.x < 1 && (BULLET.test(before.text) || before.goesOn) ? before.x : null
  const last = indent === null ? undefined : before
  /** Where the lists above started. */
  let used = indent
  const dated = (r: Row): boolean => r.cells.length > 1 && ONLY_DATE.test(unmarked(r.cells[r.cells.length - 1].text))
  return all.map((r, i) => {
    const prev = all[i - 1] ?? last
    used = indent ?? used
    // A heading set in the middle of its column stands further in than the text above it.
    const whole = isHeading(r) || (!(indent !== null && near(r.x, indent)) && (ONLY_DATE.test(unmarked(r.cells[0]?.text ?? r.text)) || isPlace(unmarked(r.text)) || (indent !== null && r.x > indent && dated(r))))
    if (whole) indent = null
    if (!prev || whole) return r
    // A job set in the middle, further in than the list under it.
    if (indent === null && used !== null && dated(prev) && prev.x > used && near(r.x, used) && !dated(r)) indent = used
    if (indent !== null && near(r.x, indent)) return items.has(r) || fresh(prev, r) ? { ...r, text: `• ${r.text}` } : { ...r, goesOn: true }
    // Under a header set in the middle, a list is indented from the edge of the column.
    const step = r.x - (centred(prev) && !centred(r) ? left : prev.x)
    const does = saysDone(r.text)
    if (amid(i) && !does) return r
    const listed = centred(prev) ? margin(r.x) || does : margin(prev.x) || (margin(r.x) && does)
    indent = step > 6 && (step < 45 || (centred(prev) && does)) && listed && fresh(prev, r) ? r.x : null
    return indent === null ? r : { ...r, text: `• ${r.text}` }
  })
}

/** The first word of a town that has two. */
const HALF_TOWN = /\b(?:New|Los|Las|San|Santa|Salt|Salt Lake|St\.|Saint|Fort|El|Des|Baton|Kansas|Oklahoma|Long|Palm|Virginia|Colorado|Cedar|Grand|Little|North|South|West|East|Palo|Ann|Corpus|Boca|Jersey|Myrtle|Oak|Overland|Round|Sioux)$/
/** Two pieces of a line put together: the mark that it is no heading goes at its end. */
const sewn = (a: string, by: string, b: string): string => (a.includes(NOT_HEADING) ? (a + by + b).replaceAll(NOT_HEADING, '') + NOT_HEADING : a + by + b)
/** One text that went on over a few lines. "2019-" and "2023" take no space between them. */
const inOne = (lines: readonly Row[]): string => lines.reduce((a, l) => (a ? a + (/\S[-–—]$/.test(a) ? '' : ' ') : '') + l.text, '')

/** A title and its dates side by side, one or both gone on below: "HIGH SCHOOL" over "DIPLOMA" beside "August 2016 –" over "May 2020". */
function pairBlocks(part: Row[]): Row[] {
  /** The lines from here on that stand right under one another. */
  const under = (from: number): Row[] => {
    const lines = [part[from]]
    for (let i = from + 1; i < part.length && lines.length < 4; i++) {
      const [p, r] = [part[i - 1], part[i]]
      const gap = (p.y - r.y) / r.size
      if (r.cells.length > 1 || isHeading(r) || (BULLET.test(r.text) && !DASHED_REST.test(r.text)) || r.page !== p.page || gap < 0.5 || gap > 1.9 || Math.abs(r.size - p.size) > 0.3 || (Math.abs(r.x - p.x) > 2 && Math.abs(r.end - p.end) > 2 && Math.abs(r.x + r.end - p.x - p.end) > 4)) break
      lines.push(r)
    }
    return lines
  }
  const out: Row[] = []
  for (let i = 0; i < part.length; i++) {
    const r = part[i]
    const left = r.cells.length === 1 && !isHeading(r) && !BULLET.test(r.text) ? under(i) : []
    let taken = 0
    for (let n = 1; n <= left.length && !taken; n++) {
      const t = part[i + n]
      const title = left.slice(0, n)
      const end = most(title, (l) => l.end)
      if (!t || t.page !== r.page || t.cells.length > 1 || Math.abs(t.y - r.y) > 3 || t.x < end) continue
      // Each line of the title only ended because the dates stand there.
      if (title.some((l, k) => k > 0 && title[k - 1].end + firstWord(l) < t.x - r.size * 0.5)) continue
      const right = under(i + n)
      for (let m = right.length; m > 0 && !taken; m--) {
        const said = inOne(right.slice(0, m))
        if (n + m < 3 || !(ONLY_DATE.test(unmarked(said)) || isArea(unmarked(said)))) continue
        const text = inOne(title)
        out.push({ ...r, text: `${text}\t${said}`, end: most(right.slice(0, m), (l) => l.end), last: right[m - 1].last, cells: [{ ...r.cells[0], text, end }, { ...t.cells[0], text: said }] })
        taken = n + m
      }
    }
    if (taken) i += taken - 1
    else out.push(r)
  }
  return out
}

/** "Aug 2018 to May" over "2022", "Chicago," over "IL": a date or a town that didn't fit, also where it stands on the right of a line. */
function joinCut(all: Row[]): Row[] {
  const completes = (p: Row, r: Row): boolean => {
    const over = p.cells[p.cells.length - 1]
    const gap = (over.y - r.y) / r.size
    if (r.cells.length > 1 || p.page !== r.page || isHeading(p) || isHeading(r) || gap < 0.5 || gap > 1.9 || Math.abs(over.size - r.size) > 0.3) return false
    if (!(Math.abs(over.x - r.x) < 2 || Math.abs(over.end - r.end) < 2 || Math.abs(over.x + over.end - r.x - r.end) < 4)) return false
    const [top, under] = [unmarked(over.text), unmarked(r.text)]
    if (HALF_TOWN.test(top) && isPlace(`${top.match(HALF_TOWN)![0]} ${under}`)) return true
    return (OPEN_DATE.test(top) && (DATE.test(top) || top.length < 20 || /[|•·(]\s*\p{L}+\.?$/u.test(top)) && REST_OF_DATE.test(under)) || (ENDS_IN_DATE.test(top) && DASHED_REST.test(under)) || (/,$/.test(top) && under.length < 25 && isPlace(`${top} ${under}`.replace(/^.*[|•·]\s+/, '')))
  }
  return all.reduce<Row[]>((out, r) => {
    const p = out[out.length - 1]
    if (!p || !completes(p, r)) return [...out, r]
    const last = p.cells[p.cells.length - 1]
    const by = /\S[-–—]$/.test(unmarked(p.text)) ? '' : ' '
    out[out.length - 1] = { ...p, text: sewn(p.text, by, r.text), end: Math.max(p.end, r.end), cells: [...p.cells.slice(0, -1), { ...last, text: `${last.text}${by}${r.text}`, end: Math.max(last.end, r.end) }] }
    return out
  }, [])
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
    // "Customer Service Representative" over "Comcast", "GED" over "Penn State": the first is whole.
    const said = title && unmarked(title.text)
    if (said && ((!jobScore(said) && jobScore(r.text) === 2 && !NEEDS_MORE.test(r.text) && !/\s(?:and|&|of|for)$|[/,-]$/i.test(said)) || (jobScore(said) === 2 && !jobScore(r.text) && !/\s(?:at|[-–—|•·])\s|,/.test(said)) || (r.text.includes(' ') && ((hasDegree(said) && !isSchool(said) && isSchool(r.text)) || (isSchool(said) && !hasDegree(said) && hasDegree(r.text)))))) return false
    return !!right && p.cells.length === 2 && r.cells.length === 1 && r.text.length < 45 && !saysDone(r.text) && !p.heading && !isHeading(r) && !startsNew(r) && Math.abs(r.x - title.x) < 1.5 && r.font === title.font && Math.abs(r.size - title.size) < 0.3 && p.page === r.page && p.y - r.y > 0 && p.y - r.y < r.size * 1.5 && title.end + firstWord(r) > right.x - r.size * 1.6 && right.end > margin - r.size * 2
  }
  const joins = (p: Row, r: Row): boolean => {
    // The last word of a line, though it is the name of a section too: "… relating to academic" / "courses".
    const tail = !r.heading && startsLow(r) && p.last === r.font && p.end - p.x > 100
    // "BACHELOR OF ARTS IN" over "EDUCATION", "BACHELOR OF SCIENCE" over "IN NURSING".
    const open = !isHeading(p) && lookOf(p) === lookOf(r) && r.cells.length === 1 && p.page === r.page && (p.y - r.y) / r.size > 0.5 && (p.y - r.y) / r.size < 1.7 && !DATE.test(p.text) && (/\s(?:in|of|and|&|for|at)$/i.test(unmarked(p.text)) || /^(?:IN|OF|AND|FOR|AT|&)\s/.test(r.text))
    if (open && !BULLET.test(r.text) && !p.text.includes('\t')) return true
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
    const flushRight = Math.abs(r.end - p.end) < 1 && Math.abs(r.x - p.x) > 1 && !BULLET.test(p.text)
    const centred = Math.abs(r.x + r.end - p.x - p.end) < 4
    // At the margin, or a little in from it.
    const below = r.x - p.x > -r.size * 0.4 && r.x - p.x < 45
    return !flushRight && (below || centred) && wraps(p, r)
  }
  const out: Row[] = []
  for (const r of all) {
    const p = out[out.length - 1]
    if (p && onward(p, r)) Object.assign(p, { text: p.text.replace('\t', () => ` ${r.text}\t`), y: r.y, cells: [{ ...p.cells[0], end: r.end }, p.cells[1]] })
    else if (p && joins(p, r)) Object.assign(p, { text: sewn(p.text, cutAddress(p, r) || /\p{L}-$/u.test(unmarked(p.text)) ? '' : ' ', r.text), end: r.end, y: r.y, page: r.page, last: r.last })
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
  const all = text.slice(0, LONGEST_TEXT).split(/\r?\n/).map((l) => l.trim())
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
  let page = pages.map((items, n) => joinLabels(atStops(rows(items, n, links[n] ?? [], room, splits[n], guides[n])), guides[n]))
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
  // Each column goes on where it ended on the page before.
  const ends = new Map<string, Ending>()
  const lay = (part: Row[], where = ''): Row[] => {
    const end = ends.get(where) ?? {}
    if (where) ends.set(where, end)
    const out = readTables(part, end, (rows) => markBullets(readingOrder(placeDates(sideCells(joinCut(pairBlocks(rows))))), end.row))
    end.row = out[out.length - 1]
    return out
  }
  const main: Row[] = []
  const side: Row[] = []
  const head: Row[] = []
  for (let n = 0; n < pages.length; n++) {
    const all = flat.filter((r) => r.page === n)
    const s = splits[n]
    const outside = all.filter((r) => !column(r))
    main.push(...lay(outside.filter((r) => !s || r.y >= s.top), s ? '' : 'main'), ...(s ? lay(all.filter((r) => column(r) === wide), 'main') : []))
    const beside = lay(all.filter((r) => column(r) && column(r) !== wide), s ? 'side' : '')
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

/** What the page is, not what is on it. */
const PAGE_TITLE = /^(?:my )?(?:r[eé]sum[eé]|c[aou]r+[iu]c+[ui]l[aeu]m[ -]?vita?e|c\.? ?v\.?|bio[ -]?data)\s*:?$/i
/** The name is set largest. Whatever was drawn before it, it comes first. */
function nameFirst(head: Row[]): Row[] {
  if (!head.length) return head
  const big = biggest(head)
  const others = head.filter((r) => r !== big)
  const i = head.indexOf(big)
  // "OLIVIA" on one line and "MARSDEN" on the next.
  const next = head[i + 1]
  const over = head.slice(0, i).filter((r) => !PAGE_TITLE.test(unmarked(r.text).trim()))
  const two = next && !/\s/.test(big.text.replace(NOT_HEADING, '').trim()) && next.text.split(' ').length < 3 && Math.abs(next.size - big.size) < big.size * 0.05 && big.y - next.y < big.size * 1.8 && /^[\p{L} .'’\u2060-]+$/u.test(next.text)
  if (!two && big.size < most(others, (r) => r.size) * 1.1) return over.length < i && over.length + 1 < head.length ? [...over, ...head.slice(i)] : head
  const name = two ? { ...big, text: `${big.text.replace(NOT_HEADING, '')} ${next.text}` } : big
  return [name, ...head.slice(i + (two ? 2 : 1)), ...over]
}

/** Lines that read as roles: some unbulleted, dated header lines, each followed by bullets. */
function looksLikeEntries(given: string[], title = ''): boolean {
  // A sentence about a job, or a table of them.
  if (given.some((l) => worked(l) || isTableHead(l))) return true
  const ls = given.filter((l) => !DUTIES.test(unmarked(l)))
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
  // "Charity Drive, July 2014", the town, and a sentence about it.
  if (ROLES_IN.test(title) && !bullet.includes(true) && header(0) && ENDS_IN_DATE.test(unmarked(ls[0]).trim()) && ls.length < 12 && ls.slice(1).some((l) => isProse(l) || (l.length > 60 && /[.!]$/.test(l)))) return true
  // Clubs and volunteering, a line each with the dates on the right.
  const onRight = ls.filter((l, i) => dated[i] && l.includes('\t') && !/\p{L}{3}/u.test(l.slice(l.lastIndexOf('\t')).replace(DATE, '')))
  const about = ls.filter((l) => !onRight.includes(l))
  return ROLES_IN.test(title) && !bullet.includes(true) && ((about.length <= onRight.length && ls.every((l) => l.length < 200)) || (onRight.includes(ls[0]) && about.length <= 4 * onRight.length && about.every((l) => isProse(l) || l.length > 60)))
}
const ROLES_IN = /volunteer|leadership|involvement|activit|organi[sz]ation|membership|affiliation|community|service|athletic|experience|clubs?\b|societ|military/i

/** A date that stops half way, and the rest of it. */
const OPEN_DATE = new RegExp(`(?:[-–—]|\\b(?:to|through|until)|\\b${MONTH})\\s*$`, 'i')
/** "… from July" or "… 2022 to 22nd", whatever stands before it. */
const CUT_DATE = new RegExp(`(?:\\b(?:from|since|in|to|till|until|[-–])\\s+(?:${NTH}\\s+)?${MONTH}|${YEAR}(?:\\s+(?:to|till|until)|\\s*[-–])(?:\\s+${NTH})?)\\s*$`, 'i')
const REST_OF_DATE = new RegExp(`^(?:${WHEN}|${SHORT}|${NOW})`, 'i')
const ENDS_IN_DATE = new RegExp(`${WHEN}$`, 'i')
const DASHED_REST = new RegExp(`^[-–—]\\s*${REST_OF_DATE.source.slice(1)}`, 'i')
/** A date range wrapped in a narrow column ("Jan 2021 – Feb" / "2023") back on one line. */
function joinWrappedDates(lines: string[]): string[] {
  const out: string[] = []
  for (const l of lines) {
    const prev = out[out.length - 1]
    if (prev !== undefined && REST_OF_DATE.test(l) && ((OPEN_DATE.test(prev) && DATE.test(prev) && prev.length < 40) || CUT_DATE.test(unmarked(prev).slice(-60)))) out[out.length - 1] = `${unmarked(prev)} ${l}`
    else out.push(l)
  }
  return out
}

/** Rows of tabs or spaces that push a date to the right are one gap. */
/** "404 · 555 · 0126" and "404/555-0126": dots that would cut a phone number in three. */
/** "Date of Birth<tab>: 14/08/2002", "Languages :- Java": the label and its colon belong together. */
const LABELLED = /^((?:[•➢▪*-] ?)?\p{L}[^\t:|]{0,45}?)(?:[\t ]{1,3}:(?:\s{0,3}[-–—])?|:\s{0,3}[-–—])\s{0,3}(?=\S)/u
const tidy = (l: string): string => l.replace(/\s*[│┃ǀ❘｜]\s*/g, ' | ').replace(/(?<!\d)\(?(\d{3})\)?\s?([·•∙])\s?(\d{3})\s?\2\s?(\d{4})(?!\d)/g, '$1-$3-$4').replace(/(?<![\d/])(\d{3})\/(\d{3}-\d{4})(?!\d)/g, '$1-$2').replace(/\f/g, '').trim().replace(/\s+/g, (gap) => (gap.includes('\t') || gap.length > 3 ? '\t' : gap)).replace(LABELLED, '$1: ').replace(/\s?:\s?[-–—]{1,3}\s?(?=[\u2060\u2062\u2063]*$)|\s:(?=[\u2060\u2062\u2063]*$)/, ':')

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

/** What a line of the skills says, cell by cell: a label and what it is about, or only the skills. */
function rowsIn(c: string[]): { label: string; value: string }[] {
  // "Software<tab>SAS, R": the left says what the right lists.
  if (c.length === 2 && !/[,:]/.test(c[0]) && c[0].split(' ').length <= 4 && (/[,:]/.test(c[1]) || c[1].split(' ').length > 4 || LEVEL.test(c[1]))) return [{ label: c[0], value: c[1] }]
  return (c.length > 1 && c.every((v) => v.includes(':')) ? c : [c.join(c[0].endsWith(':') ? ' ' : ', ')]).map((v) => {
    const at = v.indexOf(':')
    return at < 0 ? { label: '', value: v } : { label: clean(v.slice(0, at)), value: clean(v.slice(at + 1)) }
  })
}

function skillRows(ls: string[], wrapped: boolean): { label: string; value: string }[] {
  // "Python • SQL • AWS •": the marks between them are commas here.
  const given = wrapped ? joinRows(ls) : ls
  const lines = given.map((l) => l.replace(BULLET, '').replace(/\s+[•·●▪|](?=\s|$)\s*/g, ', ').replace(/,\s*(?:,\s*)*(?=[\u2060]*$)/, ''))
  const marked = new Set<string[]>()
  const cells = lines.map((l, i) => {
    const c = l.split('\t').map(clean).filter(Boolean)
    if (BULLET.test(given[i])) marked.add(c)
    return c
  }).filter((c) => c.length)
  // One skill to a line or a cell, as web builders set them: a single row, comma separated.
  const all = cells.flat()
  if (all.length >= 3 && all.every((v) => !/[,:]/.test(v) && v.split(' ').length <= 4) && !cells.some((c) => c.length === 2 && LEVEL.test(c[1]))) return [{ label: '', value: all.join(', ') }]
  const items = new Set<{ label: string; value: string }>()
  const rows = cells.flatMap((c) => {
    const made = rowsIn(c)
    if (marked.has(c)) made.forEach((r) => items.add(r))
    return made
  })
  // Labels set in their own column come out on a line of their own:
  // "Languages" then "Python, SQL". Pair them back up.
  const isLabel = (r: { label: string; value: string }): boolean => !r.label && r.value.split(' ').length <= 3 && !r.value.includes(',')
  const under = new Set<{ label: string; value: string }>()
  const paired = rows.filter((row, i) => {
    const next = rows[i + 1]
    if (!isLabel(row) || !next || next.label || isLabel(next) || (!next.value.includes(',') && next.value.split(' ').length < 6 && !(items.has(next) && !items.has(row)))) return true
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

const DECLARED = /^i,? (?:the undersigned,? )?(?:do )?(?:hereby |solemnly )*(?:declare|certify|affirm|state)\b/i
const REFERENCES = /^(?:\p{L}+ )?(?:references|referees)$/iu
const PERSON = /^(?:(?:Mr|Ms|Mrs|Mx|Dr|Prof)\.? )?\p{Lu}[\p{L}.'’-]*(?: \p{Lu}[\p{L}.'’-]*){1,3}(?:, ?(?:RN|MD|Ph\.?D\.?|Ed\.?D\.?|MBA|MSN|BSN|DDS|Esq\.?|Jr\.?|Sr\.?))*$/u
/** References in blocks, a name over a job, a phone number and an email, or two of them side by side: one line for each person. */
function people(given: string[]): string[] | null {
  const rows = given.map((l) => l.replace(BULLET, '').split('\t').map(clean).filter(Boolean))
  const isName = (l: string): boolean => PERSON.test(l) && !EMPLOYER.test(l) && jobScore(l) < 2
  const wide = rows[0]?.length > 1 && rows[0].every(isName) && rows.every((r) => r.length === rows[0].length)
  const lines = wide ? rows[0].flatMap((_, n) => rows.map((r) => r[n])) : rows.map((r) => r.join(', '))
  const out: string[][] = []
  for (const l of lines) {
    const last = out[out.length - 1]
    if (!last || (isName(l) && last.some((x) => PHONE.test(x) || EMAIL.test(x)))) out.push([l])
    else last.push(l)
  }
  return out.every((p) => p.length > 1 && p.length < 8 && isName(p[0]) && p.some((x) => PHONE.test(x) || EMAIL.test(x))) ? out.map((p) => p.join(', ')) : null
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
    // "ServSafe" over "June 2022 to June 2027".
    else if (prev && !DATE.test(prev) && ONLY_DATE.test(unmarked(l).trim())) whole[whole.length - 1] = `${prev.replace(/[\u2060\s,]+$/, '')}, ${l}`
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
const LONGEST_TEXT = 500_000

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

/** What a heading that isn't known by name still ends with: "COMMUNITY OUTREACH", "SELECTED ACCOMPLISHMENTS". */
const HEADING_ENDS =
  /\b(?:abilities|accomplishments|achievements|activities|affiliations|appearances|appointments|associations|awards|background|certificates|certifications?|competencies|contributions|courses|coursework|conferences|credentials|details|development|engagements?|exhibitions|experiences?|expertise|fellowships|grants|highlights|history|hobbies|hono[u]?rs|information|interests|involvement|knowledge|languages|leadership|licen[cs]es|memberships|objective|organi[sz]ations|outreach|patents|performances|presentations|proficiencies|profile|projects|publications|qualifications|recognition|references|scholarships|skills|strengths|summary|training|travel|volunteering)$/i

/** In capitals and not a heading by name: the employer, the degree or the school of an entry, rather than a section of its own?
 *  `above` is what its section holds so far, and `next` the line below. */
function partOfEntry(line: string, above: readonly string[], next: string, kind: Kind, title: string): boolean {
  const l = line.replace(/[:|]+$/, '').trim()
  if (kind === 'contact' || headingWords(l.replace(/[^A-Z]/g, ''))) return false
  const prev = above[above.length - 1]
  // Right under a heading stands what the section holds, for a section isn't empty.
  if (prev === undefined) return true
  const shape = (t: string): string => (BULLET.test(t) ? 'list' : DATE.test(t) || jobScore(t) || isSchool(t) || hasDegree(t) ? 'header' : 'text')
  // Set the way the section began: capitals, over the same kind of line.
  if (above.length > 1 && inCapitals(above[0].split('\t')[0]) && !jobScore(above[0]) && shape(above[1]) === shape(next) && (shape(next) === 'header' || !HEADING_ENDS.test(l))) return true
  if (HEADING_ENDS.test(l)) return false
  if (kind === 'education') return isSchool(l) || hasDegree(l) || (!BULLET.test(prev) && isSchool(prev) !== hasDegree(prev))
  // "SQL", "HVAC", "UPS" and "SAP ERP" are always in capitals.
  const short = l.length < 10 && /^[A-Z&/+-]{1,6}(?: [A-Z&/+-]{1,6})?$/.test(l)
  if (kind !== 'experience' && kind !== 'projects' && !ROLES_IN.test(title)) return short || above.every(inCapitals)
  if (EMPLOYER.test(l) || (short && shape(next) === 'header')) return true
  // Under a title and its dates that don't say where yet.
  const header = !BULLET.test(prev) && prev.length < 90 && !isProse(prev) && (DATE.test(prev) || !!jobScore(prev))
  const before = above[above.length - 2]
  return header && (before === undefined || BULLET.test(before) || isProse(before) || DATE.test(before)) && (above.some((x) => BULLET.test(x) || DATE.test(x)) || !splitJob(prev))
}

/** The names of a resume's main sections, which are nothing else. */
const MAIN = /^(?:(?:work|professional|organi[sz]ational|industry|job) experience|(?:employment|career|work|job) (?:history|details)|(?:career|professional) (?:objective|summary)|education(?:al)? (?:qualifications?|details|background|profile)|academic (?:details|profile|qualifications?|background|projects?)|scholastics|projects? (?:details|undertaken|handled)|(?:technical|key|computer|it) skills?|(?:technical |key )?skill (?:set|areas)|(?:core|key) competencies|computer (?:proficiency|knowledge)|personal (?:details|information|data|dossier|particulars|strengths)|languages known|linguistic abilities|(?:extra|co)[- ]?curricular activities|achievements (?:&|and) awards|awards (?:&|and) recognitions?|certifications (?:&|and) trainings?|hobbies(?: (?:&|and) interests)?|personal profile|strengths|interests|internships?|industrial training|declaration)\s*:?$/i

const LONE_BULLET = new RegExp(`^\\s*(?:${MARK.split('|')[0]}|[oØüvq])\\s*$`, 'u')
/** Copied out of some PDFs, a bullet stands on a line of its own, above its words. */
function joinLoneBullets(lines: string[]): string[] {
  const out: string[] = []
  let mark = ''
  for (const l of lines) {
    if (LONE_BULLET.test(l)) {
      if (mark) out.push(mark)
      mark = l.trim()
    } else if (mark && l.trim()) {
      out.push(BULLET.test(l.trim()) ? l : `${mark} ${l.trim()}`)
      mark = ''
    } else if (!mark) out.push(l)
  }
  return mark ? [...out, mark] : out
}

const TITLE_WORDS = /^(?:(?:a|my|the|sample|example|general|purpose|professional|personal|industry|employer|job|career|specific|chronological|functional|combination|hybrid|targeted|federal|academic|updated|current|master|entry|level|student|graduate|college|draft|final|copy|of|for)\b[\s-]*)+$/i
/** The lines above the first heading, made ready to read: "RESUME", "Curriculum Vitae" or "General Purpose Resume" is what the page is,
 *  not a name, though "Jane Doe – Resume" has it in it; and "JANE" over "DOE" is one name. */
function tidyTop(top: string[]): string[] {
  const called = /(?<!\p{L})(?:resume|résumé|resumé|c[aou]r+[iu]c+[ui]l[aeu]m[ -]?vita?e|c\.?v\.?|bio[ -]?data)(?!\p{L})/iu
  const lines = top.flatMap((line, i) => {
    const l = i > 5 ? line : line.replace(called.test(line) ? /[\u2060\u2062\u2063]+$/ : /$^/, '').replace(/^(?:full )?name\s*:\s*/i, '').replace(/^(?:\p{L} ){3,}\p{L}$/u, (w) => (called.test(w.replace(/ /g, '')) ? w.replace(/ /g, '') : w))
    if (top.length < 2 || i > 5 || l.length > 60 || !called.test(l) || EMAIL.test(l) || URL.test(l)) return [l]
    const rest = l.replace(called, ' ').replace(/^[\s:|–—-]*(?:of|for)\b|[’']s(?=\s*$)/gi, ' ').replace(/^[\s:|,–—(-]+|[\s:|,–—)-]+$/g, '').trim()
    return !rest || TITLE_WORDS.test(rest) ? [] : /^(?:\p{Lu}[\p{L}.'’-]*(?: |$)){2,4}$/u.test(rest) && !/:$/.test(l.trim()) ? [rest] : [l]
  })
  const [first = '', second = ''] = lines.map(unmarked)
  const mail = lines.join(' ').match(EMAIL)?.[0].toLowerCase() ?? ''
  const signs = (w: string): boolean => mail.includes(w.toLowerCase().replace(/[^\p{L}]/gu, ''))
  const word = /^\p{Lu}[\p{L}'’-]+$/u
  if (word.test(second) && !jobScore(second) && !headingKind(second, false) && inCapitals(first) === inCapitals(second) && (word.test(first) || (/^(?:\p{Lu}[\p{L}.'’-]*(?: |$)){2,3}$/u.test(first) && signs(second)))) return [`${first} ${second}`, ...lines.slice(2)]
  // "Whitfield, Karen", but not "Whitfield, RN".
  const [, last, given] = first.match(/^(\p{Lu}[\p{L}'’-]+), (\p{Lu}[\p{L}'’-]+(?: \p{Lu}\.?)?)$/u) ?? []
  if (last && (/^\p{Lu}\p{Ll}{2,}/u.test(given) || (given.length > 3 && signs(given.split(' ')[0]))) && !/^(?:Esq|Jr|Sr|PhD)\b/i.test(given)) return [`${given} ${last}`, ...lines.slice(1)]
  return lines
}
/** What some resumes say about the person, not how to reach them: "Date of Birth: 14/08/2002", "Languages Known : English, Hindi". */
const PERSONAL =
  /^((?:father|mother|husband|spouse|guardian)(?:[’']?s)? ?(?:name|occupation)|name of (?:father|mother|husband|spouse)|date of birth|d\.? ?o\.? ?b\.?|birth ?(?:date|place)|place of birth|age|gender|sex|nationality|citizenship|religion|caste|category|marital status|civil status|blood group|height|weight|languages?(?: known| spoken)?|linguistic abilities|mother tongue|(?:hobbies|interests)(?: (?:and|&) (?:hobbies|interests))?|(?:permanent|native|home ?town|correspondence|communication|postal) ?address|native(?: place)?|home ?town|address for (?:communication|correspondence)|(?:pan|aadhaa?r)(?: (?:no\.?|number|card))*|passport(?: (?:no\.?|number|details|status))?|visa(?: status)?|driving licen[cs]e(?: no\.?)?|strengths?|weakness(?:es)?|notice period|(?:current|expected) (?:ctc|salary)|availability|work (?:permit|authori[sz]ation|status))\s*(?::|\t|\s[-–]\s)[\s:]*(?=\S)/i
/** "Languages Known English, Hindi": the colon got lost, or the gap between two cells of a table. */
const UNSPLIT = /^(languages? known|marital status|permanent address|date of birth|father[’']?s? name|name of father|passport (?:no\.?|number)|blood group|nationality|gender|hobbies|interests) (?=[\p{Lu}\d])/iu
/** The rows of a table of them: "Gender<tab>Female<tab>Nationality<tab>Indian" says two things. */
function personalRows(line: string): string[] {
  const cells = line.replace(BULLET, '').split('\t').map(clean).filter((c) => /[\p{L}\p{N}]/u.test(c))
  if (cells.length > 1 && cells.every((c) => PERSONAL.test(c))) return cells
  if (cells.length === 4 && [cells[0], cells[2]].every((c) => PERSONAL.test(`${c}: x`))) return [`${cells[0]}: ${cells[1]}`, `${cells[2]}: ${cells[3]}`]
  const [first = '', ...rest] = cells
  return [rest.length ? `${first.replace(/:$/, '')}${first.includes(': ') ? ', ' : ': '}${rest.join(', ')}` : clean(line.replace(BULLET, '').replace(PERSONAL, '$1: '))]
}
/** "560066" or "560 066", the PIN code an address in India ends with. */
const PIN = /(?:^|[\s,–-])[1-9]\d{2} ?\d{3}(?=\s*(?:$|[,.|()]))/
const isAddress = (s: string): boolean => STREET.test(s) || (s.length < 200 && s.includes(',') && (PIN.test(s.replace(PHONE, '')) || /^(?:flat|house|h\.? ?no|door no|d\.? ?no|plot|villa|block|room|no)\b\.?[^,]*\d/i.test(s) || /^#? ?[A-Z]?[-/]?\d{1,4}[A-Z]?(?:[-/]\d+)*,/.test(s)))
/** An address over two lines or three: each ends in a comma. */
const wholeAddress = (lines: string[]): string[] =>
  lines.reduce<string[]>((out, l) => {
    const prev = out[out.length - 1]
    if (out.length > 1 && /,$/.test(prev) && l.length < 80 && !EMAIL.test(l) && !PHONE.test(l) && !PERSONAL.test(l)) out[out.length - 1] = `${prev} ${l}`
    else out.push(l)
    return out
  }, [])
/** "Address: Flat 12, Green Meadows, Pune": where someone lives, whatever it looks like. */
const LIVES = /^(?:(?:current|home|mailing|present|residential|postal|communication|correspondence) )?(?:address|location|residence)\s*:\s*([^|•\t]{2,160})$/i
/** "Location: Austin, TX": the words before it are not part of the address. */
const PLACE_LABEL = /(^|[|•·∙●▪◆⋅\t]\s*)(?:(?:current |home |mailing |permanent |present |residential |postal |communication |correspondence )?(?:location|address|residence)|based in|city|lives in)\s*:\s*/gi

/** `wrapped`: long lines are broken to fit a page, as in a PDF. Word text has whole paragraphs. */
export function parseResumeText(input: string, wrapped = true): ResumeData {
  // No resume runs this long, nor does a line in one; a file made to stall the import might.
  const given = joinLoneBullets(input.slice(0, LONGEST_TEXT).split(/\r?\n/).flatMap((l) => (l.length > LONGEST ? l.match(new RegExp(`.{1,${LONGEST}}`, 'gsu'))! : [l])))
  const tidied = joinWrappedDates((wrapped ? given : unwrap(given)).map(tidy).filter((l) => /[\p{L}\p{N}]/u.test(l) && !RULE.test(l)))
  const lines = (wrapped ? tidied.flatMap((l, i) => (i ? splitHeading(withoutNote(l)) : [l])) : sideHeadings(tidied)).map((l, i) => (i ? withoutNote(l) : l))
  // Right under the contact details, a heading that isn't known by name is told by how it ends: "KEY ATTRIBUTES AND INTERESTS".
  const reached = lines.findIndex((l) => EMAIL.test(l) || PHONE.test(l))
  const found = lines.findIndex((l, i) => i > 0 && headingKind(l, i > 1 && reached >= 0 && i > reached && HEADING_ENDS.test(l)))
  const firstHeading = found < 0 ? Math.min(lines.length, 6) : found
  const above = wholeAddress(tidyTop(lines.slice(0, firstHeading)))
  // Contact details with a heading of their own (a side column) belong with the ones at the top.
  const contactAt = lines.findIndex((l) => headingKind(l, false)?.[0] === 'contact')
  const contactEnd = contactAt < 0 ? -1 : lines.findIndex((l, i) => i > contactAt && headingKind(l))
  if (contactAt >= 0 && /personal|bio|dossier/i.test(lines[contactAt])) for (let i = contactAt + 1; i < (contactEnd < 0 ? lines.length : contactEnd); i++) lines[i] = lines[i].replace(BULLET, '').replace(UNSPLIT, '$1: ')
  const details = contactAt < 0 ? [] : wholeAddress(lines.slice(contactAt + 1, contactEnd < 0 ? undefined : contactEnd))
  // "Date of Birth: …" under the name is a personal detail too.
  const about = above.filter((l, i) => i && PERSONAL.test(l))
  const labelled = clean([...above, ...details].map((l) => l.match(LIVES)?.[1] ?? '').find((l) => /\p{L}/u.test(l) && !EMAIL.test(l)) ?? '')
  const top = above.filter((l) => !about.includes(l)).map((l) => l.replace(PLACE_LABEL, '$1'))
  // Advice at the top of a Word template is not a name, nor are the contact details above one:
  // that is the first short line in capitals or Title Case.
  const opening = top[0]?.replace(EMAIL, '').replace(PHONE, '').split(BETWEEN).map(clean).find(Boolean) ?? ''
  if (STREET.test(opening) || isPlace(opening) || !/\p{L}{2}/u.test(opening) || (top[0]?.length > 60 && /[.!?:]$/.test(clean(top[0])))) {
    const at = top.findIndex((l) => /^(?:\p{Lu}[\p{L}.'’-]*(?: |$)){2,4}$/u.test(clean(l)))
    if (at > 0) top.unshift(...top.splice(at, 1))
  }
  const contactLines = details.filter((l) => !PERSONAL.test(l) && !DECLARED.test(l)).map((l) => l.replace(PLACE_LABEL, '$1'))
  const topText = unmarked([...top, ...contactLines].join(' | '))

  // An email's domain is not a website.
  const urls = [...new Set((topText.replace(new RegExp(EMAIL, 'g'), ' ').match(URL) ?? []).map((u) => u.replace(/[.;:)]+$/, '')))]
  const email = topText.match(EMAIL)?.[0] ?? ''
  const phone = clean(topText.replace(EMAIL, ' ').match(PHONES)?.[0] ?? '')
  let name = clean(top[0]?.replace(BULLET, '').replace(EMAIL, '').replace(PHONE, '').split(BETWEEN)[0] ?? '')
  const second = clean(top[1] ?? '')
  // "San Luis Obispo • 93405" and "linkedin.com/in/ana" are not what someone does.
  const reach = isAddress(second) || CITIES.has(second) || (!!labelled && second === labelled) || /\b\d{5}(?:-\d{4})?$/.test(second) || EMAIL.test(second) || PHONE.test(second) || isArea(second) || !/\p{L}/u.test(second.replace(URL, ''))
  // LinkedIn headlines run long: "Operations Manager | Supply Chain | Lean Six Sigma", with the town below.
  const short = second.length < 80 || (second.length < 240 && second.includes(' | ') && isArea(clean(top[2] ?? '')))
  let headline = !reach && short && !/[.!?]$/.test(second) ? second : ''
  const [, only = '', does = ''] = name.match(/^(\p{Lu}[\p{L}.'’-]+(?: \p{Lu}[\p{L}.'’-]*){1,3}), (.{4,60})$/u) ?? []
  const asTyped = name
  if (!headline && jobScore(does) === 2 && /\p{Ll}{3}/u.test(does)) [name, headline] = [only, does]
  // "Mr. Rahul Verma".
  name = name.replace(/^(?:mr|mrs|ms|miss|shri|smt|kum)\b\.?\s+(?=\p{L})/iu, '')
  const words = name.split(' ')
  if (words.length > 4 && !headline && !/,/.test(name)) {
    headline = words.slice(2).join(' ')
    name = words.slice(0, 2).join(' ')
  }
  const parts = topText.split(BETWEEN).map((p) => clean(p.replace(MAIL_AT, '').replace(PHONE_AT, '').replace(/(?:,\s*)+$|^(?:\s*,)+/g, '')))
  const street = labelled || (parts.find(isAddress) ?? '')
  const zip = parts.findIndex((p) => /^\d{5}(?:-\d{4})?$/.test(p))
  const town = zip > 0 && CITY.test(parts[zip - 1]) && parts[zip - 1] !== name ? `${parts[zip - 1]} ${parts[zip]}` : undefined
  const place = parts
    .map((p) => p.replace(STREET, '').replace(/^,\s*/, ''))
    .find((p) => (/^\p{Lu}[\p{L} .'’-]+,\s*(?:\p{Lu}[\p{L} .]+(?:\s\d{5}(?:-\d{4})?)?|\d{5})$/u.test(p) || isArea(p)) && !EMAIL.test(p) && p !== headline && p !== name && p !== asTyped) ?? town ?? parts.find((p) => CITIES.has(p) && p !== headline && p !== name && p !== asTyped)
  const location = street && place && !street.includes(place) ? `${street}, ${place}` : street || place || ''
  // Sentences under the name with no heading: a summary. Better there than lost.
  const loose = top.slice(1).filter((l, i) => !isAddress(l) && !(labelled && clean(l) === labelled) && !(town && l.includes(parts[zip])) && !(i === 0 && headline) && !EMAIL.test(l) && !PHONE.test(l) && !(l.match(URL) && l.length < 90) && clean(l) !== place && clean(l) !== name)

  const sections: Section[] = loose.join(' ').length > 40 ? [{ id: newId(), kind: 'text', title: 'Summary', body: clean(loose.join(' ')) }] : []
  let current: { kind: Kind; title: string; lines: string[]; heading?: string } | null = null
  const headings: string[] = []
  const guesses: Guess[] = []
  /** What stands at the top of the page already: "Name: Ana Diaz", "Mobile: 98765 43210". */
  const atTop = (l: string): boolean => {
    const said = clean(l.replace(/^[^:]{0,40}:\s*/, ''))
    return !said || said === name || said === location || (!!email && l.includes(email)) || (!!phone && l.replace(/\D/g, '').endsWith(phone.replace(/\D/g, '').slice(-10))) || urls.some((u) => l.includes(u))
  }
  let told = !about.length
  const personal = (heading: string | undefined, ls: string[]): void => {
    const items = [...(told ? [] : about), ...ls].flatMap(personalRows)
    told = true
    const title = !heading || /contact|touch/i.test(heading) ? 'Personal Details' : heading
    headings[sections.length] = title
    if (items.length) sections.push({ id: newId(), kind: 'list', title, items: items.map((text) => ({ id: newId(), text })) })
  }
  const push = (): void => {
    if (!current || !current.lines.length) return
    const { kind, title, lines: ls } = current
    if (kind === 'contact') {
      // Under "Contact" only what is plainly about the person; under "Personal Details" all that isn't at the top already.
      const own = /personal|bio|dossier/i.test(current.heading ?? '') || ls.some((l) => PERSONAL.test(l))
      return personal(current.heading, ls.filter((l) => PERSONAL.test(l) || (own && /personal|bio|dossier/i.test(current!.heading ?? '') && !atTop(l))))
    }
    // "PERSONAL PROFILE" with a date of birth and a nationality is no summary.
    if (kind === 'summary' && ls.length > 1 && ls.filter((l) => PERSONAL.test(l.replace(BULLET, ''))).length > ls.length / 2) return personal(current.heading ?? title, ls)
    headings[sections.length] = current.heading ?? title
    if (kind === 'summary' && ls.filter((l) => BULLET.test(l)).length < 2) sections.push({ id: newId(), kind: 'text', title, body: clean(ls.map((l) => l.replace(BULLET, '')).join(' ')) })
    else if (kind === 'skills') sections.push({ id: newId(), kind: 'skills', title, items: skillRows(ls, wrapped).map((r) => ({ id: newId(), ...r })) })
    // Leadership or Volunteering set as roles (a dated header over bullets) stay entries.
    else if (REFERENCES.test(title)) sections.push({ id: newId(), kind: 'list', title, items: (people(ls) ?? listItems(ls, wrapped)).map((text) => ({ id: newId(), text })) })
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
  const seen = new Set<Kind>()
  /** "Educational Qualifications" where the headings before it were in capitals: some people mix them. Only the main sections, once each. */
  const mixed = (l: string): boolean => {
    const kind = l.length < 40 && !l.endsWith(NOT_HEADING) ? headingKind(l, false)?.[0] : undefined
    const main = MAIN.test(l) || (/^(?:experience|education|contact)$/.test(kind ?? '') && l.includes(' ') && !/^(?:relevant|related|selected|other|additional|notable|key|previous|earlier)\b/i.test(l))
    return !!kind && main && (kind === 'list' || !seen.has(kind) || /^(?:personal|declaration|strengths|interests)/i.test(l)) && !(current?.kind === 'skills' && (kind === 'skills' || /^(?:interests|hobbies)/i.test(l))) && !(current && !current.lines.length)
  }
  const marked = lines.some((l) => l.endsWith(IS_HEADING))
  const called = lines.slice(top.length).filter((l) => headingKind(l, false))
  // "leadership" is a word in a list where the headings start with a capital.
  const small = (l: string): boolean => /^\p{Ll}/u.test(l)
  const capital = called.some((l) => !small(l))
  const named = called.filter((l) => !(capital && small(l)))
  // Where none of the headings known by name is in capitals, or each has a colon or an empty line above it, neither has any other.
  const spaced = new Set(given.flatMap((l, i) => (i && !given[i - 1].trim() ? [tidy(l)] : [])))
  const alike = (l: string): boolean => (!named.length || named.some(inCapitals)) && (named.length < 2 || /:$/.test(l) || !named.every((n) => /:$/.test(n))) && (named.length < 3 || spaced.has(l) || !named.every((n) => spaced.has(n)))
  // "Community Outreach" on a line of its own, set like the headings known by name: each with an empty line above it, or a colon, and none in capitals.
  const alone = named.length > 2 && !named.some(inCapitals) ? (named.every((n) => spaced.has(n)) ? (l: string) => spaced.has(l) : named.every((n) => /:$/.test(n)) ? (l: string) => /:$/.test(l) : null) : null
  const titled = (l: string): boolean => !!alone?.(l) && /^\p{Lu}[\p{L} &'’-]{4,39}:?$/u.test(l) && HEADING_ENDS.test(l.replace(/:$/, '')) && !jobScore(l) && current?.kind !== 'skills'
  for (const [i, line] of lines.slice(top.length).entries()) {
    const again = line.length < 80 && CONTINUED.test(line) && headingKind(line.replace(CONTINUED, ''))
    if (again && again[0] === current?.kind) continue
    // The sentence resumes in India close with, where it has no heading of its own.
    if (DECLARED.test(line) && current && !/declaration/i.test(current.title)) {
      push()
      current = { kind: 'summary', title: 'Declaration', lines: [] }
    }
    const l = again ? line.replace(CONTINUED, '') : line
    const sure = l.endsWith(IS_HEADING)
    const h = !sure && !mixed(l) && ((capsHeadings && !inCapitals(l)) || (capital && small(l)) || (marked && !inCapitals(l))) ? null : (headingKind(l) ?? (titled(l) ? (['list', l.replace(/:$/, '')] as [Kind, string]) : null))
    // "Volunteer" under "Habitat for Humanity<tab>2019 – 2021" is what someone was there.
    const over = current?.lines[current.lines.length - 1] ?? ''
    const next = lines[top.length + i + 1] ?? ''
    if (h && !sure && current && jobScore(l) === 2 && DATE.test(over) && !BULLET.test(over) && !jobScore(clean(over.replace(DATE, '')))) current.lines.push(l)
    // A section isn't empty: a name in capitals right above the next heading belongs to the entry over it.
    else if (h && !sure && current && inCapitals(l) && !headingKind(l, false) && (!alike(l) || !next || headingKind(next, false) || partOfEntry(l, current.lines, next, current.kind, current.title))) current.lines.push(l)
    else if (h) {
      capsHeadings ??= inCapitals(l)
      seen.add(h[0])
      push()
      current = { kind: h[0], title: h[1], lines: [], heading: headingTitle(clean(unmarked(l).replace(HEADING_MARK, ''))) }
    } else current?.lines.push(l)
  }
  push()
  if (!told) personal(undefined, [])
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

/** The text of a Word file with its headings marked, where they have no style of their own: lines set like the ones known by name are headings too,
 *  and one in capitals that is set another way isn't. `looks` says how each line is set (importer.rs). */
export function wordHeadings(text: string, looks: readonly string[] = []): string {
  // A file made to stall the import might be endless, or one endless line. No heading is.
  const lines = text.slice(0, LONGEST_TEXT).split('\n')
  const said = lines.map((l) => withoutNote(tidy(l.slice(0, 200))))
  const sets = new Map<string, number[]>()
  for (const [i, l] of said.entries()) {
    if (!looks[i] || !l) continue
    const set = sets.get(looks[i])
    if (set) set.push(i)
    else sets.set(looks[i], [i])
  }
  const headings = new Set<number>()
  const others = new Set<number>()
  // The name stands above the email and the phone number, and may be set just like the headings.
  const reached = said.slice(0, 14).findIndex((l) => EMAIL.test(l) || PHONE.test(l))
  // The lines with words next to each.
  const worded = said.flatMap((l, i) => (l && !RULE.test(l) ? [i] : []))
  const place = new Map(worded.map((i, n) => [i, n]))
  const beside = (i: number, by: number): string => said[worded[place.get(i)! + by]] ?? ''
  // Most of the words are in the size of the text.
  const words = new Map<number, number>()
  const sizeOf = (look: string): number => parseInt(look) || 0
  for (const [look, set] of sets) words.set(sizeOf(look), (words.get(sizeOf(look)) ?? 0) + set.reduce((n, i) => n + lines[i].length, 0))
  const body = [...words].reduce((a, b) => (b[1] > a[1] ? b : a), [0, 0])[0]
  for (const [look, set] of sets) {
    const plain = set.every((i) => said[i].length <= 60 && !/[\t@]|[.,;]$/.test(said[i]) && !DATE.test(said[i]) && !BULLET.test(said[i]))
    const known = set.filter((i) => headingKind(said[i], false))
    if (!plain || known.length < 2 || known.length / set.length <= (body && sizeOf(look) > body ? 0.3 : 0.5)) continue
    known.forEach((i) => headings.add(i))
    const rest = set.filter((i) => !headings.has(i) && !(i < reached && !/:$/.test(said[i])))
    const mine = new Set(set.map((i) => said[i]))
    const [capitals, colons] = [known.every((i) => inCapitals(said[i])), known.every((i) => said[i].endsWith(':'))]
    // Where employers are set just like the headings, the look says nothing about any other line.
    const heads = (i: number): boolean => {
      const l = said[i]
      const [over, under] = [beside(i, -1), beside(i, 1)]
      return inCapitals(l) === capitals && isTitled(l) && (!colons || l.endsWith(':')) && !/\d/.test(l) && !jobScore(l) && !hasDegree(l) && !isSchool(l) && !EMPLOYER.test(l) && !mine.has(over) && !!under && !mine.has(under) && !(jobScore(over) === 2 && !BULLET.test(over) && !isProse(over) && !/[.!]$/.test(over)) && (jobScore(under) < 2 || DATE.test(under) || HEADING_ENDS.test(l))
    }
    const all = rest.every(heads)
    rest.forEach((i) => (all ? headings : others).add(i))
  }
  if (!headings.size) return text
  return lines.map((l, i) => (headings.has(i) ? l.trimEnd() + IS_HEADING : !others.has(i) && inCapitals(unmarked(l)) && !l.endsWith(NOT_HEADING) ? l + NOT_HEADING : l)).join('\n')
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
  'You convert resume text into structured JSON. Copy wording exactly: never rewrite, summarize, improve or invent anything. Keep every bullet. Put dates as written. Use "entries" for jobs, education and projects (title = role/degree/project, subtitle = organisation or tech), "skills" for label: value rows, "list" for simple items, "text" for a summary paragraph. Fill unused fields with empty strings or empty arrays. <email>, <phone>, <street>, <id> and <birthday> stand for details that were left out: copy them as they are, each where it stands or into the field it belongs in.'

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

// "2019-present" and "2019 – Present" are the same words.
const tokens = (s: string): string[] => (s.toLowerCase().normalize('NFKC').match(/[\p{L}\p{N}][\p{L}\p{N}'’+#.]*[\p{L}\p{N}+#]|[\p{L}\p{N}]/gu) ?? []).filter((w) => w.length > 2)

// Headings and link labels may be renamed (Profile → Summary); only content must survive. The first row: words around
// the facts, as in "Currently working as a … from …" or "Passed B.Com from …".
const LABELS = new Set(
  (
    'the and for with from since currently presently working worked passed completed cleared year present current till date now mrs miss shri smt ' +
    'career objective executive employment technologies stack personal details information profile summary about contact selected technical professional relevant key core experience employment work history education skills projects certifications awards honors publications languages interests links portfolio website github linkedin https http www'
  ).split(' ')
)
/** "E-Mail ID:", "Mob.", "Contact No:" and the like, before what they name. */
const REACH_LABEL = /^(?:(?:e-?)?mail|mob(?:ile)?|cell|(?:tele)?ph(?:one)?|tel|contact|whats ?app|address|location|name|full name|linked ?in|git ?hub|web ?site|portfolio)\.?(?: ?(?:id|address|nos?|numbers?|profile))?\b\.?\s*(?:[:–-]\s*[-–—]?|$)\s*/i

/** The lines of a file without what only says where something goes: headings, the names of a table's columns, labels. */
const onlySaid = (source: string): string =>
  source
    .slice(0, LONGEST_TEXT)
    .split('\n')
    .flatMap((line) => {
      const l = unmarked(tidy(line.slice(0, LONGEST)))
      if (isTableHead(l) || OVER_BULLETS.test(l) || PAGE_TITLE.test(l)) return []
      return l.split(/\t|\s*[|•·]\s*/).map((c) => (headingKind(withoutNote(c), false) ? '' : c.replace(FORM_LABEL, '').replace(REACH_LABEL, '').replace(PROJECT_NAME, '')))
    })
    .join('\n')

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
  const inSource = words(onlySaid(source))
  const inOut = words(contentText(data))
  const missing = [...inSource].filter((w) => !inOut.has(w))
  const typed = words(source)
  const added = [...inOut].filter((w) => !typed.has(w))
  // A few strays are normal (a word split across lines, a heading the AI named).
  const limit = Math.max(3, inSource.size * 0.03)
  return { missing, added, ok: missing.length <= limit && added.length <= limit }
}
