import type { ReactNode } from 'react'
import { letterGaps } from '../../../shared/resume/letter'

/** What is left for them to fill in stands out: it is easily pasted along. */
export function withGaps(text: string): ReactNode[] {
  const out: ReactNode[] = []
  let at = 0
  for (const g of letterGaps(text)) {
    out.push(text.slice(at, g.at), <mark key={g.at} className="rounded bg-warning-soft text-warning">{g.text}</mark>)
    at = g.at + g.text.length
  }
  return [...out, text.slice(at)]
}
