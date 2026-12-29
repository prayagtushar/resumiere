import { describe, expect, it } from 'vitest'
import { paragraphs } from '../src/shared/resume/paragraphs'

/** What a text of these lines comes to, with ¶ for a break that stays. */
const of = (...lines: string[]): string => paragraphs(lines.join('\n')).join('\n\n').replaceAll('\n', '¶')
const stays = (...lines: string[]): void => expect(of(...lines)).toBe(lines.join('¶'))
/** Cut as a page does it, by the room its letters take: an m is wider than an l. */
function cut(text: string, width: number): string {
  const wide = (t: string): number => [...t].reduce((n, c) => n + (/[iljtfrI.,;:'()/ -]/.test(c) ? 0.28 : /[mwMW]/.test(c) ? 0.8 : /[A-Z]/.test(c) ? 0.7 : 0.55), 0)
  return text.split(' ').reduce((ls: string[], w) => (ls.length && wide(`${ls.at(-1)} ${w}`) <= width * 0.5 ? [...ls.slice(0, -1), `${ls.at(-1)} ${w}`] : [...ls, w]), []).join('\n')
}

it('a text that was cut by a paste is whole again', () => {
  // Every line is as long as the page it comes from had room for, also where a sentence happens to end there.
  const pasted = ['Office manager who has run the front desk of a dental practice for ten years.', 'Trained nine receptionists, brought no-shows down by a third and set up the', 'billing that two other practices have taken over since then. Known for calm.', 'Looking for a practice that is growing.']
  expect(paragraphs(pasted.join('\n'))).toEqual([pasted.join(' ')])
  // Sentences somebody put on lines of their own.
  const own = 'Led a team of 14 across two shifts in a regional distribution centre.\nTrained 60 new hires.\nKept the yard log.'
  expect(paragraphs(own)).toEqual([own])
  // So are facts without a full stop, however long. A line that stops at "the" or at a comma is a cut one.
  const facts = 'Registered nurse with 8 years in intensive care units\nCertified in advanced life support and wound care, since 2021\nFluent in English and Hindi'
  expect(paragraphs(facts)).toEqual([facts])
  const nurse = ['Registered nurse with eight years in the intensive care unit of the', 'Leeds General Hospital, and before that at the Royal Infirmary in', 'York and at a hospice']
  expect(paragraphs(nurse.join('\n'))).toEqual([nurse.join(' ')])
  // A side column has short lines, and many begin with a name.
  const narrow = ['Software engineer with 6 years at', 'Harbor Labs and Tidemark. Built', 'payment APIs in Go and Python that', 'serve 2M users. AWS certified. Open', 'to roles in Pune, Mumbai or', 'Hyderabad.']
  expect(paragraphs(narrow.join('\n'))).toEqual([narrow.join(' ')])
  // And here somebody typed the second line below the first.
  expect(paragraphs(`Night shifts are fine\n${narrow.join('\n')}`)[0].split('\n')).toEqual(['Night shifts are fine', narrow.join(' ')])
  expect(paragraphs('Own car\n\n \n  Nights \n and weekends\n')).toEqual(['Own car', 'Nights and weekends'])
  expect(paragraphs(' \n ')).toEqual([])
  // A list under a long line is still one.
  const list = 'What I bring from ten years at the front desk of a dental practice\n- Billing with four insurers\n- a calm voice\n2) Night shifts'
  expect(paragraphs(list)).toEqual([list])
})

describe('a text cut by a page', () => {
  const texts = [
    'Registered nurse at St Thomas Hospital in London with eight years in intensive care. Trained twelve colleagues and led the night shift. Known for calm. Looking for a senior post in Leeds or York.',
    'Office manager who has run the front desk of a dental practice for ten years. Trained nine receptionists, brought no-shows down by a third and set up the billing that two other practices have taken over since then. Known for calm. Looking for a practice that is growing.',
    'Chef de Partie from Marlow Hotel, Brighton. Ran the sauce section for 200 covers a night, cut waste by a fifth and trained four apprentices. Food Hygiene Level 3.'
  ]
  it.each([32, 36, 42, 48, 55, 62, 70, 80, 90, 100, 110])('is whole again at a width of %i', (width) => {
    for (const text of texts) expect(paragraphs(cut(text, width))).toEqual([text])
  })
  it('is whole again when it was typed without a capital', () => {
    const text = 'i have worked in shops and cafes for nine years, and what i like most is the people. i open and close the store, count the till and order the stock.'
    for (const width of [36, 48, 62, 80, 100]) expect(paragraphs(cut(text, width))).toEqual([text])
  })
})

describe('three lines without a full stop', () => {
  it('are one text where that was cut, at any width', () => {
    for (const text of ['Experienced warehouse supervisor with a forklift licence, a safety certificate and nine years of night shifts in two regional distribution centres', 'Friendly barista and shift lead with five years behind the counter, known for fast service, clean stations, careful stock counts and calm mornings'])
      for (let width = 44; width <= 110; width += 2) expect(paragraphs(cut(text, width)), `${width}`).toEqual([text])
  })
  it('are three facts where somebody typed them so', () => {
    stays('Eight years in intensive care at Maple Ridge Hospital', 'five years in surgery at Lakeside General', 'three years in the community in Salem and Keizer')
    stays('Night porter at the Marlow Hotel in Portland for six years', 'Own car and a clean licence', 'Free at weekends')
  })
})

describe('what somebody typed on lines of its own', () => {
  it('stays there when each begins like the last', () => {
    stays('My goals are:', 'to finish my nursing degree', 'to work in intensive care', 'to lead a team one day')
    stays('My goals', 'to finish my nursing degree', 'to work in intensive care')
    stays('I can help:', 'at the front desk', 'with billing', 'in the kitchen')
    stays('I have worked:', 'as a cook in a hotel', 'as a waiter', 'as a driver for two years')
    stays('Night porter, Marlow Hotel', 'from 2016 to 2019', 'Head porter, Juniper Inn', 'from 2019 to 2024')
  })
  it('leaves the name below a closing', () => {
    stays('With kind regards and many thanks for your consideration,', 'Dana Whitlock')
    stays('Yours sincerely and with best wishes for the season ahead,', 'dana whitlock')
  })
  it('stays there in small letters', () => {
    stays('What I can bring:', 'cash handling', 'stock control', 'opening and closing the store')
    stays('My skills are', 'customer service', 'cleaning', 'driving')
    stays('Cash handling', 'stock control', 'opening and closing the store')
    stays('answering the phones and greeting visitors', 'keeping the diary of three doctors', 'ordering supplies')
    stays('i have 5 years experience in retail', 'i can start on monday', 'i have my own car')
    stays('I speak', 'spanish', 'english')
    stays('Office Manager', 'de Vries & Sons')
  })
  it('goes on only where the words do', () => {
    expect(of('I am a hard worker who likes people', 'and I can start at once')).toBe('I am a hard worker who likes people and I can start at once')
    expect(of('What I can bring:', 'nine years at the front desk of a', 'dental practice', 'a calm voice')).toBe('What I can bring:¶nine years at the front desk of a dental practice¶a calm voice')
  })
})
