import { useRef, useState, type ReactNode } from 'react'

export function SplitPane({ left, right }: { left: ReactNode; right: ReactNode }) {
  const [ratio, setRatio] = useState(0.5)
  const [dragging, setDragging] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  const onPointerDown = (e: React.PointerEvent): void => {
    const el = e.currentTarget as HTMLElement
    el.setPointerCapture(e.pointerId)
    setDragging(true)
    const move = (ev: PointerEvent): void => {
      const r = box.current!.getBoundingClientRect()
      setRatio(Math.min(0.75, Math.max(0.25, (ev.clientX - r.left) / r.width)))
    }
    const up = (): void => {
      setDragging(false)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
  }

  return (
    <div ref={box} className={`flex min-h-0 min-w-0 flex-1 ${dragging ? 'cursor-col-resize select-none' : ''}`}>
      <div style={{ width: `${ratio * 100}%` }} className="min-w-0">
        {left}
      </div>
      <div
        onPointerDown={onPointerDown}
        onDoubleClick={() => setRatio(0.5)}
        title="Drag to resize · double-click to reset"
        className="group relative z-10 -mx-1 w-2 shrink-0 cursor-col-resize"
      >
        <div
          className={`absolute inset-y-0 left-1/2 w-px -translate-x-1/2 transition-all duration-150 ${
            dragging ? 'w-[3px] bg-accent' : 'bg-line group-hover:w-[3px] group-hover:bg-accent/60'
          }`}
        />
      </div>
      <div className={`min-w-0 flex-1 ${dragging ? 'pointer-events-none' : ''}`}>{right}</div>
    </div>
  )
}
