import { daysSince, webLink } from '../../../shared/resume/job'
import { justPost } from '../../../shared/resume/readPost'
import { textOf } from './pasted'

export interface PagePost {
  company: string
  role: string
  /** The post as if it had been copied: title, employer and place, then the text. */
  post: string
  /** The last day to apply, YYYY-MM-DD, if the page says. */
  closes?: string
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

/** Whether a post that was changed is still that post, so that the link to it still holds. */
export function samePost(was: string, is: string): boolean {
  const w = was.trim()
  return is.includes(w.slice(0, 80)) || is.includes(w.slice(-80))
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

/** What reads like a job post, not like a sign-in page or an empty shell. */
const like = (text: string): boolean => text.length > 300 && (text.match(/responsibilit|requirement|qualification|what you|you will|you['’]ll|we['’]re looking|looking for|experience|duties|skills|about the (?:role|job|position)|apply/gi)?.length ?? 0) > 2

/** The job post on a page; null when the page doesn't hold one. */
export function postOf(html: string): PagePost | null {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const write = (role: string, company: string, more: string[], text: string): PagePost => ({ role, company, post: `${[role, company, ...more].filter(Boolean).join('\n')}\n\n${text}`.trim() })

  showAddresses(doc)
  const job = forSearch(doc)
  if (job) {
    const text = plain(string(job.description))
    // Some keep what they ask for apart from the description.
    const rest = ['responsibilities', 'qualifications', 'experienceRequirements', 'skills'].map((k) => plain(string(job[k]))).filter((t) => t && !text.includes(t.slice(0, 60)))
    const role = plain(string(job.title))
    const company = plain(string(job.hiringOrganization) || string(inside(job.hiringOrganization).name))
    if (text.length > 80) return { ...write(role, company, [place(job), pay(job.baseSalary)], [text, ...rest].join('\n\n')), ...until(job.validThrough) }
  }

  const marked = doc.querySelector('[itemtype*="schema.org/JobPosting"]')
  if (marked) {
    const prop = (name: string, box: ParentNode | null = marked): string => {
      const e = box?.querySelector(`[itemprop="${name}"]`)
      return e?.getAttribute('content')?.trim() || (e ? textOf(e.innerHTML) : '')
    }
    const text = ['description', 'responsibilities', 'qualifications', 'skills', 'incentives'].map((n) => prop(n)).filter(Boolean)
    const company = prop('name', marked.querySelector('[itemprop="hiringOrganization"]')) || prop('hiringOrganization')
    if (text.join('').length > 300) return write(prop('title'), company.split('\n')[0], [[prop('addressLocality'), prop('addressRegion')].filter(Boolean).join(', ')], [...new Set(text)].join('\n\n'))
  }

  const meta = (name: string): string => doc.querySelector(`meta[property="${name}"], meta[name="${name}"]`)?.getAttribute('content')?.trim() ?? ''
  const head = (doc.title || meta('og:title')).replace(/\s+/g, ' ').trim()
  doc.querySelectorAll('nav, footer, aside, form, button, select, svg, noscript, iframe, dialog, template, [hidden], [aria-hidden="true"], [role="navigation"], [role="dialog"], [role="contentinfo"]').forEach((e) => e.remove())
  const box = doc.querySelector('main, [role="main"]') ?? doc.querySelector('article') ?? doc.body
  const text = textOf(box.innerHTML)
  if (!like(text)) return null
  // "Job Application for Line Cook at Harbor House"
  const [, named = '', by = ''] = head.match(/^(?:Job Application for )?(.{3,90}?) (?:at|@) (.{2,60}?)(?: [|–-] .*)?$/) ?? []
  const h1 = textOf(doc.querySelector('h1')?.innerHTML ?? '').split('\n')[0]
  const role = named || (h1.length < 100 ? h1 : '')
  const lines = text.split('\n')
  // "Back to jobs", then the title once more.
  const from = role ? lines.slice(0, 6).indexOf(role) + 1 : 0
  return { role, company: by, post: justPost(write(role, by, [], lines.slice(from).join('\n')).post) }
}
