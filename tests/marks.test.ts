import { describe, expect, it } from 'vitest'
import { changes, marker, withChanges } from '../src/shared/resume/marks'

const fix = (was: string, now: string) => ({ at: 'a.bullet.0', under: '', was, now })

describe('what changes in a line', () => {
  it('is only the words that do', () => {
    expect(changes(fix('Ate a apple a day', 'Ate an apple a day'))).toEqual([{ at: 4, text: 'a', now: 'an' }])
    expect(changes(fix('managed a team of five', 'Managed a team of five'))).toEqual([{ at: 0, text: 'managed', now: 'Managed' }])
  })
  it('is each mistake by itself', () => {
    expect(changes(fix('They was late and they was tired', 'They were late and they were tired'))).toEqual([{ at: 5, text: 'was', now: 'were' }, { at: 23, text: 'was', now: 'were' }])
    // Side by side, word for word.
    expect(changes(fix('Won awards and recieved a apple', 'Won awards and received an apple'))).toEqual([{ at: 15, text: 'recieved', now: 'received' }, { at: 24, text: 'a', now: 'an' }])
    // Other words are one change.
    expect(changes(fix('Was in charge for nine nurses', 'Was responsible for nine nurses'))).toEqual([{ at: 4, text: 'in charge', now: 'responsible' }])
  })
  it('shows a word too many, or one that is missing, with the one before', () => {
    expect(changes(fix('Ran the the front desk', 'Ran the front desk'))).toEqual([{ at: 4, text: 'the the', now: 'the' }])
    expect(changes(fix('Worked at front desk', 'Worked at the front desk'))).toEqual([{ at: 7, text: 'at', now: 'at the' }])
    expect(changes(fix('Unit was run by me', 'The unit was run by me'))).toEqual([{ at: 0, text: 'Unit', now: 'The unit' }])
    expect(changes(fix('Worked in the', 'Worked in the clinic'))).toEqual([{ at: 10, text: 'the', now: 'the clinic' }])
    expect(changes(fix('So the unit ran', 'the unit ran'))).toEqual([{ at: 0, text: 'So the', now: 'the' }])
  })
  it('leaves a line alone that is written anew', () => {
    expect(changes(fix('was doing the things for all of the people there', 'Served every guest who came in, seven days a week'))).toEqual([])
    expect(changes(fix('Doing the rota and the stock for a shop in a town by the sea', 'Planned a rota, kept the stock of a shop near the town at a seaside'))).toEqual([])
    expect(changes(fix('Same', 'Same'))).toEqual([])
  })
  it('gets to the correction from any side, one by one or all at once', () => {
    const pairs: [string, string][] = [
      ['They was late and they was tired', 'They were late and they were tired'],
      ['Won awards and recieved a apple', 'Won awards and received an apple'],
      ['Ran the the front desk, i did', 'Ran the front desk, I did'],
      ['Unit was run by me', 'The unit was run by me'],
      ['So the unit ran good and the staff was happy', 'the unit ran well and the staff were happy']
    ]
    for (const [was, now] of pairs) {
      const all = changes({ was, now })
      expect(withChanges(was, all)).toBe(now)
      let line = was
      for (let n = all.length; n; n--) {
        const [one, ...rest] = changes({ was: line, now })
        expect(rest.length, line).toBe(n - 1)
        line = withChanges(line, [one])
      }
      expect(line).toBe(now)
    }
  })
})

describe('marks', () => {
  const find = marker(new Map([['managment', ['management']], ['teh', ['the', 'tech']]]), [fix('Ate a apple', 'Ate an apple')])
  it('finds the words wherever they are, whole', () => {
    expect(find('Best managment of teh **managment** team, not managments').map((m) => [m.at, m.text])).toEqual([[5, 'managment'], [18, 'teh'], [24, 'managment']])
    expect(find('teh')[0]).toMatchObject({ kind: 'spelling', at: 0, instead: ['the', 'tech'] })
  })
  it('finds a slip only in its own line', () => {
    expect(find('First line\nAte a apple\nAte a pear')).toEqual([{ kind: 'grammar', at: 15, text: 'a', instead: ['an'], line: 'Ate a apple', within: 4 }])
    expect(find('Ate a apple today')).toEqual([])
  })
  it('has a word that is spelled wrong only once, and the slips around it as well', () => {
    const both = marker(new Map([['recieved', ['received']]]), [fix('Won awards and recieved a apple', 'Won awards and received an apple')])
    expect(both('Won awards and recieved a apple').map((m) => [m.kind, m.text, m.instead[0]])).toEqual([['spelling', 'recieved', 'received'], ['grammar', 'a', 'an']])
  })
  it('has nothing to say when nothing is wrong', () => {
    expect(marker(new Map(), [])('teh')).toEqual([])
  })
  it('takes words with signs in them as they are', () => {
    expect(marker(new Map([['c++x', []]]), [])('uses c++x daily')).toMatchObject([{ at: 5, instead: [] }])
  })
})
