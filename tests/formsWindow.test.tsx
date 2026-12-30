import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { FormsWindow } from '../src/renderer/src/components/FormsWindow'
import type { FormAnswer, FormsContent } from '../src/shared/ipc'
import type { Knows } from '../src/shared/resume/question'
import { blankData } from '../src/shared/resume/blank'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const knows: Knows = { resume: 'Lead 14 pickers', post: 'Night Shift Supervisor', company: 'Harbor Point', role: 'Shift Lead', rules: '', contact: [], street: [], ai: [] }
const content: FormsContent = { key: 'a', name: 'Harbor Point', job: { company: 'Harbor Point', role: 'Shift Lead', post: '' }, groups: [], text: 'Dana Whitlock', files: [], knows }
let root: Root
let host: HTMLElement
let asked: { prompt: string; rid: string; answer(v: unknown): void; fail(e: unknown): void }[]
let copied: string[]
let kept: FormAnswer[]
let stopped: string[]
let changed: () => void
let shows: FormsContent
const wait = (ms = 30): Promise<void> => act(async () => void (await new Promise((r) => setTimeout(r, ms))))
const button = (text: string | RegExp): HTMLButtonElement | undefined => [...host.querySelectorAll('button')].find((b) => (typeof text === 'string' ? b.textContent!.trim() === text : text.test(b.getAttribute('aria-label') ?? b.textContent!)))
const click = async (text: string | RegExp): Promise<void> => {
  const b = button(text)
  if (!b) throw new Error(`no button ${text}; there are: ${[...host.querySelectorAll('button')].map((x) => x.textContent).join(' | ')}`)
  await act(async () => b.click())
  await wait()
}
const box = (): HTMLTextAreaElement => host.querySelector('[data-testid="form-question"] textarea')!
const type = (text: string): Promise<void> =>
  act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(box(), text)
    box().dispatchEvent(new Event('input', { bubbles: true }))
  })
const enter = async (more: KeyboardEventInit = {}): Promise<void> => (await act(async () => void box().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, ...more }))), wait())
const answer = async (text: string): Promise<void> => (await act(async () => asked.at(-1)!.answer({ answer: text })), wait())
const start = async (c: FormsContent = content): Promise<void> => {
  shows = c
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
  await act(async () => root.render(<FormsWindow />))
  await wait()
}
beforeEach(() => {
  ;[asked, copied, kept, stopped] = [[], [], [], []]
  ;(window as unknown as { api: unknown }).api = {
    pieces: async () => shows,
    onPieces: (cb: () => void) => ((changed = cb), () => {}),
    answers: async () => kept,
    keepAnswers: async (a: FormAnswer[]) => void (kept = a),
    copyText: async (t: string) => void copied.push(t),
    agentCancel: async (rid: string) => void stopped.push(rid),
    aiJson: (_s: string, prompt: string, _j: unknown, rid: string) => new Promise((answer, fail) => asked.push({ prompt, rid, answer, fail }))
  }
})
afterEach(async () => {
  await act(async () => root.unmount())
  document.body.replaceChildren()
})

describe('a question only this form asks', () => {
  it('gets an answer to copy, a shorter one, and stays for other forms if they want it', async () => {
    await start()
    await click('Your answers')
    expect(button('Write an answer')!.disabled).toBe(true)
    await type('Why do you want to work with us? *')
    await enter({ shiftKey: true })
    expect(asked).toHaveLength(0)
    await enter()
    expect(asked).toHaveLength(1)
    expect(asked[0].prompt).toContain('Why do you want to work with us?')
    // A second press while it is written asks nothing more.
    await enter()
    expect(asked).toHaveLength(1)
    await answer('I lead **14 pickers** and have 9 years behind me. [What you like about Harbor Point.]')
    const say = 'I lead 14 pickers and have 9 years behind me. [What you like about Harbor Point.]'
    expect(host.textContent).toContain(say)
    expect(host.querySelector('mark')!.textContent).toBe('[What you like about Harbor Point.]')
    expect(host.textContent).toContain('Is 9 right?')
    expect(host.textContent).toContain(`${say.length} characters`)
    expect(document.activeElement).toBe(button(/^Copy the answer/))
    await click(/^Copy the answer/)
    expect(copied).toEqual([say])
    expect(host.querySelector('[role=status]')!.textContent).toBe('Copied the answer')
    expect(kept).toEqual([])
    await click('Shorter')
    expect(asked[1].prompt).toContain('half as many words')
    expect(asked[1].prompt).toContain('I lead 14 pickers and have 9 years')
    await answer('I lead 14 pickers.')
    expect(host.textContent).not.toContain('Is 9 right?')
    await click('Keep for other forms')
    expect(kept).toMatchObject([{ ask: 'Why do you want to work with us?', say: 'I lead 14 pickers.' }])
    expect(button('Keep for other forms')).toBeUndefined()
  })
  it('says what is too long for the form', async () => {
    await start()
    await click('Your answers')
    await type('Why us? (max. 10 words)')
    await enter()
    expect(asked[0].prompt).toContain('AT MOST 10 words')
    await answer('I lead 14 pickers and would like to lead a few more.')
    expect(host.textContent).toContain('2 words too long')
    expect(host.textContent).not.toContain('characters')
    await click('Shorter')
    expect(asked[1].prompt).toContain('words that fit')
    await answer('I lead 14 pickers.')
    expect(host.textContent).toContain('4 of 10 words')
  })
  it('leaves them alone who are at the next question already', async () => {
    await start()
    await click('Your answers')
    await type('Why?')
    await enter()
    await act(async () => box().focus())
    await type('Can you drive?')
    await answer('I lead 9 of 11 pickers.')
    expect(document.activeElement).toBe(box())
    expect(host.textContent).toContain('Are 9 and 11 right? They aren’t in your resume.')
  })
  it('can be stopped, and says why it failed', async () => {
    await start()
    await click('Your answers')
    await type('Why?')
    await click('Write an answer')
    await click('Stop')
    expect(stopped).toEqual([asked[0].rid])
    await answer('Too late.')
    expect(host.textContent).not.toContain('Too late.')
    await click('Write an answer')
    await act(async () => asked[1].fail('Claude Code isn’t signed in.'))
    await wait()
    expect(host.querySelector('[role=alert]')!.textContent).toBe('Claude Code isn’t signed in.')
    expect(box().value).toBe('Why?')
    await click('Write an answer')
    expect(host.querySelector('[role=alert]')).toBeNull()
    await answer(' ')
    expect(host.querySelector('[role=alert]')!.textContent).toBe('The AI sent back an empty answer. Try again.')
  })
  it('stays while the resume is edited, and goes with it for another job', async () => {
    await start()
    await click('Your answers')
    await type('Why?')
    shows = { ...content, knows: { ...knows, resume: 'Lead 15 pickers' } }
    await act(async () => changed())
    await wait()
    expect(box().value).toBe('Why?')
    await enter()
    expect(asked[0].prompt).toContain('Lead 15 pickers')
    // The file has another name now, and is the same one.
    shows = { ...content, name: 'Harbor Point – Shift Lead' }
    await act(async () => changed())
    await wait()
    expect(box().value).toBe('Why?')
    shows = { ...content, key: 'b' }
    await act(async () => changed())
    await wait()
    expect(box().value).toBe('')
    expect(stopped).toEqual([asked[0].rid])
  })
  it('is still there, with its answer, after a look at the resume', async () => {
    await start()
    await click('Your answers')
    await type('Why?')
    await enter()
    await click('Your resume')
    expect(host.querySelector<HTMLElement>('[data-testid="answers"]')!.hidden).toBe(true)
    await answer('I lead 14 pickers.')
    expect(host.querySelector('[role=status]')!.textContent).toBe('Your answer is ready')
    await click('Your answers')
    expect(box().value).toBe('Why?')
    expect(button(/^Copy the answer: I lead 14 pickers/)).toBeDefined()
  })
  it('never has the last answer under the next question', async () => {
    await start()
    await click('Your answers')
    await type('Why?')
    await enter()
    await answer('I lead 14 pickers.')
    await type('Can you drive?')
    expect(host.textContent).toContain('I lead 14 pickers.')
    await act(async () => box().focus())
    await enter()
    expect(host.textContent).not.toContain('I lead 14 pickers.')
    await act(async () => asked[1].fail('It failed.'))
    await wait()
    expect(button(/^Copy the answer/)).toBeUndefined()
    // For the same one again the old answer stays until there is another.
    await enter()
    await answer('Yes.')
    await enter()
    expect(button(/^Copy the answer: Yes/)).toBeDefined()
  })
  it('takes the caret from nobody who writes in another answer', async () => {
    await start()
    await click('Your answers')
    await type('Why?')
    await enter()
    await click('Notice period')
    const say = [...host.querySelectorAll('textarea')].at(-1)!
    await act(async () => say.focus())
    await answer('I lead 14 pickers.')
    expect(document.activeElement).toBe(say)
  })
  it('is kept without the name of the employer, and has the name of the next one there', async () => {
    await start()
    await click('Your answers')
    await type('Why Harbor Point?')
    await enter()
    await answer('I would like to join Harbor Point as a lead. The Shift Lead position at Harbor Point fits what I do.')
    await click('Keep for other forms')
    expect(kept[0].say).toBe('I would like to join [Company] as a lead. The [Role] position at [Company] fits what I do.')
    expect(host.querySelector('[role=status]')!.textContent).toBe('Saved. In other forms it names the employer they are for.')
    expect(kept[0].ask).toBe('Why [Company]?')
    expect(button(/^Copy Why Harbor Point/)!.textContent).toContain('join Harbor Point as a lead. The Shift Lead position')
    shows = { ...content, key: 'b', job: { company: 'Cedar Bakery', role: '', post: '' } }
    await act(async () => changed())
    await wait()
    expect(button(/^Copy Why Cedar Bakery/)!.querySelector('mark')!.textContent).toBe('[Role]')
    await click(/^Copy Why Cedar Bakery/)
    expect(copied.at(-1)).toBe('I would like to join Cedar Bakery as a lead. The [Role] position at Cedar Bakery fits what I do.')
  })
  it('points at a kept answer that names the employer of another application', async () => {
    kept = [
      { id: 'a', ask: 'Why I want to work here', say: 'Cedar Bakery starts its day the way I like to: early.' },
      { id: 'b', ask: 'Why us?', say: 'Harbor Point runs three shifts, and so have I.' },
      { id: 'c', ask: 'Reference', say: 'Ana Ruiz, my manager at Alder Foods' }
    ]
    const data = { ...blankData(), sections: [{ id: 's', title: 'Experience', kind: 'entries' as const, items: [{ id: 'e', title: 'Baker', subtitle: 'Alder Foods', location: '', date: '2021 – Present', url: '', urlLabel: '', bullets: [] }] }] }
    await start({ ...content, slips: { others: ['Cedar Bakery', 'Alder Foods'], data } })
    await click('Your answers')
    const [a, b, c] = ['a', 'b', 'c'].map((id) => host.querySelector(`[data-answer="${id}"]`)!.parentElement!.textContent)
    expect(a).toContain('Names Cedar Bakery, which is another application.')
    expect([b, c].join()).not.toContain('which is another')
  })
  it('is not there without an AI app, and shows what the post says about using one', async () => {
    await start({ ...content, knows: undefined })
    await click('Your answers')
    expect(box()).toBeNull()
    expect(host.textContent).toContain('Forms ask the same things every time.')
    await act(async () => root.unmount())
    document.body.replaceChildren()
    await start({ ...content, knows: { ...knows, ai: [{ about: 'ai', says: 'Please write your answers without AI.' }] } })
    await click('Your answers')
    expect(host.querySelector('[data-testid="from-post"]')!.textContent).toContain('Please write your answers without AI.')
  })
})
