import type { FormAnswer } from '../ipc'
import { detailLines, detailsFor } from './askedFor'
import { mentions, saysKind } from './company'
import { applyAddress, askedSubject, chatNumber, filledSubject, referenceIn, shownNumber, signedBy, wholeNumber } from './byMail'
import { draftChat, draftMail, draftMe } from './draft'
import { daysSince, hasFollowed, interviewed, today, webLink, withStatus } from './job'
import { greetingFor, isAnybody, letterGaps, letterText } from './letter'
import { resignation } from './leaving'
import { isFinished } from './letterReuse'
import { oneStop, signedName } from './name'
import { refereesOf } from './referees'
import type { JobInfo, ResumeDoc } from './types'
import { clock } from './when'

/** What to write to them: the application itself, by email or in a chat, after a week of silence, before and after an interview, who can tell
 *  more, the four answers to an offer, to step back, and after a no. Two go to somebody else: whoever can put in a word
 *  there, and the present employer. */
export type NoteKind = 'apply' | 'chat' | 'referral' | 'follow-up' | 'confirm' | 'thanks' | 'references' | 'accept' | 'time' | 'more' | 'decline' | 'withdraw' | 'feedback' | 'resign'
/** On a button. */
export const NOTES: Record<NoteKind, string> = { apply: 'Apply', chat: 'Apply', referral: 'Ask for a referral', 'follow-up': 'Ask for news', confirm: 'Confirm', thanks: 'Say thanks', references: 'References', accept: 'Accept', time: 'Ask for time', more: 'Ask for more', decline: 'Decline', withdraw: 'Withdraw', feedback: 'Write back', resign: 'Write your resignation' }

/** What there is to write at this point, the likeliest first. */
export function noteKinds(job: JobInfo, now = new Date()): NoteKind[] {
  if (job.status === 'sent') return ['follow-up', 'withdraw']
  if (job.status === 'offer') return ['accept', 'time', 'more', 'decline']
  if (job.status === 'closed') return job.sent && !job.done ? ['feedback'] : []
  if (job.status !== 'interview') return []
  if (interviewed(job, now)) return hasFollowed(job, now) ? ['follow-up', 'references', 'withdraw'] : ['thanks', 'follow-up', 'references', 'withdraw']
  return !job.interview ? ['confirm', 'thanks', 'references', 'withdraw'] : job.interview === today(now) ? ['thanks', 'references', 'withdraw'] : ['confirm', 'references', 'withdraw']
}

/** Where the application stands once that is sent. */
export function afterNote(job: JobInfo, kind: NoteKind, now = new Date()): JobInfo {
  if (kind === 'follow-up' || kind === 'thanks') return { ...job, followed: today(now) }
  if (kind === 'feedback') return { ...job, done: true }
  return kind === 'decline' || kind === 'withdraw' ? { ...withStatus(job, 'closed', now), done: true } : job
}

export interface Note {
  /** An address found in the application's notes or in the post, or empty. */
  to: string
  subject: string
  body: string
}

const EMAIL = /(?<![\w.+-])[\w.+-]+@[\w-]+(?:\.[\w-]+)+/

/** The number typed for a chat, whole: its country comes from the resume and the post when it isn't there. */
export const chatWhole = (doc: ResumeDoc, said: string): string => wholeNumber(said, { own: doc.data.basics.phone, post: doc.job?.post, a4: doc.page?.paper === 'a4' })
function chatTo(doc: ResumeDoc): string {
  const said = chatNumber(doc.job?.post ?? '') ?? ''
  return said.startsWith('+') ? said : shownNumber(chatWhole(doc, said)) || said
}

/** A short email about an application, ready to send but for its [gaps]. `answers` are your own to what forms ask. */
export function note(kind: NoteKind, doc: ResumeDoc, answers: FormAnswer[] = []): Note {
  const n = written(kind, doc, answers)
  // The one to apply with can be a letter of their own.
  return kind === 'apply' || kind === 'chat' ? n : { ...n, body: oneStop(n.body) }
}

function written(kind: NoteKind, doc: ResumeDoc, answers: FormAnswer[]): Note {
  const { job, letter, data } = doc
  const role = job?.role.trim() ?? ''
  const company = job?.company.trim() ?? ''
  const day = (iso = ''): string => {
    const [y, m, d] = iso.split('-').map(Number)
    return y && m && d ? ` on ${new Date(y, m - 1, d).toLocaleDateString(doc.page?.paper === 'a4' ? 'en-GB' : 'en-US', { month: 'long', day: 'numeric' })}` : ''
  }
  const post = role ? `the ${role} position${company ? ` at ${company}` : ''}` : company ? `a position at ${company}` : 'the position'
  const named = letter ? (greetingFor(letter, company) ?? letter.greeting.trim()) : ''
  // Nobody writes "Dear Harbor House" or "To Whom It May Concern" to somebody they have met.
  const nobody = isAnybody(named) || letterGaps(named).length > 0 || (company !== '' && mentions(named, company).length > 0)
  const met = daysSince(job?.interview ?? '')
  const talked = met !== null && met >= 0
  const first = ['apply', 'chat'].includes(kind) || (['follow-up', 'withdraw', 'feedback'].includes(kind) && !job?.interview)
  const hello = named && !/hiring manager/i.test(named) && (first ? !letterGaps(named).length : !nobody) ? named : ''
  const name = signedName(data.basics.name)
  const phone = data.basics.phone.trim()
  const sign = ['Kind regards,', name, phone].filter(Boolean).join('\n')
  // What somebody wrote to a person there goes before an address for everybody.
  const to = `${job?.notes ?? ''} ${letter?.to ?? ''}`.match(EMAIL)?.[0].replace(/\.$/, '') ?? ''
  if (kind === 'apply' || kind === 'chat') {
    const known = referenceIn(job?.post ?? '')
    const ref = role.includes(known) ? '' : known
    const signed = signedBy(job?.post ?? '')
    const from = saysKind(signed) || (company && (mentions(signed, company).length || mentions(company, signed).length)) ? '' : signed
    const asked = detailsFor(job?.post ?? '', data, answers)
    const details = asked.length ? `The details you asked for:\n${detailLines(asked)}` : ''
    // A chat is read on a phone: who, for what, and the file.
    if (kind === 'chat')
      return {
        to: chatTo(doc),
        subject: '',
        body: [`Hello${from ? ` ${from}` : ''},`, draftChat(data, { company, role }), details, ['Thank you,', name].filter(Boolean).join('\n')].filter(Boolean).join('\n\n')
      }
    return {
      to: applyAddress(job?.post ?? '') ?? to,
      subject: filledSubject(askedSubject(job?.post ?? ''), name, role) || `${role ? `Application for ${role}` : 'Job application'}${ref ? ` (${ref})` : ''}${name ? `: ${name}` : ''}`,
      // A finished letter is the message. It has no phone number on it, for the page around it does.
      body: isFinished(letter)
        ? [[letterText(doc).trim(), phone].filter(Boolean).join('\n'), details].filter(Boolean).join('\n\n')
        : [hello || (from ? `Dear ${from},` : 'Dear Hiring Manager,'), draftMail(data, { company, role, post: job?.post ?? '' }, undefined, details), sign].join('\n\n')
    }
  }
  // Neither goes to the employer, so their address has no place in it.
  if (kind === 'referral') {
    const link = webLink(job?.link ?? '')
    const known = referenceIn(job?.post ?? '')
    const about = draftMe(data)
    return {
      to: '',
      subject: `Could you refer me?${role ? ` ${role}` : ''}${company ? `${role ? ' at' : ''} ${company}` : ''}`,
      body: [
        'Hi [name],',
        `I hope you are well. I would like to apply for ${post}${known && !role.includes(known) ? ` (job number ${known})` : ''}. Would you be willing to refer me?`,
        `${about ? `${about} ` : ''}My resume is attached${link ? `, and here is the post:\n${link}` : '.'}`,
        'If somebody else is the better person to ask, I would be glad of a name. Thank you either way.',
        name
      ].filter(Boolean).join('\n\n')
    }
  }
  if (kind === 'resign') {
    const { subject, body } = resignation(data, answers, doc.page?.paper === 'a4')
    return { to: '', subject, body: ['Dear [your manager],', ...body, sign].join('\n\n') }
  }
  /** "Tuesday, January 6 at 2:30 PM" */
  const when = (): string => {
    const [y, m, d] = (job?.interview ?? '').split('-').map(Number)
    if (!y || !m || !d) return '[day and time]'
    const a4 = doc.page?.paper === 'a4'
    return `${new Date(y, m - 1, d).toLocaleDateString(a4 ? 'en-GB' : 'en-US', { weekday: 'long', month: 'long', day: 'numeric' })}${job?.interviewAt ? ` at ${clock(job.interviewAt, a4)}` : ''}`
  }
  const offered = `Thank you for offering me ${post}.`
  const people = refereesOf(data)
  const OTHERS: Partial<Record<NoteKind, { subject: string; body: string[] }>> = {
    confirm: {
      subject: 'Confirming our interview',
      body: [`Thank you for inviting me to interview for ${post}. I am happy to confirm ${when()}.`, 'Please let me know if there is anything I should bring or prepare. I look forward to meeting you.']
    },
    references: {
      subject: 'My references',
      body: [
        `Thank you for considering me for ${post}. ${people.length === 1 ? 'Here is somebody who' : 'Here are the people who'} can tell you more about my work:`,
        (people.length ? people : ['[name, job title, company, phone number, email]', '[name, job title, company, phone number, email]']).map((p) => `- ${p}`).join('\n'),
        'If there is anything else you need from me, please let me know.'
      ]
    },
    accept: {
      subject: 'Accepting your offer',
      body: [`${offered} I am delighted to accept.`, 'To confirm what we discussed: I will start on [start date], with a salary of [salary]. Please let me know what you need from me before then.', 'I look forward to working with you.']
    },
    time: {
      subject: 'Your offer',
      body: [`${offered} I am very happy about it, and would like to think it through properly before I answer.`, 'Could I give you my decision by [day]? If you need it sooner, please let me know.']
    },
    more: {
      subject: 'Your offer',
      body: [`${offered} I would like to say yes, and have one question before I do.`, 'With [what you bring, such as eight years of experience], I was hoping for a salary of [amount]. Is there any room to come closer to that?', 'I am happy to talk about it on the phone whenever it suits you.']
    },
    decline: {
      subject: 'Your offer',
      body: [`${offered} I enjoyed getting to know you and the team.`, 'After careful thought I have decided not to accept. It was not an easy decision, and I am grateful for the time you gave me.', 'I wish you all the best, and hope our paths cross again.']
    },
    feedback: {
      subject: 'Thank you for letting me know',
      body: [
        `Thank you for letting me know, and for ${talked ? `talking with me about ${post}. I enjoyed getting to know you and the team.` : `the time you gave my application for ${post}.`}`,
        `If you can spare a line on what would have made ${talked ? 'me' : 'it'} a stronger choice, I would be glad to hear it. And if something similar opens up, please keep me in mind.`
      ]
    },
    withdraw: {
      subject: 'Withdrawing my application',
      body: [`I would like to withdraw my application for ${post}.`, 'Thank you for considering me and for your time. I wish you every success in finding the right person.']
    }
  }
  const other = OTHERS[kind]
  if (other)
    return {
      to: to || (applyAddress(job?.post ?? '') ?? ''),
      subject: `${other.subject}${role ? `: ${role}` : ''}`,
      body: [hello || (/^(?:withdraw|feedback)$/.test(kind) && !job?.interview ? 'Dear Hiring Manager,' : 'Dear [Name],'), ...other.body, sign].join('\n\n')
    }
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
    to: to || (applyAddress(job?.post ?? '') ?? ''),
    subject: `${kind === 'thanks' ? 'Thank you for the interview' : `Following up on my application${role || !company ? '' : ` to ${company}`}`}${role ? `: ${role}` : ''}`,
    body: [...body, sign].join('\n\n')
  }
}

/** Where to put the caret first: the first gap, or nowhere in particular. */
export const firstGap = (body: string): [number, number] | null => {
  const g = letterGaps(body)[0]
  return g ? [g.at, g.at + g.text.length] : null
}
