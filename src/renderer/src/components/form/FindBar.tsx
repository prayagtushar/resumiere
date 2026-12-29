import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { ArrowDown, ArrowUp, Replace, Search, X } from 'lucide-react'
import { findIn } from '../../../../shared/resume/find'

export type FindStep = 'open' | 'replace' | 'next' | 'previous'
type Box = HTMLInputElement | HTMLTextAreaElement
interface Hit {
  el: Box
  from: number
  to: number
}
interface Mark {
  hit: number
  left: number
  top: number
  width: number
  height: number
}

const NONE: never[] = []
const calm = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const isBox = (el: Element | null): el is Box => el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement

const COPIED = ['boxSizing', 'width', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth', 'borderTopStyle', 'borderRightStyle', 'borderBottomStyle', 'borderLeftStyle', 'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'fontFeatureSettings', 'fontVariantNumeric', 'letterSpacing', 'lineHeight', 'textTransform'] as const

/** Where the words found are drawn, measured from the top left of `root`'s content. A text box doesn't
 *  tell where its letters are, so a copy of it with plain text in is asked instead. */
function measure(root: HTMLElement, hits: Hit[]): Mark[] {
  const copies = new Map<Box, Text>()
  const desk = document.createElement('div')
  desk.style.cssText = 'position:fixed;top:0;left:0;visibility:hidden;width:0;height:0;overflow:hidden'
  for (const { el } of hits) {
    if (copies.has(el) || el.closest('[inert]')) continue
    const look = getComputedStyle(el)
    const copy = document.createElement('div')
    for (const p of COPIED) copy.style[p] = look[p]
    copy.style.cssText += `position:absolute;top:0;left:0;white-space:${el instanceof HTMLInputElement ? 'pre' : 'pre-wrap'};overflow-wrap:break-word`
    const text = document.createTextNode(el.value)
    copy.append(text)
    desk.append(copy)
    copies.set(el, text)
  }
  document.body.append(desk)
  const from = root.getBoundingClientRect()
  const range = document.createRange()
  const marks = hits.flatMap(({ el, from: a, to: b }, hit) => {
    const text = copies.get(el)
    if (!text || b > text.length) return []
    range.setStart(text, a)
    range.setEnd(text, b)
    const box = el.getBoundingClientRect()
    return [...range.getClientRects()].flatMap((r) => {
      // Cut to the box: a long title runs on past its end.
      const left = Math.max(r.left - el.scrollLeft, 2)
      const right = Math.min(r.right - el.scrollLeft, box.width - 2)
      return right > left ? [{ hit, left: box.left - from.left + root.scrollLeft + left, top: box.top - from.top + root.scrollTop + r.top - el.scrollTop, width: right - left, height: r.height }] : []
    })
  })
  desk.remove()
  return marks
}

/** Types over a stretch of a box, as the keyboard would. */
function put(el: Box, text: string): void {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')!.set!.call(el, text)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}

interface Props {
  /** The pane whose boxes are searched. */
  scroller: RefObject<HTMLElement | null>
  /** What the boxes show: a new one means the words may have moved. */
  content: unknown
  label: string
  onReplaceAll(query: string, by: string): void
}

/** Find (⌘F) and replace in a pane's boxes. Waits, unseen, for the menu's `rb-find`. */
export function FindBar({ scroller, content, label, onReplaceAll }: Props) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [by, setBy] = useState('')
  const [replacing, setReplacing] = useState(false)
  const [hits, setHits] = useState<Hit[]>(NONE)
  const [at, setAt] = useState(0)
  const [marks, setMarks] = useState<Mark[]>(NONE)
  const input = useRef<HTMLInputElement>(null)
  const latest = useRef(hits)
  latest.current = hits

  /** Brings a hit into view, opening the card it is folded away in. */
  const show = useCallback(
    (hit: Hit | undefined) => {
      const root = scroller.current
      if (!hit || !root) return
      let unfolding = false
      for (let p = hit.el.parentElement; p && p !== root; p = p.parentElement)
        if (p.dataset.fold === 'closed') {
          p.dispatchEvent(new CustomEvent('rb-fold', { detail: true }))
          unfolding = true
        }
      const go = (): void => {
        const [mark] = measure(root, [hit])
        const top = mark?.top ?? hit.el.getBoundingClientRect().top - root.getBoundingClientRect().top + root.scrollTop
        if (top < root.scrollTop + 24 || top > root.scrollTop + root.clientHeight - 48) root.scrollTo({ top: top - root.clientHeight * 0.4, behavior: calm() ? 'auto' : 'smooth' })
      }
      if (unfolding) setTimeout(go, 220)
      else go()
    },
    [scroller]
  )

  const looked = useRef('')
  /** Where the caret was when the search began: it goes on from there. */
  const origin = useRef<{ el: Box; at: number } | null>(null)
  useLayoutEffect(() => {
    const root = scroller.current
    if (!open || !root) return setHits(NONE)
    const boxes = [...root.querySelectorAll<Box>('input.field, textarea.field, input.title-field')].filter((b) => !b.closest('[data-own-undo]'))
    const found = boxes.flatMap((el) => findIn(el.value, query).map(([from, to]) => ({ el, from, to })))
    setHits(found)
    if (looked.current === query) return setAt((i) => (i < found.length ? i : 0))
    looked.current = query
    const top = root.getBoundingClientRect().top
    const from = origin.current?.el.isConnected ? origin.current : null
    const ahead = ({ el, to }: Hit): boolean =>
      from ? (el === from.el ? to > from.at : !!(from.el.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) : el.getBoundingClientRect().bottom > top + 8
    const next = Math.max(0, found.findIndex(ahead))
    setAt(next)
    show(found[next])
  }, [open, query, content, scroller, show])

  useLayoutEffect(() => {
    const root = scroller.current
    if (!root || !hits.length) return setMarks(NONE)
    const draw = (): void => setMarks(measure(root, hits))
    draw()
    const watch = new ResizeObserver(draw)
    watch.observe(root.firstElementChild ?? root)
    return () => watch.disconnect()
  }, [hits, scroller])

  const goTo = (i: number): void => {
    const list = latest.current
    const next = i < 0 ? list.length - 1 : i < list.length ? i : 0
    setAt(next)
    show(list[next])
  }
  const start = (how: FindStep): void => {
    const root = scroller.current
    if (!root || root.closest('[hidden]')) return
    const el = document.activeElement
    const opening = how === 'open' || how === 'replace'
    if (!opening && open && query.trim()) return goTo(how === 'next' ? at + 1 : at - 1)
    const box = isBox(el) && root.contains(el) ? el : null
    const picked = box && opening ? box.value.slice(box.selectionStart ?? 0, box.selectionEnd ?? 0) : ''
    if (box || !open) origin.current = box && { el: box, at: box.selectionStart ?? 0 }
    if (!open) looked.current = ''
    flushSync(() => {
      setOpen(true)
      if (how === 'replace') setReplacing(true)
      if (picked.trim() && picked.length < 80 && !picked.includes('\n')) setQuery(picked)
    })
    input.current?.focus()
    input.current?.select()
  }
  const startRef = useRef(start)
  startRef.current = start
  useEffect(() => {
    const on = (e: Event): void => startRef.current((e as CustomEvent<FindStep>).detail)
    window.addEventListener('rb-find', on)
    return () => window.removeEventListener('rb-find', on)
  }, [])

  /** Back to writing, on the words last found. */
  const close = (): void => {
    const hit = hits[at]
    setOpen(false)
    if (hit && !hit.el.closest('[inert]')) {
      hit.el.focus({ preventScroll: true })
      return hit.el.setSelectionRange(hit.from, hit.to)
    }
    // Nothing found: back to where the search began, or to the first box in sight.
    const from = origin.current
    if (from?.el.isConnected && !from.el.closest('[inert]')) {
      from.el.focus({ preventScroll: true })
      return from.el.setSelectionRange(from.at, from.at)
    }
    const top = scroller.current?.getBoundingClientRect().top ?? 0
    const all = [...(scroller.current?.querySelectorAll<Box>('input.field, textarea.field, input.title-field') ?? [])].filter((b) => !b.closest('[inert]'))
    ;(all.find((b) => b.getBoundingClientRect().top >= top) ?? all[0])?.focus({ preventScroll: true })
  }
  const swap = (): void => {
    const hit = hits[at]
    if (!hit) return
    const { value } = hit.el
    // What was put in may hold the words again ("java" by "Java"): go on past it.
    const next = at + findIn(by, query).length
    // Each press can be taken back by itself.
    window.dispatchEvent(new Event('rb-step'))
    flushSync(() => put(hit.el, value.slice(0, hit.from) + by + value.slice(hit.to)))
    goTo(next)
    back()
  }
  /** With nothing left to replace, the button that was pressed is switched off: the focus goes to the search. */
  const back = (): void => void requestAnimationFrame(() => (document.activeElement === document.body || document.activeElement?.matches(':disabled')) && input.current?.focus())

  if (!open) return null
  const keys = (e: React.KeyboardEvent, enter: () => void): void => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      close()
    } else if (e.key === 'Enter') {
      e.preventDefault()
      enter()
    }
  }
  const none = !!query.trim() && !hits.length
  return (
    <div role="search" aria-label={label} data-own-undo className="shrink-0 space-y-1.5 border-b border-line bg-surface px-3 py-1.5" onKeyDown={(e) => e.key === 'Escape' && keys(e, () => undefined)}>
      <div className="flex items-center gap-1.5">
        <div className="relative min-w-0 flex-1">
          <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-faint" />
          <input ref={input} className="find-field pl-8 pr-20" aria-label={label} placeholder={label} value={query} spellCheck={false} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => keys(e, () => goTo(e.shiftKey ? at - 1 : at + 1))} />
          <span role="status" className={`pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11.5px] tabular-nums ${none ? 'text-fg-muted' : 'text-fg-faint'}`}>
            {none ? 'Not found' : hits.length ? `${at + 1} of ${hits.length}` : ''}
          </span>
        </div>
        <button className="btn btn-icon tool shrink-0" title="Previous (⇧⌘G)" aria-label="Previous" disabled={!hits.length} onClick={() => goTo(at - 1)}>
          <ArrowUp size={14} />
        </button>
        <button className="btn btn-icon tool shrink-0" title="Next (⌘G)" aria-label="Next" disabled={!hits.length} onClick={() => goTo(at + 1)}>
          <ArrowDown size={14} />
        </button>
        <button className="btn btn-icon tool shrink-0" title="Replace" aria-label="Replace" aria-pressed={replacing} onClick={() => setReplacing(!replacing)}>
          <Replace size={14} />
        </button>
        <button className="btn btn-icon tool shrink-0" title="Close (Esc)" aria-label="Close" onClick={close}>
          <X size={14} />
        </button>
      </div>
      {replacing && (
        <div className="flex items-center gap-1.5">
          <div className="relative min-w-0 flex-1">
            <Replace size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-faint" />
            <input className="find-field pl-8" aria-label="Replace with" placeholder="Replace with" value={by} onChange={(e) => setBy(e.target.value)} onKeyDown={(e) => keys(e, swap)} />
          </div>
          <button className="btn btn-outline shrink-0" disabled={!hits.length} onClick={swap}>
            Replace
          </button>
          <button className="btn btn-outline shrink-0" disabled={!hits.length} onClick={() => (onReplaceAll(query, by), back())}>
            Replace all
          </button>
        </div>
      )}
      {scroller.current &&
        createPortal(
          <div aria-hidden className="pointer-events-none absolute left-0 top-0">
            {marks.map((m, i) => (
              <span key={i} className="find-mark" data-now={m.hit === at || undefined} style={{ left: m.left, top: m.top, width: m.width, height: m.height }} />
            ))}
          </div>,
          scroller.current
        )}
    </div>
  )
}
