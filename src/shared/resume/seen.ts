import type { PdfItem } from './importer'

/** A line of words the Mac made out on a picture of a page: the middle of its left and right end, and its
 *  height. All are parts of the picture, from its top left. */
export interface Seen {
  text: string
  x1: number
  y1: number
  x2: number
  y2: number
  h: number
  /** Where the words start in a line that opens with a bullet. */
  words?: number | null
}

/** How much of a full line's height these letters take up: "RN" is lower than "Registry". */
const share = (text: string): number => (/[gjpqyQ,;()|@/]/.test(text) ? 1 : /[\p{Lu}\dbdfhklt]/u.test(text) ? 0.82 : 0.62)
/** The size of type, for the height of the box around a line set in it. */
const POINTS = 0.76
/** The middle one of a list, each counting for as much as `weight` says. */
function middleOf(list: number[], weight = list.map(() => 1)): number {
  const sorted = list.map((v, i) => [v, weight[i]]).sort((a, b) => a[0] - b[0])
  let left = weight.reduce((a, b) => a + b, 0) / 2
  return (sorted.find(([, w]) => (left -= w) < 0) ?? sorted[0])[0]
}

/** The words on a picture, as the pieces of text a PDF of the same page (of this size in points) would hold.
 *  The boxes are drawn by eye: what the lines around a line agree on is truer than its own box. */
export function seenItems(lines: readonly Seen[], width: number, height: number): PdfItem[] {
  const some = lines.filter((l) => l.text.trim() && l.h > 0)
  if (!some.length) return []
  // A page scanned a little crooked is turned back until most of its text runs level.
  const long = some.filter((l) => l.x2 - l.x1 > 0.1)
  const turn = long.length ? middleOf(long.map((l) => Math.atan2((l.y2 - l.y1) * height, (l.x2 - l.x1) * width)), long.map((l) => l.x2 - l.x1)) : 0
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
  const all = some.map((l) => {
    const at = (x: number, y: number): [number, number] => [x * width * cos + y * height * sin, y * height * cos - x * width * sin]
    const [[x, a], [end, b]] = [at(l.x1, l.y1), at(l.x2, l.y2)]
    return { text: l.text.trim(), x, end, middle: (a + b) / 2, full: (l.h * height) / share(l.text), words: l.words ? at(l.words, l.y1)[0] : 0 }
  })
  type Line = (typeof all)[number]
  // Most of the text has one size. Only larger type says something, and small boxes are the least exact.
  const usual = middleOf(all.map((l) => l.full), all.map((l) => Math.min(l.text.length, 100)))
  const sizeOf = (l: Line): number => (l.full < usual * 1.25 ? usual : l.full) * POINTS
  /** Lines that start within a hair of each other start at the same place. */
  const stop = (l: Line): number => middleOf(all.filter((o) => Math.abs(o.x - l.x) < 2.5).map((o) => o.x))
  /** Where the words of a list start: at the lines they go on in, or where they do in most of its bullets. */
  const hang = (l: Line): number => {
    const list = all.filter((o) => o.words && Math.abs(o.x - l.x) < 3)
    const under = all.filter((o) => !o.words && o.x - l.x > 4 && o.x - l.x < 30 && list.some((b) => o.middle - b.middle > usual * 0.5 && o.middle - b.middle < usual * 2))
    return middleOf(under.length ? under.map(stop) : list.map((b) => b.words))
  }
  // Words side by side stand on one line, whatever their boxes say.
  const rows: Line[][] = []
  for (const l of [...all].sort((a, b) => a.middle - b.middle)) {
    const row = rows.at(-1)
    if (row && l.middle - row[0].middle < Math.min(l.full, row[0].full) * 0.45) row.push(l)
    else rows.push([l])
  }
  return rows.flatMap((row) => {
    const middle = row.reduce((n, l) => n + l.middle, 0) / row.length
    return row
      .sort((a, b) => a.x - b.x)
      .flatMap((l, i) => {
        const size = sizeOf(l)
        // A picture has no fonts to tell. Lines all in capitals are at least set alike, as headings are.
        const fontName = /\p{Lu}{3}/u.test(l.text) && l.text === l.text.toUpperCase() ? 'capitals' : 'seen'
        const piece = (str: string, from: number, to: number, hasEOL: boolean): PdfItem => ({ str, transform: [size, 0, 0, size, from, height - middle - size * 0.35], width: to - from, height: size, fontName, hasEOL })
        const last = i === row.length - 1
        const mark = l.words ? l.text.search(/[\p{L}\p{N}]/u) : 0
        return mark > 0 ? [piece(l.text.slice(0, mark).trim(), stop(l), stop(l) + size * 0.4, false), piece(l.text.slice(mark), hang(l), l.end, last)] : [piece(l.text, stop(l), l.end, last)]
      })
  })
}
