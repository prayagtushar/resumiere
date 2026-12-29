import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { inflateSync } from 'node:zlib'

/** The app's own list: "2010" and "2011" are hyphens to it, "FB000069" is "ffi". */
const FIXES = new Map(
  [...readFileSync(resolve(__dirname, '../../src-tauri/src/pdf_text.rs'), 'utf8').matchAll(/^ {4}\("([0-9A-F]{4,8})", "([0-9A-F]{4,12})"\),$/gm)].map(([, from, to]) => [from, to])
)

/** Mirrors src-tauri/src/pdf_text.rs: rewrites text maps that record "-" as U+2010/U+2011
 *  through an appended incremental update, so tests see the PDF the app produces. */
export function plainHyphens(pdf: Uint8Array): Uint8Array {
  const s = Buffer.from(pdf).toString('latin1')
  const fixed: { num: string; gen: string; cmap: string }[] = []
  for (const m of s.matchAll(/(\d+) (\d+) obj\s*<<([\s\S]{0,400}?)>>\s*stream\r?\n/g)) {
    const dict = m[3]
    if (!dict.includes('/FlateDecode') || dict.includes('/DecodeParms')) continue
    const len = dict.match(/\/Length (\d+)(\s+\d+\s+R)?/)
    if (!len || len[2] || Number(len[1]) > 256 * 1024) continue
    const start = m.index! + m[0].length
    let cmap: string
    try {
      cmap = inflateSync(Buffer.from(s.slice(start, start + Number(len[1])), 'latin1'), { maxOutputLength: 256 * 1024 }).toString('latin1')
    } catch {
      continue
    }
    if (!cmap.includes('begincmap')) continue
    const out = cmap
      .replace(/beginbfchar([\s\S]*?)endbfchar/g, (_, b: string) => `beginbfchar${b.replace(/(<[0-9A-Fa-f]+>\s*)<([0-9A-Fa-f]+)>/g, (r, a: string, to: string) => (FIXES.has(to.toUpperCase()) ? `${a}<${FIXES.get(to.toUpperCase())}>` : r))}endbfchar`)
      .replace(/beginbfrange([\s\S]*?)endbfrange/g, (_, b: string) =>
        `beginbfrange${b.replace(/<([0-9A-Fa-f]+)>(\s*)<([0-9A-Fa-f]+)>(\s*)<([0-9A-Fa-f]+)>/g, (r, a: string, s1: string, z: string, s2: string, to: string) => (a.toLowerCase() === z.toLowerCase() && FIXES.has(to.toUpperCase()) ? `<${a}>${s1}<${z}>${s2}<${FIXES.get(to.toUpperCase())}>` : r))}endbfrange`
      )
    if (out !== cmap) fixed.push({ num: m[1], gen: m[2], cmap: out })
  }
  const prevM = s.match(/startxref\s+(\d+)\s*%%EOF\s*$/)
  if (!fixed.length || !prevM) return pdf
  const prev = Number(prevM[1])
  const tail = s.slice(prev)
  const end = [tail.indexOf('stream'), tail.indexOf('startxref')].filter((i) => i >= 0)
  const dict = tail.slice(0, end.length ? Math.min(...end) : tail.length)
  const key = (k: string): string | undefined => dict.match(new RegExp(`/${k}\\s*(\\d+\\s+\\d+\\s+R|\\d+|\\[[^\\]]*\\])`))?.[1]
  const size = key('Size')
  const root = key('Root')
  if (!size || !root) return pdf
  let out = s.endsWith('\n') ? s : s + '\n'
  fixed.sort((a, b) => Number(a.num) - Number(b.num))
  const offsets: number[] = []
  for (const f of fixed) {
    offsets.push(out.length)
    out += `${f.num} ${f.gen} obj\n<< /Length ${f.cmap.length} >>\nstream\n${f.cmap}\nendstream\nendobj\n`
  }
  const xref = out.length
  const extra = ['Info', 'ID'].map((k) => (key(k) ? ` /${k} ${key(k)}` : '')).join('')
  if (dict.includes('/XRef')) {
    const self = Number(size)
    const row = (off: number, gen: number): string => String.fromCharCode(1, (off >>> 24) & 255, (off >>> 16) & 255, (off >>> 8) & 255, off & 255, (gen >> 8) & 255, gen & 255)
    const rows = fixed.map((f, i) => row(offsets[i], Number(f.gen))).join('') + row(xref, 0)
    const index = [...fixed.map((f) => `${f.num} 1`), `${self} 1`].join(' ')
    out += `${self} 0 obj\n<< /Type /XRef /Size ${self + 1} /W [1 4 2] /Index [${index}] /Root ${root} /Prev ${prev}${extra} /Length ${rows.length} >>\nstream\n${rows}\nendstream\nendobj\nstartxref\n${xref}\n%%EOF\n`
    return new Uint8Array(Buffer.from(out, 'latin1'))
  }
  out += 'xref\n' + fixed.map((f, i) => `${f.num} 1\n${String(offsets[i]).padStart(10, '0')} ${f.gen.padStart(5, '0')} n \n`).join('')
  out += `trailer\n<< /Size ${size} /Root ${root} /Prev ${prev}${extra} >>\nstartxref\n${xref}\n%%EOF\n`
  return new Uint8Array(Buffer.from(out, 'latin1'))
}
