/**
 * Undo changes text from outside the box you are in, which would drop the caret at the end of it. This notes what every
 * box says first, then puts the caret where the text changed. Rows of a list come and go with it, so what changed is
 * found by what the boxes say, one after the other.
 */
type Box = HTMLInputElement | HTMLTextAreaElement

const boxes = (root: ParentNode): Box[] => Array.from(root.querySelectorAll<Box>('input.field, textarea.field, input.title-field'))

type Row = { [at: number]: unknown; length: number }
const sameStart = (a: Row, b: Row): number => {
  let n = 0
  while (n < a.length && n < b.length && a[n] === b[n]) n++
  return n
}
const sameEnd = (a: Row, b: Row, max = Math.min(a.length, b.length)): number => {
  let n = 0
  while (n < max && a[a.length - 1 - n] === b[b.length - 1 - n]) n++
  return n
}

/** Where `now` stops differing from `was`, counting from the end. */
export const changedAt = (was: string, now: string): number => Math.max(now.length - sameEnd(was, now), sameStart(was, now))

/** The box to go on in, by its number, and the caret in it. Null when nothing needs to move. */
export function goOn(was: string[], now: string[], here: number, caret: number): [number, number] | null {
  const from = sameStart(was, now)
  const rest = sameEnd(was, now, Math.min(was.length, now.length) - from)
  const [gone, come] = [was.length - rest - from, now.length - rest - from]
  if (!gone && !come) return null
  const last = from + come - 1
  if (gone === come) {
    // What was being written in has another place now: go with it.
    const text = was[here]
    const to = gone > 1 && text?.trim() && now[here] !== text ? now.indexOf(text, from) : -1
    if (to >= from && to <= last) return [to, caret]
    const at = here >= from && here <= last && now[here] !== text ? here : from
    return [at, changedAt(was[at], now[at])]
  }
  // Rows are back, or a text is in two again: to the end of what came, and to the top of a whole card.
  if (come > gone) return !gone && come > 1 ? [from, now[from].length] : [last, now[last].length - (gone ? sameEnd(was[from + gone - 1], now[last]) : 0)]
  // Rows went away: to where they had been taken from.
  if (come) return [from, sameStart(was[from], now[from])]
  if (here < from || here >= from + gone) return null
  return from ? [from - 1, now[from - 1].length] : [0, 0]
}

export function keepCaret(root: ParentNode, change: () => void): void {
  const before = boxes(root)
  const was = before.map((el) => el.value)
  const focused = document.activeElement as Box | null
  const caret = focused?.selectionStart ?? 0
  change()
  const after = boxes(root)
  const to = goOn(was, after.map((el) => el.value), before.indexOf(focused!), caret)
  if (!to) return
  const hidden = (n: number): boolean => !!after[n]?.closest('[hidden], [inert]')
  // Not on screen (another pane, a folded card): leave the focus alone, or if it is gone, go to what comes before.
  let n = to[0]
  while (hidden(n) && focused && !focused.isConnected) n--
  const el = after[n]
  if (!el || hidden(n)) return
  const at = n === to[0] ? to[1] : el.value.length
  el.focus({ preventScroll: true })
  el.setSelectionRange(at, at)
  el.scrollIntoView({ block: 'nearest' })
}
