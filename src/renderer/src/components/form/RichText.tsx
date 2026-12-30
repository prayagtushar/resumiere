import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ClipboardEvent, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { MessageSquareText, PenLine, Scissors, SpellCheck, Target, TrendingUp, Undo2 } from 'lucide-react'
import type { AiAction } from '../../../../shared/ipc'
import { newNumbers } from '../../../../shared/resume/applyEdit'
import { isUrl, makeLink, toggleMark, type Edited } from '../../../../shared/resume/editing'
import { gapsIn, type Gap } from '../../../../shared/resume/gaps'
import { rewriteOnMac, type MacAction } from '../../../../shared/resume/onMac'
import { holdBack } from '../../../../shared/resume/redact'
import { heldNow, rulesNow } from '../../lib/ai'
import { Spinner, useMenu } from '../ui'
import { Marks } from './Marks'
import { cmd, notCmd } from '../../lib/platform'

/** Who does the rewriting, and the job post to rewrite towards. Null while there is no AI. */
export const PenContext = createContext<{ jd: string; onMac: boolean; ask?(line: string): void } | null>(null)

export type FormatMark = 'bold' | 'italic' | 'link'

const AI_ACTIONS: [AiAction, string, string, ReactNode][] = [
  ['improve', 'Improve wording', 'Clearer, same length', <PenLine key="i" size={13} />],
  ['shorten', 'Make shorter', 'Aim for one line', <Scissors key="s" size={13} />],
  ['quantify', 'Show impact', 'Scope and results, no made-up numbers', <TrendingUp key="q" size={13} />],
  ['fix-grammar', 'Fix grammar', 'Spelling and punctuation only', <SpellCheck key="g" size={13} />]
]

/** The model on this Mac does these well. Asked for scope or for the words of a job post, it makes things up. */
const ON_MAC: AiAction[] = ['improve', 'shorten', 'fix-grammar']

/** The box whose gaps are being filled in: from here Tab goes on to the next one that has any. */
let filling: HTMLTextAreaElement | null = null

/** Selects a gap, so that typing replaces it. */
export function selectGap(el: HTMLTextAreaElement, gap: Gap): void {
  el.focus()
  el.setSelectionRange(gap.at, gap.at + gap.text.length)
  filling = el
}

interface Props {
  value: string
  rows: number
  label: string
  target?: string
  placeholder?: string
  /** The rewriting menu works on single lines, so longer texts leave it out. */
  rewrite?: boolean
  /** Sentences about the person, like a summary, instead of a line about something done. */
  prose?: boolean
  /** What counts as a gap to fill in. */
  gaps?(text: string): Gap[]
  onChange(v: string): void
  /** Runs before the box's own keys; call preventDefault to take the key over. */
  onKeyDown?(e: KeyboardEvent<HTMLTextAreaElement>): void
  onPaste?(e: ClipboardEvent<HTMLTextAreaElement>): void
}

/** A text box that takes **bold**, *italic* and [links](…), with AI rewriting on the side. */
export function RichText({ value, rows, label, target, placeholder, rewrite = true, prose, gaps = gapsIn, onChange, onKeyDown, onPaste }: Props) {
  const helper = useContext(PenContext)
  const { jd, onMac } = helper ?? { jd: '', onMac: false }
  const pen = rewrite && !!helper
  const [menu, setMenu] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /** Why it left the text as it was. */
  const [note, setNote] = useState<string | null>(null)
  const [added, setAdded] = useState<string[]>([])
  const [undo, setUndo] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const area = useRef<HTMLTextAreaElement>(null)
  // An answer comes back many seconds later, when this box may be gone and everything around it edited.
  const now = useRef({ value, onChange })
  now.current = { value, onChange }
  const here = useRef(true)
  useEffect(() => {
    here.current = true
    return () => void (here.current = false)
  }, [])
  const produced = useRef<string | null>(null)
  useEffect(() => {
    if (produced.current !== null && value !== produced.current) {
      produced.current = null
      setUndo(null)
      setAdded([])
    }
    setError(null)
    setNote(null)
  }, [value])

  const put = (e: Edited): void => {
    flushSync(() => onChange(e.text))
    area.current?.setSelectionRange(e.start, e.end)
  }
  const format = (mark: FormatMark): void => {
    const el = area.current
    if (!el) return
    const { selectionStart: a, selectionEnd: b } = el
    put(mark === 'link' ? makeLink(el.value, a, b) : toggleMark(el.value, a, b, mark === 'bold' ? '**' : '*'))
  }
  const formatRef = useRef(format)
  formatRef.current = format
  // The Format menu reaches the focused box through this event.
  useEffect(() => {
    const el = area.current!
    const on = (e: Event): void => formatRef.current((e as CustomEvent<FormatMark>).detail)
    el.addEventListener('rb-format', on)
    return () => el.removeEventListener('rb-format', on)
  }, [])

  const button = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  useMenu(menu, list, () => setMenu(false), button)
  /** Drawn above everything, or the card around the box would cut it off. With no room for it below, it opens above. */
  const [place, setPlace] = useState<CSSProperties>()
  useLayoutEffect(() => {
    if (!list.current) return
    const { top, right } = box.current!.getBoundingClientRect()
    const side = window.innerWidth - right
    const tall = list.current.offsetHeight
    setPlace(top + 40 + tall > window.innerHeight && top > tall ? { right: side, bottom: window.innerHeight - top + 4, transformOrigin: 'bottom right' } : { right: side, top: top + 32 })
  }, [menu])

  const rewritten = async (action: AiAction): Promise<{ text: string } | { why: string }> => {
    if (onMac) return rewriteOnMac(window.api.askMac, action as MacAction, value, prose)
    // What goes to an AI app goes without the email address and phone number.
    const { parts, restore } = holdBack([value, action === 'tailor' ? jd.slice(0, 6000) : '', rulesNow()], heldNow().contact, heldNow().street)
    const r = await window.api.aiRewrite({ action, text: parts[0], target: parts[1] || target, rules: parts[2] })
    if (!r.ok) throw r.error
    return { text: restore(r.text) }
  }
  const run = async (action: AiAction): Promise<void> => {
    setMenu(false)
    setBusy(true)
    setError(null)
    setNote(null)
    const before = value
    let r: { text: string } | { why: string } | null = null
    try {
      r = await rewritten(action)
    } catch (e) {
      if (here.current) setError(String(e))
    } finally {
      setBusy(false)
    }
    if (!here.current || !r) return
    if (now.current.value !== before) return setError('The text changed while the AI was working, so its suggestion was not applied.')
    if ('why' in r) return setNote(r.why)
    setUndo(before)
    setAdded(newNumbers(before, r.text))
    produced.current = r.text
    now.current.onChange(r.text)
  }

  /** Chosen with the keyboard: once the answer is there, the writing goes on in the same place. */
  const onwards = useRef(false)
  useEffect(() => {
    if (busy || !onwards.current) return
    onwards.current = false
    if (document.activeElement === document.body) area.current?.focus({ preventScroll: true })
  }, [busy])

  return (
    <div ref={box} className="group/ai relative">
      <div className="relative">
      <textarea
        ref={area}
        aria-label={label}
        className={`field block ${pen ? 'pr-9' : ''} ${busy ? 'animate-pulse' : ''}`}
        rows={rows}
        style={{ minHeight: `${rows * 1.45 + 1.1}em` }}
        value={value}
        placeholder={placeholder}
        disabled={busy}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          onKeyDown?.(e)
          if (e.defaultPrevented) return
          const el = e.currentTarget
          if (e.key === 'Tab' && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey) {
            const here = gaps(el.value).find((g) => g.at >= el.selectionEnd)
            const boxes = here || filling !== el ? [] : [...(el.closest('[data-gaps]')?.querySelectorAll('textarea') ?? [])]
            const next = here ? el : boxes.slice(boxes.indexOf(el) + 1).find((b) => gaps(b.value).length)
            if (!next) return
            e.preventDefault()
            return selectGap(next, here ?? gaps(next.value)[0])
          }
          if (!cmd(e) || notCmd(e) || e.altKey) return
          const key = e.key.toLowerCase()
          const mark: FormatMark | null = !e.shiftKey && key === 'b' ? 'bold' : !e.shiftKey && key === 'i' ? 'italic' : e.shiftKey && key === 'k' ? 'link' : null
          if (!mark) return
          e.preventDefault()
          format(mark)
        }}
        onClick={(e) => {
          const el = e.currentTarget
          const at = el.selectionStart
          const gap = at === el.selectionEnd && gaps(el.value).find((g) => at > g.at && at < g.at + g.text.length)
          if (gap) selectGap(el, gap)
        }}
        onPaste={(e) => {
          const el = e.currentTarget
          const text = e.clipboardData.getData('text/plain')
          // An address pasted over words links those words.
          if (el.selectionStart !== el.selectionEnd && isUrl(text) && !isUrl(el.value.slice(el.selectionStart, el.selectionEnd))) {
            e.preventDefault()
            return put(makeLink(el.value, el.selectionStart, el.selectionEnd, text))
          }
          onPaste?.(e)
        }}
      />
      <Marks box={area} value={value} onChange={onChange} />
      </div>
      {pen && <button
        ref={button}
        title="Rewrite with AI"
        aria-label="Rewrite with AI"
        aria-haspopup="menu"
        aria-expanded={menu}
        disabled={!value.trim()}
        className={`absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-md text-fg-faint transition-[opacity,background-color,color] duration-150 hover:bg-accent-soft hover:text-accent disabled:hidden ${
          menu || busy ? 'bg-accent-soft text-accent opacity-100' : 'opacity-0 focus-visible:opacity-100 group-hover/ai:opacity-100 group-focus-within/ai:opacity-100'
        }`}
        onClick={() => setMenu(!menu)}
      >
        {busy ? <Spinner size={11} /> : <PenLine size={13} />}
      </button>}
      {menu && createPortal(
        <div ref={list} role="menu" className="anim-menu fixed z-50 w-60 rounded-xl border border-line bg-surface p-1 shadow-pop" style={place}>
          {[...AI_ACTIONS.filter(([a]) => !onMac || ON_MAC.includes(a)), ...(jd.trim() && !onMac ? ([['tailor', 'Tailor to job', 'Use the job post’s wording', <Target key="t" size={13} />]] as typeof AI_ACTIONS) : [])].map(([a, name, hint, icon]) => (
            <button
              key={a}
              role="menuitem"
              className="no-ring flex w-full items-start gap-2.5 rounded-lg px-2.5 py-1.5 text-left outline-none transition-colors hover:bg-surface-2 focus-visible:bg-surface-2"
              onClick={(e) => {
                onwards.current = !e.detail
                void run(a)
              }}
            >
              <span className="mt-0.5 text-fg-muted">{icon}</span>
              <span className="min-w-0">
                <span className="block text-[13px]">{name}</span>
                <span className="block text-[11px] text-fg-faint">{hint}</span>
              </span>
            </button>
          ))}
          {helper?.ask && (
            <button
              role="menuitem"
              className="no-ring mt-1 flex w-full items-start gap-2.5 rounded-lg border-t border-line px-2.5 py-1.5 text-left outline-none transition-colors hover:bg-surface-2 focus-visible:bg-surface-2"
              onClick={() => {
                setMenu(false)
                helper.ask!(value)
              }}
            >
              <span className="mt-0.5 text-fg-muted"><MessageSquareText size={13} /></span>
              <span className="min-w-0">
                <span className="block text-[13px]">Ask for a change…</span>
                <span className="block text-[11px] text-fg-faint">Tell the assistant what you want</span>
              </span>
            </button>
          )}
        </div>,
        document.body
      )}
      {(error || note || undo !== null) && (
        <div className="anim-rise mt-1 flex gap-2 text-[11.5px]" role="status">
          {error && <span className="text-danger">{error}</span>}
          {note && !error && <span className="text-fg-muted">{note}</span>}
          {undo !== null && !error && (
            <button
              className="inline-flex items-center gap-1 text-accent hover:underline"
              onClick={() => {
                produced.current = null
                setUndo(null)
                setAdded([])
                onChange(undo)
              }}
            >
              <Undo2 size={12} /> Undo AI change
            </button>
          )}
          {undo !== null && !error && added.length > 0 && <span className="text-warning">Check {added.join(', ')}: not in your original.</span>}
        </div>
      )}
    </div>
  )
}
