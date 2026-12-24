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

const SYS = '/System/Library/Fonts/'
const MORE = '/System/Library/Fonts/Supplemental/'

/** Scripts no bundled font has: the macOS font for each, and where its regular weight sits in the file. */
const SCRIPTS: { id: string; range: string; dir: string; file: string; options: string; rtl?: boolean }[] = [
  { id: 'Arab', range: '\\u0600-\\u06FF\\u0750-\\u077F\\u08A0-\\u08FF\\uFB50-\\uFDFF\\uFE70-\\uFEFC', dir: MORE, file: 'Arial.ttf', options: 'Script=Arabic', rtl: true },
  { id: 'Hebr', range: '\\u0590-\\u05FF\\uFB1D-\\uFB4F', dir: MORE, file: 'Arial.ttf', options: 'Script=Hebrew', rtl: true },
  { id: 'Deva', range: '\\u0900-\\u097F\\uA8E0-\\uA8FF', dir: SYS, file: 'Kohinoor.ttc', options: 'Script=Devanagari' },
  { id: 'Beng', range: '\\u0980-\\u09FF', dir: SYS, file: 'KohinoorBangla.ttc', options: 'Script=Bengali' },
  { id: 'Guru', range: '\\u0A00-\\u0A7F', dir: SYS, file: 'MuktaMahee.ttc', options: 'Script=Gurmukhi' },
  { id: 'Gujr', range: '\\u0A80-\\u0AFF', dir: SYS, file: 'KohinoorGujarati.ttc', options: 'Script=Gujarati,FontIndex=3' },
  { id: 'Orya', range: '\\u0B00-\\u0B7F', dir: SYS, file: 'NotoSansOriya.ttc', options: 'Script=Oriya' },
  { id: 'Taml', range: '\\u0B80-\\u0BFF', dir: MORE, file: 'Arial Unicode.ttf', options: 'Script=Tamil' },
  { id: 'Telu', range: '\\u0C00-\\u0C7F', dir: SYS, file: 'KohinoorTelugu.ttc', options: 'Script=Telugu' },
  { id: 'Knda', range: '\\u0C80-\\u0CFF', dir: SYS, file: 'NotoSansKannada.ttc', options: 'Script=Kannada,FontIndex=3' },
  { id: 'Mlym', range: '\\u0D00-\\u0D7F', dir: MORE, file: 'Malayalam Sangam MN.ttc', options: 'Script=Malayalam' },
  { id: 'Sinh', range: '\\u0D80-\\u0DFF', dir: MORE, file: 'Sinhala Sangam MN.ttc', options: 'Script=Sinhala' },
  { id: 'Thai', range: '\\u0E00-\\u0E7F', dir: MORE, file: 'Arial Unicode.ttf', options: 'Script=Thai' },
  { id: 'Laoo', range: '\\u0E80-\\u0EFF', dir: MORE, file: 'Lao Sangam MN.ttf', options: 'Script=Lao' },
  { id: 'Mymr', range: '\\u1000-\\u109F\\uAA60-\\uAA7F', dir: SYS, file: 'NotoSansMyanmar.ttc', options: 'Script=Myanmar,FontIndex=6' },
  { id: 'Khmr', range: '\\u1780-\\u17FF', dir: MORE, file: 'Khmer Sangam MN.ttf', options: 'Script=Khmer,Scale=0.9' },
  { id: 'Ethi', range: '\\u1200-\\u139F', dir: MORE, file: 'KefaIII.ttf', options: 'Script=Ethiopic' },
  { id: 'Geor', range: '\\u10A0-\\u10FF\\u1C90-\\u1CBF', dir: SYS, file: 'SFGeorgian.ttf', options: 'Script=Georgian' },
  { id: 'Armn', range: '\\u0530-\\u058F\\uFB13-\\uFB17', dir: SYS, file: 'NotoSansArmenian.ttc', options: 'Script=Armenian,FontIndex=6' }
]
/** Joiners inside a word belong to the word. */
const RUNS = SCRIPTS.map((s) => ({ ...s, run: new RegExp(`[${s.range}][${s.range}\\u0300-\\u036F\\u200C\\u200D\\u25CC]*`, 'g') }))
const ANY_SCRIPT = new RegExp(`[${SCRIPTS.map((s) => s.range).join('')}]`)
const RTL = new RegExp(`[${SCRIPTS.filter((s) => s.rtl).map((s) => s.range).join('')}]`)

const fonts = (t: string): string => RUNS.reduce((out, s) => out.replace(s.run, (w) => `\\rb${s.id}{"${w.codePointAt(0)!.toString(16).toUpperCase()}}{${w}}`), t)

/** Escaped text in pieces that can't be split, each marked right-to-left, left-to-right, number or neither. */
const pieces = (plain: string): { t: string; dir: 'R' | 'L' | 'D' | '' }[] =>
  (plain.match(/\\[a-zA-Z]+\{\}|\\mbox\{-\}|\u0000\d+\u0000|\\.|[\s\S]/gu) ?? []).map((t) => ({
    t,
    dir: t.length > 2 || t[0] === '\\' ? '' : RTL.test(t) ? 'R' : /\p{L}/u.test(t) ? 'L' : /\d/.test(t) ? 'D' : ''
  }))

/** Does the text start in a right-to-left script? */
export const startsRtl = (text: string): boolean => RTL.test(text.match(/\p{L}/u)?.[0] ?? '')

/** Marks the parts of a text that run against `base`, the direction of what's around them. */
function direct(plain: string, base: 'L' | 'R'): string {
  if (!ANY_SCRIPT.test(plain) && base === 'L') return plain
  const p = pieces(plain)
  const wrap = (from: number, to: number, inside: 'L' | 'R'): string => {
    let out = ''
    let i = from
    while (i <= to) {
      // A run starts at a letter (or a number, inside right-to-left text) and ends at the last one before the text turns back.
      const starts = inside === 'L' ? p[i].dir === 'R' : p[i].dir === 'L' || p[i].dir === 'D'
      if (!starts) {
        out += p[i++].t
        continue
      }
      let end = i
      for (let j = i + 1; j <= to && p[j].dir !== (inside === 'L' ? 'L' : 'R'); j++) if (p[j].dir === (inside === 'L' ? 'R' : 'L') || p[j].dir === 'D' || (inside === 'R' && j === end + 1 && /^(\\[%#]|[+°])$/.test(p[j].t))) if (inside === 'R' || p[j].dir === 'R') end = j
      out += inside === 'L' ? `\\rbrtl{${wrap(i, end, 'R')}}` : `\\rbltr{${p.slice(i, end + 1).map((x) => x.t).join('')}}`
      i = end + 1
    }
    return out
  }
  return fonts(wrap(0, p.length - 1, base))
}

/** Fonts and direction for the scripts a document uses; empty when it uses none. */
export function scriptPreamble(tex: string): string {
  const used = SCRIPTS.filter((s) => tex.includes(`\\rb${s.id}{`) && !tex.includes(`\\newcommand\\rb${s.id}`))
  if (!used.length) return ''
  const font = (s: (typeof SCRIPTS)[number]): string => {
    const load = (dir: string, file: string, options: string): string => `\\newfontfamily\\rb${s.id}font{${file}}[Path=${dir},Scale=MatchLowercase,${options},BoldFont={${file}},BoldFeatures={${options},FakeBold=2},ItalicFont={${file}},BoldItalicFont={${file}},BoldItalicFeatures={${options},FakeBold=2}]`
    const spare = `\\IfFileExists{${MORE}Arial Unicode.ttf}{${load(MORE, 'Arial Unicode.ttf', s.options.replace(/,FontIndex=\d+/, ''))}}{\\let\\rb${s.id}font\\relax}`
    return `\\IfFileExists{${s.dir}${s.file}}{${load(s.dir, s.file, s.options)}}{${spare}}
\\newcommand\\rb${s.id}[2]{\\iffontchar\\font#1\\relax#2\\else{\\rb${s.id}font#2}\\fi}
`
  }
  const rtl = tex.includes('\\rbrtl{') && !tex.includes('\\newcommand\\rbrtl') ? '\\TeXXeTstate=1\n\\newcommand\\rbrtl[1]{\\beginR#1\\endR{}}\n\\newcommand\\rbltr[1]{\\beginL#1\\endL{}}\n' : ''
  return used.map(font).join('') + rtl
}

/** One emoji as people type it: a pictograph shown as emoji by default, or one
 *  asked for with U+FE0F, a flag or a keycap, plus skin tones and ZWJ joins (👩‍💻). */
const EMOJI = /(?:\p{Regional_Indicator}{2}|[#*0-9]\uFE0F?\u20E3|(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F)[\u{1F3FB}-\u{1F3FF}\uFE0F\u{E0020}-\u{E007F}]*(?:\u200D\p{Extended_Pictographic}\uFE0F?[\u{1F3FB}-\u{1F3FF}]?)*)+/gu

export function esc(text: string): string {
  return startsRtl(text) ? `\\rbrtl{${escIn(text, 'R')}}` : escIn(text, 'L')
}

function escIn(text: string, base: 'L' | 'R'): string {
  const wrap = (t: string): string => `\\rbfb{"${t.codePointAt(0)!.toString(16).toUpperCase()}}{${t}}`
  // Emoji go to the bundled emoji font first, so the symbol fallback below never
  // splits a sequence. Placeholders keep them out of that pass.
  const emoji: string[] = []
  const plain = escPlain(text.replace(/\u0000/g, '')).replace(EMOJI, (e) => `\u0000${emoji.push(e) - 1}\u0000`)
  // A font has all of a CJK run or none of it; Greek and Cyrillic coverage is often
  // partial (Heros has Ε but not ά), so those are checked letter by letter.
  return direct(plain, base)
    .replace(FALLBACK_RUN, (run) => (/^[\u2E80-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFFEF]/.test(run) ? wrap(run) : [...run].map(wrap).join('')))
    .replace(/\u0000(\d+)\u0000/g, (_, i) => `\\rbemoji{${emoji[Number(i)]}}`)
}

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

/** An address safe inside \\href. TeX reads ^^5c as a backslash even there, so ^ and
 *  everything else no address may hold is percent-encoded, not passed on. */
export function escUrl(url: string): string {
  return url.replace(/[%#\s\\{}^\x00-\x1f\x7f]/g, (c) => (c === '%' || c === '#' ? `\\${c}` : encodeURIComponent(c).replace(/%/g, '\\%')))
}

/** A URL typed into running text: clickable, and allowed to wrap after / . - _ ? & =
 *  so a long one cannot push past the margin. */
function bareUrl(url: string): string {
  const label = url.replace(/^https?:\/\//, '').split(/(?<=[/.\-_?&=])/).map(esc).join('\\allowbreak{}')
  return `\\href{${escUrl(url)}}{${label}}`
}

export function inline(text: string): string {
  return startsRtl(text) ? `\\rbrtl{${inlineIn(text, 'R')}}` : inlineIn(text, 'L')
}

function inlineIn(text: string, base: 'L' | 'R'): string {
  const esc = (t: string): string => escIn(t, base)
  const out: string[] = []
  const re = /\*\*(.+?)\*\*|\*(.+?)\*|\[([^\]]+)\]\(([^)\s]+)\)|(https?:\/\/[^\s<>()]*[^\s<>().,;:!?'"])/g
  let last = 0
  for (const m of text.matchAll(re)) {
    out.push(esc(text.slice(last, m.index)))
    if (m[1] !== undefined) out.push(`\\textbf{${inlineIn(m[1], base)}}`)
    else if (m[2] !== undefined) out.push(`\\textit{${inlineIn(m[2], base)}}`)
    else if (m[5] !== undefined) out.push(base === 'R' ? `\\rbltr{${bareUrl(m[5])}}` : bareUrl(m[5]))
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
