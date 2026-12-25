import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'
import { ExternalLink, X } from 'lucide-react'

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
      if (e.key === 'Escape' && !e.defaultPrevented) close.current()
    }
    // A field that asked for focus already has it; keep it, and what had focus before is gone from view.
    const inside = ref.current?.contains(document.activeElement)
    const prev = inside ? null : (document.activeElement as HTMLElement | null)
    window.addEventListener('keydown', onKey)
    if (!inside) ref.current?.focus()
    return () => {
      window.removeEventListener('keydown', onKey)
      if (prev?.isConnected) prev.focus({ preventScroll: true })
    }
  }, [])
  const trap = (e: ReactKeyboardEvent): void => {
    if (e.key !== 'Tab' || !ref.current) return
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
        <div className="min-h-0 flex-1 overflow-auto">{children}</div>
        {footer && <div className="flex items-center gap-2 border-t border-line px-6 py-3">{footer}</div>}
      </div>
    </div>
  )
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

/** Opens a saved job post in the browser. */
export const openPost = (url: string): void => void window.api.openLink(url).catch((e) => window.dispatchEvent(new CustomEvent('rb-error', { detail: String(e) })))

export function OpenLink({ url, className = '' }: { url: string; className?: string }) {
  return (
    <button type="button" className={`btn btn-icon h-7 w-7 shrink-0 text-fg-muted ${className}`} title={`Open the job post\n${url}`} aria-label="Open the job post" onClick={() => openPost(url)}>
      <ExternalLink size={13} />
    </button>
  )
}
