import { afterEach, describe, expect, it } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { NewApplication, type NewApplicationInput } from '../src/renderer/src/components/NewApplication'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root | null = null
afterEach(async () => {
  await act(async () => root?.unmount())
  document.body.replaceChildren()
})

async function dialog(post = ''): Promise<{ made: NewApplicationInput[]; box(label: string): HTMLInputElement; put(label: string, text: string): Promise<void>; type(label: string, text: string): Promise<void> }> {
  const host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  const made: NewApplicationInput[] = []
  await act(async () => root!.render(<NewApplication files={[]} current={{ name: 'Base', abs: null }} post={post} onCreate={async (i) => void made.push(i)} onClose={() => {}} />))
  const box = (label: string): HTMLInputElement => [...document.querySelectorAll('label')].find((l) => l.querySelector('.label')?.textContent === label)!.querySelector<HTMLInputElement>('input, textarea')!
  const put = async (label: string, text: string): Promise<void> => {
    const el = box(label)
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
    await act(async () => {
      Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, text)
      el.dispatchEvent(new Event('input', { bubbles: true }))
    })
  }
  /** Letter by letter, the way the post reaches the dialog when it is typed. */
  const type = async (label: string, text: string): Promise<void> => {
    for (let i = 1; i <= text.length; i++) await put(label, text.slice(0, i))
  }
  return { made, box, put, type }
}

const POST = 'Branch Marketing Lead\nWillow Bank\n\nWillow Bank is hiring a Branch Marketing Lead.'

describe('new application', () => {
  it('reads the company and role from a pasted post', async () => {
    const d = await dialog()
    await d.put('Job post', POST)
    expect([d.box('Company').value, d.box('Role').value]).toEqual(['Willow Bank', 'Branch Marketing Lead'])
    // Another post pasted over it: still only guesses, so they follow.
    await d.put('Job post', 'Office Manager\nOakridge Clinic\n\nOakridge Clinic is hiring an Office Manager.')
    expect([d.box('Company').value, d.box('Role').value]).toEqual(['Oakridge Clinic', 'Office Manager'])
  })

  it('never takes out a company or role that was typed', async () => {
    const d = await dialog()
    await d.type('Company', 'Willow Bank')
    await d.type('Role', 'Branch Marketing Lead')
    await d.type('Job post', 'Branch Marketing Lead at Willow Bank. Plan community events and run social media.')
    expect([d.box('Company').value, d.box('Role').value]).toEqual(['Willow Bank', 'Branch Marketing Lead'])
    // Trimming the post afterwards doesn't either.
    await d.put('Job post', POST)
    await d.put('Job post', 'Plan community events and run social media.')
    expect([d.box('Company').value, d.box('Role').value]).toEqual(['Willow Bank', 'Branch Marketing Lead'])
  })

  it('makes the copy with ⌘Return from inside the post', async () => {
    const d = await dialog()
    await d.put('Job post', POST)
    await act(async () => void d.box('Job post').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', metaKey: true, bubbles: true, cancelable: true })))
    expect(d.made).toEqual([{ base: null, company: 'Willow Bank', role: 'Branch Marketing Lead', link: '', post: POST }])
  })
})
