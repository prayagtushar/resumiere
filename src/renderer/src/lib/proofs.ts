import { useEffect, useMemo, useState } from 'react'
import { proofread } from '../../../shared/resume/onMac'

const STORE = 'rb-proofs-1'
/** Lines that have been read, with what they should say, or null for one that is right. */
const read: Map<string, string | null> = (() => {
  try {
    return new Map(JSON.parse(localStorage.getItem(STORE) ?? '[]'))
  } catch {
    return new Map()
  }
})()

/** Lines it wouldn't have a look at. */
const skipped = new Set<string>()

const keep = (): void => {
  try {
    localStorage.setItem(STORE, JSON.stringify([...read].slice(-600)))
  } catch {
    // They are read again next time.
  }
}

/** Has the model on this Mac read `lines` for mistakes, once the typing stops, and each one only once. `reading` until
 *  it has seen them all. */
export function useProofs(lines: string[], on: boolean): { proofs: ReadonlyMap<string, string | null>; reading: boolean; know(line: string, now: string): void } {
  const [count, setCount] = useState(0)
  const [stuck, setStuck] = useState(false)
  useEffect(() => setStuck(false), [on, lines])
  const left = on && !stuck ? lines.filter((l) => !read.has(l) && !skipped.has(l)) : []
  const next = left.join('\n')
  useEffect(() => {
    if (!next) return
    let live = true
    const t = window.setTimeout(async () => {
      let failed: string[] = []
      /** The model does answer, so it was these lines it wouldn't have. */
      const giveUp = (): void => {
        failed.forEach((l) => skipped.add(l))
        failed = []
      }
      for (const line of next.split('\n')) {
        // An answer that was on its way when the text changed has come in since.
        if (read.has(line)) continue
        try {
          read.set(line, await proofread(window.api.askMac, line))
          giveUp()
        } catch {
          failed.push(line)
          // Turned off or busy, most likely: there is no use in asking twenty times.
          if (failed.length > 2) return live && setStuck(true)
        }
        if (!live) return
        setCount((n) => n + 1)
      }
      giveUp()
      setCount((n) => n + 1)
      keep()
    }, 2000)
    return () => {
      live = false
      window.clearTimeout(t)
    }
    // Every answer makes the list shorter; only another text starts it anew.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lines, on])
  const proofs = useMemo(() => new Map(read), [count, lines])
  /** What a line should say, known without having it read. */
  const know = (line: string, now: string): void => {
    read.delete(line)
    read.set(line, now === line ? null : now)
    keep()
    setCount((n) => n + 1)
  }
  return { proofs, reading: left.length > 0, know }
}
