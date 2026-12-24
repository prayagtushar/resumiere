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

/** A file name for an application: "Acme – Platform Engineer". */
export const applicationName = (company: string, role: string): string =>
  [company, role]
    .map((x) => x.replace(/[/\\:]/g, '-').replace(/^\.+/, '').trim())
    .filter(Boolean)
    .join(' – ')
    .slice(0, 100)
