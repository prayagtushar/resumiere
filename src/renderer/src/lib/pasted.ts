const BLOCK = /^(?:P|DIV|LI|H[1-6]|TR|UL|OL|DL|DT|DD|TABLE|SECTION|ARTICLE|HEADER|FOOTER|BLOCKQUOTE|PRE|HR)$/
const SILENT = /^(?:STYLE|SCRIPT|TITLE|META|LINK)$/
const AS_TYPED = 'pre, [style*="white-space: pre"], [style*="white-space:pre"]'
/** Links that say nothing but where they go. */
const LABEL = /^(?:linked ?in|git ?hub|git ?lab|portfolio|web ?site|behance|dribbble)$/i

/** Only read out by screen readers. LinkedIn repeats every line this way. */
const unseen = (e: HTMLElement): boolean =>
  /\b(?:visually-hidden|sr-only)\b/.test(e.className) || e.style?.display === 'none' || (e.style?.position === 'absolute' && e.style.width === '1px')

/** The text of something copied from a web page, Google Docs or Word: a line for each of its blocks, and a
 *  bullet before each item of a list, which plain text leaves out. Browsers copy the page's styles along,
 *  so what only looks like a block counts as one. */
export function textOf(html: string): string {
  const read = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return node.nodeValue!.replace(node.parentElement?.closest(AS_TYPED) ? /[^\S\n\t]+/g : /\s+/g, ' ')
    if (node.nodeType !== Node.ELEMENT_NODE) return ''
    const e = node as HTMLElement
    if (SILENT.test(e.nodeName) || unseen(e)) return ''
    if (e.nodeName === 'BR') return '\n'
    if (/Apple-tab-span/.test(e.className) || /mso-tab-count/.test(e.getAttribute('style') ?? '')) return '\t'
    const href = e.nodeName === 'A' ? (e.getAttribute('href') ?? '') : ''
    if (/^https?:/i.test(href) && LABEL.test(e.textContent!.trim())) return href
    const { display = '', flexDirection = '' } = e.style ?? {}
    const row = /flex/.test(display) && !/column/.test(flexDirection)
    const inside = Array.from(e.childNodes, read).join(row ? '\t' : /flex|grid/.test(display) ? '\n' : '')
    // Cells side by side stay on one line, unless a whole column of a resume is in there.
    if (/^T[DH]$/.test(e.nodeName)) return inside.trim().includes('\n') ? `\n${inside}\n` : `${inside.trim()}\t`
    if (e.nodeName === 'LI') {
      const lines = inside.split('\n').map((l) => l.trim()).filter(Boolean)
      const own = lines.findIndex((l) => !l.startsWith('• '))
      // An item of several lines is a card on a page, not a bullet.
      if (own >= 0 && lines.filter((l) => !l.startsWith('• ')).length === 1) lines[own] = `• ${lines[own]}`
      return `\n${lines.join('\n')}\n`
    }
    return BLOCK.test(e.nodeName) || /^(?:block|flex|grid|list-item|table|table-row)$/.test(display) ? `\n${inside}\n` : inside
  }
  return read(new DOMParser().parseFromString(html, 'text/html').body)
    .split('\n')
    .map((l) => l.replace(/ *\t[ \t]*/g, '\t').trim())
    .filter(Boolean)
    .join('\n')
}
