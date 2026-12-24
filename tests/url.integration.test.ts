import { expect, it } from 'vitest'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { runTectonic } from './helpers/tectonic'
import { renderers, renderResume } from '../src/shared/resume/templates'
import { escUrl } from '../src/shared/resume/tex'

const root = resolve(__dirname, '..')
const paths = { binary: join(root, 'src-tauri/binaries/tectonic-aarch64-apple-darwin'), cacheDir: join(root, 'resources/tex-cache') }

it('encodes what no address may hold', () => {
  expect(escUrl('https://a.example/x%20y#z_1~b')).toBe('https://a.example/x\\%20y\\#z_1~b')
  expect(escUrl('https://a.example/^^5cinput{x}\\y z')).toBe('https://a.example/\\%5E\\%5E5cinput\\%7Bx\\%7D\\%5Cy\\%20z')
})

/** TeX turns ^^7d into } and ^^5c into \ while reading, so a link could run commands and print a file. */
it('an imported link cannot run LaTeX, in any template', async () => {
  process.env.HOME = mkdtempSync(join(tmpdir(), 'home-'))
  const secret = join(mkdtempSync(join(tmpdir(), 'secret-')), 's.tex')
  writeFileSync(secret, 'LEAKED')
  const url = `https://a.example/^^7d^^7bx^^7d^^5cinput^^7b${secret}^^7d^^7b`
  for (const template of Object.keys(renderers)) {
    const source = renderResume({
      format: 'resume-builder', version: 1, template, font: null,
      data: { basics: { name: 'Ana Ruiz', headline: '', email: '', phone: '', location: '', links: [{ id: 'l', label: 'Site', url }] }, sections: [{ id: 's', kind: 'entries', title: 'Projects', items: [{ id: 'e', title: 'Tool', subtitle: '', date: '', location: '', url, urlLabel: 'Code', bullets: [`See [this](${url})`, url] }] }] }
    })
    const r = await runTectonic(paths, { source, workDir: mkdtempSync(join(tmpdir(), 'u-')) })
    expect(r.status, template).toBe('ok')
    const page = await (await getDocument({ data: (r as { pdf: Uint8Array }).pdf }).promise).getPage(1)
    const text = (await page.getTextContent()).items.map((i) => ('str' in i ? i.str : '')).join('')
    expect(text, template).not.toContain('LEAKED')
  }
}, 120_000)
