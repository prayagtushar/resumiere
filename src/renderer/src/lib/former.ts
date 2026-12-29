import type { JobInfo } from '../../../shared/resume/types'

/** The jobs a file was for before its company changed. A letter that still names one of them was written for that one. */
export type Former = Pick<JobInfo, 'company' | 'role'>
export const FORMER = 'rb-was:'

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
