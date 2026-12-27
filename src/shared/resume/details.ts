import { isApplication } from './job'
import { prettyUrl } from './tex'
import { newId, type Basics, type ResumeDoc } from './types'

/** What all resumes of one person have in common: who they are and how to reach them. The headline goes with the job. */
export type DetailKind = 'name' | 'email' | 'phone' | 'location' | 'link'

/** One that was changed. A link with nothing before it is a new one. */
export interface Detail {
  kind: DetailKind
  was: string
  now: string
}

const plain = (t: string | undefined): string => (t ?? '').trim().replace(/\s+/g, ' ').toLowerCase()
const digits = (t: string | undefined): string => (t ?? '').replace(/\D/g, '').replace(/^0+/, '')

/** The same one, however it is written: "+1 (555) 010-0144" and "555-010-0144" ring the same phone. */
function same(kind: DetailKind, a: string | undefined, b: string): boolean {
  if (kind === 'link') return plain(prettyUrl((a ?? '').trim())) === plain(prettyUrl(b.trim()))
  if (kind !== 'phone') return plain(a) === plain(b)
  const [x, y] = [digits(a), digits(b)]
  return Math.min(x.length, y.length) > 6 && (x.endsWith(y) || y.endsWith(x))
}

/** Typed to its end, as far as one can tell. */
const WHOLE: Record<DetailKind, RegExp> = {
  name: /\S.*\S/,
  email: /^\S+@\S+\.[a-z]{2,}$/i,
  phone: /(?:\d\D*){7}/,
  location: /\S.*\S/,
  link: /^\S+\.[a-z]{2,}(?:[/?#:]\S*)?$/i
}

/** What a new resume starts with is nobody's. No phone has the area code 555. */
const SAMPLE = { email: /@example\.(?:com|org|net)$/i, phone: /^1?555/, link: /\bexample\.(?:com|org|net)\b/i }
const isSample = (kind: DetailKind, t: string): boolean => (kind === 'phone' ? SAMPLE.phone.test(digits(t)) : kind === 'link' ? SAMPLE.link.test(t) : SAMPLE.email.test(t.trim()))

/** What was changed for every resume of yours. In one for a single job, a town or a new link is meant for that job. */
export function changedDetails(before: Basics, after: Basics, oneJob = false): Detail[] {
  const out: Detail[] = []
  // One that is only being filled in has nothing to tell the others.
  const typedOver = !before.name.trim() || isSample('email', before.email)
  const add = (kind: DetailKind, was: string, now: string): void => {
    if (WHOLE[kind].test(now) && !(was && same(kind, was, now))) out.push({ kind, was, now })
  }
  for (const kind of ['name', 'email', 'phone', 'location'] as const) {
    const was = before[kind].trim()
    if (was && !typedOver && !isSample(kind, was) && !(oneJob && kind === 'location')) add(kind, was, after[kind].trim())
  }
  for (const l of after.links) {
    if (before.links.some((x) => x.url.trim() && same('link', x.url, l.url))) continue
    const was = before.links.find((x) => x.id === l.id)?.url.trim() ?? ''
    if (typedOver || isSample('link', l.url)) continue
    if (was && !isSample('link', was)) add('link', was, l.url.trim())
    else if (!oneJob) add('link', '', l.url.trim())
  }
  return out
}

/** "linkedin.com" for "https://www.linkedin.com/in/priya". */
const site = (url: string | undefined): string => plain(prettyUrl((url ?? '').trim())).split(/[/?#:]/)[0]

const escaped = (t: string): string => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Where it is written in a letter. */
function inText({ kind, was }: Detail): RegExp | null {
  if (!was.trim() || kind === 'location') return null
  if (kind === 'phone') {
    const all = digits(was)
    // With or without the country in front.
    const local = all.length > 10 ? `(?:${[...all.slice(0, -10)].join('[\\s().-]*')}[\\s().-]*)?` : ''
    return new RegExp(`(?<![\\d+])(?:\\+\\d{0,3}[\\s.-]*)?\\(?0?${local}\\(?${[...all.slice(-10)].join('[\\s().-]*')}(?!\\d)`, 'g')
  }
  if (kind === 'link') return new RegExp(`(?<![\\p{L}\\p{N}@./-])(https?://)?(?:www\\.)?${escaped(prettyUrl(was.trim()))}/?(?![\\p{L}\\p{N}_-]|[./][\\p{L}\\p{N}])`, 'giu')
  return new RegExp(`(?<![\\p{L}\\p{N}_@.+-])${escaped(was.trim())}(?![\\p{L}\\p{N}_@]|[.-][\\p{L}\\p{N}])`, 'giu')
}
const rewrite = (text: string, d: Detail): string => {
  const at = inText(d)
  if (!at) return text
  return text.replace(at, (_, web?: string) => (d.kind !== 'link' ? d.now : `${typeof web === 'string' ? 'https://' : ''}${prettyUrl(d.now)}`))
}

type Holder = Pick<ResumeDoc, 'data' | 'letter'>

/** Those of the changes that a resume, or the letter with it, still has the old way. */
export function outdated({ data: { basics: b }, letter }: Holder, changes: Detail[]): Detail[] {
  return changes.filter((d) => {
    // One that has another page of the same site has it on purpose.
    if (!d.was) return !b.links.some((l) => site(l.url) === site(d.now))
    if (d.kind === 'link' ? b.links.some((l) => same('link', l.url, d.was)) : same(d.kind, b[d.kind], d.was)) return true
    return !!letter && [letter.body, letter.closing].some((t) => rewrite(t, d) !== t)
  })
}

/** With the new ones in place of the old, in the letter too. Everything else in the file stays as it is. */
export function withDetails<T extends Holder>(doc: T, changes: Detail[]): T {
  const basics = { ...doc.data.basics }
  let links = basics.links ?? []
  let letter = doc.letter
  for (const d of changes) {
    if (d.kind !== 'link') {
      if (same(d.kind, basics[d.kind], d.was)) basics[d.kind] = d.now
    } else if (!d.was) {
      if (!links.some((l) => site(l.url) === site(d.now))) links = [...links, { id: newId(), label: '', url: d.now }]
    } else if (links.some((l) => same('link', l.url, d.was))) {
      const there = links.findIndex((l) => same('link', l.url, d.was))
      links = links.map((l, i) => (i === there ? { ...l, url: d.now } : l)).filter((l, i) => i === there || !same('link', l.url, d.now))
    }
    if (letter) letter = { ...letter, body: rewrite(letter.body ?? '', d), closing: rewrite(letter.closing ?? '', d) }
  }
  return { ...doc, data: { ...doc.data, basics: { ...basics, links } }, ...(letter && { letter }) }
}

/** First and last name: "Priya K. Raman, RN" is Priya Raman. */
const person = (name: string): string => ((w) => `${w[0]} ${w.at(-1)}`)(plain(name.split(',')[0]).split(' '))
/** Not somebody else's in the same folder: the name or the email is the same, or there is no name yet. */
export const samePerson = (a: Basics, b: Basics): boolean => !a.name.trim() || !b.name.trim() || person(a.name) === person(b.name) || (!!b.email.trim() && same('email', a.email, b.email))

/** The other resumes that still have it the old way: the ones to change, and the ones an employer has already, which stay
 *  the way they were sent. Somebody else's in the same folder is neither. */
export function stillOld(files: Iterable<[string, ResumeDoc]>, changes: Detail[], before: Basics, after: Basics): { change: string[]; sent: string[] } {
  const out = { change: [] as string[], sent: [] as string[] }
  const reach = changes.filter((d) => d.kind === 'phone' || d.kind === 'email')
  for (const [abs, doc] of files) {
    const b = doc.data.basics
    if (!samePerson(b, before) && !samePerson(b, after)) continue
    const status = isApplication(doc.job) ? doc.job.status : 'preparing'
    if (status === 'preparing' ? outdated(doc, changes).length : status !== 'closed' && outdated(doc, reach).length) out[status === 'preparing' ? 'change' : 'sent'].push(abs)
  }
  return out
}

const LINKS: [RegExp, string][] = [[/\blinkedin\.com\b/i, 'LinkedIn link'], [/\bgithub\.com\b/i, 'GitHub link']]
const CALLED: Record<DetailKind, string> = { name: 'name', email: 'email address', phone: 'phone number', location: 'location', link: 'link' }
/** "phone number", "email address and phone number", or "contact details" for more. */
export function calledDetails(changes: Detail[]): string {
  const all = [...new Set(changes.map((d) => (d.kind === 'link' && LINKS.find(([at]) => at.test(d.now))?.[1]) || CALLED[d.kind]))]
  return all.length > 2 ? 'contact details' : all.length === 1 && changes.length > 1 ? `${all[0]}s` : all.join(' and ')
}

/** What to ask about them: which resumes have the old ones, and whether the letter does. */
export function askDetails(changes: Detail[], files: string[], letter = false): { text: string; yes: string; no: string } {
  const many = changes.length > 1
  const where = files.length === 1 ? `“${files[0]}”` : `${files.length} other resumes`
  if (changes.every((d) => !d.was)) {
    const what = many ? 'the new links' : prettyUrl(changes[0].now)
    return { text: `Put ${what} into ${files.length === 1 ? where : `your ${where}`} too?`, yes: many ? 'Add them' : 'Add it', no: 'No' }
  }
  const what = changes.some((d) => !d.was) ? 'contact details' : calledDetails(changes)
  const text = files.length ? `Your ${what} ${many ? 'are still the old ones' : 'is still the old one'} in ${where}${letter ? ', and in this letter' : ''}.` : `Your letter still has the old ${what}.`
  return { text, yes: many ? 'Change them there' : 'Change it there', no: many ? 'Leave them' : 'Leave it' }
}

/** What was done about them. Applications that went out keep the old ones, so somebody has to be told. */
export function saysChanged(changes: Detail[], files: string[], letter: boolean, sent: number): string {
  const where = [...(files.length ? [files.length === 1 ? `“${files[0]}”` : `${files.length} resumes`] : []), ...(letter ? ['the letter'] : [])].join(' and ')
  return [where && `${changes.every((d) => !d.was) ? 'Added to' : 'Changed in'} ${where}.`, saysSent(changes, sent)].filter(Boolean).join(' ')
}
export function saysSent(changes: Detail[], sent: number): string {
  const what = calledDetails(changes.filter((d) => d.kind === 'phone' || d.kind === 'email'))
  return sent && what ? `${sent === 1 ? 'One application' : `${sent} applications`} went out with your old ${what}: let them know.` : ''
}

/** The old ones to look out for, with a change added: ways to reach somebody that lead nowhere now. One that is used
 *  again isn't old any more. */
export function retired(list: Detail[], changes: Detail[]): Detail[] {
  const fresh = changes.filter((d) => d.was && (d.kind === 'phone' || d.kind === 'email' || d.kind === 'link'))
  const rest = list
    .filter((o) => !fresh.some((d) => d.kind === o.kind && (same(o.kind, o.was, d.now) || same(o.kind, o.was, d.was))))
    .map((o) => ((then) => (then ? { ...o, now: then.now } : o))(fresh.find((d) => d.kind === o.kind && same(o.kind, o.now, d.was))))
  return [...fresh, ...rest].slice(0, 40)
}
