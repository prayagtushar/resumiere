import { mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const NAME = 'resumiere-tests-'

/** What the tests write goes into one folder, which is gone when they end. Each page that is drawn has a folder in it, and
 *  there are more than a thousand in a run. */
export default function setup(): (() => void) | undefined {
  if (process.env.RESUMIERE_TESTS) return
  const { TMPDIR } = process.env
  // From a run that was stopped halfway.
  for (const d of readdirSync(tmpdir()).filter((d) => d.startsWith(NAME)).map((d) => join(tmpdir(), d)))
    if (Date.now() - (statSync(d, { throwIfNoEntry: false })?.mtimeMs ?? 0) > 6 * 3600_000) rmSync(d, { recursive: true, force: true })
  const dir = mkdtempSync(join(tmpdir(), NAME))
  process.env.TMPDIR = process.env.RESUMIERE_TESTS = dir
  return () => {
    rmSync(dir, { recursive: true, force: true })
    delete process.env.RESUMIERE_TESTS
    if (TMPDIR === undefined) delete process.env.TMPDIR
    else process.env.TMPDIR = TMPDIR
  }
}
