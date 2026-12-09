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

function escPlain(text: string): string {
  // Non-breaking and soft hyphens are missing from several bundled fonts.
  return text.replace(/[\\&%$#_{}~^|<>]/g, (c) => SPECIAL[c]).replace(/\u2011/g, '\\mbox{-}')
    // Straight double quotes come out as two closing quotes; curl them by position.
    .replace(/(^|[\s([{\u2014\u2013-])"/g, '$1\u201c').replace(/"/g, '\u201d').replace(/\u00ad/g, '\\-')
}

/** Greek, Cyrillic, CJK, Hangul, arrows and symbol blocks: scripts many bundled
 *  fonts lack. Each is wrapped in \\rbfb, which keeps the template font when it
 *  has the glyph and otherwise switches to Arial Unicode (part of macOS). */
const FALLBACK_RUN = /[\u0370-\u052F\u2190-\u21FF\u2300-\u23FF\u25A0-\u27BF\u2B00-\u2BFF\u2E80-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFFEF]+/g

export function esc(text: string): string {
  const wrap = (t: string): string => `\\rbfb{"${t.codePointAt(0)!.toString(16).toUpperCase()}}{${t}}`
  // A font has all of a CJK run or none of it; Greek and Cyrillic coverage is often
  // partial (Heros has Ε but not ά), so those are checked letter by letter.
  return escPlain(text).replace(FALLBACK_RUN, (run) => (/^[\u2E80-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFFEF]/.test(run) ? wrap(run) : [...run].map(wrap).join('')))
}

/** Preamble for \\rbfb, added only to documents that use it. Arial Unicode ships
 *  with macOS; without it, text stays in the template font. */
export const FALLBACK_PREAMBLE = `\\IfFileExists{/System/Library/Fonts/Supplemental/Arial Unicode.ttf}{\\newfontfamily\\rbfbfont{Arial Unicode.ttf}[Path=/System/Library/Fonts/Supplemental/,Scale=MatchLowercase,BoldFont={Arial Unicode.ttf},BoldFeatures={FakeBold=2.5}]}{\\let\\rbfbfont\\relax}
% Expandable on purpose, so \\MakeUppercase still reaches the letters inside.
\\newcommand\\rbfb[2]{\\iffontchar\\font#1\\relax#2\\else{\\rbfbfont#2}\\fi}
`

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
