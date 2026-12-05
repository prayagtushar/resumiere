import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Packer,
  Paragraph,
  TabStopPosition,
  TabStopType,
  TextRun,
  type ParagraphChild
} from 'docx'
import type { Entry, ResumeData } from '../../../shared/resume/types'
import { prettyUrl } from '../../../shared/resume/tex'

const FONT = 'Calibri'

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
    spacing: { before: 240, after: 80 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '444444', space: 2 } },
    children: [new TextRun({ text: title.toUpperCase(), bold: true, size: 24, font: FONT })]
  })

const split = (left: ParagraphChild[], right: string, opts: { italics?: boolean } = {}): Paragraph =>
  new Paragraph({
    tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX }],
    children: [...left, new TextRun({ text: right ? `\t${right}` : '', font: FONT, italics: opts.italics })]
  })

function entry(e: Entry): Paragraph[] {
  const out: Paragraph[] = []
  const right = e.url ? prettyUrl(e.urlLabel || e.url) : e.date
  out.push(split([new TextRun({ text: e.title, bold: true, font: FONT })], right))
  const sub = [e.subtitle, e.url ? e.date : ''].filter(Boolean).join(' · ')
  if (sub || e.location) out.push(split(runs(sub, { italics: true }), e.location, { italics: true }))
  for (const b of e.bullets.filter((x) => x.trim()))
    out.push(new Paragraph({ bullet: { level: 0 }, children: runs(b) }))
  out.push(new Paragraph({ spacing: { after: 60 }, children: [] }))
  return out
}

export async function resumeToDocx(data: ResumeData): Promise<Uint8Array> {
  const { basics } = data
  const contact = [basics.email, basics.phone, basics.location, ...basics.links.map((l) => prettyUrl(l.url))]
    .filter(Boolean)
    .join('  |  ')
  const children: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: basics.name, bold: true, size: 40, font: FONT })]
    })
  ]
  if (basics.headline)
    children.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: basics.headline, size: 24, font: FONT })] }))
  children.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: contact, size: 18, font: FONT })] }))

  for (const s of data.sections) {
    if (s.kind === 'text' ? !s.body.trim() : s.items.length === 0) continue
    children.push(heading(s.title))
    if (s.kind === 'text') children.push(new Paragraph({ children: runs(s.body) }))
    else if (s.kind === 'entries') s.items.forEach((e) => children.push(...entry(e)))
    else if (s.kind === 'skills')
      s.items.forEach((r) => children.push(new Paragraph({ children: [new TextRun({ text: `${r.label}: `, bold: true, font: FONT }), ...runs(r.value)] })))
    else s.items.forEach((l) => children.push(new Paragraph({ bullet: { level: 0 }, children: runs(l.text) })))
  }

  const doc = new Document({
    styles: { default: { document: { run: { font: FONT, size: 21 } } } },
    sections: [{ properties: { page: { margin: { top: 720, bottom: 720, left: 864, right: 864 } } }, children }]
  })
  return new Uint8Array(await (await Packer.toBlob(doc)).arrayBuffer())
}
