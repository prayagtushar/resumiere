import { useCallback, useEffect, useRef, useState } from 'react'
import type { Diagnostic } from '../../../shared/ipc'

export type CompileStatus =
  | { kind: 'idle' }
  | { kind: 'compiling' }
  | { kind: 'ok'; ms: number }
  | { kind: 'error'; ms: number }

/** Compiles `source` a moment after it changes. A null `docId` means nothing is open. */
export function useCompile(docId: string | null, source: string, delayMs = 1000) {
  const [pdf, setPdf] = useState<Uint8Array | null>(null)
  /** The source `pdf` was compiled from, for mapping clicks in it back to lines. */
  const [pdfSource, setPdfSource] = useState('')
  const [diagnostics, setDiagnostics] = useState<Diagnostic[]>([])
  const [status, setStatus] = useState<CompileStatus>({ kind: 'idle' })
  const first = useRef(true)
  const done = useRef<{ docId: string; source: string; ms: number } | null>(null)
  const drawn = useRef(false)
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
    let stale = false
    const delay = first.current ? 0 : delayMs
    first.current = false
    if (done.current?.docId === docId && done.current.source === source) {
      const ms = done.current.ms
      setStatus((s) => (s.kind === 'ok' ? s : { kind: 'ok', ms }))
      return
    }
    const compile = async (): Promise<void> => {
      setStatus({ kind: 'compiling' })
      done.current = null
      let r: Awaited<ReturnType<typeof window.api.compile>>
      try {
        r = await window.api.compile(docId, source)
      } catch (e) {
        if (stale) return
        setDiagnostics([{ severity: 'error', file: null, line: null, message: `Couldn't run the compiler: ${String(e)}` }])
        setStatus({ kind: 'error', ms: 0 })
        return
      }
      if (stale || r.status === 'cancelled') return
      setDiagnostics(r.diagnostics)
      if (r.status === 'ok') {
        done.current = { docId, source, ms: r.durationMs }
        drawn.current = true
        setPdf(r.pdf)
        setPdfSource(source)
        setStatus({ kind: 'ok', ms: r.durationMs })
      } else {
        done.current = null
        setStatus({ kind: 'error', ms: r.durationMs })
      }
    }
    let running: Promise<void> | null = null
    const start = (): Promise<void> => (running ??= compile())
    const t = setTimeout(() => void start(), delay)
    pending.current = () => {
      clearTimeout(t)
      return start()
    }
    return () => {
      stale = true
      clearTimeout(t)
      pending.current = null
    }
  }, [docId, source, delayMs])

  /** Draws what was typed last, without the pause, and says what the PDF now shows: the latest
   *  text, an older one because the latest has an error, or nothing yet. */
  const finish = useCallback(async (): Promise<'latest' | 'older' | 'none'> => {
    // Typing on while it draws starts another; a few rounds see to that.
    for (let i = 0; i < 5; i++) {
      const p = pending.current
      await p?.()
      if (pending.current === p) break
    }
    return done.current ? 'latest' : drawn.current ? 'older' : 'none'
  }, [])

  return { pdf, pdfSource, diagnostics, status, finish }
}
