import { describe, expect, it } from 'vitest'
import { changed, marker } from '../src/shared/resume/marks'

const fix = (was: string, now: string) => ({ at: 'a.bullet.0', under: '', was, now })

describe('what changes in a line', () => {
  it('is only the words that do', () => {
    expect(changed(fix('Ate a apple a day', 'Ate an apple a day'))).toEqual({ at: 4, text: 'a', now: 'an' })
    expect(changed(fix('managed a team of five', 'Managed a team of five'))).toEqual({ at: 0, text: 'managed', now: 'Managed' })
    expect(changed(fix('They was late and they was tired', 'They were late and they were tired'))).toEqual({ at: 5, text: 'was late and they was', now: 'were late and they were' })
  })
  it('shows a word too many, or one that is missing, with the one before', () => {
    expect(changed(fix('Ran the the front desk', 'Ran the front desk'))).toEqual({ at: 4, text: 'the the', now: 'the' })
    expect(changed(fix('Worked at front desk', 'Worked at the front desk'))).toEqual({ at: 7, text: 'at', now: 'at the' })
  })
  it('leaves a line alone that is written anew', () => {
    expect(changed(fix('was doing the things for all of the people there', 'Served every guest who came in, seven days a week'))).toBeNull()
    expect(changed(fix('Same', 'Same'))).toBeNull()
  })
})

describe('marks', () => {
  const find = marker(new Map([['managment', ['management']], ['teh', ['the', 'tech']]]), [fix('Ate a apple', 'Ate an apple')])
  it('finds the words wherever they are, whole', () => {
    expect(find('Best managment of teh **managment** team, not managments').map((m) => [m.at, m.text])).toEqual([[5, 'managment'], [18, 'teh'], [24, 'managment']])
    expect(find('teh')[0]).toMatchObject({ kind: 'spelling', at: 0, instead: ['the', 'tech'] })
  })
  it('finds a slip only in its own line', () => {
    expect(find('First line\nAte a apple\nAte a pear')).toEqual([{ kind: 'grammar', at: 15, text: 'a', instead: ['an'], line: 'Ate a apple' }])
    expect(find('Ate a apple today')).toEqual([])
  })
  it('has nothing to say when nothing is wrong', () => {
    expect(marker(new Map(), [])('teh')).toEqual([])
  })
  it('takes words with signs in them as they are', () => {
    expect(marker(new Map([['c++x', []]]), [])('uses c++x daily')).toMatchObject([{ at: 5, instead: [] }])
  })
})
