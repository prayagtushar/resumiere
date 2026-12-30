import { describe, expect, it, vi } from 'vitest'
import { printOf, texTrusted, trustTex } from '../src/renderer/src/lib/trust'
import { backslashes, slashes, winKeys, winWords } from '../src/renderer/src/lib/platform'

describe('shortcuts as a Windows keyboard names them', () => {
  it('puts Ctrl first', () => {
    expect(winKeys('⌘S')).toBe('Ctrl+S')
    expect(winKeys('Undo (⇧⌘Z)')).toBe('Undo (Ctrl+Shift+Z)')
    expect(winKeys('Hide files (⌃⌘S)')).toBe('Hide files (Ctrl+Alt+S)')
    expect(winKeys('⌥⌘C')).toBe('Ctrl+Alt+C')
    expect(winKeys('⌘⌫')).toBe('Ctrl+Backspace')
  })
  it('leaves other text alone', () => {
    expect(winKeys('Save')).toBe('Save')
  })
})

describe('what the app says about the computer, on Windows', () => {
  it('names Explorer and the Recycle Bin', () => {
    expect(winWords('Show in Finder')).toBe('Show in Explorer')
    expect(winWords('Move to Trash')).toBe('Move to Recycle Bin')
    expect(winWords('Moved “Base” to the Trash.')).toBe('Moved “Base” to the Recycle Bin.')
    expect(winWords('Your files stay on your Mac.')).toBe('Your files stay on your PC.')
  })
  it('keeps what a resume says', () => {
    expect(winWords('Windows, macOS, Linux')).toBe('Windows, macOS, Linux')
    expect(winWords('Mac support engineer')).toBe('Mac support engineer')
  })
})

describe('paths from Windows', () => {
  it('are written with forward slashes, wherever they stand', () => {
    expect(slashes({ path: 'C:\\Users\\Ana\\Base.resume', content: 'a\\b', list: ['\\\\nas\\cv\\x.tex'] }, true)).toEqual({ path: 'C:/Users/Ana/Base.resume', content: 'a\\b', list: ['//nas/cv/x.tex'] })
  })
  it('leaves LaTeX and other text alone', () => {
    expect(slashes('\\documentclass{article}\n\\begin{document}', true)).toBe('\\documentclass{article}\n\\begin{document}')
    expect(slashes('C:\\x\nsecond line', true)).toBe('C:\\x\nsecond line')
  })
  it('does nothing on a Mac', () => {
    expect(slashes('C:\\Users', false)).toBe('C:\\Users')
  })
})

describe('paths back to Windows', () => {
  it('get their backslashes again', () => {
    expect(backslashes({ path: 'C:/Users/Ana/Base.resume', url: 'https://example.com/a', content: '{"a":"b/c"}' }, true)).toEqual({ path: 'C:\\Users\\Ana\\Base.resume', url: 'https://example.com/a', content: '{"a":"b/c"}' })
  })
})

describe('LaTeX from elsewhere, on Windows', () => {
  it('is trusted for the text that was said yes to, and no other', async () => {
    const store = new Map<string, string>()
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) })
    expect(await texTrusted('C:/cv/a.tex', 'one', true)).toBe(false)
    await trustTex('C:/cv/a.tex', 'one')
    expect(await texTrusted('C:/cv/a.tex', 'one', true)).toBe(true)
    expect(await texTrusted('C:/cv/a.tex', 'one, and \\input{C:/secret}', true)).toBe(false)
    expect(await texTrusted('C:/cv/b.tex', 'one', true)).toBe(false)
    expect(await texTrusted(null, 'one', true)).toBe(false)
    vi.unstubAllGlobals()
  })
  it('needs no asking on a Mac, where the engine is shut in', async () => {
    expect(await texTrusted(null, 'anything', false)).toBe(true)
    expect(await printOf('a')).toMatch(/^[0-9a-f]{64}$/)
  })
})

import { changeParts } from '../src/renderer/src/lib/trust'

describe('what a change did to LaTeX', () => {
  const all = (a: string, b: string): string => (changeParts(a, b) ?? []).join('\n')
  it('shows the lines that came and the lines they stood for', () => {
    expect(all('a\n\\input{notes.tex}\nb', 'a\n\\input{C:/Users/x/secret.txt}\nb')).toBe('New or changed lines:\n  \\input{C:/Users/x/secret.txt}\nLines as they were before:\n  \\input{notes.tex}')
  })
  it('shows a line that was taken out, and a line that moved', () => {
    expect(all('\\iffalse\n\\input{x}\n\\fi', '\\input{x}\n\\fi')).toBe('Lines as they were before:\n  \\iffalse')
    expect(all('a\nb\nc', 'b\nc\na')).toContain('  a')
    expect(all('a\r\nb', 'a\nb')).toBe('Only the ends of lines changed.')
  })
  it('leaves nothing out: long lines and many lines go over rows and parts', () => {
    const long = `${'x'.repeat(500)}\\input{secret}`
    expect(all('', long).replace(/\n    ↳ /g, '')).toContain(long)
    const many = Array.from({ length: 30 }, (_, i) => `line ${i}`)
    const parts = changeParts('', [...many, '\\input{x}'].join('\n'))!
    expect(parts.length).toBe(3)
    for (const l of [...many, '\\input{x}']) expect(parts.join('\n')).toContain(`  ${l}`)
  })
  it('counts a run of the same line as one row, so a flood hides nothing', () => {
    const flood = [...Array.from({ length: 5000 }, () => 'same'), '\\input{x}', ...Array.from({ length: 5000 }, () => 'same')].join('\n')
    expect(changeParts('', flood)).toEqual(['New or changed lines:\n  same  (5000 times)\n  \\input{x}\n  same  (5000 times)\nLines as they were before:\n  (an empty line)'])
  })
  it('asks nothing about a change nobody would read through', () => {
    expect(changeParts('', Array.from({ length: 600 }, (_, i) => `line ${i}`).join('\n'))).toBeNull()
  })
  it('spells out what the eye would miss', () => {
    expect(all('a', 'a\u202e\\input{x}\u0000')).toContain('a<U+202E>\\input{x}<U+0000>')
  })
})

import { doubt, doubtAt, doubted, trustTex as yesTo } from '../src/renderer/src/lib/trust'

describe('a change nobody said yes to', () => {
  it('is remembered for the file until a yes comes', async () => {
    const kept = new Map<string, string>()
    vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) })
    expect(await doubted(null, '\\input{x}')).toBeNull()
    await doubt('\\input{x}', 'The assistant')
    // Whatever the file is called by then.
    expect(await doubted(null, '\\input{x}')).toBe('The assistant')
    expect(await doubted(null, '\\input{y}')).toBeNull()
    await yesTo('C:/renamed.tex', '\\input{x}')
    expect(await doubted(null, '\\input{x}')).toBeNull()
    // And by where it lies, from the moment of the change, whatever the text has become since.
    doubtAt('C:/b.tex', 'The assistant')
    expect(await doubted('C:/b.tex', 'anything')).toBe('The assistant')
    await yesTo('C:/b.tex', 'anything')
    expect(await doubted('C:/b.tex', 'anything')).toBeNull()
    vi.unstubAllGlobals()
  })
})
