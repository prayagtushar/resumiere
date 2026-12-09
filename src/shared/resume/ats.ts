import type { Check } from './checks'

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/
const PHONE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)?\d{3,4}[\s.-]?\d{3,4}/
const ODD_DASH = /[\u2010\u2011\u2012\u2212]/

const HEADINGS: Record<string, RegExp> = {
  Experience: /^(work |professional |relevant )?(experience|employment( history)?|work history|career history)$/i,
  Education: /^education( (and|&) (training|certifications?))?$/i,
  Skills: /^(technical |core |key )?skills( (and|&) (tools|technologies|interests))?$|^technologies$|^tech stack$/i
}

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
      level: 'warning',
      title: 'Parsers can barely read this PDF',
      detail: `Only ${words} words were extracted. Text drawn as images or outlines is invisible to an ATS.`
    })
    return { checks, headings: [], email: null, phone: null }
  }

  const email = text.match(EMAIL)?.[0] ?? null
  const phoneLine = lines.slice(0, 12).find((l) => /\d{3}/.test(l) && /\d[\d\s().\u2010-\u2012\u2212+-]{7,}\d/.test(l))
  const phone = text.match(PHONE)?.[0] ?? null

  if (!email)
    checks.push({ id: 'ats-email', level: 'warning', title: 'A parser can’t find your email', detail: 'Write it as plain text (name@domain.com), not only as a link or icon.' })
  if (!phone && phoneLine && ODD_DASH.test(phoneLine))
    checks.push({
      id: 'ats-phone',
      level: 'warning',
      title: 'Your phone number may not be recognized',
      detail: 'This font turns "-" into a special hyphen in the PDF text, which some parsers don’t accept. Use spaces between digit groups (+1 555 019 6630) or an ATS-safe font.'
    })

  const headings: string[] = []
  for (const l of lines) for (const [name, re] of Object.entries(HEADINGS)) if (re.test(l) && !headings.includes(name)) headings.push(name)
  const missing = Object.keys(HEADINGS).filter((h) => !headings.includes(h))
  if (missing.length)
    checks.push({
      id: 'ats-headings',
      level: 'info',
      title: `No standard “${missing.join('”, “')}” heading`,
      detail: 'Parsers sort your content by heading. Custom titles (e.g. “Where I’ve worked”) can leave sections unassigned.'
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
