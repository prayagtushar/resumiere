import { oneFirm, oneTitle } from '../../../shared/resume/company'
import { formerOf, type Former } from '../../../shared/resume/letterReuse'
import type { JobInfo, Letter } from '../../../shared/resume/types'

/** The jobs a file was for before, kept by its path. A letter that still names one of them was written for that one. */
export const FORMER = 'rb-was:'
const MOST = 8

export function formerJobs(path: string): Former[] {
  try {
    const kept = JSON.parse(localStorage.getItem(FORMER + path) ?? '[]')
    return Array.isArray(kept) ? kept.filter((j) => typeof j?.company === 'string' && typeof j.role === 'string') : []
  } catch {
    return []
  }
}
export function keepFormer(path: string, jobs: Former[]): void {
  try {
    if (jobs.length) localStorage.setItem(FORMER + path, JSON.stringify(jobs))
    else localStorage.removeItem(FORMER + path)
  } catch {
    // It is known until the app is closed.
  }
}

/** Those jobs once `was` has made way for `now`, the last one first. A name that is only put another way is the same job. */
export function addFormer(jobs: Former[], was: JobInfo, letter: Letter | undefined, now: JobInfo): Former[] {
  const [company, role] = [was.company.trim(), was.role.trim()]
  const other = (company && !oneFirm(company, now.company)) || (role && now.role.trim() && !oneTitle(role, now.role))
  return other ? [formerOf(was, letter, jobs), ...jobs.filter((j) => j.company !== company || j.role !== role)].slice(0, MOST) : jobs
}
