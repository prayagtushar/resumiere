import { codeOf, parts } from './address'
import { endsOf } from './dates'
import { draftAbout, draftHeadline } from './draft'
import { unmark } from './exports'
import { kindOf } from './headings'
import { plainName } from './name'
import { isReferees, refereesOf } from './personal'
import { eachPhone, EMAIL } from './redact'
import { COUNTRIES, STATES } from './regions'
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
  const full = plainName(name)
  const words = full.split(/\s+/).filter(Boolean)
  if (words.length > 2 && /^(?:jr|sr|ii|iii|iv)\.?$/i.test(words.at(-1)!)) words.pop()
  if (words.length < 2) return piece('Full name', full)
  let last = words.length - 1
  while (last > 1 && PARTICLE.test(words[last - 1])) last--
  return [...piece('First name', words[0]), ...piece('Middle name', words.slice(1, last).join(' ')), ...piece('Last name', words.slice(last).join(' ')), ...piece('Full name', full)]
}

/** "18 Alder Lane, Seattle, WA 98101" as street, city, state and zip code. */
function placeParts(location: string): Piece[] {
  const code = codeOf(location)
  const all = parts(location).filter((p) => p.text)
  if (all.length < 2 && !code) return piece('Location', location)
  const [city = '', ...more] = all.filter((p) => !p.home).map((p) => p.text)
  const kind = (p: string): string => (COUNTRIES.has(p) ? 'Country' : STATES.has(p) || /^[A-Z]{2}$/.test(p) ? 'State' : 'Region')
  return [
    ...piece('Street', all.filter((p) => p.home).map((p) => p.text).join(', ')),
    ...piece('City', city),
    ...more.flatMap((p) => piece(kind(p), p)),
    ...(code ? piece(code.label, code.text) : []),
    ...piece('Location', location)
  ]
}

const siteName = (url: string): string => {
  const host = prettyUrl(url).split('/')[0].toLowerCase()
  return /(?:^|\.)linkedin\./.test(host) ? 'LinkedIn' : /(?:^|\.)github\./.test(host) ? 'GitHub' : 'Website'
}

const NAMES: Record<string, [string, string]> = { education: ['Degree', 'School'], projects: ['Project', 'What it is'], volunteer: ['Role', 'Organization'], work: ['Job title', 'Company'] }

function entryPieces(e: Entry, title: string): PieceGroup['items'][number] {
  const [what, where] = NAMES[kindOf(title) ?? 'work']
  const dates = endsOf(e.date)
  return {
    small: [
      ...piece(what, unmark(e.title)),
      ...piece(where, unmark(e.subtitle)),
      ...piece('Location', e.location),
      ...(dates ? [...piece('From', dates[0]), ...piece('To', dates[1])] : piece('Date', e.date)),
      ...piece('Link', linkTo(e.url) ?? e.url)
    ],
    long: piece('Description', e.bullets.map((b) => `- ${unmark(b)}`).join('\n'))
  }
}

const LEADS = /\b(?:manager|director|supervisor|lead(?:er)?|head|chief|officer|president|owner|founder|professor|teacher|lecturer|principal|dean|nurse|doctor|physician|engineer|coordinator|administrator|consultant|partner|chef|foreman|superintendent|captain|editor|analyst|specialist|assistant|associate|colleague|mentor|coach|[CV][EFTOP]O?|HR|HOD)\b/i
/** "Meera Shah, Store Manager, Big Basket Mart, 404-555-0126" in the boxes a form has for each reference. */
function personPieces(line: string): PieceGroup['items'][number] {
  const mail = line.match(EMAIL)?.[0] ?? ''
  const phone = line.replace(mail, '').match(/\+?\(?\d[\d\s().-]{6,}\d/)?.[0] ?? ''
  const [who = '', ...more] = line
    .replace(mail, '')
    .replace(phone, '')
    .split(/\s*[,;|•·\t\n]\s*|\s+[–—-]\s+/)
    .map((t) => t.replace(/\b(?:tele)?(?:phone|ph|tel|mob(?:ile)?|cell|e-?mail|contact)\b\.?\s*:?\s*$/i, '').replace(/^\W+|[^\p{L}\p{N}.)]+$/gu, ''))
    .filter(Boolean)
  const job = more.findIndex((t) => LEADS.test(t))
  const as = job >= 0 ? job : more.length > 1 ? 0 : -1
  return {
    small: [...piece('Name', who), ...piece('Job title', more[as] ?? ''), ...piece('Company', more.filter((_, i) => i !== as).join(', ')), ...piece('Phone', phone), ...piece('Email', mail)],
    long: piece('Reference', line)
  }
}

/** What to paste into LinkedIn, or Naukri, so that the profile says what the resume says. */
export const PROFILE = 'For your LinkedIn profile'
export function profilePieces(raw: ResumeData): PieceGroup[] {
  const about = draftAbout(raw)
  // One sentence is what the headline already says.
  const long = [...piece('Headline', draftHeadline(raw)), ...(about.includes('\n') ? piece('About', about) : [])]
  return long.length ? [{ title: PROFILE, items: [{ small: [], long }] }] : []
}

export function formPieces(raw: ResumeData): PieceGroup[] {
  const data = clean(raw)
  const b = data.basics
  const contact = [...nameParts(b.name), ...piece('Email', b.email), ...eachPhone(b.phone).flatMap((p, i) => piece(i ? 'Second phone' : 'Phone', p)), ...placeParts(b.location), ...b.links.flatMap((l) => piece(l.label.trim() || siteName(l.url), linkTo(l.url) ?? l.url))]
  const out: PieceGroup[] = contact.length ? [{ title: 'Contact', items: [{ small: contact, long: [] }] }] : []
  // Forms ask for references even where the resume, rightly, has none.
  const people = refereesOf(raw)
  for (const s of visible(data.sections)) {
    if (isReferees(s)) continue
    if (s.kind === 'text') out.push({ title: s.title, items: [{ small: [], long: piece(s.title || 'Text', unmark(s.body)) }] })
    else if (s.kind === 'entries') out.push({ title: s.title, items: s.items.map((e) => entryPieces(e, s.title)) })
    else if (s.kind === 'list') out.push({ title: s.title, items: [{ small: [], long: s.items.flatMap((l) => piece(s.title, unmark(l.text))) }] })
    else {
      // "QuickBooks (Online, Desktop)" is one skill.
      const skills = [...new Set(s.items.flatMap((r) => (unmark(r.value).trim() ? unmark(r.value).split(/[,;•·|]\s*(?![^(]*\))/) : [r.label]).map((x) => x.trim()).filter(Boolean)))]
      out.push({ title: s.title, items: [{ small: skills.map((text) => ({ label: 'Skill', text })), long: [] }], all: skills.join(', ') })
    }
  }
  if (people.length) out.push({ title: 'References', items: people.map(personPieces) })
  return out
}
