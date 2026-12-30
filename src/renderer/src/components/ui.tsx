import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode, type RefObject } from 'react'
import { ExternalLink, FileText, X } from 'lucide-react'
import { dayFile } from '../../../shared/resume/calendar'
import type { JobInfo } from '../../../shared/resume/types'
import { cmd } from '../lib/platform'

interface DialogProps {
  title: ReactNode
  subtitle?: ReactNode
  onClose(): void
  children: ReactNode
  width?: string
  tall?: boolean
  footer?: ReactNode
}

export function Dialog({ title, subtitle, onClose, children, width = 'max-w-lg', tall, footer }: DialogProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [leaving, setLeaving] = useState(false)
  const done = useRef(onClose)
  done.current = onClose
  const close = useRef(() => {})
  close.current = (): void => {
    if (leaving) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return done.current()
    setLeaving(true)
    setTimeout(() => done.current(), 140)
  }
  const requestClose = (): void => close.current()
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.defaultPrevented) return
      if (e.key === 'Escape') return close.current()
      // Return presses the main button, as in any window on a Mac. Where it means something else, ⌘Return does.
      const own = (e.target as Element).closest('a,button,input,select,textarea,summary,[tabindex="0"]')
      if (e.key === 'Enter' && !e.repeat && (cmd(e) || !own)) foot.current?.querySelector<HTMLElement>('.btn-primary:not(:disabled)')?.click()
    }
    // A field that asked for focus already has it; keep it, and what had focus before is gone from view.
    const inside = ref.current?.contains(document.activeElement)
    const prev = inside ? null : (document.activeElement as HTMLElement | null)
    const around: Element[] = []
    for (let p = prev?.parentElement; p && p !== document.body; p = p.parentElement) around.push(p)
    window.addEventListener('keydown', onKey)
    if (!inside) ref.current?.focus()
    return () => {
      window.removeEventListener('keydown', onKey)
      if (prev?.isConnected) return prev.focus({ preventScroll: true })
      // "Reuse…" goes with the last thing there was to reuse: on to what is beside it.
      const beside = around.find((el) => el.isConnected)?.querySelectorAll<HTMLElement>('button:not(:disabled), input, textarea')
      ;[...(beside ?? [])].filter((el) => !el.closest('[inert], [hidden]')).at(-1)?.focus({ preventScroll: true })
    }
  }, [])
  const body = useRef<HTMLDivElement>(null)
  const foot = useRef<HTMLDivElement>(null)
  /** Text without anything to tab to is read with the arrow keys, as in a window of its own. */
  const read = (e: ReactKeyboardEvent): void => {
    const el = body.current!
    const page = el.clientHeight * 0.9
    const by: Record<string, number> = { ArrowDown: 50, ArrowUp: -50, PageDown: page, PageUp: -page, Home: -el.scrollHeight, End: el.scrollHeight, ...(e.target === ref.current && { ' ': e.shiftKey ? -page : page }) }
    if (!by[e.key] || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || (e.target as Element).closest('input,select,textarea,[contenteditable],[role=radio],[role=tab],[role=option]')) return
    e.preventDefault()
    el.scrollTop += by[e.key]
  }
  const trap = (e: ReactKeyboardEvent): void => {
    if (e.key !== 'Tab' || !ref.current) return read(e)
    const items = [...ref.current.querySelectorAll<HTMLElement>('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter(
      (el) => !el.hasAttribute('disabled') && el.offsetParent !== null
    )
    if (!items.length) return
    const first = items[0]
    const last = items[items.length - 1]
    if (e.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  return (
    <div data-leaving={leaving || undefined} className="anim-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-8 backdrop-blur-[2px] dark:bg-black/50" onMouseDown={requestClose}>
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        onKeyDown={trap}
        className={`anim-dialog flex w-full ${width} ${tall ? 'h-full max-h-[780px]' : 'max-h-full'} flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-pop outline-none`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3 px-6 pb-3 pt-5">
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
            {subtitle && <p className="mt-0.5 truncate text-xs text-fg-muted">{subtitle}</p>}
          </div>
          <button className="btn btn-icon -mr-2 -mt-1" onClick={requestClose} title="Close (Esc)" aria-label="Close">
            <X size={16} />
          </button>
        </div>
        <div ref={body} className="min-h-0 flex-1 overflow-auto">{children}</div>
        {footer && <div ref={foot} className="flex items-center gap-2 border-t border-line px-6 py-3">{footer}</div>}
      </div>
    </div>
  )
}

/** For a button that goes once it is pressed: the keyboard goes on to the next one like it in `box`, or else to `last`. */
export function thenNext(button: Element, box: ParentNode | null | undefined, like: string, last?: () => HTMLElement | null | undefined): void {
  const at = box ? [...box.querySelectorAll(like)].indexOf(button) : -1
  const go = (frames: number): void => {
    // What it belongs to may be worked out again first.
    if (button.isConnected && frames) return void requestAnimationFrame(() => go(frames - 1))
    if (document.activeElement !== document.body) return
    const left = [...(box?.querySelectorAll<HTMLElement>(like) ?? [])].filter((el) => el.isConnected && !el.closest('[inert]'))
    ;(left[Math.min(Math.max(at, 0), left.length - 1)] ?? last?.())?.focus()
  }
  requestAnimationFrame(() => go(60))
}

/** A window that has again what was typed into it before: without that, then. */
export const StartOver = ({ what, onClick }: { what: string; onClick(): void }): ReactNode => (
  <button type="button" className="absolute right-0 top-0 text-[12.5px] text-accent hover:underline" title={what} onClick={onClick}>
    Start over
  </button>
)

type Ref = RefObject<HTMLElement | null>

/** Where the work begins on a screen just opened. It gets the focus, unless something else has it. */
export function useStartIn(box: Ref, wanted: boolean): void {
  useEffect(() => {
    const at = document.activeElement
    // The button that led here may still have the focus, out of sight.
    if (wanted && (!at || at === document.body || !at.getClientRects().length)) box.current?.focus({ preventScroll: true })
  }, [])
}

/** Puts text on the clipboard, and is true for a moment after that. */
export function useCopy(onError: (e: unknown) => void = () => {}): [boolean, (text: string) => Promise<void>] {
  const [copied, setCopied] = useState(false)
  return [
    copied,
    (text) =>
      navigator.clipboard.writeText(text).then(() => {
        setCopied(true)
        setTimeout(() => setCopied(false), 1500)
      }, onError)
  ]
}

/**
 * What every menu does with the keyboard, with a press elsewhere and when what it belongs to scrolls away.
 * `button` opens and closes it. Left from the keyboard, the focus goes back there, or to `from`.
 */
export function useMenu(open: boolean, list: Ref, close: () => void, button?: Ref, from: Ref | undefined = button): void {
  const done = useRef(close)
  done.current = close
  useEffect(() => {
    if (!open) return
    const items = (): HTMLElement[] => [...(list.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)') ?? [])]
    const leave = (back = list.current?.contains(document.activeElement)): void => {
      done.current()
      if (back) from?.current?.focus({ preventScroll: true })
    }
    // Opened with a key, the button has the focus and hands it on. After a click nothing is picked yet, as in every Mac menu.
    if (button?.current && button.current === document.activeElement) items()[0]?.focus({ preventScroll: true })
    const onDown = (e: MouseEvent): void => {
      const on = e.target as Node
      if (!list.current?.contains(on) && !button?.current?.contains(on)) done.current()
    }
    const onScroll = (e: Event): void => {
      if (from?.current && (e.target as Node).contains(from.current)) leave()
    }
    const onKey = (e: KeyboardEvent): void => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'Tab') return leave()
      const all = items()
      const i = all.indexOf(document.activeElement as HTMLElement)
      const to: Record<string, number> = { ArrowDown: (i + 1) % all.length, ArrowUp: i < 0 ? -1 : i - 1, Home: 0, End: -1 }
      const next = e.key in to ? all.at(to[e.key]) : e.key.length === 1 && [...all.slice(i + 1), ...all].find((el) => el.textContent?.trim().toLowerCase().startsWith(e.key.toLowerCase()))
      if (e.key === 'Escape') leave(true)
      else if (next) next.focus()
      else return
      // Neither the page behind nor a window around the menu should act on it as well.
      e.preventDefault()
      e.stopPropagation()
    }
    const onResize = (): void => leave()
    window.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onResize)
    }
  }, [open, list, button, from])
}

interface SegmentedProps<T extends string> {
  value: T
  options: { value: T; label: ReactNode; title?: string; disabled?: boolean }[]
  onChange(v: T): void
  label: string
}

export function Segmented<T extends string>({ value, options, onChange, label }: SegmentedProps<T>) {
  const box = useRef<HTMLDivElement>(null)
  const [thumb, setThumb] = useState({ x: 0, w: 0 })
  const index = Math.max(0, options.findIndex((o) => o.value === value))

  useLayoutEffect(() => {
    const el = box.current!
    const place = (): void => {
      const btn = el.querySelectorAll('button')[index] as HTMLElement | undefined
      if (btn) setThumb((t) => (t.x === btn.offsetLeft - 2 && t.w === btn.offsetWidth ? t : { x: btn.offsetLeft - 2, w: btn.offsetWidth }))
    }
    place()
    // A label can change width (a count appears), which moves every segment.
    const ro = new ResizeObserver(place)
    ro.observe(el)
    return () => ro.disconnect()
  }, [index, options.length])

  return (
    <div ref={box} className="segmented" role="group" aria-label={label}>
      <span className="thumb" style={{ width: thumb.w, transform: `translateX(${thumb.x}px)` }} />
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          disabled={o.disabled}
          title={o.title}
          data-mode={o.value}
          onClick={() => o.value !== value && onChange(o.value)}
          className="disabled:opacity-40"
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Switch({ on, onChange, label }: { on: boolean; onChange(on: boolean): void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className="switch" onClick={() => onChange(!on)}>
      <span />
    </button>
  )
}

export function Spinner({ size = 12 }: { size?: number }) {
  return (
    <span
      className="anim-spin inline-block rounded-full border-[1.5px] border-current border-r-transparent"
      style={{ width: size, height: size }}
      aria-hidden
    />
  )
}

export function Ring({ value, max = 100, className, size = 56, label }: { value: number; max?: number; className: string; size?: number; label?: string }) {
  const r = 22
  const c = 2 * Math.PI * r
  const frac = Math.max(0, Math.min(1, value / max))
  return (
    <svg width={size} height={size} viewBox="0 0 56 56" className={`shrink-0 ${className}`} role="img" aria-label={label ?? `${value} of ${max}`}>
      <circle cx="28" cy="28" r={r} fill="none" stroke="var(--line)" strokeWidth="5" />
      <circle
        cx="28"
        cy="28"
        r={r}
        fill="none"
        stroke="currentColor"
        strokeWidth="5"
        transform="rotate(-90 28 28)"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - frac)}
        style={{ transition: 'stroke-dashoffset 500ms cubic-bezier(0.2,0.8,0.2,1)' }}
      />
      <text x="28" y="28" dy="0.35em" textAnchor="middle" className="fill-current text-[13px] font-semibold">
        {value}
      </text>
    </svg>
  )
}

export function useExit<T>(value: T | null | false | undefined, ms = 180): { shown: T | null; leaving: boolean } {
  const [shown, setShown] = useState<T | null>(value || null)
  const [leaving, setLeaving] = useState(false)
  useEffect(() => {
    if (value) {
      setShown(value)
      setLeaving(false)
      return
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(null)
      return
    }
    setLeaving(true)
    const t = setTimeout(() => {
      setShown(null)
      setLeaving(false)
    }, ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return { shown: value || shown, leaving: !value && leaving }
}

/** At the foot of the main window. */
export const sayError = (e: unknown): void => void window.dispatchEvent(new CustomEvent('rb-error', { detail: String(e) }))
/** Opens a saved job post in the browser. */
export const openPost = (url: string): void => void window.api.openLink(url).catch(sayError)

const SENT = 'rb-sent-job'
/** Whether “Save to Résumière” has been clicked in the browser before. */
export const hasButton = (): boolean => localStorage.getItem(SENT) === '1'
export const gotJob = (): void => localStorage.setItem(SENT, '1')
/** Opens the page in the browser that button is dragged from. */
export const getButton = (): void => void window.api.jobButton().catch(sayError)

/** The last day to apply, or the interview, in the calendar app of this Mac. */
export function addDay(job: JobInfo, what: 'closes' | 'interview'): void {
  const file = dayFile(job, what)
  if (file) void window.api.addDay(file.name, file.event).catch(sayError)
}

/** “In quotes”, and cut where it would fill the page. */
export const quoted = (text: string, most = 60): string => `“${text.length > most ? `${text.slice(0, most - 2).trimEnd()}…` : text}”`

/** A finished PDF to take into another window with the pointer, or to see in Finder. */
export function FileChip({ name, kind = 'pdf', className = '', onDrag, onShow, onError }: { name: string; kind?: 'pdf' | 'docx'; className?: string; onDrag(): Promise<unknown>; onShow(): Promise<unknown>; onError(e: unknown): void }) {
  const press = useRef<{ x: number; y: number } | null>(null)
  const dragged = useRef(false)
  return (
    <button
      type="button"
      aria-label={`${name}.${kind}`}
      className={`btn btn-outline min-w-0 cursor-grab active:cursor-grabbing ${className}`}
      title={`${name}.${kind}\nDrag it into any window, or click to see it in Finder`}
      onPointerDown={(e) => {
        press.current = { x: e.clientX, y: e.clientY }
        dragged.current = false
      }}
      onPointerMove={(e) => {
        if (!press.current || !(e.buttons & 1) || Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) < 5) return
        press.current = null
        dragged.current = true
        onDrag().catch(onError)
      }}
      onPointerUp={() => (press.current = null)}
      onClick={() => !dragged.current && onShow().catch(onError)}
    >
      <FileText size={14} className="shrink-0 text-accent" />
      <span className="flex min-w-0">
        <span className="truncate">{name}</span>.{kind}
      </span>
    </button>
  )
}

export function OpenLink({ url, className = '' }: { url: string; className?: string }) {
  return (
    <button type="button" className={`btn btn-icon h-7 w-7 shrink-0 text-fg-muted ${className}`} title={`Open the job post\n${url}`} aria-label="Open the job post" onClick={() => openPost(url)}>
      <ExternalLink size={13} />
    </button>
  )
}
