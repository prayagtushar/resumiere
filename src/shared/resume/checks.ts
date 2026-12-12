import type { ResumeDoc } from './types'

export type CheckLevel = 'warning' | 'info'

export interface Check {
  id: string
  level: CheckLevel
  title: string
  detail?: string
  actions?: { label: string; run(): void }[]
}

export interface PdfLayout {
  pages: number
  lastPageLines: number
  lastPageFill: number
  text?: string
}

const LONG_BULLET = 240

export const SMALL_OVERFLOW_LINES = 12

/** Below this share of the page filled, suggest adding content (Checks and Score agree). */
export const UNDERFILL = 0.6

/** A cover letter: page fill and resume layout advice do not apply. */
const isLetter = (text = ''): boolean => /^\s*Dear\b/m.test(text) && /\b(Sincerely|Kind regards|Best regards|Regards|Yours (truly|faithfully))\b/.test(text)

/** Bracketed gaps a letter or template leaves for the writer to fill. */
const PLACEHOLDER = /\[(?:Role|Company|Your Name|Two or three sentences[^\]]*|[A-Z][a-z]+(?: [a-z]+){0,3} here)\]/g

export function layoutChecks(layout: PdfLayout | null): Check[] {
  if (!layout) return []
  const out: Check[] = []
  const gaps = [...new Set(layout.text?.match(PLACEHOLDER) ?? [])]
  if (gaps.length)
    out.push({
      id: 'placeholder',
      level: 'warning',
      title: gaps.length === 1 ? 'A placeholder is still in the text' : `${gaps.length} placeholders are still in the text`,
      detail: `Replace ${gaps.slice(0, 2).map((g) => (g.length > 40 ? `${g.slice(0, 38)}…]` : g)).join(' and ')} before you send it.`
    })
  if (isLetter(layout.text)) {
    if (layout.pages > 1) out.push({ id: 'overflow', level: 'warning', title: 'The letter runs onto a second page', detail: 'Cover letters are read in one glance; keep it to one page.' })
    return out
  }
  if (layout.pages > 1) {
    const over = layout.pages - 1
    const lines = layout.lastPageLines
    const spill = over === 1 && lines > 0 && lines <= SMALL_OVERFLOW_LINES
    out.push({
      id: 'overflow',
      // A few stray lines are a mistake; a full second page is a choice.
      level: spill ? 'warning' : 'info',
      title: over === 1 ? 'Runs onto a second page' : `Runs onto ${layout.pages} pages`,
      detail:
        spill
          ? `Only about ${lines} line${lines === 1 ? '' : 's'} spill over. Trim a bullet or two, or pick a more compact template or font.`
          : 'Fine for a long career. For a one-page resume, cut older entries or try the Compact template.'
    })
  } else if (layout.lastPageFill > 0 && layout.lastPageFill < UNDERFILL) {
    out.push({
      id: 'underfill',
      level: 'info',
      title: `Page is about ${Math.round(layout.lastPageFill * 100)}% full`,
      detail: 'There is room for another project, award or a few more results.'
    })
  }
  return out
}

const SAMPLE_EMAIL = /@example\.(com|org|net)$/i

export function contentChecks(doc: ResumeDoc | null): Check[] {
  if (!doc) return []
  const out: Check[] = []
  const b = doc.data.basics
  if (!b.name.trim()) out.push({ id: 'name', level: 'warning', title: 'Your name is empty', detail: 'Add it under Personal details.' })
  if (!b.email.trim() && !b.phone.trim())
    out.push({ id: 'contact', level: 'warning', title: 'No email or phone number', detail: 'Recruiters need a way to reach you.' })
  const sampleUrl = (u: string): boolean => /^(https?:\/\/)?(www\.)?example\.(com|org|net)\b/i.test(u.trim())
  const entryUrls = doc.data.sections.flatMap((s) => (s.kind === 'entries' ? s.items.map((e) => e.url) : []))
  if (SAMPLE_EMAIL.test(b.email.trim()) || [...b.links.map((l) => l.url), ...entryUrls].some(sampleUrl))
    out.push({
      id: 'sample',
      level: 'warning',
      title: 'Sample details are still in place',
      detail: 'Replace the example.com email and links (including project links) with your own.'
    })
  // Emoji print through the bundled Noto Emoji, in black and white. Symbols such as
  // ✓ ★ → are ordinary text and are not flagged.
  const emoji = /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F/u
  const withEmoji: string[] = []
  if ([b.name, b.headline, b.email, b.phone, b.location, ...b.links.map((l) => l.url)].some((t) => emoji.test(t ?? '')))
    withEmoji.push('Personal details')
  for (const s of doc.data.sections) if (emoji.test(JSON.stringify(s))) withEmoji.push(s.title || 'Untitled section')
  if (withEmoji.length)
    out.push({
      id: 'emoji',
      level: 'info',
      title: 'Emoji print in black and white',
      detail: `In ${withEmoji.slice(0, 3).join(', ')}. Many applicant tracking systems drop them, so don’t let one carry meaning on its own.`
    })
  const long: string[] = []
  for (const s of doc.data.sections) {
    if (s.kind !== 'entries') continue
    for (const e of s.items) for (const bl of e.bullets) if (bl.length > LONG_BULLET) long.push(e.title || s.title)
  }
  if (long.length)
    out.push({
      id: 'long-bullets',
      level: 'info',
      title: `${long.length} long bullet point${long.length === 1 ? '' : 's'}`,
      detail: `In ${[...new Set(long)].slice(0, 3).join(', ')}. Bullets over two lines are often skipped; aim for one strong result each.`
    })
  return out
}
