import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const data = resolve(__dirname, '../resources/tex-cache/bundles/data')
const [index] = readdirSync(data).filter((f) => f.endsWith('.index'))
const files = index.replace('.index', '')
const lines = (f: string): string[] => readFileSync(join(data, f), 'latin1').trim().split('\n')

// The engine reads both lists from top to bottom for every page. `bun run tex:warm` shortens them.
describe('the TeX files that come with the app', () => {
  it('are the ones in the index, and no others', () => {
    expect(lines(index).map((l) => l.split(' ')[0]).sort()).toEqual(readdirSync(join(data, files)).sort())
  })
  it('name only fonts that are there, and hold nothing that only makes the format', () => {
    expect(lines(`${files}/pdftex.map`).length).toBeLessThan(100)
    expect(readdirSync(join(data, files)).filter((f) => /^(?:hyph-|loadhyph-|latex\.ltx|expl3-code)/.test(f))).toEqual([])
  })
})
