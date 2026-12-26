import { webLink } from './job'
import type { JobInfo } from './types'

const two = (n: number): string => String(n).padStart(2, '0')
/** In a text, commas, semicolons and backslashes are escaped, and a line break is written out. */
const text = (t: string): string => t.replace(/\r\n?/g, '\n').replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n')

/** Lines are at most 75 bytes. What is longer goes on in the next one, after a space. */
function fold(line: string): string {
  const out: string[] = []
  let part = ''
  let size = 0
  for (const c of line) {
    const n = new TextEncoder().encode(c).length
    if (size + n > 74) {
      out.push(part)
      part = ''
      size = 0
    }
    part += c
    size += n
  }
  return [...out, part].join('\r\n ')
}

/** The same for the same job, so a day that is added again after it moved takes the place of the first. */
function idOf(t: string): string {
  let h = 5381
  for (const c of t.toLowerCase()) h = (Math.imul(h, 33) ^ c.codePointAt(0)!) >>> 0
  return h.toString(36)
}

/** A day of the job search as a file for any calendar app (RFC 5545), with a reminder: the last day to apply, or
 *  the interview. Null without a day. */
export function dayFile(job: JobInfo, what: 'closes' | 'interview', now = new Date()): { name: string; event: string } | null {
  const [, y, m, d] = (/^(\d{4})-(\d\d)-(\d\d)$/.exec(job[what] ?? '') ?? []).map(Number)
  if (!d) return null
  const which = [job.role.trim(), job.company.trim()].filter(Boolean).join(', ')
  const title = `${what === 'closes' ? 'Last day to apply' : 'Interview'}${which ? `: ${which}` : ''}`
  const [h, min] = (what === 'interview' && job.interviewAt ? job.interviewAt : '').split(':').map(Number)
  const timed = min !== undefined
  // Times without a zone are those of the clock on the wall.
  const at = (days: number, hours: number): string => {
    const t = new Date(y, m - 1, d + days, timed ? h + hours : 0, timed ? min : 0)
    return `${timed ? ':' : ';VALUE=DATE:'}${t.getFullYear()}${two(t.getMonth() + 1)}${two(t.getDate())}${timed ? `T${two(t.getHours())}${two(t.getMinutes())}00` : ''}`
  }
  const remind = (before: string): string[] => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${text(title)}`, `TRIGGER:-${before}`, 'END:VALARM']
  const link = webLink(job.link)
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Resumiere//Job search//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${idOf(`${which}|${job.link.trim()}`)}-${what}@resumiere`,
    `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, '')}`,
    `DTSTART${at(0, 0)}`,
    `DTEND${timed ? at(0, 1) : at(1, 0)}`,
    `SUMMARY:${text(title)}`,
    ...(job.notes.trim() ? [`DESCRIPTION:${text(job.notes.trim().slice(0, 2000))}`] : []),
    ...(link ? [`URL:${link}`] : []),
    `TRANSP:${timed ? 'OPAQUE' : 'TRANSPARENT'}`,
    // A whole day starts at midnight, so nine in the morning is that many hours before.
    ...(timed ? [...remind('P1D'), ...remind('PT1H')] : remind(what === 'closes' ? 'PT39H' : 'PT15H')),
    'END:VEVENT',
    'END:VCALENDAR'
  ]
  return { name: title.replace(/[/\\:]+/g, ' ').replace(/\s+/g, ' ').slice(0, 60).trim(), event: `${lines.map(fold).join('\r\n')}\r\n` }
}
