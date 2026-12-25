import { STREET } from './address'
import { kindOf, unmark } from './exports'
import { calmName } from './name'
import { clean, visible } from './templates/common'
import { linkTo, prettyUrl } from './tex'
import type { Entry, ResumeData } from './types'

/** The resume in the small pieces that online application forms ask for one by one, each ready to be copied. */
export interface Piece {
  label: string
  text: string
}
export interface PieceGroup {
  title: string
  /** One for each job, school or project. */
  items: { small: Piece[]; long: Piece[] }[]
  /** All of the small ones in one go, where forms take that too. */
  all?: string
}

const piece = (label: string, text: string): Piece[] => (text.trim() ? [{ label, text: text.trim() }] : [])

const PARTICLE = /^(?:van|von|de|del|della|der|den|la|le|da|dos|du|di|al|el|bin|ibn|st\.?|ter|ten)$/i
/** Forms want first and last name apart, and not in capitals. "Jane Doe, RN" and "John Smith Jr." have more than that. */
function nameParts(name: string): Piece[] {
  const full = calmName(name.split(',')[0].trim())
  const words = full.split(/\s+/).filter(Boolean)
  if (words.length > 2 && /^(?:jr|sr|ii|iii|iv)\.?$/i.test(words.at(-1)!)) words.pop()
  if (words.length < 2) return piece('Full name', full)
  let last = words.length - 1
  while (last > 1 && PARTICLE.test(words[last - 1])) last--
  return [...piece('First name', words[0]), ...piece('Middle name', words.slice(1, last).join(' ')), ...piece('Last name', words.slice(last).join(' ')), ...piece('Full name', full)]
}

/** "18 Alder Lane, Seattle, WA 98101" as street, city, state and zip code. */
function placeParts(location: string): Piece[] {
  const parts = location.split(/\s*[,\n]\s*/).filter((p) => p.trim())
  const out: Piece[] = []
  for (const p of parts.length > 1 ? parts : []) {
    const us = p.match(/^([A-Z]{2})\s+(\d{5}(?:-\d{4})?)$/)
    if (us) out.push(...piece('State', us[1]), ...piece('Zip code', us[2]))
    else if (STREET.test(p) || /^\d+\s+\p{L}/u.test(p)) out.push(...piece('Street', p))
    else if (/^\d{5}(?:-\d{4})?$/.test(p)) out.push(...piece('Zip code', p))
    else if (/^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i.test(p)) out.push(...piece('Postcode', p))
    else out.push(...piece(!out.some((x) => x.label === 'City') ? 'City' : /^[A-Z]{2}$/.test(p) && !/^(?:UK|US)$/.test(p) ? 'State' : 'Region', p))
  }
  return [...out, ...piece('Location', location)]
}

const siteName = (url: string): string => {
  const host = prettyUrl(url).split('/')[0].toLowerCase()
  return /(?:^|\.)linkedin\./.test(host) ? 'LinkedIn' : /(?:^|\.)github\./.test(host) ? 'GitHub' : 'Website'
}

const NAMES: Record<string, [string, string]> = { education: ['Degree', 'School'], projects: ['Project', 'What it is'], volunteer: ['Role', 'Organization'], work: ['Job title', 'Company'] }

function entryPieces(e: Entry, title: string): PieceGroup['items'][number] {
  const [what, where] = NAMES[kindOf(title) ?? 'work']
  const dates = e.date.split(/\s*[–—]\s*|\s+(?:-|to|until)\s+|(?<=\d)-(?=\d{4}|present|now|current)/i)
  return {
    small: [
      ...piece(what, unmark(e.title)),
      ...piece(where, unmark(e.subtitle)),
      ...piece('Location', e.location),
      ...(dates.length === 2 ? [...piece('From', dates[0]), ...piece('To', dates[1])] : piece('Date', e.date)),
      ...piece('Link', linkTo(e.url) ?? e.url)
    ],
    long: piece('Description', e.bullets.map((b) => `- ${unmark(b)}`).join('\n'))
  }
}

export function formPieces(raw: ResumeData): PieceGroup[] {
  const data = clean(raw)
  const b = data.basics
  const contact = [...nameParts(b.name), ...piece('Email', b.email), ...piece('Phone', b.phone), ...placeParts(b.location), ...b.links.flatMap((l) => piece(l.label.trim() || siteName(l.url), linkTo(l.url) ?? l.url))]
  const out: PieceGroup[] = contact.length ? [{ title: 'Contact', items: [{ small: contact, long: [] }] }] : []
  for (const s of visible(data.sections)) {
    if (s.kind === 'text') out.push({ title: s.title, items: [{ small: [], long: piece(s.title || 'Text', unmark(s.body)) }] })
    else if (s.kind === 'entries') out.push({ title: s.title, items: s.items.map((e) => entryPieces(e, s.title)) })
    else if (s.kind === 'list') out.push({ title: s.title, items: [{ small: [], long: s.items.flatMap((l) => piece(s.title, unmark(l.text))) }] })
    else {
      // "QuickBooks (Online, Desktop)" is one skill.
      const skills = [...new Set(s.items.flatMap((r) => (unmark(r.value).trim() ? unmark(r.value).split(/[,;•·|]\s*(?![^(]*\))/) : [r.label]).map((x) => x.trim()).filter(Boolean)))]
      out.push({ title: s.title, items: [{ small: skills.map((text) => ({ label: 'Skill', text })), long: [] }], all: skills.join(', ') })
    }
  }
  return out
}
