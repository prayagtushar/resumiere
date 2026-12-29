import { afterEach, describe, expect, it } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { NewApplication, type NewApplicationInput } from '../src/renderer/src/components/NewApplication'
import { forgetLeft } from '../src/renderer/src/lib/left'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root | null = null
afterEach(async () => {
  await act(async () => root?.unmount())
  forgetLeft()
  document.body.replaceChildren()
})

async function dialog(post = ''): Promise<{ made: NewApplicationInput[]; box(label: string): HTMLInputElement; put(label: string, text: string): Promise<void>; type(label: string, text: string): Promise<void> }> {
  const host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  const made: NewApplicationInput[] = []
  await act(async () => root!.render(<NewApplication files={[]} current={{ name: 'Base', abs: null }} post={post} onCreate={async (i) => void made.push(i)} onClose={() => {}} />))
  const box = (label: string): HTMLInputElement => [...document.querySelectorAll('.label')].find((l) => (l.querySelector('label') ?? l).textContent === label)!.parentElement!.querySelector<HTMLInputElement>('input, textarea')!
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

  it('keeps the link when more of the same post is pasted', async () => {
    const link = 'https://www.linkedin.com/jobs/view/1'
    const d = await dialog()
    const all = (): string[] => ['Company', 'Role', 'Link to the post'].map((l) => d.box(l).value)
    await d.put('Job post', link)
    await d.put('Job post', POST)
    expect(all()).toEqual(['Willow Bank', 'Branch Marketing Lead', link])
    await d.put('Job post', 'Branch Marketing Lead at Willow Bank\n\nAbout the role\nYou plan the campaigns of four branches and look after two assistants.')
    expect(all()).toEqual(['Willow Bank', 'Branch Marketing Lead', link])
    // Another job has a link of its own.
    await d.put('Job post', 'Office Manager\nOakridge Clinic\n\nOakridge Clinic is hiring an Office Manager.')
    expect(all()).toEqual(['Oakridge Clinic', 'Office Manager', ''])
  })

  it('starts from the general resume while one for another job is open', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
    const file = (name: string): never => ({ abs: `/r/${name}.resume`, node: { path: `${name}.resume` } }) as never
    const made: NewApplicationInput[] = []
    await act(async () => root!.render(<NewApplication files={[file('Harbor – Cook'), file('Dana Reyes'), file('Cedar – Cook')]} current={{ name: 'Harbor – Cook', abs: '/r/Harbor – Cook.resume' }} general="/r/Dana Reyes.resume" post={POST} onCreate={async (i) => void made.push(i)} onClose={() => {}} />))
    expect(document.querySelector('select')!.selectedOptions[0].textContent).toBe('Dana Reyes')
    await act(async () => [...document.querySelectorAll('button')].find((b) => b.textContent!.includes('Create copy'))!.click())
    expect(made[0].base).toBe('/r/Dana Reyes.resume')
  })

  it('notices a job there already is an application for', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
    const opened: string[] = []
    const job = (role: string, sent: string): never => ({ company: 'Willow Bank', role, link: '', status: 'sent', sent, notes: '', post: '' }) as never
    const before = [{ abs: '/r/teller.resume', job: job('Teller', '2024-05-02') }, { abs: '/r/lead.resume', job: job('Branch Marketing Lead', '2024-04-02') }]
    await act(async () => root!.render(<NewApplication files={[]} current={{ name: 'Base', abs: null }} post={POST} before={before} onOpen={(abs) => void opened.push(abs)} onCreate={async () => {}} onClose={() => {}} />))
    const note = (): string => document.querySelector('[data-testid=earlier]')!.textContent!
    expect(note()).toBe('You already applied for this one on Apr 2, 2024.Open it')
    await act(async () => [...document.querySelectorAll('button')].find((b) => b.textContent === 'Open it')!.click())
    expect(opened).toEqual(['/r/lead.resume'])
    const role = [...document.querySelectorAll('.label')].find((l) => l.textContent === 'Role')!.parentElement!.querySelector('input')!
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(role, 'Analyst')
      role.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(note()).toBe('You also applied there as Teller on May 2, 2024.Open it')
  })

  it('reads the last day to apply', async () => {
    const d = await dialog()
    const year = new Date().getFullYear() + (new Date().getMonth() > 5 ? 1 : 0)
    await d.put('Job post', `${POST}\nClosing date: ${year}-03-14`)
    expect(d.box('Closes on').value).toMatch(/^\w{3}, Mar 14/)
    await d.type('Closes on', 'someday')
    await d.type('Closes on', `3/15/${year}`)
    await act(async () => [...document.querySelectorAll('button')].find((b) => b.textContent!.includes('Create copy'))!.click())
    expect(d.made[0]).toMatchObject({ company: 'Willow Bank', closes: `${year}-03-15` })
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
    expect(d.made).toEqual([{ base: null, closes: '', company: 'Willow Bank', role: 'Branch Marketing Lead', link: '', post: POST }])
  })

  describe('with a link pasted for the post', () => {
    const url = 'https://jobs.example.com/shift-supervisor'
    const page = `<title>Shift Supervisor at Mapleway Coffee</title><main><h1>Shift Supervisor</h1><p>We’re looking for someone with experience. What you will do: open and close the shop, train baristas, count the till.</p><h2>Requirements</h2><p>Two years of experience behind a bar, ServSafe, and the patience to train new people through a busy morning without losing count of the cups on the counter.</p><p>You will love it here.</p></main>`
    const answer = (read: (url: string) => Promise<string>): string[] => {
      const asked: string[] = []
      ;(window as unknown as { api: unknown }).api = { readPage: (u: string) => (asked.push(u), read(u)) }
      return asked
    }
    const status = (): string => document.querySelector('[role=status]')?.textContent ?? ''
    const settle = (): Promise<void> => act(async () => void (await new Promise((r) => setTimeout(r, 0))))

    it('reads the post and fills in the rest', async () => {
      const asked = answer(async () => page)
      const d = await dialog()
      await d.put('Job post', url)
      await settle()
      expect(asked).toEqual([url])
      expect([d.box('Company').value, d.box('Role').value, d.box('Link to the post').value]).toEqual(['Mapleway Coffee', 'Shift Supervisor', url])
      expect(d.box('Job post').value).toContain('ServSafe')
      expect(status()).toContain('Read from jobs.example.com')
    })
    it('keeps what was typed, and an answer that is no longer wanted out', async () => {
      let give = (_: string): void => {}
      answer(() => new Promise((r) => (give = r)))
      const d = await dialog()
      await d.type('Company', 'Mapleway')
      await d.put('Job post', url)
      expect(status()).toContain('Reading the post on jobs.example.com')
      await d.put('Job post', '')
      give(page)
      await settle()
      expect([d.box('Job post').value, d.box('Company').value, d.box('Role').value]).toEqual(['', 'Mapleway', ''])
      await d.put('Job post', url)
      give(page)
      await settle()
      expect([d.box('Company').value, d.box('Role').value]).toEqual(['Mapleway', 'Shift Supervisor'])
    })
    it('says how to go on where a site only answers a browser, and keeps the link', async () => {
      const asked = answer(async () => page)
      const d = await dialog()
      await d.put('Job post', 'https://www.linkedin.com/jobs/view/1')
      await settle()
      expect(asked).toEqual([])
      expect(status()).toMatch(/LinkedIn shows its posts only in the browser\. Open the post there, press ⌘A and ⌘C, then paste it here/)
      expect([d.box('Job post').value, d.box('Link to the post').value]).toEqual(['', 'https://www.linkedin.com/jobs/view/1'])
      await d.put('Job post', POST)
      expect(status()).toBe('')
      expect(d.box('Company').value).toBe('Willow Bank')
    })
    it('tries again after a lost connection', async () => {
      let up = false
      answer(async () => (up ? page : Promise.reject('Could not reach the site. Check the link and your internet connection.')))
      const d = await dialog()
      await d.put('Job post', url)
      await settle()
      expect(status()).toContain('Could not reach the site')
      up = true
      await act(async () => [...document.querySelectorAll('button')].find((b) => b.textContent!.includes('Try again'))!.click())
      await settle()
      expect(d.box('Role').value).toBe('Shift Supervisor')
    })
    it('asks no site while a link is typed, and reads it when told to', async () => {
      const asked = answer(async () => page)
      const d = await dialog()
      await d.type('Job post', url)
      expect(asked).toEqual([])
      expect(status()).toBe('The post is on jobs.example.com.Read it')
      await act(async () => void d.box('Job post').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })))
      await settle()
      expect(asked).toEqual([url])
      expect([d.box('Role').value, d.box('Link to the post').value]).toEqual(['Shift Supervisor', url])
    })
    it('offers to read the post when only its link was given', async () => {
      const asked = answer(async () => page)
      const d = await dialog()
      await d.type('Link to the post', url)
      expect(status()).toContain('The post is on jobs.example.com.')
      await act(async () => [...document.querySelectorAll('button')].find((b) => b.textContent === 'Read it')!.click())
      await settle()
      expect(asked).toEqual([url])
      expect(d.box('Company').value).toBe('Mapleway Coffee')
      expect(d.box('Job post').value).toContain('ServSafe')
    })
    it('says so at once when that link leads where only a browser gets in', async () => {
      const asked = answer(async () => page)
      const d = await dialog()
      await d.put('Link to the post', 'https://www.linkedin.com/jobs/view/1')
      expect(status()).toContain('LinkedIn shows its posts only in the browser.')
      await d.put('Job post', POST)
      expect(status()).toBe('')
      expect([asked, d.box('Link to the post').value]).toEqual([[], 'https://www.linkedin.com/jobs/view/1'])
    })
    it('lets go of the link when another post takes its place', async () => {
      answer(async () => page)
      const d = await dialog()
      await d.put('Job post', url)
      await settle()
      const read = d.box('Job post').value
      await d.put('Job post', read.slice(12))
      expect(d.box('Link to the post').value).toBe(url)
      await d.put('Job post', POST)
      expect([d.box('Link to the post').value, d.box('Company').value]).toEqual(['', 'Willow Bank'])
      // One that was typed is not the app's to remove.
      await d.type('Link to the post', 'example.org/42')
      await d.put('Job post', 'Office Manager\nOakridge Clinic\n\nOakridge Clinic is hiring an Office Manager.')
      expect(d.box('Link to the post').value).toBe('example.org/42')
    })
    it('never saves the link as the post', async () => {
      answer(() => new Promise(() => {}))
      const d = await dialog()
      await d.type('Role', 'Shift Supervisor')
      await d.put('Job post', url)
      await act(async () => [...document.querySelectorAll('button')].find((b) => b.textContent!.includes('Create copy'))!.click())
      expect(d.made[0]).toMatchObject({ post: '', link: url, role: 'Shift Supervisor' })
    })
  })
})
