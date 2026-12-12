import { describe, expect, it } from 'vitest'
import { offlineScore } from '../src/shared/resume/score'
import { ROLES, normalizeScore, scorePrompt, scoreSchema } from '../src/shared/resume/roles'
import { samples } from '../src/shared/resume/samples'
import type { ResumeDoc } from '../src/shared/resume/types'

const doc = (data = structuredClone(samples.classic)): ResumeDoc => ({ format: 'resume-builder', version: 1, template: 'classic', font: null, data })
const full = { pages: 1, lastPageLines: 50, lastPageFill: 0.93 }

describe('offline score', () => {
  it('asks for action verbs in roles only, and quotes a bullet that lacks one', () => {
    const tips = (d: ResumeDoc): string[] => offlineScore(d, full).categories.flatMap((c) => c.tips)
    for (const k of ['engineer', 'two-column']) expect(tips(doc(structuredClone(samples[k]))).join(' '), k).not.toMatch(/action verb/)
    const d = doc()
    const exp = d.data.sections.find((s) => s.kind === 'entries')!
    if (exp.kind === 'entries') exp.items[0].bullets = ['Responsible for the billing service', 'Team player across squads', 'Built the ledger', 'Cut costs 20%']
    expect(tips(d).join(' ')).toMatch(/don’t open with an action verb, such as “(Responsible|Team)/)
  })

  it('every bundled sample scores 90+ apart from its placeholder location', () => {
    for (const [k, data] of Object.entries(samples)) expect(offlineScore(doc(structuredClone(data)), full).total, k).toBeGreaterThanOrEqual(90)
  })

  it('accepts any action verb, past or present, and academic appointments', () => {
    const d = doc()
    const exp = d.data.sections.find((s) => s.kind === 'entries' && /experience/i.test(s.title))!
    if (exp.kind === 'entries') exp.items[0].bullets = ['Precepted 9 new graduate nurses through orientation.', 'Care for 3 ICU patients per shift.', 'Run the unit audit for 24 beds.']
    expect(offlineScore(d, full).categories.find((c) => c.key === 'clarity')!.tips.join(' ')).not.toContain('action verb')
    const a = offlineScore(doc(structuredClone(samples.academic)), full)
    expect(a.categories.find((c) => c.key === 'impact')!.score).toBe(25)
    expect(a.categories.flatMap((c) => c.tips).join(' ')).not.toMatch(/Experience|Skills|bullet/)
  })

  it('still flags adjectives that look like verbs', () => {
    const d = doc()
    for (const s of d.data.sections) if (s.kind === 'entries') for (const e of s.items) e.bullets = e.bullets.map(() => 'Experienced in 5 languages')
    expect(offlineScore(d, full).categories.find((c) => c.key === 'clarity')!.score).toBe(0)
  })

  it('scores the polished sample highly, out of 100', () => {
    const s = offlineScore(doc(), full)
    expect(s.categories.reduce((n, c) => n + c.max, 0)).toBe(100)
    expect(s.total).toBeGreaterThanOrEqual(70)
  })

  it('drops for weak bullets, missing links and overflow, with tips', () => {
    const d = doc()
    for (const s of d.data.sections) if (s.kind === 'entries') for (const e of s.items) e.bullets = e.bullets.map(() => 'Responsible for working on backend services')
    d.data.basics.links = []
    const s = offlineScore(d, { pages: 2, lastPageLines: 6, lastPageFill: 0.1 })
    const cat = (k: string) => s.categories.find((c) => c.key === k)!
    expect(cat('impact').score).toBe(0)
    expect(cat('clarity').tips.join(' ')).toContain('responsible for')
    expect(cat('evidence').tips.join(' ')).toContain('GitHub')
    expect(cat('length').tips[0]).toContain('page 2')
    expect(s.total).toBeLessThan(offlineScore(doc(), full).total - 25)
  })

  it('does not penalise non-technical resumes for missing GitHub or tech names', () => {
    const nurse: ResumeDoc = { ...doc(structuredClone(samples.timeline)), template: 'timeline' }
    const s = offlineScore(nurse, full)
    const cat = (k: string) => s.categories.find((c) => c.key === k)!
    expect(cat('skills').score).toBe(15)
    expect(cat('evidence').tips.join(' ')).not.toContain('GitHub')
    expect(s.total).toBeGreaterThanOrEqual(70)
  })

  it('treats a full second page as a choice and a small spill as a fix', () => {
    const spill = offlineScore(doc(), { pages: 2, lastPageLines: 4, lastPageFill: 0.05 })
    const two = offlineScore(doc(), { pages: 2, lastPageLines: 50, lastPageFill: 0.9 })
    const len = (x: typeof spill) => x.categories.find((c) => c.key === 'length')!.score
    expect(len(two)).toBeGreaterThan(len(spill))
  })
})

describe('AI rubric', () => {
  const role = ROLES.find((r) => r.id === 'hackerrank-swe-intern')!

  it('builds a strict schema and a prompt with fairness rules and every category', () => {
    const schema = scoreSchema() as { additionalProperties: boolean; required: string[] }
    expect(schema.additionalProperties).toBe(false)
    expect(schema.required).toContain('categories')
    const { system, prompt } = scorePrompt(role, 'RESUME TEXT', 'GITHUB')
    expect(system).toMatch(/never depend on/i)
    for (const c of role.categories) expect(prompt).toContain(c.key)
    expect(prompt).toContain('=== GITHUB DATA ===')
  })

  it('clamps model output to the rubric', () => {
    const r = normalizeScore(role, {
      categories: [{ key: 'open_source', score: 99, evidence: 'e', improve: 'i' }],
      bonuses: [{ label: 'GSoC', points: 15, evidence: '' }, { label: 'LinkedIn', points: 15, evidence: '' }],
      deductions: [{ label: 'Padding', points: 3, reason: '' }],
      summary: 's',
      topFixes: ['a', 'b', 'c', 'd']
    })
    expect(r.categories.find((c) => c.key === 'open_source')!.score).toBe(35)
    expect(r.categories).toHaveLength(role.categories.length)
    expect(r.bonuses.reduce((n, b) => n + b.points, 0)).toBe(role.bonusMax)
    expect(r.deductions[0].points).toBe(-3)
    expect(r.total).toBe(35 + 20 - 3)
    expect(r.topFixes).toHaveLength(3)
  })
})

import { fuzzy } from '../src/renderer/src/lib/fuzzy'

describe('command palette search', () => {
  it('ranks whole-word matches above scattered letters', () => {
    expect(fuzzy('ats', 'ATS parser view')!).toBeGreaterThan(fuzzy('ats', 'Use template: Classic')!)
    expect(fuzzy('exp pdf', 'Export PDF')).not.toBeNull()
    expect(fuzzy('xyz', 'Export PDF')).toBeNull()
  })
})
