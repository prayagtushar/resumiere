/** The app runs on a Mac unless the web view says it is Windows. Tests run as a Mac. */
export const WIN = typeof navigator !== 'undefined' && /Windows/.test(navigator.userAgent)
export const MAC = !WIN

type Keys = { metaKey: boolean; ctrlKey: boolean; altKey: boolean }
/** The key for commands: ⌘ on a Mac, Ctrl on Windows. */
export const cmd = (e: Keys): boolean => (MAC ? e.metaKey : e.ctrlKey)
/** The other of the two, which no command of ours takes alone. */
export const notCmd = (e: Keys): boolean => (MAC ? e.ctrlKey : e.metaKey)
/** The second key of a command with two: ⌃ beside ⌘ on a Mac, Alt beside Ctrl on Windows. */
export const cmd2 = (e: Keys): boolean => (MAC ? e.ctrlKey : e.altKey)

/** "⇧⌘Z" as a Windows keyboard has it: "Ctrl+Shift+Z". Text without such signs comes back as it is. */
export function winKeys(text: string): string {
  if (!/[⌃⌥⇧⌘⌫⌦↩]/.test(text)) return text
  return text
    .replace(/[⌃⌥⇧⌘]+/g, (m) => {
      const ctrl = m.includes('⌘') || m.includes('⌃')
      const alt = m.includes('⌥') || (m.includes('⌘') && m.includes('⌃'))
      return `${ctrl ? 'Ctrl+' : ''}${alt ? 'Alt+' : ''}${m.includes('⇧') ? 'Shift+' : ''}`
    })
    .replace(/⌫/g, 'Backspace')
    .replace(/⌦/g, 'Delete')
    .replace(/↩/g, 'Enter')
}

/** What the app says about the Mac around it, said for Windows. Whole phrases only, so a resume that names
 *  macOS as a skill, or a file called "Mac support", keeps its words. */
const WORDS: [RegExp, string][] = [
  [/\bShow in Finder\b/g, 'Show in Explorer'],
  [/\b(in|from|or in) Finder\b/g, '$1 Explorer'],
  [/\bFinder (opens|shows)\b/g, 'Explorer $1'],
  [/\b(to|the) Trash\b/g, '$1 Recycle Bin'],
  [/\b(your|this|another|the) Mac\b/g, '$1 PC'],
  [/\bMac fonts\b/g, 'Windows fonts'],
  [/\byour macOS setting\b/g, 'your Windows setting'],
  [/\bin Terminal\b/g, 'in a command window'],
  [/\bby mail, message or AirDrop\b/g, 'by mail or message'],
  [/^Quick Look$/g, 'Open']
]
export function winWords(text: string): string {
  if (!/Finder|Trash|Mac|Terminal|AirDrop|Quick Look/.test(text)) return winKeys(text)
  return winKeys(WORDS.reduce((s, [from, to]) => s.replace(from, to), text))
}

const OWN = '[contenteditable], .cm-editor, .pdf-page, textarea, input'
const NAMES = ['title', 'aria-label', 'placeholder', 'aria-keyshortcuts']

/** On Windows every shortcut on the page is shown with that keyboard's names, and Finder and the Trash by
 *  theirs there, also in what is added later.
 *  What somebody wrote is left alone. */
export function nameKeys(root: HTMLElement = document.body): void {
  if (!WIN) return
  const fix = (node: Node): void => {
    if (node.nodeType === Node.TEXT_NODE) {
      const was = node.nodeValue ?? ''
      const now = winWords(was)
      if (now !== was && !node.parentElement?.closest(OWN)) node.nodeValue = now
      return
    }
    if (!(node instanceof HTMLElement) || node.matches('.cm-editor, .pdf-page')) return
    for (const name of NAMES) {
      const was = node.getAttribute(name)
      if (was && winWords(was) !== was) node.setAttribute(name, winWords(was))
    }
    node.childNodes.forEach(fix)
  }
  fix(root)
  new MutationObserver((all) => {
    for (const m of all) {
      if (m.type === 'childList') m.addedNodes.forEach(fix)
      else fix(m.type === 'attributes' ? m.target : m.target)
    }
  }).observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: NAMES })
}
