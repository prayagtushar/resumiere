import { afterEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { ResumeForm } from '../src/renderer/src/components/ResumeForm'
import type { Entry, ResumeDoc, Section } from '../src/shared/resume/types'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const job = (title: string, bullets: string[]): Entry => ({ id: title, title, subtitle: 'Harbor Coffee', date: '2024 – Present', location: '', url: '', urlLabel: '', bullets })
const start = (bullets = ['']): ResumeDoc => ({
  format: 'resume-builder',
  version: 1,
  template: 'classic',
  font: null,
  data: {
    basics: { name: 'Ines Duarte', headline: '', email: '', phone: '', location: '', links: [] },
    sections: [
      { id: 's', kind: 'text', title: 'Summary', body: '' },
      { id: 'x', kind: 'entries', title: 'Experience', items: [job('Barista', bullets)] },
      { id: 'k', kind: 'skills', title: 'Skills', items: [{ id: 'k1', label: '', value: '' }] },
      { id: 'p', kind: 'entries', title: 'Publications', items: [job('Tides', [''])] }
    ]
  }
})

let root: Root
let doc: ResumeDoc
const show = async (from: ResumeDoc): Promise<void> => {
  // A frame's worth of layout is enough here.
  Element.prototype.scrollIntoView ??= () => undefined
  const host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  doc = from
  const render = (): void => root.render(<ResumeForm doc={doc} onChange={(d) => ((doc = d), render())} />)
  await act(async () => render())
}
afterEach(async () => {
  await act(async () => root.unmount())
  document.body.innerHTML = ''
})

const wait = (ms: number): Promise<void> => act(async () => void (await new Promise((r) => setTimeout(r, ms))))
const button = (name: string, within: ParentNode = document): HTMLButtonElement => [...within.querySelectorAll('button')].find((b) => b.textContent!.trim() === name)!
const click = (el: Element): Promise<void> => act(async () => el.dispatchEvent(new MouseEvent('click', { bubbles: true })) as unknown as void)
const press = (key: string): Promise<void> => act(async () => document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })) as unknown as void)
const selected = (): string => {
  const el = document.activeElement as HTMLTextAreaElement
  return el.value.slice(el.selectionStart, el.selectionEnd)
}
const type = (text: string): Promise<void> =>
  act(async () => {
    const el = document.activeElement as HTMLTextAreaElement
    const next = el.value.slice(0, el.selectionStart) + text + el.value.slice(el.selectionEnd)
    const caret = el.selectionStart + text.length
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(el, next)
    el.setSelectionRange(caret, caret)
    el.dispatchEvent(new Event('input', { bubbles: true }))
  })
const section = (kind: Section['kind']): Section => doc.data.sections.find((s) => s.kind === kind)!
const bullets = (): string[] => (section('entries') as Section & { kind: 'entries' }).items[0].bullets

describe('ideas in the form', () => {
  it('go into the job, and Tab takes you from gap to gap', async () => {
    await show(start())
    await click(button('Ideas…', document.querySelector('[data-entry="Barista"]')!))
    await vi.waitFor(() => expect(document.querySelector('[data-testid="ideas"]')).toBeTruthy())
    expect(document.querySelector<HTMLSelectElement>('[role="dialog"] select')!.value).toBe('Barista')
    const [first, , , fourth] = document.querySelectorAll('[role="dialog"] [role="checkbox"]')
    await click(first)
    await click(fourth)
    expect(bullets()).toEqual(['Made up to [number] drinks an hour at the busiest times', 'Trained [number] baristas on espresso and milk'])

    await click(button('Fill in the gaps'))
    await wait(250)
    expect(selected()).toBe('[number]')
    await type('90')
    await press('Tab')
    expect(selected()).toBe('[number]')
    await type('4')
    expect(bullets()).toEqual(['Made up to 90 drinks an hour at the busiest times', 'Trained 4 baristas on espresso and milk'])
    // Nothing left to fill in: Tab is Tab again.
    const at = document.activeElement
    await press('Tab')
    expect(document.activeElement).toBe(at)
    expect(selected()).toBe('')
  })

  it('leave papers and awards alone', async () => {
    await show(start())
    expect(button('Ideas…', document.querySelector('[data-entry="Tides"]')!)).toBeUndefined()
  })

  it('offer a first summary until there is one', async () => {
    await show(start(['Made up to 90 drinks an hour at the busiest times']))
    await click(button('Start with one made from your resume'))
    await vi.waitFor(() => expect((section('text') as Section & { kind: 'text' }).body).toMatch(/^Barista(?: with \d+ years of experience)?, now at Harbor Coffee\. Made up to 90 drinks/))
    expect(button('Start with one made from your resume')).toBeUndefined()
  })

  it('put skills into the list and take them out', async () => {
    await show(start())
    const skills = document.querySelector('[data-section="Skills"]')!
    await click(button('Ideas…', skills))
    await vi.waitFor(() => expect(document.querySelector('[data-testid="skill-ideas"]')).toBeTruthy())
    const chip = (name: string): Element => [...document.querySelectorAll('[role="dialog"] [role="checkbox"]')].find((c) => c.textContent === name)!
    await click(chip('Latte art'))
    await click(chip('Food safety'))
    await click(chip('Latte art'))
    expect((section('skills') as Section & { kind: 'skills' }).items[0].value).toBe('Food safety')
    expect(chip('Food safety').getAttribute('aria-checked')).toBe('true')
    expect(chip('Latte art').getAttribute('aria-checked')).toBe('false')
  })
})
