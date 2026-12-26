import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { ResumeForm } from '../src/renderer/src/components/ResumeForm'
import { useCompile } from '../src/renderer/src/hooks/useCompile'
import type { ResumeDoc } from '../src/shared/resume/types'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root | null = null
afterEach(async () => {
  await act(async () => root?.unmount())
  root = null
  document.body.replaceChildren()
})
const mount = (): Root => {
  const host = document.createElement('div')
  document.body.appendChild(host)
  return (root = createRoot(host))
}
const later = <T,>(): { promise: Promise<T>; answer(v: T): void } => {
  let answer!: (v: T) => void
  return { promise: new Promise<T>((r) => (answer = r)), answer }
}
const type = (el: Element, text: string): void => {
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(el, text)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}

const resume = (name: string, bullets: string[]): ResumeDoc => ({
  format: 'resume-builder',
  version: 1,
  template: 'classic',
  font: null,
  data: { basics: { name, headline: '', email: '', phone: '', location: '', links: [] }, sections: [{ id: 's', kind: 'entries', title: 'Experience', items: [{ id: 'e', title: 'Nurse', subtitle: '', date: '', location: '', url: '', urlLabel: '', bullets }] }] }
})
const bulletsOf = (d: ResumeDoc): string[] => (d.data.sections[0].kind === 'entries' ? d.data.sections[0].items[0].bullets : [])

describe('an AI rewrite that comes back late', () => {
  /** Asks for a rewrite of the first bullet and gives back the open question. */
  async function ask(start: ResumeDoc): Promise<{ now(): ResumeDoc; show(key: string, d: ResumeDoc): Promise<void>; bullets(): NodeListOf<HTMLTextAreaElement>; reply(text: string): Promise<void> }> {
    const answer = later<{ ok: true; text: string }>()
    ;(window as unknown as { api: object }).api = { aiRewrite: () => answer.promise }
    let doc = start
    let key = 'one'
    const r = mount()
    const put = (): void => r.render(<ResumeForm key={key} doc={doc} onChange={(d) => ((doc = d), put())} />)
    const draw = (): Promise<void> => act(async () => put())
    await draw()
    const bullets = (): NodeListOf<HTMLTextAreaElement> => document.querySelectorAll<HTMLTextAreaElement>('[data-at^="e.bullet"] textarea')
    await act(async () => document.querySelector<HTMLButtonElement>('[data-at="e.bullet.0"] [aria-label="Rewrite with AI"]')!.click())
    await act(async () => document.querySelector<HTMLButtonElement>('[role="menuitem"]')!.click())
    return {
      now: () => doc,
      async show(k, d) {
        key = k
        doc = d
        await draw()
      },
      bullets,
      async reply(text) {
        await act(async () => answer.answer({ ok: true, text }))
        await draw()
      }
    }
  }

  it('changes its own bullet and leaves what was typed meanwhile', async () => {
    const f = await ask(resume('Ana', ['Was in charge of a ward', 'Trained nurses']))
    await act(async () => type(f.bullets()[1], 'Trained 14 nurses'))
    await f.reply('Ran a ward')
    expect(bulletsOf(f.now())).toEqual(['Ran a ward', 'Trained 14 nurses'])
  })
  it('never reaches another resume', async () => {
    const f = await ask(resume('Ana', ['Was in charge of a ward']))
    // The same words in the same place, in someone else's file.
    await f.show('two', resume('Ben', ['Was in charge of a ward']))
    await f.reply('Ran a ward')
    expect(f.now().data.basics.name).toBe('Ben')
    expect(bulletsOf(f.now())).toEqual(['Was in charge of a ward'])
  })
  it('sends no email or phone number written in the text, and keeps them in the answer', async () => {
    let sent = ''
    const f = await ask(resume('Ana', ['x']))
    ;(window as unknown as { api: object }).api = {
      aiRewrite: async (req: { text: string }) => {
        sent = req.text
        return { ok: true, text: req.text.replace('Answered', 'Handled') }
      }
    }
    await f.show('three', resume('Ana', ['Answered ana@example.com and +1 555 010 0199']))
    await act(async () => document.querySelector<HTMLButtonElement>('[data-at="e.bullet.0"] [aria-label="Rewrite with AI"]')!.click())
    await act(async () => document.querySelector<HTMLButtonElement>('[role="menuitem"]')!.click())
    expect(sent).toBe('Answered <email> and <phone>')
    expect(bulletsOf(f.now())).toEqual(['Handled ana@example.com and +1 555 010 0199'])
  })
})

describe('finishing the PDF on request', () => {
  type Made = { status: 'ok' | 'error'; pdf?: Uint8Array; diagnostics: []; durationMs: number }
  async function compiler(): Promise<{ calls: { source: string; done(status?: 'ok' | 'error'): Promise<void> }[]; put(source: string): Promise<void>; finish(): Promise<string> }> {
    const calls: { source: string; done(status?: 'ok' | 'error'): Promise<void> }[] = []
    ;(window as unknown as { api: object }).api = {
      compile: (_id: string, source: string) => {
        const a = later<Made>()
        calls.push({ source, done: async (status = 'ok') => act(async () => a.answer({ status, pdf: new Uint8Array(), diagnostics: [], durationMs: 1 })) })
        return a.promise
      }
    }
    let finish!: () => Promise<string>
    // The pause for LaTeX is one no test waits out: whatever compiles was asked for.
    const Probe = ({ source }: { source: string }): null => ((finish = useCompile('doc', source, false).finish), null)
    const r = mount()
    const put = async (source: string): Promise<void> => act(async () => r.render(<Probe source={source} />))
    await put('first')
    await act(async () => new Promise((ok) => setTimeout(ok, 5)))
    return { calls, put, finish: () => finish() }
  }

  it('draws the last edit at once, without waiting for a pause in typing', async () => {
    const c = await compiler()
    await c.calls[0].done()
    expect(await c.finish()).toBe('latest')
    await c.put('second')
    const asked = c.finish()
    await act(async () => {})
    expect(c.calls.map((x) => x.source)).toEqual(['first', 'second'])
    await c.calls[1].done()
    expect(await asked).toBe('latest')
  })
  it('goes on to what was typed while it drew', async () => {
    const c = await compiler()
    const asked = c.finish()
    await act(async () => {})
    await c.put('second')
    await c.calls[0].done()
    await act(async () => {})
    await c.calls[1].done()
    expect(await asked).toBe('latest')
    expect(c.calls.map((x) => x.source)).toEqual(['first', 'second'])
  })
  it('says when the PDF is an older one, or there is none', async () => {
    const c = await compiler()
    await c.calls[0].done('error')
    expect(await c.finish()).toBe('none')
    await c.put('good')
    const good = c.finish()
    await act(async () => {})
    await c.calls[1].done()
    expect(await good).toBe('latest')
    await c.put('broken')
    const broken = c.finish()
    await act(async () => {})
    await c.calls[2].done('error')
    expect(await broken).toBe('older')
  })
})

describe('the page while one types', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())
  const wait = (ms: number): Promise<void> => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))

  /** Every drawing takes 400 ms. */
  async function page(live: boolean, wrong = /never/) {
    const drawn: string[] = []
    let running = 0
    let most = 0
    ;(window as unknown as { api: object }).api = {
      compile: async (_id: string, source: string) => {
        drawn.push(source)
        most = Math.max(most, ++running)
        await new Promise((ok) => setTimeout(ok, 400))
        running--
        return wrong.test(source) ? { status: 'error', diagnostics: [], durationMs: 400 } : { status: 'ok', pdf: new Uint8Array(), diagnostics: [], durationMs: 400 }
      }
    }
    let now!: ReturnType<typeof useCompile>
    const Probe = ({ source }: { source: string }): null => ((now = useCompile('doc', source, live)), null)
    const r = mount()
    const put = async (source: string): Promise<void> => act(async () => r.render(<Probe source={source} />))
    await put('a')
    await wait(450)
    return { drawn, put, shown: () => now.pdfSource, state: () => now.status.kind, most: () => most, finish: () => now.finish() }
  }

  it('is drawn again soon after the last key', async () => {
    const p = await page(true)
    expect([p.shown(), p.state()]).toEqual(['a', 'ok'])
    await p.put('ab')
    await wait(250)
    expect([p.shown(), p.state()]).toEqual(['a', 'compiling'])
    await wait(400)
    expect([p.shown(), p.state()]).toEqual(['ab', 'ok'])
  })
  it('keeps up without a pause, one drawing at a time, and ends with the latest', async () => {
    const p = await page(true)
    const seen = new Set<string>()
    let text = 'a'
    for (let i = 0; i < 60; i++) {
      await p.put((text += 'x'))
      await wait(100)
      seen.add(p.shown())
    }
    expect(seen.size).toBeGreaterThan(3)
    expect(p.most()).toBe(1)
    await wait(1000)
    expect([p.shown(), p.state()]).toEqual([text, 'ok'])
  })
  it('waits for LaTeX to be finished, and never shows half of it', async () => {
    const p = await page(false, /\{$/)
    await p.put('a\\textbf{')
    await wait(900)
    expect([p.shown(), p.state(), p.drawn.length]).toEqual(['a', 'ok', 1])
    await wait(200)
    await p.put('a\\textbf{b}')
    await wait(400)
    // What was being drawn is out of date by now.
    expect([p.shown(), p.state()]).toEqual(['a', 'compiling'])
    await wait(1100)
    expect([p.shown(), p.state()]).toEqual(['a\\textbf{b}', 'ok'])
  })
  it('needs no drawing for text that is on it again', async () => {
    const p = await page(true)
    await p.put('ab')
    await p.put('a')
    await wait(2000)
    expect([p.drawn, p.state(), await p.finish()]).toEqual([['a'], 'ok', 'latest'])
  })
})
