import { daysSince, sentOn, statusLabel, webLink, whenIs } from './job'
import type { JobInfo } from './types'

export interface Application {
  abs: string
  job: JobInfo
}
export interface Earlier extends Application {
  /** The very same job; otherwise another one with the same employer. */
  same: boolean
}

/** "The Adecco Group" and "Adecco" are one employer, and so are "Gap" and "Gap Inc.". */
function plain(name: string): string {
  const words = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/&/g, ' and ')
    .replace(/['’.]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
  return words.replace(/\b(?:inc|incorporated|llc|llp|lp|ltd|limited|plc|corp|corporation|co|company|group|gmbh|the)\b/g, ' ').replace(/ +/g, ' ').trim() || words
}

/** The name of a site, which has three parts in "harborhouse.co.uk". */
const base = (host: string): string => host.split('.').slice(/\.(?:co|com|org|net|gov|ac|edu|nhs|ltd|plc)\.[a-z]{2}$/.test(host) ? -3 : -2).join('.')
/** Without what only says which door it is: "uk.linkedin.com" is "linkedin.com". "harbor.bamboohr.com" and "cedar.bamboohr.com" are two employers. */
function siteOf(host: string): string {
  const inner = host.replace(/^(?:www\d?|m|mobile|(?:job-?)?boards?|jobs?|careers?|apply|[a-z]{2}(?:-[a-z]{2})?)\./, '')
  return inner.length < host.length && host !== base(host) ? siteOf(inner) : host
}

/** What stays the same in a link however somebody came to it: the site and the number of the post, or else its address. */
function post(link: string): { site: string; id: string } | null {
  const l = webLink(link)
  if (!l) return null
  try {
    const u = new URL(l)
    const host = u.hostname.toLowerCase()
    const named = u.href.match(/[?&](?:currentJobId|gh_jid|jobId|job_id|jk|vjk)=([\w-]{6,})/i)?.[1]
    const site = named ? base(host) : siteOf(host)
    const id = named ?? u.pathname.match(/\d{6,}(?!.*\d{6})/)?.[0]
    if (id) return { site, id: id.toLowerCase() }
    const path = u.pathname.replace(/\/+$/, '').toLowerCase()
    return path ? { site, id: path } : null
  } catch {
    return null
  }
}

/** Whether two links lead to one job. */
export function sameJob(a: string, b: string): boolean {
  const [x, y] = [post(a), post(b)]
  return !!x && !!y && x.site === y.site && x.id === y.id
}

/** Whether they lead to two jobs on one site, each with a number of its own. */
export function twoJobs(a: string, b: string): boolean {
  const [x, y] = [post(a), post(b)]
  return !!x && !!y && x.site === y.site && x.id !== y.id && !x.id.startsWith('/') && !y.id.startsWith('/')
}

/** The application somebody is about to repeat, or the latest one with the same employer. */
export function earlier(apps: Application[], now: Pick<JobInfo, 'company' | 'role' | 'link'>): Earlier | null {
  const company = plain(now.company)
  const role = plain(now.role)
  const link = post(now.link)
  let there: Application | null = null
  for (const a of apps) {
    const other = post(a.job.link)
    const onSite = !!link && !!other && link.site === other.site
    if (onSite && link.id === other.id) return { ...a, same: true }
    if (!company || plain(a.job.company) !== company) continue
    // A chain looks for the same people in many towns: two posts on one site are two jobs.
    if (role && plain(a.job.role) === role && !onSite) return { ...a, same: true }
    if (!there || sentOn(a.job) > sentOn(there.job)) there = a
  }
  return there && { ...there, same: false }
}

/** That in a sentence: "You applied for this one on Wed, Dec 3." */
export function saysEarlier({ job, same }: Earlier, a4 = false, now = new Date()): string {
  const role = job.role.trim()
  if (job.status === 'preparing') return same ? 'You already have this one. It isn’t sent yet.' : `You’re preparing another one there${role ? `: ${role}` : ''}.`
  const [y, m, d] = job.sent.split('-').map(Number)
  const when = !job.sent ? '' : (daysSince(job.sent, now) ?? 0) > 300 ? ` on ${new Date(y, m - 1, d).toLocaleDateString(a4 ? 'en-GB' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' })}` : ` ${whenIs(job.sent, a4, now)}`
  const what = same ? 'You already applied for this one' : `You also applied there${role ? ` as ${role}` : ''}`
  return `${what}${when}${job.status === 'sent' ? '' : `, and it’s marked “${statusLabel(job.status)}”`}.`
}
