import { describe, expect, it } from 'vitest'
import { ACCENTS, hasAccent, ownAccent } from '../src/shared/resume/accent'
import { blankData } from '../src/shared/resume/blank'
import { parseResume, resumeLosses } from '../src/shared/resume/parse'
import { sampleFor } from '../src/shared/resume/samples'
import { renderResume, renderers } from '../src/shared/resume/templates'
import type { ResumeDoc } from '../src/shared/resume/types'

const doc = (template: string, accent?: string): ResumeDoc => ({ format: 'resume-builder', version: 1, template, font: null, ...(accent ? { accent } : {}), data: sampleFor(template) })
const lum = (hex: string): number => {
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

describe('accent color', () => {
  it.each(Object.keys(renderers))('%s', (id) => {
    const plain = renderResume(doc(id))
    const tinted = renderResume(doc(id, '1E4E9C'))
    if (hasAccent(id)) {
      expect(ownAccent(plain, id)).toMatch(/^[0-9A-F]{6}$/)
      expect(ownAccent(tinted, id)).toBe('1E4E9C')
    } else expect(tinted).toBe(plain)
  })
  it('every choice reads on white', () => {
    for (const a of ACCENTS) expect(1.05 / (lum(a.hex) + 0.05), a.name).toBeGreaterThan(5)
  })
  it('is saved, and junk is dropped', () => {
    const d = doc('bold', '1E4E9C')
    expect(parseResume(JSON.stringify(d), ['bold'])).toEqual(d)
    expect(resumeLosses(JSON.stringify(d), ['bold'])).toEqual([])
    expect(parseResume(JSON.stringify({ ...d, accent: '}\\input{x' }), ['bold'])?.accent).toBeUndefined()
  })
})

describe('blank resume', () => {
  it.each(Object.keys(renderers))('has nothing to print in %s', (id) => {
    expect(renderResume({ ...doc(id), data: blankData() })).not.toMatch(/Experience|Education|Skills/i)
  })
})
