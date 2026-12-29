import { sameJob, twoJobs } from '../../../shared/resume/before'
import { oneFirm, oneTitle, plainly } from '../../../shared/resume/company'
import { daysSince, emptyJob, webLink } from '../../../shared/resume/job'
import { closingDay, isJobPost, isTitle, justPost, readPage, readPost } from '../../../shared/resume/readPost'
import type { JobInfo } from '../../../shared/resume/types'
import { textOf } from './pasted'

export interface PagePost {
  company: string
  role: string
  /** The post as if it had been copied: title, employer and place, then the text. */
  post: string
  /** The last day to apply, YYYY-MM-DD, if the page says. */
  closes?: string
  /** It may be something else: a list of jobs, a company, a page to sign in. */
  doubt?: boolean
}

/** Job sites that answer nobody but a person in a browser: no use asking them. */
const CLOSED: [RegExp, string][] = [
  [/(?:^|\.)linkedin\.com$/i, 'LinkedIn'],
  [/(?:^|\.)indeed\.(?:com|[a-z]{2}|co\.[a-z]{2})$/i, 'Indeed'],
  [/(?:^|\.)glassdoor\.(?:com|[a-z]{2}|co\.[a-z]{2})$/i, 'Glassdoor'],
  [/(?:^|\.)ziprecruiter\.(?:com|co\.uk)$/i, 'ZipRecruiter'],
  [/(?:^|\.)monster\.(?:com|[a-z]{2}|co\.[a-z]{2})$/i, 'Monster'],
  [/(?:^|\.)(?:joinhandshake\.com|handshake\.com)$/i, 'Handshake']
]
/** "jobs.example.com"; empty when it isn't an address after all. */
export function hostOf(link: string): string {
  try {
    return new URL(link).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}
export const closedSite = (link: string): string | null => CLOSED.find(([re]) => re.test(hostOf(link)))?.[1] ?? null

/** The link somebody pasted where a post goes, when it is all there is. */
export function onlyLink(text: string): string | null {
  const t = text.trim()
  if (/\s/.test(t) || !/^https?:\/\/|^www\.|^[\w.-]+\.[a-z]{2,}\//i.test(t)) return null
  const link = webLink(t)
  return link && hostOf(link) ? link : null
}

/** The same for a link that is still being typed: whole enough to be a page of its own. */
export function postLink(text: string): string | null {
  const link = onlyLink(text)
  if (!link) return null
  const { pathname, search } = new URL(link)
  return pathname.length > 1 || search.length > 1 ? link : null
}

const JOB_SITE = /(?:^|[^a-z])(?:jobs?|careers?|vacanc(?:y|ies)|positions?|openings?|opportunit(?:y|ies)|requisitions?|hiring|recruit(?:ing|ment|er)?|apply|employment|viewjob|gh_jid|greenhouse|lever|ashbyhq|workable|smartrecruiters|myworkdayjobs|icims|taleo|bamboohr|breezy|jobvite|naukri|usajobs|totaljobs|foundit|timesjobs|internshala|wellfound)(?:[^a-z]|$)/i
const ABOUT_A_JOB = /\b(?:jobs?|roles?|positions?|vacanc(?:y|ies)|openings?|posts?|postings?|apply|applying|tailor|match|fit|letter)\b/i
/** Right before a link of their own: "Add", "I built", "my portfolio is at". What follows "from" or "for" is what the rest is about. */
const THEIR_OWN =
  /\b(?:add|put|include|mention|built|rebuilt|made|wrote|designed)\b(?:(?!\b(?:jobs?|roles?|positions?|posts?|postings?|vacanc(?:y|ies)|openings?)\b)[^.!?\n]){0,60}(?<!\b(?:from|for|of|in|with|against)[\s:(]*)$|\bmy (?:\w+ ){0,2}?(?:links?|site|website|portfolio|profile|blog|github|linkedin|page|project|article|talk|repo|app)\b[\s:(,]*(?:(?:is|at|on|here)[\s:(,]*){0,2}$/i

/** The link to a job in what somebody writes: "Tailor it to https://jobs.example.com/1". Not one of their own, such as
 *  the profile they want on their resume. */
export const jobLinkIn = (text: string): string | null => findJobLink(text)?.link ?? null
/** A site that has little else than jobs, or a page that says it is one. */
export function isJobSite(link: string): boolean {
  const { hostname, pathname, search } = new URL(link)
  const closed = closedSite(link)
  return closed === 'LinkedIn' ? /^\/(?:comm\/)?jobs\b/.test(pathname) || /[?&]currentJobId=/.test(search) : !!closed || JOB_SITE.test(`${hostname}${pathname}${search}`)
}
function findJobLink(text: string): { raw: string; link: string } | null {
  for (const { 0: raw, index } of text.matchAll(/(?:https?:\/\/|www\.)[^\s<>()"'“”]+|(?<![\w@./-])(?:[\w-]+\.)+[a-z]{2,}\/[^\s<>()"'“”]+/gi)) {
    const link = postLink(raw.replace(/[.,;:!?…]+$/, ''))
    if (!link || THEIR_OWN.test(text.slice(0, index))) continue
    // "Node.js/Express" and "ASP.NET/C#" are no addresses, and a page of LinkedIn that isn't a job is a person's.
    if (isJobSite(link) || (/^(?:https?:|www\.)/i.test(raw) && !closedSite(link) && ABOUT_A_JOB.test(text.replace(raw, ' ')))) return { raw, link }
  }
  return null
}
/** The same words with the name of the site for that link, which can say who it was sent to. `there` tells whether its post
 *  is there to read. */
export function namedJobLink(text: string, there: (link: string) => boolean): string {
  const found = findJobLink(text)
  return found ? text.replace(found.raw, () => `${there(found.link) ? 'the job post' : 'a job post that you can’t open'} on ${hostOf(found.link)}${/[.,;:!?…]+$/.exec(found.raw)?.[0] ?? ''}`) : text
}

/** The lines and sentences of a post, however they were set. */
const partsOf = (t: string): string[] => t.split(/\n|(?<=[.!?;:])\s+/).map(plainly).filter((p) => p.length > 3)
/** How much of one post is in another, from 0 to 1. One that was cut off in the middle of a sentence is in it with that, too. */
function share(of: string, all: string): number {
  const [parts, whole] = [partsOf(of), ` ${plainly(all)} `]
  const size = (ps: string[]): number => ps.join('').length
  return size(parts.filter((p, i) => whole.includes(` ${p} `) || (i === parts.length - 1 && p.length > 40 && whole.includes(p.slice(0, 40))))) / Math.max(1, size(parts))
}
/** Whether a post that was changed is still that post, so that the link to it still holds: nearly all of one is in the other. */
export const samePost = (was: string, is: string): boolean => share(was, is) > 0.8 || share(is, was) > 0.8

/** How many letters came in at one place. A post that is typed or put right by hand changes by a few at a time. */
export function cameIn(was: string, is: string): number {
  let [start, end] = [0, 0]
  while (start < was.length && was[start] === is[start]) start++
  while (end < was.length - start && was[was.length - 1 - end] === is[is.length - 1 - end]) end++
  return is.length - start - end
}

type Names = Pick<JobInfo, 'company' | 'role'>
/** What a post that comes in is to the job there is, which `old` is with its last post: that `text`, edited or whole; the `same` job
 *  in other words; `another` job; or `unsure`, where it doesn't say enough. All posts of an employer begin and end alike, so
 *  what they have in common doesn't count against another title. */
export type Kin = 'text' | 'same' | 'another' | 'unsure'
export function kin(old: Names & { post: string; link?: string }, job: Names, next: string, says: Names & { link?: string } = readPost(next)): Kin {
  if (!old.post.trim()) return 'same'
  // A chain looks for the same people in many towns, with the same words.
  if (says.link && twoJobs(old.link ?? '', says.link)) return 'another'
  if (says.link && sameJob(old.link ?? '', says.link)) return 'same'
  const [there, here] = [share(old.post, next), share(next, old.post)]
  if (there > 0.99 || here > 0.99) return 'text'
  const was = readPost(old.post)
  /** The names it goes by. One that was typed since is for the next job, unless the old post has it. */
  const known = (k: keyof Names, one: (a: string, b: string) => boolean): boolean | null => {
    const mine = job[k].trim() === old[k].trim() || ` ${plainly(old.post)} `.includes(` ${plainly(job[k])} `) ? [job[k]] : []
    const all = [old[k], was[k], ...mine].filter((n) => plainly(n))
    return plainly(says[k]) && all.length ? all.some((n) => one(n, says[k])) : null
  }
  const [firm, title] = [known('company', oneFirm), known('role', oneTitle)]
  if (firm === false || title === false) return 'another'
  if (there > 0.8 || here > 0.8) return 'text'
  // With no name on it yet, this is where its names come from.
  return (firm && title) || ![old, job, was].some((n) => plainly(n.company + n.role)) ? 'same' : 'unsure'
}

/** The job once another post takes the place of the one in `old`, which is the job as it was with that. What was read from the old
 *  post follows the new one, its link and last day too, and what somebody wrote for this one stays. A post of the same job, or
 *  the same one again, only fills what is empty and brings a link and a day of its own. */
export function withPost(job: JobInfo, old: JobInfo, now: Partial<PagePost> & { post: string; link?: string }, a4 = false): JobInfo {
  const is = readPost(now.post)
  const says = { company: now.company || is.company, role: now.role || is.role, link: now.link }
  const again = kin(old, job, now.post, says) !== 'another'
  const [text, before] = [now.post, old.post].map((p) => ` ${plainly(p)} `)
  const name = (k: 'company' | 'role', one: (a: string, b: string) => boolean): string => {
    const has = (t: string): boolean => t.includes(` ${plainly(job[k])} `)
    // Put in place of the last one, it is for the next. Of two jobs only one stays, never a bit of each.
    const mine = !!plainly(job[k]) && (again || one(job[k], says[k]) || (!!plainly(old[k]) && job[k] !== old[k] && !has(before)) || (!says[k] && has(text)))
    return mine ? job[k] : says[k]
  }
  const typed = (k: 'link' | 'closes'): boolean => !!job[k] && job[k] !== old[k]
  const day = now.closes || closingDay(now.post, a4)
  const read = !!day && !typed('closes') && job.closes === closingDay(old.post, a4)
  return {
    // Nothing has been sent for another job.
    ...(again ? job : { ...emptyJob(), notes: job.notes }),
    post: now.post,
    company: name('company', oneFirm),
    role: name('role', oneTitle),
    // "from Ana" is no address: somebody wrote that.
    link: typed('link') || (job.link && !webLink(job.link)) ? job.link : now.link || (again ? job.link : ''),
    closes: (typed('closes') || (again && !read) ? job.closes || day : day) || undefined
  }
}

/** What a post that comes in is to the one there is: the same text, the same job in other words, or null for another job.
 *  How it ends says nothing: that is the same in all posts of an employer. */
export function against(was: string, is: string): 'text' | 'job' | null {
  const [a, b] = [was, is].map((t) => t.replace(/\s+/g, ' ').trim().toLowerCase())
  return !a || !b ? null : a.includes(b) ? 'text' : a.slice(0, 80) === b.slice(0, 80) ? 'job' : null
}

type Json = Record<string, unknown>
const string = (v: unknown): string => (typeof v === 'string' ? v.trim() : Array.isArray(v) ? v.map(string).filter(Boolean).join('\n') : '')
const inside = (v: unknown): Json => (Array.isArray(v) ? inside(v[0]) : v && typeof v === 'object' ? (v as Json) : {})
/** Cloudflare's way to hide an address from robots: every letter turned by the first two signs. */
const unscrambled = (hex: string): string => (hex.match(/../g) ?? []).slice(1).map((h) => String.fromCharCode(parseInt(h, 16) ^ parseInt(hex.slice(0, 2), 16))).join('')
const decoded = (s: string): string => {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}
/** Addresses to write to, where the page has them behind a word ("Email us") or scrambled. */
function showAddresses(root: ParentNode): void {
  for (const e of Array.from(root.querySelectorAll('[data-cfemail]'))) e.textContent = unscrambled(e.getAttribute('data-cfemail')!)
  for (const a of Array.from(root.querySelectorAll('a[href^="mailto:"], a[href*="/email-protection#"]'))) {
    const href = a.getAttribute('href')!
    const to = href.startsWith('mailto:') ? decoded(href.slice(7).split('?')[0]) : unscrambled(href.split('#')[1])
    if (/^[^\s@]+@[^\s@]+$/.test(to) && !a.textContent!.includes('@')) a.append(` (${to})`)
  }
}
const readable = (html: string): string => {
  if (!/mailto:|cfemail|email-protection#/.test(html)) return html
  const { body } = new DOMParser().parseFromString(html, 'text/html')
  showAddresses(body)
  return body.innerHTML
}

/** Text that came as a page, as a page's source, or as plain lines. */
function plain(text: string): string {
  // Some keep their line breaks as two signs.
  const d = text.replace(/\\n/g, '\n')
  if (/<[a-z/]/i.test(d)) return textOf(readable(d))
  if (/&lt;\/?[a-z]/i.test(d)) return textOf(readable(new DOMParser().parseFromString(d, 'text/html').body.textContent ?? ''))
  return textOf(d.replace(/\n/g, '<br>'))
}

/** The job as the page tells it to search engines. */
function forSearch(doc: Document): Json | null {
  const found: Json[] = []
  const walk = (v: unknown, deep: number): void => {
    if (!v || typeof v !== 'object' || deep > 6) return
    if (Array.isArray(v)) return v.forEach((x) => walk(x, deep + 1))
    const o = v as Json
    if ([o['@type']].flat().some((t) => /(?:^|\/)JobPosting$/.test(string(t)))) found.push(o)
    else Object.values(o).forEach((x) => walk(x, deep + 1))
  }
  for (const s of Array.from(doc.querySelectorAll('script[type="application/ld+json"]'))) {
    const text = s.textContent ?? ''
    // Line breaks inside the text are common, and not allowed.
    for (const t of [text, text.replace(/[\u0000-\u001f]+/g, ' ')])
      try {
        walk(JSON.parse(t), 0)
        break
      } catch {
        /* the next one */
      }
  }
  return found.find((o) => string(o.description)) ?? null
}

const amount = (v: unknown): string => (Number(v) > 0 ? Number(v).toLocaleString('en-US') : '')
function pay(v: unknown): string {
  const s = inside(v)
  const { value, minValue, maxValue, unitText } = typeof s.value === 'object' ? inside(s.value) : ({ value: s.value, minValue: s.minValue, maxValue: s.maxValue } as Json)
  const sum = [...new Set([amount(minValue ?? value), amount(maxValue)])].filter(Boolean).join(' – ')
  const per = string(unitText).toLowerCase()
  return sum && `Pay: ${string(s.currency)} ${sum}${/^(?:hour|day|week|month|year)$/.test(per) ? ` a${per === 'hour' ? 'n' : ''} ${per}` : ''}`.replace(/: +/, ': ')
}
function place(o: Json): string {
  const a = inside(inside(o.jobLocation).address)
  const country = string(a.addressCountry) || string(inside(a.addressCountry).name)
  const town = [string(a.addressLocality), string(a.addressRegion) || country].filter(Boolean).join(', ')
  return [town, o.jobLocationType === 'TELECOMMUTE' && 'Remote'].filter(Boolean).join(' · ')
}

/** Some sites put any day here, long gone or years away. */
function until(v: unknown): { closes?: string } {
  const day = string(v).match(/^20\d\d-\d\d-\d\d/)?.[0] ?? ''
  const away = -(daysSince(day) ?? 1)
  return away >= 0 && away <= 180 ? { closes: day } : {}
}

const jobWords = (text: string): number => text.match(/responsibilit|requirement|qualification|what you|you will|you['’]ll|we['’]re looking|looking for|experience|duties|skills|about the (?:role|job|position)|apply/gi)?.length ?? 0
/** What reads like a job post, not like a sign-in page or an empty shell. */
const like = (text: string): boolean => text.length > 300 && jobWords(text) > 2

const write = (role: string, company: string, more: string[], text: string): PagePost => ({ role, company, post: `${[role, company, ...more].filter(Boolean).join('\n')}\n\n${text}`.trim() })

/** The post out of what a page tells search engines. */
function told(job: Json): PagePost | null {
  const text = plain(string(job.description))
  // Some keep what they ask for apart from the description.
  const rest = ['responsibilities', 'qualifications', 'experienceRequirements', 'skills'].map((k) => plain(string(job[k]))).filter((t) => t && !text.includes(t.slice(0, 60)))
  const role = plain(string(job.title))
  const company = plain(string(job.hiringOrganization) || string(inside(job.hiringOrganization).name))
  return text.length > 80 ? { ...write(role, company, [place(job), pay(job.baseSalary)], [text, ...rest].join('\n\n')), ...until(job.validThrough) } : null
}

/** The post out of what a page marks as one. */
function marked(doc: Document): PagePost | null {
  const job = doc.querySelector('[itemtype*="schema.org/JobPosting"]')
  if (!job) return null
  const prop = (name: string, box: ParentNode | null = job): string => {
    const e = box?.querySelector(`[itemprop="${name}"]`)
    return e?.getAttribute('content')?.trim() || (e ? textOf(e.innerHTML) : '')
  }
  const text = ['description', 'responsibilities', 'qualifications', 'skills', 'incentives'].map((n) => prop(n)).filter(Boolean)
  const company = prop('name', job.querySelector('[itemprop="hiringOrganization"]')) || prop('hiringOrganization')
  return text.join('').length > 300 ? write(prop('title'), company.split('\n')[0], [[prop('addressLocality'), prop('addressRegion')].filter(Boolean).join(', ')], [...new Set(text)].join('\n\n')) : null
}

/** What is around the post on any page. A form can be all of an old page, and then it stays. */
function withoutFrame(box: Element): void {
  box.querySelectorAll('script, style').forEach((e) => e.remove())
  const all = box.textContent!.length
  box.querySelectorAll('nav, footer, aside, form, button, select, svg, noscript, iframe, dialog, template, [hidden], [aria-hidden="true"], [role="navigation"], [role="dialog"], [role="contentinfo"]').forEach((e) => e.nodeName === 'FORM' && e.textContent!.length > all / 2 ? undefined : e.remove())
}

/** The job post on a page; null when the page doesn't hold one. */
export function postOf(html: string): PagePost | null {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  showAddresses(doc)
  const job = forSearch(doc)
  const said = job && told(job)
  if (said) return said

  const named = marked(doc)
  if (named) return named

  const meta = (name: string): string => doc.querySelector(`meta[property="${name}"], meta[name="${name}"]`)?.getAttribute('content')?.trim() ?? ''
  const head = (doc.title || meta('og:title')).replace(/\s+/g, ' ').trim()
  withoutFrame(doc.body)
  const box = doc.querySelector('main, [role="main"]') ?? doc.querySelector('article') ?? doc.body
  const text = textOf(box.innerHTML)
  if (!like(text)) return null
  // "Job Application for Line Cook at Harbor House"
  const [, called = '', by = ''] = head.match(/^(?:Job Application for )?(.{3,90}?) (?:at|@) (.{2,60}?)(?: [|–-] .*)?$/) ?? []
  const h1 = textOf(doc.querySelector('h1')?.innerHTML ?? '').split('\n')[0]
  const role = called || (h1.length < 100 ? h1 : '')
  const lines = text.split('\n')
  // "Back to jobs", then the title once more.
  const from = role ? lines.slice(0, 6).indexOf(role) + 1 : 0
  const post = justPost(write(role, by, [], lines.slice(from).join('\n')).post)
  return { role, company: by || readPost(post).company, post }
}

const size = (es: Element[]): number => es.reduce((n, e) => n + e.textContent!.length, 0)
const worth = (e: Element): number => jobWords(e.textContent!)
/** Everything said in a heading or a link, on one line. */
const lineOf = (e: Element): string => (e.querySelector('br, div, p') ? textOf(e.innerHTML).split('\n')[0] : e.textContent!.replace(/\s+/g, ' ').trim())
const titlesIn = (es: Element[]): string[] => ['h1', 'h2, h3'].flatMap((h) => es.flatMap((e) => (e.matches(h) ? [e] : Array.from(e.querySelectorAll(h)))).slice(0, 60).map(lineOf).filter((t) => isTitle(t, h === 'h1')))

/** The part of a page with the post, up to its title, without the list of other jobs beside it. */
function partWithPost(body: Element): Element[] {
  // The job that is open lies over the list, or scrolls by itself.
  const most = Math.max(1, worth(body) * 0.7)
  const over = Array.from(body.querySelectorAll('dialog, [role="dialog"]')).slice(0, 20).find((e) => size([e]) > 200 && titlesIn([e]).length)
  let at = over ?? Array.from(body.querySelectorAll('[data-pane], main, [role="main"], article')).slice(0, 60).filter((e) => worth(e) >= most).sort((a, b) => size([a]) - size([b]))[0] ?? body
  let box = at
  for (let deep = 0; deep < 80; deep++) {
    const kids = Array.from(at.children)
    const nearly = Math.max(1, worth(at) * 0.9)
    const next = kids.find((k) => worth(k) >= nearly)
    if (!next) break
    // Beside the post there are short lines only: a list, a menu. Whole sentences are more of the post.
    const beside = textOf(kids.filter((k) => k !== next).map((k) => k.outerHTML).join('')).split('\n')
    if (beside.filter((l) => l.length > 100).length > 1) break
    at = next
    if (beside.join('').length > 300) box = at
  }
  if (titlesIn([box]).length) return [box]
  const above: Element[] = []
  for (let e = box, up = 0; e !== body && e.parentElement && up < 80; e = e.parentElement, up++) {
    const before = Array.from(e.parentElement.children)
    before.length = before.indexOf(e)
    const titles = titlesIn(before)
    if (titles.length > 2 || size(before) > 2500 || before.some((b) => b.matches('[data-pane]'))) break
    above.unshift(...before)
    if (titles.length) return [...above, box]
  }
  return [box]
}

/** What the button in the browser sent: a page as it was to be seen, in simple HTML (see button.html). Somebody says it is a
 *  job, so there is always something to show for it. */
export function sentPost(html: string): PagePost {
  // Any website can open such a link. No job is this long.
  const doc = new DOMParser().parseFromString(html.slice(0, 400_000), 'text/html')
  showAddresses(doc)
  const { body } = doc
  // They picked the post themselves, there or in another app (services.rs): plain text, and its blank lines are theirs.
  if (body.querySelector('[data-picked]')) {
    body.querySelectorAll('br').forEach((b) => b.replaceWith('\n'))
    const lines = body.textContent!.split('\n').map((l) => l.replace(/[^\S\t]+/g, ' ').trim())
    const post = lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()
    return { ...readPost(post), post }
  }
  const job = forSearch(doc)
  doc.querySelectorAll('script').forEach((e) => e.remove())
  // A page that shows one job after the other may still tell search engines about the first. One with nothing on it can't.
  const shown = body.textContent!.replace(/\s+/g, ' ').toLowerCase()
  const said = job && (shown.trim().length < 120 || shown.includes(plain(string(job.title)).replace(/\s+/g, ' ').toLowerCase())) && told(job)
  if (said) return said
  const itself = marked(doc)
  if (itself?.role) return itself

  const part = partWithPost(body)
  part.forEach(withoutFrame)
  const text = textOf(part.map((e) => e.outerHTML).join('')).replace(/ {2,}/g, ' ')
  const who = readPage({ title: doc.title.slice(0, 300).replace(/\s+/g, ' ').trim(), lines: text.split('\n'), titles: titlesIn(part), links: part.flatMap((e) => Array.from(e.querySelectorAll('a')).slice(0, 80).map(lineOf)) })
  const post = justPost(text, who)
  // A post has sentences, and somebody who wants somebody.
  const prose = post.split('\n').filter((l) => l.length > 60).join('').length
  return isJobPost(post) || (prose >= 250 && who.role && who.company) ? { ...who, post } : { role: '', company: '', post, doubt: true }
}

/** The address of the job itself where a list has it open beside others, without what only counts clicks. */
export function jobLink(link: string): string {
  try {
    const u = new URL(link)
    const site = closedSite(link)
    const id = u.searchParams.get('currentJobId') ?? u.pathname.match(/\/jobs\/view\/(?:[^/]*-)?(\d{6,})/)?.[1]
    if (site === 'LinkedIn' && /^\d{6,}$/.test(id ?? '')) return `https://www.linkedin.com/jobs/view/${id}/`
    const key = u.searchParams.get('vjk') ?? u.searchParams.get('jk')
    if (site === 'Indeed' && /^\w{8,}$/.test(key ?? '')) return `${u.origin}/viewjob?jk=${key}`
    for (const k of [...u.searchParams.keys()]) if (/^(?:utm_\w+|trk\w*|trackingid|refid|fbclid|gclid|msclkid|mc_[ce]id|igshid)$/i.test(k)) u.searchParams.delete(k)
    return u.href
  } catch {
    return link
  }
}
