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
  // Non-breaking and soft hyphens are missing from several bundled fonts.
  return text.replace(/[\\&%$#_{}~^|<>]/g, (c) => SPECIAL[c]).replace(/\u2011/g, '\\mbox{-}')
    // Straight double quotes come out as two closing quotes; curl them by position.
    .replace(/(^|[\s([{\u2014\u2013-])"/g, '$1\u201c').replace(/"/g, '\u201d').replace(/\u00ad/g, '\\-')
}

export function escUrl(url: string): string {
  return url.replace(/[\\{}%#]/g, (c) => '\\' + c).replace(/\s/g, '%20')
}

/** A URL typed into running text: clickable, and allowed to wrap after / . - _ ? & =
 *  so a long one cannot push past the margin. */
function bareUrl(url: string): string {
  const label = url.replace(/^https?:\/\//, '').split(/(?<=[/.\-_?&=])/).map(esc).join('\\allowbreak{}')
  return `\\href{${escUrl(url)}}{${label}}`
}

export function inline(text: string): string {
  const out: string[] = []
  const re = /\*\*(.+?)\*\*|\*(.+?)\*|\[([^\]]+)\]\(([^)\s]+)\)|(https?:\/\/[^\s<>()]*[^\s<>().,;:!?'"])/g
  let last = 0
  for (const m of text.matchAll(re)) {
    out.push(esc(text.slice(last, m.index)))
    if (m[1] !== undefined) out.push(`\\textbf{${inline(m[1])}}`)
    else if (m[2] !== undefined) out.push(`\\textit{${inline(m[2])}}`)
    else if (m[5] !== undefined) out.push(bareUrl(m[5]))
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
