import { bulletPlace, place } from './places'
import type { ResumeDoc } from './types'

export type CheckLevel = 'warning' | 'info'

export interface Check {
  id: string
  level: CheckLevel
  title: string
  detail?: string
  actions?: { label: string; run(): void }[]
  /** The fields it is about (see places.ts), in reading order. */
  at?: string[]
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
  if (!b.name.trim()) out.push({ id: 'name', level: 'warning', title: 'Your name is empty', detail: 'Add it under Personal details.', at: ['basics.name'] })
  if (!b.email.trim() && !b.phone.trim())
    out.push({ id: 'contact', level: 'warning', title: 'No email or phone number', detail: 'Recruiters need a way to reach you.', at: ['basics.email'] })
  const sampleUrl = (u: string): boolean => /^(https?:\/\/)?(www\.)?example\.(com|org|net)\b/i.test(u.trim())
  const samples = [
    ...(SAMPLE_EMAIL.test(b.email.trim()) ? ['basics.email'] : []),
    ...b.links.filter((l) => sampleUrl(l.url)).map((l) => place(l.id, 'url')),
    ...doc.data.sections.flatMap((s) => (s.kind === 'entries' ? s.items.filter((e) => sampleUrl(e.url)).map((e) => place(e.id, 'url')) : []))
  ]
  if (samples.length)
    out.push({
      id: 'sample',
      level: 'warning',
      title: 'Sample details are still in place',
      detail: 'Replace the example.com email and links (including project links) with your own.',
      at: samples
    })
  // These scripts stack and reorder letters, and a PDF keeps the drawn order.
  if (/[\u0900-\u0DFF\u1000-\u109F\u1780-\u17FF]/.test(JSON.stringify(doc.data)))
    out.push({
      id: 'script-order',
      level: 'info',
      title: 'Job portals may misread this script in a PDF',
      detail: 'It prints correctly, but software that copies text out of a PDF can shuffle some letters. If a portal accepts Word files, export one for it.'
    })
  // Emoji print through the bundled Noto Emoji, in black and white. Symbols such as
  // ✓ ★ → are ordinary text and are not flagged.
  const emoji = /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F/u
  const withEmoji: string[] = []
  const emojiAt: string[] = []
  if ([b.name, b.headline, b.email, b.phone, b.location, ...b.links.map((l) => l.url)].some((t) => emoji.test(t ?? '')))
    (withEmoji.push('Personal details'), emojiAt.push('basics.name'))
  for (const s of doc.data.sections) if (emoji.test(JSON.stringify(s))) (withEmoji.push(s.title || 'Untitled section'), emojiAt.push(place(s.id, 'title')))
  if (withEmoji.length)
    out.push({
      id: 'emoji',
      level: 'info',
      title: 'Emoji print in black and white',
      detail: `In ${withEmoji.slice(0, 3).join(', ')}. Many applicant tracking systems drop them, so don’t let one carry meaning on its own.`,
      at: emojiAt
    })
  const long: string[] = []
  const longAt: string[] = []
  for (const s of doc.data.sections) {
    if (s.kind !== 'entries') continue
    for (const e of s.items) for (const [i, bl] of e.bullets.entries()) if (bl.length > LONG_BULLET) (long.push(e.title || s.title), longAt.push(bulletPlace(e.id, i)))
  }
  if (long.length)
    out.push({
      id: 'long-bullets',
      level: 'info',
      title: `${long.length} long bullet point${long.length === 1 ? '' : 's'}`,
      detail: `In ${[...new Set(long)].slice(0, 3).join(', ')}. Bullets over two lines are often skipped; aim for one strong result each.`,
      at: longAt
    })
  return out
}
