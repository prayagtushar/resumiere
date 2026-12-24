import { pdfResumeText } from '../../../shared/resume/importer'

export async function pdfText(bytes: Uint8Array): Promise<string> {
  const pdfjs = await import('pdfjs-dist')
  const task = pdfjs.getDocument({ data: bytes })
  const doc = await task.promise
  const pages: unknown[][] = []
  for (let i = 1; i <= doc.numPages; i++) pages.push((await (await doc.getPage(i)).getTextContent()).items)
  void task.destroy()
  return pdfResumeText(pages)
}

export async function pdfPageCount(bytes: Uint8Array): Promise<number> {
  const pdfjs = await import('pdfjs-dist')
  const task = pdfjs.getDocument({ data: bytes.slice() })
  const n = (await task.promise).numPages
  void task.destroy()
  return n
}
