import { useMemo } from 'react'
import { wordDiff } from '../../../shared/resume/diff'
import { plain } from '../../../shared/resume/onMac'

const NEAR = 5
/** The words next to a change; the rest of the line is only hinted at. */
const near = (text: string, first: boolean, last: boolean): string => {
  const parts = text.split(/(?<=\s)(?=\S)/)
  if (first) return parts.length > NEAR ? `… ${parts.slice(-NEAR).join('')}` : text
  if (last) return parts.length > NEAR ? `${parts.slice(0, NEAR).join('').trimEnd()} …` : text
  return parts.length > 2 * NEAR + 2 ? `${parts.slice(0, NEAR).join('')}… ${parts.slice(-NEAR).join('')}` : text
}

/** A line with what goes and what comes in its place, or with the word in it that looks wrong. */
export function Mended({ was, now, word }: { was: string; now: string; word?: string }) {
  const pieces = useMemo(() => wordDiff(plain(was), plain(now)), [was, now])
  if (word) {
    const text = plain(was)
    const at = Math.max(text.indexOf(word), 0)
    return (
      <>
        {near(text.slice(0, at), true, false)}
        <span className="underline decoration-danger decoration-wavy decoration-from-font underline-offset-2">{word}</span>
        {near(text.slice(at + word.length), false, true)}
      </>
    )
  }
  return pieces.map((w, i) =>
    w.kind === 'same' ? (
      <span key={i}>{near(w.text, i === 0, i === pieces.length - 1)}</span>
    ) : w.kind === 'cut' ? (
      <del key={i} className="diff-cut">
        {w.text}
      </del>
    ) : (
      <ins key={i} className={`diff-new ${pieces[i - 1]?.kind === 'cut' ? 'ml-0.5' : ''}`}>
        {w.text}
      </ins>
    )
  )
}
