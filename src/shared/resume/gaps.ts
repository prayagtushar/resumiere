/** What the ideas (ideas.ts) leave for the person to fill in. Only these words are gaps in a resume, where
 *  other brackets mean something: "[J1]" in a list of papers. */
const WORDS =
  'number percent amount time method tool task product group topic system goal team event condition project feature what subject standard result process ' +
  'test place equipment course client channel award area unit grade club station sport skill role reason procedure problem outlet dish cause'

const GAP = new RegExp(`\\[(?:${WORDS.split(' ').join('|')})\\](?!\\()`, 'g')

export interface Gap {
  text: string
  at: number
}

export const gapsIn = (text: string): Gap[] => [...text.matchAll(GAP)].map((m) => ({ text: m[0], at: m.index }))
