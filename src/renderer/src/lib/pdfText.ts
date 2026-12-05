export async function pdfText(bytes: Uint8Array): Promise<string> {
  const pdfjs = await import('pdfjs-dist')
  const task = pdfjs.getDocument({ data: bytes })
  const doc = await task.promise
  let out = ''
  for (let i = 1; i <= doc.numPages; i++) {
    const items = (await (await doc.getPage(i)).getTextContent()).items as { str?: string; hasEOL?: boolean }[]
    out += items.map((t) => (t.str ?? '') + (t.hasEOL ? '\n' : '')).join('') + '\n'
  }
  void task.destroy()
  return out
}
