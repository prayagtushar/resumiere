import { pdfLinks, pdfResumeText, type PdfLink } from '../../../shared/resume/importer'

export async function pdfText(bytes: Uint8Array): Promise<string> {
  const pdfjs = await import('pdfjs-dist')
  const task = pdfjs.getDocument({ data: bytes })
  const doc = await task.promise.catch((e: { name?: string }) => {
    throw e.name === 'PasswordException'
      ? 'That PDF has a password. Save a copy without one in Preview, then import that.'
      : 'That PDF couldn’t be read. It may be damaged; try saving it again from the app it was made in.'
  })
  const pages: unknown[][] = []
  const links: PdfLink[][] = []
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    pages.push((await page.getTextContent()).items)
    links.push(pdfLinks(await page.getAnnotations()))
  }
  void task.destroy()
  return pdfResumeText(pages, links)
}

export async function pdfPageCount(bytes: Uint8Array): Promise<number> {
  const pdfjs = await import('pdfjs-dist')
  const task = pdfjs.getDocument({ data: bytes.slice() })
  const n = (await task.promise).numPages
  void task.destroy()
  return n
}
