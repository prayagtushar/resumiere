export function fuzzy(query: string, text: string): number | null {
  const q = query.toLowerCase().replace(/\s+/g, '')
  const t = text.toLowerCase()
  if (!q) return 0
  let score = 0
  let ti = 0
  let last = -2
  for (const ch of q) {
    const i = t.indexOf(ch, ti)
    if (i < 0) return null
    score += i === last + 1 ? 3 : 1
    if (i === 0 || /[\s/\-(.]/.test(t[i - 1])) score += 2
    last = i
    ti = i + 1
  }
  const at = t.indexOf(query.toLowerCase().trim())
  if (at >= 0) score += 12 + (at === 0 || /[\s/\-(.]/.test(t[at - 1]) ? 6 : 0)
  return score - t.length * 0.01
}
