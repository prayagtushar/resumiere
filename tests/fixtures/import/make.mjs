// Prints the .html resumes here as PDFs with Chrome, the way people save them from a browser.
// Only needed after changing one: node tests/fixtures/import/make.mjs <folder with playwright-core>
import { readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
const here = import.meta.dirname
const { chromium } = createRequire(join(process.argv[2] ?? here, 'x.js'))('playwright-core')
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage()
for (const f of readdirSync(here).filter((n) => n.endsWith('.html'))) {
  await page.goto(`file://${join(here, f)}`)
  await page.pdf({ path: join(here, f.replace('.html', '.pdf')), format: 'Letter', margin: { top: '.6in', bottom: '.6in', left: '.7in', right: '.7in' } })
}
await browser.close()
