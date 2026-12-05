import { describe, expect, it } from 'vitest'
import { History } from '../src/renderer/src/lib/history'

describe('form history', () => {
  it('undoes and redoes, merging rapid edits', () => {
    const h = new History<string>(10, 500)
    h.push('a', 1000)
    h.push('ab', 1100)
    h.push('abc', 3000)
    expect(h.undo('abcd')).toBe('abc')
    expect(h.undo('abc')).toBe('a')
    expect(h.undo('a')).toBeNull()
    expect(h.redo('a')).toBe('abc')
    expect(h.redo('abc')).toBe('abcd')
    expect(h.redo('abcd')).toBeNull()
  })
  it('drops redo after a new edit and caps its size', () => {
    const h = new History<number>(3, 0)
    for (let i = 0; i < 6; i++) h.push(i, i * 10 + 1)
    expect(h.undo(6)).toBe(5)
    h.push(5, 999)
    expect(h.canRedo).toBe(false)
    let n = 0
    while (h.undo(0) !== null) n++
    expect(n).toBe(3)
  })
})
