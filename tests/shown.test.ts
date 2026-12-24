import { describe, expect, it } from 'vitest'
import { parseResume } from '../src/shared/resume/parse'
import { shownResume } from '../src/shared/resume/shown'
import { sampleFor } from '../src/shared/resume/samples'
import { renderResume, renderers } from '../src/shared/resume/templates'
import type { ResumeDoc } from '../src/shared/resume/types'

const make = (template: string): ResumeDoc => ({ format: 'resume-builder', version: 1, template, font: null, data: structuredClone(sampleFor('classic')) })

describe('hidden parts', () => {
  it('returns the same object when nothing is hidden', () => {
    const d = make('classic')
    expect(shownResume(d)).toBe(d)
  })

  it.each(Object.keys(renderers))('stay out of %s, and survive a save', (template) => {
    const d = make(template)
    const jobs = d.data.sections.find((s) => s.kind === 'entries')!
    if (jobs.kind !== 'entries') throw new Error()
    jobs.items[0].hidden = true
    jobs.items[1].title = 'ShownRole'
    jobs.items[1].aside = ['AsideBullet']
    jobs.items[0].title = 'HiddenRole'
    d.data.sections.push({ id: 'h', kind: 'text', title: 'HiddenSection', body: 'HiddenBody', hidden: true })
    const tex = renderResume(d)
    expect(tex).toContain('ShownRole')
    expect(tex).not.toMatch(/HiddenRole|HiddenSection|HiddenBody|AsideBullet/i)
    expect(parseResume(JSON.stringify(d), Object.keys(renderers))).toEqual(d)
  })
})
