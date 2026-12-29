import { act } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { emptyJob } from '../src/shared/resume/job'
import { newLetter } from '../src/shared/resume/letter'
import { click, file, person, ROOT, saved, start, stop, type, wait, type World } from './helpers/app'

vi.mock('../src/renderer/src/components/PdfPreview', () => ({ PdfPreview: ({ info }: { info?: unknown }) => info ?? null }))
const asked = vi.hoisted((): string[] => [])
vi.mock('@tauri-apps/plugin-dialog', () => ({ ask: async (text: string) => (asked.push(text), false), message: async (text: string) => (asked.push(text), 'Cancel') }))
afterEach(stop)

const MAIN = `${ROOT}/Dana Whitlock.resume`
const POST = 'Receptionist\nCedar Clinic\n\nCedar Clinic is hiring a Receptionist for our front desk.\n\nTo apply, send your resume to jobs@cedarclinic.example.'
const LETTER = 'I am applying for the Office Manager position at Harbor House. I have followed Harbor House since it opened, and I would be glad to run its front desk.\n\nAt Alder & Finch I lead 14 pickers on two shifts, train new hires and keep the counts right, which is what a busy office needs.\n\nThank you for your time.'
const top = (): Element => [...document.querySelectorAll('[role="dialog"]')].at(-1)!
const page = (): string => document.body.textContent!
const apply = async (w: World): Promise<string> => {
  await w.menu('new-application')
  await wait(80)
  await type(top().querySelector('textarea')!, POST)
  await wait(80)
  await click(/Create copy/, top())
  await wait(250)
  return [...w.files.keys()].find((k) => k.includes('Job applications'))!
}

describe('the letter in the resume a new application starts from', () => {
  it('stays there when it was written to somebody else, and can be started from', async () => {
    const letter = { ...newLetter(LETTER), to: 'Ms. Ana Ruiz\nHarbor House', greeting: 'Dear Ms. Ruiz,' }
    const w = await start({ [MAIN]: file(person('Dana Whitlock', { letter })) }, MAIN)
    const made = await apply(w)
    expect(saved(w, made).letter).toBeUndefined()
    expect(saved(w, MAIN).letter).toEqual(letter)
    expect(page()).toContain('The cover letter in “Dana Whitlock” stays there, as it was written for another job. You can start from it under Letter.')
    await click(/Email it/)
    await wait(80)
    expect(top().querySelector('textarea')!.value).not.toMatch(/Ruiz|Harbor|Office Manager/)
    await click('Close', top())
    await w.menu('letter')
    await wait(80)
    expect(document.querySelector('[data-testid="earlier-letters"]')!.textContent).toContain('Dana Whitlock')
  })
  it('goes along when it names nobody', async () => {
    const letter = newLetter('I would be glad to help at your front desk. At Alder & Finch I lead 14 pickers.')
    const w = await start({ [MAIN]: file(person('Dana Whitlock', { letter })) }, MAIN)
    expect(saved(w, await apply(w)).letter).toEqual(letter)
    expect(page()).not.toContain('stays there')
  })
})

describe('a letter the AI drafts', () => {
  const path = `${ROOT}/Job applications/Cedar Clinic – Receptionist.resume`
  const draft = async (body: unknown): Promise<World> => {
    const w = await start({ [path]: file(person('Dana Whitlock', { job: { ...emptyJob(), company: 'Cedar Clinic', role: 'Receptionist', post: POST } })) }, path)
    await w.menu('letter')
    await wait(80)
    await click(/Draft with AI/)
    await act(async () => w.ai.at(-1)!.answer({ body }))
    await wait(80)
    await w.menu('save')
    await wait(80)
    return w
  }
  it('greets and signs off once, even when it brings its own', async () => {
    const w = await draft('Dear Hiring Manager,\n\nI lead 14 pickers at Alder & Finch.\n\nThank you for your time.\n\nSincerely,\nDana Whitlock')
    expect(saved(w, path).letter).toEqual(newLetter('I lead 14 pickers at Alder & Finch.\n\nThank you for your time.'))
  })
  it('is no letter when what came back is no text', async () => {
    const w = await draft({ text: 'I lead 14 pickers.' })
    expect(saved(w, path).letter).toBeUndefined()
    expect(page()).toContain('The AI sent back an empty letter. Try again.')
  })
})

describe('a letter with something left to fill in', () => {
  it('is asked about, wherever that is, and the gap can be reached', async () => {
    const path = `${ROOT}/Job applications/Cedar Clinic – Receptionist.resume`
    const w = await start({ [path]: file(person('Dana Whitlock', { job: { ...emptyJob(), company: 'Cedar Clinic', role: 'Receptionist' }, letter: { ...newLetter('I would like to run the front desk at Cedar Clinic.'), greeting: 'Dear [Name],' } })) }, path)
    await w.menu('letter')
    await wait(80)
    await click(/1 gap to fill in/)
    const greeting = document.querySelector<HTMLInputElement>('[data-letter-greeting]')!
    expect([document.activeElement, greeting.selectionStart, greeting.selectionEnd]).toEqual([greeting, 5, 11])
    await w.menu('export-pdf')
    await wait(150)
    expect(asked).toEqual(['[Name]'])
  })
})
