import { readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/** Only read while the format is made, and that comes ready-made: LaTeX itself, and the hyphenation of every language. */
const FOR_THE_FORMAT = /^(?:latex\.ltx|expl3-code\.tex|(?:UnicodeData|CaseFolding|SpecialCasing)\.txt|zerohyph\.tex|(?:load)?hyph-.*|dehyph[nt]-.*)$/

const places = (cache) => {
  const data = join(cache, 'bundles/data')
  const index = readdirSync(data).find((f) => f.endsWith('.index'))
  const files = readdirSync(data, { withFileTypes: true }).find((f) => f.isDirectory()).name
  return { index: join(data, index ?? `${files}.index`), files: join(data, files), map: join(data, files, 'pdftex.map') }
}

/**
 * The engine reads two lists from top to bottom for every page: the index of 135,000 files, of which some 300 are here, and
 * the table of 38,000 fonts. Without what isn't here a page is drawn in 0.2 s instead of 0.29. The pages are the same.
 */
export function thin(cache) {
  const { index, files, map } = places(cache)
  for (const f of readdirSync(files)) if (FOR_THE_FORMAT.test(f)) rmSync(join(files, f))
  const here = new Set(readdirSync(files))
  // Names in these lists can be in any old encoding.
  const shorten = (list, keep) =>
    writeFileSync(list, readFileSync(list, 'latin1').split('\n').filter((l) => l && keep(l)).join('\n') + '\n', 'latin1')
  shorten(index, (l) => here.has(l.split(' ')[0]))
  // "cmr10 CMR10 <cmr10.pfb"
  shorten(map, (l) => !l.startsWith('%') && (here.has(`${l.split(/\s/)[0]}.tfm`) || l.split(/\s+/).some((w) => /\.(?:pfb|ttf|otf)$/.test(w) && here.has(w.replace(/^<+\[?/, '')))))
}

/** Both lists are fetched whole again before anything is added. */
export function whole(cache) {
  const { index, map } = places(cache)
  for (const f of [index, map]) rmSync(f, { force: true })
}

export const sizeOf = (dir) =>
  readdirSync(dir, { recursive: true, withFileTypes: true }).reduce((n, f) => n + (f.isFile() ? statSync(join(f.parentPath, f.name)).size : 0), 0)
