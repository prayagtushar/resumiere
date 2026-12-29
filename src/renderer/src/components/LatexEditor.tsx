import { useEffect, useRef } from 'react'
import { EditorState, StateEffect, StateField, type Range } from '@codemirror/state'
import { Decoration, EditorView, hoverTooltip, tooltips, keymap, lineNumbers, highlightActiveLine, drawSelection, type DecorationSet } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap, indentWithTab, redo, undo } from '@codemirror/commands'
import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap } from '@codemirror/autocomplete'
import { HighlightStyle, StreamLanguage, bracketMatching, syntaxHighlighting } from '@codemirror/language'
import { tags as t } from '@lezer/highlight'
import { stex } from '@codemirror/legacy-modes/mode/stex'
import { lintGutter, setDiagnostics, type Diagnostic as CmDiagnostic } from '@codemirror/lint'
import { findNext, findPrevious, highlightSelectionMatches, openSearchPanel, search, searchKeymap } from '@codemirror/search'
import type { Diagnostic } from '../../../shared/ipc'
import { changesFor } from '../../../shared/resume/diff'
import { texCompletions } from '../lib/texComplete'
import type { FindStep } from './form/FindBar'

/** Suggestions float above everything, from a box that takes no space: CodeMirror
 *  sizes its own container like an editor, which would make the window scroll. */
function tooltipHost(): HTMLElement {
  let el = document.getElementById('editor-tooltips')
  if (!el) {
    el = document.createElement('div')
    el.id = 'editor-tooltips'
    Object.assign(el.style, { position: 'fixed', top: '0', left: '0', width: '0', height: '0', zIndex: '40' })
    document.body.appendChild(el)
  }
  return el
}

export interface EditorHandle {
  /** Moves the cursor to a line, centred; `select` highlights the whole line. */
  goToLine(line: number, select?: boolean): void
  /** The line the cursor is on, 1-based. */
  cursorLine(): number | null
  /** What is selected, or the line the cursor is on. */
  picked(): string
  setText(text: string): void
  step(dir: 'undo' | 'redo'): void
  find(how: FindStep): void
}

/** Words the macOS dictionary doesn't know, at offsets in `text` (the source they
 *  were found in; results for older text are dropped). */
export interface Typos {
  text: string
  ranges: { from: number; to: number; word: string; fix: string | null }[]
}

const setTypos = StateEffect.define<Range<Decoration>[]>()
const typoField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(deco, tr) {
    for (const e of tr.effects) if (e.is(setTypos)) return Decoration.set(e.value, true)
    // A typo being edited is no longer worth flagging until the next check.
    return deco.map(tr.changes).update({ filter: (from, to) => !tr.changes.touchesRange(from, to) })
  },
  provide: (f) => EditorView.decorations.from(f)
})

interface Props {
  docKey: string
  typos?: Typos | null
  onIgnoreWord?(word: string): void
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
  '.cm-panels': { backgroundColor: 'var(--surface)', color: 'var(--fg)' },
  '.cm-panels.cm-panels-top': { borderBottom: '1px solid var(--line)' },
  '.cm-panel.cm-search': { padding: '6px 32px 6px 12px', fontFamily: 'var(--font-sans)' },
  '.cm-panel.cm-search input, .cm-panel.cm-search button, .cm-panel.cm-search label': { margin: '2px 6px 2px 0', fontSize: '12.5px' },
  '.cm-panel.cm-search label': { color: 'var(--fg-muted)' },
  '.cm-panel.cm-search [name=close]': { top: '7px', right: '10px', margin: '0', fontSize: '18px', color: 'var(--fg-muted)' },
  // More than a resume's source needs, and without them the panel fits on two lines.
  '.cm-panel.cm-search [name=select], .cm-panel.cm-search label:has([name=word])': { display: 'none' },
  '.cm-textfield': { backgroundColor: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '8px', color: 'var(--fg)', padding: '5px 9px', minWidth: '200px' },
  '.cm-textfield:focus': { borderColor: 'var(--accent)', boxShadow: 'var(--ring)', outline: 'none' },
  '.cm-button': { backgroundImage: 'none', backgroundColor: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '7px', color: 'var(--fg)', padding: '4px 9px' },
  '.cm-button:hover': { backgroundColor: 'var(--surface-2)' },
  '.cm-searchMatch': { backgroundColor: 'var(--found)' },
  '.cm-searchMatch-selected': { backgroundColor: 'var(--found-now)', outline: '1.5px solid var(--warning)', borderRadius: '2px' },
  '.cm-lint-marker': { width: '0.9em', height: '0.9em' },
  '.cm-diagnostic-error': { borderLeftColor: 'var(--danger)' },
  '.cm-typo': { textDecoration: 'underline wavy color-mix(in srgb, var(--danger) 70%, transparent)', textDecorationSkipInk: 'none', textUnderlineOffset: '3px' },
  '.cm-typo-tip': { padding: '6px 8px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '8px' },
  '.cm-typo-tip button': { color: 'var(--accent)', cursor: 'pointer' },
  // CodeMirror's own rules name both classes, so ours have to as well to win.
  '.cm-tooltip.cm-tooltip-autocomplete > ul': { fontFamily: 'var(--font-mono)', fontSize: '12.5px', maxHeight: '236px', padding: '4px', minWidth: '220px' },
  '.cm-tooltip.cm-tooltip-autocomplete > ul > li': { padding: '4px 8px', lineHeight: '1.4', borderRadius: '5px' },
  '.cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]': { backgroundColor: 'var(--accent-soft)', color: 'var(--fg)' },
  '.cm-tooltip .cm-completionMatchedText': { textDecoration: 'none', fontWeight: '600', color: 'var(--accent)' },
  '.cm-tooltip.cm-completionInfo': { padding: '5px 9px', fontSize: '12px', borderRadius: '8px', color: 'var(--fg-muted)', margin: '0 4px' },
  '.cm-completionDetail': { color: 'var(--fg-faint)', fontStyle: 'normal' }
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

export function LatexEditor({ docKey, initialValue, diagnostics, onChange, handleRef, typos, onIgnoreWord }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const view = useRef<EditorView | null>(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const onIgnoreRef = useRef(onIgnoreWord)
  onIgnoreRef.current = onIgnoreWord
  const typosRef = useRef(typos)
  typosRef.current = typos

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
          search({ top: true }),
          EditorState.phrases.of({ next: 'Next', previous: 'Previous', 'match case': 'Match case', regexp: 'Regex', replace: 'Replace', 'replace all': 'Replace all', close: 'Close', Replace: 'Replace with' }),
          lintGutter(),
          StreamLanguage.define(stex),
          syntaxHighlighting(highlight),
          EditorView.lineWrapping,
          autocompletion({ override: [texCompletions], icons: false, activateOnTypingDelay: 80 }),
          // The editor pane clips what overflows it; suggestion details and typo
          // tips sit on the page so they aren't cut off at the pane's edge.
          tooltips({ parent: tooltipHost() }),
          typoField,
          hoverTooltip((v, pos) => {
            let hit: { from: number; to: number } | null = null
            v.state.field(typoField).between(pos, pos, (from, to) => void (hit = { from, to }))
            if (!hit) return null
            const { from, to } = hit as { from: number; to: number }
            const word = v.state.sliceDoc(from, to)
            return {
              pos: from,
              end: to,
              above: true,
              create() {
                const dom = document.createElement('div')
                dom.className = 'cm-typo-tip'
                const msg = document.createElement('span')
                msg.textContent = `“${word}” isn’t in the macOS dictionary.`
                const button = (label: string, run: () => void): HTMLButtonElement => {
                  const b = document.createElement('button')
                  b.textContent = label
                  b.onclick = run
                  return b
                }
                const fix = typosRef.current?.ranges.find((t) => t.word === word)?.fix
                dom.append(
                  msg,
                  ...(fix ? [button(`Change to “${fix}”`, () => v.dispatch({ changes: { from, to, insert: fix }, userEvent: 'input' }))] : []),
                  button('Ignore', () => onIgnoreRef.current?.(word))
                )
                return { dom }
              }
            }
          }),
          keymap.of([...closeBracketsKeymap, ...completionKeymap, ...defaultKeymap, ...historyKeymap, ...searchKeymap, indentWithTab]),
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
    const v = view.current
    if (!v) return
    // Only results for the text on screen: the source may have moved on meanwhile.
    const ranges = typos && typos.text === v.state.doc.toString() ? typos.ranges : []
    v.dispatch({ effects: setTypos.of(ranges.map((t) => Decoration.mark({ class: 'cm-typo', attributes: { 'aria-invalid': 'spelling' } }).range(t.from, t.to))) })
  }, [typos])

  useEffect(() => {
    if (!handleRef) return
    handleRef.current = {
      step(dir) {
        if (view.current) (dir === 'undo' ? undo : redo)(view.current)
      },
      find(how) {
        if (view.current) (how === 'next' ? findNext : how === 'previous' ? findPrevious : openSearchPanel)(view.current)
      },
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
      picked() {
        const v = view.current
        if (!v) return ''
        const { from, to, head } = v.state.selection.main
        return (from === to ? v.state.doc.lineAt(head).text : v.state.sliceDoc(from, to)).trim()
      },
      setText(text) {
        const v = view.current
        if (!v) return
        // Somebody may be writing in it at this moment.
        const changes = changesFor(v.state.doc.toString(), text.replace(/\r\n?/g, '\n'))
        if (changes.length) v.dispatch({ changes })
      }
    }
  }, [handleRef])

  return <div ref={host} className="h-full overflow-hidden" />
}
