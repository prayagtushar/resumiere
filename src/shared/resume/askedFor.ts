import type { FormAnswer } from '../ipc'
import { endsOf, goesOn, inMonths, span } from './dates'
import { yearsLike } from './draft'
import { jobsIn, unmark } from './exports'
import { clean, visible } from './templates/common'
import type { ResumeData } from './types'

/** What a recruiter wants to know in the email itself: "share your CV with your current CTC, expected CTC and notice period". */
export interface Detail {
  /** As the post calls it, "Notice Period". */
  ask: string
  /** The answer, or a [gap]. */
  say: string
}

type Kind = 'name' | 'phone' | 'email' | 'link' | 'total' | 'relevant' | 'company' | 'title' | 'degree' | 'place' | 'now' | 'hoped' | 'notice' | 'start' | 'wanted' | 'only you know'

const KINDS: [Kind, RegExp][] = [
  ['name', /^(?:your |candidate(?:['’]?s)? )?(?:full |complete )?name$/],
  ['phone', /^(?:contact|mobile|phone|cell|telephone|whats ?app)(?: (?:no|number|details))?$/],
  ['email', /^e-?mail(?: ?id| address)?$/],
  ['link', /^linked ?in(?: (?:profile|url|id|link))?$/],
  ['relevant', /^(?:relevant|related|rel|rev)\b.*\bexp(?:erience)?$/],
  ['total', /^(?:(?:total|overall)\b.*\bexp(?:erience)?|(?:total )?(?:years of |work )?experience|total exp)$/],
  ['company', /^(?:current|present) (?:company|organi[sz]ation|employer)(?: name)?$/],
  ['title', /^(?:current|present) (?:designation|role|position|(?:job )?title)$/],
  ['degree', /^(?:highest )?(?:educational? )?(?:qualifications?|degree|education)$/],
  ['place', /^(?:current|present) (?:location|city)$|^location$/],
  ['now', /^(?:(?:current|present|last(?: drawn)?|fixed) )?(?:ctc|salary|package|compensation|pay)(?: details)?$|^c ?ctc$/],
  ['hoped', /^(?:expected|expectation|expecting|desired|minimum) (?:ctc|salary|package|compensation|pay)$|^e ?ctc$|^(?:salary|pay|compensation|ctc) (?:expectations?|requirements?|expected)$/],
  ['notice', /^(?:official |current |minimum )?notice period(?: required)?$|^n ?p$|^last working day$|^lwd$/],
  ['start', /^(?:how soon|when) (?:can you|you can) (?:join|start)$|^(?:earliest )?(?:possible )?(?:start|joining) (?:date|time)$|^availability(?: to (?:start|join))?$/],
  ['wanted', /^preferred (?:work )?locations?$|^(?:willing(?:ness)?|ready|open) to (?:relocate|travel)$|^relocation$/],
  ['only you know', /^reasons? (?:for|of) (?:the )?(?:job )?(?:change|leaving|looking).*|^(?:any )?(?:other )?offers?(?: in hand| if any)?$|^(?:date of birth|d ?o ?b)$|^(?:pan|pan ?card)(?: (?:no|number))?$|^passport.*|^(?:available|availability) (?:for|on)\b.*|^alternat(?:e|ive) .*|^(?:primary |key )?skills$/]
]
const plain = (label: string): string => label.toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/\bexp\b\.?/g, 'exp').replace(/[.#*]+/g, ' ').replace(/\s+/g, ' ').trim()
const kindOf = (label: string): Kind | null => KINDS.find(([, re]) => re.test(plain(label)))?.[0] ?? null

/** "please share your CV with the below details" */
const CALLS =
  /\b(?:following|below|mentioned|these|mandatory|required|your|ctc)\b[^\n:]{0,50}\b(?:details?|information|info)\b|\bdetails?\b[^\n:]{0,25}\b(?:below|required|needed)\b|\b(?:share|send|mention|provide|confirm|fill|revert|reply)\b[^\n:]{0,60}\b(?:following|below)\b/i
const REQUEST = /\b(?:mention|share|send|forward|submit|drop|what[’']?s ?app|provide|includ(?:e|ing)|specify|stat(?:e|ing)|indicat(?:e|ing)|confirm|furnish|quot(?:e|ing)|reply|revert|e-?mail|appl(?:y|ying)|along with)\b/i
const PAYS = 'ctc|salary|compensation|package'
/** The same inside a sentence. */
const SAID = new RegExp(
  `\\b(?:(?:current|present|last drawn) (?:and|&|\\/|,) ?expected (?:${PAYS})|(?:current|present|last drawn|expected|desired) (?:${PAYS})|e\\.?ctc|c\\.?ctc|(?:total|relevant|overall)(?: years of)?(?: work)? exp(?:erience)?|notice period|(?:salary|pay|compensation|ctc) (?:expectations?|requirements?)|(?:earliest )?(?:start|joining) date|availability(?: to (?:start|join))?|(?:current|present|preferred) location|(?:current|present) (?:company|employer|designation)|reasons? for (?:change|leaving))\\b`,
  'gi'
)
const tidy = (label: string): string => {
  const t = label.replace(/\b(?:thanks|warm regards|regards)\b.*$/i, '').replace(/\s+/g, ' ').replace(/^[^\p{L}]+|[\s:=?_.–-]+$/gu, '').trim()
  return t && t[0].toUpperCase() + t.slice(1)
}

/** What the post leaves blank for you to answer, in its own words. */
export function askedDetails(post: string): string[] {
  const lines = post.split(/\r?\n/).map((l) => l.trim())
  const out: string[] = []
  const add = (label: string): void => {
    const ask = tidy(label)
    // "Current & expected salary" are two answers.
    const both = ask.match(new RegExp(`^(current|present|last drawn) (?:and|&|\\/|,) ?expected (${PAYS})$`, 'i'))
    if (both) return [`${both[1]} ${both[2]}`, `Expected ${both[2]}`].forEach(add)
    const kind = kindOf(ask)
    if (ask && !out.some((o) => o.toLowerCase() === ask.toLowerCase() || (kind && kind !== 'only you know' && kindOf(o) === kind))) out.push(ask)
  }
  /** "3. Notice Period:" with nothing after it; without a colon only what recruiters are known to ask. */
  const blank = (l: string): string | null => {
    const t = l.replace(/^(?:[-–•*·▪➢✓✔>]+|\(?\d{1,2}[.)])\s*/, '')
    const [, label, mark = ''] = t.match(/^([A-Za-z][^:=?_\n]{0,70}?)\s*(?:([:=?_–-]+)[\s:=?_.–-]*(?:years?|yrs|days|lakhs?|lacs?|y\/n|yes\/no)?)?[^\w)]*$/i) ?? []
    if (!label || label.split(/\s+/).length > 8) return null
    return kindOf(label) || (/[:=]/.test(mark) && !/^(?:regards|thanks|note|contact|warm regards|thanks (?:and|&) regards)$/i.test(label)) ? label : null
  }
  /** Pay and notice are what this is about; a heading such as "Qualifications" alone is something else. */
  const enough = (list: string[]): boolean => list.some((x) => /^(?:now|hoped|notice)$/.test(kindOf(tidy(x)) ?? '') || /expected (?:ctc|salary)/i.test(x)) || new Set(list.map((x) => kindOf(tidy(x))).filter((k) => k && k !== 'degree' && k !== 'only you know')).size > 2
  lines.forEach((l, i) => {
    const call = out.length ? null : l.match(CALLS)
    if (!call) return
    // "… with below details: 1) Total Exp: 2) CTC:" on one line, or without any marks at all.
    const own = l.slice(call.index! + call[0].length)
    const pieces = own.split(/[:,;]|\s-\s?|\s(?=\(?\d{1,2}[.)]\s)/).map((x) => tidy(x.replace(/^[\s–-]*(?:\(?\d{1,2}[.)])?/, ''))).filter((x) => kindOf(x))
    const said = [...own.matchAll(SAID)].map((m) => m[0])
    const here = pieces.length > 1 && pieces.length >= said.length ? pieces : said
    if (here.length > 1 && enough(here)) return here.forEach(add)
    let j = i + 1
    while (j < lines.length && !lines[j]) j++
    const list: string[] = []
    for (; j < lines.length && list.length < 24; j++) {
      const label = lines[j] ? blank(lines[j]) : ''
      if (label === null) break
      if (label) list.push(label)
      else if (list.length && !blank(lines[j + 1] ?? 'x x')) break
    }
    if (enough(list)) list.forEach(add)
  })
  // Three blanks one under the other say it without a word before them.
  if (!out.length)
    for (let i = 0; i + 2 < lines.length && !out.length; i++) {
      let j = i
      while (j < lines.length && /[:=]\s*$/.test(lines[j]) && kindOf(tidy(lines[j].replace(/^\(?\d{1,2}[.)]\s*/, '')))) j++
      const list = lines.slice(i, j).map((l) => l.replace(/^\(?\d{1,2}[.)]\s*/, ''))
      if (list.length > 2 && enough(list)) list.forEach(add)
    }
  // "Please include your salary expectations and notice period."
  if (!out.length)
    for (const sentence of post.split(/\n|(?<=[a-z)][.!?])\s+/)) {
      const asks = sentence.length < 400 ? sentence.match(REQUEST) : null
      if (!asks || /\b(?:we|our|offer(?:ed|s)?|depend\w*|commensurate|based on|negotiable|will be)\b/i.test(sentence.slice(asks.index))) continue
      const found = [...sentence.slice(asks.index).matchAll(SAID)]
      if (!found.length || found[0].index > 160 || !enough(found.map((m) => m[0]))) continue
      found.forEach(([m]) => add(m))
    }
  return out
}

const count = (n: number, what: string): string => `${n} ${what}${n === 1 ? '' : 's'}`
/** Everything ever worked, two jobs at once counted once: "5 years 3 months", or "5 years" where whole years will do. */
export function worked(data: ResumeData, now = new Date(), whole = false): string {
  const jobs = jobsIn(visible(clean(data).sections), 'work')
  const spans = jobs.map((e) => span(e.date, now)).filter((s) => !!s).sort((a, b) => a![0] - b![0]) as [number, number][]
  if (!spans.length || spans.length < jobs.length) return ''
  let months = 0
  let until = 0
  const exact = jobs.every((e) => inMonths(e.date))
  for (const [a, b] of spans) {
    // "Jun 2020 – Aug 2020" is three months of work, not two.
    const end = exact ? b + 1 : b
    months += Math.max(0, end - Math.max(a, until))
    until = Math.max(until, end)
  }
  const [years, rest] = [Math.floor(months / 12), exact ? months % 12 : 0]
  return [years && count(years, 'year'), !(whole && years) && rest && count(rest, 'month')].filter(Boolean).join(' ')
}

/** Those worth keeping for the next post. */
const KEPT = new Set<Kind>(['now', 'hoped', 'notice', 'start', 'wanted'])

/** Whether the post asks for pay, notice or a place: what the next one will ask again. */
export const asksAgain = (post: string): boolean => askedDetails(post).some((ask) => KEPT.has(kindOf(ask)!))

/** What the post wants to know, answered from the resume and from your own answers as far as they go. */
export function detailsFor(post: string, data: ResumeData, answers: FormAnswer[] = [], now = new Date()): Detail[] {
  const jobs = jobsIn(visible(clean(data).sections), 'work')
  const job = jobs[0] && (goesOn(jobs[0].date) || goesOn(endsOf(jobs[0].date)?.[1] ?? '')) ? jobs[0] : null
  const school = jobsIn(visible(clean(data).sections), 'education')[0]
  const like = jobs.length ? yearsLike(jobs, now) : 0
  const b = data.basics
  const known: Partial<Record<Kind, string>> = {
    name: b.name,
    phone: b.phone,
    email: b.email,
    link: b.links.find((l) => /linkedin\./i.test(l.url))?.url,
    total: worked(data, now),
    relevant: like ? count(like, 'year') : '',
    company: job?.subtitle,
    title: job?.title,
    degree: school?.title,
    place: b.location
  }
  return askedDetails(post).map((ask) => {
    const kind = kindOf(ask)
    // A post can ask for anything. Of your own answers only pay, notice and place go in by themselves; an address, an ID number or a reference stays a gap.
    const mine = kind && KEPT.has(kind) ? answers.filter((a) => KEPT.has(kindOf(a.ask)!)) : []
    const same = mine.find((a) => a.ask.trim().toLowerCase() === ask.toLowerCase()) ?? mine.find((a) => kindOf(a.ask) === kind) ?? mine.find((a) => (kind === 'notice' || kind === 'start') && /^(?:notice|start)$/.test(kindOf(a.ask)!))
    const say = unmark((kind && known[kind]) || same?.say || '').replace(/\s+/g, ' ').trim()
    return { ask, say: say || `[${ask.replace(/\b[A-Z][a-z]+/g, (w) => w.toLowerCase())}]` }
  })
}

/** As lines of an email. */
export const detailLines = (details: Detail[]): string => details.map((d) => `- ${d.ask}: ${d.say}`).join('\n')

/** Your own answers after an email went out with these in it: what pay, notice and places you wrote stay for the next one. */
export function answersKept(answers: FormAnswer[], post: string, body: string, id: () => string): FormAnswer[] {
  let out = answers
  for (const ask of askedDetails(post)) {
    const kind = kindOf(ask)
    if (!kind || !KEPT.has(kind)) continue
    const line = body.split('\n').find((l) => l.toLowerCase().startsWith(`- ${ask.toLowerCase()}:`))
    const say = line?.slice(line.indexOf(':') + 1).trim() ?? ''
    if (!say || /^\[.*\]$/.test(say)) continue
    const at = out.findIndex((a) => a.ask.trim().toLowerCase() === ask.toLowerCase() || kindOf(a.ask) === kind)
    if (at < 0) out = [...out, { id: id(), ask, say }]
    else if (out[at].say.trim() !== say) out = out.map((a, i) => (i === at ? { ...a, say } : a))
  }
  return out
}
