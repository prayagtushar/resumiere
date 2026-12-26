import { useCallback, useEffect, useRef, useState } from 'react'
import type { Diagnostic } from '../../../shared/ipc'

export type CompileStatus =
  | { kind: 'idle' }
  | { kind: 'compiling' }
  | { kind: 'ok'; ms: number }
  | { kind: 'error'; ms: number }

/** How long a pause in typing has to be, by how long the page took to draw the last time. */
const pause = (took: number): number => Math.min(1000, Math.max(200, took * 0.5))
/** For someone who types on without one, how far the page may fall behind. */
const behind = (took: number): number => Math.max(1000, took * 3)

/**
 * The PDF of `source`, drawn again as that changes. With `live` the page keeps up with the typing, one drawing after the other.
 * Without it, for LaTeX that is wrong until it is finished, everything waits for a longer pause.
 */
export function useCompile(docId: string | null, source: string, live = true) {
  const [pdf, setPdf] = useState<Uint8Array | null>(null)
  /** The source `pdf` was compiled from, for mapping clicks in it back to lines. */
  const [pdfSource, setPdfSource] = useState('')
  const [diagnostics, setDiagnostics] = useState<Diagnostic[]>([])
  const [status, setStatus] = useState<CompileStatus>({ kind: 'idle' })
  const first = useRef(true)
  const done = useRef<{ docId: string; source: string; ms: number } | null>(null)
  const drawn = useRef(false)
  const took = useRef(0)
  /** When the text got ahead of the page. */
  const ahead = useRef(0)
  const latest = useRef({ docId, source })
  latest.current = { docId, source }
  const running = useRef<{ docId: string; over: Promise<void> } | null>(null)
  /** Starts the compile that waits for a pause in typing, or joins the one that runs. */
  const pending = useRef<(() => Promise<void>) | null>(null)

  useEffect(() => {
    first.current = true
    done.current = null
    drawn.current = false
    setPdf(null)
    setPdfSource('')
  }, [docId])

  useEffect(() => {
    if (docId === null) return setStatus({ kind: 'idle' })
    if (done.current?.docId === docId && done.current.source === source) {
      const ms = done.current.ms
      ahead.current = 0
      setStatus((s) => (s.kind === 'ok' ? s : { kind: 'ok', ms }))
      return
    }
    const compile = async (): Promise<void> => {
      setStatus({ kind: 'compiling' })
      done.current = null
      ahead.current = 0
      let r: Awaited<ReturnType<typeof window.api.compile>> | { status: 'failed'; why: string }
      try {
        r = await window.api.compile(docId, source, live)
      } catch (e) {
        r = { status: 'failed', why: String(e) }
      }
      // Newer text is on its way to the page. Until it gets there, this one is closer than what it shows.
      const older = latest.current.source !== source
      if (latest.current.docId !== docId || r.status === 'cancelled' || (older && (!live || r.status !== 'ok'))) return
      if (r.status === 'failed') {
        setDiagnostics([{ severity: 'error', file: null, line: null, message: `Couldn't run the compiler: ${r.why}` }])
        return setStatus({ kind: 'error', ms: 0 })
      }
      setDiagnostics(r.diagnostics)
      if (r.status === 'ok') {
        took.current = r.durationMs || took.current
        done.current = { docId, source, ms: r.durationMs }
        drawn.current = true
        setPdf(r.pdf)
        setPdfSource(source)
      }
      setStatus({ kind: r.status, ms: r.durationMs })
    }

    let mine: Promise<void> | null = null
    const start = (): Promise<void> => {
      if (!mine) running.current = { docId, over: (mine = compile()) }
      return mine
    }
    let stale = false
    const now = Date.now()
    ahead.current ||= now
    const wait = first.current ? 0 : live ? Math.min(pause(took.current), Math.max(0, ahead.current + behind(took.current) - now)) : 1000
    first.current = false
    const t = setTimeout(async () => {
      // One at a time: the one before is nearly there, and cut off each time the page would stand still.
      if (live && running.current?.docId === docId) await running.current.over
      if (!stale) void start()
    }, wait)
    pending.current = () => {
      clearTimeout(t)
      return start()
    }
    return () => {
      stale = true
      clearTimeout(t)
      pending.current = null
    }
  }, [docId, source, live])

  /** Draws what was typed last, without the pause, and says what the PDF now shows: the latest
   *  text, an older one because the latest has an error, or nothing yet. */
  const finish = useCallback(async (): Promise<'latest' | 'older' | 'none'> => {
    // Typing on while it draws starts another; a few rounds see to that.
    for (let i = 0; i < 5; i++) {
      const p = pending.current
      await p?.()
      if (pending.current === p) break
    }
    return done.current?.source === latest.current.source ? 'latest' : drawn.current ? 'older' : 'none'
  }, [])

  return { pdf, pdfSource, diagnostics, status, finish }
}
