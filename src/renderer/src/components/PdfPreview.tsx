import { useEffect, useRef, useState } from 'react'
import * as pdfjs from '../lib/pdfjs'
import { Minus, Plus } from 'lucide-react'
import { Spinner } from './ui'
import { SMALL_OVERFLOW_LINES, type PdfLayout } from '../../../shared/resume/checks'
import { pdfItemsText } from '../../../shared/resume/importer'
import { pointerWords, type SyncSpot, type TextRun } from '../../../shared/resume/synctex'

/** A double-click in the PDF: page (1-based), point in PDF points from the
 *  page's top-left corner, and the text printed there. */
export interface PdfClick {
  page: number
  x: number
  y: number
  clicked: string
}

export interface PreviewHandle {
  /** Text runs of every page, for finding where a line was printed. */
  runs(): TextRun[][]
  /** Scrolls to a spot and flashes a highlight over it. */
  show(spot: Omit<SyncSpot, 'exact'>): void
  /** Brings a spot into view, and leaves the page alone when it already is. */
  follow(spot: Omit<SyncSpot, 'exact'>): void
}

interface Props {
  pdf: Uint8Array | null
  onLocate?(click: PdfClick): void
  handleRef?: React.MutableRefObject<PreviewHandle | null>
  docKey?: string
  compiling?: boolean
  /** Shown in the bar under the page, beside the zoom buttons. */
  info?: React.ReactNode
  /** Nothing is filled in yet: say what the white page is for. */
  empty?: boolean
  failed?: boolean
  /** On Windows: this LaTeX is not drawn until its owner says yes. */
  unasked?: boolean
  onLayout?(layout: PdfLayout): void
}

type Run = { str: string; transform: number[]; height: number }

type Measured = { lines: number; top: number; bottom: number; height: number; text: string; runs: TextRun[] }

async function measure(page: pdfjs.PDFPageProxy): Promise<Measured> {
  const height = page.getViewport({ scale: 1 }).height
  const all = (await page.getTextContent()).items as (Run & { hasEOL?: boolean; width: number })[]
  const runs = all
    .filter((i) => 'str' in i && i.str.trim() !== '')
    .map((i) => ({ str: i.str, x: i.transform[4], y: height - i.transform[5] - i.height, w: i.width, h: i.height }))
  // As import and parsers read it: a tab where a line jumps across the page.
  const text = pdfItemsText(all)
  // Not the page number at the foot, which sits lower than any text (see templates/index.ts).
  const items = all.filter((i) => 'str' in i && i.str.trim() !== '' && i.transform[5] > 21) as Run[]
  const baselines = new Set(items.map((i) => Math.round(i.transform[5] / 3)))
  const top = Math.max(0, ...items.map((i) => i.transform[5] + i.height))
  const bottom = items.length ? Math.min(...items.map((i) => i.transform[5])) : height
  return { lines: baselines.size, top, bottom, height, text, runs }
}

const ZOOMS = [0.5, 0.67, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2]

export function PdfPreview({ pdf, docKey, compiling, info, failed, unasked, empty, onLayout, onLocate, handleRef }: Props) {
  const onLayoutRef = useRef(onLayout)
  onLayoutRef.current = onLayout
  /** Per rendered page: its canvas, size in points and text runs. */
  const shown = useRef<{ canvas: HTMLCanvasElement; w: number; h: number; runs: TextRun[] }[]>([])
  const scroller = useRef<HTMLDivElement>(null)
  const pages = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [zoom, setZoom] = useState(1)
  /** The zoom while two fingers are on the trackpad. The page is stretched to it, and drawn anew once they lift. */
  const [held, setHeld] = useState<number | null>(null)
  /** The width of a page at 100%. */
  const fit = Math.min(width - 48, 1100)
  const now = useRef({ zoom, fit })
  now.current = { zoom, fit }
  const [ready, setReady] = useState(false)
  const [renderError, setRenderError] = useState(false)
  const resetScroll = useRef(false)

  useEffect(() => {
    resetScroll.current = true
  }, [docKey])

  useEffect(() => {
    const el = scroller.current!
    let t = 0
    let first = true
    const ro = new ResizeObserver(() => {
      clearTimeout(t)
      if (el.offsetWidth === 0) return
      t = window.setTimeout(() => setWidth((w) => (Math.abs(w - el.offsetWidth) < 2 ? w : el.offsetWidth)), first ? 0 : 200)
      first = false
    })
    ro.observe(el)
    return () => {
      clearTimeout(t)
      ro.disconnect()
    }
  }, [])

  useEffect(() => {
    if (pdf || !pages.current) return
    for (const c of pages.current.querySelectorAll('canvas')) c.width = c.height = 0
    pages.current.replaceChildren()
    setReady(false)
  }, [pdf])

  useEffect(() => {
    if (!pdf || width === 0) return
    let cancelled = false
    const task = pdfjs.getDocument({ data: pdf.slice() })

    ;(async () => {
      const doc = await task.promise
      const dpr = window.devicePixelRatio || 1
      const nodes: HTMLElement[] = []
      let first: Measured | null = null
      let last: Measured | null = null
      const texts: string[] = []
      const info: typeof shown.current = []
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i)
        const m = await measure(page)
        if (i === 1) first = m
        if (i === doc.numPages) last = m
        texts.push(m.text)
        const scale = (fit * zoom) / page.getViewport({ scale: 1 }).width
        const vp = page.getViewport({ scale: scale * dpr })
        const canvas = document.createElement('canvas')
        canvas.width = vp.width
        canvas.height = vp.height
        canvas.style.width = `${vp.width / dpr}px`
        canvas.style.height = `${vp.height / dpr}px`
        canvas.className = 'pdf-page mx-auto mb-6 rounded-[2px] bg-white shadow-page'
        await page.render({ canvas, viewport: vp }).promise
        const size = page.getViewport({ scale: 1 })
        info.push({ canvas, w: size.width, h: size.height, runs: m.runs })
        page.cleanup()
        if (cancelled) {
          for (const n of nodes) if (n instanceof HTMLCanvasElement) n.width = n.height = 0
          canvas.width = canvas.height = 0
          return
        }
        if (i > 1) {
          const label = document.createElement('div')
          const spill = doc.numPages === 2 && m.lines <= SMALL_OVERFLOW_LINES
          label.className = `mx-auto mb-2 w-fit rounded-full px-2.5 py-0.5 text-[11px] font-medium ${spill ? 'bg-warning-soft text-warning' : 'text-fg-muted'}`
          label.textContent = `Page ${i} of ${doc.numPages}`
          label.dataset.overflowLabel = String(i)
          nodes.push(label)
        }
        nodes.push(canvas)
      }
      if (cancelled) return
      if (first && last) {
        const usableBottom = first.height - first.top
        const usable = Math.max(1, (doc.numPages === 1 ? first.top : last.height - usableBottom) - usableBottom)
        const fill = Math.min(1, Math.max(0, ((doc.numPages === 1 ? first.top : last.height - usableBottom) - last.bottom) / usable))
        onLayoutRef.current?.({ pages: doc.numPages, lastPageLines: last.lines, lastPageFill: fill, text: texts.join('\n\f\n') })
      }
      if (cancelled) return
      const el = scroller.current!
      const top = resetScroll.current ? 0 : el.scrollTop
      resetScroll.current = false
      for (const c of pages.current!.querySelectorAll('canvas')) {
        c.width = 0
        c.height = 0
      }
      setRenderError(false)
      pages.current!.replaceChildren(...nodes)
      shown.current = info
      el.scrollTop = top
      setReady(true)
    })()
      .catch((err) => {
        if (cancelled) return
        console.error('pdf render failed', err)
        setRenderError(true)
      })
      .finally(() => void task.destroy())

    return () => {
      cancelled = true
    }
  }, [pdf, width, zoom])

  const step = (dir: 1 | -1): void => {
    const next = dir > 0 ? ZOOMS.find((z) => z > zoom + 1e-6) : ZOOMS.filter((z) => z < zoom - 1e-6).at(-1)
    if (next) setZoom(next)
  }

  const onLocateRef = useRef(onLocate)
  onLocateRef.current = onLocate

  const onDoubleClick = (e: React.MouseEvent): void => {
    const target = shown.current.findIndex((p) => p.canvas === e.target)
    if (target < 0 || !onLocateRef.current) return
    const p = shown.current[target]
    const rect = p.canvas.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * p.w
    const y = ((e.clientY - rect.top) / rect.height) * p.h
    // The text under the pointer, or the nearest run on that line.
    const row = p.runs.filter((r) => y >= r.y - 2 && y <= r.y + r.h + 2)
    const hit = row.find((r) => x >= r.x - 1 && x <= r.x + r.w + 1) ?? row.sort((a, b) => Math.abs(a.x + a.w / 2 - x) - Math.abs(b.x + b.w / 2 - x))[0]
    onLocateRef.current({ page: target + 1, x, y, clicked: hit ? pointerWords(hit.str, hit.w ? (x - hit.x) / hit.w : 0) : '' })
  }

  useEffect(() => {
    if (!handleRef) return
    /** How far down the visible part of the preview a spot is. */
    const offset = (spot: Omit<SyncSpot, 'exact'>, p: (typeof shown.current)[number], el: HTMLElement): number =>
      p.canvas.getBoundingClientRect().top - el.getBoundingClientRect().top + spot.y * (p.canvas.clientWidth / p.w)
    const scrollTo = (spot: Omit<SyncSpot, 'exact'>, p: (typeof shown.current)[number], el: HTMLElement): void => {
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      el.scrollTo({ top: Math.max(0, el.scrollTop + offset(spot, p, el) - el.clientHeight / 3), behavior: calm ? 'auto' : 'smooth' })
    }
    handleRef.current = {
      runs: () => shown.current.map((p) => p.runs),
      follow(spot) {
        const p = shown.current[spot.page - 1]
        const el = scroller.current
        if (!p || !el) return
        const y = offset(spot, p, el)
        // The bar with the page count covers the last strip.
        if (y < 0 || y + spot.h * (p.canvas.clientWidth / p.w) > el.clientHeight - 60) scrollTo(spot, p, el)
      },
      show(spot) {
        const p = shown.current[spot.page - 1]
        const el = scroller.current
        if (!p || !el || !pages.current) return
        const scale = p.canvas.clientWidth / p.w
        const pad = 2
        const mark = document.createElement('div')
        mark.className = 'sync-mark'
        mark.setAttribute('aria-hidden', 'true')
        Object.assign(mark.style, {
          left: `${p.canvas.offsetLeft + (spot.x - pad) * scale}px`,
          top: `${p.canvas.offsetTop + (spot.y - pad) * scale}px`,
          width: `${(spot.w + pad * 2) * scale}px`,
          height: `${(spot.h + pad * 2) * scale}px`
        })
        pages.current.querySelectorAll('.sync-mark').forEach((m) => m.remove())
        pages.current.appendChild(mark)
        window.setTimeout(() => mark.remove(), 1800)
        scrollTo(spot, p, el)
      }
    }
  }, [handleRef])

  const stepRef = useRef(step)
  stepRef.current = step
  useEffect(() => {
    const onZoom = (e: Event): void => {
      const d = (e as CustomEvent<number>).detail
      if (d === 0) setZoom(1)
      else stepRef.current(d > 0 ? 1 : -1)
    }
    window.addEventListener('rb-zoom', onZoom)
    return () => window.removeEventListener('rb-zoom', onZoom)
  }, [])
  useEffect(() => {
    const el = scroller.current!
    let from = 1
    let live: number | null = null
    let settle = 0
    /** Stretches the pages; what is under the fingers stays under them. */
    const hold = (to: number, x: number, y: number): void => {
      const far = (p: { canvas: HTMLElement }): number => {
        const r = p.canvas.getBoundingClientRect()
        return Math.max(r.top - y, y - r.bottom, 0)
      }
      const page = [...shown.current].sort((a, b) => far(a) - far(b))[0]?.canvas
      if (!page) return
      live = Math.min(ZOOMS[ZOOMS.length - 1], Math.max(ZOOMS[0], to))
      const was = page.getBoundingClientRect()
      for (const { canvas, w, h } of shown.current) {
        canvas.style.width = `${now.current.fit * live}px`
        canvas.style.height = `${(now.current.fit * live * h) / w}px`
      }
      const is = page.getBoundingClientRect()
      el.scrollLeft += is.left + ((x - was.left) / was.width) * is.width - x
      el.scrollTop += is.top + ((y - was.top) / was.height) * is.height - y
      setHeld(live)
    }
    const letGo = (): void => {
      // Close to 100% means 100%: the page as wide as its half of the window.
      if (live !== null) setZoom(Math.abs(live - 1) < 0.04 ? 1 : live)
      live = null
      setHeld(null)
    }
    // How WebKit tells of a pinch; not every version of TypeScript has a name for it.
    type Pinch = MouseEvent & { scale: number }
    const start = (e: Event): void => {
      e.preventDefault()
      from = now.current.zoom
    }
    const change = (e: Event): void => {
      e.preventDefault()
      const { scale, clientX, clientY } = e as Pinch
      hold(from * scale, clientX, clientY)
    }
    // And how others do, or a wheel turned with ⌃ held.
    const onWheel = (e: WheelEvent): void => {
      if (!e.ctrlKey) return
      e.preventDefault()
      hold((live ?? now.current.zoom) * Math.exp(-Math.max(-25, Math.min(25, e.deltaY)) / 100), e.clientX, e.clientY)
      window.clearTimeout(settle)
      settle = window.setTimeout(letGo, 200)
    }
    el.addEventListener('gesturestart', start, { passive: false })
    el.addEventListener('gesturechange', change, { passive: false })
    el.addEventListener('gestureend', letGo)
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      window.clearTimeout(settle)
      el.removeEventListener('gesturestart', start)
      el.removeEventListener('gesturechange', change)
      el.removeEventListener('gestureend', letGo)
      el.removeEventListener('wheel', onWheel)
    }
  }, [])

  return (
    <div className="relative h-full bg-preview t-colors">
      {compiling && (
        // Most are done before there is anything to say about it.
        <div className="anim-late pointer-events-none absolute inset-x-0 top-0 z-10 h-0.5 overflow-hidden">
          <div className="progress-bar h-full w-2/5 rounded-full bg-accent" />
        </div>
      )}
      {/* The scroll bar always has its place, or the page would be drawn twice when zooming makes it appear. */}
      <div ref={scroller} className="h-full overflow-x-auto overflow-y-scroll pb-16 pl-2.5 pt-6 outline-none" data-testid="preview" tabIndex={0} role="region" aria-label="PDF preview">
        <div
          ref={pages}
          onDoubleClick={onDoubleClick}
          className={`relative transition-opacity duration-150 ${ready ? 'opacity-100' : 'opacity-0'}`}
        />
        {ready && empty && (
          // On the paper, which is white in both themes.
          <p className="pointer-events-none absolute inset-x-0 top-[22%] mx-auto max-w-56 text-balance text-center text-[13px] leading-relaxed text-neutral-500">Your resume appears here as you type.</p>
        )}
        {!ready && (
          <div className="anim-late absolute inset-0 flex flex-col items-center justify-center gap-3 text-[13px] text-fg-faint" style={{ animationDelay: '250ms' }}>
            {unasked ? (
              <span className="max-w-64 text-center leading-relaxed">Waiting for your yes before this LaTeX is drawn.</span>
            ) : renderError ? (
              <span className="max-w-64 text-center leading-relaxed">The preview couldn’t be drawn. Export the PDF to check it, or make another edit to try again.</span>
            ) : failed && !compiling ? (
              <span className="max-w-64 text-center leading-relaxed">No preview yet. Fix the errors on the left and it will show up here.</span>
            ) : (
              <>
                <Spinner size={18} />
                Building your preview…
              </>
            )}
          </div>
        )}
      </div>

      <div className="absolute bottom-4 left-1/2 flex max-w-[calc(100%-24px)] -translate-x-1/2 items-center gap-0.5 rounded-xl border border-line bg-surface p-1 shadow-card">
        {info && (
          <>
            <div className="flex min-w-0 items-center px-2 text-[12px]">{info}</div>
            <span className="mx-1 h-4 w-px bg-line" />
          </>
        )}
        <button className="btn btn-icon h-7 w-7" title="Zoom out" aria-label="Zoom out" onClick={() => step(-1)} disabled={zoom <= ZOOMS[0]}>
          <Minus size={14} />
        </button>
        <button className="btn h-7 min-w-12 justify-center px-1 text-[11.5px] tabular-nums text-fg-muted" title="Fit to width" onClick={() => setZoom(1)}>
          {Math.round((held ?? zoom) * 100)}%
        </button>
        <button className="btn btn-icon h-7 w-7" title="Zoom in" aria-label="Zoom in" onClick={() => step(1)} disabled={zoom >= ZOOMS[ZOOMS.length - 1]}>
          <Plus size={14} />
        </button>
      </div>
    </div>
  )
}
