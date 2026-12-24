import { useEffect, useRef, useState, type ReactNode } from 'react'

const clamp = (r: number): number => Math.min(0.75, Math.max(0.25, r))
const saved = (): number => {
  try {
    const v = Number(localStorage.getItem('rb-split'))
    return v ? clamp(v) : 0.5
  } catch {
    return 0.5
  }
}

export function SplitPane({ left, right }: { left: ReactNode; right: ReactNode }) {
  const [ratio, setRatio] = useState(saved)
  const [dragging, setDragging] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (dragging) return
    try {
      localStorage.setItem('rb-split', String(ratio))
    } catch {
    }
  }, [ratio, dragging])

  const onPointerDown = (e: React.PointerEvent): void => {
    const el = e.currentTarget as HTMLElement
    el.setPointerCapture(e.pointerId)
    setDragging(true)
    const move = (ev: PointerEvent): void => {
      const r = box.current!.getBoundingClientRect()
      setRatio(clamp((ev.clientX - r.left) / r.width))
    }
    const up = (): void => {
      setDragging(false)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
  }

  return (
    <div ref={box} className={`flex min-h-0 min-w-0 flex-1 ${dragging ? 'cursor-col-resize select-none' : ''}`}>
      <div style={{ width: `${ratio * 100}%` }} className="min-w-80">
        {left}
      </div>
      <div
        onPointerDown={onPointerDown}
        onDoubleClick={() => setRatio(0.5)}
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize editor and preview"
        aria-valuenow={Math.round(ratio * 100)}
        aria-valuemin={25}
        aria-valuemax={75}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault()
            setRatio((r) => clamp(r + (e.key === 'ArrowLeft' ? -0.05 : 0.05)))
          } else if (e.key === 'Home' || e.key === 'Enter') setRatio(0.5)
        }}
        title="Drag to resize · double-click to reset"
        className="group relative z-10 -mx-1 w-2 shrink-0 cursor-col-resize outline-none"
      >
        <div
          className={`absolute inset-y-0 left-1/2 w-px -translate-x-1/2 transition-[width,background-color] duration-150 ${
            dragging ? 'w-[3px] bg-accent' : 'bg-line group-hover:w-[3px] group-hover:bg-accent/60 group-focus-visible:w-[3px] group-focus-visible:bg-accent'
          }`}
        />
      </div>
      <div className={`min-w-80 flex-1 ${dragging ? 'pointer-events-none' : ''}`}>{right}</div>
    </div>
  )
}
