import { describe, expect, it } from 'vitest'
import { partsOf, saidBy, toUse } from '../src/shared/resume/reply'

const kinds = (t: string): string => partsOf(t).map((x) => `${x.kind}${x.lines.length}`).join(' ')

describe('what the assistant says', () => {
  it('has its lists as lists', () => {
    expect(kinds('Three lines.\n\n1. Lead\n   a unit\n2. Trained\n\nThen\n- one\n\n- two')).toBe('p1 ol2 p1 ul2')
    expect(partsOf('3. Cared for five').map((x) => x.from)).toEqual([3])
  })
  it('sets what is meant for somewhere else apart', () => {
    const email = 'Here it is:\n\n> Subject: Part-time?\n>\n> Dear Ana,\n>\n> Could the job be done in four days?\n\nShall I make it shorter?'
    expect(kinds(email)).toBe('p1 use5 p1')
    expect(toUse(email)).toBe('Subject: Part-time?\n\nDear Ana,\n\nCould the job be done in four days?')
    // Without the mark on the empty line it is still one text, and its list is no list of the answer's.
    expect(kinds('> Dear Ana,\n\n> I bring:\n> - ten years\n> - a license\n')).toBe('use5')
    expect(toUse('No words for elsewhere, 5 > 3.')).toBe('')
    expect(saidBy(email)).toBe('Here it is:\nShall I make it shorter?')
    expect(kinds('>\n> \n')).toBe('')
    // Two to choose from.
    expect(kinds('Short:\n> Hi Ana\nLonger:\n> Dear Ana,\n> hello')).toBe('p1 use1 p1 use2')
  })
})
