/**
 * Undo changes text from outside the box you are in, which would drop the
 * caret at the end of it. This notes every box's text first, then puts the
 * caret where the text changed, moving to that box if it is another one.
 */
type Box = HTMLInputElement | HTMLTextAreaElement

const boxes = (root: ParentNode): Box[] => [...root.querySelectorAll<Box>('input.field, textarea.field, input.title-field')]

/** Where `now` stops differing from `was`, counting from the end. */
export function changedAt(was: string, now: string): number {
  let tail = 0
  while (tail < was.length && tail < now.length && was[was.length - 1 - tail] === now[now.length - 1 - tail]) tail++
  let head = 0
  while (head < was.length && head < now.length && was[head] === now[head]) head++
  return Math.max(now.length - tail, Math.min(head, now.length))
}

export function keepCaret(root: ParentNode, change: () => void): void {
  const before = new Map(boxes(root).map((el) => [el, el.value]))
  const focused = document.activeElement
  change()
  const after = boxes(root)
  const changed = after.filter((el) => before.has(el) && before.get(el) !== el.value)
  const added = after.filter((el) => !before.has(el))
  const el = changed.find((x) => x === focused) ?? changed[0] ?? added[0]
  if (!el) return
  // Not on screen (another pane, a folded card): leave the focus alone.
  if (el.closest('[hidden], [inert]')) return
  const at = before.has(el) ? changedAt(before.get(el)!, el.value) : el.value.length
  el.focus({ preventScroll: true })
  el.setSelectionRange(at, at)
  el.scrollIntoView({ block: 'nearest' })
}
