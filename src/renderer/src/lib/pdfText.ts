import { pdfItemsText } from '../../../shared/resume/importer'

export async function pdfText(bytes: Uint8Array): Promise<string> {
  const pdfjs = await import('pdfjs-dist')
  const task = pdfjs.getDocument({ data: bytes })
  const doc = await task.promise
  let out = ''
  for (let i = 1; i <= doc.numPages; i++) {
    out += pdfItemsText((await (await doc.getPage(i)).getTextContent()).items) + '\n'
  }
  void task.destroy()
  return out
}

export async function pdfPageCount(bytes: Uint8Array): Promise<number> {
  const pdfjs = await import('pdfjs-dist')
  const task = pdfjs.getDocument({ data: bytes.slice() })
  const n = (await task.promise).numPages
  void task.destroy()
  return n
}
