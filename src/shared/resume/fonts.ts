import type { FontChoice, FontFiles } from './types'

export const BUNDLED_FONTS: { family: string; /** The name people know it by. */ like?: string; category: string; files: FontFiles }[] = [
  { family: 'Lato', category: 'sans-serif', files: { regular: 'Lato-Regular.ttf', bold: 'Lato-Bold.ttf', italic: 'Lato-Italic.ttf', boldItalic: 'Lato-BoldItalic.ttf' } },
  { family: 'Source Sans Pro', category: 'sans-serif', files: { regular: 'SourceSansPro-Regular.otf', bold: 'SourceSansPro-Bold.otf', italic: 'SourceSansPro-RegularIt.otf', boldItalic: 'SourceSansPro-BoldIt.otf' } },
  { family: 'TeX Gyre Heros (Helvetica-like)', like: 'Helvetica style', category: 'sans-serif', files: { regular: 'texgyreheros-regular.otf', bold: 'texgyreheros-bold.otf', italic: 'texgyreheros-italic.otf', boldItalic: 'texgyreheros-bolditalic.otf' } },
  { family: 'TeX Gyre Adventor (Avant Garde-like)', like: 'Avant Garde style', category: 'sans-serif', files: { regular: 'texgyreadventor-regular.otf', bold: 'texgyreadventor-bold.otf', italic: 'texgyreadventor-italic.otf', boldItalic: 'texgyreadventor-bolditalic.otf' } },
  { family: 'XCharter', like: 'Charter', category: 'serif', files: { regular: 'XCharter-Roman.otf', bold: 'XCharter-Bold.otf', italic: 'XCharter-Italic.otf', boldItalic: 'XCharter-BoldItalic.otf' } },
  { family: 'EB Garamond', category: 'serif', files: { regular: 'EBGaramond-Regular.otf', bold: 'EBGaramond-Bold.otf', italic: 'EBGaramond-Italic.otf', boldItalic: 'EBGaramond-BoldItalic.otf' } },
  { family: 'TeX Gyre Termes (Times-like)', like: 'Times style', category: 'serif', files: { regular: 'texgyretermes-regular.otf', bold: 'texgyretermes-bold.otf', italic: 'texgyretermes-italic.otf', boldItalic: 'texgyretermes-bolditalic.otf' } },
  { family: 'TeX Gyre Pagella (Palatino-like)', like: 'Palatino style', category: 'serif', files: { regular: 'texgyrepagella-regular.otf', bold: 'texgyrepagella-bold.otf', italic: 'texgyrepagella-italic.otf', boldItalic: 'texgyrepagella-bolditalic.otf' } },
  { family: 'TeX Gyre Schola (Century-like)', like: 'Century Schoolbook style', category: 'serif', files: { regular: 'texgyreschola-regular.otf', bold: 'texgyreschola-bold.otf', italic: 'texgyreschola-italic.otf', boldItalic: 'texgyreschola-bolditalic.otf' } },
  { family: 'Latin Modern Roman (classic LaTeX)', like: 'Classic LaTeX', category: 'serif', files: { regular: 'lmroman10-regular.otf', bold: 'lmroman10-bold.otf', italic: 'lmroman10-italic.otf', boldItalic: 'lmroman10-bolditalic.otf' } },
  { family: 'TeX Gyre Cursor (Courier-like)', like: 'Courier style', category: 'monospace', files: { regular: 'texgyrecursor-regular.otf', bold: 'texgyrecursor-bold.otf', italic: 'texgyrecursor-italic.otf', boldItalic: 'texgyrecursor-bolditalic.otf' } }
]

/** What resumes are often set in, beside the fonts that come with the app. */
export const USUAL_FONTS = {
  mac: ['Arial', 'Avenir Next', 'Baskerville', 'Calibri', 'Cambria', 'Garamond', 'Georgia', 'Gill Sans', 'Helvetica Neue', 'Optima', 'Palatino', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Verdana'],
  google: ['Inter', 'Roboto', 'Open Sans', 'Montserrat', 'Raleway', 'Work Sans', 'Nunito Sans', 'IBM Plex Sans', 'Carlito', 'Arimo', 'Lora', 'Merriweather', 'Libre Baskerville', 'Crimson Pro', 'PT Serif', 'Cormorant Garamond', 'Caladea', 'Gelasio', 'Tinos']
}
/** Free fonts made to take up the same room as one people know from Word. */
export const STANDS_FOR: Record<string, string> = { Carlito: 'Calibri', Caladea: 'Cambria', Arimo: 'Arial', Tinos: 'Times New Roman', Gelasio: 'Georgia' }

/** The fonts a search finds, the closest name first. `kind` is found too: "serif". */
export function findFonts<T>(fonts: readonly T[], search: string, name: (font: T) => string, kind: (font: T) => string = () => ''): T[] {
  const q = search.trim().toLowerCase()
  const far = (font: T): number => {
    const [n, like] = [name(font).toLowerCase(), STANDS_FOR[name(font)]?.toLowerCase() ?? '']
    if (n === q || like === q) return 0
    return [n.startsWith(q), like.startsWith(q), n.includes(` ${q}`), n.includes(q) || kind(font).toLowerCase().includes(q), true].indexOf(true) + 1
  }
  return fonts.map((font) => ({ font, d: q ? far(font) : 0 })).filter((x) => x.d < 5).sort((a, b) => a.d - b.d).map((x) => x.font)
}

/** What to call a font on screen. Resumes keep the full name. */
export const fontName = (family: string): string => BUNDLED_FONTS.find((b) => b.family === family)?.like ?? family

const f = (s: string): string => s.replace(/[\\{}%#&$^_~\[\],=\/\r\n]/g, '').replace(/\.\.+/g, '.').trim()
const safeDir = (s: string): string => s.replace(/[^A-Za-z0-9_-]/g, '')

export const FONTS_DIR = 'fonts'

export function mainFontLine(font: FontChoice | null): string | null {
  if (!font || font.source === 'template') return null
  if (font.source === 'system') return `\\setmainfont{${f(font.family)}}`
  if (!font.files) return `\\setmainfont{${f(font.family)}}`
  const { regular, bold, italic, boldItalic } = font.files
  const opts: string[] = []
  if (font.source !== 'bundled' && font.dir) opts.push(`Path=${FONTS_DIR}/${safeDir(font.dir)}/`)
  if (bold) opts.push(`BoldFont={${f(bold)}}`)
  if (italic) opts.push(`ItalicFont={${f(italic)}}`)
  if (boldItalic) opts.push(`BoldItalicFont={${f(boldItalic)}}`)
  return opts.length ? `\\setmainfont{${f(regular)}}[${opts.join(',')}]` : `\\setmainfont{${f(regular)}}`
}

const SETMAINFONT = /^[ \t]*\\setmainfont\b.*$/m

export function replaceMainFont(source: string, line: string): string {
  if (SETMAINFONT.test(source)) return source.replace(SETMAINFONT, () => line)
  const fontspec = /^[ \t]*\\usepackage(\[[^\]]*\])?\{fontspec\}.*$/m
  if (fontspec.test(source)) return source.replace(fontspec, (m) => `${m}\n${line}`)
  return source.replace(/^([ \t]*\\documentclass.*)$/m, (m) => `${m}\n\\usepackage{fontspec}\n${line}`)
}
