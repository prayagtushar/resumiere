import { CITIES, JOB_TOWNS } from './cities'
import { LEGAL } from './readPost'
import { COUNTRIES, STATES } from './regions'

/** "Harbor House Pvt. Ltd." without what only the law asks for. */
export const short = (company: string): string => company.trim().replace(LEGAL, '')

/** What kind of firm it is, said after the name it goes by. */
const KIND =
  /^(?:international|worldwide|global|groups?|holdings?|enterprises?|industries|partners|associates|brothers|bros|sons|co|company|corporation|agency|services?|solutions?|infotech|infosystems?|systems?|technolog(?:y|ies)|tech|software|digital|labs?|laborator(?:y|ies)|studios?|media|press|publishing|consult(?:ing|ants?|ancy)|engineering|construction|manufacturing|logistics|freight|transport|trucking|airlines?|airways|motors?|auto|automotive|energy|power|financial|finance|capital|insurance|bank|banking|retail|stores?|shops?|markets?|supermarkets?|foods?|kitchens?|restaurants?|baker(?:y|ies)|caf[eé]s?|coffee|brewery|farms?|hospitality|hotels?|inns?|resorts?|spa|health|healthcare|care|medical|dental|hospitals?|clinics?|pharmac(?:y|ies)|pharmaceuticals?|pharma|nursing|hospice|universit(?:y|ies)|colleges?|schools?|academy|institute|foundation|trust|council|cent(?:er|re)s?|house|lodge|security|staffing|recruit(?:ment|ing)|properties|realty|homes?|designs?|games|entertainment|analytics|networks?|communications?|telecom|supply|products|team|department)$/i
const plain = (w: string): string => w.replace(/[^\p{L}]/gu, '')
export const saysKind = (name: string): boolean => name.split(/\s+/).some((w) => KIND.test(plain(w)))

/** Alone, these are words and not a name. */
const COMMON =
  /^(?:the|a|an|my|our|your|one|all|any|first|new|great|good|better|best|big|little|old|young|national|american|british|english|indian|european|australian|canadian|united|general|royal|state|city|county|town|village|north|south|east|west|northern|southern|eastern|western|central|modern|advanced|premier|superior|quality|smart|green|blue|red|black|white|gold|golden|silver|open|community|family|families|children|kids|people|women|men|direct|express|total|complete|professional|creative|public|private|social|mutual|allied|integrated|universal|precision|reliable|customer|data|cloud|sales|human|early|early|high|home|senior|summer|night|day)$/i
const PLACES = new Set([...CITIES, ...JOB_TOWNS, ...STATES, ...COUNTRIES].map((p) => p.toLowerCase()))

/** What people call it for short: "Marlow" for Marlow International, "Silver Birch" for Silver Birch Medical Center.
 *  Null when that is the whole name, or would be a word or a town. */
export function nick(company: string): string | null {
  const words = short(company).replace(/^the\s+/i, '').split(/\s+/)
  const at = words.findIndex((w, i) => i > 0 && KIND.test(plain(w)))
  const [, of = ''] = short(company).match(/^(?:the )?(?:university|college|bank|hospital|school) of (?:the )?(.+)$/i) ?? []
  const name = (of || (at > 0 ? words.slice(0, at).join(' ') : '')).replace(/[\s,&+-]+$|\s+and$/i, '')
  return name.length < 4 || name.split(/\s+/).every((w) => COMMON.test(w)) || PLACES.has(name.toLowerCase()) ? null : name
}

/** Words that people write in more than one way. */
const WAYS: [RegExp, string][] = [
  [/^(?:&|and)$/i, '(?:&|and)'],
  [/^(?:st\.?|saint)$/i, '(?:st\\.?|saint)'],
  [/^(?:mt\.?|mount)$/i, '(?:mt\\.?|mount)'],
  [/^dr\.?$/i, 'dr\\.?']
]
const THE = /^the\s+(?=\S)/i
/** "The Alder Room" is "the Alder Room" in a sentence, and "Rosie’s" is typed as "Rosie's" or "Rosies". */
const pattern = (name: string): string =>
  (THE.test(name) ? '(?:the\\s+)?' : '') +
  name
    .replace(THE, '')
    .split(/\s+/)
    .map((w) => WAYS.find(([re]) => re.test(w))?.[1] ?? w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/['’]/g, "['’]?"))
    .join('\\s+')
/** A name as whole words, however its spaces and capitals were typed. "Ramp" is one and "ramp" isn't. */
const named = (text: string, name: string): RegExpExecArray[] => {
  const first = (t: string): string => t.replace(THE, '')[0]
  const n = name.trim()
  return n ? [...text.matchAll(new RegExp(`(?<![\\p{L}\\p{N}])${pattern(n)}(?![\\p{L}\\p{N}])`, 'giu'))].filter((m) => first(m[0]) === first(n) || first(m[0]) !== first(m[0]).toLowerCase()) : []
}
export const names = (text: string, name: string): boolean => named(text, name).length > 0

/** Every place where a text speaks of a company, by its full name or by the short one. A short name doesn't count as a
 *  part of another: "Cedar" in "Cedar Rapids". */
export function mentions(text: string, company: string): { at: number; said: string }[] {
  const whole = [company, short(company)].flatMap((n) => named(text, n)).map((m) => ({ at: m.index, said: m[0] }))
  const own = nick(company)
  const alone = own ? named(text, own).flatMap((m) => {
    const end = m.index + m[0].length
    const more = text.slice(end).match(/^(?:\s+\p{Lu}(?:[\p{L}\p{N}&-]|\.(?=\p{L})|['’](?!s\b))*)+/u)?.[0] ?? ''
    // "Marlow Hotels" is still Marlow, and "Marlow Smith" is somebody.
    const kind = more.trim().split(/\s+/).findLastIndex((w) => KIND.test(plain(w)))
    if (more && kind < 0) return []
    const before = text.slice(Math.max(0, m.index - 30), m.index).match(/(\p{Lu}[\p{L}'’]*)\s+$/u)?.[1] ?? ''
    if (before && !/^(?:at|with|for|from|in|to|since|what|when|why|how|the|and|but|if|as|while|because|joining|like|both|that|of|by|on|here|today|i|dear|after|before|working|helping|having|is|does|has)$/i.test(before)) return []
    const said = m[0] + (more ? more.match(new RegExp(`^(?:\\s+\\S+){${kind + 1}}`))![0].replace(/[.,;:!?]+$/, '') : '')
    return [{ at: m.index, said }]
  }) : []
  const all = [...whole, ...alone].sort((a, b) => a.at - b.at || b.said.length - a.said.length)
  let end = 0
  return all.filter((m) => m.at >= end && ((end = m.at + m.said.length), true))
}

/** Letters and digits alone, to compare two texts by. */
export const plainly = (t: string): string => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
/** One employer, whose name can be written longer: "Harbor Dental", "Harbor Dental Group, Salem". */
export function oneFirm(a: string, b: string): boolean {
  const [x, y] = [a, b].map((n) => ` ${plainly(short(n))} `)
  return !!x.trim() && !!y.trim() && (x.includes(y) || y.includes(x))
}
/** One title, where the other may say more behind it: "Office Manager (m/f)", "Office Manager – Salem". A senior one, and a
 *  nurse in another ward, are other jobs. */
export function oneTitle(a: string, b: string): boolean {
  const bare = (t: string): string => plainly(t.replace(/\([^)]*\)|\[[^\]]*\]/g, ' '))
  const head = (t: string): string => plainly(t.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').split(/\s+[-–—|/:]\s+|,\s+/)[0])
  return !!bare(a) && !!bare(b) && (bare(a) === bare(b) || head(a) === bare(b) || bare(a) === head(b))
}
