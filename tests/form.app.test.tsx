/** Writing in the form: what the keys, undo, a paste and the buttons beside a line do, in the whole app. */
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Entry, JobInfo, ResumeDoc, Section } from '../src/shared/resume/types'
import { button, click, dialog, file, key, paste, person, ROOT, saved, start, stop, type, wait, type World } from './helpers/app'

vi.mock('../src/renderer/src/components/PdfPreview', () => ({ PdfPreview: ({ info }: { info?: unknown }) => info ?? null }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ ask: async () => true, message: async () => 'Save' }))
beforeEach(() => localStorage.clear())
afterEach(stop)

type Box = HTMLTextAreaElement
const A = `${ROOT}/Dana.resume`
const B = `${ROOT}/Ben.resume`
const at = (p: string): Box => document.querySelector<Box>(`[data-at="${p}"] textarea`) ?? document.querySelector<Box>(`[data-at="${p}"]`)!
const entries = (d: ResumeDoc): Entry[] => (d.data.sections.find((s) => s.kind === 'entries') as { items: Entry[] }).items
const dana = (bullets: string[], more: (d: ResumeDoc) => void = () => {}, rest: Partial<ResumeDoc> = {}): string => {
  const d = person('Dana Whitlock', rest)
  entries(d)[0].bullets = bullets
  more(d)
  return file(d)
}
const now = async (w: World): Promise<ResumeDoc> => (await w.menu('save'), saved(w, A))
const bullets = async (w: World): Promise<string[]> => entries(await now(w))[0].bullets
const caret = (el: Box, from: number, to = from): Promise<void> => act(async () => (el.focus(), el.setSelectionRange(from, to)))
/** Where the keyboard is: what the box says, and the caret as a bar. Or the button. */
const here = (): string => {
  const el = document.activeElement as Box
  if (el === (document.body as unknown)) return 'nowhere'
  return el.selectionStart == null ? (el.getAttribute('aria-label') ?? el.textContent!.trim()) : `${el.value.slice(0, el.selectionStart)}|${el.value.slice(el.selectionEnd)}`
}
/** With the keyboard: a click without a pointer. */
const press = async (el: HTMLElement): Promise<void> => {
  await act(async () => (el.focus(), void el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 }))))
  await wait(40)
}
const tool = (label: string, n = 0): HTMLButtonElement => [...document.querySelectorAll<HTMLButtonElement>('[data-form] button')].filter((b) => b.getAttribute('aria-label') === label)[n]
const LIST = ['Lead 14 pickers', 'Trained new hires', 'Kept the yard safe', 'Cut errors by 18%']

describe('⌘Z takes the caret back to where it was', () => {
  it('after Return at the end of a bullet, and at the end of the last one', async () => {
    const w = await start({ [A]: dana(LIST) }, A)
    for (const n of [0, 3]) {
      await caret(at(`a.bullet.${n}`), LIST[n].length)
      await key(at(`a.bullet.${n}`), 'Enter')
      expect(here()).toBe('|')
      await w.menu('undo')
      expect(here()).toBe(`${LIST[n]}|`)
    }
    expect(await bullets(w)).toEqual(LIST)
  })

  it('after a bullet was cut in two, joined to the one above, and moved', async () => {
    const w = await start({ [A]: dana(LIST) }, A)
    await caret(at('a.bullet.0'), 7)
    await key(at('a.bullet.0'), 'Enter')
    expect(here()).toBe('|pickers')
    await w.menu('undo')
    expect(here()).toBe('Lead 14| pickers')
    await w.menu('redo')
    expect(here()).toBe('|pickers')
    await w.menu('undo')
    await caret(at('a.bullet.1'), 0)
    await key(at('a.bullet.1'), 'Backspace')
    expect(here()).toBe('Lead 14 pickers |Trained new hires')
    await w.menu('undo')
    expect(here()).toBe('|Trained new hires')
    await caret(at('a.bullet.0'), 4)
    await key(at('a.bullet.0'), 'ArrowDown', { metaKey: true, ctrlKey: true })
    expect(here()).toBe('Lead| 14 pickers')
    await w.menu('undo')
    expect(here()).toBe('Lead| 14 pickers')
    expect(await bullets(w)).toEqual(LIST)
  })

  it('after a list was pasted, and a bullet deleted', async () => {
    const w = await start({ [A]: dana(['Lead 14 pickers', '', 'Kept the yard safe', 'Ran the night shift']) }, A)
    await caret(at('a.bullet.1'), 0)
    await paste(at('a.bullet.1'), '• One\n• Two\n• Three')
    expect(here()).toBe('Three|')
    await w.menu('undo')
    expect(here()).toBe('|')
    expect(document.activeElement).toBe(at('a.bullet.1'))
    await press(tool('Delete bullet 1'))
    await w.menu('undo')
    expect(here()).toBe('Lead 14 pickers|')
  })

  it('one box at a time, however quickly they were filled in, and one replacement at a time', async () => {
    const w = await start({ [A]: dana(['Led team A', 'Led team B', 'Led team C']) }, A)
    await caret(at('basics.name'), 0)
    await type(at('basics.name'), 'Dana W. Whitlock')
    await act(async () => at('basics.headline').focus())
    await type(at('basics.headline'), 'Yard Lead')
    await w.menu('undo')
    expect([at('basics.name').value, at('basics.headline').value]).toEqual(['Dana W. Whitlock', 'Warehouse Supervisor'])
    await w.menu('replace')
    const bar = (l: string): HTMLInputElement => document.querySelector<HTMLInputElement>(`input[aria-label="${l}"]`)!
    await type(bar('Find in the resume'), 'team')
    await type(bar('Replace with'), 'crew')
    for (let i = 0; i < 3; i++) await key(bar('Replace with'), 'Enter')
    expect(await bullets(w)).toEqual(['Led crew A', 'Led crew B', 'Led crew C'])
    // The bar has a ⌘Z of its own, for what is typed there.
    await key(bar('Replace with'), 'Escape')
    await w.menu('undo')
    expect(await bullets(w)).toEqual(['Led crew A', 'Led crew B', 'Led team C'])
  })
})

describe('a paste', () => {
  const pasted = async (into: string, text: string, from = into.length): Promise<string[]> => {
    const w = await start({ [A]: dana(['Opened the store', into, 'Closed the store']) }, A)
    await caret(at('a.bullet.1'), from)
    await paste(at('a.bullet.1'), text)
    const out = await bullets(w)
    await stop()
    return out.slice(1, -1)
  }
  it('has its signs taken off, and each bullet is one of its own', async () => {
    expect(await pasted('', '• Managed a team\n')).toEqual(['Managed a team'])
    expect(await pasted('Trained new hires', '• Managed a team\n• Kept the books')).toEqual(['Trained new hires', 'Managed a team', 'Kept the books'])
    // From Word: a list in a list, and one that went through a PDF.
    expect(await pasted('', 'o\tManaged a team\no\tKept the books')).toEqual(['Managed a team', 'Kept the books'])
    expect(await pasted('', '\uF0B7 Managed a team\n\uF0B7 Kept the books')).toEqual(['Managed a team', 'Kept the books'])
    expect(await pasted('', '•Managed a team\n✓Kept the books')).toEqual(['Managed a team', 'Kept the books'])
  })
  it('of words stays in its bullet', async () => {
    expect(await pasted('Trained hires', 'new ', 8)).toEqual(['Trained new hires'])
    expect(await pasted('', '*italic* words')).toEqual(['*italic* words'])
    expect(await pasted('Trained hires', ' - all of them')).toEqual(['Trained hires - all of them'])
  })
  it('of a list into Skills is a line with commas', async () => {
    const skills = async (from: string, text: string): Promise<string> => {
      const w = await start({ [A]: dana(LIST, (d) => void d.data.sections.push({ id: 'sk', title: 'Skills', kind: 'skills', items: [{ id: 'k1', label: '', value: from }] })) }, A)
      await caret(at('k1.value'), from.length)
      await paste(at('k1.value'), text)
      const { items } = (await now(w)).data.sections.at(-1) as Section & { kind: 'skills' }
      await stop()
      return items[0].value
    }
    expect(await skills('', '• Excel\n• QuickBooks\n• Data entry')).toBe('Excel, QuickBooks, Data entry')
    expect(await skills('', 'Excel\nWord\nPowerPoint')).toBe('Excel, Word, PowerPoint')
    expect(await skills('SAP, Oracle, ', 'Excel\nWord\nPowerPoint')).toBe('SAP, Oracle, Excel, Word, PowerPoint')
    expect(await skills('SAP, Oracle', 'Excel\nWord')).toBe('SAP, Oracle, Excel, Word')
    // Commas already: the line has only wrapped.
    expect(await skills('', 'Excel, Word,\nPowerPoint, Outlook')).toBe('Excel, Word, PowerPoint, Outlook')
  })
})

describe('the keyboard goes on from where it was', () => {
  it('after a job is deleted, with the next one open or folded', async () => {
    await start({ [A]: dana(LIST) }, A)
    await press(tool('Delete job'))
    expect(document.activeElement!.closest('[data-entry]')!.getAttribute('data-entry')).toBe('Forklift Operator')
    await stop()
    await start({ [A]: dana(LIST, (d) => entries(d).forEach((e, i) => (e.id = `fold${i}`))) }, A)
    await act(async () => document.querySelectorAll('[data-entry]')[1].querySelector<HTMLButtonElement>('[aria-expanded]')!.click())
    await press(tool('Delete job'))
    expect(document.activeElement!.closest('[data-entry]')!.getAttribute('data-entry')).toBe('Forklift Operator')
    expect(document.activeElement!.getAttribute('aria-expanded')).toBe('false')
  })

  it('after bullets set aside are put back, the last one too', async () => {
    const w = await start({ [A]: dana(['Lead 14 pickers', 'Trained new hires', 'Kept the yard safe']) }, A)
    await press(tool('Set bullet 3 aside'))
    await press(tool('Set bullet 2 aside'))
    await click('2 set aside')
    await press(tool('Put back'))
    expect(here()).toBe('Put back')
    await press(tool('Put back'))
    expect(here()).toMatch(/\|/)
    expect(await bullets(w)).toHaveLength(3)
  })

  it('after a search that found nothing, and one with everything replaced', async () => {
    const w = await start({ [A]: dana(LIST) }, A)
    const find = (): HTMLInputElement => document.querySelector<HTMLInputElement>('input[aria-label="Find in the resume"]')!
    await caret(at('a.bullet.0'), 6)
    await w.menu('find')
    await type(find(), 'zebra')
    await key(find(), 'Escape')
    expect(here()).toBe('Lead 1|4 pickers')
    await w.menu('replace')
    await type(find(), 'pickers')
    await type(document.querySelector('input[aria-label="Replace with"]')!, 'packers')
    await press(button('Replace all')!)
    expect(document.activeElement).toBe(find())
    await key(find(), 'Escape')
    expect(here()).not.toBe('nowhere')
    expect((await bullets(w))[0]).toBe('Lead 14 packers')
  })

  it('after the last thing there was to reuse is added', async () => {
    const old = person('Dana Whitlock')
    entries(old).push({ ...entries(old)[0], id: 'z', title: 'Yard Lead', subtitle: 'Birch Depot', bullets: ['Ran the yard'] })
    const w = await start({ [A]: dana(LIST), [`${ROOT}/Old.resume`]: file(old) }, A)
    await wait(300)
    await press(button('Reuse a job…')!)
    await press(dialog()!.querySelector<HTMLElement>('[data-add]')!)
    await click('Done', dialog()!)
    await wait(250)
    expect(entries(await now(w)).map((e) => e.title)).toContain('Yard Lead')
    expect(here()).toBe('Add job')
  })

  it('from one skill added in Job match to the next, and none goes into a hidden section', async () => {
    const job = { company: 'Harbor Point', role: 'Warehouse Supervisor', link: '', status: 'preparing', sent: '', notes: '', post: 'Warehouse Supervisor\nHarbor Point Logistics\n\nRequirements\n• QuickBooks\n• Inventory management\n• SAP\n• Excel' } as JobInfo
    const w = await start({ [A]: dana(LIST, (d) => void d.data.sections.push({ id: 'sk', title: 'Skills', kind: 'skills', hidden: true, items: [{ id: 'k1', label: '', value: 'Oracle' }] }), { job }) }, A)
    await w.menu('job-match')
    await wait(150)
    const add = (): HTMLButtonElement[] => [...document.querySelectorAll<HTMLButtonElement>('[data-testid="jd-results"] button[aria-label^="Add "]')]
    const names = add().map((b) => b.getAttribute('aria-label')!)
    expect(names.length).toBeGreaterThan(2)
    await press(add()[0])
    await wait(200)
    expect(here()).toBe(names[1])
    for (let left = add().length; left; left--) await press(add()[0])
    await wait(400)
    expect(document.activeElement).toBe(document.querySelector('[data-testid="jd-results"]'))
    const skills = (await now(w)).data.sections.filter((s) => s.kind === 'skills')
    expect(skills.map((s) => [!!s.hidden, s.items.length && s.items[0].value.split(', ').length])).toEqual([[true, 1], [false, names.length]])
  })
})

describe('“Show” leads to where something can be done', () => {
  const show = async (w: World, tip: RegExp): Promise<void> => {
    await w.menu('review')
    await click(/^Overview/).catch(() => {})
    await wait(50)
    const row = [...document.querySelectorAll('[data-testid="checks-list"] > li')].find((l) => tip.test(l.textContent!))!
    await click(/^Show/, row, 100)
  }
  const SUMMARY = 'Warehouse supervisor who has run two shifts in a busy cold store for eight years and trained more than thirty people on safety, scanning, loading and pallet building, with a forklift license and a clean record at two companies in Oregon.'
  it('the button for a bullet, in a job without any', async () => {
    const w = await start({ [A]: dana([], (d) => ((entries(d)[1].bullets = []), (d.data.sections[0] = { id: 'sum', title: 'Summary', kind: 'text', body: SUMMARY }))) }, A)
    await show(w, /Add bullet points/)
    expect(here()).toBe('Add bullet')
    expect(document.activeElement!.closest('[data-entry]')!.getAttribute('data-entry')).toBe('Warehouse Supervisor')
  })
  it('a box for the link, where a project has none yet', async () => {
    const w = await start(
      {
        [A]: dana(LIST, (d) => {
          d.data.basics.headline = 'Software Engineer'
          d.data.sections[0] = { id: 'sum', title: 'Summary', kind: 'text', body: SUMMARY.replace('Warehouse supervisor', 'Software engineer') }
          d.data.sections.push({ id: 'cp', title: 'Course Projects', kind: 'entries', items: [{ id: 'p1', title: 'Parking app', subtitle: 'React, Go', date: '2024', location: '', url: '', urlLabel: '', bullets: ['Built the map view in React'] }] })
        })
      },
      A
    )
    await show(w, /no link/)
    expect(document.activeElement).toBe(at('p1.url'))
  })
})

describe('somebody else’s resume in the same folder', () => {
  it('is never offered as their own lines', async () => {
    const ben = person('Ben Okafor')
    ben.data.basics.email = 'ben@mail.example'
    entries(ben)[0].bullets = ['Kept the books of the depot in QuickBooks for 4 years']
    const job = { company: 'Harbor Point', role: 'Warehouse Supervisor', link: '', status: 'preparing', sent: '', notes: '', post: 'Warehouse Supervisor\nHarbor Point\n\nRequirements\n• QuickBooks\n• SAP' } as JobInfo
    const w = await start({ [A]: dana(LIST, undefined, { job }), [B]: file(ben) }, A)
    await wait(300)
    await w.menu('job-match')
    await wait(150)
    expect(document.querySelector('[data-testid="written"]')).toBeNull()
    await w.menu('write')
    await click('Reuse…')
    await wait(60)
    expect(dialog()!.textContent).not.toContain('Kept the books')
    expect(dialog()!.textContent).toContain('No other bullets yet')
  })
})

describe('the letter’s tips', () => {
  it('leave a list and wrapped lines alone, and an address as it is', async () => {
    const letter = { to: '', greeting: 'Dear Ms. Alvarez,', closing: 'Sincerely,', body: 'I would bring to Harbor Point:\n- five years of night shifts\n- fluent Spanish\n\nI have run the night shift at Alder & Finch for six\nyears, with a team of 14.\n\nI wrote the [comunity handbook](https://alder.example/comunity) there.' }
    const w = await start({ [A]: dana(LIST, undefined, { letter }) }, A)
    w.api.spellCheck = (async (texts: string[]) => texts.flatMap((t, i) => (t.includes('comunity') ? [{ text: i, start: t.indexOf('comunity'), len: 8, word: 'comunity', fix: 'community', guesses: ['community'] }] : []))) as never
    await w.menu('letter')
    await wait(1500)
    const tips = (): Element | null => document.querySelector('[data-testid="letter-tips"]')
    expect(tips()!.textContent).not.toMatch(/Five years|Fluent|Years/)
    await press(button('Fix', tips()!)!)
    expect((await now(w)).letter!.body).toBe(letter.body.replace('[comunity', '[community'))
    expect(here()).not.toBe('nowhere')
  })
})
