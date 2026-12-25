/** "18 Alder Lane" or "1860 McCollum St. Apt 4", at the start of an address. */
export const STREET = /^\d+[A-Za-z]?\s+\p{Lu}[\p{L}\d .'’-]*\b(?:street|st|avenue|ave|road|rd|lane|ln|drive|dr|boulevard|blvd|circle|cir|court|ct|way|place|pl|parkway|pkwy|terrace|highway|hwy)\b\.?(?:,? (?:no\.?|apt\.?|apartment|unit|suite|#)\s?\w+)?/iu

const POSTCODE = /\b\d{5}(?:-\d{4})?\b|\b[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}\b|\b[A-Z]\d[A-Z] ?\d[A-Z]\d\b/gi
const ROAD = /\s(?:street|st|avenue|ave|road|rd|lane|ln|drive|dr|boulevard|blvd|circle|cir|court|ct|way|place|pl|parkway|pkwy|terrace|highway|hwy|close|crescent|square)\.?$/i
/** Towns that end like a road. */
const TOWN = /^(?:federal way|university place)$/i
const UNIT = /^(?:flat|apt|apartment|unit|suite|floor|room|p\.? ?o\.? box|#)(?![\p{L}])/iu

/** The parts of an address, and whether each could lead to someone's door. */
const parts = (location: string): { text: string; home: boolean }[] =>
  location
    .slice(0, 200)
    .replace(/\s+/g, ' ')
    .trim()
    .replace(STREET, '')
    .split(/\s*[,|•·]\s*/)
    .filter(Boolean)
    .map((p, i, all) => {
      // "12345 Broadway, New York": a house number. "10115 Berlin" at the end is a postcode.
      const numbered = i === 0 && all.length > 1 && /^\d+\s+\p{L}/u.test(p)
      const text = p.replace(POSTCODE, '').trim()
      return { text, home: numbered || /\d/.test(text) || UNIT.test(text) || (ROAD.test(text) && !TOWN.test(text)) }
    })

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
  const kept = parts(location).flatMap((p) => (p.text && !p.home ? [p.text] : []))
  return location
    .slice(0, 200)
    .split(/[,|•·\n]/)
    .map((p) => p.trim())
    .filter((p) => p && !kept.includes(p.replace(/\s+/g, ' ')))
}
