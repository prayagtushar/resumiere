import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Footer,
  HeadingLevel,
  LevelFormat,
  Packer,
  PageNumber,
  Paragraph,
  Tab,
  TabStopType,
  TextRun,
  type ParagraphChild
} from 'docx'
import { layoutDocument } from 'docx/layout'
import { paragraphs } from '../../../shared/resume/exports'
import { letterBlocks, letterHead } from '../../../shared/resume/letter'
import type { Basics, Entry, PageSetup, ResumeData, ResumeDoc } from '../../../shared/resume/types'
import { plainName, signedName } from '../../../shared/resume/name'
import { linkTo, MARKS, prettyUrl, STYLES } from '../../../shared/resume/tex'
import { STEP } from '../../../shared/resume/templates'
import { clean, linkOnly, tidyAll, visible } from '../../../shared/resume/templates/common'

/** On every Windows PC and Mac, and as wide as the PDF's Classic. Calibri comes only with Office. */
const FONT = 'Arial'

/** In twentieths of a point, Word's unit. Unless A4 was chosen the PDF is US Letter, so this is too. */
const PAPER = { letter: { width: 12240, height: 15840 }, a4: { width: 11906, height: 16838 } }

interface Look {
  paper: { width: number; height: number }
  /** For Word's spelling check: US English, or British on A4, as in the letter's date. */
  language: string
  margin: { top: number; bottom: number; left: number; right: number }
  /** Of the text, in half points. */
  size: number
  /** 240 is single spacing. */
  line: number
  /** Space above or below something. */
  gap(n: number): number
}

/** Text sizes in half points: small, the template's own, large. */
const TEXT = { small: 20, normal: 21, large: 23 }

/** Takes the PDF's text size and fit steps (templates/index.ts), so a resume kept to one page stays on one in Word. */
function look(page?: PageSetup): Look {
  const fit = page?.fit ?? 0
  const step = STEP[fit]
  const margin = (n: number): number => Math.round(n * step.margin)
  return {
    paper: page?.paper === 'a4' ? PAPER.a4 : PAPER.letter,
    language: page?.paper === 'a4' ? 'en-GB' : 'en-US',
    margin: { top: margin(720), bottom: margin(720), left: margin(864), right: margin(864) },
    size: TEXT[page?.size ?? 'normal'] - (fit === 3 ? 2 : 0),
    line: Math.round(240 * (step.line ?? 1)),
    gap: (n) => Math.round(n * step.gap)
  }
}

interface Style {
  bold?: boolean
  italics?: boolean
  style?: string
}

/** Without the characters that make Word call a file damaged. */
const safe = (text: string): string => text.replace(/[\x00-\x08\x0e-\x1f\x7f\ufffe\uffff]|\p{Cs}/gu, '')

/** Text as typed. */
const plain = (text: string, style?: Style): TextRun[] =>
  safe(text)
    .split('\n')
    .map((t, i) => ({ text: t.replace(/[^\S\u00a0]+/g, ' '), ...(i ? { break: 1 } : {}), ...style }))
    .filter((r) => r.text || r.break)
    .map((r) => new TextRun(r))

/** A link Word can follow, or only its text when it goes nowhere. */
function link(url: string, text: string, style?: Style): ParagraphChild[] {
  const to = linkTo(url)
  return to ? [new ExternalHyperlink({ link: to, children: runs(text, { ...style, style: 'Hyperlink' }, STYLES) })] : runs(text, style, STYLES)
}

function runs(text: string, style?: Style, marks = MARKS): ParagraphChild[] {
  const out: ParagraphChild[] = []
  let last = 0
  for (const m of text.matchAll(marks)) {
    out.push(...plain(text.slice(last, m.index), style))
    if (m[1] !== undefined) out.push(...runs(m[1], { ...style, bold: true }, marks))
    else if (m[2] !== undefined) out.push(...runs(m[2], { ...style, italics: true }, marks))
    else out.push(...link(m[4] ?? m[5], m[3] ?? m[5], style))
    last = m.index! + m[0].length
  }
  return [...out, ...plain(text.slice(last), style)]
}

const bullet = (text: string, spacing?: { before?: number; after?: number }): Paragraph =>
  new Paragraph({ numbering: { reference: 'bullets', level: 0 }, spacing, children: runs(paragraphs(text).join('\n')) })

/** A piece of a line: its text, how it looks, and where it links to. */
type Part = [text: string, style?: Style, url?: string]
const part = (text: string, style?: Style, url?: string): Part[] => (text.trim() ? [[text.trim(), style, url]] : [])
const between = (sep: string, ...groups: Part[][]): Part[] => groups.filter((g) => g.length).flatMap((g, i): Part[] => (i ? [[sep], ...g] : g))
const draw = (parts: Part[]): ParagraphChild[] => parts.flatMap(([text, style, url]) => (url ? link(url, text, style) : plain(text, style)))

const room = (l: Look): number => l.paper.width - l.margin.left - l.margin.right
/** How wide a letter of Arial is, in ems. Over a line this is within 5% of the truth. */
const wide = (c: string, bold?: boolean): number => (/[\s.,:;!'’|/()[\]ijlftrI-]/.test(c) ? 0.29 : /[mwMW@%—]/.test(c) ? 0.83 : /[\p{Lu}&]/u.test(c) ? 0.69 : bold ? 0.58 : 0.54)
/** Whether a line has room for all of this, with a gap between left and right. */
const fits = (l: Look, left: Part[], right: Part[] = []): boolean =>
  [...left, ...right].reduce((n, [text, style]) => n + [...text].reduce((w, c) => w + wide(c, style?.bold), 0), right.length ? 1 : 0) * l.size * 10 * 1.05 < room(l)

/** In the body, where applicant tracking systems look: many skip the page header. Too long for one
 *  line, it breaks before the links and not inside a phone number. */
function contacts(b: Basics, l: Look): ParagraphChild[][] {
  const own = between(' | ', part(b.email, {}, b.email), part(b.phone), part(b.location))
  const links = between(' | ', ...b.links.map((x) => part(prettyUrl(x.url.trim()), {}, x.url)))
  const all = between(' | ', own, links)
  const lines = fits(l, all) || !fits(l, own) || !fits(l, links) ? [all] : [own, links]
  return lines.filter((x) => x.length).map(draw)
}

/** A line with a date, place or link against the right margin. Without room for both, that goes on a
 *  line of its own: Word would break it in the middle. */
const spread = (l: Look, left: Part[], right: Part[], before: number, keepNext: boolean): Paragraph =>
  new Paragraph({
    keepNext,
    spacing: before ? { before } : undefined,
    tabStops: right.length ? [{ type: TabStopType.RIGHT, position: room(l) }] : undefined,
    children: right.length ? [...draw(left), new TextRun({ break: left.length && !fits(l, left, right) ? 1 : undefined, children: [new Tab()] }), ...draw(right)] : draw(left)
  })

/** As in the PDF's Classic: title and date over company and place. A missing field leaves no hole. */
function entry(e: Entry, l: Look, before: number): Paragraph[] {
  const name = part(e.title.trim() || e.subtitle, { bold: true })
  const under = part(e.title.trim() && e.subtitle, { italics: true })
  const date = part(e.date)
  const url = part(e.url.trim() && (e.urlLabel.trim() || prettyUrl(e.url.trim())), {}, e.url)
  const place = between(' • ', part(e.location), url)
  const line = between(' | ', name, under)
  const lines = linkOnly(e) && fits(l, line, url) ? [[line, url]] : linkOnly(e) ? [[name, url], [under, []]] : under.length ? [[name, date], [under, place]] : [[name, between(' | ', place, date)]]
  const heads = lines.filter(([left, right]) => left.length || right.length)
  return [
    // A title never sits alone at the foot of a page.
    ...heads.map(([left, right], i) => spread(l, left, right, i ? 0 : before, i < heads.length - 1 || e.bullets.length > 0)),
    ...e.bullets.map((b, i) => bullet(b, i || heads.length ? undefined : { before }))
  ]
}

/** Name, headline and contact lines, the same on a resume and its letter. */
function heading(b: Basics, l: Look): Paragraph[] {
  const center = { alignment: AlignmentType.CENTER }
  return [
    ...(b.name.trim() ? [new Paragraph({ ...center, heading: HeadingLevel.TITLE, children: plain(b.name.trim()) })] : []),
    ...(b.headline.trim() ? [new Paragraph({ ...center, spacing: { after: l.gap(40) }, children: plain(b.headline.trim()) })] : []),
    ...contacts(b, l).map((x) => new Paragraph({ ...center, children: x }))
  ]
}

/** The look is in Word's own styles, so changing one of them changes the whole document. */
function build(person: string, what: string, l: Look, children: Paragraph[], numbers = false): Document {
  const name = safe(person).replace(/\s+/g, ' ').trim()
  const run = { font: FONT, size: l.size, language: { value: l.language } }
  return new Document({
    title: [name, what].filter(Boolean).join(' – '),
    creator: name,
    lastModifiedBy: name,
    numbering: {
      config: [
        {
          reference: 'bullets',
          levels: Array.from({ length: 9 }, (_, level) => ({
            level,
            format: LevelFormat.BULLET,
            text: '•◦▪'[level % 3],
            alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 280 * (level + 1), hanging: 200 } } }
          }))
        }
      ]
    },
    styles: {
      default: {
        document: { run },
        title: { run: { size: 36, bold: true }, paragraph: { spacing: { after: l.gap(60) } } },
        heading1: {
          run: { size: 24, bold: true, allCaps: true },
          paragraph: { keepNext: true, outlineLevel: 0, spacing: { before: l.gap(200), after: l.gap(60) }, border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '444444', space: 2 } } }
        },
        listParagraph: { paragraph: { spacing: { before: l.gap(40) } } }
      },
      // Quick Look on a Mac takes the font from here, not from the document's defaults.
      paragraphStyles: [{ id: 'Normal', name: 'Normal', quickFormat: true, run, paragraph: { spacing: { line: l.line } } }]
    },
    sections: [
      {
        properties: { page: { size: l.paper, margin: { ...l.margin, ...(numbers && { footer: 300 }) } }, titlePage: numbers },
        // From page two on, as in the PDF: the first page has a foot of its own, with nothing in it.
        ...(numbers && { footers: { first: new Footer({ children: [new Paragraph({})] }), default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ size: 17, color: '666666', children: [name && `${plainName(name)} · `, 'Page ', PageNumber.CURRENT] })] })] }) } }),
        children: children.length ? children : [new Paragraph({})]
      }
    ]
  })
}

const pack = async (doc: Document): Promise<Uint8Array> => new Uint8Array(await (await Packer.toBlob(doc)).arrayBuffer())

export const letterToDocx = (doc: ResumeDoc): Promise<Uint8Array> => pack(letterDocument(doc))

export function letterDocument(raw: ResumeDoc): Document {
  const doc = tidyAll(raw)
  const h = letterHead(doc)
  const letter = doc.letter!
  const l: Look = { ...look(doc.page && { ...doc.page, fit: 0 }), size: TEXT[doc.page?.size ?? 'normal'] + 1, margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } }
  const para = (lines: ParagraphChild[][], before = 0): Paragraph[] =>
    lines.length ? [new Paragraph({ spacing: { before, after: 200 }, children: lines.flatMap((x, i) => (i ? [new TextRun({ break: 1 }), ...x] : x)) })] : []
  const said = (text: string): ParagraphChild[][] => (text.trim() ? [runs(text.trim())] : [])
  return build(h.name, 'Cover letter', l, [
    ...heading(doc.data.basics, l),
    ...para([plain(h.date)], 400),
    ...para(h.to.map((x) => plain(x))),
    ...para(said(letter.greeting)),
    ...letterBlocks(letter.body).flatMap((b) => ('list' in b ? b.list.map((x, i) => bullet(x, i < b.list.length - 1 ? undefined : { after: 200 })) : para(b.lines.map((x) => runs(x))))),
    ...para([...said(letter.closing), ...(letter.closing.trim() && h.name ? [[]] : []), ...(h.name ? [plain(signedName(h.name))] : [])])
  ])
}

/** `pages`: how many the PDF has. Most templates set text tighter than Word would, so this takes
 *  the first fit step, from the resume's own on, that needs no more pages than that. */
export const resumeToDocx = (raw: ResumeData, page?: PageSetup, pages?: number): Promise<Uint8Array> => pack(resumeDocument(raw, page, pages))

export function resumeDocument(raw: ResumeData, page?: PageSetup, pages = page?.onePage ? 1 : 0): Document {
  const at = (fit: PageSetup['fit']): PageSetup => ({ paper: 'letter', ...page, fit })
  const own = page?.fit ?? 0
  // With a line to spare, as no two copies of Word wrap quite alike.
  const holds = (fit: PageSetup['fit']): boolean => layoutDocument(resumeAt(raw, at(fit), [new Paragraph({})]), { guess: true }).pages.length <= pages
  return resumeAt(raw, at((pages ? ([-1, 0, 1, 2, 3] as const).find((fit) => fit >= own && holds(fit)) : undefined) ?? own))
}

function resumeAt(raw: ResumeData, page: PageSetup, spare: Paragraph[] = []): Document {
  const l = look(page)
  // The same blanks the PDF leaves out: empty entries, bullets, rows and sections.
  const data = clean(raw)
  const b = data.basics
  const children = heading(b, l)
  for (const s of visible(data.sections)) {
    // Capitals in the text too, not only in the style: some readers, our own among them, know a long heading by them.
    if (s.title.trim()) children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: plain(s.title.trim().toUpperCase()) }))
    if (s.kind === 'text') children.push(...paragraphs(s.body).map((p, i) => new Paragraph({ spacing: i ? { before: l.gap(80) } : undefined, children: runs(p) })))
    else if (s.kind === 'entries') children.push(...s.items.flatMap((e, i) => entry(e, l, i ? l.gap(100) : 0)))
    else if (s.kind === 'list') children.push(...s.items.map((x) => bullet(x.text)))
    else
      for (const r of s.items) {
        const [label, value] = [r.label.trim().replace(/:$/, ''), r.value.trim()]
        children.push(new Paragraph({ children: [...plain(label && value ? `${label}: ` : label, { bold: true }), ...runs(value)] }))
      }
  }
  return build(b.name.trim(), 'Resume', l, [...children, ...spare], page.numbers)
}
