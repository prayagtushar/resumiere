import { TITLE_WORDS } from './titles'

/** A sentence that ends in "Alder & Finch Co." has its full stop already. */
export const oneStop = (text: string): string => text.replace(/(?<=[\p{L}\p{N}])\.\.(?!\.)/gu, '.')

/** The name alone, without the ", RN, BSN" after it, for a file or the foot of a page. */
export const plainName = (person: string): string => calmName(person.split(',')[0].trim())

/** What stands after a name and stays the way it is: "KAREN WHITFIELD MBA". */
const LETTERS = /(?:\s+(?:MBA|RN|LPN|LVN|CNA|BSN|MSN|DNP|NP|PA-C|PA|MD|DDS|DMD|DVM|JD|CPA|CMA|CFA|CFP|PMP|PE|EIT|PHR|SPHR|CISSP|MPH|MPA|MSW|LCSW|LMSW|LPC|LMFT|BCBA|OTR|CCC-SLP|M\.?A\.?|M\.?S\.?|B\.?A\.?|B\.?S\.?))+$/

/** The same with small letters in it. */
const DEGREES = /(?:\s+(?:Ph\.? ?D|PHD|Ed\.? ?D|Psy\.? ?D|Pharm\.? ?D|D\.?Phil|M\.?Phil|[BM]\.?(?:Tech|Com|Sc|Ed)|Esq|FCCA|ACCA|FCA|CIPD|CCRN|CPhT|EMT(?:-[BP])?)\.?)+$/
const BEFORE = /^(?:(?:dr|mr|mrs|ms|miss|mx|prof(?:essor)?)\.?|(?:rev|capt|smt|er|adv)\.)\s+(?=\S+\s)/i
/** Without "Dr." before it and "PhD" behind it, as a form wants it. */
export function bareName(person: string): string {
  let name = plainName(person).replace(BEFORE, '')
  for (let less = name; ; name = less) {
    less = name.replace(LETTERS, '').replace(DEGREES, '')
    // Kevin Ma has a last name, and no degree.
    if (less === name || !/\s/.test(less)) return name
  }
}

/** A name that is set in capitals, as one writes it: JORDAN ELLIS is Jordan Ellis. Initials and "III" stay in capitals; "DE LA" becomes small. */
export function calmName(who: string): string {
  if (who !== who.toUpperCase() || !/\p{Lu}{3}/u.test(who)) return who
  const word = (w: string, at: number): string => {
    if (/^(?:JR|SR|DR|MR|MRS|MS)$/.test(w)) return w[0] + w.slice(1).toLowerCase()
    if (/^(?:II|III|IV|VI*)$/.test(at ? w : '') || (w.length < 3 && !/[AEIOUY]/.test(w.normalize('NFD')))) return w
    if (at && /^(?:DE|DEL|DER|LA|DA|DI|VAN|VON)$/.test(w)) return w.toLowerCase()
    return (w[0] + w.slice(1).toLowerCase()).replace(/^Mc\p{Ll}/u, (mc) => mc.slice(0, 2) + mc[2].toUpperCase())
  }
  const after = who.match(LETTERS)?.[0] ?? ''
  const end = /^\S+\s(?:MA|BA|PA|PE|MBA)$/.test(who) ? '' : after
  return who.slice(0, who.length - end.length).replace(/\p{L}+/gu, word) + end
}

/** A name to sign with: "KAREN WHITFIELD, MBA" is Karen Whitfield, MBA. */
export const signedName = (person: string): string => {
  const [name, ...after] = person.trim().split(/,\s*/)
  return [calmName(name), ...after].join(', ')
}

/** Short words that are words. Any other of up to three letters in capitals is more likely initials: IBM, ICU, HR. */
const SHORT = new Set(
  'air art ash bag bar bay bed bee big box bus car cat cow cup day dog dry ear egg el elm end eye fig fit fly fox fun gas gem gym hat hay hen hip hog hot hub ice ink inn ivy jet job joe joy key kid lab las law leo los lot low mac map max may med men net new nut oak off oil old one our own pet pie pig pin pit pop pot pro raw red rep rib rio rod row sam san sea sky sod spa sub sun tan tax tea ten tie tim tin toe tom ton top toy tub two van vet via war way web wet win yes zoo'.split(' ')
)
const SMALL = /^(?:a|an|and|as|at|by|de|del|for|from|in|la|of|on|or|the|to|with)$/
/** Initials of four letters and more that could be read as a word. */
const INITIALS = /^(?:AARP|ASPCA|FEMA|GEICO|HVAC|IKEA|NAACP|NASA|NATO|NICU|NOAA|OSHA|PACU|SUNY|CUNY|UCLA|UNICEF|USAA|USDA|YMCA|YWCA)$/
/** "REGIONAL SALES MANAGER" or "UNIVERSITY OF TEXAS" as it is written in a sentence. What isn't all in capitals stays as it is. */
export function calmWords(text: string): string {
  if (text !== text.toUpperCase() || !/\p{Lu}{4}/u.test(text)) return text
  return text.replace(/[\p{L}\p{N}]+(?:[’'][\p{L}]+)?/gu, (w, at: number) => {
    const low = w.toLowerCase()
    if (/^(?:INC|CO|CORP|LTD|JR|SR|ST|MT|FT|DR|BROS|DEPT)$/.test(w)) return w[0] + low.slice(1)
    if (at && SMALL.test(low)) return low
    // "CVS", "KPMG", "H" and "R", "24HR".
    if (/\d/.test(w) || INITIALS.test(w) || !/[AEIOUY]/.test(w.normalize('NFD')) || (w.length < 4 && !SHORT.has(low) && !TITLE_WORDS.has(low))) return w
    return (w[0] + low.slice(1)).replace(/^Mc\p{Ll}/u, (mc) => mc.slice(0, 2) + mc[2].toUpperCase())
  })
}
