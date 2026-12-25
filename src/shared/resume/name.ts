/** The name alone, without the ", RN, BSN" after it, for a file or the foot of a page. */
export const plainName = (person: string): string => calmName(person.split(',')[0].trim())

/** A name that is set in capitals, as one writes it: JORDAN ELLIS is Jordan Ellis. Initials and "III" stay in capitals; "DE LA" becomes small. */
export function calmName(who: string): string {
  if (who !== who.toUpperCase() || !/\p{Lu}{3}/u.test(who)) return who
  const word = (w: string, at: number): string =>
    /^(?:II|III|IV|VI*)$/.test(at ? w : '') || (w.length < 3 && !/[AEIOUY]/.test(w.normalize('NFD'))) ? w : at && /^(?:DE|DEL|DER|LA|DA|DI|VAN|VON)$/.test(w) ? w.toLowerCase() : w[0] + w.slice(1).toLowerCase()
  return who.replace(/\p{L}+/gu, word)
}
