import { useEffect, useRef, useState } from 'react'
import type { Diagnostic } from '../../../shared/ipc'

export type CompileStatus =
  | { kind: 'idle' }
  | { kind: 'compiling' }
  | { kind: 'ok'; ms: number }
  | { kind: 'error'; ms: number }

export function useCompile(docId: string, source: string, delayMs = 1000) {
  const [pdf, setPdf] = useState<Uint8Array | null>(null)
  const [diagnostics, setDiagnostics] = useState<Diagnostic[]>([])
  const [status, setStatus] = useState<CompileStatus>({ kind: 'idle' })
  const first = useRef(true)

  useEffect(() => {
    first.current = true
    setPdf(null)
  }, [docId])

  useEffect(() => {
    let stale = false
    const delay = first.current ? 0 : delayMs
    first.current = false
    const t = setTimeout(async () => {
      setStatus({ kind: 'compiling' })
      const r = await window.api.compile(docId, source)
      if (stale || r.status === 'cancelled') return
      setDiagnostics(r.diagnostics)
      if (r.status === 'ok') {
        setPdf(r.pdf)
        setStatus({ kind: 'ok', ms: r.durationMs })
      } else {
        setStatus({ kind: 'error', ms: r.durationMs })
      }
    }, delay)
    return () => {
      stale = true
      clearTimeout(t)
    }
  }, [docId, source, delayMs])

  return { pdf, diagnostics, status }
}
