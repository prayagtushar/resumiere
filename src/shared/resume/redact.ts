import { esc } from './tex'

/** Contact details the AI has no use for, swapped for placeholders before anything is sent. */
export interface Redacted {
  text: string
  /** Puts the real details back, so an edit the AI proposes still finds its place. */
  restore(t: string): string
}

// LaTeX may put a line-break point or an escape between any two characters.
const TEX = '(?:\\\\allowbreak(?:\\{\\})?\\s?|\\\\(?=[_%&#]))*'
const EMAIL = new RegExp(`(?:[\\p{L}\\p{N}._%+&#-]${TEX})+@(?:${TEX}[\\p{L}\\p{N}-])+(?:${TEX}\\.(?:${TEX}[\\p{L}\\p{N}-])+)+`, 'gu')
// Written like a phone number: a country code, an area code in brackets, or 3-3-4. Bare digit
// runs are left alone, since resumes are full of dates and amounts.
export const PHONE = /(?<=tel:)[+\d][\d().\s-]{5,}\d|\+\d[\d().\s~-]{6,}\d|\(\d{2,4}\)[\s~-]*\d{3,4}[\s.~-]*\d{3,5}|(?<!\d|\d[.-])(?:\d{3}(?:[-.\s~/]|\s?[·•∙]\s?)\d{3,4}(?:[-.\s~]|\s?[·•∙]\s?)\d{4}|\d{5}[-\s~]\d{5,6})(?!\d|[.-]\d)/g

/** "98765 43210 / 91234 56780": some give two numbers. */
export const eachPhone = (phone: string): string[] => {
  const all = phone.split(/\s*(?:[/,;|]|\b(?:or|and)\b)\s*/i).filter((p) => p.replace(/\D/g, '').length > 6)
  return all.length > 1 ? all : [phone]
}

/** A phone number by its digits: what is saved as "404-555-0126" may stand in the text as "404 · 555 · 0126" or "+1 (404) 555 0126". */
function anyWritten(phone: string): RegExp | null {
  const digits = phone.replace(/\D/g, '')
  if (digits.length < 7) return null
  const between = '(?:\\\\allowbreak(?:\\{\\})?|[\\s().~/·•∙\\u2010-\\u2014-]){0,4}'
  const own = digits.length === 11 && digits[0] === '1' ? digits.slice(1) : digits
  return new RegExp(`(?<!\\d)(?:\\+?1${between})?[+(]{0,2}${[...own].join(between)}(?!\\d)`, 'g')
}

export function redactContacts(text: string, known: string[] = [], address: string[] = []): Redacted {
  const swaps: [string, string][] = []
  const hide = (kind: string) => (found: string): string => {
    const had = swaps.find(([, real]) => real === found)
    if (had) return had[0]
    const n = swaps.filter(([p]) => p.startsWith(`<${kind}`)).length
    const holder = `<${kind}${n ? ` ${n + 1}` : ''}>`
    swaps.push([holder, found])
    return holder
  }
  let out = text
  // As typed, and as it comes out in LaTeX.
  const swap = (list: string[], kind: string): void => {
    for (const k of list.map((x) => x.trim()).filter((x) => x.length > 4)) for (const form of new Set([k, esc(k)])) out = out.replaceAll(form, () => hide(kind)(form))
  }
  const phones = known.filter((k) => !k.includes('@')).flatMap((k) => [...new Set([k, ...eachPhone(k)])])
  // Emails first: one can have the phone number in it.
  swap(known.filter((k) => k.includes('@')), 'email')
  out = out.replace(EMAIL, hide('email'))
  for (const k of phones) out = out.replace(anyWritten(k) ?? /(?!)/g, hide('phone'))
  swap(phones, 'phone')
  swap(address, 'street')
  out = out.replace(PHONE, hide('phone'))
  return { text: out, restore: (t) => swaps.reduce((s, [holder, real]) => s.replaceAll(holder, () => real), t) }
}
