import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dropChats, readChat, saveChat } from '../src/renderer/src/lib/chats'
import { forgetKept, keep, readKept } from '../src/renderer/src/lib/kept'

const say = (n: number, size = 20): { role: string; text: string }[] => Array.from({ length: n }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', text: `${i} `.padEnd(size, 'x') }))
const room = (): number => Object.keys(localStorage).reduce((n, k) => n + k.length + localStorage.getItem(k)!.length, 0)

beforeEach(() => localStorage.clear())
afterEach(() => (vi.restoreAllMocks(), vi.unstubAllGlobals()))

/** A store that is full at 300,000 characters. */
class Small {
  getItem(k: string): string | null {
    return Object.hasOwn(this, k) ? (this as unknown as Record<string, string>)[k] : null
  }
  setItem(k: string, v: string): void {
    if (Object.entries(this).reduce((n, [key, x]) => n + (key === k ? 0 : key.length + x.length), k.length + v.length) > 300_000) throw new DOMException('full', 'QuotaExceededError')
    Object.assign(this, { [k]: v })
  }
  removeItem(k: string): void {
    delete (this as unknown as Record<string, string>)[k]
  }
}

describe('chats with the assistant', () => {
  it('come back, also from the version before', () => {
    saveChat('/a.resume', say(3))
    expect(readChat('/a.resume')).toEqual(say(3))
    localStorage.setItem('rb-assistant:/old.resume', JSON.stringify(say(2)))
    expect(readChat('/old.resume')).toEqual(say(2))
    localStorage.setItem('rb-assistant:/odd.resume', '{"at":1}')
    expect(readChat('/odd.resume')).toEqual([])
    localStorage.setItem('rb-assistant:/bad.resume', '{')
    expect(readChat('/bad.resume')).toEqual([])
    saveChat('/a.resume', [])
    expect(localStorage.getItem('rb-assistant:/a.resume')).toBeNull()
  })
  it('stay short: the oldest messages go, never the last', () => {
    saveChat('/a.resume', say(60))
    expect(readChat('/a.resume')).toHaveLength(40)
    saveChat('/a.resume', say(30, 20_000))
    const left = readChat('/a.resume') as { text: string }[]
    expect(left.length).toBeGreaterThan(3)
    expect(left.at(-1)!.text).toMatch(/^29 /)
    expect(room()).toBeLessThan(210_000)
    saveChat('/a.resume', [{ text: 'All of them.', steps: Array.from({ length: 600 }, () => ({ edit: 'x'.repeat(500) })) }])
    expect(readChat('/a.resume')).toEqual([{ text: 'All of them.' }])
  })
  it('make room for each other, the ones not opened for long first', () => {
    let now = 1000
    vi.spyOn(Date, 'now').mockImplementation(() => now++)
    for (let i = 0; i < 12; i++) saveChat(`/${i}.resume`, say(9, 20_000))
    expect(room()).toBeLessThan(1_000_000)
    expect(readChat('/0.resume')).toEqual([])
    expect(readChat('/11.resume')).toHaveLength(9)
    // Something else of the app is never touched.
    localStorage.setItem('rb-sidebar', '1')
    dropChats(0)
    expect(Object.keys(localStorage)).toEqual(['rb-sidebar'])
  })
  it('give way to work that isn’t saved yet', () => {
    vi.stubGlobal('localStorage', new Small())
    saveChat('/a.resume', say(9, 20_000))
    expect(readChat('/a.resume')).toHaveLength(9)
    const unsaved = { path: '/a.resume', mode: 'form' as const, content: 'y'.repeat(200_000), at: 1 }
    keep(unsaved)
    expect(readKept()?.content).toHaveLength(200_000)
    expect(readChat('/a.resume')).toHaveLength(0)
    forgetKept()
    expect(readKept()).toBeNull()
  })
})
