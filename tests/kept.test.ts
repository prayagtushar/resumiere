import { describe, expect, it } from 'vitest'
import { isSaved, savesItself, type Kept } from '../src/renderer/src/lib/kept'
import { fileText } from '../src/shared/resume/parse'
import { sampleFor } from '../src/shared/resume/samples'
import type { ResumeDoc } from '../src/shared/resume/types'

const resume: ResumeDoc = { format: 'resume-builder', version: 1, template: 'classic', font: null, data: sampleFor('classic') }
const typed = { ...resume, data: { ...resume.data, basics: { ...resume.data.basics, headline: 'Head Nurse' } } }
const file = fileText(resume)
const kept = (more: Partial<Kept> = {}): Kept => ({ path: '/r/Nora.resume', mode: 'form', content: JSON.stringify(typed), on: file, at: 0, ...more })

describe('what was being written when the app was stopped', () => {
  it('is nothing when the file got it just before', () => {
    expect(isSaved(kept(), file)).toBe(false)
    expect(isSaved(kept(), fileText(typed))).toBe(true)
    expect(isSaved(kept(), null)).toBe(false)
    expect(isSaved(kept({ mode: 'latex', content: '\\section{A}' }), '\\section{A}')).toBe(true)
  })
  it('comes back by itself where autosave would have written it', () => {
    expect(savesItself(kept(), file, true)).toBe(true)
    expect(savesItself(kept({ mode: 'latex', content: 'new', on: 'old' }), 'old', true)).toBe(true)
  })
  it('is asked about when the file is gone, says something else by now, or holds what the app can’t keep', () => {
    expect(savesItself(kept(), null, true)).toBe(false)
    expect(savesItself(kept(), fileText(typed), true)).toBe(false)
    // From a version that didn’t note what the file held.
    expect(savesItself(kept({ on: undefined }), file, true)).toBe(false)
    const newer = JSON.stringify({ ...JSON.parse(file), version: 9, data: { ...JSON.parse(file).data, sections: [{ kind: 'timeline', items: [1] }] } })
    expect(savesItself(kept({ on: newer }), newer, true)).toBe(false)
  })
  it('gets a file in the open folder if it never had one, and is asked about without a folder', () => {
    expect(savesItself(kept({ path: null, on: null }), null, true)).toBe(true)
    expect(savesItself(kept({ path: null, on: null }), null, false)).toBe(false)
    expect(savesItself(kept({ path: null, on: null, mode: 'latex' }), null, true)).toBe(false)
  })
})
