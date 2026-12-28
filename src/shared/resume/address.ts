import { CITIES } from './cities'
import { COUNTRIES, STATES } from './regions'

/** "18 Alder Lane" or "1860 McCollum St. Apt 4", at the start of an address. */
export const STREET = /^\d+[A-Za-z]?\s+\p{Lu}[\p{L}\d .'’-]*\b(?:street|st|avenue|ave|road|rd|lane|ln|drive|dr|boulevard|blvd|circle|cir|court|ct|way|place|pl|parkway|pkwy|terrace|highway|hwy)\b\.?(?:,? (?:no\.?|apt\.?|apartment|unit|suite|#)\s?\w+)?/iu

const POSTCODE = /\b\d{5}(?:-\d{4})?\b|\b[1-9]\d{2} ?\d{3}\b|\b[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}\b|\b[A-Z]\d[A-Z] ?\d[A-Z]\d\b/gi
const ROAD = /\s(?:street|st|avenue|ave|road|rd|lane|ln|drive|dr|boulevard|blvd|circle|cir|court|ct|way|place|pl|parkway|pkwy|terrace|highway|hwy|close|crescent|square)\.?$/i
/** Towns that end like a road. */
const TOWN = /^(?:federal way|university place)$/i
/** What stands between a house and its town in India: "Sai Residency", "Near SBI Bank", "S/o Mohan Verma", "Aluva P.O". */
const PREMISES = /(?:^|\s)(?:nivas|bhavan|bhawan|residency|apartments?|enclave|society|chawl|p\.? ?o\.?|post|near|opp\.?|opposite|behind|[sdwc]\/o)(?=\s|$)/i
const UNIT = /^(?:flat|apt|apartment|unit|suite|floor|room|p\.? ?o\.? box|#)(?![\p{L}])/iu

/** The parts of an address, and whether each could lead to someone's door. */
export const parts = (location: string): { text: string; home: boolean }[] => {
  const whole = location.slice(0, 400).replace(/\s+/g, ' ').trim()
  const street = whole.match(STREET)?.[0]
  const all = whole
    .replace(STREET, '')
    .split(/\s*[,|•·]\s*/)
    .filter(Boolean)
    .map((p, i, all) => {
      // "12345 Broadway, New York": a house number. "10115 Berlin" at the end is a postcode.
      const numbered = i === 0 && all.length > 1 && /^\d+\s+\p{L}/u.test(p)
      const text = p.replace(POSTCODE, '').replace(/\s*[-–—]\s*$/, '').trim()
      return { text, home: numbered || /\d/.test(text) || UNIT.test(text) || PREMISES.test(text) || (ROAD.test(text) && !TOWN.test(text)) }
    })
  if (!street && !all.some((p) => p.home)) return all
  // "B-204, Sai Residency, Sector 21, Gurugram": all that stands before the town leads to the door. With no town
  // it knows, that is the part before the state, or the last one.
  const region = (t: string): boolean => STATES.has(t) || COUNTRIES.has(t) || /^[A-Z]{2}$/.test(t)
  const known = Math.max(...all.map((p, i) => (CITIES.has(p.text) ? i : -1)))
  let from = known
  if (known < 0) for (from = all.length - 1; from > 0 && region(all[from].text); ) from--
  return [...(street ? [{ text: street, home: true }] : []), ...all.map((p, i) => ({ ...p, home: p.home || i < from }))]
}

/** The postcode of an address, and what a form there calls it. */
export function codeOf(location: string): { label: string; text: string } | null {
  const kinds: [string, RegExp][] = [
    ['Zip code', /(?:^|[\s,–-])(\d{5}(?:-\d{4})?)(?=\s*(?:,|$))/],
    ['PIN code', /(?:^|[\s,–-])([1-9]\d{2} ?\d{3})(?=\s*(?:,|$))/],
    ['Postcode', /(?:^|[\s,])([A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2})(?=\s*(?:,|$))/i],
    ['Postal code', /(?:^|[\s,])([A-Z]\d[A-Z] ?\d[A-Z]\d)(?=\s*(?:,|$))/i]
  ]
  for (const [label, code] of kinds) {
    const text = location.slice(0, 200).match(code)?.[1]
    if (text) return { label, text }
  }
  return null
}

export const hasStreet = (location: string): boolean => STREET.test(location.trim()) || parts(location).some((p) => p.home)

/** The town and region of an address, without the street or postcode: what is safe on a public
 *  page. A part it can't be sure about is left out. */
export const townOnly = (location: string): string =>
  parts(location)
    .filter((p) => p.text && !p.home)
    .map((p) => p.text)
    .join(', ')

/** The parts of an address that `townOnly` leaves out, as they were typed. */
export function streetOf(location: string): string[] {
  // Over more lines, each says one thing or more. LaTeX ends them with two strokes.
  const kept = parts(location.slice(0, 400).replace(/[\s\\]*\n\s*/g, ', ')).flatMap((p) => (p.text && !p.home ? [p.text] : []))
  return location
    .slice(0, 400)
    .split(/[,|•·\n]|\\\\/)
    .map((p) => p.trim())
    .filter((p) => p && !kept.includes(p.replace(/\s+/g, ' ')))
}
