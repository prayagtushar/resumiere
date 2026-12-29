import { act } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { emptyJob } from '../src/shared/resume/job'
import { newLetter } from '../src/shared/resume/letter'
import { click, file, launch, open as openFile, person, ROOT, saved, start, stop, toast, type, wait, type World } from './helpers/app'

vi.mock('../src/renderer/src/components/PdfPreview', () => ({ PdfPreview: ({ info }: { info?: unknown }) => info ?? null }))
const asked = vi.hoisted((): string[] => [])
vi.mock('@tauri-apps/plugin-dialog', () => ({ ask: async (text: string) => (asked.push(text), false), message: async (text: string) => (asked.push(text), 'Cancel') }))
afterEach(async () => {
  await stop()
  asked.length = 0
})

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

describe('a letter in an application that is for another job now', () => {
  const path = `${ROOT}/Job applications/Cedar Clinic – Receptionist.resume`
  const HARBOR = 'Office Manager\nHarbor Dental\n\nHarbor Dental is looking for an Office Manager.\n\nYou know Excel and scheduling.'
  const letter = { ...newLetter('I am applying for the Receptionist position at Cedar Clinic. Cedar Clinic is known for its calm front desk.\n\nAt Alder & Finch I lead 14 pickers.'), to: 'Ana Ruiz\nCedar Clinic', greeting: 'Dear Ms. Ruiz,' }
  const open = (files?: Record<string, string>, where = path): Promise<World> => start(files ?? { [where]: file(person('Dana Whitlock', { letter, job: { ...emptyJob(), company: 'Cedar Clinic', role: 'Receptionist', post: POST } })) }, where)
  const pane = (): string => document.querySelector('[data-testid="letter-pane"]')!.textContent!
  const replaced = async (w: World): Promise<string> => {
    await w.menu('job-match')
    await wait(50)
    await click(/Show the job post/)
    await type(document.querySelector<HTMLTextAreaElement>('[data-testid="jd-input"]')!, HARBOR)
    // The name of the file follows.
    await wait(3200)
    await w.menu('letter')
    await wait(300)
    return [...w.files.keys()][0]
  }

  it('says that it names the one it was for, also the next time, and puts the new names in', async () => {
    const w = await open()
    expect(await replaced(w)).toContain('Harbor Dental – Office Manager')
    expect(pane()).toContain('It still names Cedar Clinic, which this one was for before.')
    const files = Object.fromEntries(w.files)
    const store = { ...localStorage } as Record<string, string>
    await stop()
    const again = await launch(files, Object.keys(files)[0], { store })
    await again.menu('letter')
    await wait(80)
    expect(pane()).toContain('It still names Cedar Clinic, which this one was for before.')
    await click('Change it')
    expect(pane()).not.toContain('It still names')
    expect(pane()).toMatch(/The names are changed\. Is this true of Harbor Dental too\?“Harbor Dental is known for its calm front desk\.”/)
    await again.menu('save')
    await wait(80)
    expect(saved(again, Object.keys(files)[0]).letter).toEqual({ ...letter, to: '', greeting: 'Dear Hiring Manager,', body: letter.body.replaceAll('Cedar Clinic', 'Harbor Dental').replace('the Receptionist', 'the Office Manager') })
  })
  it('asks before such a letter goes out', async () => {
    const w = await open()
    await replaced(w)
    asked.length = 0
    await w.menu('export-pdf')
    await wait(80)
    expect(asked).toEqual(['This one is for Harbor Dental now.'])
    asked.length = 0
  })
  it('knows it from another application', async () => {
    const other = `${ROOT}/Job applications/Harbor Dental – Office Manager.resume`
    const w = await open({ [path]: file(person('Dana Whitlock', { letter: { ...letter, body: 'I am applying for the Office Manager position at Harbor Dental.' }, job: { ...emptyJob(), company: 'Cedar Clinic', role: 'Receptionist', post: POST } })), [other]: file(person('Dana Whitlock', { job: { ...emptyJob(), company: 'Harbor Dental', role: 'Office Manager' } })) })
    await w.menu('letter')
    await wait(200)
    expect(pane()).toContain('It still names Harbor Dental, which is another application.')
    await click('Change it')
    await w.menu('save')
    await wait(80)
    expect(saved(w, path).letter!.body).toBe('I am applying for the Receptionist position at Cedar Clinic.')
  })
  it('says so in the review of the resume itself', async () => {
    const w = await open()
    const r = saved(w, path)
    r.data.basics.headline = 'Receptionist for Cedar Clinic'
    w.files.set(path, JSON.stringify(r))
    await stop()
    const v = await open(Object.fromEntries(w.files))
    await replaced(v)
    await v.menu('review')
    await wait(200)
    await click('Overview')
    expect(page()).toContain('It names Cedar Clinic, which this one was for before')
  })
})

describe('what a letter still has from the job before', () => {
  const HARBOR = { ...emptyJob(), company: 'Harbor Dental', role: 'Office Manager', post: 'Office Manager\nHarbor Dental\n\nHarbor Dental is looking for an Office Manager.\n\nYou know Excel and scheduling.' }
  const LAKESIDE = 'Practice Manager\nLakeside Clinic\n\nLakeside Clinic is looking for a Practice Manager.\n\nYou know Excel and billing. Send your resume to jobs@lakeside.example.'
  const path = `${ROOT}/Job applications/Harbor Dental – Office Manager.resume`
  const other = `${ROOT}/Ben.resume`
  const now = `${ROOT}/Job applications/Lakeside Clinic – Practice Manager.resume`
  const body = 'I am applying for the Office Manager position at Harbor Dental.\n\nAt Alder & Finch I lead 14 pickers.'
  const plain = 'I would be glad to run your front desk. At Alder & Finch I lead 14 pickers.'
  const begin = async (letter: Partial<ReturnType<typeof newLetter>> = {}, job = {}, more: Parameters<typeof person>[1] = {}): Promise<World> => {
    asked.length = 0
    const w = await start({ [path]: file(person('Dana Whitlock', { job: { ...HARBOR, ...job }, letter: { ...newLetter(body), ...letter }, ...more })), [other]: file(person('Ben Okafor')) }, path)
    await w.menu('job-match')
    await wait(60)
    return w
  }
  const jd = (): HTMLTextAreaElement => document.querySelector<HTMLTextAreaElement>('[data-testid="jd-input"]')!
  const paste = async (): Promise<void> => {
    await click(/Show the job post/)
    await type(jd(), LAKESIDE)
  }
  const tips = async (w: World): Promise<string> => {
    await wait(1400)
    await w.menu('letter')
    await wait(200)
    return document.querySelector('[data-testid="letter-tips"]')?.textContent ?? ''
  }
  const field = (value: string): HTMLInputElement => [...document.querySelectorAll<HTMLInputElement>('[data-testid="job-details"] input')].find((i) => i.value === value)!
  const said = (): { to: string; greeting: string; body: string } => ({
    to: document.querySelector<HTMLTextAreaElement>('[data-letter-to]')!.value,
    greeting: document.querySelector<HTMLInputElement>('[data-letter-greeting]')!.value,
    body: document.querySelector<HTMLTextAreaElement>('[data-letter-body] textarea')!.value
  })

  it('is known when another file is opened right after, and the file has the name of its new job', async () => {
    const w = await begin()
    await paste()
    await openFile('Ben.resume')
    await wait(300)
    expect([...w.files.keys()].sort()).toEqual([other, now])
    await openFile('Job applications/Lakeside Clinic – Practice Manager.resume')
    expect(await tips(w)).toContain('It still names Harbor Dental, which this one was for before.')
  })
  it('is known when the app quits right after', async () => {
    const w = await begin()
    await paste()
    await w.quit()
    await wait(200)
    expect(Object.keys(w.gone!.files).sort()).toEqual([other, now])
    expect(JSON.parse(localStorage.getItem(`rb-was:${now}`)!)).toMatchObject([{ company: 'Harbor Dental', role: 'Office Manager' }])
  })
  it('is what the summary names, when that asks for the same job', async () => {
    const w = await begin()
    const r = person('Dana Whitlock', { job: HARBOR, letter: newLetter(body) })
    Object.assign(r.data.sections[0], { body: 'Looking for the Office Manager position at Harbor Dental.' })
    w.files.set(path, file(r))
    await stop()
    const v = await start(Object.fromEntries(w.files), path)
    await v.menu('job-match')
    await wait(60)
    await paste()
    expect(await tips(v)).toContain('It still names Harbor Dental')
  })
  it('is a company changed by hand, too, over the post of the last one', async () => {
    const w = await begin()
    await click('Edit details')
    const company = field('Harbor Dental')
    await act(async () => company.focus())
    // With a pause in the middle: half a name is no job it was for.
    await type(company, 'Harbor')
    await wait(1400)
    await type(company, 'Lakeside Clinic')
    // Still in that box when they go.
    await openFile('Ben.resume')
    await wait(300)
    const named = 'Job applications/Lakeside Clinic – Office Manager.resume'
    expect([...w.files.keys()].sort()).toEqual([other, `${ROOT}/${named}`])
    await openFile(named)
    expect(await tips(w)).toContain('It still names Harbor Dental, which this one was for before.')
    await click('Change it')
    expect(said().body).toBe(body.replace('Harbor Dental', 'Lakeside Clinic'))
    expect(document.querySelector('[data-testid="letter-tips"]')?.textContent ?? '').not.toContain('still')
  })
  it('is somebody it greets, and an address that was theirs', async () => {
    const w = await begin({ greeting: 'Dear Ms. Ruiz,', to: 'Ana Ruiz\n12 Mill Street', body: plain })
    await paste()
    expect(await tips(w)).toContain('It still greets Ms. Ruiz, from when this one was for Harbor Dental.')
    await w.menu('export-pdf')
    await wait(100)
    expect(asked).toEqual(['This one is for Lakeside Clinic now.'])
    await click('Change it')
    expect(said()).toEqual({ to: '', greeting: 'Dear Hiring Manager,', body: plain })
  })
  it('leaves whom they write to now', async () => {
    const w = await begin({ greeting: 'Dear Ms. Ruiz,', to: 'Ana Ruiz, Harbor Dental' })
    await paste()
    await tips(w)
    await type(document.querySelector('[data-letter-to]')!, 'Priya Nair, Lakeside Clinic, 12 Quay Street')
    await type(document.querySelector('[data-letter-greeting]')!, 'Dear Ms. Nair,')
    await wait(200)
    await click('Change it')
    expect(said()).toEqual({ to: 'Priya Nair, Lakeside Clinic, 12 Quay Street', greeting: 'Dear Ms. Nair,', body: body.replace('Office Manager position at Harbor Dental', 'Practice Manager position at Lakeside Clinic') })
  })
  it('is the title, at the same employer', async () => {
    const w = await begin()
    await click('Edit details')
    await type(field('Office Manager'), 'Practice Lead')
    expect(await tips(w)).toContain('It still applies for Office Manager, which this one was for before.')
    await click('Change it')
    expect(said().body).toBe(body.replace('Office Manager', 'Practice Lead'))
    // And the one before that, when the employer is another one as well.
    await w.menu('job-match')
    await type(document.querySelector('[data-letter-body] textarea')!, body)
    await type(field('Harbor Dental'), 'Lakeside Clinic')
    await tips(w)
    await click('Change it')
    expect(said().body).toBe(body.replace('Office Manager position at Harbor Dental', 'Practice Lead position at Lakeside Clinic'))
  })
  it('goes into a copy with it', async () => {
    const w = await begin()
    await paste()
    await wait(3200)
    await w.menu('palette')
    await wait(80)
    await type(top().querySelector('input')!, 'duplicate')
    await wait(80)
    await click(/Duplicate/, top())
    await wait(300)
    expect([...w.files.keys()]).toContain(now.replace('.resume', ' copy.resume'))
    expect(await tips(w)).toContain('It still names Harbor Dental, which this one was for before.')
  })
  it('is no address for the next message', async () => {
    const w = await begin({ greeting: 'Dear Ms. Ruiz,', to: 'ana.ruiz@harbordental.example', body: '[Something to say]' }, { notes: 'Ana Ruiz runs the desk: ana.ruiz@harbordental.example. Bring the diploma.' })
    await paste()
    await click(/Email it/)
    await wait(80)
    const mail = (): string => [...top().querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea')].map((x) => x.value).join('\n')
    expect(mail()).toMatch(/^jobs@lakeside\.example\n/)
    expect(mail()).not.toMatch(/Ruiz|harbordental/)
    await click('Close', top())
    // They are still there to read, and theirs again with the job they belong to.
    await click('Undo')
    await wait(1400)
    await w.menu('palette')
    await wait(80)
    await type(top().querySelector('input')!, 'apply by email')
    await wait(80)
    await click(/Apply by email/, top())
    await wait(80)
    expect(mail()).toMatch(/^ana\.ruiz@harbordental\.example\n[\s\S]*Dear Ms\. Ruiz,/)
  })
  it('is undone with its name, when another file is open by then', async () => {
    const w = await begin()
    await paste()
    await openFile('Ben.resume')
    await wait(300)
    expect(toast()).toContain('This is now for Practice Manager at Lakeside Clinic.')
    await click('Undo')
    await wait(400)
    expect([...w.files.keys()].sort()).toEqual([other, path])
    expect(saved(w, path).job).toMatchObject({ company: 'Harbor Dental', role: 'Office Manager' })
  })
  it('is asked about in the resume itself, before it goes out', async () => {
    const w = await begin()
    await w.menu('write')
    await type(document.querySelector('[data-at="basics.headline"] input, input[data-at="basics.headline"]')!, 'Office Manager for Harbor Dental')
    await w.menu('job-match')
    await paste()
    await wait(1500)
    asked.length = 0
    await w.menu('export-pdf')
    await wait(100)
    expect(asked).toEqual(['This one is for Lakeside Clinic now.'])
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
