import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'

// The window runs in the web engine of the macOS it is on, so what works here may stop the app on an older one.
test('only the build of pdf.js for older engines is used', () => {
  const src = join(import.meta.dirname, '../src')
  const files = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f))
  const imports = files.flatMap((f) => [...readFileSync(join(src, f), 'utf8').matchAll(/['"](pdfjs-dist[^'"]*)['"]/g)].map((m) => m[1]))
  expect(imports.length).toBeGreaterThan(0)
  expect(imports.filter((i) => !i.startsWith('pdfjs-dist/legacy/'))).toEqual([])
})

test('what older engines lack is filled in', async () => {
  const lost = [Promise, 'withResolvers', ArrayBuffer.prototype, 'transferToFixedLength'] as unknown as [Record<string, unknown>, string, Record<string, unknown>, string]
  delete lost[0][lost[1]]
  delete lost[2][lost[3]]
  await import('../src/renderer/src/lib/older')
  const { promise, resolve } = (Promise as unknown as { withResolvers(): { promise: Promise<number>; resolve(n: number): void } }).withResolvers()
  resolve(7)
  expect(await promise).toBe(7)
  const { buffer } = new Uint8Array([1, 2, 3, 4])
  expect([...new Uint8Array((buffer as unknown as { transferToFixedLength(n: number): ArrayBuffer }).transferToFixedLength(2))]).toEqual([1, 2])
})
