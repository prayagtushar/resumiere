import { describe, expect, it } from 'vitest'
import { mkdtempSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { runTectonic } from './helpers/tectonic'
import { renderResume } from '../src/shared/resume/templates'
import { samples } from '../src/shared/resume/samples'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { formTextAt, lineOfText, linesAt, parseSynctex, placeLine, textLine, type TextRun } from '../src/shared/resume/synctex'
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
