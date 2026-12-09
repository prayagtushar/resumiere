import { useEffect, useRef, useState } from 'react'
import * as pdfjs from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { Minus, Plus, Scan } from 'lucide-react'
import { Spinner } from './ui'
import type { PdfLayout } from '../../../shared/resume/checks'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

interface Props {
  pdf: Uint8Array | null
  docKey?: string
  compiling?: boolean
  failed?: boolean
  onLayout?(layout: PdfLayout): void
}

type Run = { str: string; transform: number[]; height: number }

async function measure(page: pdfjs.PDFPageProxy): Promise<{ lines: number; top: number; bottom: number; height: number; text: string }> {
  const height = page.getViewport({ scale: 1 }).height
  const all = (await page.getTextContent()).items as (Run & { hasEOL?: boolean })[]
  const text = all.map((i) => (i.str ?? '') + (i.hasEOL ? '\n' : '')).join('')
  const items = all.filter((i) => 'str' in i && i.str.trim() !== '') as Run[]
  const baselines = new Set(items.map((i) => Math.round(i.transform[5] / 3)))
  const top = Math.max(0, ...items.map((i) => i.transform[5] + i.height))
  const bottom = items.length ? Math.min(...items.map((i) => i.transform[5])) : height
  return { lines: baselines.size, top, bottom, height, text }
}

const ZOOMS = [0.5, 0.67, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2]

export function PdfPreview({ pdf, docKey, compiling, failed, onLayout }: Props) {
  const onLayoutRef = useRef(onLayout)
  onLayoutRef.current = onLayout
  const scroller = useRef<HTMLDivElement>(null)
  const pages = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [zoom, setZoom] = useState(1)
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
      if (el.clientWidth === 0) return
      t = window.setTimeout(() => setWidth((w) => (Math.abs(w - el.clientWidth) < 2 ? w : el.clientWidth)), first ? 0 : 200)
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
      const fit = Math.min(width - 48, 1100)
      const nodes: HTMLElement[] = []
      let first: Awaited<ReturnType<typeof measure>> | null = null
      let last: Awaited<ReturnType<typeof measure>> | null = null
      const texts: string[] = []
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i)
        const m = i === 1 || i === doc.numPages ? await measure(page) : null
        if (i === 1) first = m
        if (i === doc.numPages) last = m
        texts.push(m ? m.text : (await measure(page)).text)
        const scale = (fit * zoom) / page.getViewport({ scale: 1 }).width
        const vp = page.getViewport({ scale: scale * dpr })
        const canvas = document.createElement('canvas')
        canvas.width = vp.width
        canvas.height = vp.height
        canvas.style.width = `${vp.width / dpr}px`
        canvas.style.height = `${vp.height / dpr}px`
        canvas.className = 'pdf-page mx-auto mb-6 rounded-[2px] bg-white shadow-page'
        await page.render({ canvas, viewport: vp }).promise
        page.cleanup()
        if (cancelled) {
          for (const n of nodes) if (n instanceof HTMLCanvasElement) n.width = n.height = 0
          canvas.width = canvas.height = 0
          return
        }
        if (i > 1) {
          const label = document.createElement('div')
          label.className = 'mx-auto mb-2 w-fit rounded-full bg-warning-soft px-2.5 py-0.5 text-[11px] font-medium text-warning'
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
    const i = ZOOMS.findIndex((z) => z >= zoom - 1e-6)
    const next = ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, (i < 0 ? ZOOMS.length - 1 : i) + dir))]
    setZoom(next)
  }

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
    let acc = 0
    const onWheel = (e: WheelEvent): void => {
      if (!e.ctrlKey) return
      e.preventDefault()
      acc += e.deltaY
      if (Math.abs(acc) < 12) return
      stepRef.current(acc < 0 ? 1 : -1)
      acc = 0
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  return (
    <div className="relative h-full bg-preview t-colors">
      {compiling && (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-0.5 overflow-hidden">
          <div className="progress-bar h-full w-2/5 rounded-full bg-accent" />
        </div>
      )}
      <div ref={scroller} className="h-full overflow-auto py-6 outline-none" data-testid="preview" tabIndex={0} role="region" aria-label="PDF preview">
        <div ref={pages} className={`transition-opacity duration-300 ${ready ? 'opacity-100' : 'opacity-0'}`} />
        {!ready && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-[13px] text-fg-faint">
            {renderError ? (
              <span className="max-w-64 text-center leading-relaxed">The preview couldn't be drawn. Export the PDF to check it, or make another edit to try again.</span>
            ) : failed && !compiling ? (
              <span className="max-w-64 text-center leading-relaxed">No preview yet. Fix the errors on the left and it will appear here.</span>
            ) : (
              <>
                <Spinner size={18} />
                Building your preview…
              </>
            )}
          </div>
        )}
      </div>

      <div className="absolute bottom-4 right-4 flex items-center gap-0.5 rounded-xl border border-line bg-surface/90 p-1 shadow-card backdrop-blur">
        <button className="btn btn-icon h-7 w-7" title="Zoom out" aria-label="Zoom out" onClick={() => step(-1)} disabled={zoom <= ZOOMS[0]}>
          <Minus size={14} />
        </button>
        <button className="btn h-7 min-w-12 justify-center px-1 text-[11.5px] tabular-nums text-fg-muted" title="Fit to width" onClick={() => setZoom(1)}>
          {zoom === 1 ? <Scan size={14} /> : `${Math.round(zoom * 100)}%`}
        </button>
        <button className="btn btn-icon h-7 w-7" title="Zoom in" aria-label="Zoom in" onClick={() => step(1)} disabled={zoom >= ZOOMS[ZOOMS.length - 1]}>
          <Plus size={14} />
        </button>
      </div>
    </div>
  )
}
