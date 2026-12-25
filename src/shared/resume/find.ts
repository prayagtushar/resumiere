const LOOKALIKE: Record<string, string> = { '‘': "'", '’': "'", '“': '"', '”': '"', '‐': '-', '‑': '-', '–': '-', '—': '-', '\u00a0': ' ' }

/** Text as a search reads it, letter for letter: case, accents and curly quotes make no difference. */
const plain = (text: string): string => text.replace(/[^\n -~]/g, (c) => LOOKALIKE[c] ?? c.normalize('NFD')[0]).toLowerCase()

/** Where `query` stands in `text`, as [start, end] pairs. */
export function findIn(text: string, query: string): [number, number][] {
  const found: [number, number][] = []
  if (!query.trim()) return found
  const [all, words] = [plain(text), plain(query)]
  for (let i = all.indexOf(words); i >= 0; i = all.indexOf(words, i + words.length)) found.push([i, i + words.length])
  return found
}

/** What the form doesn't show as text: names of things, and bullets set aside. */
const NOT_TEXT = new Set(['id', 'kind', 'column', 'aside'])

/** A copy of a resume's data, or a letter, with `query` written as `by` everywhere, and how many times that changed something. */
export function replaceAll<T>(value: T, query: string, by: string): { value: T; count: number } {
  let count = 0
  const swap = (text: string): string => {
    let out = ''
    let at = 0
    for (const [from, to] of findIn(text, query)) {
      if (text.slice(from, to) !== by) count++
      out += text.slice(at, from) + by
      at = to
    }
    return out + text.slice(at)
  }
  const walk = (v: unknown): unknown =>
    typeof v === 'string' ? swap(v) : Array.isArray(v) ? v.map(walk) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, NOT_TEXT.has(k) ? x : walk(x)])) : v
  return { value: walk(value) as T, count }
}
