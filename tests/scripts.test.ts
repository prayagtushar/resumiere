import { describe, expect, it } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { contentChecks } from '../src/shared/resume/checks'
import { esc, inline, scriptPreamble } from '../src/shared/resume/tex'
import { renderers, renderResume } from '../src/shared/resume/templates'
import { newLetter, renderLetter } from '../src/shared/resume/letter'
import { runTectonic } from './helpers/tectonic'
import type { ResumeDoc } from '../src/shared/resume/types'

/** The same with the font macros taken off, to read the directions. */
const plain = (t: string): string => t.replace(/\\rb[A-Z][a-z]{3}\{"[0-9A-F]+\}\{([^}]*)\}/g, '$1')

describe('scripts the bundled fonts lack', () => {
  it('leaves Latin text as it was', () => {
    expect(esc('Led 5 & won 40%')).toBe('Led 5 \\& won 40\\%')
    expect(scriptPreamble(esc('Łódź, 50%'))).toBe('')
  })
  it('gives each word the font for its script', () => {
    expect(esc('Go प्रिया')).toBe('Go \\rbDeva{"92A}{प्रिया}')
    const pre = scriptPreamble(esc('प्रिया'))
    expect(pre).toContain('Kohinoor.ttc')
    expect(pre).not.toContain('beginR')
  })
  it('keeps numbers and English readable inside right-to-left text', () => {
    expect(plain(esc('خفض 40% في 2020-2022.'))).toBe('\\rbrtl{خفض \\rbltr{40\\%} في \\rbltr{2020-2022}.}')
    expect(plain(esc('عمل مع Google Cloud لمدة 3 سنوات'))).toBe('\\rbrtl{عمل مع \\rbltr{Google Cloud} لمدة \\rbltr{3} سنوات}')
    expect(plain(esc('Worked in תל אביב for 3 years'))).toBe('Worked in \\rbrtl{תל אביב} for 3 years')
    expect(plain(esc('Team שלום 5 שלום, then 6'))).toBe('Team \\rbrtl{שלום \\rbltr{5} שלום}, then 6')
  })
  it('keeps one direction across bold and links', () => {
    expect(plain(inline('قاد **فريق Go** من [هنا](https://a.example)'))).toBe('\\rbrtl{قاد \\textbf{فريق \\rbltr{Go}} من \\href{https://a.example}{هنا}}')
  })
  it('warns that some of them copy out of a PDF badly', () => {
    const doc = (name: string): ResumeDoc => ({ format: 'resume-builder', version: 1, template: 'classic', font: null, data: { basics: { name, headline: '', email: 'a@b.co', phone: '', location: '', links: [] }, sections: [] } })
    const ids = (n: string): string[] => contentChecks(doc(n)).map((c) => c.id)
    expect(ids('प्रिया')).toContain('script-order')
    expect(ids('أحمد')).not.toContain('script-order')
    expect(ids('Zoë')).not.toContain('script-order')
  })
  it('puts emoji back where they were', () => {
    expect(plain(esc('הצוות 🎉 שלי'))).toBe('\\rbrtl{הצוות \\rbemoji{🎉} שלי}')
  })
})

const root = resolve(__dirname, '..')
const paths = { binary: join(root, 'src-tauri/binaries/tectonic-aarch64-apple-darwin'), cacheDir: join(root, 'resources/tex-cache') }
process.env.HOME = mkdtempSync(join(tmpdir(), 'home-'))
const MIXED = ['प्रिया ने **क्षेत्रीय** कार्यक्रम', 'قاد **فريق Go** وخفّض 40% خلال 2020-2022', 'הובלת צוות 🎉 של Acme & Co', 'தமிழ் বাংলা ગુજરાતી తెలుగు ಕನ್ನಡ മലയാളം ਪੰਜਾਬੀ ଓଡ଼ିଆ සිංහල', 'ไทย ລາວ ខ្មែរ မြန်မာ አማርኛ ქართული հայերեն']

describe('in every template', () => {
  for (const template of Object.keys(renderers))
    it(template, async () => {
      for (const name of ['प्रिया शर्मा', 'أحمد العلي', 'ნინო ბერიძე']) {
        const doc: ResumeDoc = {
          format: 'resume-builder', version: 1, template, font: null, letter: { ...newLetter(MIXED.join('\n\n')), to: 'דנה לוי' },
          data: { basics: { name, headline: name, email: 'a@example.com', phone: '', location: name, links: [] }, sections: [{ id: 'a', kind: 'entries', title: name, items: [{ id: 'b', title: name, subtitle: name, date: '2020', location: '', url: '', urlLabel: '', bullets: MIXED }] }, { id: 's', kind: 'skills', title: name, items: [{ id: 'c', label: name, value: `${name}, Go` }] }] }
        }
        for (const source of [renderResume(doc), renderLetter(doc)]) {
          const r = await runTectonic(paths, { source, workDir: mkdtempSync(join(tmpdir(), `s-${template}-`)) })
          expect(r.status, JSON.stringify(r.status === 'cancelled' ? '' : r.diagnostics.slice(0, 3))).toBe('ok')
          if (r.status === 'ok') expect(r.diagnostics.filter((d) => /no glyph|missing character|could not represent/i.test(d.message)).map((d) => d.message)).toEqual([])
        }
      }
    }, 120_000)
})
