/** Puts words into a box as if they had been pasted there, so that the box does with them what it does then. */
export function typeInto(box: HTMLTextAreaElement, words: string): void {
  const [before, after] = [box.value.slice(0, box.selectionStart), box.value.slice(box.selectionEnd)]
  // Next to what is there already, on lines of their own.
  const text = `${/\S$/.test(before) ? '\n' : ''}${words}${/^\S/.test(after) ? '\n' : ''}`
  if (document.activeElement === box) {
    // Moving the caret ends what was typed before, or ⌘Z would take that out as well.
    const [from, to] = [box.selectionStart, box.selectionEnd]
    box.setSelectionRange(0, 0)
    box.setSelectionRange(from, to)
    // It only works where the caret is.
    if (document.execCommand?.('insertText', false, text)) return
  }
  // Not `box.value =`, which React takes for its own doing.
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(box, before + text + after)
  box.setSelectionRange(before.length + text.length, before.length + text.length)
  box.dispatchEvent(new Event('input', { bubbles: true }))
}
