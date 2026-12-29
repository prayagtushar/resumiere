import { act, type ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { ROLES } from '../src/shared/resume/roles'
import { click, file, person, ROOT, start, stop, wait } from './helpers/app'

vi.mock('../src/renderer/src/components/PdfPreview', () => ({ PdfPreview: ({ info }: { info?: ReactNode }) => info ?? null }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ ask: async () => true, message: async () => 'Save' }))
afterEach(stop)

const PATH = `${ROOT}/Dana Whitlock.resume`
const role = ROLES[0]
const whole = { categories: role.categories.map((c) => ({ key: c.key, score: c.max - 3, evidence: `Seen: ${c.label}.`, improve: 'Add a number.' })), bonuses: [], deductions: [], summary: 'A solid resume.', topFixes: ['Add numbers.'] }

/** Runs the deep review with this answer. What the pane says then: the result, and what is wrong. */
async function review(...answers: unknown[]): Promise<{ result: string; error: string }> {
  const doc = person('Dana Whitlock')
  // Enough on the page to be scored.
  ;(doc.data.sections[0] as { body: string }).body = 'Runs two shifts in a busy warehouse with 14 pickers, keeps the stock right to 99.4 percent, plans the weekly rota, trains the new hires on forklifts and scanners, and has not had one accident in the last four years of work.'
  const w = await start({ [PATH]: file(doc) }, PATH)
  await w.menu('job-match')
  await wait(40)
  await act(async () => document.querySelector<HTMLElement>('[title="Your score and what to fix"]')!.click())
  await wait(40)
  const pane = (): Element => document.querySelector('[data-testid="ai-review"]')!
  for (const answer of answers) {
    await click(/Run deep review|Review again/, pane())
    await act(async () => w.ai.at(-1)!.answer(answer))
    await wait(40)
  }
  return { result: document.querySelector('[data-testid="ai-result"]')?.textContent ?? '', error: pane().querySelector('.text-danger')?.textContent ?? '' }
}
const total = `${role.categories.reduce((n, c) => n + c.max - 3, 0)} / `

it('shows a review that is all there', async () => {
  const { result, error } = await review(whole)
  expect(result).toContain(total)
  expect(result).toContain('A solid resume.')
  expect(error).toBe('')
})
it('has no total when a score is missing', async () => {
  expect(await review({ ...whole, categories: whole.categories.slice(1) })).toEqual({ result: '', error: `The review came back incomplete, without a score for “${role.categories[0].label}”. Try again.` })
})
it('can be run again, and is whole then', async () => {
  expect(await review({}, whole)).toEqual({ result: expect.stringContaining(total), error: '' })
})
it('keeps the last whole one when the next is not', async () => {
  expect(await review(whole, {})).toEqual({ result: expect.stringContaining(total), error: 'The review came back incomplete, without any scores. Try again.' })
})
it('shows what can be read, and says what can’t', async () => {
  const { result, error } = await review({ ...whole, summary: { text: 'Solid' }, topFixes: [{ fix: 'Add numbers' }] })
  expect(result).toContain(total)
  expect(result).not.toMatch(/Top fixes|object|NaN/)
  expect(error).toBe('The review came back incomplete, without the top fixes and the summary. Try again.')
})
