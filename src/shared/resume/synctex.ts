import type { ResumeData } from './types'

/** One record from a SyncTeX file, in PDF points from the page's top-left corner.
 *  Boxes span x..x+w and y-h..y+d (y is the baseline); points have w = h = d = 0. */
export interface SyncNode {
  kind: 'box' | 'point'
  page: number
  line: number
  x: number
  y: number
  w: number
  h: number
  d: number
  /** For boxes, the index one past the last record inside it. */
  end: number
}

export interface SyncMap {
  nodes: SyncNode[]
}

/** Where a source line lands in the PDF: page (1-based) and a rectangle in points. */
export interface SyncSpot {
  /** False when the line left no record of its own (text inside a macro argument
   *  or a saved box) and this is the spot of a line near it. */
  exact: boolean
  page: number
  x: number
  y: number
  w: number
  h: number
}

const SP_PER_BP = 65781.76

/** Reads the uncompressed text of main.synctex.gz. Only records from main.tex are
 *  kept: the input numbered for a path ending in main.tex, or 1 if none is named. */
export function parseSynctex(text: string): SyncMap {
  let unit = 1
  let mag = 1000
  let xOff = 0
  let yOff = 0
  let main = 1
  const nodes: SyncNode[] = []
  const open: number[] = []
  let page = 0
  let content = false
  for (const raw of text.split('\n')) {
    const line = raw.trimEnd()
    if (!content) {
      const input = /^Input:(\d+):(.*)$/.exec(line)
      if (input && /(^|\/)main\.tex$/.test(input[2])) main = Number(input[1])
      else if (line.startsWith('Unit:')) unit = Number(line.slice(5)) || 1
      else if (line.startsWith('Magnification:')) mag = Number(line.slice(14)) || 1000
      else if (line.startsWith('X Offset:')) xOff = Number(line.slice(9)) || 0
      else if (line.startsWith('Y Offset:')) yOff = Number(line.slice(9)) || 0
      else if (line === 'Content:') content = true
      continue
    }
    if (line === 'Postamble:') break
    const c = line[0]
    if (c === '{') {
      page = Number(line.slice(1))
      continue
    }
    if (c === ')' || c === ']') {
      const i = open.pop()
      if (i !== undefined && i >= 0) nodes[i].end = nodes.length
      continue
    }
    const m = /^[[(vhgkx$](\d+),(\d+):(-?\d+),(-?\d+)(?::(-?\d+)(?:,(-?\d+),(-?\d+))?)?/.exec(line)
    if (!m) continue
    const toBp = (v: string | undefined, off = 0): number => ((Number(v ?? 0) * unit * mag) / 1000 + off) / SP_PER_BP
    const isBox = c === '(' || c === 'h'
    const keep = Number(m[1]) === main && (c !== '[' && c !== 'v')
    if (keep) {
      nodes.push({
        kind: isBox && m[7] !== undefined ? 'box' : 'point',
        page,
        line: Number(m[2]),
        x: toBp(m[3], xOff),
        y: toBp(m[4], yOff),
        w: isBox ? toBp(m[5]) : 0,
        h: isBox ? toBp(m[6]) : 0,
        d: isBox ? toBp(m[7]) : 0,
        end: nodes.length + 1
      })
    }
    if (c === '(' || c === '[') open.push(keep && c === '(' ? nodes.length - 1 : -1)
  }
  return { nodes }
}

const area = (n: SyncNode): number => Math.max(n.w, 0.01) * Math.max(n.h + n.d, 0.01)

/** The main.tex lines that may have printed the point, best guess first, like a
 *  SyncTeX "edit" query. Paragraph boxes carry the line where the paragraph ended
 *  (often the next \\item), so the spacing marks inside the text lead; the caller
 *  skips lines that print nothing, such as \\begin{center}. */
export function linesAt(map: SyncMap, page: number, x: number, y: number): number[] {
  const boxes = map.nodes.map((n, i) => [n, i] as const).filter(([n]) => n.page === page && n.kind === 'box' && n.w > 0 && n.h + n.d > 0)
  if (!boxes.length) return []
  const slack = 1.5
  const inside = boxes.filter(([n]) => x >= n.x - slack && x <= n.x + n.w + slack && y >= n.y - n.h - slack && y <= n.y + n.d + slack)
  const dist = ([n]: readonly [SyncNode, number]): number => {
    const dx = Math.max(n.x - x, 0, x - (n.x + n.w))
    const dy = Math.max(n.y - n.h - y, 0, y - (n.y + n.d))
    return Math.hypot(dx, dy)
  }
  const pick = inside.length
    ? inside.reduce((a, b) => (area(b[0]) < area(a[0]) ? b : a))
    : boxes.reduce((a, b) => (dist(b) < dist(a) ? b : a))
  if (!inside.length && dist(pick) > 24) return []
  const [box, i] = pick
  const marks = map.nodes.slice(i + 1, box.end).filter((n) => n.kind === 'point' && Math.abs(n.y - box.y) < 0.5)
  const votes = new Map<number, number>()
  for (const m of marks) votes.set(m.line, (votes.get(m.line) ?? 0) + 1)
  // The words of one source line leave most of the marks on a printed line; the
  // nearest mark breaks ties between source lines sharing it (a title and a date).
  const near = (m: SyncNode): number => (m.x <= x + 0.5 ? x - m.x : 1e4 + m.x - x)
  marks.sort((a, b) => (votes.get(b.line) ?? 0) - (votes.get(a.line) ?? 0) || near(a) - near(b))
  return [...new Set([...marks.map((m) => m.line), box.line])]
}

/** Where a main.tex line was typeset. A line with no record of its own (inside a
 *  macro argument, or printing nothing like \begin{itemize}) falls back to the
 *  nearest line below that has one, where the macro closed, then to one above. */
export function spotFor(map: SyncMap, line: number): SyncSpot | null {
  const exact = spotOf(map, line)
  if (exact) return { ...exact, exact: true }
  for (const l of [...Array.from({ length: 40 }, (_, i) => line + 1 + i), ...Array.from({ length: 12 }, (_, i) => line - 1 - i)]) {
    const spot = l > 0 ? spotOf(map, l) : null
    if (spot) return { ...spot, exact: false }
  }
  return null
}

function spotOf(map: SyncMap, line: number): Omit<SyncSpot, 'exact'> | null {
  const points = map.nodes.filter((n) => n.kind === 'point' && n.line === line)
  if (!points.length) return null
  // Group marks by printed line. The \item that starts line N also closes the
  // paragraph before it, leaving a stray mark there; the line's own words leave several.
  const rows = new Map<string, SyncNode[]>()
  for (const n of points) {
    const key = `${n.page}:${Math.round(n.y * 2)}`
    rows.set(key, [...(rows.get(key) ?? []), n])
  }
  const ordered = [...rows.values()].sort((a, b) => a[0].page - b[0].page || a[0].y - b[0].y)
  const most = Math.max(...ordered.map((r) => r.length))
  // The first printed line carrying a fair share, so a wrapped bullet shows where it starts.
  const row = ordered.find((r) => r.length >= Math.max(2, most / 2)) ?? ordered.find((r) => r.length === most)!
  const page = row[0].page
  const base = row[0].y
  const holder = map.nodes
    .filter((n) => n.kind === 'box' && n.page === page && Math.abs(n.y - base) < 0.5 && n.w > 0 && row.every((p) => p.x >= n.x - 0.5 && p.x <= n.x + n.w + 0.5))
    .reduce<SyncNode | null>((a, b) => (!a || b.w < a.w ? b : a), null)
  let x = Math.min(...row.map((n) => n.x))
  let r = Math.max(...row.map((n) => n.x))
  if (holder && r - x < 12) {
    x = holder.x
    r = holder.x + holder.w
  }
  const h = holder && holder.h > 0 ? holder.h : 8
  const d = holder && holder.d > 0 ? holder.d : 2.5
  return { page, x, y: base - h, w: Math.max(r - x, 4), h: h + d }
}

/** Every piece of text in the form, in the order the form shows it. */
export function formTexts(data: ResumeData): string[] {
  const b = data.basics
  const out = [b.name, b.headline, b.email, b.phone, b.location, ...b.links.flatMap((l) => [l.label, l.url])]
  for (const s of data.sections) {
    out.push(s.title)
    if (s.kind === 'text') out.push(s.body)
    else if (s.kind === 'entries') for (const e of s.items) out.push(e.title, e.subtitle, e.date, e.location, e.url, e.urlLabel, ...e.bullets)
    else if (s.kind === 'skills') for (const r of s.items) out.push(r.label, r.value)
    else for (const it of s.items) out.push(it.text)
  }
  return out.filter((t) => t && t.trim())
}

const words = (s: string): string[] => s.toLowerCase().normalize('NFKC').match(/[\p{L}\p{N}]{2,}/gu) ?? []

/** Plain words of a LaTeX line: commands and their option brackets dropped. */
function texWords(line: string): string[] {
  // What the PDF says about itself is on no page.
  if (line.startsWith('\\hypersetup')) return []
  return words(
    line
      .replace(/\\fontsize\{[^{}]*\}\{[^{}]*\}/g, ' ')
      // Arguments that set layout, colour or a link target rather than print.
      .replace(/\\(?:begin|end|color|textcolor|colorbox|vspace|hspace|setlength|addtolength|rule|raisebox|parbox|makebox|includegraphics|definecolor|newcommand|renewcommand|label|ref|href)\*?(\[[^\]]*\])?\{[^{}]*\}/g, ' ')
      .replace(/\\[a-zA-Z@]+\*?(\[[^\]]*\])?/g, ' ')
      .replace(/\\./g, ' ')
      .replace(/-?\d*\.?\d+(pt|bp|in|em|ex|mm|cm|sp)\b/g, ' ')
  )
}

/** The form text that a line of the generated LaTeX prints. `clicked` (the PDF text
 *  under the pointer) settles a line holding several fields, like a title and date. */
export function formTextFor(data: ResumeData, texLine: string, clicked = ''): string | null {
  return bestField(data, texLine, clicked)?.text ?? null
}

function bestField(data: ResumeData, texLine: string, clicked: string): { text: string; score: number } | null {
  const line = new Set(texWords(texLine))
  if (!line.size) return null
  const want = words(clicked)
  const flat = (t: string): string => t.toLowerCase().normalize('NFKC').replace(/\s+/g, ' ').trim()
  const phrase = flat(clicked)
  let best: { text: string; score: number } | null = null
  for (const text of formTexts(data)) {
    const own = words(text)
    if (!own.length) continue
    const set = new Set(own)
    const cover = own.filter((w) => line.has(w)).length / own.length
    // A paragraph can span several LaTeX lines: then this line is part of the field.
    const part = line.size >= 4 ? [...line].filter((w) => set.has(w)).length / line.size : 0
    if (cover < 0.6 && part < 0.8) continue
    // Long fields that the line prints whole beat short ones that happen to share a word.
    let score = Math.max(cover >= 0.6 ? cover * Math.min(own.length, 40) : 0, part >= 0.8 ? 0.9 * part * Math.min(line.size, 40) : 0)
    if (want.length) {
      const hit = want.filter((w) => set.has(w)).length / want.length
      // A field made only of the clicked words (a name) beats a longer one holding them.
      score += hit * 100 + (own.every((w) => want.includes(w)) ? 30 : 0)
      // The clicked words in this order: a name, not an email that shares its words.
      if (want.length > 1 && flat(text).includes(phrase)) score += 20
    }
    // Printed whole on this line, against a long field that only shares many words.
    if (cover === 1) score += 25
    if (!best || score > best.score) best = { text, score }
  }
  return best
}

/** Text set inside a macro argument or a saved box is recorded at the line that
 *  closes it, so the candidates are widened to nearby lines that hold the words
 *  under the pointer, best match first. */
function withNearby(lines: string[], candidates: number[], clicked: string): number[] {
  const want = [...new Set(words(clicked))]
  if (!want.length) return candidates
  let best: { line: number; score: number } | null = null
  // No SyncTeX lines to start from: search the whole source.
  const starts = candidates.length ? candidates : [lines.length]
  const reach = candidates.length ? 40 : lines.length
  starts.forEach((c, rank) => {
    // Upward only: a macro argument or saved box closes below its text.
    for (let l = Math.min(lines.length, c); l >= Math.max(1, c - reach); l--) {
      const printed = texWords(lines[l - 1] ?? '')
      if (!printed.length) continue
      const set = new Set(printed)
      const cover = want.filter((w) => set.has(w)).length / want.length
      if (cover < 0.6) continue
      const precision = printed.filter((w) => want.includes(w)).length / printed.length
      // SyncTeX's own line beats a look-alike nearby (a headline repeating a job title).
      const own = l === c && candidates.length ? 2 : 0
      const score = cover * 10 + precision * 3 + own - (candidates.length ? Math.abs(c - l) * 0.02 : 0) - rank
      if (!best || score > best.score) best = { line: l, score }
    }
  })
  const found = (best as { line: number } | null)?.line
  return found ? [found, ...candidates.filter((c) => c !== found)] : candidates
}

/** The source line that prints `text` (a form field), for showing it in the PDF. */
export function lineOfText(lines: string[], text: string): number | null {
  return withNearby(lines, [], text)[0] ?? null
}

/** The source line behind a double-click, for the LaTeX editor: the first
 *  candidate that prints words, after looking near it for the clicked text. */
export function textLine(lines: string[], candidates: number[], clicked = ''): number | null {
  const all = withNearby(lines, candidates, clicked)
  return all.find((l) => texWords(lines[l - 1] ?? '').length > 0) ?? all[0] ?? null
}

/** The form text behind a double-click: the best field over the candidate lines,
 *  earlier candidates and fields matching the clicked text first. `nth` counts the
 *  earlier lines printing the same text, for resumes that repeat it (two jobs at
 *  one company, a headline that is also the current title). */
export function formTextAt(data: ResumeData, lines: string[], candidates: number[], clicked = ''): { text: string; nth: number } | null {
  let best: { text: string; score: number; line: number } | null = null
  withNearby(lines, candidates, clicked).forEach((l, rank) => {
    const f = bestField(data, lines[l - 1] ?? '', clicked)
    if (f && (!best || f.score - rank * 10 > best.score)) best = { text: f.text, score: f.score - rank * 10, line: l }
  })
  const hit = best as { text: string; line: number } | null
  if (!hit) return null
  let nth = 0
  for (let l = 1; l < hit.line; l++) if (bestField(data, lines[l - 1], hit.text)?.text === hit.text) nth++
  return { text: hit.text, nth }
}

/** The words at the pointer in a PDF text run: a run can hold several fields
 *  (Academic sets title, place and link as one), so a long one is cut to the
 *  word under the pointer and the three after it. `at` is 0..1 across the run. */
export function pointerWords(run: string, at: number): string {
  const tokens = [...run.matchAll(/\S+/g)]
  if (tokens.length <= 4) return run
  const target = Math.max(0, Math.min(1, at)) * run.length
  // The word under the pointer, or the next one when it rests on a space.
  const i = tokens.findIndex((t) => t.index! + t[0].length > target)
  return tokens
    .slice(i < 0 ? tokens.length - 1 : i, (i < 0 ? tokens.length - 1 : i) + 4)
    .map((t) => t[0])
    .join(' ')
}

/** Words a LaTeX line prints, for finding it in the PDF's own text. */
export function printedWords(texLine: string): string[] {
  return texWords(texLine)
}

/** A run of PDF text in points from the page's top-left corner. */
export interface TextRun {
  str: string
  x: number
  y: number
  w: number
  h: number
}

/** Where a LaTeX line's words were printed, found by the PDF's own text: for
 *  lines SyncTeX recorded elsewhere. Of several matches, the one nearest `near`
 *  (the spot SyncTeX gave, usually just below the text) wins. */
export function findPrinted(pages: TextRun[][], texLine: string, near: { page: number; y: number } = { page: 1, y: 0 }): Omit<SyncSpot, 'exact'> | null {
  const want = texWords(texLine).slice(0, 5)
  if (want.length < 2 && !(want.length === 1 && want[0].length >= 4)) return null
  let best: { spot: Omit<SyncSpot, 'exact'>; cost: number } | null = null
  pages.forEach((runs, p) => {
    const page = p + 1
    const stream: { w: string; run: TextRun }[] = []
    for (const run of runs) for (const w of words(run.str)) stream.push({ w, run })
    for (let i = 0; i + want.length <= stream.length; i++) {
      if (!want.every((w, k) => stream[i + k].w === w)) continue
      const hit = [...new Set(stream.slice(i, i + want.length).map((s) => s.run))].filter((r) => Math.abs(r.y - stream[i].run.y) < 2)
      const x = Math.min(...hit.map((r) => r.x))
      const y = Math.min(...hit.map((r) => r.y))
      const spot = { page, x, y, w: Math.max(...hit.map((r) => r.x + r.w)) - x, h: Math.max(...hit.map((r) => r.y + r.h)) - y }
      const cost = Math.abs(page - near.page) * 1e5 + (y > near.y + 4 ? 1e4 : 0) + Math.abs(near.y - y)
      if (!best || cost < best.cost) best = { spot, cost }
    }
  })
  return (best as { spot: Omit<SyncSpot, 'exact'> } | null)?.spot ?? null
}

/** Where to highlight a source line: SyncTeX finds the place; the PDF's own text,
 *  when it holds the line's words close by, gives the exact words to frame. */
export function placeLine(map: SyncMap | null, pages: TextRun[][], lines: string[], line: number): Omit<SyncSpot, 'exact'> | null {
  const spot = map ? spotFor(map, line) : null
  const printed = findPrinted(pages, lines[line - 1] ?? '', spot ? { page: spot.page, y: spot.exact ? spot.y : spot.y + spot.h } : undefined)
  if (!spot) return printed
  if (!printed) return spot
  // An exact spot only lends its place: the words must sit on that printed line.
  if (spot.exact) return printed.page === spot.page && Math.abs(printed.y + printed.h / 2 - (spot.y + spot.h / 2)) < Math.max(spot.h, 8) ? printed : spot
  return printed
}

/** Narrows a highlighted line to a form field's own words when they sit inside
 *  it (the city in “jane@example.com | Seattle, WA | …”). Characters are spread
 *  evenly over a run's width, close enough to frame them. Anything else, such as
 *  a bullet wrapped over several lines, keeps the whole line. */
export function narrowSpot(spot: Omit<SyncSpot, 'exact'>, pages: TextRun[][], text: string): Omit<SyncSpot, 'exact'> {
  const want = text.replace(/\s+/g, ' ').trim()
  if (want.length < 2) return spot
  const mid = spot.y + spot.h / 2
  for (const run of pages[spot.page - 1] ?? []) {
    if (run.y > mid || run.y + run.h < mid) continue
    const str = run.str.replace(/\s+/g, ' ')
    const at = str.indexOf(want)
    if (at < 0 || want.length >= str.trim().length) continue
    const per = run.w / Math.max(1, str.length)
    return { page: spot.page, x: run.x + at * per, y: run.y, w: want.length * per, h: run.h }
  }
  return spot
}
