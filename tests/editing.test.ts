import { describe, expect, it } from 'vitest'
import { GLYPH, isUrl, makeLink, splitBullets, toggleMark } from '../src/shared/resume/editing'

const at = (t: string): [string, number, number] => {
  const a = t.indexOf('‹')
  const b = t.indexOf('›') - 1
  return [t.replace(/[‹›]/g, ''), a, b]
}
const show = (e: { text: string; start: number; end: number }): string => e.text.slice(0, e.start) + '‹' + e.text.slice(e.start, e.end) + '›' + e.text.slice(e.end)

describe('toggleMark', () => {
  const cases: [string, '**' | '*', string][] = [
    ['Cut ‹latency› by 40%', '**', 'Cut **‹latency›** by 40%'],
    ['Cut **‹latency›** by 40%', '**', 'Cut ‹latency› by 40%'],
    ['Cut ‹**latency**› by 40%', '**', 'Cut ‹latency› by 40%'],
    ['Cut ‹latency ›by 40%', '**', 'Cut **‹latency›** by 40%'],
    ['Cut **‹latency›** by', '*', 'Cut ***‹latency›*** by'],
    ['Cut ***‹latency›*** by', '*', 'Cut **‹latency›** by'],
    ['Cut ***‹latency›*** by', '**', 'Cut *‹latency›* by'],
    ['Cut *‹latency›* by', '**', 'Cut ***‹latency›*** by'],
    ['Cut *‹latency›* by', '*', 'Cut ‹latency› by'],
    // A star inside a word would only be a star.
    ['Cut late‹nc›y by', '*', 'Cut *‹latency›* by'],
    ['Java‹Script›', '**', 'Java**‹Script›**'],
    ['a ‹›b', '**', 'a **‹›**b'],
    ['a **‹›**b', '**', 'a ‹›b']
  ]
  it.each(cases)('%s with %s', (from, mark, to) => expect(show(toggleMark(...at(from), mark))).toBe(to))
})

describe('makeLink', () => {
  it('keeps the words and waits for the address', () => expect(show(makeLink(...at('See ‹my demo› now')))).toBe('See [my demo](https://‹›) now'))
  it('uses a pasted address', () => expect(show(makeLink(...at('See ‹my demo› now'), 'www.x.com/a'))).toBe('See [my demo](https://www.x.com/a)‹› now'))
  it('selects the placeholder words when nothing was selected', () => expect(show(makeLink(...at('See ‹›')))).toBe('See [‹link text›](https://)'))
  it('knows an address from words', () => {
    expect(isUrl(' https://a.com/b ')).toBe(true)
    expect(isUrl('see https://a.com')).toBe(false)
  })
})

describe('splitBullets', () => {
  it('drops the marks and numbers', () => expect(splitBullets('• Built A\n- Led B\n3. Cut C\n– Ran D')).toEqual(['Built A', 'Led B', 'Cut C', 'Ran D']))
  it('rejoins lines a PDF wrapped', () => expect(splitBullets('• Built a pipeline that\nServes 8M people\n• Led B')).toEqual(['Built a pipeline that Serves 8M people', 'Led B']))
  it('rejoins unmarked wrapped lines', () => expect(splitBullets('Built a pipeline\nthat serves 8M people\nLed a team')).toEqual(['Built a pipeline that serves 8M people', 'Led a team']))
  it('keeps figures at the start of a line', () => expect(splitBullets('40% faster builds\n2023 award')).toEqual(['40% faster builds', '2023 award']))
  it('ignores blank lines', () => expect(splitBullets('\n\nOne\n\ntwo\n')).toEqual(['One', 'two']))
  it('leaves one line alone', () => expect(splitBullets('Just text')).toEqual(['Just text']))
})

describe('signs in front of bullets', () => {
  it('knows those of Word, of PDFs and of other lists', () => {
    expect(splitBullets('•Managed a team\n○ Trained\n\uF0B7Wrote\n✓ Kept')).toEqual(['Managed a team', 'Trained', 'Wrote', 'Kept'])
    expect(splitBullets('o\tOne\no\tTwo')).toEqual(['One', 'Two'])
    for (const t of ['of the team', '*italic* words', '-5 degrees', '2023 award', 'over 40']) expect([t, GLYPH.test(t)]).toEqual([t, false])
  })
})
