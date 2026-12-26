import type { JobInfo, JobStatus } from './types'

export const STATUSES: { id: JobStatus; label: string }[] = [
  { id: 'preparing', label: 'Preparing' },
  { id: 'sent', label: 'Sent' },
  { id: 'interview', label: 'Interviewing' },
  { id: 'offer', label: 'Offer' },
  { id: 'closed', label: 'Closed' }
]
export const statusLabel = (s: JobStatus): string => STATUSES.find((x) => x.id === s)!.label

export const emptyJob = (): JobInfo => ({ company: '', role: '', link: '', status: 'preparing', sent: '', notes: '', post: '' })

/** An application, not just a resume with a job post pasted in to compare. */
export const isApplication = (j: JobInfo | undefined): j is JobInfo => !!j && !!(j.company.trim() || j.role.trim() || j.status !== 'preparing')

export const today = (now = new Date()): string => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

/** Whole days since a YYYY-MM-DD date, by the calendar. */
export function daysSince(date: string, now = new Date()): number | null {
  const m = date.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return null
  return Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))) / 86_400_000)
}

/** The interview was before today. */
export const interviewed = (j: JobInfo, now = new Date()): boolean => j.status === 'interview' && (daysSince(j.interview ?? '', now) ?? 0) > 0

/** Quiet for this long since they had it, talked to you or were written to: time to follow up. */
export const FOLLOW_UP_DAYS = 7
const heard = (j: JobInfo, now: Date): string => (interviewed(j, now) ? j.interview! : j.sent)
export const hasFollowed = (j: JobInfo, now = new Date()): boolean => !!j.followed && j.followed >= heard(j, now)
export const needsFollowUp = (j: JobInfo, now = new Date()): boolean =>
  (j.status === 'sent' || interviewed(j, now)) && (daysSince(hasFollowed(j, now) ? j.followed! : heard(j, now), now) ?? 0) >= FOLLOW_UP_DAYS

/** The day of the interview as a sentence says it: "tomorrow", "on Tue, Jan 6". Empty when it isn't known. */
export function whenIs(day: string | undefined, a4 = false, now = new Date()): string {
  const d = daysSince(day ?? '', now)
  if (d === null) return ''
  if (Math.abs(d) < 2) return d < 0 ? 'tomorrow' : d ? 'yesterday' : 'today'
  const [y, m, n] = day!.split('-').map(Number)
  return `on ${new Date(y, m - 1, n).toLocaleDateString(a4 ? 'en-GB' : 'en-US', { weekday: 'short', month: 'short', day: 'numeric' })}`
}
/** Moving to "Sent" fills in today, unless a date is already there. */
export function withStatus(j: JobInfo, status: JobStatus, now = new Date()): JobInfo {
  return { ...j, status, sent: status !== 'preparing' && !j.sent && j.status === 'preparing' ? today(now) : j.sent }
}

const NAME = "[A-Z0-9][\\w&.'’-]*(?: (?:(?:&|of|the|and|for) )*[A-Z0-9][\\w&.'’-]*){0,5}"
const NOT_COMPANY =
  /^(?:the(?:$| (?:team|company|role|job|position|post|ideal|successful|candidate|university|hospital|school|clinic|client|firm|store|person|department|work|right|opportunity|salary|business|organi[sz]ation|office|shift|schedule|benefits|day|next|following|first|new)\b)|this|our|we|you|your|it|us|he|she|they|a|an|about|role|job|position|company|team|remote|hybrid|on-?site|full|part|what|who|why|how|there|here|benefits|salary|location|share|save|apply|easy|show|new|now|posted|reposted|promoted|urgent|permanent|contract|requirements|responsibilities|qualifications|overview|description|department|please|as|if|in|at|linkedin|indeed|glassdoor|monster|ziprecruiter|reed|totaljobs|naukri|seek|handshake)\b/i
/** Words that make a line a job title. */
export const JOB_WORD =
  /\b(?:engineer|developer|manager|director|analyst|designer|nurse|consultant|assistant|associate|coordinator|specialist|generalist|administrator|architect|scientist|researcher|teacher|instructor|tutor|lecturer|professor|accountant|bookkeeper|auditor|controller|officer|lead|leader|head|supervisor|foreman|superintendent|technician|mechanic|electrician|plumber|welder|carpenter|machinist|installer|inspector|surveyor|estimator|representative|intern|trainee|apprentice|editor|writer|producer|photographer|chef|cook|baker|barista|bartender|server|waiter|waitress|host|hostess|housekeeper|cleaner|janitor|custodian|executive|strategist|marketer|merchandiser|recruiter|programmer|operator|therapist|hygienist|pharmacist|paramedic|midwife|physician|counsell?or|social worker|caregiver|carer|aide|nanny|attorney|solicitor|paralegal|agent|adviser|advisor|broker|underwriter|teller|clerk|cashier|receptionist|secretary|president|partner|planner|scheduler|dispatcher|buyer|driver|handler|picker|packer|stocker|loader|worker|labou?rer|guard|stylist|librarian|trainer|coach|attendant|ambassador|operative|practitioner|warden|porter|courier|joiner|bricklayer|roofer|painter|fitter|surgeon|doctor|dentist|economist|chemist|biologist|\w+(?:ologist|ician|grapher))s?\b/i
/** What a site or a sender puts around a title: "Now hiring:", "(Remote)", "(2nd shift)". */
const TITLE_LEAD = /^(?:now hiring|we(?:'re|’re| are) hiring|hiring|job opening|open position|vacancy|urgent)\s*[:!–-]\s*/i
const TITLE_TAIL = /\s*\([^)]*\b(?:remote|hybrid|on-?site|in-?office|m\/f\/d|m\/w\/d|f\/m\/x|full[- ]time|part[- ]time|contract|temporary|permanent|shift|nights?|days?|evenings?|weekends?)\b[^)]*\)\s*$/i

/** "Marlow Partners" and "Hart Associates" are firms, though a partner and an associate are people. */
const isFirm = (c: string): boolean => new RegExp(`^${NAME}$`).test(c) && !NOT_COMPANY.test(c) && !JOB_WORD.test(c.replace(/ (?:Partners|Associates|Consultants|Architects|Engineers|Designers|Advisors|Advisers|Planners|Producers|Solicitors)$/, ''))
/** "JOURNEYMAN ELECTRICIAN" said quietly; short words such as RN and HR stay as they are. */
const calm = (t: string): string => (/[a-z]/.test(t) ? t : t.replace(/[A-Z]{4,}/g, (w) => w[0] + w.slice(1).toLowerCase()))
/** A place: "Tulsa, OK", "Leeds, West Yorkshire", "Remote (UK)". */
const PLACE = /^(?:[A-Z][\w.'’ -]+,\s*(?:[A-Z]{2}\b|[A-Z][a-z]+)|remote\b|hybrid\b)/i
/** Words that name an employer even with a town after them: "Rosemount Lodge Care Home, Harrogate". */
const ORG = /\b(?:home|school|academy|college|university|hospital|clinic|cent(?:re|er)|group|services|trust|council|hotel|restaurant|surgery|practice|house|store|solutions|systems|company|agency|bank|foundation|library|museum|studios?|partners|associates)$/i
const SPLIT = /\s+(?:\||·|•|[-–—])\s+/

/** The company and job title a post names, each empty unless it is plain. */
export function readPost(post: string): { company: string; role: string } {
  const lines = post.split(/\r?\n/).map((l) => l.replace(/^[^\p{L}\p{N}($£€]+|[*\s]+$/gu, '')).filter(Boolean)
  const labelled = (re: RegExp): string => lines.slice(0, 15).map((l) => l.match(re)?.[1].trim() ?? '').find((x) => x && x.length < 80) ?? ''
  let company = labelled(/^(?:company|employer|organi[sz]ation)(?: name)?\s*:\s*(.+)$/i)
  let role = labelled(/^(?:job title|title|role|position)\s*:\s*(.+)$/i)
  let titleAt = -1
  if (!role) {
    // "Platform Engineer at Acme", "Platform Engineer | Acme | Remote", "Platform Engineer - Acme".
    const titleOf = (l: string): string[] => l.replace(TITLE_LEAD, '').split(/\s+(?:at|@|\||·|•|[-–—])\s+(.*)/)
    titleAt = lines.slice(0, 8).findIndex((l) => l.length < 90 && !/[.!?:]$/.test(l) && JOB_WORD.test(titleOf(l)[0]) && !/\b(?:is|are|we|you|your|our|hiring|looking)\b/i.test(l.replace(TITLE_LEAD, '')) && !/^(?:about|share|save|apply)\b/i.test(l))
    const [title, rest = ''] = titleOf(lines[titleAt] ?? '')
    role = calm(title.replace(TITLE_TAIL, '').trim())
    if (role && !company && / (?:at|@) /.test(lines[titleAt])) company = rest.match(new RegExp(`^${NAME}`))?.[0] ?? ''
  }
  // No title of its own: "We're looking for a Junior Data Engineer to join…".
  role ||= post.match(/\b(?:looking for|seeking|hiring|recruiting|appoint) (?:an? |our (?:next |first )?)((?:[A-Z][\w/&-]* ?){1,6})/g)?.map((m) => m.replace(/^.*?(?=[A-Z])/, '').trim()).find((x) => JOB_WORD.test(x)) ?? ''
  /** Talked about as a company somewhere in the post, so not a town, a skill or a button. */
  const spokenOf = (c: string): boolean => {
    const name = c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const verbs = 'makes|builds|helps|supports|serves|provides|offers|runs|operates|believes|welcomes|values|participates|celebrates|monitors|sells|designs|develops|delivers|creates|manages|owns|works|brings|connects|powers|gives|cares|employs|produces|manufactures|distributes|speciali[sz]es|exists|started|began|grew'
    // "Our Payments team": a part of the company, not the company.
    return (
      !new RegExp(`\\b[Oo]ur ${name}\\b`).test(post) &&
      new RegExp(`\\b(?:[Aa]t|[Jj]oin|[Aa]bout|[Ww]hy) ${name}(?![\\w-])|(?:^|[^\\w-])${name}(?:['’]s\\b| (?:is|are|has|have|was|were|will|does)\\b(?! (?:required|preferred|desirable|essential|needed|not|also|an? (?:plus|must|bonus|advantage|asset))))|(?:^|[.!?]\\s+)${name} (?:${verbs})\\b`, 'm').test(post)
    )
  }
  /** The post may shorten it: "Rosemount Lodge is…" vouches for "Rosemount Lodge Care Home". */
  const firm = (c: string): string => {
    const words = isFirm(c) ? c.split(' ') : []
    for (let n = words.length; n > 0 && (n > 1 || words.length === 1); n--) if (spokenOf(words.slice(0, n).join(' '))) return ORG.test(c) ? c : words.slice(0, n).join(' ')
    return ''
  }
  // On the title's line ("Senior Product Manager | Kestrel | London") or one beside it ("Lumen Labs · Bengaluru · Hybrid").
  if (!company)
    for (const [i, l] of lines.slice(0, Math.max(3, titleAt + 3)).entries()) {
      const parts = l.split(SPLIT).slice(i === titleAt ? 1 : 0)
      const names = parts.map((x) => {
        const c = x.replace(/ logo$/i, '').replace(/,? (?:inc|llc|ltd|limited|llp|plc|corp)\.?$/i, '').trim()
        const [first] = c.split(', ')
        return !PLACE.test(c) ? c : ORG.test(first) ? first : ''
      })
      // A name with a place after it needs no second mention.
      company = names.map(firm).find(Boolean) ?? (i !== titleAt && PLACE.test(parts[1] ?? '') && isFirm(names[0]) && !/\b(?:shift|unit|ward|department|team|division|nights?|days?)\b/i.test(names[0]) ? names[0] : '')
      if (company) break
    }
  if (!company)
    for (const re of [
      new RegExp(`(?:^|[.!?]\\s+)(${NAME}) is (?:currently |now |actively )?(?:hiring|looking|seeking|searching|recruiting)\\b`, 'gm'),
      new RegExp(`(?:^|[.!?]\\s+)(${NAME}) (?:is|are) (?:proud to be )?an? (?:[Ee]qual|EEO|EOE)\\b`, 'gm'),
      new RegExp(`^(?:About|Join|Why) (${NAME})[!:?]?$`, 'gm'),
      new RegExp(`\\b(?:[Jj]oin|[Aa]t) (${NAME}),? (?:we|as|you)\\b`, 'g'),
      new RegExp(`^(${NAME}) is (?:an?|the|one of)\\b(?! (?:plus|must|bonus|advantage|asset))`, 'gm')
    ]) {
      company = [...lines.join('\n').matchAll(re)].map((m) => m[1]).find((c) => isFirm(c) && !post.match(`${c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}, [A-Z]{2}\\b`)) ?? ''
      if (company) break
    }
  return { company, role }
}

/** The web address in a saved link, or null when it is something else ("LinkedIn", "from Ana"). */
export function webLink(link: string): string | null {
  const l = link.trim()
  if (!/^(?:https?:\/\/)?[\w-]+(?:\.[\w-]+)+(?::\d+)?(?:[/?#]\S*)?$/i.test(l)) return null
  return /^https?:/i.test(l) ? l : `https://${l}`
}

/** A file name for an application: "Acme – Platform Engineer". */
export const applicationName = (company: string, role: string): string =>
  [company, role]
    .map((x) => x.replace(/[/\\:]/g, '-').replace(/^\.+/, '').trim())
    .filter(Boolean)
    .join(' – ')
    .slice(0, 100)

/** The list of applications as a table, for a spreadsheet or a work-search report: as cells, and with tabs between. */
export function applicationTable(jobs: JobInfo[]): { html: string; text: string } {
  // A spreadsheet runs what starts like a formula, in quotes or not, and a company's name may come from somebody
  // else's job post.
  const one = (t: string): string => t.replace(/\s+/g, ' ').trim().replace(/^(?=["'\s]*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20])/, "'")
  // A cell that starts with a quote is one in quotes, where each quote inside is doubled.
  const tabbed = (t: string): string => (t.startsWith('"') ? `"${t.replace(/"/g, '""')}"` : t)
  const rows = [
    ['Company', 'Role', 'Status', 'Sent', 'Followed up', 'Interview', 'Job post', 'Notes'],
    ...jobs.map((j) => [j.company, j.role, statusLabel(j.status), j.sent, j.followed && j.followed >= j.sent ? j.followed : '', j.interview ?? '', webLink(j.link) ?? j.link, j.notes].map(one))
  ]
  const cell = (t: string): string => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  return {
    html: `<table>${rows.map((r, i) => `<tr>${r.map((c) => (i ? `<td>${cell(c)}</td>` : `<th>${c}</th>`)).join('')}</tr>`).join('')}</table>`,
    text: `${rows.map((r) => r.map(tabbed).join('\t')).join('\n')}\n`
  }
}
