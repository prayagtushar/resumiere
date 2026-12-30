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

describe('what a change did to LaTeX', () => {
  it('shows the lines that came and the lines they stood for', () => {
    const said = addedTo('a\n\\input{notes.tex}\nb', 'a\n\\input{C:/Users/x/secret.txt}\nb')
    expect(said).toBe('New or changed lines:\n  \\input{C:/Users/x/secret.txt}\n\nLines as they were before:\n  \\input{notes.tex}')
  })
  it('shows a line that was taken out, and makes no promise', () => {
    const said = addedTo('\\iffalse\n\\input{x}\n\\fi', '\\input{x}\n\\fi')
    expect(said).toBe('Lines as they were before:\n  \\iffalse')
    expect(addedTo('a', 'a b')).not.toMatch(/only words|no command/)
  })
  it('cuts long changes short and says how much is left', () => {
    const said = addedTo('', Array.from({ length: 11 }, (_, i) => `line ${i}`).join('\n'))
    expect(said).toContain('… 3 more lines are not shown here.')
    // A line with a command in it is shown even behind many plain ones.
    expect(addedTo('', [...Array.from({ length: 20 }, (_, i) => `line ${i}`), '\\input{x}'].join('\n'))).toContain('\\input{x}')
  })
  it('shows a line that moved, and what the eye would miss', () => {
    expect(addedTo('a\nb\nc', 'b\nc\na')).toMatch(/New or changed lines:\n  a|Lines as they were before:\n  a/)
    expect(addedTo('a', 'a\u202e\\input{x}\u0000')).toContain('a<U+202E>\\input{x}<U+0000>')
    expect(addedTo('a\r\nb', 'a\nb')).toBe('Only the ends of lines changed.')
  })
})
