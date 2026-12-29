import type { JobInfo, JobStatus } from './types'
import { clock } from './when'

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

/** Today or later. */
export const ahead = (day: string | undefined, now = new Date()): boolean => (daysSince(day ?? '', now) ?? 1) <= 0

/** Quiet for this long since they had it, talked to you or were written to: time to follow up. */
export const FOLLOW_UP_DAYS = 7
const heard = (j: JobInfo, now: Date): string => (interviewed(j, now) ? j.interview! : j.sent)
export const hasFollowed = (j: JobInfo, now = new Date()): boolean => !!j.followed && j.followed >= heard(j, now)
export const needsFollowUp = (j: JobInfo, now = new Date()): boolean =>
  (j.status === 'sent' || interviewed(j, now)) && (daysSince(hasFollowed(j, now) ? j.followed! : heard(j, now), now) ?? 0) >= FOLLOW_UP_DAYS

const ago = (day: string, now: Date): string => ((d) => (d === null ? '' : d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`))(daysSince(day, now))
/** "Sent 3 days ago", "Followed up yesterday"; empty when there is nothing to tell. */
export function sentLabel(j: JobInfo, now = new Date()): string {
  if (j.status === 'interview' && j.interview) return interviewed(j, now) && hasFollowed(j, now) ? `Wrote ${ago(j.followed!, now)}` : ''
  if (j.status === 'preparing' || !j.sent) return ''
  return j.status === 'sent' && hasFollowed(j, now) ? `Followed up ${ago(j.followed!, now)}` : `Sent ${ago(j.sent, now)}`
}

/** Days left to apply, for one that isn't sent; below zero it has closed. */
const daysLeft = (j: JobInfo, now: Date): number | null => (j.status === 'preparing' ? ((d) => (d === null ? null : -d))(daysSince(j.closes ?? '', now)) : null)
/** Near enough to do it now. */
export const CLOSING_DAYS = 3
export const closingSoon = (j: JobInfo, now = new Date()): boolean => ((d) => d !== null && d >= 0 && d <= CLOSING_DAYS)(daysLeft(j, now))
/** "Closes tomorrow", "Closed on Mon, Jan 4"; empty for one that is sent, or has no such day. */
export function closesWhen(j: JobInfo, a4 = false, now = new Date()): string {
  const d = daysLeft(j, now)
  return d === null ? '' : `${d < 0 ? 'Closed' : 'Closes'} ${whenIs(j.closes, a4, now)}`
}

/** The day of the interview as a sentence says it: "tomorrow", "on Tue, Jan 6". Empty when it isn't known. */
export function whenIs(day: string | undefined, a4 = false, now = new Date()): string {
  const d = daysSince(day ?? '', now)
  if (d === null) return ''
  if (Math.abs(d) < 2) return d < 0 ? 'tomorrow' : d ? 'yesterday' : 'today'
  const [y, m, n] = day!.split('-').map(Number)
  return `on ${new Date(y, m - 1, n).toLocaleDateString(a4 ? 'en-GB' : 'en-US', { weekday: 'short', month: 'short', day: 'numeric' })}`
}

/** "on Tue, Jan 6 at 2:30 PM": the interview, with its time once that is known. */
export function interviewWhen(j: JobInfo, a4 = false, now = new Date()): string {
  const when = whenIs(j.interview, a4, now)
  return when && j.interviewAt ? `${when} at ${clock(j.interviewAt, a4).replace(':00 ', ' ')}` : when
}

/** The day it was sent, or empty while it isn't. */
export const sentOn = (j: JobInfo | undefined): string => (j && j.status !== 'preparing' ? j.sent : '')

/** Moving to "Sent" fills in today, unless a date is already there. One that was taken back keeps its date for the rest of
 *  that day, in case "Preparing" was the slip; after that it was never sent. */
export function withStatus(j: JobInfo, status: JobStatus, now = new Date()): JobInfo {
  const { unsent, ...rest } = j
  if (status === j.status) return j
  if (status === 'preparing') return { ...rest, status, ...(j.sent ? { unsent: today(now) } : {}) }
  return { ...rest, status, sent: j.status === 'preparing' && (!j.sent || unsent !== today(now)) ? today(now) : j.sent }
}

/** What was changed in a job, put on top of what it says by now: somebody may have written in it since. */
export function jobChange(was: JobInfo, now: JobInfo): (job: JobInfo) => JobInfo {
  const changed = [...new Set([...Object.keys(was), ...Object.keys(now)])].filter((k) => was[k as keyof JobInfo] !== now[k as keyof JobInfo])
  return (job) => {
    const all = { ...job, ...Object.fromEntries(changed.map((k) => [k, now[k as keyof JobInfo]])) }
    return Object.fromEntries(Object.entries(all).filter(([, v]) => v !== undefined)) as unknown as JobInfo
  }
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
    .trim()

/** The list of applications as a table, for a spreadsheet or a work-search report: as cells, and with tabs between. */
export function applicationTable(jobs: JobInfo[]): { html: string; text: string } {
  // A spreadsheet runs what starts like a formula, in quotes or not, and a company's name may come from somebody
  // else's job post.
  const one = (t: string): string => t.replace(/\s+/g, ' ').trim().replace(/^(?=["'\s]*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20])/, "'")
  // A cell that starts with a quote is one in quotes, where each quote inside is doubled.
  const tabbed = (t: string): string => (t.startsWith('"') ? `"${t.replace(/"/g, '""')}"` : t)
  const closes = jobs.some((j) => j.status === 'preparing' && j.closes)
  const rows = [
    ['Company', 'Role', 'Status', ...(closes ? ['Closes'] : []), 'Sent', 'Followed up', 'Interview', 'Job post', 'Notes'],
    ...jobs.map((j) => [j.company, j.role, statusLabel(j.status), ...(closes ? [(j.status === 'preparing' && j.closes) || ''] : []), sentOn(j), j.followed && j.followed >= j.sent ? j.followed : '', [j.interview, j.interview && j.interviewAt].filter(Boolean).join(' '), webLink(j.link) ?? j.link, j.notes].map(one))
  ]
  const cell = (t: string): string => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  return {
    html: `<table>${rows.map((r, i) => `<tr>${r.map((c) => (i ? `<td>${cell(c)}</td>` : `<th>${c}</th>`)).join('')}</tr>`).join('')}</table>`,
    text: `${rows.map((r) => r.map(tabbed).join('\t')).join('\n')}\n`
  }
}
