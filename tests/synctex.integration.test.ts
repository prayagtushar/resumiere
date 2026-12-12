import { describe, expect, it } from 'vitest'
import { mkdtempSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { runTectonic } from './helpers/tectonic'
import { renderResume } from '../src/shared/resume/templates'
import { samples } from '../src/shared/resume/samples'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { formTextAt, formTextFor, lineOfText, linesAt, parseSynctex, placeLine, pointerWords, textLine, type TextRun } from '../src/shared/resume/synctex'
import { renderers } from '../src/shared/resume/templates'
import { cases } from './helpers/edgeCases'
import type { ResumeData, ResumeDoc } from '../src/shared/resume/types'

const root = resolve(__dirname, '..')
const paths = { binary: join(root, 'src-tauri/binaries/tectonic-aarch64-apple-darwin'), cacheDir: join(root, 'resources/tex-cache') }

/** The PDF's text runs, as the preview reads them with pdf.js. */
async function textRuns(pdf: Uint8Array): Promise<TextRun[][]> {
  const doc = await getDocument({ data: pdf }).promise
  const pages: TextRun[][] = []
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    const height = page.getViewport({ scale: 1 }).height
    const items = (await page.getTextContent()).items as { str?: string; transform: number[]; width: number; height: number }[]
    pages.push(items.filter((t) => t.str?.trim()).map((t) => ({ str: t.str!, x: t.transform[4], y: height - t.transform[5] - t.height, w: t.width, h: t.height })))
  }
  return pages
}

/** Name, then every entry title, company, bullet, skill row and list item: the
 *  text people double-click. Short fields like dates repeat across entries. */
const clickable = (d: ResumeData): string[] =>
  [
    d.basics.name,
    ...d.sections.flatMap((s) =>
      s.kind === 'entries'
        ? s.items.flatMap((e) => [e.title, e.subtitle, ...e.bullets])
        : s.kind === 'skills'
          ? s.items.map((r) => r.value)
          : s.kind === 'list'
            ? s.items.map((i) => i.text)
            : []
    )
  ].filter((t) => t.trim() && t.split(/\s+/).length >= 2)

describe('double-click in the PDF finds the source', () => {
  for (const id of Object.keys(samples)) {
    it(`${id}: name, titles, bullets and skills map to its LaTeX line and form field, and back`, async () => {
      const data = samples[id]
      const doc: ResumeDoc = { format: 'resume-builder', version: 1, template: id, font: null, data }
      const source = renderResume(doc)
      const workDir = mkdtempSync(join(tmpdir(), `rb-sync-${id}-`))
      const r = await runTectonic(paths, { source, workDir, synctex: true })
      expect(r.status).toBe('ok')
      const map = parseSynctex(gunzipSync(readFileSync(join(workDir, 'main.synctex.gz'))).toString('utf8'))
      const lines = source.split('\n')
      const runs = await textRuns((r as { pdf: Uint8Array }).pdf)

      const checked = clickable(data)
      for (const text of checked) {
        // The source line the template wrote this text on, as Show in PDF finds it.
        const line = lineOfText(lines, text) ?? 0
        expect(line, `${id}: "${text}" not found in the source`).toBeGreaterThan(0)

        const clicked = text.split(/\s+/).slice(0, 6).join(' ')
        const spot = placeLine(map, runs, lines, line)
        expect(spot, `${id}: line ${line} has no spot`).not.toBeNull()
        // Clicking the highlighted words leads back to the same line and field.
        const at = linesAt(map, spot!.page, spot!.x + Math.min(spot!.w / 2, 15), spot!.y + spot!.h / 2)
        expect(formTextAt(data, lines, at, clicked)?.text, `${id}: "${text}" came back via lines ${at}`).toBe(text)
        expect(textLine(lines, at, clicked), `${id}: "${text}" via ${at} spot ${JSON.stringify(spot)}`).toBe(line)
      }
    })
  }
})

describe('Show in PDF and back, on messy resumes', () => {
  const messy = ['every field filled', 'special characters everywhere', 'unicode text', 'very long values', 'sparse and blank fields', 'everything in the side column']
  for (const id of Object.keys(renderers)) {
    it(`${id}: each field is found in the PDF, and double-clicking its words opens it again`, async () => {
      const failed: string[] = []
      for (const c of messy) {
        const data = cases[c]
        const source = renderResume({ format: 'resume-builder', version: 1, template: id, font: null, data })
        const workDir = mkdtempSync(join(tmpdir(), `rb-sync-${id}-`))
        const r = await runTectonic(paths, { source, workDir, synctex: true })
        expect(r.status, `${c} compiles`).toBe('ok')
        const map = parseSynctex(gunzipSync(readFileSync(join(workDir, 'main.synctex.gz'))).toString('utf8'))
        const lines = source.split('\n')
        const runs = await textRuns((r as { pdf: Uint8Array }).pdf)
        for (const text of clickable(data)) {
          // Show in PDF from the form: the first line printing this field.
          const line = lines.findIndex((l) => formTextFor(data, l, text) === text) + 1 || lineOfText(lines, text)
          const spot = line ? placeLine(map, runs, lines, line) : null
          if (!spot) {
            failed.push(`${c}: "${text}" not shown`)
            continue
          }
          // Double-click on the field's own first word, as a person would.
          const first = text.replace(/[*`_]/g, '').split(/\s+/)[0].slice(0, 8)
          const own = runs[spot.page - 1].filter((t) => t.str.includes(first) && t.y > spot.y - 30).sort((a, b) => Math.abs(a.y - spot.y) - Math.abs(b.y - spot.y))[0]
          const x = own ? own.x + Math.min(own.w / 2, 10) : spot.x + 5
          const y = own ? own.y + own.h / 2 : spot.y + spot.h / 2
          const clicked = own ? pointerWords(own.str, own.w ? (x - own.x) / own.w : 0) : ''
          const at = linesAt(map, spot.page, x, y)
          const back = formTextAt(data, lines, at, clicked)?.text
          if (back !== text) failed.push(`${c}: "${text}" opened ${JSON.stringify(back)}`)
          // In LaTeX mode the same double-click lands on a line that prints the field.
          const tex = textLine(lines, at, clicked)
          if (!tex || formTextFor(data, lines[tex - 1], clicked) !== text) failed.push(`${c}: "${text}" went to line ${tex}: ${lines[(tex ?? 1) - 1]?.slice(0, 60)}`)
        }
      }
      expect(failed).toEqual([])
    }, 180_000)
  }
})

it('reads the words at the pointer, not a whole run of several fields', () => {
  const run = 'Lumen, Rust CLI, Online • github.com/full/lumen'
  expect(pointerWords(run, 7 / run.length)).toBe('Rust CLI, Online •')
  expect(pointerWords('Maximiliana Alexandrina', 0.9)).toBe('Maximiliana Alexandrina')
  expect(pointerWords(run, 1)).toBe('github.com/full/lumen')
})
