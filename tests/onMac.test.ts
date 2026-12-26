import { describe, expect, it } from 'vitest'
import { proofread, rewriteOnMac, strays, type AskMac } from '../src/shared/resume/onMac'

/** Answers one after the other, and what was asked. */
const model = (...answers: string[]): { ask: AskMac; asked: string[] } => {
  const asked: string[] = []
  return { asked, ask: async (_system, prompt, again = 0) => (asked.push(prompt), answers[Math.min(again, answers.length - 1)]) }
}
const LINE = 'I was responsible for **the front desk** of a hotel with 120 rooms, and I also trained three new people'

describe('rewriting with the model on the Mac', () => {
  it('puts bold and links back, and leaves its own marks out', async () => {
    const { ask, asked } = model('**New line:** Ran the front desk of a hotel with 120 rooms and trained three new people.')
    expect(await rewriteOnMac(ask, 'improve', LINE)).toEqual({ text: 'Ran **the front desk** of a hotel with 120 rooms and trained three new people' })
    expect(asked[0]).not.toContain('**')
    const link = model('Wrote the guide with Kubernetes in 2 weeks')
    expect(await rewriteOnMac(link.ask, 'improve', 'Did write the guide with [Kubernetes](https://kubernetes.io) in 2 weeks')).toEqual({ text: 'Wrote the guide with [Kubernetes](https://kubernetes.io) in 2 weeks' })
  })
  it('asks again when it adds something, and gives up rather than use it', async () => {
    const { ask, asked } = model('Ran the front desk of a hotel with 120 rooms and trained 5 new people', 'Ran the front desk of a hotel with 120 rooms and trained 3 new people')
    expect(await rewriteOnMac(ask, 'improve', LINE)).toEqual({ text: 'Ran **the front desk** of a hotel with 120 rooms and trained 3 new people' })
    expect(asked).toHaveLength(2)
    expect(await rewriteOnMac(model('Ran the front desk of the Hilton with 120 rooms and trained three new people').ask, 'improve', LINE)).toEqual({ why: expect.stringContaining('nothing was changed') })
  })
  it('says when there is nothing to do', async () => {
    expect(await rewriteOnMac(model('Ran the front desk').ask, 'improve', 'Ran the front desk')).toEqual({ why: 'It’s clear as it is.' })
    const { ask, asked } = model('x')
    expect(await rewriteOnMac(ask, 'shorten', 'Ran the front desk')).toEqual({ why: 'It’s about as short as it gets.' })
    expect(await rewriteOnMac(ask, 'improve', 'Served [number] guests a day')).toEqual({ why: 'Fill in what’s in [brackets] first.' })
    expect(asked).toHaveLength(0)
    expect(await rewriteOnMac(model('Ran the front desk').ask, 'fix-grammar', 'Ran the front desk')).toEqual({ why: 'No mistakes found.' })
  })
  it('keeps a result when it shortens, and doesn’t call the same length shorter', async () => {
    const long = 'Taught 5th grade math and science to classes of 28 students and their test scores went up by 12% in the state exam'
    expect(await rewriteOnMac(model('Taught students math and science', 'Taught 28 students, raising test scores 12%').ask, 'shorten', long)).toEqual({ text: 'Taught 28 students, raising test scores 12%' })
    expect(await rewriteOnMac(model(long.replace('Taught', 'Did teach')).ask, 'shorten', long)).toEqual({ why: 'It’s about as short as it gets.' })
  })
})

describe('what an answer may not do', () => {
  it('adds numbers, names or tools, or drops a result', () => {
    expect(strays('improve', 'Cut costs in the shop', 'Cut costs in the shop by 20%')).toBe(true)
    expect(strays('improve', 'Taught 28 students, up by 12%', 'Taught 28 students')).toBe(true)
    expect(strays('improve', 'Wrote notes for doctors', 'Wrote notes for doctors in Epic')).toBe(true)
    expect(strays('improve', 'Kept the books', 'Kept the books and led the whole finance team to success')).toBe(true)
    expect(strays('improve', 'Kept books in excel for three shops', 'Kept books in Excel for 3 shops')).toBe(false)
  })
  it('makes one person’s work of what a team did', () => {
    expect(strays('improve', 'Was part of the team that opened two stores', 'Opened two stores')).toBe(true)
    expect(strays('improve', 'Was part of the team that opened two stores', 'Joined the team that opened two stores')).toBe(false)
  })
})

it('proofreads a text paragraph by paragraph', async () => {
  const ask: AskMac = async (_s, prompt) => prompt.split('\n')[0].replace('Line: ', '').replace('guests was', 'guests were')
  expect(await proofread(ask, 'My guests was happy.\n\nI would be glad to talk.')).toBe('My guests were happy.\n\nI would be glad to talk.')
  expect(await proofread(ask, 'I would be glad to talk.')).toBeNull()
})
