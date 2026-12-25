import { pdfLinks, pdfResumeText, type PdfItem, type PdfLink } from '../../../shared/resume/importer'
import { seenItems } from '../../../shared/resume/seen'

/** What a file says. `pictured`: it holds no text, and the words were read off a picture of it. */
export interface FileText {
  text: string
  pictured: boolean
}

/** How many of a page's letters are letters. Little or none: a scan, or fonts that don't say what they draw. */
const letters = (items: readonly unknown[]): { n: number; share: number } => {
  const all = (items as PdfItem[]).map((t) => t.str ?? '').join('').replace(/\s/g, '')
  const n = all.match(/[\p{L}\p{N}]/gu)?.length ?? 0
  return { n, share: n / Math.max(1, all.length) }
}

/** Draws a page of this size in points and has the Mac read it. */
async function look(width: number, height: number, pixels: number, draw: (canvas: HTMLCanvasElement) => unknown): Promise<PdfItem[]> {
  const canvas = document.createElement('canvas')
  canvas.width = pixels
  canvas.height = Math.round((pixels * height) / width)
  await draw(canvas)
  const picture = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', 0.92))
  return seenItems(await window.api.readPicture(new Uint8Array(await picture!.arrayBuffer())), width, height)
}

/** `onLook` runs before the first page that has to be read off its picture, which takes longer. */
export async function pdfText(bytes: Uint8Array, onLook: () => void): Promise<FileText> {
  const pdfjs = await import('pdfjs-dist')
  const task = pdfjs.getDocument({ data: bytes })
  const doc = await task.promise.catch((e: { name?: string }) => {
    throw e.name === 'PasswordException'
      ? 'That PDF has a password. Save a copy without one in Preview, then import that.'
      : 'That PDF couldn’t be read. It may be damaged; try saving it again from the app it was made in.'
  })
  const pages: unknown[][] = []
  const links: PdfLink[][] = []
  let pictured = false
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    let { items } = (await page.getTextContent()) as { items: unknown[] }
    const own = letters(items)
    if (i <= 5 && (own.n < 60 || own.share < 0.5)) {
      onLook()
      const view = page.getViewport({ scale: 1 })
      const seen = await look(view.width, view.height, 1700, (canvas) => page.render({ canvas, viewport: page.getViewport({ scale: 1700 / view.width }) }).promise)
      if (own.share < 0.5 || letters(seen).n > own.n * 1.2) {
        items = seen
        pictured ||= seen.length > 0
      }
    }
    pages.push(items)
    links.push(pdfLinks(await page.getAnnotations()))
  }
  void task.destroy()
  return { text: pdfResumeText(pages, links), pictured }
}

/** A photo or a screenshot of a resume. */
export async function pictureText(bytes: Uint8Array<ArrayBuffer>, onLook: () => void): Promise<FileText> {
  const picture = await createImageBitmap(new Blob([bytes])).catch(() => {
    throw 'That picture couldn’t be opened. Open it in Preview, export it as a PDF and import that.'
  })
  onLook()
  const height = (612 * picture.height) / picture.width
  const items = await look(612, height, Math.min(picture.width, 2400), (canvas) => canvas.getContext('2d')!.drawImage(picture, 0, 0, canvas.width, canvas.height))
  return { text: pdfResumeText([items]), pictured: true }
}

export async function pdfPageCount(bytes: Uint8Array): Promise<number> {
  const pdfjs = await import('pdfjs-dist')
  const task = pdfjs.getDocument({ data: bytes.slice() })
  const n = (await task.promise).numPages
  void task.destroy()
  return n
}
