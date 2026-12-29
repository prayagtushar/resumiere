import { townOnly } from './address'
import { clean, visible } from './templates/common'
import { isReferees, withoutPersonal } from './personal'
import { CHAT_LINK, eachPhone, isCall, PHONE } from './redact'
import { paragraphs } from './paragraphs'
import { LINKED, linkTo, MARKS, prettyUrl, STYLES, unstar } from './tex'
import type { ResumeData, Section } from './types'

const esc = (t: string): string => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

const link = (url: string, label: string, html = esc(label)): string => {
  const to = linkTo(url)
  return to ? `<a href="${esc(to)}">${html}</a>` : html
}

/** **bold**, *italic*, [text](url) and bare links. */
function inline(text: string, marks = MARKS): string {
  let out = ''
  let last = 0
  for (const m of text.matchAll(marks)) {
    out += esc(text.slice(last, m.index))
    if (m[1] !== undefined) out += `<strong>${inline(m[1], marks)}</strong>`
    else if (m[2] !== undefined) out += `<em>${inline(m[2], marks)}</em>`
    else if (m[5] !== undefined) out += link(m[5], prettyUrl(m[5]))
    else out += link(m[4], m[3], inline(m[3], STYLES))
    last = m.index! + m[0].length
  }
  return out + esc(text.slice(last))
}

/** Line breaks as they are on the page. */
const broken = (p: string): string => p.split('\n').map((l) => inline(l)).join('<br>')

function body(s: Section): string {
  if (s.kind === 'text') return paragraphs(s.body).map((p) => `<p>${broken(p)}</p>`).join('\n')
  if (s.kind === 'skills')
    return `<dl>\n${s.items.map((r) => `<div>${r.label.trim() ? `<dt>${esc(r.label.trim())}</dt>` : ''}<dd>${inline(r.value.trim())}</dd></div>`).join('\n')}\n</dl>`
  if (s.kind === 'list') return `<ul>\n${s.items.map((l) => `<li>${inline(l.text.trim())}</li>`).join('\n')}\n</ul>`
  return s.items
    .map((e) => {
      const side = [e.date.trim(), e.location.trim()].filter(Boolean).map(esc)
      const url = e.url.trim() && link(e.url, e.urlLabel.trim() || prettyUrl(e.url))
      // With no title, the employer or school takes its place rather than leaving an empty heading.
      const [title, sub] = e.title.trim() ? [e.title.trim(), e.subtitle.trim()] : [e.subtitle.trim(), '']
      return [
        '<article>',
        '<header>',
        `<div>${title ? `<h3>${inline(title)}</h3>` : ''}${sub ? `<p class="sub">${inline(sub)}</p>` : ''}${url ? `<p class="sub">${url}</p>` : ''}</div>`,
        side.length ? `<p class="when">${side.map((x) => `<span>${x}</span>`).join('')}</p>` : '',
        '</header>',
        e.bullets.length ? `<ul>\n${e.bullets.map((b) => `<li>${broken(paragraphs(b).join('\n'))}</li>`).join('\n')}\n</ul>` : '',
        '</article>'
      ]
        .filter(Boolean)
        .join('\n')
    })
    .join('\n')
}

const CSS = `
:root{color-scheme:light dark;--accent:ACCENT;--fg:#1c1d1f;--soft:#5c5f66;--line:#dfe1e5;--bg:#fff}
@media (prefers-color-scheme:dark){:root{--accent:color-mix(in oklab,ACCENT 45%,#fff);--fg:#ececee;--soft:#a5a8b0;--line:#33353a;--bg:#151618}}
*{box-sizing:border-box;margin:0}
body{background:var(--bg);color:var(--fg);font:17px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-text-size-adjust:100%;overflow-wrap:break-word}
main{max-width:46rem;margin:0 auto;padding:clamp(2rem,7vw,5rem) 1.25rem}
h1{font-size:clamp(2rem,6vw,2.75rem);line-height:1.1;letter-spacing:-.02em;text-wrap:balance}
.headline{font-size:1.2rem;color:var(--soft);margin-top:.4rem}
.contact{display:flex;flex-wrap:wrap;gap:.25rem 1.25rem;list-style:none;padding:0;margin-top:1rem;font-size:.95rem}
a{color:var(--accent);text-underline-offset:.2em;text-decoration-thickness:1px}
a:focus-visible{outline:2px solid var(--accent);outline-offset:3px;border-radius:2px}
section{margin-top:2.75rem}
h2{font-size:1.15rem;color:var(--accent);padding-bottom:.4rem;border-bottom:1px solid var(--line);margin-bottom:1.1rem}
article+article{margin-top:1.75rem}
article header{display:flex;justify-content:space-between;gap:.25rem 1.5rem}
article header>div{min-width:0}
h3{font-size:1.05rem;line-height:1.4}
.sub,.when{color:var(--soft)}
.when span{display:block}
.when{text-align:right;font-size:.9rem;flex-shrink:0;max-width:45%;font-variant-numeric:tabular-nums}
ul{padding-left:1.15rem}
article ul{margin-top:.6rem}
li+li{margin-top:.35rem}
.contact li+li{margin-top:0}
li::marker{color:var(--soft)}
p+p{margin-top:.8rem}
.sub+.sub{margin-top:0}
dl{display:grid;gap:.5rem}
dl div{display:grid;grid-template-columns:9rem 1fr;gap:1rem}
dt{font-weight:600}
dd:only-child{grid-column:1/-1}
@media (max-width:34rem){article header{flex-direction:column}.when{text-align:left;max-width:none}.when span{display:inline}.when span+span::before{content:' · '}dl div{grid-template-columns:1fr;gap:0}}
@media print{:root{--accent:ACCENT;--fg:#000;--soft:#444;--line:#ccc;--bg:#fff}body{font-size:10.5pt}main{max-width:none;padding:0}section{margin-top:1.4rem}article{break-inside:avoid}}
`.trim()

/** Takes phone numbers out of a text. One that stands by itself between two separators goes along
 *  with its label; one inside a sentence leaves a note, or the sentence would break off. */
function without(number: RegExp, text: string): string {
  const mark = '\uE000'
  const marked = text
    .replace(new RegExp(LINKED, 'g'), (whole, label: string, url: string) => (isCall(url) ? label : whole))
    .replace(CHAT_LINK, mark)
    // The number in any other link belongs to its address.
    .split(/(\]\((?:[^()\s]|\([^()\s]*\))*\)|https?:\/\/[^\s)]+)/)
    .map((t, i) => (i % 2 ? t : t.replace(number, mark)))
    .join('')
  if (!marked.includes(mark)) return marked
  return marked
    .split('\n')
    .map((line) => {
      const parts = line.split(/(\s*[|•·;,]\s*|\s+[–—-]\s+)/)
      return parts
        .flatMap((part, i): [string, string][] => {
          if (i % 2) return []
          const alone = part.includes(mark) && !/[\p{L}\p{N}]/u.test(part.replaceAll(mark, '').replace(/\b(?:telephone|phone|mobile|tel|cell|call|[tmp])\b/gi, ''))
          return alone ? [] : [[parts[i - 1] ?? '', part.replace(/\(?\uE000\)?/g, '(number on request)')]]
        })
        .map(([sep, part], i) => (i ? sep : '') + part)
        .join('')
    })
    .join('\n')
}

const REACHES = /\b(?:supervisor|manager|contact|reference|referee|reach|(?:tele)?phone|mobile|cell|tel|call)\b/i
/** The resume without a phone number: your own wherever it was typed, and any at all in the
 *  headline, the paragraphs and the lists, where one is always a way to reach someone. */
function withoutPhone(data: ResumeData): ResumeData {
  const spaced = (d: string): string => [...d].join('[\\s().~-]*')
  const own = eachPhone(data.basics.phone)
    .map((p) => p.replace(/\D/g, ''))
    .filter((d) => d.length > 6)
    .flatMap((d) => (d.length > 10 ? [d, d.slice(-10)] : [d]))
    .map(spaced)
  const mine = own.length ? new RegExp(`\\+?\\(?(?:${own.join('|')})(?!\\d|[\\w.%+-]*@)`, 'g') : null
  const strip = <T>(v: T): T =>
    (typeof v === 'string' ? (mine ? without(mine, v) : v) : Array.isArray(v) ? v.map(strip) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'id' || k === 'url' || k === 'email' ? x : strip(x)])) : v) as T
  const { basics, sections } = strip(data)
  return {
    basics: { ...basics, phone: '', headline: without(PHONE, basics.headline), links: basics.links.filter((l) => !isCall(l.url)) },
    sections: sections.map((s) => {
      if (s.kind === 'text') return { ...s, body: without(PHONE, s.body) }
      if (s.kind === 'list') return { ...s, items: s.items.map((l) => ({ ...l, text: without(PHONE, l.text) })).filter((l) => l.text.trim()) }
      if (s.kind === 'skills') return { ...s, items: s.items.map((r) => ({ ...r, value: without(PHONE, r.value) })).filter((r) => r.value.trim()) }
      // "Supervisor: Dana Whitfield, 404-555-0126". A hotline someone ran is part of the story.
      const told = (t: string): string => (REACHES.test(t) ? without(PHONE, t) : t)
      return { ...s, items: s.items.map((e) => ({ ...e, title: told(e.title), subtitle: told(e.subtitle), location: told(e.location), bullets: e.bullets.map(told).filter((b) => b.trim()) })) }
    })
  }
}

/** What the web page has less than the resume, for the message after making one. */
export function leftOut(raw: ResumeData): string {
  const data = clean(raw)
  const others = data.sections.filter((s) => !isReferees(s))
  const own = JSON.stringify(withoutPersonal({ ...data, sections: others }).sections) !== JSON.stringify(others)
  const phone = data.basics.phone.trim() || data.basics.links.some((l) => isCall(l.url))
  const gone = [phone && 'your phone number', own && 'your personal details', others.length < data.sections.length && 'your references'].filter(Boolean)
  return gone.join(', ').replace(/, ([^,]*)$/, ' and $1')
}

/** The resume as one HTML file: no scripts, no fonts or files to load, ready to
 *  put on any host. The phone number, the street and personal details such as a date of
 *  birth are left out, since pages get scraped. */
export function toWebPage(raw: ResumeData, accent = '1E4E9C'): string {
  const data = withoutPhone(withoutPersonal(clean(raw)))
  const b = data.basics
  const name = b.name.trim() || 'Resume'
  const title = [name, b.headline.trim()].filter(Boolean).join(' – ')
  const summary = data.sections.find((s) => s.kind === 'text' && s.body.trim())
  const about = summary?.kind === 'text' ? unstar(summary.body.replace(new RegExp(LINKED, 'g'), '$1')).replace(/\s+/g, ' ').trim() : ''
  const contact = [
    b.email.trim() && link(`mailto:${b.email.trim()}`, b.email.trim()),
    esc(townOnly(b.location)),
    ...b.links.map((l) => link(l.url, l.label.trim() || prettyUrl(l.url)))
  ].filter(Boolean)
  const color = /^[\da-f]{6}$/i.test(accent) ? `#${accent}` : '#1E4E9C'
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
${about ? `<meta name="description" content="${esc(about.length > 160 ? `${about.slice(0, 157).replace(/\s+\S*$/, '')}…` : about)}">\n` : ''}<style>
${CSS.replaceAll('ACCENT', color)}
</style>
</head>
<body>
<main>
<header>
<h1>${esc(name)}</h1>
${b.headline.trim() ? `<p class="headline">${esc(b.headline.trim())}</p>\n` : ''}${contact.length ? `<ul class="contact">\n${contact.map((c) => `<li>${c}</li>`).join('\n')}\n</ul>\n` : ''}</header>
${visible(data.sections)
  .map((s) => `<section>\n${s.title.trim() ? `<h2>${esc(s.title.trim())}</h2>\n` : ''}${body(s)}\n</section>`)
  .join('\n')}
</main>
</body>
</html>
`
}
