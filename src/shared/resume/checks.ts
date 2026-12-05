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

export const LONG_BULLET = 240

export const SMALL_OVERFLOW_LINES = 12

export function layoutChecks(layout: PdfLayout | null): Check[] {
  if (!layout) return []
  const out: Check[] = []
  if (layout.pages > 1) {
    const over = layout.pages - 1
    const lines = layout.lastPageLines
    out.push({
      id: 'overflow',
      level: 'warning',
      title: over === 1 ? 'Runs onto a second page' : `Runs onto ${layout.pages} pages`,
      detail:
        over === 1 && lines > 0 && lines <= SMALL_OVERFLOW_LINES
          ? `Only about ${lines} line${lines === 1 ? '' : 's'} spill over. Trim a bullet or two, or pick a more compact template or font.`
          : 'Most recruiters expect one page. Cut older or less relevant entries, or try the Compact template.'
    })
  } else if (layout.lastPageFill > 0 && layout.lastPageFill < 0.7) {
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
  if (SAMPLE_EMAIL.test(b.email.trim()) || b.links.some((l) => /example\.com/i.test(l.url)))
    out.push({
      id: 'sample',
      level: 'warning',
      title: 'Sample contact details are still in place',
      detail: 'Replace the example.com email and links with your own.'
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
