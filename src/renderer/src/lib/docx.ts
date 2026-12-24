import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  HeadingLevel,
  Packer,
  Paragraph,
  TabStopType,
  TextRun,
  type ParagraphChild
} from 'docx'
import { letterBlocks, letterHead } from '../../../shared/resume/letter'
import type { Entry, PageSetup, ResumeData, ResumeDoc } from '../../../shared/resume/types'
import { prettyUrl } from '../../../shared/resume/tex'
import { clean, visible } from '../../../shared/resume/templates/common'

const FONT = 'Calibri'

/** In twentieths of a point, Word's unit. Unless A4 was chosen the PDF is US Letter, so this is too. */
const SIZE = { letter: { width: 12240, height: 15840 }, a4: { width: 11906, height: 16838 } }
const sizeOf = (page: PageSetup | undefined): { width: number; height: number } => (page?.paper === 'a4' ? SIZE.a4 : SIZE.letter)
const SIDE = 864
/** Bullets as tight as in the PDF; Word's own indent is half an inch. */
const BULLET = { bullet: { level: 0 }, indent: { left: 300, hanging: 200 } }

function runs(text: string, base: { bold?: boolean; italics?: boolean; size?: number } = {}): ParagraphChild[] {
  const out: ParagraphChild[] = []
  const re = /\*\*(.+?)\*\*|\*(.+?)\*|\[([^\]]+)\]\(([^)\s]+)\)/g
  let last = 0
  for (const m of text.matchAll(re)) {
    if (m.index! > last) out.push(new TextRun({ text: text.slice(last, m.index), font: FONT, ...base }))
    if (m[1] !== undefined) out.push(...runs(m[1], { ...base, bold: true }))
    else if (m[2] !== undefined) out.push(...runs(m[2], { ...base, italics: true }))
    else
      out.push(
        new ExternalHyperlink({
          link: m[4],
          children: [new TextRun({ text: m[3], style: 'Hyperlink', font: FONT, ...base })]
        })
      )
    last = m.index! + m[0].length
  }
  if (last < text.length) out.push(new TextRun({ text: text.slice(last), font: FONT, ...base }))
  return out
}

const heading = (title: string): Paragraph =>
  new Paragraph({
    // A real heading: screen readers, Word's outline and applicant tracking systems look for one.
    heading: HeadingLevel.HEADING_1,
    keepNext: true,
    spacing: { before: 200, after: 80 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '444444', space: 2 } },
    children: [new TextRun({ text: title.toUpperCase(), bold: true, size: 24, font: FONT, color: '000000' })]
  })

const link = (url: string, text: string, size?: number): ParagraphChild =>
  new ExternalHyperlink({ link: url, children: [new TextRun({ text, style: 'Hyperlink', font: FONT, size })] })

const split = (left: ParagraphChild[], right: string | ParagraphChild[], width: number, opts: { italics?: boolean; before?: number; keepNext?: boolean } = {}): Paragraph =>
  new Paragraph({
    keepNext: opts.keepNext,
    spacing: { before: opts.before ?? 0 },
    tabStops: [{ type: TabStopType.RIGHT, position: width }],
    children:
      typeof right === 'string'
        ? [...left, new TextRun({ text: right ? `\t${right}` : '', font: FONT, italics: opts.italics })]
        : [...left, new TextRun({ text: '\t', font: FONT }), ...right]
  })

function entry(e: Entry, first: boolean, width: number): Paragraph[] {
  const out: Paragraph[] = []
  // The link keeps its address: a label alone would leave nothing to follow on paper.
  const right = e.url.trim() ? [link(e.url, e.urlLabel.trim() || prettyUrl(e.url))] : e.date
  // A title never sits alone at the foot of a page.
  const bullets = e.bullets.filter((x) => x.trim())
  const sub = [e.subtitle, e.url ? e.date : ''].filter(Boolean).join(' · ')
  out.push(split([new TextRun({ text: e.title, bold: true, font: FONT })], right, width, { before: first ? 0 : 120, keepNext: !!(sub || e.location || bullets.length) }))
  if (sub || e.location) out.push(split(runs(sub, { italics: true }), e.location, width, { italics: true, keepNext: bullets.length > 0 }))
  for (const b of bullets)
    out.push(new Paragraph({ ...BULLET, children: runs(b) }))
  return out
}

export async function letterToDocx(doc: ResumeDoc): Promise<Uint8Array> {
  const h = letterHead(doc)
  const l = doc.letter!
  const para = (lines: ParagraphChild[][], after = 200): Paragraph =>
    new Paragraph({ spacing: { after }, children: lines.flatMap((x, i) => (i ? [new TextRun({ text: '', break: 1 }), ...x] : x)) })
  const children: Paragraph[] = [
    new Paragraph({ spacing: { after: 40 }, children: [new TextRun({ text: h.name, bold: true, size: 36, font: FONT })] }),
    ...(h.headline ? [new Paragraph({ spacing: { after: 40 }, children: [new TextRun({ text: h.headline, size: 23, font: FONT })] })] : []),
    new Paragraph({ spacing: { after: 400 }, children: [new TextRun({ text: h.contact, size: 19, font: FONT })] }),
    para([runs(h.date)]),
    ...(h.to.length ? [para(h.to.map((x) => runs(x)))] : []),
    ...(l.greeting.trim() ? [para([runs(l.greeting.trim())])] : []),
    ...letterBlocks(l.body).flatMap((b) => ('list' in b ? b.list.map((t) => new Paragraph({ ...BULLET, spacing: { after: 80 }, children: runs(t) })) : [para(b.lines.map((x) => runs(x)))])),
    para([...(l.closing.trim() ? [runs(l.closing.trim())] : []), runs(''), runs(h.name)])
  ]
  const out = new Document({
    styles: { default: { document: { run: { font: FONT, size: 22 } } } },
    sections: [{ properties: { page: { size: sizeOf(doc.page), margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } } }, children }]
  })
  return new Uint8Array(await (await Packer.toBlob(out)).arrayBuffer())
}

export async function resumeToDocx(raw: ResumeData, page?: PageSetup): Promise<Uint8Array> {
  const size = sizeOf(page)
  // The same blanks the PDF leaves out: empty entries, bullets, rows and sections.
  const data = clean(raw)
  const { basics } = data
  const contact: ParagraphChild[] = [
    basics.email.trim() ? link(`mailto:${basics.email.trim()}`, basics.email.trim(), 18) : null,
    ...[basics.phone, basics.location].filter((t) => t.trim()).map((t) => new TextRun({ text: t, size: 18, font: FONT })),
    ...basics.links.filter((l) => l.url.trim()).map((l) => link(l.url, prettyUrl(l.url), 18))
  ]
    .filter((c): c is ParagraphChild => c !== null)
    .flatMap((c, i) => (i ? [new TextRun({ text: '  |  ', size: 18, font: FONT }), c] : [c]))
  const children: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: basics.name, bold: true, size: 40, font: FONT })]
    })
  ]
  if (basics.headline)
    children.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: basics.headline, size: 24, font: FONT })] }))
  children.push(new Paragraph({ alignment: AlignmentType.CENTER, children: contact }))

  for (const s of visible(data.sections)) {
    if (s.title.trim()) children.push(heading(s.title))
    if (s.kind === 'text') children.push(new Paragraph({ children: runs(s.body) }))
    else if (s.kind === 'entries') s.items.forEach((e, i) => children.push(...entry(e, !i, size.width - 2 * SIDE)))
    else if (s.kind === 'skills')
      s.items
        .filter((r) => r.label.trim() || r.value.trim())
        .forEach((r) => {
          const label = r.label.trim() ? [new TextRun({ text: r.value.trim() ? `${r.label}: ` : r.label, bold: true, font: FONT })] : []
          children.push(new Paragraph({ children: [...label, ...runs(r.value)] }))
        })
    else s.items.filter((l) => l.text.trim()).forEach((l) => children.push(new Paragraph({ ...BULLET, children: runs(l.text) })))
  }

  const doc = new Document({
    styles: { default: { document: { run: { font: FONT, size: 21 } } } },
    sections: [{ properties: { page: { size, margin: { top: 720, bottom: 720, left: SIDE, right: SIDE } } }, children }]
  })
  return new Uint8Array(await (await Packer.toBlob(doc)).arrayBuffer())
}
