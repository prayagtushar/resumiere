/** Contact details the AI has no use for, swapped for placeholders before anything is sent. */
export interface Redacted {
  text: string
  /** Puts the real details back, so an edit the AI proposes still finds its place. */
  restore(t: string): string
}

const EMAIL = /[\p{L}\p{N}._%+-]+(?:\\_[\p{L}\p{N}._%+-]+)*@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu
// Written like a phone number: a country code, an area code in brackets, or 3-3-4. Bare digit
// runs are left alone, since resumes are full of dates and amounts.
const PHONE = /(?<=tel:)[+\d][\d().\s-]{5,}\d|\+\d[\d().\s~-]{6,}\d|\(\d{2,4}\)[\s~-]*\d{3,4}[\s.~-]*\d{3,5}|(?<![\d.-])\d{3}[-.\s~]\d{3}[-.\s~]\d{4}(?![\d.-])/g

export function redactContacts(text: string, known: string[] = []): Redacted {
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
  for (const k of known.map((x) => x.trim()).filter((x) => x.length > 4)) out = out.replaceAll(k, () => hide(k.includes('@') ? 'email' : 'phone')(k))
  out = out.replace(EMAIL, hide('email')).replace(PHONE, hide('phone'))
  return { text: out, restore: (t) => swaps.reduce((s, [holder, real]) => s.replaceAll(holder, () => real), t) }
}
