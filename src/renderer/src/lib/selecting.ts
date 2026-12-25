/** Lets a selection start only in text that is meant to be selected. ⌘A with no field in use, or a drag
 *  from an empty spot, would otherwise mark every label and heading on the page. */
export function guardSelection(): void {
  document.addEventListener('selectstart', (e) => {
    const at = e.target instanceof Element ? e.target : (e.target as Node | null)?.parentElement
    if (!at || at.closest('input, textarea, [contenteditable]')) return
    const style = getComputedStyle(at) as CSSStyleDeclaration & { webkitUserSelect?: string }
    if ((style.webkitUserSelect || style.userSelect) === 'none') e.preventDefault()
  })
}
