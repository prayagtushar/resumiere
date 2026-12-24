/** "18 Alder Lane" or "1860 McCollum St. Apt 4", at the start of an address. */
export const STREET = /^\d+[A-Za-z]?\s+\p{Lu}[\p{L}\d .'’-]*\b(?:street|st|avenue|ave|road|rd|lane|ln|drive|dr|boulevard|blvd|circle|cir|court|ct|way|place|pl|parkway|pkwy|terrace|highway|hwy)\b\.?(?:,? (?:no\.?|apt\.?|apartment|unit|suite|#)\s?\w+)?/iu

export const hasStreet = (location: string): boolean => STREET.test(location.trim())

/** The town and region of an address, without the street or postcode: what is safe on a public page. */
export function townOnly(location: string): string {
  const town = location
    .slice(0, 200)
    .replace(/\s+/g, ' ')
    .trim()
    .replace(STREET, '')
    .replace(/\b\d{5}(?:-\d{4})?\b|\b[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}\b|\b[A-Z]\d[A-Z] ?\d[A-Z]\d\b/g, '')
    .replace(/\s+,/g, ',')
    .replace(/^[\s,]+|[\s,]+$/g, '')
  // A street it doesn't know the word for ("221 Broadway, New York"): leave out all up to the comma.
  return /^\d/.test(town) ? town.replace(/^[^,]*,?\s*/, '') : town
}
