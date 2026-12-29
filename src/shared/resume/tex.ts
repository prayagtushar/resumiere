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

/** One emoji as people type it: a pictograph shown as emoji by default, or one
 *  asked for with U+FE0F, a flag or a keycap, plus skin tones and ZWJ joins (👩‍💻). */
const EMOJI = /(?:\p{Regional_Indicator}{2}|[#*0-9]\uFE0F?\u20E3|(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F)[\u{1F3FB}-\u{1F3FF}\uFE0F\u{E0020}-\u{E007F}]*(?:\u200D\p{Extended_Pictographic}\uFE0F?[\u{1F3FB}-\u{1F3FF}]?)*)+/gu

/** Text as it was meant. A paste from a web page or another app brings along spaces that no line
 *  can break at, so the text runs off the page, and marks nobody sees that print as boxes. */
export const tidy = (text: string): string =>
  text
    .replace(/\r\n?|[\u2028\u2029]/g, '\n')
    .replace(/[\u000b\u000c\u0085\u00a0\u1680\u2000-\u200a\u202f\u205f\u3000]/g, ' ')
    .replace(/[\u0000-\u0008\u000e-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff\ufffe\uffff]|\p{Cs}/gu, '')

/** Text for the page, with what TeX would act on escaped. */
function escText(text: string): string {
  const wrap = (t: string): string => `\\rbfb{"${t.codePointAt(0)!.toString(16).toUpperCase()}}{${t}}`
  // Emoji go to the bundled emoji font first, so the symbol fallback below never
  // splits a sequence. Placeholders keep them out of that pass.
  const emoji: string[] = []
  const plain = escPlain(tidy(text))
    .replace(EMOJI, (e) => `\u0000${emoji.push(e) - 1}\u0000`)
    // What joins the parts of an emoji means nothing elsewhere.
    .replace(/[\u200c\u200d\ufe00-\ufe0f]/g, '')
  // A font has all of a CJK run or none of it; Greek and Cyrillic coverage is often
  // partial (Heros has Ε but not ά), so those are checked letter by letter.
  return plain
    // A bracket or star that comes first is an option to the command before it: \\item [X%] would
    // print X% where the bullet goes, off the page, and \\\\ [Company] would stop the build.
    .replace(/^(\s*)([[*])/, '$1{$2}')
    .replace(FALLBACK_RUN, (run) => (/^[\u2E80-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFFEF]/.test(run) ? wrap(run) : [...run].map(wrap).join('')))
    .replace(/\u0000(\d+)\u0000/g, (_, i) => `\\rbemoji{${emoji[Number(i)]}}`)
}

/** A field that prints on one line: a line break in it (from another app's file) is a space. An
 *  empty line would end the paragraph, and with it the command the field sits in. */
export const esc = (text: string): string => escText(tidy(text).replace(/[^\S\n]*\n\s*/g, ' '))

/** Preamble for \\rbfb, added only to documents that use it. Arial Unicode ships
 *  with macOS; without it, text stays in the template font. */
export const FALLBACK_PREAMBLE = `\\IfFileExists{/System/Library/Fonts/Supplemental/Arial Unicode.ttf}{\\newfontfamily\\rbfbfont{Arial Unicode.ttf}[Path=/System/Library/Fonts/Supplemental/,Scale=MatchLowercase,BoldFont={Arial Unicode.ttf},BoldFeatures={FakeBold=2.5}]}{\\let\\rbfbfont\\relax}
% Expandable on purpose, so \\MakeUppercase still reaches the letters inside.
\\newcommand\\rbfb[2]{\\iffontchar\\font#1\\relax#2\\else{\\rbfbfont#2}\\fi}
`

/** Preamble for \\rbemoji: Noto Emoji (black and white; PDF fonts can't do colour
 *  emoji), linked into the work folder by the compiler. Without it, emoji are dropped. */
export const EMOJI_PREAMBLE = `\\IfFileExists{NotoEmoji.ttf}{\\newfontfamily\\rbemojifont{NotoEmoji.ttf}[Scale=MatchUppercase]}{\\let\\rbemojifont\\relax}
\\newcommand\\rbemoji[1]{{\\rbemojifont#1}}
`

/** Where a link goes, or null when it isn't one to follow. The form asks for "linkedin.com/in/you":
 *  without https:// that names a file next to the document. */
export function linkTo(url: string): string | null {
  const u = url.trim()
  const to = /^(https?:\/\/|mailto:|tel:)/i.test(u) ? u : /^[^\s@/:]+@[^\s@/]+\.[^\s@/]+$/.test(u) ? `mailto:${u}` : /^[a-z][a-z\d+.-]*:/i.test(u) || !/^[^\s/]+\.[^\s]+$/.test(u) ? '' : `https://${u}`
  try {
    // A space or a stray % is encoded: some readers refuse a whole file over one bad address.
    const safe = encodeURI(to).replace(/%25(?=[\da-f]{2})/gi, '%')
    return new URL(safe) && safe
  } catch {
    return null
  }
}

/** An address safe inside \\href. TeX reads ^^5c as a backslash even there, so ^ and
 *  everything else no address may hold is percent-encoded, not passed on. */
export function escUrl(url: string): string {
  return url.replace(/[%#\s\\{}^\x00-\x1f\x7f]/g, (c) => (c === '%' || c === '#' ? `\\${c}` : encodeURIComponent(c).replace(/%/g, '\\%')))
}

/** A link with its LaTeX label. An address that goes nowhere prints as the label alone. */
export function href(url: string, label: string): string {
  const to = linkTo(url)
  return to ? `\\href{${escUrl(to)}}{${label}}` : label
}

/** A URL typed into running text: clickable, and allowed to wrap after / . - _ ? & =
 *  so a long one cannot push past the margin. */
function bareUrl(url: string): string {
  return href(url, url.replace(/^https?:\/\//, '').split(/(?<=[/.\-_?&=])/).map(esc).join('\\allowbreak{}'))
}

/** A star behind a letter or a digit is only a star, as in "Physics A*" and "a 4* hotel". */
const BOLD = String.raw`(?:(?<![\p{L}\p{N}])\*\*|\*\*(?=[\p{L}\p{N}]))(?!\s)(.+?)\*\*(?!\*)`
const ITALIC = String.raw`(?<![\p{L}\p{N}*])\*(?![\s*])((?:[^*]|\*\*)+?)\*(?![\p{L}\p{N}*])`
/** [text](url). The address may have a pair of brackets in it, as those of Wikipedia do. */
export const LINKED = String.raw`\[([^[\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)`
/** What the form writes inside a text: **bold**, *italic*, [text](url) and bare links. */
export const MARKS = new RegExp(String.raw`${BOLD}|${ITALIC}|${LINKED}|(https?:\/\/[^\s<>()]*[^\s<>().,;:!?'"])`, 'gu')
/** The words of a link can be bold as well, but have no link in them. */
export const STYLES = new RegExp(`${BOLD}|${ITALIC}`, 'gu')
/** Without the stars of bold and italic. */
export const unstar = (text: string): string => text.replace(new RegExp(BOLD, 'gu'), '$1').replace(new RegExp(ITALIC, 'gu'), '$1')

export function inline(text: string, marks = MARKS): string {
  const out: string[] = []
  let last = 0
  for (const m of text.matchAll(marks)) {
    out.push(escText(text.slice(last, m.index)))
    if (m[1] !== undefined) out.push(`\\textbf{${inline(m[1], marks)}}`)
    else if (m[2] !== undefined) out.push(`\\textit{${inline(m[2], marks)}}`)
    else if (m[5] !== undefined) out.push(bareUrl(m[5]))
    else out.push(href(m[4], inline(m[3], STYLES)))
    last = m.index! + m[0].length
  }
  out.push(escText(text.slice(last)))
  return out.join('')
}

/** "- Led a team of 4", "2) Night shifts": a line of its own, whatever stands above it. */
const ITEM = /^(?:[-–—•*·▪◦‣]\s|\d{1,2}[.)]\s)/
/** Nobody stops a line there: "…the shops in Leeds, York and". */
const OPEN = /(?:[,&]|\b(?:an?|and|as|at|by|for|from|in|into|its|my|of|on|or|our|than|that|the|their|to|which|while|with))$/i
/** The lines of a paragraph, without the breaks a paste brought along: those of a page that was narrower. */
function unwrapped(p: string): string {
  const lines = p.split('\n').map((l) => l.trim())
  const widest = lines.reduce((n, l) => Math.max(n, l.length), 0)
  const long = (i: number): boolean => lines[i].length >= 50
  const ends = (i: number): boolean => /[.!?:;]$/.test(lines[i])
  // A small letter goes on, unless it starts an address.
  const small = (i: number): boolean => /^\p{Ll}/u.test(lines[i]) && !/^(?:\S+@\S|\S+\.\p{L}{2,}(?:[/\s]|$))/u.test(lines[i])
  // The next word had no room there. So it is with every line of a text that was cut, and with some that somebody ended.
  const full = (i: number): boolean => lines[i].length + 1 + lines[i + 1].split(' ')[0].length > widest
  const open = (i: number): boolean => long(i) && OPEN.test(lines[i])
  // That it was cut shows where a line stops in mid-sentence. Three facts on three lines are left alone.
  const stops = lines.filter((l, i) => i > 0 && !ITEM.test(l) && full(i - 1) && ((small(i) && !ends(i - 1)) || open(i - 1))).length
  const all = lines.length > 3 && lines.every((_, i) => i === lines.length - 1 || full(i))
  const cut = stops > (widest < 50 && !all ? 1 : 0)
  const out = [lines[0]]
  for (let i = 1; i < lines.length; i++) {
    // Under a short item of a list, a small letter is what comes after the list.
    const goesOn = small(i) ? long(i - 1) || (!ends(i - 1) && !ITEM.test(out.at(-1)!)) : open(i - 1)
    if (!ITEM.test(lines[i]) && (goesOn || (cut && full(i - 1)))) out[out.length - 1] += ` ${lines[i]}`
    else out.push(lines[i])
  }
  return out.join('\n')
}
/** A longer text as paragraphs. A line break stays, unless it only wraps a pasted sentence. */
export const paragraphs = (text: string): string[] =>
  text
    .replace(/\r\n?|[\v\f\u0085\u2028\u2029]/g, '\n')
    .split(/\n\s*\n/)
    .filter((p) => p.trim())
    .map((p) => unwrapped(p.trim()))
/** That for the page, with a little air where there is an empty line. */
export const running = (text: string): string =>
  paragraphs(text)
    .map((p) => p.split('\n').map((l) => inline(l)).filter(nonEmpty).join('\\\\\n'))
    .join('\n\n\\vspace{3pt}\n')

export function prettyUrl(url: string): string {
  return url.replace(/^https?:\/\/(www\.)?/, '').replace(/^mailto:/, '').replace(/\/$/, '')
}

export const nonEmpty = (s: string | undefined): s is string => !!s && s.trim() !== ''
