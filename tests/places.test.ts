import { describe, expect, it } from 'vitest'
import { linesPrinting, movedPlace, place } from '../src/shared/resume/places'
import { sampleFor } from '../src/shared/resume/samples'
import { formTexts, formTextFor } from '../src/shared/resume/synctex'
import { renderers, renderResume } from '../src/shared/resume/templates'
import type { ResumeData } from '../src/shared/resume/types'

const move = <T>(list: T[], from: number, to: number): void => void list.splice(to, 0, ...list.splice(from, 1))
const copy = (d: ResumeData): ResumeData => structuredClone(d)

describe('what an undo put back in its place', () => {
  const was = sampleFor('classic')
  const jobs = was.sections.findIndex((s) => s.kind === 'entries' && s.items.length > 2)
  const entries = (d: ResumeData): { id: string }[] => (d.sections[jobs] as { items: { id: string }[] }).items

  it('names the section that moved, however far', () => {
    for (const [from, to] of [[0, 3], [3, 0], [1, 2], [4, 1]]) {
      const now = copy(was)
      const id = now.sections[from].id
      move(now.sections, from, to)
      const found = movedPlace(was, now)
      // Two neighbours trading places: either one is a fair answer.
      if (Math.abs(from - to) === 1) expect([id, was.sections[to].id].map((x) => place(x, 'title'))).toContain(found)
      else expect(found).toBe(place(id, 'title'))
    }
  })
  it('names the job that moved', () => {
    const now = copy(was)
    const id = entries(now)[2].id
    move(entries(now), 2, 0)
    expect(movedPlace(was, now)).toBe(place(id, 'title'))
  })
  it('names the skill group that moved', () => {
    const now = copy(was)
    const skills = now.sections.find((s) => s.kind === 'skills')! as { items: { id: string }[] }
    const id = skills.items[2].id
    move(skills.items, 2, 0)
    expect(movedPlace(was, now)).toBe(place(id, 'label'))
  })
  it('is silent when text changed, or something was added or deleted', () => {
    const typed = copy(was)
    typed.basics.name = 'Someone Else'
    expect(movedPlace(was, typed)).toBeNull()
    const cut = copy(was)
    cut.sections.splice(1, 1)
    expect(movedPlace(was, cut)).toBeNull()
    const fewer = copy(was)
    entries(fewer).splice(0, 1)
    expect(movedPlace(was, fewer)).toBeNull()
    expect(movedPlace(was, copy(was))).toBeNull()
  })
})

describe('the source lines that print a field', () => {
  it('are the ones a search of every line finds', () => {
    let found = 0
    for (const template of Object.keys(renderers)) {
      const data = sampleFor(template)
      const lines = renderResume({ format: 'resume-builder', version: 1, template, font: null, data }).split('\n')
      for (const text of formTexts(data)) {
        const all = lines.flatMap((l, i) => (formTextFor(data, l, text.trim()) === text ? [i + 1] : []))
        expect(linesPrinting(data, lines, text), `${template}: ${text}`).toEqual(all)
        found += all.length
      }
    }
    expect(found).toBeGreaterThan(300)
  })
  it('are none for a box with nothing in it', () => {
    expect(linesPrinting(sampleFor('classic'), ['\\textbf{Jane}'], '  ')).toEqual([])
  })
})
