import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'

const calm = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Which part of a scrolling pane is in view, and jumping to one. Parts carry `data-anchor`; the
 *  first id is where the pane starts. */
export function useJump(scroller: RefObject<HTMLElement | null>, ids: string[]): { active: string; jump(id: string): void } {
  const [active, setActive] = useState(ids[0])
  const idsRef = useRef(ids)
  idsRef.current = ids
  // While a click scrolls the pane, the part that was clicked stays the current one.
  const held = useRef(0)

  useEffect(() => {
    const el = scroller.current!
    const spy = (): void => {
      // Behind another pane everything is in the same place.
      if (Date.now() < held.current || !el.clientHeight) return
      const { top, bottom } = el.getBoundingClientRect()
      let now = idsRef.current[0]
      for (const id of idsRef.current) {
        const a = el.querySelector(`[data-anchor="${CSS.escape(id)}"]`)
        if (a && a.getBoundingClientRect().top - top < 90) now = id
      }
      if (el.scrollTop > 0 && el.scrollTop + el.clientHeight >= el.scrollHeight - 2) now = idsRef.current.at(-1) ?? now
      // The part being written in, for as long as its field is on screen.
      const field = document.activeElement
      const at = field && el.contains(field) ? field.getBoundingClientRect() : null
      if (at && at.bottom > top && at.top < bottom) now = field!.closest<HTMLElement>('[data-anchor]')?.dataset.anchor ?? now
      setActive(now)
    }
    spy()
    el.addEventListener('scroll', spy, { passive: true })
    el.addEventListener('focusin', spy)
    const shown = new ResizeObserver(spy)
    shown.observe(el)
    return () => {
      shown.disconnect()
      el.removeEventListener('scroll', spy)
      el.removeEventListener('focusin', spy)
    }
  }, [scroller])

  const jump = (id: string): void => {
    const el = scroller.current?.querySelector<HTMLElement>(`[data-anchor="${CSS.escape(id)}"]`)
    if (!el) return
    held.current = Date.now() + 700
    setActive(id)
    el.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' })
  }
  return { active, jump }
}

export function JumpPill({ on, onClick, children }: { on: boolean; onClick(): void; children: ReactNode }) {
  return (
    <button
      className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[12px] @max-2xl:px-2 @max-xl:px-1.5 font-medium transition-colors ${on ? 'bg-surface-3 text-fg' : 'text-fg-muted hover:bg-surface-2 hover:text-fg'}`}
      aria-current={on ? 'location' : undefined}
      onClick={onClick}
    >
      {children}
    </button>
  )
}
