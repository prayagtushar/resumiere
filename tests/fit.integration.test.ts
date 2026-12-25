import { describe, expect, it } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { inflateSync } from 'node:zlib'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { runTectonic, type TectonicPaths } from './helpers/tectonic'
import { renderers, renderResume } from '../src/shared/resume/templates'
import { sampleFor } from '../src/shared/resume/samples'
import type { PageSetup, ResumeData, ResumeDoc } from '../src/shared/resume/types'

const root = resolve(__dirname, '..')
const paths: TectonicPaths = {
  binary: join(root, 'src-tauri/binaries/tectonic-aarch64-apple-darwin'),
  cacheDir: join(root, 'resources/tex-cache')
}
process.env.HOME = mkdtempSync(join(tmpdir(), 'home-'))

/** Adds `extra` one-line bullets to the first main-column entry: small steps, so
 *  "just spills onto page two" is a few lines over, which fit should absorb. */
function grow(data: ResumeData, extra: number): ResumeData {
  const d = structuredClone(data)
  const s = d.sections.find((s) => s.kind === 'entries' && s.items.length && s.column !== 'side')
  if (s && s.kind === 'entries') for (let i = 0; i < extra; i++) s.items[0].bullets.push(`Shipped improvement number ${i + 1} to the release pipeline`)
  return d
}

function pageCount(pdf: Uint8Array): number {
  const buf = Buffer.from(pdf)
  const raw = buf.toString('latin1')
  const parts = [raw]
  const re = /stream\r?\n/g
  let m: RegExpExecArray | null
  while ((m = re.exec(raw))) {
    try {
      parts.push(inflateSync(buf.subarray(m.index + m[0].length, buf.indexOf('endstream', m.index))).toString('latin1'))
    } catch {
    }
  }
  return Math.max(1, ...parts.flatMap((p) => [...p.matchAll(/\/Type\s*\/Page\b/g)].length ? [[...p.matchAll(/\/Type\s*\/Page\b/g)].length] : []))
}

async function pages(template: string, data: ResumeData, fit: PageSetup['fit'], size?: PageSetup['size']): Promise<{ pages: number; overfull: number }> {
  const doc: ResumeDoc = { format: 'resume-builder', version: 1, template, font: null, page: { paper: 'letter', fit, ...(size && { size }) }, data }
  const r = await runTectonic(paths, { source: renderResume(doc), workDir: mkdtempSync(join(tmpdir(), `fit-${template}-`)) })
  if (r.status !== 'ok') throw new Error(`${template} fit ${fit}: ${JSON.stringify(r)}`.slice(0, 800))
  const count = pageCount(r.pdf)
  const overfull = r.diagnostics.filter((d) => /Overfull \\hbox \((\d+)/.test(d.message) && Number(/\((\d+)/.exec(d.message)![1]) > 6).length
  return { pages: count, overfull }
}

describe('fit to one page', () => {
  for (const id of Object.keys(renderers)) {
    it(`${id}: each step fits more, columns and labels stay on the page`, async () => {
      const base = sampleFor(id)
      // Smallest growth that spills onto a second page at the template default.
      let extra = 0
      while ((await pages(id, grow(base, extra), 0)).pages < 2) if (++extra > 60) throw new Error(`${id} never spilled`)
      const spill = grow(base, extra)
      const last = await pages(id, spill, 3)
      expect(last.pages, `${id} still spills at the last fit step`).toBe(1)
      for (const step of [1, 2, 3] as const) expect((await pages(id, base, step)).overfull, `${id} step ${step} overflows its column`).toBe(0)
    }, 120_000)
    it(`${id}: numbers page two, and only that`, async () => {
      let extra = 0
      const long = (): ResumeDoc => ({ format: 'resume-builder', version: 1, template: id, font: null, page: { paper: 'letter', fit: 0, numbers: true }, data: grow(sampleFor(id), extra) })
      const print = async (): Promise<string[]> => {
        const r = await runTectonic(paths, { source: renderResume(long()), workDir: mkdtempSync(join(tmpdir(), `num-${id}-`)) })
        if (r.status !== 'ok') throw new Error(JSON.stringify(r).slice(0, 400))
        const doc = await getDocument({ data: r.pdf }).promise
        return Promise.all(Array.from({ length: doc.numPages }, async (_, i) => (await (await doc.getPage(i + 1)).getTextContent()).items.map((t) => ('str' in t ? t.str : '')).join(' ')))
      }
      let text = await print()
      while (text.length < 2) (extra += 12), (text = await print())
      expect(text[0]).not.toMatch(/Page\s+\d/)
      expect(text[1]).toMatch(/Page\s+2\s*$/)
    }, 120_000)
    // The smallest text needs no font that isn't in the offline bundle, and the largest stays in its columns.
    it(`${id}: prints in every text size, and with more space`, async () => {
      const base = sampleFor(id)
      for (const [fit, size] of [[-1, undefined], [-1, 'large'], [0, 'large'], [3, 'large'], [0, 'small'], [3, 'small']] as const)
        expect((await pages(id, base, fit, size)).overfull, `${id} ${size ?? 'normal'} text, step ${fit}`).toBe(0)
    }, 120_000)
  }
})
