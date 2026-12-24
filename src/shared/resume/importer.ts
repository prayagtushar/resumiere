import type { Entry, ResumeData, Section } from './types'
import { STREET } from './address'
import { opensWithAction } from './score'
import { newId } from './types'

type Kind = 'summary' | 'experience' | 'education' | 'projects' | 'skills' | 'list' | 'contact'

const HEADINGS: [RegExp, Kind, string][] = [
  [/^(personal |professional |career |executive )?(summary|profile|objective|statement|overview|about( me)?)( of qualifications)?$/i, 'summary', 'Summary'],
  [/^summary of skills$|^skills summary$/i, 'list', ''],
  [/^(contact|contact (me|info|information|details)|personal (details|info|information)|get in touch)$/i, 'contact', 'Contact'],
  [/^research interests$/i, 'summary', 'Research Interests'],
  [/^(academic |faculty |research )?appointments$|^teaching( experience)?$|^research experience$/i, 'experience', ''],
  [/^(work |professional |relevant |industry |clinical |career |other |additional )?(experience|employment( history)?|work history|career history|internships?)$/i, 'experience', 'Experience'],
  [/^education( (and|&) .*)?$|^academics?$|^academic (background|history|qualifications)$/i, 'education', 'Education'],
  [/^(personal |selected |side |academic |key )?projects?$|^open[ -]source( contributions)?$/i, 'projects', 'Projects'],
  [/^(technical |core |key |professional |relevant |hard |soft )?skills( (and|&) .*)?$|^technologies$|^tech(nical)? stack$|^tools$/i, 'skills', 'Skills'],
  [/^(professional|work|career) background$/i, 'experience', 'Experience'],
  [/^(core |key |technical )?(competenc(ies|e)|strengths|proficiencies)$|^areas? of expertise$|^expertise$/i, 'skills', ''],
  [/^volunteer(ing)? experience$/i, 'list', ''],
  [/^(?!.*\bwith\b)(?:[\p{L}'’]+(?:\s*[&/,-]\s*|\s+)){1,6}experience$/iu, 'experience', ''],
  [/^(?:(?:relevant|related|selected|academic|student|campus|community|extra-?curricular|professional|leadership|athletic|volunteer|and|&) )*(?:coursework|course work|courses|involvement|organi[sz]ations|activities|memberships)$/i, 'list', ''],
  [/^(certifications?|certificates?|licen[sc]es?|awards?( (and|&) honou?rs)?|honou?rs|achievements|publications|talks|languages|interests|activities|volunteer(ing)?( experience)?|leadership|extracurriculars?|(career |key |selected )?(highlights|accomplishments)|volunteer work|hobbies|training|professional development|community( involvement| service)?|courses|coursework|(invited )?talks|speaking( (and|&) .*)?|presentations|grants( (and|&) awards)?|(selected )?publications|service|patents|memberships|affiliations|references)$/i, 'list', '']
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
const BULLET = /^(?:[•·▪●◦○■□▶►▸➤✓✔§\-*–]\s*)+/

/** Ends a line in capitals that isn't set like the headings, such as a job title. */
const NOT_HEADING = '\u2060'

const clean = (s: string): string =>
  s
    .replaceAll(NOT_HEADING, '')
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
  if (l.length > 40 || l.endsWith(NOT_HEADING)) return null
  // "Licenses & Certifications", "Awards and Recognition": a pair counts when one half is known.
  const halves = l.split(/\s+(?:&|and|\/)\s+/i)
  if (halves.length === 2 && l.split(/\s+/).length <= 5 && /^\p{Lu}/u.test(l)) for (const h of halves) for (const [re, kind] of HEADINGS) if (kind === 'list' && re.test(h)) return [kind, l === l.toUpperCase() ? titleCase(l) : l]
  if (allowGeneric && /^[A-Z][A-Z &/+-]{2,}$/.test(l) && l.split(/\s+/).length <= 5 && !ROLE.test(l)) return ['list', titleCase(l)]
  return null
}

const headingTitle = (l: string): string => (l === l.toUpperCase() || /^\p{Ll}/u.test(l) ? titleCase(l) : l)

const STATE = '(?:[A-Z]{2}|Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming)'
const CITY_STATE = new RegExp(`^((?:[A-Z][A-Za-z.'’-]+ ){0,3}[A-Z][A-Za-z.'’-]+),\\s*${STATE}$`)
const NOT_CITY = /\b(inc|llc|ltd|co|corp|corporation|company|group|bank|hospital|center|centre|club|association)\b/i
const isPlace = (s: string): boolean => {
  const city = s.match(CITY_STATE)?.[1]
  return !!city && !NOT_CITY.test(city) && !SCHOOL.test(city) && !ROLE.test(city)
}

function splitLocation(part: string): [string, string] {
  if (part.length > 200) return [part, '']
  // "French Hospital, San Luis Obispo, CA": the commas say where the city starts.
  const cut = part.match(/^(.+?)(?:,|\s[-–—])\s+([^,]+,\s*[^,]+)$/)
  if (cut && isPlace(cut[2])) return [cut[1], cut[2]]
  const prefixed = part.match(/^(.+)\s+((?:San|Santa|Los|Las|New|Salt|St\.|Saint|El|Fort|Palo|Mountain|Long|Grand|Kansas|Ann|Baton|Boca|Cedar|Coral|Corpus|Des|Green|Little|Myrtle|Oak|Overland|Port|Rancho|Rapid|Round|Sioux|Thousand|Virginia|Winston|Ann Arbor|Oklahoma|Jersey|Rio|San Luis|Sao|São|Hong|Kuala|Tel|Buenos|Mexico|Abu|Cape) [A-Z][a-z.]+,\s*[A-Z]{2})$/)
  const m = prefixed ?? part.match(/^(.+)\s+([A-Z][a-z.]+,\s*[A-Z]{2}|Remote|Hybrid)$/)
  return m ? [m[1], m[2]] : [part, '']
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
  return first.length <= 40 && first.split(/\s+/).length <= 5 && !/[.!?;]$|:/.test(first) && !DETAIL.test(first) && !GRADUATION.test(first) && /\p{L}/u.test(first) && !LINK_WORD.test(first) ? first : ''
}

const ROLE = /\b(engineer|developer|manager|director|analyst|designer|nurse|consultant|assistant|associate|coordinator|specialist|administrator|architect|scientist|researcher|teacher|tutor|instructor|lecturer|professor|accountant|officer|lead|head of|supervisor|technician|representative|intern|internship|editor|writer|producer|chef|cashier|clerk|driver|president|founder|owner|partner|advis[eo]r|trainer|therapist|pharmacist|physician|attorney|lawyer|paralegal|agent|strategist|marketer|recruiter|programmer|operator|mechanic|electrician|executive(?! (?:summary|profile|overview)))\b/i
const SCHOOL = /\b(university|college|institute|school|academy|polytechnic|universit\p{L}+)\b/iu

/** What a degree came with: a line under it, not another degree or school. */
const DETAIL = /^\(?(?:[a-z]+ ){0,2}G\.?P\.?A\b|^[\d./]+ G\.?P\.?A\b|^(?:dean|president|provost|chancellor)[’']?s?[’']? list|^(?:summa|magna|cum) |^minors? in |^(?:honou?rs|awards?|scholarships?|minors?|majors?|(?:double )?concentrations?|speciali[sz]ation|emphasis|thesis|dissertation|activities|(?:relevant |related |selected )?(?:coursework|courses))\b[^:]{0,20}:|^(?:relevant|related|selected) [a-z/ ]{0,30}(?:coursework|courses):?$/i
const COURSES = /(?:coursework|courses):?$/i
const GRADUATION = /^(?:expected|anticipated)?\s*(?:graduation)?\s*(?:date)?:?$/i

function entryFrom(rows: string[], body: string[], education = false): Entry {
  // Company and place first, then the role and its dates (Executive): the dated line is the title.
  // Not "Go, React · 2024" under a project's name: there the date trails a description.
  const trailing = rows.length >= 2 && new RegExp(`\\S\\s*·\\s*${DATE.source}\\s*$`, 'i').test(rows[1])
  const header = rows.length >= 2 && !trailing && !DATE.test(rows[0]) && DATE.test(rows[1]) && !BULLET.test(rows[1]) ? [rows[1], rows[0], ...rows.slice(2)] : rows
  const joined = header.join(' | ')
  // "2019 Homecoming Committee<tab>September 2019": the fuller one is the date.
  let date = [...joined.matchAll(new RegExp(DATE, 'gi'))].reduce((best, m) => (m[0].length > best.length ? m[0] : best), '')
  const urls = joined.match(URL) ?? []
  const rest = joined.replace(`(${date})`, '|').replace(date, '|').replace(URL, '|')
  // A tab separates what a line sets left and right (company | place, title | link).
  const lines = rest.split(/\s*\|\s*|\t/).map(clean).filter((p) => p && !/^[-|]+$/.test(p) && !LINK_WORD.test(p))
  // The first line is the title and its date; a place sits right of a later line.
  let location = header.slice(1).map(placeAfterTab).find(Boolean) ?? ''
  const parts: string[] = []
  for (const line of lines) {
    if (location && line === location) continue
    if (!location && (isPlace(line) || /^(Remote|Hybrid)$/.test(line))) {
      location = line
      continue
    }
    const [head, loc] = splitLocation(line)
    if (loc && !location) location = loc
    parts.push(...head.split(/\s*[•·∙–—]\s*|\s{2,}|\t/).map((p) => clean(p).replace(/(?:[,;:]|\s[-–—])+$/, '')).filter(Boolean))
  }
  let named = parts.filter((p) => p !== location && !/^(remote|hybrid)$/i.test(p))
  // "Expected Graduation" on one line and the date on the next.
  const lead = date && named.length > 1 ? named.find((p) => GRADUATION.test(p)) : undefined
  if (lead) {
    named = named.filter((p) => p !== lead)
    date = `${lead} ${date}`
  }
  // "Cashier<tab>May 2024 (Seasonal)": said of the job, not an employer.
  const note = named.findIndex((p, i) => i > 0 && /^\([^()]+\)$/.test(p))
  const aside = note > 0 ? ` ${named.splice(note, 1)[0]}` : ''
  const details = education && named.some((p) => !DETAIL.test(p)) ? named.filter((p) => DETAIL.test(p)) : []
  named = named.filter((p) => !details.includes(p))
  // "Title, Company" on one line (Compact): one comma, two short names.
  const pair = named.length === 1 ? named[0].split(', ') : []
  if (pair.length === 2 && (!education || SCHOOL.test(pair[1])) && pair.every((p) => p.length > 2 && p.split(/\s+/).length <= 5) && !/[;!?]/.test(named[0])) named = pair
  // "Associate of Science, Culinary Arts, Oregon Institute": the school is the last part.
  const school = named.length === 1 ? named[0].match(/^(.+?),\s+([^,]+)$/) : null
  if (school && SCHOOL.test(school[2]) && !SCHOOL.test(school[1])) named = [school[1], school[2]]
  // "Product Designer at Freightline".
  const at = named.length === 1 ? named[0].match(/^(.{3,60}?)\s+(?:at|@)\s+(\p{Lu}.{1,60})$/u) : null
  if (at) named = [at[1], at[2]]
  // The form wants what you did first, then where: put them that way round when it's plain which is which.
  if (named.length >= 2 && ((ROLE.test(named[1]) && !ROLE.test(named[0])) || (SCHOOL.test(named[0]) && !ROLE.test(named[0]) && !SCHOOL.test(named[1])))) named = [named[1], named[0], ...named.slice(2)]
  // Anything left over goes under the entry rather than missing.
  const extra = named.slice(3)
  const fits = extra.join(', ').length <= 40
  return {
    id: newId(),
    title: `${named[0] ?? ''}${aside}`,
    subtitle: named.slice(1, fits ? undefined : 3).join(', '),
    date: clean(date),
    location,
    url: urls[0] ? (urls[0].startsWith('http') ? urls[0] : `https://${urls[0]}`) : '',
    urlLabel: urls[0] ? urls[0].replace(/^https?:\/\/(www\.)?/, '') : '',
    bullets: [...(fits ? [] : extra), ...details, ...body].map((b) => clean(b.replace(BULLET, ''))).filter(Boolean)
  }
}

function entries(lines: string[], wrapped: boolean, education = false): Entry[] {
  const out: Entry[] = []
  let header: string[] = []
  let body: string[] = []
  /** The employer that heads a run of jobs, for the ones after the first. */
  let employer: { name: string; place: string } | null = null
  /** The school that heads a run of degrees. */
  let listing = false
  let school: { name: string; place: string } | null = null
  const flush = (): void => {
    if (header.length || body.length) {
      const e = entryFrom(header, body, education)
      // What the header names, without its dates and places.
      const names = header.map((h) => clean(h.replace(DATE, '').replace(/\t.*$/, ''))).filter((h) => /\p{L}/u.test(h) && h !== e.location)
      const line = names.length === 1 ? names[0] : ''
      if (names.length >= 2 && !ROLE.test(names[0]) && ROLE.test(names[1]) && e.subtitle) employer = { name: e.subtitle, place: e.location }
      else if (employer && line && DATE.test(header.join(' ')) && ROLE.test(line)) Object.assign(e, { title: line, subtitle: employer.name, location: e.location || employer.place })
      else employer = null
      if (education) {
        if (header.length > 1 && SCHOOL.test(names[0] ?? '') && e.subtitle) school = { name: e.subtitle, place: e.location }
        else if (school && e.title && !e.subtitle && !SCHOOL.test(e.title) && /\b(?:bachelor|master|associate|doctor|ph\.?d|[bm]\.?[as]\.?|mba|minor|certificate)\b/i.test(e.title)) Object.assign(e, { subtitle: school.name, location: e.location || school.place })
        else school = null
      }
      out.push(e)
    }
    header = []
    body = []
    listing = false
  }
  for (const [i, raw] of lines.entries()) {
    const isBullet = BULLET.test(raw)
    if (isBullet) {
      body.push(raw)
      continue
    }
    if (education && header.length) {
      const dated = DATE.test(header.join(' '))
      if (DETAIL.test(raw) && (dated || !DATE.test(raw)) && !SCHOOL.test(raw)) {
        body.push(...raw.split(/\t|\s\|\s/))
        listing = COURSES.test(raw)
        continue
      }
      // The date under "Minor: Spanish" is still the degree's.
      if (!dated && DATE.test(raw) && !clean(raw.replace(DATE, ''))) {
        header.push(raw)
        continue
      }
      // The rows of a course list, under its label.
      if (listing && !DATE.test(raw) && !SCHOOL.test(raw)) {
        body.push(...raw.split('\t'))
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
    const heads = /^\p{Lu}/u.test(raw) && raw.length < 90 && DATE.test(next) && !BULLET.test(next) && (!!splitLocation(raw)[1] || (ROLE.test(raw) && raw.split(/\s+/).length <= 6 && next.includes('\t'))) && !/[,;]$/.test(body[body.length - 1]?.trim() ?? '')
    if (wrapped && body.length && !newEntry && !heads && !raw.includes('\t') && (!/[.!?)]$/.test(body[body.length - 1].trim()) || (/^[a-z(]/.test(raw) && !looksLikeHeader))) {
      body[body.length - 1] += ` ${raw}`
      continue
    }
    // A lone bullet is often set as a plain sentence under the entry's header.
    if (!body.length && header.length && raw.length > 60 && /[.!]$/.test(raw)) {
      body.push(raw)
      continue
    }
    if (!body.length && header.length && DATE.test(header.join(' ')) && DATE.test(raw)) flush()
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
    if (/^[A-Z][A-Z &/+-]+$/.test(head) && headingKind(head, false)) return [head, words.slice(n).join(' ')]
  }
  return [line]
}

interface PdfItem {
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

interface Row {
  text: string
  x: number
  end: number
  y: number
  size: number
  font: string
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
const address = (url: string): string => (/^mailto:/i.test(url) ? decodeURIComponent(url.slice(7).split('?')[0]) : url.replace(/^(https?:\/\/[^/]+|.*linkedin\.com\/in\/[^/]+)\/$/, '$1'))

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

/** The same lines as pdfItemsText, with where each one sits. */
function rows(items: readonly unknown[], links: readonly PdfLink[], room: Room): Row[] {
  const out: Row[] = []
  let line: PdfItem[] = []
  const close = (): void => {
    const seen = line.filter((t) => t.str?.trim() && t.transform)
    const text = showLinks(pdfItemsText(line.map((t) => ({ ...t, hasEOL: false }))).trim(), line, links, room)
    if (text && seen.length) out.push({ text, x: seen[0].transform![4], y: seen[0].transform![5], end: Math.max(...seen.map((t) => t.transform![4] + (t.width ?? 0))), size: Math.max(...seen.map((t) => t.height || Math.abs(t.transform![0]) || 0)), font: seen[0].fontName ?? '' })
    line = []
  }
  let last: number[] | undefined
  for (const t of items as PdfItem[]) {
    // Some files don't say where a line ends: back to the left and lower down is a new one.
    if (t.str?.trim() && t.transform) {
      if (last && line.length && last[5] - t.transform[5] > (t.height || 10) * 0.8 && t.transform[4] < last[4]) close()
      last = t.transform
    }
    line.push(t)
    if (t.hasEOL) close()
  }
  close()
  return out
}

const HEADING_WORDS = 'about academic activities additional affiliations and areas awards background career certifications clinical community competencies contact core development education employment executive experience expertise history honors industry information interests involvement key languages leadership licenses me memberships objective of organizations other patents personal presentations professional proficiencies profile projects publications qualifications recognition references relevant research selected service skills statement strengths summary teaching technical technologies tools training volunteer volunteering work'
  .split(' ')
  .sort((a, b) => b.length - a.length)

/** "P R O F I L E" as "PROFILE". The gaps between words are lost too, so known heading words put them back. */
function closeUp(line: string): string {
  if (!/^(?:\S ){3,}\S$/.test(line)) return line
  const joined = line.replace(/ /g, '')
  let rest = joined.toLowerCase()
  const words: string[] = []
  while (rest) {
    const w = rest[0] === '&' ? '&' : HEADING_WORDS.find((x) => rest.startsWith(x))
    if (!w) return joined
    words.push(w)
    rest = rest.slice(w.length)
  }
  return joined === joined.toUpperCase() ? words.join(' ').toUpperCase() : titleCase(words.join(' '))
}

/** Bullets drawn as shapes leave no character behind, only an indent. */
function markBullets(all: Row[]): string[] {
  if (all.some((r) => BULLET.test(r.text))) return all.map((r) => r.text)
  const near = (a: number, b: number): boolean => Math.abs(a - b) < 1.5
  const margin = (x: number): boolean => all.filter((r) => near(r.x, x)).length >= 3
  /** How far the text of this column reaches. */
  const right = (x: number): number => Math.max(...all.filter((r) => Math.abs(r.x - x) < 50).map((r) => r.end))
  /** Its first word would have fitted on the line before, or opens like a bullet: started on purpose. */
  const fresh = (prev: Row, r: Row): boolean => prev.text.includes('\t') || opensWithAction(r.text) || prev.end + ((r.end - r.x) / r.text.length) * (r.text.split(' ')[0].length + 1) < right(prev.x) - 1
  let indent: number | null = null
  return all.map((r, i) => {
    const prev = all[i - 1]
    if (!prev) return r.text
    if (indent !== null && near(r.x, indent)) return fresh(prev, r) ? `• ${r.text}` : r.text
    const step = r.x - prev.x
    indent = step > 6 && step < 45 && margin(prev.x) && fresh(prev, r) ? r.x : null
    return indent === null ? r.text : `• ${r.text}`
  })
}

/** Headings share one look. Where some are known by name, the rest set the same way are headings
 *  too ("Professional Background"); capitals tell the parser so. */
function styleHeadings(all: Row[]): Row[] {
  const styleOf = (r: Row): string => `${r.font} ${r.size.toFixed(1)}`
  const count = new Map<string, number>()
  for (const r of all) count.set(r.size.toFixed(1), (count.get(r.size.toFixed(1)) ?? 0) + 1)
  const bodySize = Number([...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0)
  const headings = new Set<string>()
  for (const style of new Set(all.map(styleOf))) {
    const set = all.filter((r) => styleOf(r) === style)
    const known = set.filter((r) => headingKind(r.text, false)).length
    const plain = set.every((r) => r.text.length <= 40 && !/[\t@.]/.test(r.text) && !DATE.test(r.text) && !BULLET.test(r.text))
    if (known && plain && (set[0].size > bodySize + 0.4 || known / set.length > 0.5)) headings.add(style)
  }
  return all.map((r) => (headings.has(styleOf(r)) ? { ...r, text: r.text.toUpperCase() } : headings.size && r.text === r.text.toUpperCase() && /\p{L}/u.test(r.text) ? { ...r, text: r.text + NOT_HEADING } : r))
}

/** Dates set on the right are sometimes drawn before everything else: back beside the line they share. */
function placeDates(page: Row[]): Row[] {
  const lone = (r: Row): boolean => DATE.test(r.text) && !/[\p{L}\p{N}]/u.test(r.text.replace(DATE, ''))
  const moved = new Set<Row>()
  page.forEach((r, i) => {
    if (!lone(r)) return
    // Part of a column of its own: the line before or after sits right above or below it.
    if ([page[i - 1], page[i + 1]].some((n) => n && !lone(n) && Math.abs(n.x - r.x) < 2 && Math.abs(n.y - r.y) < r.size * 4)) return
    const beside = page.filter((o) => o !== r && !lone(o) && Math.abs(o.y - r.y) < 3 && o.end < r.x).sort((a, b) => b.end - a.end)[0]
    if (!beside) return
    beside.text += `\t${r.text}`
    beside.end = r.end
    moved.add(r)
  })
  return page.filter((r) => !moved.has(r))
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

/** A whole PDF as text to import: like pdfItemsText, plus what only the layout tells. */
export function pdfResumeText(pages: readonly (readonly unknown[])[], links: readonly (readonly PdfLink[])[] = []): string {
  // Judged over the whole file: page two may have a single heading.
  const room: Room = { left: 500 }
  const lines = pages.map((items, n) => placeDates(rows(items, links[n] ?? [], room).map((r) => ({ ...r, text: closeUp(r.text) }))))
  addIconLinks(lines[0] ?? [], (links[0] ?? []).slice(0, 50))
  const flat = styleHeadings(lines.flat())
  const styled = lines.map((_, n) => flat.splice(0, lines[n].length))
  return styled
    .map((_, n) => {
      const all = styled[n]
      const text = markBullets(all)
      // A side column read first puts the name in the middle: start from the name instead.
      const top = n === 0 ? all.reduce((best, r, i) => (r.size > all[best].size * 1.15 ? i : best), 0) : 0
      const column = top > 1 && !!headingKind(all[0].text) && all[top].x > all[0].x + 60
      return (column ? [...text.slice(top), ...text.slice(0, top)] : text).join('\n')
    })
    .join('\n')
}

/** Lines that read as roles: some unbulleted, dated header lines, each followed by bullets. */
function looksLikeEntries(ls: string[]): boolean {
  let headers = 0
  for (let i = 0; i < ls.length - 1; i++) if (!BULLET.test(ls[i]) && DATE.test(ls[i]) && ls[i].length < 90 && BULLET.test(ls[i + 1] ?? '')) headers++
  for (let i = 0; i < ls.length - 2; i++) if (!BULLET.test(ls[i]) && DATE.test(ls[i + 1]) && !BULLET.test(ls[i + 1]) && BULLET.test(ls[i + 2])) headers++
  // The dates first, then the organisation, then what was done there.
  for (let i = 0; i < ls.length - 2; i++) if (!BULLET.test(ls[i]) && DATE.test(ls[i]) && ls[i].length < 90 && !BULLET.test(ls[i + 1]) && !DATE.test(ls[i + 1]) && BULLET.test(ls[i + 2])) headers++
  return headers >= 1 && ls.some((l) => BULLET.test(l))
}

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
    if (prev?.includes(':') && prev.length > 60 && !l.includes(':') && !BULLET.test(l)) out[out.length - 1] = `${prev} ${l}`
    else out.push(l)
    return out
  }, [])

/** `wrapped`: long lines are broken to fit a page, as in a PDF. Word text has whole paragraphs. */
export function parseResumeText(input: string, wrapped = true): ResumeData {
  const lines = joinWrappedDates(input.split(/\r?\n/).map(tidy).filter((l) => l && !/^[_=*\s-]{4,}$/.test(l))).flatMap((l, i) => (i && wrapped ? splitHeading(l) : [l]))
  const found = lines.findIndex((l, i) => i > 0 && headingKind(l, false))
  const firstHeading = found < 0 ? Math.min(lines.length, 6) : found
  const top = lines.slice(0, firstHeading)
  // Contact details with a heading of their own (a side column) belong with the ones at the top.
  const contactAt = lines.findIndex((l) => headingKind(l, false)?.[0] === 'contact')
  const contactEnd = contactAt < 0 ? -1 : lines.findIndex((l, i) => i > contactAt && headingKind(l))
  const contactLines = contactAt < 0 ? [] : lines.slice(contactAt + 1, contactEnd < 0 ? undefined : contactEnd)
  const topText = [...top, ...contactLines].join(' | ')

  // An email's domain is not a website.
  const urls = [...new Set(topText.replace(new RegExp(EMAIL, 'g'), ' ').match(URL) ?? [])]
  const email = topText.match(EMAIL)?.[0] ?? ''
  const phone = clean(topText.replace(EMAIL, ' ').match(PHONE)?.[0] ?? '')
  let name = clean(top[0]?.replace(EMAIL, '').replace(PHONE, '').split(BETWEEN)[0] ?? '')
  let headline = top[1] && !STREET.test(top[1]) && !/\b[A-Z]{2}\s+\d{5}\b/.test(top[1]) && !EMAIL.test(top[1]) && !PHONE.test(top[1]) && top[1].length < 80 && !/[.!?]$/.test(top[1]) ? clean(top[1]) : ''
  const words = name.split(' ')
  if (words.length > 4 && !headline && !/,/.test(name)) {
    headline = words.slice(2).join(' ')
    name = words.slice(0, 2).join(' ')
  }
  const parts = topText.split(BETWEEN).map(clean)
  const street = parts.find((p) => STREET.test(p)) ?? ''
  const place = parts
    .map((p) => p.replace(STREET, '').replace(/^,\s*/, ''))
    .find((p) => /^\p{Lu}[\p{L} .'’-]+,\s*(?:\p{Lu}[\p{L} .]+(?:\s\d{5}(?:-\d{4})?)?|\d{5})$/u.test(p) && !EMAIL.test(p) && p !== headline && p !== name)
  const location = street && place && !street.endsWith(place) ? `${street}, ${place}` : street || place || ''
  // Sentences under the name with no heading: a summary. Better there than lost.
  const loose = top.slice(1).filter((l, i) => !STREET.test(l) && !(i === 0 && headline) && !EMAIL.test(l) && !PHONE.test(l) && !(l.match(URL) && l.length < 90) && clean(l) !== place && clean(l) !== name)

  const sections: Section[] = loose.join(' ').length > 40 ? [{ id: newId(), kind: 'text', title: 'Summary', body: clean(loose.join(' ')) }] : []
  let current: { kind: Kind; title: string; lines: string[]; heading?: string } | null = null
  const headings: string[] = []
  const push = (): void => {
    if (!current || !current.lines.length) return
    const { kind, title, lines: ls } = current
    if (kind === 'contact') return
    headings[sections.length] = current.heading ?? title
    if (kind === 'summary' && ls.filter((l) => BULLET.test(l)).length < 2) sections.push({ id: newId(), kind: 'text', title, body: clean(ls.join(' ')) })
    else if (kind === 'skills')
      sections.push({
        id: newId(),
        kind: 'skills',
        title,
        items: (wrapped ? joinRows(ls) : ls).map((l) => {
          const [label, ...v] = l.replace(BULLET, '').split(':')
          return v.length ? { id: newId(), label: clean(label), value: clean(v.join(':')) } : { id: newId(), label: '', value: clean(label) }
        })
          // Labels set in their own column come out on a line of their own:
          // "Languages" then "Python, SQL". Pair them back up.
          .flatMap((row, i, rows) => {
            const next = rows[i + 1]
            const isLabel = (r: typeof row): boolean => !r.label && r.value.split(' ').length <= 3 && !r.value.includes(',')
            if (isLabel(row) && next && !next.label && !isLabel(next)) {
              next.label = row.value
              return []
            }
            return [row]
          })
          // One skill to a line, as web builders set them: a single row, comma separated.
          .flatMap((row, i, all) => {
            const chips = all.length >= 3 && all.every((r) => !r.label && !r.value.includes(',') && r.value.split(' ').length <= 4)
            return !chips ? [row] : i ? [] : [{ ...row, value: all.map((r) => r.value).join(', ') }]
          })
      })
    // Leadership or Volunteering set as roles (a dated header over bullets) stay entries.
    else if (kind === 'summary' || (kind === 'list' && !looksLikeEntries(ls)) || (kind === 'experience' && !ls.some((l) => BULLET.test(l) || DATE.test(l) || /[.!]$/.test(l)))) sections.push({ id: newId(), kind: 'list', title, items: ls.map((l) => ({ id: newId(), text: clean(l.replace(BULLET, '')) })) })
    else sections.push({ id: newId(), kind: 'entries', title, items: entries(ls, wrapped, kind === 'education') })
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
  for (const l of lines.slice(top.length)) {
    const h = capsHeadings && !caps(l) ? null : headingKind(l)
    if (h) {
      capsHeadings ??= caps(l)
      push()
      current = { kind: h[0], title: h[1], lines: [], heading: headingTitle(clean(l.replace(/[:|]+$/, ''))) }
    } else current?.lines.push(l)
  }
  push()
  // "Relevant Experience" and "Additional Experience" would both be "Experience": keep their own names.
  const titles = sections.map((s) => s.title)
  sections.forEach((s, i) => {
    if (headings[i] && sections.filter((o) => o.title === s.title).length > 1) titles[i] = headings[i]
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
  'You convert resume text into structured JSON. Copy wording exactly: never rewrite, summarize, improve or invent anything. Keep every bullet. Put dates as written. Use "entries" for jobs, education and projects (title = role/degree/project, subtitle = organisation or tech), "skills" for label: value rows, "list" for simple items, "text" for a summary paragraph. Fill unused fields with empty strings or empty arrays.'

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
