const GROWS = 'textarea.field:not([class*="field-sizing:fixed"])'

/** Keeps text boxes as tall as their text on a macOS whose web engine can't do that itself (`field-sizing` in main.css). */
export function growBoxes(): void {
  if (CSS.supports('field-sizing', 'content')) return
  const due = new Set<HTMLTextAreaElement>()
  const fit = (): void => {
    const boxes = [...due].filter((t) => t.isConnected && t.clientWidth)
    due.clear()
    // What is around them keeps its height meanwhile, or the page would scroll.
    const around = new Map(boxes.map((t) => [t.parentElement!, t.parentElement!.offsetHeight]))
    for (const [e, height] of around) e.style.minHeight = `${height}px`
    for (const t of boxes) t.style.height = '0'
    const heights = boxes.map((t) => t.scrollHeight + t.offsetHeight - t.clientHeight)
    boxes.forEach((t, i) => (t.style.height = `${heights[i]}px`))
    for (const e of around.keys()) e.style.minHeight = ''
  }
  const later = (t: HTMLTextAreaElement): void => {
    if (!t.matches(GROWS)) return
    if (!due.size) queueMicrotask(fit)
    due.add(t)
  }

  // Typed in, or filled in by the app (undo, a suggestion).
  window.addEventListener('input', (e) => e.target instanceof HTMLTextAreaElement && later(e.target), true)
  const value = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!
  Object.defineProperty(HTMLTextAreaElement.prototype, 'value', {
    ...value,
    set(this: HTMLTextAreaElement, text: string) {
      value.set!.call(this, text)
      later(this)
    }
  })
  // New on the page, or wider or narrower than it was.
  const widths = new WeakMap<Element, number>()
  const resized = new ResizeObserver((entries) => {
    for (const { target, contentRect } of entries) {
      if (widths.get(target) !== contentRect.width) due.add(target as HTMLTextAreaElement)
      widths.set(target, contentRect.width)
    }
    if (due.size) requestAnimationFrame(fit)
  })
  new MutationObserver((changes) => {
    for (const { addedNodes } of changes)
      for (const node of addedNodes)
        if (node instanceof Element)
          for (const t of node.matches(GROWS) ? [node] : node.querySelectorAll(GROWS)) {
            due.add(t as HTMLTextAreaElement)
            resized.observe(t)
          }
    if (due.size) fit()
  }).observe(document, { childList: true, subtree: true })
}
