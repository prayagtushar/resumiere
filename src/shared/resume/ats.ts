import type { Check } from './checks'

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/
const PHONE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)?\d{3,4}[\s.-]?\d{3,4}/
const ODD_DASH = /[\u2010\u2011\u2012\u2212]/

/** Parsers go by the word: "Marketing Experience" and "Skills & Interests" file as well as the plain ones. */
const HEADINGS: Record<string, RegExp> = {
  Experience: /\bexperience\b|^(?:employment|work|career)(?: history)?$|^(?:academic )?appointments$|^internships?$/i,
  Education: /\beducation\b/i,
  Skills: /\bskills\b|^technologies$|^tech(?:nical)? stack$|\bcompetenc(?:ies|e)$|^(?:areas of )?expertise$/i
}
/** A few words, each with a capital: not a sentence that ends in "experience". */
const titled = (l: string): boolean => l.length <= 48 && !/[.,:;]/.test(l) && l.split(/[\s/]+/).every((w) => /^(?:\p{Lu}|(?:&|and|of|the|in)$)/u.test(w))

// Private-use (icon fonts), replacement and control characters.
// Icon fonts also come through as a lone letter just before an email, phone or
// link (“Ɵ lina@…”). A lone letter before an ordinary word (“à Paris”) is fine.
const JUNK = /[\uE000-\uF8FF\uFFFD\u0000-\u0008]|(?<=^|\s)[\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF\u0180-\u024F\u0370-\u04FF](?=\s+(?:[+(\d]|\S+@|\S+\.\w{2,}\/))/gm

export interface AtsReport {
  checks: Check[]
  headings: string[]
  email: string | null
  phone: string | null
}

const clean = (s: string): string => s.replace(/\s+/g, ' ').trim()

export function analyzeAtsText(text: string): AtsReport {
  const lines = text.split('\n').map(clean).filter(Boolean)
  const checks: Check[] = []
  const words = text.split(/\s+/).filter((w) => /[A-Za-z]{2,}/.test(w)).length

  if (words < 30) {
    checks.push({
      id: 'ats-no-text',
      level: 'info',
      title: 'Too little text to check yet',
      detail: `The PDF has ${words} word${words === 1 ? '' : 's'}. The ATS checks run once there are at least 30.`
    })
    return { checks, headings: [], email: null, phone: null }
  }

  const email = text.match(EMAIL)?.[0] ?? null
  const phoneLine = lines.slice(0, 12).find((l) => /\d{3}/.test(l) && /\d[\d\s().\u2010-\u2012\u2212+-]{7,}\d/.test(l))
  const phone = text.match(PHONE)?.[0] ?? null

  // An address wrapped in a narrow column reaches a parser in two pieces.
  const wrapped = email ? null : text.replace(/(?<=[@._-])[ \t]*\n[ \t]*|[ \t]*\n[ \t]*(?=[@._-])/g, '').match(EMAIL)?.[0]
  if (wrapped)
    checks.push({
      id: 'ats-email',
      level: 'warning',
      title: 'Your email is split across two lines',
      detail: `“${wrapped}” is too long for its column, so a parser reads it as two pieces. Use a shorter address or a template with a full-width header.`
    })
  else if (!email)
    checks.push({ id: 'ats-email', level: 'warning', title: 'An ATS can’t find your email', detail: 'Write it as plain text (name@domain.com), not only as a link or icon.' })
  if (!phone && phoneLine && ODD_DASH.test(phoneLine))
    checks.push({
      id: 'ats-phone',
      level: 'warning',
      title: 'Your phone number may not be recognized',
      detail: 'This font turns "-" into a special hyphen in the PDF text, which some systems don’t accept. Use spaces between digit groups (+1 555 019 6630) or an ATS-safe font.'
    })

  const headings: string[] = []
  // A margin label (“EXPERIENCE  Senior Engineer …”) shares a line with the first entry.
  const labels = (l: string): string[] => {
    const caps = l.split(' ').slice(0, 4)
    const n = caps.findIndex((w) => !/^[A-Z&/]{2,}$|^&$/.test(w))
    return caps.slice(0, n < 0 ? caps.length : n).map((_, i, a) => a.slice(0, i + 1).join(' '))
  }
  for (const l of lines)
    for (const [name, re] of Object.entries(HEADINGS))
      if (!headings.includes(name) && [l, ...labels(l)].some((x) => titled(x) && re.test(x))) headings.push(name)
  // Academic CVs list publications and research in place of a skills block.
  const academic = lines.some((l) => /^(selected )?publications$/i.test(l) || /^(SELECTED )?PUBLICATIONS\b/.test(l))
  const missing = Object.keys(HEADINGS).filter((h) => !headings.includes(h) && !(academic && h === 'Skills'))
  if (missing.length)
    checks.push({
      id: 'ats-headings',
      level: 'info',
      title: `No “${missing.join('” or “')}” heading`,
      detail: 'These systems sort your content by heading. If you have it under another name, such as “Where I’ve worked”, use the plain word.'
    })

  const junk = [...new Set(text.match(JUNK) ?? [])]
  if (junk.length)
    checks.push({
      id: 'ats-junk',
      level: 'warning',
      title: `${junk.length} unreadable character${junk.length === 1 ? '' : 's'} in the extracted text`,
      detail: `Icons or symbol fonts come through as “${junk.slice(0, 5).join(' ')}”. Remove them or use a template without icons.`
    })

  if (/[\uFB00-\uFB06]/.test(text))
    checks.push({
      id: 'ats-ligatures',
      level: 'info',
      title: 'Ligatures in the text layer',
      detail: 'Letter pairs like “fi” are stored as a single “ﬁ” character, so a search for “profile” may miss “proﬁle” in your PDF.'
    })

  return { checks, headings, email, phone }
}
