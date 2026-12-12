import { describe, expect, it } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { runTectonic, type TectonicPaths } from './helpers/tectonic'
import { renderers, renderResume } from '../src/shared/resume/templates'
import { samples } from '../src/shared/resume/samples'
import type { ResumeData } from '../src/shared/resume/types'
import { cases } from './helpers/edgeCases'
import { clean, visible } from '../src/shared/resume/templates/common'
import { prettyUrl } from '../src/shared/resume/tex'

const root = resolve(__dirname, '..')
const paths: TectonicPaths = { binary: join(root, 'src-tauri/binaries/tectonic-aarch64-apple-darwin'), cacheDir: join(root, 'resources/tex-cache') }
process.env.HOME = mkdtempSync(join(tmpdir(), 'home-'))

// Tectonic alone records Source Sans's shared Greek/IPA glyphs as IPA; the app's
// post-compile pass (src-tauri/src/pdf_text.rs, tested there) maps them back.
const IPA: Record<string, string> = { ɑ: 'α', ꞵ: 'β', ɣ: 'γ', ɩ: 'ι', ʊ: 'υ', ɸ: 'φ', ꭓ: 'χ', '∆': 'Δ', '‐': '-', '‑': '-' }
const words = (s: string): string[] => (s.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => w.length > 1)
const stripMd = (s: string): string => s.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')

function fields(raw: ResumeData): { where: string; text: string }[] {
  const d = clean(raw)
  const out: { where: string; text: string }[] = []
  const b = d.basics
  for (const k of ['name', 'headline', 'email', 'phone', 'location'] as const) out.push({ where: k, text: b[k] })
  for (const l of b.links) out.push({ where: 'link', text: prettyUrl(l.url) })
  for (const s of visible(d.sections)) {
    out.push({ where: 'section title', text: s.title })
    if (s.kind === 'text') out.push({ where: s.title, text: stripMd(s.body) })
    if (s.kind === 'entries')
      for (const e of s.items) {
        for (const k of ['title', 'subtitle', 'date', 'location'] as const) out.push({ where: `${s.title}.${k}`, text: e[k] })
        if (e.urlLabel) out.push({ where: `${s.title}.urlLabel`, text: e.urlLabel })
        for (const x of e.bullets) out.push({ where: `${s.title}.bullet`, text: stripMd(x) })
      }
    if (s.kind === 'skills') for (const r of s.items) out.push({ where: `${s.title}.skill`, text: `${r.label} ${r.value}` })
    if (s.kind === 'list') for (const r of s.items) out.push({ where: `${s.title}.item`, text: stripMd(r.text) })
  }
  return out
}

async function pdfWords(pdf: Uint8Array): Promise<{ set: Set<string>; joined: string }> {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const doc = await getDocument({ data: pdf }).promise
  let text = ''
  const fix = (t: string): string => t.replace(/[ɑꞵɣɩʊɸꭓ∆‐‑]/g, (c) => IPA[c])
  for (let p = 1; p <= doc.numPages; p++)
    for (const i of (await (await doc.getPage(p)).getTextContent()).items as { str: string; hasEOL: boolean }[]) text += fix(i.str) + (i.hasEOL ? '\n' : '')
  const joined = text.normalize('NFKC').toLowerCase().replace(/[-‐]\n/g, '').replace(/[^\p{L}\p{N}]/gu, '')
  return { set: new Set(words(text.replace(/[-‐]\n/g, ''))), joined }
}

/**
 * Everything typed into the form reaches the PDF. Bare https:// is shortened on
 * purpose (the link stays clickable), so the scheme is not required.
 */
describe('every field a person fills in is printed', () => {
  const all = { ...Object.fromEntries(Object.entries(samples).map(([k, v]) => [`sample ${k}`, v])), ...cases }
  for (const template of Object.keys(renderers)) {
    it(template, async () => {
      const missing: string[] = []
      for (const [name, data] of Object.entries(all)) {
        const source = renderResume({ format: 'resume-builder', version: 1, template, font: null, page: { paper: 'letter', fit: 0 }, data })
        const r = await runTectonic(paths, { source, workDir: mkdtempSync(join(tmpdir(), 'fid-')) })
        if (r.status !== 'ok') {
          missing.push(`${name}: does not compile`)
          continue
        }
        const { set, joined } = await pdfWords(r.pdf)
        for (const f of fields(data)) {
          const miss = words(f.text).filter((w) => w !== 'https' && w !== 'http' && !set.has(w) && !joined.includes(w))
          if (miss.length) missing.push(`${name} | ${f.where}: ${miss.slice(0, 6).join(' ')}`)
        }
      }
      expect(missing).toEqual([])
    }, 300_000)
  }
})
