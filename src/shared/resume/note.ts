import { daysSince, interviewed } from './job'
import { greetingFor, letterGaps } from './letter'
import type { ResumeDoc } from './types'

/** What to write to them: after a week of silence, or the day after an interview. */
export type NoteKind = 'follow-up' | 'thanks'
export interface Note {
  /** An address found in the application's notes, or empty. */
  to: string
  subject: string
  body: string
}

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/

/** A short email about an application, ready to send but for its [gaps]. */
export function note(kind: NoteKind, doc: ResumeDoc): Note {
  const { job, letter, data } = doc
  const role = job?.role.trim() ?? ''
  const company = job?.company.trim() ?? ''
  const day = (iso = ''): string => {
    const [y, m, d] = iso.split('-').map(Number)
    return y && m && d ? ` on ${new Date(y, m - 1, d).toLocaleDateString(doc.page?.paper === 'a4' ? 'en-GB' : 'en-US', { month: 'long', day: 'numeric' })}` : ''
  }
  // "today" the same evening, the date after that.
  const met = daysSince(job?.interview ?? '')
  const post = role ? `the ${role} position${company ? ` at ${company}` : ''}` : company ? `a position at ${company}` : 'the position'
  const named = letter ? (greetingFor(letter) ?? letter.greeting.trim()) : ''
  const hello = named && !/hiring manager/i.test(named) ? named : ''
  const sign = ['Kind regards,', data.basics.name.trim(), data.basics.phone.trim()].filter(Boolean).join('\n')
  const body =
    kind === 'thanks'
      ? [
          hello || 'Dear [Name],',
          `Thank you for taking the time to talk with me${met === 0 ? ' today' : met !== null && met > 0 ? day(job?.interview) : ''} about ${post}. I enjoyed hearing about [something you talked about], and I am even more interested in the role now.`,
          'If there is anything else you need from me, please let me know. I look forward to hearing from you.'
        ]
      : job && interviewed(job)
        ? [
            hello || 'Dear [Name],',
            `Thank you again for talking with me${day(job.interview)} about ${post}. I am still very interested, and wanted to ask whether there is any news on the next steps.`,
            'If there is anything else you need from me, I am happy to send it.'
          ]
        : [
            hello || 'Dear Hiring Manager,',
            `I applied for ${post}${day(job?.sent)}${job?.followed ? ` and wrote again${day(job.followed)}` : ''}. I am still very interested, and wanted to ask whether there is any news on the next steps.`,
            'If there is anything else you need from me, I am happy to send it.'
          ]
  return {
    to: `${job?.notes ?? ''} ${letter?.to ?? ''}`.match(EMAIL)?.[0].replace(/\.$/, '') ?? '',
    subject: `${kind === 'thanks' ? 'Thank you for the interview' : `Following up on my application${role || !company ? '' : ` to ${company}`}`}${role ? `: ${role}` : ''}`,
    body: [...body, sign].join('\n\n')
  }
}

/** Where to put the caret first: the first gap, or nowhere in particular. */
export const firstGap = (body: string): [number, number] | null => {
  const g = letterGaps(body)[0]
  return g ? [g.at, g.at + g.text.length] : null
}
