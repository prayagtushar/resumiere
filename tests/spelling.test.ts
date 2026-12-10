import { describe, expect, it } from 'vitest'
import { ignoreList, spellTargets } from '../src/shared/resume/spelling'
import { samples } from '../src/shared/resume/samples'

const doc = { format: 'resume-builder' as const, version: 1 as const, template: 'minimal', font: null, data: samples.minimal }

describe('spelling', () => {
  it('ignores tech terms and the resume’s own names', () => {
    const list = ignoreList(doc, ['Ledgerly'])
    for (const w of ['Kubernetes', 'PostgreSQL', 'Flink', 'Iceberg', 'Lindqvist', 'Bluepeak', 'Harborline', 'Ledgerly', 'js']) expect(list).toContain(w)
  })
  it('treats mid-sentence capitals as names but still checks the first word of a sentence', () => {
    const body = 'Managment of data. Advisor: Prof. A. Okafor, with Wei and Nakamura. Wrote Tidewater.'
    const list = ignoreList({ ...doc, data: { ...doc.data, sections: [{ id: 'x', kind: 'text', title: 'Profile', body }] } })
    for (const w of ['Okafor', 'Wei', 'Nakamura', 'Tidewater']) expect(list).toContain(w)
    for (const w of ['Managment', 'Advisor']) expect(list).not.toContain(w)
  })
  it('collects prose without markdown or URLs', () => {
    const t = spellTargets({ ...doc, data: { ...doc.data, sections: [{ id: 'x', kind: 'text', title: 'Profile', body: 'Built **fast** [tools](https://x.io) at https://example.org' }] } })
    expect(t.map((x) => x.text)).toEqual(['Data Platform Engineer', 'Profile', 'Built fast tools at '])
  })
})
