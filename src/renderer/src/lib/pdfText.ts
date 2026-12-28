import { pdfLinks, pdfResumeText, type PdfItem, type PdfLink } from '../../../shared/resume/importer'
import { seenItems } from '../../../shared/resume/seen'
import type { PageSetup } from '../../../shared/resume/types'

/** What a file says. `pictured`: it holds no text, and the words were read off a picture of it. */
export interface FileText {
  text: string
  pictured: boolean
  /** The paper it is laid out for, if that can be told. */
  paper?: PageSetup['paper']
}

/** How many of a page's letters are letters. Little or none: a scan, or fonts that don't say what they draw. */
const letters = (items: readonly unknown[]): { n: number; share: number } => {
  const all = (items as PdfItem[]).map((t) => t.str ?? '').join('').replace(/\s/g, '')
  const n = all.match(/[\p{L}\p{N}]/gu)?.length ?? 0
  return { n, share: n / Math.max(1, all.length) }
}

/** `onLook` runs before the first page that has to be read off its picture, which takes longer. Without it, none is. */
export async function pdfText(bytes: Uint8Array, onLook?: () => void): Promise<FileText> {
  const pdfjs = await import('./pdfjs')
  const task = pdfjs.getDocument({ data: bytes.slice() })
  const doc = await task.promise.catch((e: { name?: string }) => {
    throw e.name === 'PasswordException'
      ? 'That PDF has a password. Save a copy without one in Preview, then import that.'
      : 'That PDF couldn’t be read. It may be damaged; try saving it again from the app it was made in.'
  })
  const pages: unknown[][] = []
  const links: PdfLink[][] = []
  let pictured = false
  const { width, height } = (await doc.getPage(1)).getViewport({ scale: 1 })
  const is = (w: number, h: number): boolean => Math.abs(width - w) < 4 && Math.abs(height - h) < 4
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    let { items } = (await page.getTextContent()) as { items: unknown[] }
    const own = letters(items)
    if (onLook && i <= 5 && (own.n < 60 || own.share < 0.5)) {
      onLook()
      const view = page.getViewport({ scale: 1 })
      const words = await window.api.readPicture(bytes, i - 1).catch((e) => {
        if (!own.n) throw e
        return []
      })
      const seen: PdfItem[] = seenItems(words, view.width, view.height)
      if (own.share < 0.5 || letters(seen).n > own.n * 1.2) {
        items = seen
        pictured ||= seen.length > 0
      }
    }
    pages.push(items)
    links.push(pdfLinks(await page.getAnnotations()))
  }
  void task.destroy()
  return { text: pdfResumeText(pages, links), pictured, paper: is(595, 842) ? 'a4' : is(612, 792) ? 'letter' : undefined }
}

/** A photo or a screenshot of a resume. */
export async function pictureText(bytes: Uint8Array<ArrayBuffer>, onLook: () => void): Promise<FileText> {
  const picture = await createImageBitmap(new Blob([bytes])).catch(() => {
    throw 'That picture couldn’t be opened. Open it in Preview, export it as a PDF and import that.'
  })
  onLook()
  const canvas = document.createElement('canvas')
  canvas.width = Math.min(picture.width, 2400)
  canvas.height = Math.round((canvas.width * picture.height) / picture.width)
  const paper = canvas.getContext('2d')!
  // A picture without a background, as PNGs often are, would come out as black words on black.
  paper.fillStyle = '#fff'
  paper.fillRect(0, 0, canvas.width, canvas.height)
  paper.drawImage(picture, 0, 0, canvas.width, canvas.height)
  const upright = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', 0.92))
  const seen = await window.api.readPicture(new Uint8Array(await upright!.arrayBuffer()))
  // As if it were a page as wide as a letter.
  return { text: pdfResumeText([seenItems(seen, 612, (612 * picture.height) / picture.width)]), pictured: true }
}

export async function pdfPageCount(bytes: Uint8Array): Promise<number> {
  const pdfjs = await import('./pdfjs')
  const task = pdfjs.getDocument({ data: bytes.slice() })
  const n = (await task.promise).numPages
  void task.destroy()
  return n
}
