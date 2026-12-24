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

/** Sent, and quiet for this long: time to follow up. */
export const FOLLOW_UP_DAYS = 7
export const needsFollowUp = (j: JobInfo, now = new Date()): boolean => j.status === 'sent' && (daysSince(j.sent, now) ?? 0) >= FOLLOW_UP_DAYS

/** Moving to "Sent" fills in today, unless a date is already there. */
export function withStatus(j: JobInfo, status: JobStatus, now = new Date()): JobInfo {
  return { ...j, status, sent: status !== 'preparing' && !j.sent && j.status === 'preparing' ? today(now) : j.sent }
}

const NAME = "[A-Z0-9][\\w&.'’-]*(?: (?:&|of|the|[A-Z0-9][\\w&.'’-]*)){0,3}"
const NOT_COMPANY = /^(?:the|this|our|we|you|your|it|us|he|she|they|a|an|about|role|job|position|company|team|remote|what|who|why|how|there|here|benefits|salary|location)\b/i
const JOB_WORD = /\b(?:engineer|developer|manager|director|analyst|designer|nurse|consultant|assistant|associate|coordinator|specialist|administrator|architect|scientist|researcher|teacher|instructor|accountant|officer|lead|head|supervisor|technician|representative|intern|editor|writer|producer|chef|executive|strategist|marketer|recruiter|programmer|operator|therapist|pharmacist|attorney|paralegal|agent|clerk|president|partner|planner|buyer|driver)\b/i

/** The company and job title a post names, each empty unless it is plain. */
export function readPost(post: string): { company: string; role: string } {
  const lines = post.split(/\r?\n/).map((l) => l.replace(/^[#*\s]+|[*\s]+$/g, '')).filter(Boolean)
  const labelled = (re: RegExp): string => lines.slice(0, 15).map((l) => l.match(re)?.[1].trim() ?? '').find((x) => x && x.length < 80) ?? ''
  let company = labelled(/^(?:company|employer|organi[sz]ation)(?: name)?\s*:\s*(.+)$/i)
  let role = labelled(/^(?:job title|title|role|position)\s*:\s*(.+)$/i)
  if (!role) {
    const top = lines.slice(0, 4).find((l) => l.length < 90 && !/[.!?:]$/.test(l) && JOB_WORD.test(l) && !/\b(?:is|are|we|you|hiring|looking)\b/i.test(l)) ?? ''
    // "Platform Engineer at Acme", "Platform Engineer | Acme | Remote", "Platform Engineer - Acme".
    const [title, rest = ''] = top.split(/\s+(?:at|@|\||[-–—])\s+(.*)/)
    role = (JOB_WORD.test(title) ? title : '').replace(/\s*\((?:remote|hybrid|m\/f\/d|full[- ]time|contract)[^)]*\)\s*$/i, '').trim()
    if (role && !company && / (?:at|@) /.test(top)) company = rest.match(new RegExp(`^${NAME}`))?.[0] ?? ''
  }
  // "Senior Product Manager | Kestrel | London", or a job board's "Lumen Labs · Bengaluru · Hybrid" under the title.
  if (!company) {
    const parts = [...(lines[0]?.split(/\s+\|\s+/).slice(1, 2) ?? []), ...lines.slice(1, 3).flatMap((l) => (/\s·\s/.test(l) ? [l.split(/\s+·\s+/)[0]] : []))]
    company = parts.find((c) => new RegExp(`^${NAME}$`).test(c) && !NOT_COMPANY.test(c) && !JOB_WORD.test(c) && post.split(c).length > 2) ?? ''
  }
  if (!company)
    for (const re of [new RegExp(`(?:^|[.!?]\\s+)(${NAME}) is (?:hiring|looking|seeking|searching|recruiting)\\b`, 'gm'), new RegExp(`^(?:About|Join|Why) (${NAME})[!:?]?$`, 'gm'), new RegExp(`\\b(?:[Jj]oin|[Aa]t) (${NAME}),? (?:we|as|you)\\b`, 'g')]) {
      company = [...lines.join('\n').matchAll(re)].map((m) => m[1]).find((c) => !NOT_COMPANY.test(c)) ?? ''
      if (company) break
    }
  return { company, role }
}

/** A file name for an application: "Acme – Platform Engineer". */
export const applicationName = (company: string, role: string): string =>
  [company, role]
    .map((x) => x.replace(/[/\\:]/g, '-').replace(/^\.+/, '').trim())
    .filter(Boolean)
    .join(' – ')
    .slice(0, 100)
