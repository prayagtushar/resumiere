import { describe, expect, it } from 'vitest'
import { cases } from './helpers/edgeCases'
import { renderers } from '../src/shared/resume/templates'
import { parseResume, resumeLosses } from '../src/shared/resume/parse'
import { resumeToDocx } from '../src/renderer/src/lib/docx'
import { offlineScore } from '../src/shared/resume/score'
import { contentChecks, layoutChecks } from '../src/shared/resume/checks'
import { ignoreList, spellTargets } from '../src/shared/resume/spelling'
import { extractKeywords, matchJob, resumeText } from '../src/shared/resume/jd'
import { analyzeAtsText } from '../src/shared/resume/ats'
import { findFit } from '../src/shared/resume/fit'
import type { ResumeDoc } from '../src/shared/resume/types'

const ids = Object.keys(renderers)
const docOf = (data: ResumeDoc['data'], template = 'classic'): ResumeDoc => ({ format: 'resume-builder', version: 1, template, font: null, page: { paper: 'letter', fit: 0 }, data })
const JD = 'Requirements\n- React, TypeScript and Go\n- 5+ years building APIs\nNice to have\n- Kubernetes'

describe('every feature handles messy resumes', () => {
  for (const [name, data] of Object.entries(cases)) {
    describe(name, () => {
      const doc = docOf(data)

      it('saves and reopens without losing anything', () => {
        const file = JSON.stringify(doc)
        const back = parseResume(file, ids)!
        expect(back.data).toEqual(doc.data)
        expect([back.template, back.font]).toEqual([doc.template, doc.font])
        // The default page setup is left out of the file; anything else must survive.
        expect(back.page ?? { paper: 'letter', fit: 0 }).toEqual(doc.page)
        expect(resumeLosses(file, ids)).toEqual([])
      })

      it('exports to Word', async () => {
        const bytes = await resumeToDocx(data)
        expect(bytes.length).toBeGreaterThan(1000)
        expect(Buffer.from(bytes.subarray(0, 2)).toString()).toBe('PK')
      })

      it('scores within range on every page layout', () => {
        for (const layout of [null, { pages: 1, lastPageLines: 0, lastPageFill: 0 }, { pages: 1, lastPageLines: 50, lastPageFill: 1 }, { pages: 3, lastPageLines: 4, lastPageFill: 0.1 }]) {
          const s = offlineScore(doc, layout)
          expect(Number.isFinite(s.total)).toBe(true)
          expect(s.total).toBeGreaterThanOrEqual(0)
          expect(s.total).toBeLessThanOrEqual(100)
          for (const c of s.categories) expect(c.score, c.key).toBeGreaterThanOrEqual(0)
          for (const c of s.categories) expect(c.score, c.key).toBeLessThanOrEqual(c.max)
          for (const t of s.categories.flatMap((c) => c.tips)) expect(t).not.toMatch(/undefined|NaN/)
          layoutChecks(layout)
        }
      })

      it('runs checks, spelling, job match and ATS analysis', () => {
        for (const c of contentChecks(doc)) expect(`${c.title} ${c.detail ?? ''}`).not.toMatch(/undefined|NaN/)
        expect(Array.isArray(ignoreList(doc))).toBe(true)
        for (const t of spellTargets(doc)) expect(t.text.trim()).not.toBe('')
        const text = resumeText(doc)
        const m = matchJob(JD, text)
        expect(m.score).toBeGreaterThanOrEqual(0)
        expect(m.score).toBeLessThanOrEqual(100)
        expect(analyzeAtsText(text).checks.length).toBeGreaterThanOrEqual(0)
      })
    })
  }

  it('job match copes with empty, huge and symbol-only posts', () => {
    expect(extractKeywords('')).toEqual([])
    expect(extractKeywords('&&& ### $$$ ***')).toEqual([])
    expect(matchJob('', '').score).toBeGreaterThanOrEqual(0)
    const huge = 'Requirements\n' + '- React and TypeScript experience\n'.repeat(5000)
    expect(extractKeywords(huge).map((k) => k.name)).toEqual(expect.arrayContaining(['React', 'TypeScript']))
  })

  it('fit search stops on every page-count pattern', async () => {
    const patterns: ((f: number) => number)[] = [() => 1, () => 2, (f) => (f >= 2 ? 1 : 2), (f) => (f === 0 ? 1 : 1)]
    for (const pagesAt of patterns) {
      for (const start of [0, 1, 2, 3] as const) {
        const calls: number[] = []
        const r = await findFit(start, async (f) => (calls.push(f), pagesAt(f)))
        expect(calls.length).toBeLessThanOrEqual(4)
        if (r) expect(r.fit).toBeGreaterThanOrEqual(0)
      }
    }
  })

  it('rejects broken or hostile resume files instead of crashing', () => {
    for (const bad of ['', '{', 'null', '[]', '{"format":"other"}', '{"format":"resume-builder","version":99}', JSON.stringify({ format: 'resume-builder', version: 1, template: 'classic', data: { basics: 5, sections: 'x' } })])
      expect(() => parseResume(bad, ids)).not.toThrow()
    const odd = parseResume(JSON.stringify({ format: 'resume-builder', version: 1, template: 'no-such-template', font: null, data: { basics: {}, sections: [{ kind: 'weird' }] } }), ids)
    if (odd) expect(ids).toContain(odd.template)
  })
})
