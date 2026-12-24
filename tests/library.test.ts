import { describe, expect, it } from 'vitest'
import { bulletLibrary } from '../src/shared/resume/library'
import { fileText, parseResume, resumeLosses } from '../src/shared/resume/parse'
import { sampleFor } from '../src/shared/resume/samples'
import type { ResumeDoc } from '../src/shared/resume/types'

const doc = (entries: [string, string, string[], string[]?][]): ResumeDoc => ({
  format: 'resume-builder', version: 1, template: 'classic', font: null,
  data: { basics: { name: '', headline: '', email: '', phone: '', location: '', links: [] }, sections: [{ id: 's', kind: 'entries', title: 'Experience', items: entries.map(([title, subtitle, bullets, aside], i) => ({ id: `e${i}`, title, subtitle, date: '', location: '', url: '', urlLabel: '', bullets, ...(aside ? { aside } : {}) })) }] }
})

describe('bulletLibrary', () => {
  const here = { title: 'Engineer', subtitle: 'Acme', bullets: ['Cut latency 40%.'], aside: ['Set aside here'] }
  it('puts the same job first, merges repeats and skips what is already here', () => {
    const got = bulletLibrary(
      [
        { name: 'A', doc: doc([['Intern', 'Initech', ['Automated setup']], ['Engineer', 'ACME ', ['cut **latency** 40%', 'Led 4 people'], ['Set aside here', 'Wrote the runbook']]]) },
        { name: 'B', doc: doc([['Engineer', 'Acme', ['Led 4 people.', '', 'ab']]]) }
      ],
      here
    )
    expect(got.map((b) => [b.text, b.same, b.files])).toEqual([
      ['Led 4 people', true, ['A', 'B']],
      ['Wrote the runbook', true, ['A']],
      ['Automated setup', false, ['A']]
    ])
    expect(got[2].from).toBe('Intern, Initech')
  })
  it('goes by job title when there is no company', () => {
    const got = bulletLibrary([{ name: 'A', doc: doc([['QueueLens', '', ['1.2k stars']]]) }], { title: 'queuelens', subtitle: '', bullets: [] })
    expect(got[0].same).toBe(true)
  })
})

describe('file version', () => {
  const plain: ResumeDoc = { format: 'resume-builder', version: 1, template: 'classic', font: null, data: sampleFor('classic') }
  it('stays 1 for a resume older versions of the app read whole', () => {
    expect(JSON.parse(fileText(plain)).version).toBe(1)
  })
  it('is 2 once something is hidden or set aside, so older versions refuse to overwrite it', () => {
    for (const change of [(d: ResumeDoc) => void (d.data.sections[0].hidden = true), (d: ResumeDoc) => d.data.sections.forEach((s) => s.kind === 'entries' && (s.items[0].aside = ['x'])), (d: ResumeDoc) => d.data.sections.forEach((s) => s.kind === 'entries' && (s.items[0].hidden = true))]) {
      const d = structuredClone(plain)
      change(d)
      const text = fileText(d)
      expect(JSON.parse(text).version).toBe(2)
      expect(parseResume(text, ['classic'])).toEqual(d)
      expect(resumeLosses(text, ['classic'])).toEqual([])
    }
    expect(resumeLosses(JSON.stringify({ ...plain, version: 3 }), ['classic'])[0]).toMatch(/newer version/)
  })
})
