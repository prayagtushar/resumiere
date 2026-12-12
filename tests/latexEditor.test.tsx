import { describe, expect, it } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { EditorView } from '@codemirror/view'
import { completionStatus, currentCompletions, acceptCompletion } from '@codemirror/autocomplete'
import { LatexEditor } from '../src/renderer/src/components/LatexEditor'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
// happy-dom fires selectionchange synchronously inside CodeMirror's own update;
// browsers fire it later. Keep it from re-entering the view.
document.addEventListener('selectionchange', (e) => e.stopImmediatePropagation(), true)
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

/** The real editor component, typed into the way a keystroke reaches CodeMirror. */
async function editor(initial: string): Promise<{ view: EditorView; type(text: string): Promise<void>; text: () => string }> {
  const host = document.createElement('div')
  document.body.appendChild(host)
  let value = initial
  await act(async () => createRoot(host).render(<LatexEditor docKey="k" initialValue={initial} diagnostics={[]} onChange={(v) => (value = v)} />))
  const view = EditorView.findFromDOM(host.querySelector('.cm-editor') as HTMLElement)!
  view.dispatch({ selection: { anchor: initial.length } })
  return {
    view,
    async type(text) {
      for (const ch of text) {
        const at = view.state.selection.main.head
        if (!view.state.facet(EditorView.inputHandler).some((h) => h(view, at, at, ch, () => view.state.update({ changes: { from: at, insert: ch } }))))
          view.dispatch({ changes: { from: at, insert: ch }, selection: { anchor: at + 1 }, userEvent: 'input.type' })
      }
      await act(async () => wait(250))
    },
    text: () => value
  }
}

describe('LaTeX suggestions in the editor', () => {
  it('pop up while typing a command and insert it with its braces', async () => {
    const e = await editor('\\begin{document}\nLed ')
    await e.type('\\textb')
    expect(completionStatus(e.view.state)).toBe('active')
    expect(currentCompletions(e.view.state).map((c) => c.label)).toContain('textbf')
    await act(async () => void acceptCompletion(e.view))
    expect(e.view.state.doc.toString()).toBe('\\begin{document}\nLed \\textbf{}')
    expect(e.text()).toBe('\\begin{document}\nLed \\textbf{}')
  })

  it('rank the everyday commands first', async () => {
    for (const [typed, first] of [['\\te', 'textbf'], ['\\it', 'item'], ['\\be', 'begin'], ['\\hr', 'href'], ['\\textbu', 'textbullet']]) {
      const e = await editor('\\begin{document}\n')
      await e.type(typed)
      expect(currentCompletions(e.view.state)[0]?.label, typed).toBe(first)
    }
    // A template's own commands come before the built-ins.
    const own = await editor('\\newcommand{\\entry}[2]{#1 #2}\n\\begin{document}\n')
    await own.type('\\e')
    expect(currentCompletions(own.view.state)[0]?.label).toBe('entry')
  })

  it('stay closed in prose and in comments', async () => {
    const e = await editor('\\begin{document}\n')
    await e.type('Led a team of four')
    expect(completionStatus(e.view.state)).toBeNull()
    await e.type('\n% note \\tex')
    expect(completionStatus(e.view.state)).toBeNull()
  })
})
