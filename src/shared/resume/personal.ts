import type { ResumeData, Section } from './types'

/** A number that says who someone is to the state: worth stealing. */
const ID = /\b(?:social security (?:number|no\b|#)|ssn\b|national insurance (?:number|no\b)|passport (?:number|no\b)|aadhaa?r\b|voter id\b|driv(?:ing|er[’']?s) licen[cs]e (?:number|no\b))/i
/** "PAN: ABCDE1234F", which people in India pay their taxes with, and "Passport: Z1234567". */
const NUMBERED = /\bPAN\b.{0,20}\b[A-Z]{5}\d{4}[A-Z]\b|\bpassport\b.{0,20}\b[A-Z]{1,2}\d{6,8}\b/i
const PERSONAL =
  /^\W*(?:date of birth\b|d\.? ?o\.? ?b\.?\s*[:–-]|birth ?date\b|born(?: on)?\s*[:–-]?\s*\d|marital status\b|(?:gender|sex|religion|age|caste|category|blood group|mother tongue)\s*[:–-]\s*\S|(?:father|mother|husband|spouse)[’']?s? ?name\b|name of (?:father|mother|husband)\b|permanent address\s*[:–-]|aged? \d\d\b\W*$)/i

/** "Passport No: Z1234567". */
export const isSecret = (line: string): boolean => (ID.test(line) && /\d[\d -]{4,}/.test(line)) || NUMBERED.test(line)
/** "Date of Birth: 14/08/1996", "Marital status: single": nothing about the work. */
export const isPersonal = (line: string): boolean => PERSONAL.test(line)

/** The resume without what is only between you and an employer who asks for it. A section with nothing else in it goes too. */
export function withoutPersonal(data: ResumeData): ResumeData {
  const fine = (t: string): boolean => !isSecret(t) && !isPersonal(t)
  return {
    ...data,
    sections: data.sections.flatMap((s): Section[] => {
      if (s.kind === 'text') {
        const kept = s.body.split('\n').filter(fine).join('\n')
        return kept.trim() || !s.body.trim() ? [{ ...s, body: kept }] : []
      }
      if (s.kind === 'entries') return [{ ...s, items: s.items.map((e) => ({ ...e, bullets: e.bullets.filter(fine) })) }]
      if (s.kind === 'list') {
        const items = s.items.filter((l) => fine(l.text))
        return items.length || !s.items.length ? [{ ...s, items }] : []
      }
      const items = s.items.filter((r) => fine(`${r.label}: ${r.value}`))
      return items.length || !s.items.length ? [{ ...s, items }] : []
    })
  }
}
