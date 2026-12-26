import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'

const clamp = (r: number): number => Math.min(0.75, Math.max(0.25, r))
const stored = (key: string): number | null => {
  try {
    return Number(localStorage.getItem(key)) || null
  } catch {
    return null
  }
}
const store = (key: string, value: number | null): void => {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, String(value))
  } catch {
    // It has its usual size the next time.
  }
}

interface DividerProps {
  label: string
  now: number
  min: number
  max: number
  /** The pointer is at this place across the window. */
  onMove(x: number): void
  onStep(by: 1 | -1): void
  onReset(): void
  onDragging?(on: boolean): void
}

/** The line between two panes. It is dragged, or moved with the arrow keys; a double click puts it back. */
function Divider({ label, now, min, max, onMove, onStep, onReset, onDragging }: DividerProps) {
  const [dragging, setDragging] = useState(false)
  const on = useRef(onMove)
  on.current = onMove
  const onPointerDown = (e: React.PointerEvent): void => {
    if (e.button) return
    const el = e.currentTarget as HTMLElement
    el.setPointerCapture(e.pointerId)
    const drag = (is: boolean): void => {
      setDragging(is)
      onDragging?.(is)
    }
    drag(true)
    const move = (ev: PointerEvent): void => on.current(ev.clientX)
    const up = (): void => {
      drag(false)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
  }
  return (
    <div
      onPointerDown={onPointerDown}
      // Or WebKit puts the cursor in the field that the pointer passes, and selects its text.
      onMouseDown={(e) => e.preventDefault()}
      onDoubleClick={onReset}
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={Math.round(now)}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault()
          onStep(e.key === 'ArrowLeft' ? -1 : 1)
        } else if (e.key === 'Home' || e.key === 'Enter') onReset()
      }}
      title="Drag to resize · double-click to reset"
      className="group relative z-10 -mx-1 w-2 shrink-0 cursor-col-resize select-none outline-none"
    >
      <div
        className={`absolute inset-y-0 left-1/2 w-px -translate-x-1/2 transition-[width,background-color] duration-150 ${
          dragging ? 'w-[3px] bg-accent' : 'bg-line group-hover:w-[3px] group-hover:bg-accent/60 group-focus-visible:w-[3px] group-focus-visible:bg-accent'
        }`}
      />
    </div>
  )
}

export function SplitPane({ left, right }: { left: ReactNode; right: ReactNode }) {
  const [ratio, setRatio] = useState(() => clamp(stored('rb-split') ?? 0.5))
  const [dragging, setDragging] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!dragging) store('rb-split', ratio)
  }, [ratio, dragging])

  return (
    <div ref={box} className={`flex min-h-0 min-w-0 flex-1 ${dragging ? 'cursor-col-resize select-none' : ''}`}>
      <div style={{ width: `${ratio * 100}%` }} className="min-w-80">
        {left}
      </div>
      <Divider
        label="Resize editor and preview"
        now={ratio * 100}
        min={25}
        max={75}
        onMove={(x) => {
          const r = box.current!.getBoundingClientRect()
          setRatio(clamp((x - r.left) / r.width))
        }}
        onStep={(by) => setRatio((r) => clamp(r + by * 0.05))}
        onReset={() => setRatio(0.5)}
        onDragging={setDragging}
      />
      <div className={`min-w-80 flex-1 ${dragging ? 'pointer-events-none' : ''}`}>{right}</div>
    </div>
  )
}

const NARROW = 200
const WIDE = 440

/** The file list, as wide as it was made. Until then it takes a little more of a larger window. */
export function SidePane({ leaving, still, children }: { leaving: boolean; /** It was there before anyone looked. */ still: boolean; children: ReactNode }) {
  const [width, setWidth] = useState(() => stored('rb-side'))
  const [dragging, setDragging] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!dragging) store('rb-side', width)
  }, [width, dragging])
  // The two panes beside it keep their least width.
  const fit = (w: number): number => Math.round(Math.max(NARROW, Math.min(WIDE, Math.max(232, window.innerWidth - 656), w)))
  return (
    <>
      <div ref={box} className={`panel-exit-left flex shrink-0 ${dragging ? 'pointer-events-none' : ''}`} data-leaving={leaving || undefined} data-still={still || undefined} style={(width ? { '--side': `${width}px` } : {}) as CSSProperties}>
        {children}
      </div>
      {!leaving && (
        <Divider
          label="Resize the file list"
          now={width ?? 232}
          min={NARROW}
          max={WIDE}
          onMove={(x) => setWidth(fit(x - box.current!.getBoundingClientRect().left))}
          onStep={(by) => setWidth(fit(box.current!.offsetWidth + by * 16))}
          onReset={() => setWidth(null)}
          onDragging={setDragging}
        />
      )}
    </>
  )
}
