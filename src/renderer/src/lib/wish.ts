import { isJobPost } from '../../../shared/resume/readPost'

/** Something that would make the resume, or a letter, one for a certain job. */
const TAILOR = /\b(?:tailor|customi[sz]e|personali[sz]e)\b/i
const LETTER = /\b(?:write|draft|create|generate|prepare|make)\b[^.?!\n]{0,30}\b(?:cover|covering|motivation) letter\b(?! (?:a (?:bit|little) )?(?:shorter|longer|less|more|better|warmer|sound|fit)\b)/i
const WORK =
  /\b(?:adapt|adjust|optimi[sz]e|rewrite|rework|rephrase|reword|change|update|edit|align|gear|write|draft|create|make|do|match|fit|add|include|highlight|emphasi[sz]e|stress|focus|reorder|move|cut|trim|shorten|prepare|improve|strengthen)\b[^.?!\n]{0,60}\b(?:to|for|with|from|fits?|match(?:es)?)\b[^.?!\n]{0,30}?\b(?:this(?: \w+)?|(?:that|the|these)(?: \w+)?(?= \w+\b(?! (?:at|as|in|i|where|from|title|with|done|market|search)\b))) (?:job|role|post(?:ing)?|position|company|vacancy|opening|advert?|jd|description)\b(?!['’]s)/i
/** Help around the job, not a change to the resume. */
const TALK = /\b(?:questions?|interview|tips|e-?mail|message|salary|explain|compare)\b/i

export const isForOneJob = (text: string): boolean => TAILOR.test(text) || LETTER.test(text) || (WORK.test(text) && !TALK.test(text))
/** It can't be done before the job is known. A letter can. */
export const needsAJob = (text: string): boolean => !LETTER.test(text) && isForOneJob(text)

/** The answers to "Shall I do that in a copy?" */
const HERE = /\b(?:this one|here|no|nope|not|don['’]t|without|instead|original)\b/i
export const saysCopy = (text: string): boolean =>
  /^(?:yes|yeah|yep|yup|y|ok|okay|sure|please|go ahead|do (?:it|that|so)|sounds good|good idea|(?:make |do |create )?(?:me )?(?:a|the|in a|in the) copy|copy)\b[^?]{0,30}$/i.test(text) && !HERE.test(text)
export const saysHere = (text: string): boolean => text.length < 80 && !text.includes('?') && HERE.test(text)

const linesOf = (text: string): string[] => text.split('\n').map((l) => l.trim()).filter(Boolean)
const MINE = /\b(?:i|i['’](?:m|ve|d|ll)|my|me|mine|myself)\b/gi

/** A message that is a job post, maybe with words of theirs above or below it. What they say of themselves can sound
 *  like one too: "I look like a strong candidate, with 5+ years…" */
export function isPost(text: string): boolean {
  if (!isJobPost(text)) return false
  const lines = linesOf(text)
  const body = lines.length > 3 ? lines.slice(1, -1).join(' ') : text
  const mine = body.match(MINE)?.length ?? 0
  return !mine || (body.length > 300 && mine < body.length / 200)
}

/** What of a message is their word: for a figure, a way to reach them, a fact to remember. None of it, when it looks like
 *  a post: whose line "Message me on 555 0148" is can't be told, and asking costs a click. */
export const vouched = (text: string): string => (isJobPost(text) ? '' : text)

/** Such a message in its parts: what they ask for, all they say themselves, and the post. Lines of the post are no wish
 *  of theirs: "Adapt your resume to this job", "Write to jobs@example.com for this position". */
export function apart(text: string): { wish: string; own: string; post: string } {
  const lines = linesOf(text)
  const ends = [...new Set([lines[0] ?? '', lines.length > 1 ? lines.at(-1)! : ''])].filter((l) => l && l.length < 200)
  const firstPerson = (l: string): boolean => l.search(MINE) >= 0
  const aboutIt = (l: string): boolean => /\b(?:resume|r[ée]sum[ée]|cv|letter|summary|profile|headline|it)\b/i.test(l)
  const theirs = (l: string): boolean => firstPerson(l) || (aboutIt(l) && !/\byour\b|\bappl(?:y|ications?|icants?)\b/i.test(l))
  const wish = ends.find((l) => isForOneJob(l) && !/@|\d{5}|https?:|www\./i.test(l) && theirs(l)) ?? ''
  const asked = ends.filter((l) => l !== wish && /\?$/.test(l))
  return {
    wish,
    /** Empty when there is nothing but the post. In doubt they have said more. */
    own: ends.filter((l) => l === wish || asked.includes(l) || firstPerson(l)).join('\n'),
    post: [wish, ...asked].reduce((post, l) => (l ? post.replace(l, '') : post), text).trim()
  }
}
