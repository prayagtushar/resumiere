import { useRef, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { GripVertical } from 'lucide-react'

/** Pointer travel before a press becomes a drag, so a click on a handle or pill stays a click. */
const SLOP = 4
const SETTLE_MS = 160
const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)'

const calm = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function scrollParent(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) if (/(auto|scroll)/.test(getComputedStyle(p).overflowY)) return p
  return null
}

export interface Reorder<T extends HTMLElement> {
  /** The element whose `[data-item]` children are reordered. */
  list: RefObject<T | null>
  start(e: React.PointerEvent, index: number): void
  /** True while the click that ends a drag is still on its way: ignore it. */
  dragged(): boolean
  move(from: number, to: number): void
}

/**
 * Drag to reorder. The drag moves elements with transforms only and commits
 * the new order once, on drop, so nothing re-renders while the pointer moves.
 */
export function useReorder<T extends HTMLElement>(onMove: (from: number, to: number) => void, axis: 'x' | 'y' = 'y'): Reorder<T> {
  const list = useRef<T>(null)
  const latest = useRef(onMove)
  latest.current = onMove
  const justDragged = useRef(false)

  const items = (): HTMLElement[] => [...(list.current?.children ?? [])].filter((c): c is HTMLElement => c instanceof HTMLElement && c.dataset.item !== undefined)

  const move = (from: number, to: number): void => {
    if (to < 0 || to >= items().length || to === from) return
    flushSync(() => latest.current(from, to))
    items()[to]?.querySelector<HTMLElement>('[data-grip]')?.focus()
  }

  const start = (e: React.PointerEvent, from: number): void => {
    if (e.button !== 0) return
    const els = items()
    const el = els[from]
    if (!el || els.length < 2) return
    const scroller = axis === 'x' ? list.current : scrollParent(el)
    const scrolled = (): number => (axis === 'x' ? scroller?.scrollLeft : scroller?.scrollTop) ?? 0
    const at = (ev: { clientX: number; clientY: number }): number => (axis === 'x' ? ev.clientX : ev.clientY)
    const shift = (px: number): string => (px ? `translate${axis.toUpperCase()}(${px}px)` : '')
    const p0 = at(e)
    const s0 = scrolled()
    let pointer = p0
    let to = from
    let raf = 0
    let boxes: { a: number; b: number }[] | null = null
    let step = 0

    const begin = (): void => {
      boxes = els.map((x) => {
        const r = x.getBoundingClientRect()
        return axis === 'x' ? { a: r.left, b: r.right } : { a: r.top, b: r.bottom }
      })
      const next = boxes[from + 1]
      const prev = boxes[from - 1]
      step = next ? next.a - boxes[from].a : boxes[from].b - prev!.b
      for (const x of els) if (x !== el && !calm()) x.style.transition = `transform ${SETTLE_MS}ms ${EASE}`
      el.dataset.dragging = ''
      document.documentElement.classList.add('reordering')
      raf = requestAnimationFrame(tick)
    }
    const place = (): void => {
      if (!boxes) return
      const d = pointer - p0 + scrolled() - s0
      el.style.transform = shift(d)
      const a = boxes[from].a + d
      const b = boxes[from].b + d
      // The leading edge decides, so a tall card swaps as soon as it reaches past a neighbour's middle.
      to = from
      boxes.forEach((r, i) => {
        const mid = (r.a + r.b) / 2
        if (i > from && b > mid) to = Math.max(to, i)
        if (i < from && a < mid) to = Math.min(to, i)
      })
      els.forEach((x, i) => {
        if (i === from) return
        x.style.transform = i > from && i <= to ? shift(-step) : i < from && i >= to ? shift(step) : ''
      })
    }
    const tick = (): void => {
      if (scroller) {
        const r = scroller.getBoundingClientRect()
        const [lo, hi] = axis === 'x' ? [r.left, r.right] : [r.top, r.bottom]
        const edge = axis === 'x' ? 32 : 56
        const v = pointer < lo + edge ? pointer - lo - edge : pointer > hi - edge ? pointer - hi + edge : 0
        if (v) {
          scroller.scrollBy(axis === 'x' ? { left: v / 4 } : { top: v / 4 })
          place()
        }
      }
      raf = requestAnimationFrame(tick)
    }
    const clear = (): void => {
      for (const x of els) x.style.transform = x.style.transition = ''
      delete el.dataset.dragging
      document.documentElement.classList.remove('reordering')
    }
    const finish = (commit: boolean): void => {
      window.removeEventListener('pointermove', onPointer)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
      window.removeEventListener('keydown', onKey, true)
      cancelAnimationFrame(raf)
      if (!boxes) return
      justDragged.current = true
      setTimeout(() => (justDragged.current = false), 0)
      if (!commit) {
        to = from
        els.forEach((x) => x !== el && (x.style.transform = ''))
      }
      const rest = to > from ? boxes[to].b - boxes[from].b : boxes[to].a - boxes[from].a
      const done = (): void => {
        clear()
        if (to !== from) flushSync(() => latest.current(from, to))
      }
      if (calm()) return done()
      el.style.transition = `transform ${SETTLE_MS}ms ${EASE}`
      el.style.transform = shift(rest)
      setTimeout(done, SETTLE_MS)
    }
    const onPointer = (ev: PointerEvent): void => {
      pointer = at(ev)
      if (!boxes) {
        if (Math.abs(pointer - p0) < SLOP) return
        begin()
      }
      ev.preventDefault()
      place()
    }
    const onUp = (): void => finish(true)
    const onCancel = (): void => finish(false)
    const onKey = (ev: KeyboardEvent): void => {
      if (ev.key !== 'Escape') return
      ev.preventDefault()
      ev.stopPropagation()
      finish(false)
    }
    window.addEventListener('pointermove', onPointer)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
    window.addEventListener('keydown', onKey, true)
  }

  return { list, start, move, dragged: () => justDragged.current }
}

/** The handle: drag it, or focus it and press the arrow keys. `dot` shows a bullet until it is needed. */
export function Grip<T extends HTMLElement>({ order, index, count, what, dot }: { order: Reorder<T>; index: number; count: number; what: string; dot?: boolean }) {
  return (
    <button
      type="button"
      data-grip
      disabled={count < 2}
      className={`grip ${dot ? 'grip-dot' : ''}`}
      title={count < 2 ? undefined : 'Drag to reorder, or press ↑ ↓'}
      aria-label={`Reorder ${what}, ${index + 1} of ${count}`}
      onPointerDown={(e) => order.start(e, index)}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
        e.preventDefault()
        order.move(index, index + (e.key === 'ArrowUp' ? -1 : 1))
      }}
    >
      <GripVertical size={14} />
    </button>
  )
}
