import { describe, expect, it } from 'vitest'
import { apart, mend, stem } from '../src/shared/resume/grammar'

describe('what is taken from a proofreader', () => {
  const cases: [string, string, string, string][] = [
    ['agreement and verb forms', 'Waited tables, upselled wine and made sure guests was happy', 'Waited tables, upsold wine and made sure guests were happy.', 'Waited tables, upsold wine and made sure guests were happy'],
    ['typing slips and words that sound alike', 'Resposible for recieving deliveries and checking there quality', 'Responsible for receiving deliveries and checking their quality.', 'Responsible for receiving deliveries and checking their quality'],
    ['a word too many and a space too few', 'Cooked upto 200 meals per a day', 'Cooked up to 200 meals per day', 'Cooked up to 200 meals per day'],
    ['a word that is missing', 'Responsible the kitchen', 'Responsible for the kitchen', 'Responsible for the kitchen'],
    ['a word that is there twice, with its marks', 'Trained **the the** new staff', 'Trained the new staff', 'Trained **the** new staff'],
    ['languages and products with their capital', 'Wrote reports in excel and spoke spanish with clients', 'Wrote reports in Excel and spoke Spanish with clients', 'Wrote reports in Excel and spoke Spanish with clients'],
    ['verbs after "and"', 'Helped 30 guests a day and keep the shop clean', 'Helped 30 guests a day and kept the shop clean', 'Helped 30 guests a day and kept the shop clean'],
    ['"Its my job"', 'Its my job to lock up', 'It’s my job to lock up', 'It’s my job to lock up']
  ]
  for (const [what, line, answer, want] of cases) it(what, () => expect(mend(line, answer)).toBe(want))

  it('is not another way to say it', () => {
    const same: [string, string][] = [
      ['Gave meds and worked with doctors', 'Administered medications and collaborated with doctors.'],
      ['Organised the programme for 300 visitors at the town centre', 'Organized the program for 300 visitors at the town center'],
      ['Travelled to 12 theatres, analysing colour and behaviour', 'Traveled to 12 theaters, analyzing color and behavior'],
      ['Answered 30 calls a day', 'Answered 30 calls per day.'],
      ['Used forklift to load trucks', 'Used a forklift to load trucks'],
      ['Checked rooms before 3pm', 'Checked rooms before 3 p.m.'],
      ['Took care of follow up calls', 'Took care of follow-up calls'],
      ['Used [Next.js](https://nextjs.org) and **postgres** daily', 'Used Next.js and PostgreSQL daily.'],
      ['Worked with Jon Smyth at Emergency Department', 'Worked with John Smith at the emergency department'],
      ['Led a team of 5 engineers', 'Led a team of 5 engineers.']
    ]
    for (const [line, answer] of same) expect(mend(line, answer), line).toBeNull()
  })
  it('leaves the tense of the first word alone: that depends on the job', () => {
    expect(mend('Lead 38 nurses across three shifts', 'Led 38 nurses across three shifts')).toBeNull()
    expect(mend('Manage a team', 'Managed a team')).toBeNull()
    expect(mend('Keeped the books', 'Kept the books')).toBe('Kept the books')
  })
  it('keeps links, bold and spaces where they were', () => {
    expect(mend('Raised  tips by **15%** in [there menu](https://example.org/there)', 'Raised tips by 15% in their menu')).toBe('Raised  tips by **15%** in [their menu](https://example.org/there)')
  })
  it('is null for an answer about something else', () => {
    expect(mend('Opened the store', 'I am sorry, I cannot help with that because it is not a line of a resume at all')).toBeNull()
    expect(mend('', 'Hello')).toBeNull()
  })
})

it('knows the forms of a word', () => {
  expect(stem('scheduling')).toBe(stem('schedules'))
  expect(stem('kept')).toBe(stem('keeping'))
  expect(stem('peoples')).toBe(stem('person'))
  expect(stem('managed')).not.toBe(stem('manager'))
  expect([apart('from', 'form'), apart('costumer', 'customer'), apart('gave', 'gave')]).toEqual([1, 2, 0])
})
