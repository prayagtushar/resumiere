/** "18 Alder Lane" or "1860 McCollum St. Apt 4", at the start of an address. */
export const STREET = /^\d+[A-Za-z]?\s+\p{Lu}[\p{L}\d .'’-]*\b(?:street|st|avenue|ave|road|rd|lane|ln|drive|dr|boulevard|blvd|circle|cir|court|ct|way|place|pl|parkway|pkwy|terrace|highway|hwy)\b\.?(?:,? (?:no\.?|apt\.?|apartment|unit|suite|#)\s?\w+)?/iu

const POSTCODE = /\b\d{5}(?:-\d{4})?\b|\b[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}\b|\b[A-Z]\d[A-Z] ?\d[A-Z]\d\b/gi

const parts = (location: string): string[] =>
  location
    .slice(0, 200)
    .replace(/\s+/g, ' ')
    .trim()
    .replace(STREET, '')
    .replace(POSTCODE, '')
    .split(/\s*[,|•·\n]\s*/)
    .map((p) => p.trim())
    .filter(Boolean)
/** A house, flat or box number, or a road by name. */
const homely = (part: string): boolean => /\d/.test(part) || /\s(?:street|avenue|road|lane|boulevard|drive)\.?$/i.test(part)

export const hasStreet = (location: string): boolean => STREET.test(location.trim()) || parts(location).some(homely)

/** The town and region of an address, without the street or postcode: what is safe on a public
 *  page. A part it can't be sure about is left out. */
export const townOnly = (location: string): string => parts(location).filter((p) => !homely(p)).join(', ')
