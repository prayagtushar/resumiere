import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { createPortal, flushSync } from 'react-dom'
import type { Mark } from '../../../../shared/resume/marks'

/** What is wrong in a text, how to say that it isn't, and that one of them was put right. Null while nothing is to be underlined. */
export const MarksContext = createContext<{ find(text: string): Mark[]; leave(mark: Mark): void; fixed(line: string, next: string): void } | null>(null)

type Box = HTMLInputElement | HTMLTextAreaElement

/** What makes the text of the layer fall exactly where the text of the box does. */
const LOOKS = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'fontFeatureSettings', 'letterSpacing', 'lineHeight', 'textAlign', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth'] as const

/** Underlines what is spelled wrong in a text box, and offers the right word for it at a click. Goes right after the box, in an element just as large. */
export function Marks({ box, value, onChange }: { box: RefObject<Box | null>; value: string; onChange(v: string): void }) {
  const context = useContext(MarksContext)
  /** Where the caret was left by the last key: the word in front of it isn't finished. */
  const [writing, setWriting] = useState<number | null>(null)
  const all = useMemo(() => context?.find(value) ?? [], [context, value])
  const marks = all.filter((m) => m.at + m.text.length !== writing)
  const layer = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState<{ mark: Mark; at: DOMRect } | null>(null)

  useLayoutEffect(() => {
    if (!layer.current || !box.current) return
    const looks = getComputedStyle(box.current)
    for (const k of LOOKS) layer.current.style[k] = looks[k]
    // A single line that is longer than its box moves along in it.
    const line = box.current instanceof HTMLInputElement
    layer.current.style.whiteSpace = line ? 'pre' : 'pre-wrap'
    layer.current.style.visibility = line && box.current.scrollWidth > box.current.clientWidth ? 'hidden' : ''
  })

  const now = useRef(marks)
  now.current = marks
  useEffect(() => {
    const el = box.current!
    const typed = (): void => {
      setWriting(el.selectionStart)
      setOpen(null)
    }
    const left = (): void => {
      setWriting(null)
      setOpen(null)
    }
    const pointed = (e: Event): void => {
      setWriting(null)
      const { clientX: x, clientY: y } = e as MouseEvent
      for (const [i, word] of [...(layer.current?.children ?? [])].entries())
        for (const r of word.getClientRects())
          if (x >= r.left - 1 && x <= r.right + 1 && y >= r.top && y <= r.bottom + 3) {
            if (e.type === 'contextmenu') e.preventDefault()
            return setOpen({ mark: now.current[i], at: r })
          }
      setOpen(null)
    }
    const on = { input: typed, blur: left, click: pointed, contextmenu: pointed }
    for (const [name, does] of Object.entries(on)) el.addEventListener(name, does)
    return () => {
      for (const [name, does] of Object.entries(on)) el.removeEventListener(name, does)
    }
  }, [])

  const put = ({ at, text, line, within }: Mark, instead: string): void => {
    const el = box.current!
    setOpen(null)
    if (el.value.slice(at, at + text.length) !== text) return
    context!.fixed(line, line.slice(0, within) + instead + line.slice(within + text.length))
    flushSync(() => onChange(el.value.slice(0, at) + instead + el.value.slice(at + text.length)))
    el.focus()
    el.setSelectionRange(at + instead.length, at + instead.length)
  }

  if (!marks.length) return null
  const parts: ReactNode[] = []
  let from = 0
  for (const { at, text, kind } of marks) {
    parts.push(value.slice(from, at), <span key={at} className={kind === 'spelling' ? 'typo' : 'typo slip'}>{text}</span>)
    from = at + text.length
  }
  return (
    <>
      <div ref={layer} aria-hidden className="marks">
        {parts}
        {value.slice(from)}
      </div>
      {open && <Instead {...open} onPut={(w) => put(open.mark, w)} onLeave={() => (setOpen(null), context!.leave(open.mark))} onClose={() => setOpen(null)} />}
    </>
  )
}

/** Under the word: what could stand there instead. The box keeps the keyboard, to put it right by hand. */
function Instead({ mark, at, onPut, onLeave, onClose }: { mark: Mark; at: DOMRect; onPut(word: string): void; onLeave(): void; onClose(): void }) {
  const list = useRef<HTMLDivElement>(null)
  const [place, setPlace] = useState<CSSProperties>({ visibility: 'hidden' })
  useLayoutEffect(() => {
    const { offsetWidth: w, offsetHeight: h } = list.current!
    const left = Math.max(8, Math.min(at.left - 10, window.innerWidth - w - 8))
    setPlace(at.bottom + 6 + h > window.innerHeight ? { left, top: at.top - h - 6, transformOrigin: 'bottom left' } : { left, top: at.bottom + 6, transformOrigin: 'top left' })
  }, [at])
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const away = (e: Event): void => void (list.current?.contains(e.target as Node) || close.current())
    const key = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      close.current()
    }
    const gone = (): void => close.current()
    window.addEventListener('pointerdown', away, true)
    window.addEventListener('scroll', gone, true)
    window.addEventListener('resize', gone)
    window.addEventListener('keydown', key, true)
    return () => {
      window.removeEventListener('pointerdown', away, true)
      window.removeEventListener('scroll', gone, true)
      window.removeEventListener('resize', gone)
      window.removeEventListener('keydown', key, true)
    }
  }, [])
  const row = 'no-ring flex w-full rounded-lg px-2.5 py-1.5 text-left text-[13px] outline-none transition-colors hover:bg-surface-2'
  return createPortal(
    <div
      ref={list}
      role="menu"
      aria-label={mark.kind === 'spelling' ? `Spelling of “${mark.text}”` : `Instead of “${mark.text}”`}
      className="anim-menu fixed z-50 min-w-40 max-w-80 rounded-xl border border-line bg-surface p-1 shadow-pop"
      style={place}
      onMouseDown={(e) => e.preventDefault()}
    >
      {mark.instead.map((word, i) => (
        <button key={word} type="button" role="menuitem" tabIndex={-1} className={`${row} ${i ? '' : 'font-semibold text-accent'}`} onClick={() => onPut(word)}>
          {word}
        </button>
      ))}
      {!mark.instead.length && <div className="px-2.5 py-1.5 text-[12.5px] text-fg-muted">macOS doesn’t know this word.</div>}
      <div className="mx-2 my-1 h-px bg-line" />
      <button type="button" role="menuitem" tabIndex={-1} className={`${row} text-fg-muted`} onClick={onLeave}>
        {mark.kind === 'spelling' ? `Ignore “${mark.text}”` : 'Leave it as it is'}
      </button>
    </div>,
    document.body
  )
}
