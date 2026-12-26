import { describe, expect, it } from 'vitest'
import { BUNDLED_FONTS, findFonts, fontName } from '../src/shared/resume/fonts'

const names = ['Arimo', 'Carlito', 'Explora', 'Flora Sans', 'Grandiflora One', 'Lora', 'Lora Display', 'PT Serif']
const find = (q: string): string[] => findFonts(names, q, (n) => n, (n) => (/serif/i.test(n) ? 'serif' : 'sans-serif'))

describe('searching for a font', () => {
  it('has the name itself first, then what starts with it, then what has it inside', () => {
    expect(find('lora')).toEqual(['Lora', 'Lora Display', 'Explora', 'Flora Sans', 'Grandiflora One'])
    expect(find(' Sans ')[0]).toBe('Flora Sans')
  })
  it('knows what stands in for a font from Word', () => {
    expect(find('calibri')).toEqual(['Carlito'])
    expect(find('ari')).toEqual(['Arimo'])
  })
  it('finds a kind of font, and all of them without a search', () => {
    expect(find('serif')).toHaveLength(names.length)
    expect(find('')).toEqual(names)
    expect(find('xyz')).toEqual([])
  })
  it('finds a built-in one by the name people know it by', () => {
    const found = (q: string): string[] => findFonts(BUNDLED_FONTS, q, (f) => fontName(f.family), (f) => f.family).map((f) => fontName(f.family))
    expect(found('helvetica')).toEqual(['Helvetica style'])
    expect(found('termes')).toEqual(['Times style'])
  })
})
