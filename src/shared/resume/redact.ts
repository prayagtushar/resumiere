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
export const PHONE = /(?<=tel:)[+\d][\d().\s-]{5,}\d|\+\d[\d().\s~-]{6,}\d|\(\d{2,4}\)[\s~-]*\d{3,4}[\s.~-]*\d{3,5}|(?<!\d|\d[.-])(?:\d{3}[-.\s~]\d{3,4}[-.\s~]\d{4}|\d{5}[-\s~]\d{5,6})(?!\d|[.-]\d)/g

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
  const swap = (list: string[], kind: (k: string) => string): void => {
    for (const k of list.map((x) => x.trim()).filter((x) => x.length > 4)) for (const form of new Set([k, esc(k)])) out = out.replaceAll(form, () => hide(kind(k))(form))
  }
  swap(known, (k) => (k.includes('@') ? 'email' : 'phone'))
  swap(address, () => 'street')
  out = out.replace(EMAIL, hide('email')).replace(PHONE, hide('phone'))
  return { text: out, restore: (t) => swaps.reduce((s, [holder, real]) => s.replaceAll(holder, () => real), t) }
}
