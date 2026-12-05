const SPECIAL: Record<string, string> = {
  '\\': '\\textbackslash{}',
  '&': '\\&',
  '%': '\\%',
  $: '\\$',
  '#': '\\#',
  _: '\\_',
  '{': '\\{',
  '}': '\\}',
  '~': '\\textasciitilde{}',
  '^': '\\textasciicircum{}',
  '|': '\\textbar{}',
  '<': '\\textless{}',
  '>': '\\textgreater{}'
}

export function esc(text: string): string {
  return text.replace(/[\\&%$#_{}~^|<>]/g, (c) => SPECIAL[c])
}

export function escUrl(url: string): string {
  return url.replace(/[\\{}%#]/g, (c) => '\\' + c).replace(/\s/g, '%20')
}

export function inline(text: string): string {
  const out: string[] = []
  const re = /\*\*(.+?)\*\*|\*(.+?)\*|\[([^\]]+)\]\(([^)\s]+)\)/g
  let last = 0
  for (const m of text.matchAll(re)) {
    out.push(esc(text.slice(last, m.index)))
    if (m[1] !== undefined) out.push(`\\textbf{${inline(m[1])}}`)
    else if (m[2] !== undefined) out.push(`\\textit{${inline(m[2])}}`)
    else out.push(`\\href{${escUrl(m[4])}}{${esc(m[3])}}`)
    last = m.index! + m[0].length
  }
  out.push(esc(text.slice(last)))
  return out.join('')
}

export function prettyUrl(url: string): string {
  return url.replace(/^https?:\/\/(www\.)?/, '').replace(/^mailto:/, '').replace(/\/$/, '')
}

export const nonEmpty = (s: string | undefined): s is string => !!s && s.trim() !== ''
