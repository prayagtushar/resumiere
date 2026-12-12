import { describe, expect, it } from 'vitest'
import { EditorState } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { CompletionContext, type Completion } from '@codemirror/autocomplete'
import { closeBrackets } from '@codemirror/autocomplete'
import { texCompletions } from '../src/renderer/src/lib/texComplete'

const at = (doc: string, explicit = false) => {
  const state = EditorState.create({ doc })
  return texCompletions(new CompletionContext(state, doc.length, explicit))
}
const labels = (doc: string): string[] => at(doc)?.options.map((o) => o.label) ?? []

describe('LaTeX suggestions', () => {
  it('appear only after a backslash, not in prose or after a \\\\ line break', () => {
    expect(at('Led a team of four')).toBeNull()
    expect(labels('Hello \\tex')).toEqual(expect.arrayContaining(['textbf', 'textit', 'texttt']))
    expect(at('Jane Doe\\\\')).toBeNull()
  })

  it('stay quiet inside a % comment, but not after an escaped \\%', () => {
    expect(at('% see \\tex')).toBeNull()
    expect(at('\\begin{document} % note \\begin{ite')).toBeNull()
    expect(labels('50\\% of \\textb')).toContain('textbf')
  })

  it("offer the document's own commands with their argument count", () => {
    const doc = '\\newcommand{\\role}[2]{#1 #2}\n\\newcommand\\rflush[1]{#1}\n\\def\\gap{x}\n\\begin{document}\n\\r'
    const r = at(doc)!
    const role = r.options.find((o) => o.label === 'role') as Completion
    expect(role.detail).toBe('2 arguments')
    expect(r.options.map((o) => o.label)).toEqual(expect.arrayContaining(['role', 'rflush', 'gap']))
    // Replaced from just after the backslash, so the one typed stays.
    expect(r.from).toBe(doc.length - 1)
  })

  it('complete environment names and close the innermost open one', () => {
    expect(labels('\\begin{ite')).toContain('itemize')
    expect(labels('\\newenvironment{entry}{}{}\n\\begin{')).toContain('entry')
    expect(labels('\\begin{center}\n\\begin{itemize}\n\\item x\n\\end{')).toEqual(['itemize'])
    expect(labels('\\begin{center}\n\\begin{itemize}\n\\end{itemize}\n\\end{')).toEqual(['center'])
    expect(at('\\begin{center}\\end{center}\\end{')).toBeNull()
  })

  it('a chosen environment writes its \\end and a first \\item, over the auto-closed brace', () => {
    const parent = document.createElement('div')
    const view = new EditorView({ parent, state: EditorState.create({ doc: '  \\begin{it}', extensions: [closeBrackets()] }) })
    const pos = view.state.doc.length - 1
    const r = texCompletions(new CompletionContext(view.state, pos, false))!
    const item = r.options.find((o) => o.label === 'itemize')!
    ;(item.apply as (v: EditorView, c: Completion, from: number, to: number) => void)(view, item, r.from, pos)
    expect(view.state.doc.toString()).toBe('  \\begin{itemize}\n    \\item \n  \\end{itemize}')
    expect(view.state.selection.main.head).toBe('  \\begin{itemize}\n    \\item '.length)
    view.destroy()
  })
})
