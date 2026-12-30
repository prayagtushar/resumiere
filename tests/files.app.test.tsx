/** What people do to their files while the app has them open, and what must never happen to their words: the whole app,
 *  with files in memory. */
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FormsContent } from '../src/shared/ipc'
import type { JobInfo, ResumeDoc } from '../src/shared/resume/types'
import { at, button, click, dialog, file, key, launch, open, person, rename, ROOT, row, saved, sleep, state, stop, titled, toast, type, until, wait, type World } from './helpers/app'

const q = vi.hoisted(() => ({ said: [] as string[], yes: true as boolean, message: 'Save' }))
vi.mock('../src/renderer/src/components/PdfPreview', () => ({ PdfPreview: ({ info }: { info?: unknown }) => info ?? null }))
vi.mock('@tauri-apps/plugin-dialog', () => ({
  ask: async (body: string, o: { title: string; okLabel: string; cancelLabel: string }) => (q.said.push(`${o.title} | ${body} [${o.okLabel} / ${o.cancelLabel}]`), q.yes),
  message: async (body: string, o: { title: string }) => (q.said.push(`${o.title} | ${body} [Save / Don’t Save / Cancel]`), q.message)
}))
beforeEach(() => (localStorage.clear(), sessionStorage.clear(), Object.assign(q, { said: [], yes: true, message: 'Save' })))
afterEach(stop)

type Api = Record<string, (...a: any[]) => any>
const A = `${ROOT}/Dana.resume`
const B = `${ROOT}/Ben.resume`
const H = `${ROOT}/Harbor Point.resume`
const C = `${ROOT}/Cedar Bakery.resume`
const job = (more: Partial<JobInfo>): Partial<ResumeDoc> => ({ job: { company: '', role: '', link: '', status: 'preparing', sent: '', notes: '', post: '', ...more } })
const dana = file(person('Dana Whitlock'))
const ben = file(person('Ben Okafor'))
const harbor = (more: Partial<JobInfo> = {}): string =>
  file(person('Dana Whitlock', job({ company: 'Harbor Point', role: 'Night Shift Supervisor', notes: 'Ask for Ana', post: 'Night Shift Supervisor\nHarbor Point Logistics\nSalem, OR\n\nHow to apply\nSend your resume to jobs@harborpoint.example', ...more })))
const cedar = file(person('Dana Whitlock', job({ company: 'Cedar Bakery', role: 'Head Baker', status: 'interview', sent: '2026-12-01', interview: '2027-01-08', notes: 'Bring the recipe book' })))
const headline = (w: World, p: string): string => saved(w, p).data.basics.headline
const field = (place: string): string => at(place).value
const names = (w: World): string[] => [...w.files.keys()].map((k) => k.slice(ROOT.length + 1)).sort()
const away = (): Promise<void> => act(async () => void dialog()!.parentElement!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })))
const pick = async (value: string, n = 0): Promise<void> => {
  const el = document.querySelectorAll<HTMLSelectElement>('[data-abs] select')[n]
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(el, value)
    el.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await wait(100)
}
const blank = async (w: World): Promise<void> => {
  await w.menu('new')
  await click(/Start blank/, dialog()!)
  await wait(100)
  await type(at('basics.name'), 'Dana Whitlock')
  await act(async () => at('basics.headline').focus())
  await type(at('basics.headline'), 'Warehouse')
}

describe('what is asked about one application is answered for that one', () => {
  it('“Did you send it?”, with another one opened meanwhile', async () => {
    const w = await launch({ [H]: harbor(), [C]: cedar }, H)
    await w.menu('job-match')
    await click(/Email it/)
    await wait(60)
    await click(/Open in Mail/, dialog()!)
    await wait(250)
    expect(toast()).toContain('Did you send your application to Harbor Point?')
    await open('Cedar Bakery.resume')
    await click('Mark as sent')
    await wait(1700)
    expect(saved(w, C).job).toEqual(JSON.parse(cedar).job)
    expect(saved(w, H).job).toMatchObject({ company: 'Harbor Point', status: 'sent', notes: 'Ask for Ana' })
  })

  it('“Undo” of “Mark as sent”, in a resume that is for no job', async () => {
    const w = await launch({ [H]: harbor(), [A]: dana }, H)
    await w.menu('job-match')
    await click(/Mark as sent/)
    await wait(50)
    await open('Dana.resume')
    expect(saved(w, H).job!.status).toBe('sent')
    await click('Undo')
    await wait(1700)
    expect(saved(w, A).job).toBeUndefined()
    expect(saved(w, H).job!.status).toBe('preparing')
  })

  it('a thank-you and the notes for an interview, with another one opened from Finder behind them', async () => {
    const w = await launch({ [H]: harbor({ status: 'interview', sent: '2026-12-01' }), [C]: cedar }, H)
    await w.menu('job-match')
    await click(/Get ready/)
    await wait(200)
    await w.finder(C)
    await type(dialog()!.querySelector('textarea')!, 'Room 4, second floor')
    await wait(800)
    await click('Done', dialog()!)
    await wait(1900)
    expect(saved(w, C).job).toEqual(JSON.parse(cedar).job)
    expect(saved(w, H).job!.notes).toContain('Room 4, second floor')
  })

  it('never sends the resume made for one to another', async () => {
    const mailed: unknown[][] = []
    const w = await launch({ [H]: harbor(), [C]: cedar }, H, { over: () => ({ mailPdf: async (...a: unknown[]) => (mailed.push(a), true) }) })
    await w.menu('job-match')
    await click(/Email it/)
    await wait(60)
    await w.finder(C)
    expect([titled(), toast()]).toEqual(['Harbor Point', '“Cedar Bakery” opens once you close this.'])
    await click(/Open in Mail/, dialog()!)
    await wait(300)
    expect(mailed.map((m) => m[1])).toEqual(['Dana Whitlock Resume – Harbor Point'])
    expect(titled()).toBe('Cedar Bakery')
    await click('Mark as sent')
    await wait(1700)
    expect([saved(w, H).job!.status, saved(w, C).job]).toEqual(['sent', JSON.parse(cedar).job])
  })

  it('goes as a Word file to who asks for one, and as a PDF to everybody else', async () => {
    const mailed: unknown[][] = []
    const w = await launch({ [H]: harbor({ post: 'Shift Lead\n\nPlease send your resume as a Word document to jobs@harborpoint.example.' }), [C]: harbor({ company: 'Cedar Bakery' }) }, H, { over: () => ({ mailPdf: async (...a: unknown[]) => (mailed.push(a), true) }) })
    const send = async (): Promise<void> => {
      const n = mailed.length
      await click(/Open in Mail/, dialog()!)
      await until(() => mailed.length > n && !dialog())
    }
    await w.menu('job-match')
    await click(/Email it/)
    expect(dialog()!.textContent).toContain('They ask for Word.')
    expect(button('Dana Whitlock Resume – Harbor Point.docx', dialog()!)).toBeTruthy()
    await send()
    // Word files are zips.
    expect([...(mailed[0][5] as Uint8Array).slice(0, 4)]).toEqual([0x50, 0x4b, 3, 4])
    expect(toast()).toContain('with the Word file attached')
    // The PDF is a click away.
    await click(/Email it/)
    await click('PDF', dialog()!)
    expect(button('Dana Whitlock Resume – Harbor Point.pdf', dialog()!)).toBeTruthy()
    await send()
    expect(mailed[1][5]).toBeUndefined()
    await open('Cedar Bakery.resume')
    await click(/Email it/)
    expect(dialog()!.textContent).not.toContain('They ask for Word.')
    await send()
    expect(mailed[2].slice(1, 3)).toEqual(['Dana Whitlock Resume – Cedar Bakery', 'jobs@harborpoint.example'])
    expect(mailed[2][5]).toBeUndefined()
    expect(toast()).toContain('with the PDF attached')
  })

  it('a referral goes to somebody they know, with the resume, and is no application yet', async () => {
    const mailed: unknown[][] = []
    const w = await launch({ [H]: harbor({ link: 'https://harborpoint.example/4471' }) }, H, { over: () => ({ mailPdf: async (...a: unknown[]) => (mailed.push(a), true) }) })
    await w.menu('job-match')
    await click('Ask for a referral')
    await until(() => !!dialog())
    // Not the address in the post.
    expect(dialog()!.querySelector<HTMLInputElement>('input[type=email]')!.value).toBe('')
    const words = dialog()!.querySelector('textarea')!
    expect(words.value).toMatch(/^Hi \[name\],[^]*https:\/\/harborpoint\.example\/4471/)
    await type(words, words.value.replace('[name]', 'Ben'))
    await click(/Open in Mail/, dialog()!)
    await until(() => mailed.length > 0 && !dialog())
    expect(mailed[0].slice(1, 4)).toEqual(['Dana Whitlock Resume – Harbor Point', '', 'Could you refer me? Night Shift Supervisor at Harbor Point'])
    expect(mailed[0][4]).toMatch(/^Hi Ben,/)
    expect(toast()).toBe('Your email is open, with the PDF attached.')
    expect(saved(w, H).job!.status).toBe('preparing')
  })

  it('a no can be answered from the list, and there is nothing to answer where nothing was sent', async () => {
    const w = await launch({ [H]: harbor({ status: 'closed', sent: '2026-12-01' }), [C]: file({ ...JSON.parse(cedar), job: { ...JSON.parse(cedar).job, status: 'closed', sent: '', interview: '' } }) }, H)
    await w.menu('applications')
    await wait(60)
    expect(button('Write to Cedar Bakery')).toBeUndefined()
    await click('Write to Harbor Point')
    expect(dialog()!.textContent).toContain('Write back after a no')
    expect(dialog()!.querySelector('textarea')!.value).toContain('please keep me in mind')
  })

  it('a resignation follows a yes: to nobody at the new place, with the notice they told before', async () => {
    const mailed: unknown[][] = []
    const over = (): Record<string, unknown> => ({ writeMail: async (...a: unknown[]) => void mailed.push(a), answers: async () => [{ id: '1', ask: 'Notice period', say: '30 days' }] })
    const w = await launch({ [H]: harbor({ status: 'offer', sent: '2026-12-01', notes: 'ana@harborpoint.example' }) }, H, { over })
    await w.menu('job-match')
    await click('Accept')
    await click(/Open in Mail/, dialog()!, 60)
    await until(() => !dialog())
    expect(mailed[0][0]).toBe('ana@harborpoint.example')
    expect(toast()).toContain('Congratulations')
    await click('Write your resignation', document.querySelector('.anim-toast')!)
    await until(() => /30 days/.test(dialog()?.querySelector('textarea')?.value ?? ''))
    expect(dialog()!.textContent).toContain('Warehouse Supervisor, Alder & Finch')
    expect(dialog()!.textContent).not.toContain('Harbor Point')
    await click(/Open in Mail/, dialog()!, 60)
    expect(mailed[1].slice(0, 2)).toEqual(['', 'My resignation'])
    expect(mailed[1][2]).toMatch(/With my notice period of 30 days, my last working day will be \w+ \d+, 20\d\d\./)
    expect(mailed[1][2]).not.toContain('Harbor')
    // It stays within reach as long as there is an offer.
    await until(() => !dialog())
    expect(button('Write your resignation', document.querySelector('[data-testid="also"]')!)).toBeTruthy()
    expect(saved(w, H).job!.status).toBe('offer')
  })

  it('the window for online forms has what an answer is written from, and never their number', async () => {
    const shown: FormsContent[] = []
    const over = (): Record<string, unknown> => ({ showPieces: async (c: FormsContent) => (shown.push(c), true) })
    await launch({ [H]: harbor({ post: 'Shift Lead\n\nPlease answer the questions in your own words, without the use of AI tools.\nCall (503) 555-0199.' }), [`${ROOT}/Applications/Cedar.resume`]: harbor({ company: 'Cedar Bakery' }) }, H, { over, settings: { memory: ['Has a forklift license.'] } }).then((w) => w.menu('forms'))
    await until(() => shown.length > 0)
    const { key, job, knows, slips } = shown.at(-1)!
    expect(key).toBeTruthy()
    expect(job).toMatchObject({ company: 'Harbor Point', role: 'Night Shift Supervisor' })
    expect(slips!.others).toEqual(['Cedar Bakery'])
    expect(knows).toMatchObject({ company: 'Harbor Point', role: 'Night Shift Supervisor', contact: ['dana@mail.example', '(503) 555-0148'] })
    expect(knows!.resume).toContain('Lead 14 pickers')
    expect(knows!.resume).not.toContain('555-0148')
    expect(knows!.rules).toContain('Has a forklift license.')
    expect(knows!.ai.map((d) => d.says)).toEqual(['Please answer the questions in your own words, without the use of AI tools.'])
    await stop()
    for (const aiProvider of ['none', '', 'apple']) {
      shown.length = 0
      await launch({ [H]: harbor() }, H, { over, settings: { aiProvider } }).then((w) => w.menu('forms'))
      await until(() => shown.length > 0)
      expect(shown.at(-1)!.knows, aiProvider).toBeUndefined()
      await stop()
    }
  })

  it('a note typed in Job match stays when the status is changed in the list right after', async () => {
    const w = await launch({ [H]: harbor({ status: 'sent', sent: '2026-12-27' }), [B]: ben }, H)
    await w.menu('job-match')
    await click('Edit details')
    await type([...document.querySelectorAll<HTMLTextAreaElement>('[data-testid="job-details"] textarea')].at(-1)!, 'Ana called: interview on Friday')
    await open('Ben.resume')
    await w.menu('applications')
    await wait(60)
    await pick('interview')
    expect(saved(w, H).job).toMatchObject({ status: 'interview', notes: 'Ana called: interview on Friday' })
    await click('Undo')
    await wait(100)
    expect(saved(w, H).job).toMatchObject({ status: 'sent', notes: 'Ana called: interview on Friday' })
  })
})

describe('text typed in a window that closes too soon', () => {
  for (const how of ['a click beside it', 'Escape'])
    it(`a message is there again after ${how}, until it is sent`, async () => {
      const w = await launch({ [H]: harbor({ status: 'interview', sent: '2026-12-10', interview: '2026-12-28' }) }, H)
      await w.menu('job-match')
      await click(/Say thanks/)
      const words = (): HTMLTextAreaElement => dialog()!.querySelector('textarea')!
      const plain = words().value
      expect(button('Start over', dialog()!)).toBeUndefined()
      await type(words(), 'Dear Ana,\n\nTwenty minutes of my own words.')
      if (how === 'Escape') await key(words(), 'Escape')
      else await away()
      await wait(300)
      expect(dialog()).toBeNull()
      await click(/Say thanks/)
      expect(words().value).toContain('my own words')
      // And without them, for whoever wants that.
      await click('Start over', dialog()!)
      expect(words().value).toBe(plain)
      expect(button('Start over', dialog()!)).toBeUndefined()
      await type(words(), 'Dear Ana,\n\nThank you.')
      await click(/Open in Mail/, dialog()!)
      await wait(100)
      expect(dialog()).toBeNull()
      expect(saved(w, H).job!.followed || state()).toBeTruthy()
    })

  it('a new application goes on where it was, unless it was canceled', async () => {
    const w = await launch({ [A]: dana, [B]: ben }, A)
    const boxes = (): string[] => [...dialog()!.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea')].map((b) => b.value)
    const fill = async (): Promise<void> => {
      await w.menu('new-application')
      await wait(60)
    }
    await fill()
    const [post, company, role] = [...dialog()!.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('textarea, input')]
    await type(post, 'Forklift license needed. Nights and weekends.')
    await type(company, 'Harbor Point')
    await type(role, 'Shift Lead')
    await away()
    await wait(300)
    expect(q.said).toEqual([])
    // The right resume to start from is opened first.
    await open('Ben.resume')
    await fill()
    expect(boxes().slice(0, 3)).toEqual(['Forklift license needed. Nights and weekends.', 'Harbor Point', 'Shift Lead'])
    await click('Start over', dialog()!)
    expect(boxes().slice(0, 3)).toEqual(['', '', ''])
    await type(dialog()!.querySelectorAll('input')[0], 'Cedar Bakery')
    await click('Cancel', dialog()!)
    await wait(200)
    await fill()
    expect(boxes().slice(0, 3)).toEqual(['', '', ''])
    await type(dialog()!.querySelectorAll('input')[0], 'Cedar Bakery')
    await click('Create copy', dialog()!)
    await wait(300)
    expect(names(w)).toContain('Job applications/Cedar Bakery.resume')
    await fill()
    expect(boxes()).not.toContain('Cedar Bakery')
  })
})

describe('files opened from Finder', () => {
  it('the one the app was started with stays open, in the folder or outside', async () => {
    const X = '/Users/x/Desktop/Ben.resume'
    await launch({ [A]: dana, [B]: ben }, A, { opens: [B] })
    await wait(200)
    expect(field('basics.name')).toBe('Ben Okafor')
    await stop()
    await launch({ [A]: dana, [X]: ben }, A, { opens: [X] })
    await wait(200)
    expect(field('basics.name')).toBe('Ben Okafor')
  })

  it('one that comes while the templates are looked at takes their place', async () => {
    const w = await launch({ [A]: dana, [B]: ben }, A)
    await w.menu('new')
    await wait(60)
    expect(dialog()).not.toBeNull()
    await w.finder(B)
    await wait(60)
    expect([dialog(), titled()]).toEqual([null, 'Ben'])
  })

  it('the one that is open already keeps what is typed in it', async () => {
    const w = await launch({ [A]: dana }, A, { settings: { autosave: false } })
    await type(at('basics.headline'), 'Night Shift Lead')
    await w.finder(A)
    expect(q.said).toEqual([])
    expect(field('basics.headline')).toBe('Night Shift Lead')
    await w.menu('save')
    expect(headline(w, A)).toBe('Night Shift Lead')
    expect(q.said).toEqual([])
  })
})

describe('typing while a file is on its way', () => {
  const slow = (op: string) => (_w: World, api: Api) => ({ workspaceOp: async (o: string, ...rest: string[]) => (o === op && (await sleep(400)), api.workspaceOp(o, ...rest)) })
  for (const then of ['another one is opened', 'the app is quit'])
    it(`what is typed while a new resume gets its file is saved when ${then}`, async () => {
      const w = await launch({ [B]: ben }, null, { over: slow('new-resume') })
      await blank(w)
      // After this pause it is saved: the file is being made now.
      await wait(1560)
      await type(at('basics.headline'), 'Warehouse Supervisor, night shift')
      if (then === 'the app is quit') await w.quit()
      else await open('Ben.resume', 0)
      await wait(700)
      const files = then === 'the app is quit' ? w.gone!.files : Object.fromEntries(w.files)
      const mine = Object.entries(files).find(([k]) => k !== B)!
      expect([JSON.parse(mine[1]).data.basics.headline, q.said]).toEqual(['Warehouse Supervisor, night shift', []])
    })

  it('changed by another program, and typed in as the window comes back: it is asked, and nothing is lost', async () => {
    let behind = 0
    q.yes = false
    const w = await launch({ [A]: dana }, A, { over: (_w, api) => ({ openPath: async (p: string) => (behind && (await sleep(behind)), api.openPath(p)) }) })
    behind = 150
    w.files.set(A, file(person('Dana Whitlock', { accent: '112233' })))
    await act(async () => void window.dispatchEvent(new Event('focus')))
    await wait(60)
    await type(at('basics.headline'), 'Typed as the window came back')
    await until(() => !!q.said.length && headline(w, A) === 'Typed as the window came back')
    expect(q.said.join()).toMatch(/changed outside the app/i)
    expect(field('basics.headline')).toBe('Typed as the window came back')
    expect(headline(w, A)).toBe('Typed as the window came back')
    expect(w.versions.get(A)!.some((v) => v.includes('112233'))).toBe(true)
  })
})

describe('files changed by other programs', () => {
  it('left half written: the good text in the window is put back', async () => {
    const w = await launch({ [A]: dana }, A)
    w.files.set(A, dana.slice(0, 300))
    await w.focus()
    expect(toast()).toMatch(/damaged/)
    expect(toast()).not.toMatch(/Reloaded/)
    await w.quit()
    await wait(100)
    expect(JSON.parse(w.gone!.files[A]).data.basics.name).toBe('Dana Whitlock')
    expect(w.versions.get(A)!.some((v) => v.length === 300)).toBe(true)
  })

  it('its folder renamed in Finder: it is followed there, and saved there', async () => {
    const J = `${ROOT}/Jobs/Harbor.resume`
    const K = `${ROOT}/Work/Harbor.resume`
    const w = await launch({ [J]: dana, [B]: ben }, J, {
      over: (w, api) => ({ saveFile: async (p: string, c: string) => { if (!w.files.has(p)) throw 'Could not save Harbor.resume: it isn’t there any more.'; return api.saveFile(p, c) } })
    })
    w.files.set(K, w.files.get(J)!)
    w.files.delete(J)
    await w.focus()
    await type(at('basics.headline'), 'Night Shift Lead')
    await wait(1700)
    expect([names(w), headline(w, K)]).toEqual([['Ben.resume', 'Work/Harbor.resume'], 'Night Shift Lead'])
  })

  it('a save that can’t be made says how to keep the text', async () => {
    const w = await launch({ [A]: dana, [B]: ben }, A, { over: () => ({ saveFile: async () => { throw 'Permission denied' } }) })
    await type(at('basics.headline'), 'An hour of work')
    await wait(1700)
    expect(toast()).toMatch(/Permission denied/)
    await click('Save as…')
    await wait(60)
    expect([...w.files.values()].filter((t) => t.includes('An hour of work'))).toHaveLength(1)
  })
  it('it is said once, not after every pause in typing, and stays to be seen beside the name', async () => {
    let shut = true
    const w = await launch({ [A]: dana, [B]: ben }, A, { over: (_w, api) => ({ saveFile: async (p: string, c: string) => { if (shut) throw 'Harbor.resume is read-only.'; return api.saveFile(p, c) } }) })
    await type(at('basics.headline'), 'Night')
    await wait(1700)
    expect([toast(), state()]).toEqual([expect.stringContaining('read-only'), 'Not savedSave as…'])
    await click('Dismiss')
    await type(at('basics.headline'), 'Night Shift')
    await wait(1700)
    expect([toast(), state()]).toEqual(['', 'Not savedSave as…'])
    // Whoever asks for it hears it again.
    await w.menu('save')
    await wait(60)
    expect(toast()).toContain('read-only')
    shut = false
    await type(at('basics.headline'), 'Night Shift Lead')
    await wait(2000)
    expect([headline(w, A), state(), toast()]).toEqual(['Night Shift Lead', 'Saved', ''])
  })

  const newer = (mood: string): string => JSON.stringify({ ...JSON.parse(dana), version: 3, mood }, null, 2)
  it('one with content the app can’t keep, changed here and on another Mac: both stay in Version history', async () => {
    const w = await launch({ [A]: newer('calm') }, A)
    await type(at('basics.headline'), 'An hour of work')
    await wait(200)
    w.files.set(A, newer('busy'))
    await w.focus()
    await wait(200)
    expect(q.said).toHaveLength(1)
    expect(field('basics.headline')).toBe('Warehouse Supervisor')
    expect(w.versions.get(A)!.some((v) => v.includes('An hour of work'))).toBe(true)
    expect(w.files.get(A)).toBe(newer('busy'))
  })

  it('that one goes to the Trash with edits: it is asked first', async () => {
    const w = await launch({ [A]: newer('calm'), [B]: ben }, A)
    await type(at('basics.headline'), 'An hour of work')
    q.yes = false
    await key(row('Dana.resume'), 'Backspace', { metaKey: true })
    await wait(100)
    expect(q.said.join()).toMatch(/without your last changes/)
    expect([names(w), field('basics.headline')]).toEqual([['Ben.resume', 'Dana.resume'], 'An hour of work'])
  })

  it('parts written by hand that this version doesn’t know: it is said, and the file stays as it is', async () => {
    const d = JSON.parse(dana)
    d.data.basics.pronouns = 'they/them'
    d.data.sections[1].items[1].salary = 52000
    const text = JSON.stringify(d, null, 2)
    const w = await launch({ [A]: text }, A)
    expect(toast()).toMatch(/can’t keep: parts it can’t read \(pronouns, salary\)/)
    await type(at('basics.headline'), 'Night Shift Lead')
    await wait(1700)
    expect(w.files.get(A)).toBe(text)
  })
})

describe('the form and its LaTeX', () => {
  it('LaTeX saved as a file of its own, then back: the form goes on in its file without a question', async () => {
    const w = await launch({ [A]: dana }, A)
    await w.menu('toggle-mode')
    await wait(150)
    await w.menu('save-as')
    await wait(60)
    await w.menu('toggle-mode')
    await wait(100)
    q.said.length = 0
    await type(at('basics.headline'), 'Night Shift Lead')
    await wait(1700)
    expect([titled(), headline(w, A), q.said]).toEqual(['Dana', 'Night Shift Lead', []])
  })

  it('renamed in the list while its LaTeX is open: the edits go into the renamed file', async () => {
    const w = await launch({ [A]: dana }, A)
    await w.menu('toggle-mode')
    await wait(150)
    await rename('Dana.resume', 'Dana Whitlock')
    await w.menu('toggle-mode')
    await wait(100)
    q.said.length = 0
    await w.focus()
    await type(at('basics.headline'), 'Night Shift Lead')
    await wait(1700)
    expect([names(w), headline(w, `${ROOT}/Dana Whitlock.resume`), q.said]).toEqual([['Dana Whitlock.resume'], 'Night Shift Lead', []])
  })

  it('a status changed in the list while its LaTeX is open is still there after an edit in the form', async () => {
    const w = await launch({ [H]: harbor({ status: 'sent', sent: '2026-12-27' }) }, H)
    await w.menu('toggle-mode')
    await wait(150)
    await w.menu('applications')
    await wait(80)
    await pick('offer')
    expect(saved(w, H).job!.status).toBe('offer')
    await w.menu('write')
    await w.menu('toggle-mode')
    await wait(100)
    q.said.length = 0
    await type(at('basics.headline'), 'Night Shift Lead')
    await wait(1700)
    expect([saved(w, H).job!.status, headline(w, H), q.said]).toEqual(['offer', 'Night Shift Lead', []])
  })

  it('a form that never got a file isn’t given up with its letter: it is asked before quitting', async () => {
    const w = await launch({ [B]: ben }, null, { ws: false })
    await blank(w)
    await w.menu('letter')
    await click(/Start (?:with an outline|from your resume)/)
    await wait(100)
    await type(document.querySelector<HTMLTextAreaElement>('[data-letter-body] textarea')!, 'Dear Ana,\n\nI wrote this for an hour.')
    await w.menu('toggle-mode')
    await wait(150)
    await w.menu('save')
    await wait(60)
    q.said.length = 0
    await w.quit()
    await wait(100)
    expect(q.said.join()).toMatch(/Save the form too\?/)
    expect(Object.values(w.gone!.files).some((t) => t.includes('for an hour'))).toBe(true)
  })
})

describe('their own PDFs', () => {
  /** As files.rs has it: a PDF that isn't the app's own, as it was written, is only replaced when told to. */
  const pdfs = (log: string[]) => (w: World) => ({
    writePdfBeside: async (_id: string, p: string, replace: boolean) => {
      const target = p.replace(/\.[^./]+$/, '') + '.pdf'
      const there = w.files.get(target)
      if (there !== undefined && !replace && !there.startsWith('page made by the app')) throw 'EXISTS'
      log.push(there ?? 'new')
      w.files.set(target, `page made by the app, ${log.length}`)
      return target
    }
  })
  const OLD = 'Dana Whitlock\nWarehouse Supervisor\ndana@mail.example | (503) 555-0148 | Portland, OR\n\nExperience\nWarehouse Supervisor, Alder & Finch, 2021 - Present\n- Lead 14 pickers over two shifts\n- Trained new hires in safety and equipment\nForklift Operator, Juniper Freight, 2018 - 2021\n- Loaded trucks for the west coast route\n\nEducation\nHigh School Diploma, Lincoln High School, 2017'

  it('one of the same name, put there after the app’s own went to the Trash, is left alone', async () => {
    const log: string[] = []
    const w = await launch({ [B]: ben }, null, { over: pdfs(log) })
    await blank(w)
    await until(() => log.length > 0)
    const pdf = `${ROOT}/Dana Whitlock Resume.pdf`
    expect(names(w)).toEqual(['Ben.resume', 'Dana Whitlock Resume.pdf', 'Dana Whitlock Resume.resume'])
    await key(row('Dana Whitlock Resume.resume'), 'Backspace', { metaKey: true })
    await wait(200)
    w.files.set(pdf, 'Their own, made in Word years ago')
    await w.focus()
    w.api.pickImportFile = (async () => ({ kind: 'docx', name: 'Dana Whitlock Resume.pdf', text: OLD })) as never
    await w.menu('import')
    await wait(100)
    await click('Open in editor', dialog()!, 100)
    await act(async () => at('basics.headline').focus())
    await type(at('basics.headline'), 'Night Shift Lead')
    await wait(2300)
    expect(w.files.get(pdf)).toBe('Their own, made in Word years ago')
    expect(log).toEqual(['new'])
  }, 30_000)

  it('the app’s own, signed in Preview since, is left alone too, and that is said', async () => {
    const log: string[] = []
    const w = await launch({ [A]: dana }, A, { over: pdfs(log) })
    await type(at('basics.headline'), 'Night Shift Lead')
    await until(() => log.length > 0)
    w.files.set(`${ROOT}/Dana.pdf`, 'signed in Preview')
    await w.focus()
    await type(at('basics.location'), 'Salem, OR')
    await until(() => /Dana\.pdf/.test(toast()))
    expect(w.files.get(`${ROOT}/Dana.pdf`)).toBe('signed in Preview')
    expect(log).toEqual(['new'])
    expect(toast()).toMatch(/Dana\.pdf/)
  }, 30_000)
})

describe('and the rest', () => {
  it('the Trash and back keeps the last words typed', async () => {
    const w = await launch({ [A]: dana, [B]: ben }, A)
    await type(at('basics.headline'), 'Night Shift Lead')
    await key(row('Dana.resume'), 'Backspace', { metaKey: true })
    await wait(100)
    expect(JSON.parse(w.trash.get(A)!).data.basics.headline).toBe('Night Shift Lead')
    await key(document.body, 'z', { metaKey: true })
    await wait(150)
    expect([titled(), field('basics.headline')]).toEqual(['Dana', 'Night Shift Lead'])
  })

  it('“Fit to one page” stays with the resume it was asked for', async () => {
    const w = await launch({ [A]: dana, [B]: file(person('Ben Okafor', { page: { paper: 'letter', fit: 0, size: 'large' } })) }, A, {
      over: () => ({ compile: async (id: string) => (id.endsWith('-fit') && (await sleep(300)), { status: 'ok', durationMs: 1, diagnostics: [], pdf: new Uint8Array([1]) }) })
    })
    await w.menu('palette')
    await wait(50)
    const box = dialog()!.querySelector('input')!
    await type(box, 'Fit to one page')
    await key(box, 'Enter')
    await wait(50)
    await open('Ben.resume')
    await wait(2500)
    expect(toast()).not.toMatch(/page/)
    await type(at('basics.headline'), 'Baker')
    await wait(1700)
    expect(saved(w, B).page).toEqual({ paper: 'letter', fit: 0, size: 'large' })
  })

  it('the chat about a deleted resume never stands beside another that gets its name', async () => {
    const chat = JSON.stringify({ at: 1, msgs: [{ role: 'user', text: 'Harbor Point let me go in May, leave that out' }, { role: 'assistant', text: 'Left out.' }] })
    localStorage.setItem(`rb-assistant:${A}`, chat)
    const w = await launch({ [A]: dana, [B]: ben }, B)
    await key(row('Dana.resume'), 'Backspace', { metaKey: true })
    await wait(200)
    await rename('Ben.resume', 'Dana')
    await wait(200)
    await w.menu('assistant')
    await wait(300)
    expect(field('basics.name')).toBe('Ben Okafor')
    expect(document.body.textContent).not.toContain('let me go in May')
  })

  describe('a file dragged out of an email', () => {
    const T = '/private/var/folders/x/T/resumiere-drop-1'
    /** Lets go of it over the window. */
    const start = async (name: string, content: string, open: string | null, more: { ws?: boolean; settings?: Record<string, unknown> } = {}): Promise<{ w: World; drop(): Promise<void> }> => {
      let let_go: (paths: string[], x: number, y: number) => void = () => {}
      const w = await launch(open ? { [A]: dana } : {}, open, {
        ...more,
        over: (_w, api: Api) => ({
          openPath: async (p: string) => (p.startsWith(T) ? { path: p, content, temporary: true } : api.openPath(p)),
          onDropPaths: (cb: typeof let_go) => ((let_go = cb), () => {})
        })
      })
      document.elementFromPoint = () => null
      return { w, drop: async () => (await act(async () => let_go([`${T}/${name}`], 5, 5)), wait(120)) }
    }
    it('gets a file of its own in the folder, where the edits go', async () => {
      const { w, drop } = await start('Ben Okafor.resume', ben, A)
      await drop()
      expect([titled(), field('basics.name'), names(w)]).toEqual(['Ben Okafor', 'Ben Okafor', ['Ben Okafor.resume', 'Dana.resume']])
      expect(toast()).toContain('Put a copy of “Ben Okafor” in your folder.')
      await type(at('basics.headline'), 'Baker')
      await wait(1700)
      expect(headline(w, `${ROOT}/Ben Okafor.resume`)).toBe('Baker')
      expect([...w.files.keys()].filter((k) => k.startsWith(T))).toEqual([])
      // The same one once more doesn't touch the first.
      await drop()
      expect(names(w)).toEqual(['Ben Okafor 2.resume', 'Ben Okafor.resume', 'Dana.resume'])
      expect(headline(w, `${ROOT}/Ben Okafor.resume`)).toBe('Baker')
    })
    it('is left to be saved where there is no folder, and LaTeX too', async () => {
      const { w, drop } = await start('Ben.resume', ben, null, { ws: false })
      await drop()
      expect([field('basics.name'), state(), w.log]).toEqual(['Ben Okafor', expect.stringMatching(/Edited|Not saved|Unsaved/i), []])
      expect(toast()).toContain('Save it to keep it.')
      await stop()
      const tex = await start('cv.tex', '\\documentclass{article}\\begin{document}Hi\\end{document}', A)
      await tex.drop()
      expect(state()).toMatch(/Edited|Not saved|Unsaved/i)
      expect(names(tex.w)).toEqual(['Dana.resume'])
    })
    it('says so when it is no resume', async () => {
      const { w, drop } = await start('Ben.resume', '{"a":1}', A)
      await drop()
      expect([toast(), titled(), names(w)]).toEqual([expect.stringContaining('Ben.resume is not a valid resume file.'), 'Dana', ['Dana.resume']])
    })
  })

  it('a file from Finder that can’t be opened is told about', async () => {
    let failed: (why: string) => void = () => {}
    await launch({ [A]: dana }, A, { over: () => ({ onOpenFailed: (cb: typeof failed) => ((failed = cb), () => {}) }) })
    await act(async () => failed('“Old CV.resume” is still in iCloud. Try again once it has been downloaded.'))
    expect([toast(), titled()]).toEqual([expect.stringContaining('still in iCloud'), 'Dana'])
  })
})
