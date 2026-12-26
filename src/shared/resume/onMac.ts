import { newNumbers } from './applyEdit'
import { gapsIn } from './gaps'
import { mend } from './grammar'

/**
 * What the language model on the Mac is asked, and which of its answers are good enough to use. It is a small one:
 * quick and good with a single line, but it makes things up as soon as it is asked for more than is there. So it is
 * shown how in every question, and an answer that says something the person didn't is thrown away.
 */

/** Asks it. `again` counts up while its answers can't be used, and lets it try something less obvious. */
export type AskMac = (system: string, prompt: string, again?: number) => Promise<string>

export type MacAction = 'improve' | 'shorten' | 'fix-grammar'

const PROOFREAD = `You are a careful proofreader of resumes. Correct every mistake in the line you are given: spelling, verb form, agreement, singular or plural, a wrong or missing word. Do not change words that are right, and keep every number. Reply with the corrected line only.

Line: Helped customer find what they was looking for, and keep the shop clean
Corrected: Helped customers find what they were looking for, and kept the shop clean
Line: Led a team of 4 and cut costs by 12%
Corrected: Led a team of 4 and cut costs by 12%`

const IMPROVE_LINE = `You rewrite one line of a resume so that it is clear and strong. Reply with the new line only, as plain text.
- Every fact stays: each task, result, number, name and tool of the original is still there. Nothing is added.
- It starts with a past-tense verb. No "I", "my", "we" or "responsible for".
- Replace weak words: "did" becomes the exact verb, "helped with" becomes what was done.

Original: I was in charge of opening the store and I also did the schedules for 9 people, sales went up 5%
New line: Opened the store and scheduled 9 people, with sales up 5%`

const IMPROVE_SUMMARY = `You rewrite the summary at the top of a resume so that it is clear and specific. Reply with the new summary only, as plain text.
- Two or three short sentences without "I", "my" or "me".
- Every fact stays: job, years, numbers, skills, what they are looking for. Nothing is added.
- Empty praise goes: hard-working, motivated, passionate, team player, detail-oriented.

Original: I am a friendly and hard working person and I have 5 years experience as a cook, I love food. I want to work in a hotel.
New summary: Cook with 5 years of experience. Looking for a role in a hotel.`

const shortenLine = (words: number): string => `You shorten one line of a resume. Reply with the shorter line only, as plain text.
- At most ${words} words. Leave out what matters least, and keep the result and its number.
- Nothing is added and no number changes.
- It starts with a past-tense verb. No "I", "my" or "we".

Original: Was responsible for opening the store every morning, doing the schedules for a team of 9 people and also training the new ones
Shorter line: Opened the store daily and scheduled a team of 9`

const shortenSummary = (words: number): string => `You shorten the summary at the top of a resume. Reply with the shorter summary only, as plain text.
- At most ${words} words, in one or two sentences without "I", "my" or "me".
- Keep the job, the years, the most important numbers and what they are looking for. Nothing is added.

Original: I am a friendly and hard working person and I have 5 years experience as a cook in busy kitchens, I love food and people. I want to work in a hotel.
Shorter summary: Cook with 5 years in busy kitchens, looking for a role in a hotel.`

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g
const words = (t: string): number => t.split(/\s+/).filter(Boolean).length
/** What it gets to read: without marks, which it would copy to where they don't belong. */
export const plain = (t: string): string => t.replace(LINK, '$1').replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*(.+?)\*/g, '$1').trim()

const DIGITS: Record<string, string> = Object.fromEntries('one two three four five six seven eight nine ten eleven twelve'.split(' ').map((w, i) => [w, String(i + 1)]))
const inDigits = (t: string): string => t.replace(/\p{L}+/gu, (w) => DIGITS[w.toLowerCase()] ?? w)

/** Bold, italics and links go back around the words they were on. Null when a link has lost its words. */
function marked(before: string, after: string): string | null {
  let text = after
  const wrap = (inner: string, as: string): boolean => {
    const at = text.toLowerCase().indexOf(inner.toLowerCase())
    if (at < 0) return false
    text = text.slice(0, at) + as.replace(inner, text.slice(at, at + inner.length)) + text.slice(at + inner.length)
    return true
  }
  for (const m of before.matchAll(LINK)) if (!wrap(m[1], m[0])) return null
  for (const m of before.matchAll(/\*\*(.+?)\*\*|(?<!\*)\*([^*]+)\*(?!\*)/g)) wrap(m[1] ?? m[2], m[0])
  return text
}

/** Its answer as a line of this resume: no label, quotes or marks of its own, and a full stop only where there was one. */
function tidied(answer: string, before: string, summary: boolean): string {
  let t = answer
    .replace(/\*+/g, '')
    .trim()
    .replace(/^(?:(?:new|shorter) (?:line|summary)|corrected|line|original)\s*:\s*/i, '')
    .replace(/^[-•]\s+/, '')
    .replace(/^["“](.*)["”]$/s, '$1')
    .trim()
  if (!before.includes('\n')) t = t.replace(/\s+/g, ' ')
  if (!summary) t = /[.!?]$/.test(before) ? t.replace(/(?<![.!?])$/, '.') : t.replace(/(?<!\b(?:etc|Inc|Ltd|Jr|Sr|St))\.$/, '')
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/** Whether it says something the original doesn't, or leaves out what it was told to keep. */
export function strays(action: MacAction, before: string, after: string): boolean {
  if (!after || (/[[\]]/.test(after) && !/[[\]]/.test(before))) return true
  if (newNumbers(inDigits(before), inDigits(after)).length) return true
  const had = /\d/.test(before)
  if (action === 'shorten' ? had && !/\d/.test(after) : newNumbers(inDigits(after), before).length) return true
  // A name or a tool: a capital where no sentence starts.
  const known = before.toLowerCase()
  if ([...after.matchAll(/(?<=[^.!?:\s]\s)\p{Lu}[\p{L}\d+#-]*/gu)].some(([w]) => !known.includes(w.toLowerCase()))) return true
  // What a team did isn't one person's work.
  if (/\b(?:part|member|one) of (?:the|a|an|our|my)\b/i.test(before) && !/\b(?:part|member|one|team|joined|with|contributed|helped)\b/i.test(after)) return true
  return action !== 'shorten' && after.length > before.length * 1.15 + 10
}

export type Rewritten = { text: string } | { why: string }

/** A line, or the summary, rewritten. It says why when there is nothing to change, or nothing that can be used. */
export async function rewriteOnMac(ask: AskMac, action: MacAction, text: string, summary = false): Promise<Rewritten> {
  const before = plain(text)
  if (gapsIn(before).length) return { why: 'Fill in what’s in [brackets] first.' }
  if (action === 'fix-grammar') {
    const made = await proofread(ask, text)
    return made ? { text: made } : { why: 'No mistakes found.' }
  }
  const count = words(before)
  const most = summary ? Math.max(14, Math.round(count * 0.55)) : Math.max(8, Math.min(14, Math.round(count * 0.6)))
  const short = { why: 'It’s about as short as it gets.' }
  if (action === 'shorten' && count <= most) return short
  const system = action === 'improve' ? (summary ? IMPROVE_SUMMARY : IMPROVE_LINE) : summary ? shortenSummary(most) : shortenLine(most)
  const label = `${action === 'improve' ? 'New' : 'Shorter'} ${summary ? 'summary' : 'line'}:`
  let long = false
  for (let again = 0; again < 3; again++) {
    const after = tidied(await ask(system, `Original: ${before}\n${label}`, again), before, summary)
    if (after.toLowerCase() === before.toLowerCase()) return action === 'improve' ? { why: 'It’s clear as it is.' } : short
    if (strays(action, before, after)) continue
    if (action === 'shorten' && words(after) > count * 0.85) {
      long = true
      continue
    }
    const made = marked(text, after)
    if (made) return { text: made }
  }
  return long ? short : { why: 'Every version said something yours doesn’t, so nothing was changed.' }
}

/** The line without its mistakes, or null when it has none. */
export async function proofread(ask: AskMac, line: string): Promise<string | null> {
  const paragraphs = line.split('\n')
  const made = []
  for (const p of paragraphs) made.push((words(p) > 1 && mend(p, await ask(PROOFREAD, `Line: ${plain(p)}\nCorrected:`))) || p)
  const all = made.join('\n')
  return all === line ? null : all
}
