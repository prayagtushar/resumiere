import { useEffect, useRef } from 'react'
import { EditorState } from '@codemirror/state'
import { EditorView, keymap, lineNumbers, highlightActiveLine, drawSelection } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete'
import { HighlightStyle, StreamLanguage, bracketMatching, syntaxHighlighting } from '@codemirror/language'
import { tags as t } from '@lezer/highlight'
import { stex } from '@codemirror/legacy-modes/mode/stex'
import { lintGutter, setDiagnostics, type Diagnostic as CmDiagnostic } from '@codemirror/lint'
import { searchKeymap, highlightSelectionMatches } from '@codemirror/search'
import type { Diagnostic } from '../../../shared/ipc'

export interface EditorHandle {
  /** Moves the cursor to a line, centred; `select` highlights the whole line. */
  goToLine(line: number, select?: boolean): void
  /** The line the cursor is on, 1-based. */
  cursorLine(): number | null
  setText(text: string): void
}

interface Props {
  docKey: string
  initialValue: string
  diagnostics: Diagnostic[]
  onChange(value: string): void
  handleRef?: React.MutableRefObject<EditorHandle | null>
}

const theme = EditorView.theme({
  '&': { height: '100%', fontSize: '13px', backgroundColor: 'var(--surface)', color: 'var(--fg)' },
  '.cm-scroller': { fontFamily: 'var(--font-mono)', lineHeight: '1.65', padding: '8px 0' },
  '.cm-content': { caretColor: 'var(--accent)' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--accent)', borderLeftWidth: '2px' },
  '.cm-gutters': { backgroundColor: 'var(--surface)', borderRight: 'none', color: 'var(--fg-faint)' },
  '.cm-lineNumbers .cm-gutterElement': { padding: '0 10px 0 14px', minWidth: '40px' },
  '.cm-activeLine': { backgroundColor: 'color-mix(in srgb, var(--fg) 4%, transparent)' },
  '.cm-activeLineGutter': { backgroundColor: 'transparent', color: 'var(--fg-muted)' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': {
    backgroundColor: 'color-mix(in srgb, var(--accent) 24%, transparent) !important'
  },
  '.cm-selectionMatch': { backgroundColor: 'color-mix(in srgb, var(--accent) 12%, transparent)' },
  '&.cm-focused .cm-matchingBracket': { backgroundColor: 'color-mix(in srgb, var(--accent) 20%, transparent)', outline: 'none' },
  '&.cm-focused': { outline: 'none' },
  '.cm-tooltip': { backgroundColor: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '8px', boxShadow: 'var(--shadow-lg)', color: 'var(--fg)' },
  '.cm-panels': { backgroundColor: 'var(--surface-2)', color: 'var(--fg)' },
  '.cm-panels.cm-panels-bottom': { borderTop: '1px solid var(--line)' },
  '.cm-textfield': { backgroundColor: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '6px', color: 'var(--fg)' },
  '.cm-button': { backgroundImage: 'none', backgroundColor: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '6px', color: 'var(--fg)' },
  '.cm-searchMatch': { backgroundColor: 'color-mix(in srgb, var(--warning) 25%, transparent)' },
  '.cm-lint-marker': { width: '0.9em', height: '0.9em' },
  '.cm-diagnostic-error': { borderLeftColor: 'var(--danger)' }
})

const highlight = HighlightStyle.define([
  { tag: [t.tagName, t.keyword], color: 'var(--syn-command)' },
  { tag: [t.atom, t.bracket], color: 'var(--syn-bracket)' },
  { tag: t.comment, color: 'var(--syn-comment)', fontStyle: 'italic' },
  { tag: [t.string, t.number], color: 'var(--syn-string)' },
  { tag: [t.variableName, t.special(t.variableName)], color: 'var(--syn-arg)' },
  { tag: [t.meta, t.invalid], color: 'var(--syn-meta)' }
])

function toCm(state: EditorState, diags: Diagnostic[]): CmDiagnostic[] {
  return diags
    .filter((d) => d.line !== null && d.line >= 1 && d.line <= state.doc.lines)
    .map((d) => {
      const line = state.doc.line(d.line!)
      return { from: line.from, to: line.to, severity: d.severity, message: d.message }
    })
}

export function LatexEditor({ docKey, initialValue, diagnostics, onChange, handleRef }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const view = useRef<EditorView | null>(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  useEffect(() => {
    const v = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: initialValue,
        extensions: [
          lineNumbers(),
          history(),
          drawSelection(),
          highlightActiveLine(),
          bracketMatching(),
          closeBrackets(),
          EditorView.contentAttributes.of({ 'aria-label': 'LaTeX source', spellcheck: 'false', autocorrect: 'off', autocapitalize: 'off' }),
          highlightSelectionMatches(),
          lintGutter(),
          StreamLanguage.define(stex),
          syntaxHighlighting(highlight),
          EditorView.lineWrapping,
          keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, ...searchKeymap, indentWithTab]),
          theme,
          EditorView.updateListener.of((u) => {
            if (u.docChanged) onChangeRef.current(u.state.doc.toString())
          })
        ]
      })
    })
    view.current = v
    v.focus()
    return () => v.destroy()
  }, [docKey])

  useEffect(() => {
    const v = view.current
    if (v) v.dispatch(setDiagnostics(v.state, toCm(v.state, diagnostics)))
  }, [diagnostics])

  useEffect(() => {
    if (!handleRef) return
    handleRef.current = {
      goToLine(line, select) {
        const v = view.current
        if (!v || line < 1 || line > v.state.doc.lines) return
        const l = v.state.doc.line(line)
        // Leading spaces are not part of what the line says.
        const from = l.from + (select ? l.text.length - l.text.trimStart().length : 0)
        v.dispatch({
          selection: select ? { anchor: from, head: l.to } : { anchor: l.from },
          effects: EditorView.scrollIntoView(l.from, { y: 'center' })
        })
        v.focus()
      },
      cursorLine() {
        const v = view.current
        return v ? v.state.doc.lineAt(v.state.selection.main.head).number : null
      },
      setText(text) {
        const v = view.current
        if (!v) return
        v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: text } })
      }
    }
  }, [handleRef])

  return <div ref={host} className="h-full overflow-hidden" />
}
