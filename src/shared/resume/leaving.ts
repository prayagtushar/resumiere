import type { FormAnswer } from '../ipc'
import { noticeIn } from './askedFor'
import { goesOn } from './dates'
import { plainTitle } from './draft'
import { jobsIn, unmark } from './exports'
import { calmWords } from './name'
import { clean, visible } from './templates/common'
import type { ResumeData } from './types'

/** The job they have, or null. */
export function jobNow(data: ResumeData): { title: string; company: string } | null {
  const job = jobsIn(visible(clean(data).sections), 'work').find((e) => goesOn(e.date))
  return job ? { title: calmWords(plainTitle(job.title)), company: calmWords(unmark(job.subtitle).trim()) } : null
}

const NUMBERS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']

/** "30 days" or "Two months (negotiable)" from today, on a day people work. Null where no such time is given. */
export function lastDay(notice: string, now = new Date()): Date | null {
  const [, said, what] = /^\W*(\d{1,3}|[a-z]+)[\s-]*(day|week|month)s?\b/i.exec(notice) ?? []
  const n = Number(said) || Math.max(0, NUMBERS.indexOf(said?.toLowerCase()))
  if (!n) return null
  const [y, m, d] = [now.getFullYear(), now.getMonth(), now.getDate()]
  // A month from January 31 is the last of February.
  const day = /month/i.test(what) ? new Date(y, m + n, Math.min(d, new Date(y, m + n + 1, 0).getDate())) : new Date(y, m, d + n * (/week/i.test(what) ? 7 : 1))
  if (day.getDay() % 6 === 0) day.setDate(day.getDate() - (day.getDay() || 7) + 5)
  return day
}

/** What the present employer gets once there is a new one. */
export function resignation(data: ResumeData, answers: FormAnswer[], a4: boolean, now = new Date()): { subject: string; body: string[] } {
  const job = jobNow(data)
  const notice = noticeIn(answers)
  const day = lastDay(notice, now)?.toLocaleDateString(a4 ? 'en-GB' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric' })
  return {
    subject: 'My resignation',
    body: [
      `I am writing to let you know that I am resigning from my position${job ? ` as ${job.title}${job.company ? ` at ${job.company}` : ''}` : ''}. ${day ? `With my notice period of ${notice.match(/^\W*(\S+[\s-]*\w+)/)![1].toLowerCase()}, my` : 'My'} last working day will be ${day ?? '[last working day]'}.`,
      'I will do all I can to hand over my work well before then. Thank you for your support and for everything I have learned here.'
    ]
  }
}
