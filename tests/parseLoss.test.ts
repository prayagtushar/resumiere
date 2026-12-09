import { describe, expect, it } from 'vitest'
import { resumeLosses } from '../src/shared/resume/parse'

const base = { format: 'resume-builder', version: 1, template: 'a', data: { basics: {}, sections: [] } }
const losses = (d: object): string[] => resumeLosses(JSON.stringify(d), ['a'])

describe('spotting resume content that saving would drop', () => {
  it('reports nothing for a clean file', () => {
    expect(losses(base)).toEqual([])
    expect(resumeLosses('nope', ['a'])).toEqual([])
  })

  it('reports newer versions, missing templates and unknown keys', () => {
    const l = losses({ ...base, version: 2, template: 'zz', extra: 1 })
    expect(l.join('|')).toMatch(/newer version/)
    expect(l.join('|')).toMatch(/zz/)
    expect(l.join('|')).toMatch(/extra/)
  })

  it('reports unknown sections, long text and long lists', () => {
    const l = losses({
      ...base,
      data: { basics: {}, sections: [{ kind: 'timeline' }, { kind: 'text', body: 'x'.repeat(6000) }, { kind: 'list', items: Array(201).fill({ text: 'a' }) }] }
    })
    expect(l).toHaveLength(3)
  })
})
