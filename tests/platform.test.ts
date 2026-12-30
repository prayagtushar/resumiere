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

import { addedTo } from '../src/renderer/src/lib/trust'

describe('what a change put into LaTeX', () => {
  it('names the commands that read files apart from the others', () => {
    const said = addedTo('\\textbf{a}', '\\textbf{a} \\textit{b} \\input{C:/Users/x/secret.txt}')
    expect(said).toContain('can read files or make new commands: \\input')
    expect(said).toContain('Other commands it adds: \\textit')
  })
  it('counts a command that comes more often than before', () => {
    expect(addedTo('\\input{a}', '\\input{a}\\input{b}')).toContain('\\input')
  })
  it('says so when only words came', () => {
    expect(addedTo('\\textbf{a}', '\\textbf{a b}')).toBe('The change adds no commands, only words.')
    expect(addedTo('\\textbf{a}', '\\textbf{a} \\textit{b}')).toContain('It adds no command that reads a file.')
  })
})
