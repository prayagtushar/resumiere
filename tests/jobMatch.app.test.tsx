import { act, type ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { today } from '../src/shared/resume/job'
import type { JobInfo } from '../src/shared/resume/types'
import { chat, click, file, person, ROOT, saved, say, sleep, start, stop, titled, toast, type, wait, type World } from './helpers/app'

vi.mock('../src/renderer/src/components/PdfPreview', () => ({ PdfPreview: ({ info }: { info?: ReactNode }) => info ?? null }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ ask: async () => true, message: async () => 'Save' }))
afterEach(stop)

const PATH = `${ROOT}/Dana Whitlock.resume`
const day = (n: number): Date => new Date(Date.now() + n * 86_400_000)
const said = (n: number): string => day(n).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
const CLINIC = `Office Manager\nCedar Clinic\n\nRun the front desk of a clinic with six doctors. You know Excel, scheduling and billing.\n\nApply by ${said(20)}. Send your resume to jobs@cedarclinic.example`
const DENTAL = `Receptionist\nHarbor Dental\n\nHarbor Dental is looking for a Receptionist.\n\nResponsibilities\n• Answer the phones and greet 60 patients a day\n\nRequirements\n• You know Dentrix and scheduling\n\nApply by ${said(5)}. Send your resume to hello@harbordental.example`
const NEXT = { company: 'Harbor Dental', role: 'Receptionist', post: DENTAL, closes: today(day(5)) }
const box = (): HTMLTextAreaElement => document.querySelector<HTMLTextAreaElement>('[data-testid="jd-input"]')!

/** The job pane of a resume for Cedar Clinic, with the post in sight. */
async function open(more: Partial<JobInfo> = {}, path = PATH): Promise<World> {
  const job: JobInfo = { company: 'Cedar Clinic', role: 'Office Manager', link: 'https://jobs.example.com/cedar', status: 'preparing', sent: '', notes: 'Ana knows them', post: CLINIC, closes: today(day(20)), ...more }
  const w = await start({ [path]: file(person('Dana Whitlock', { job })) }, path)
  await w.menu('job-match')
  await wait(50)
  if (job.post) await click(/Show the job post/)
  return w
}
/** With all of the old text selected, as ⌘A and ⌘V do it. */
const pasteOver = async (el: HTMLTextAreaElement, text: string): Promise<void> => {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(el, text)
    el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste' }))
  })
  await wait(30)
}
const jobIn = async (w: World): Promise<JobInfo> => {
  await wait(80)
  await w.menu('save')
  await wait(80)
  return saved(w, PATH).job!
}

describe('another post in the same resume', () => {
  it('takes the names, the link and the last day of the old one along when it is pasted over it', async () => {
    const w = await open()
    await type(box(), DENTAL)
    expect(await jobIn(w)).toMatchObject({ ...NEXT, link: '', notes: 'Ana knows them' })
    expect(document.querySelector('[data-testid="job-card"]')!.textContent).toMatch(/Receptionist.*Harbor Dental/s)
    await click(/Email it/)
    await wait(80)
    const mail = document.querySelector('[role="dialog"]')!
    expect([...mail.querySelectorAll('input')].map((i) => i.value)).toEqual(['hello@harbordental.example', 'Application for Receptionist: Dana Whitlock'])
    expect(mail.querySelector('textarea')!.value).not.toMatch(/Cedar|Office Manager/)
  })
  it('does so after the old one was cleared', async () => {
    const w = await open()
    await click('Clear')
    await type(box(), DENTAL)
    expect(await jobIn(w)).toMatchObject({ ...NEXT, link: '' })
  })
  it('does so when it comes from a link', async () => {
    const w = await open()
    const link = 'https://jobs.example.com/harbor'
    const about = DENTAL.split('\n').slice(3).join('\n')
    w.pages.set(link, `<script type="application/ld+json">${JSON.stringify({ '@type': 'JobPosting', title: 'Receptionist', hiringOrganization: 'Harbor Dental', description: about })}</script>`)
    await click('Clear')
    await type(box(), link)
    const job = await jobIn(w)
    expect(job).toMatchObject({ company: 'Harbor Dental', role: 'Receptionist', link, closes: today(day(5)) })
    expect(job.post).toContain('You know Dentrix')
  })
  it('does so when the assistant is told to use it here', async () => {
    const w = await open()
    await click('Assistant')
    await say(DENTAL)
    expect(chat()).toContain('is for another job. Shall I make a copy for this one?')
    await click(/Use it for this one/)
    expect(await jobIn(w)).toMatchObject({ ...NEXT, link: '' })
  })
  it('leaves what they wrote, and a post that is only changed', async () => {
    const w = await open({ company: 'Cedar Clinic, Salem' })
    await type(box(), `${CLINIC}\nPay: $24 an hour`)
    expect(await jobIn(w)).toMatchObject({ company: 'Cedar Clinic, Salem', role: 'Office Manager', link: 'https://jobs.example.com/cedar', closes: today(day(20)) })
    // Another job takes both names along, never one of them.
    await type(box(), DENTAL)
    expect(await jobIn(w)).toMatchObject({ company: 'Harbor Dental', role: 'Receptionist', link: '' })
  })
})

describe('more about the job there is', () => {
  const about = 'About the role\nYou will lead a front desk team of four and look after six physicians and their patients.\n\nRequirements\n- Excel\n- Patient scheduling and medical billing'
  const cedar = { company: 'Cedar Clinic', role: 'Office Manager', link: 'https://jobs.example.com/cedar', closes: today(day(33)), notes: 'Ana knows them' }

  it('leaves the names, the link and a day they put in', async () => {
    const w = await open({ closes: cedar.closes })
    await pasteOver(box(), `Office Manager at Cedar Clinic\n\n${about}`)
    expect(toast()).not.toMatch(/now for|Still for/)
    expect(await jobIn(w)).toMatchObject({ ...cedar, post: `Office Manager at Cedar Clinic\n\n${about}` })
  })
  it('does so without a name in it, and says so', async () => {
    const w = await open({ closes: cedar.closes })
    await pasteOver(box(), about)
    expect(toast()).toContain('Still for Cedar Clinic, though the new post doesn’t mention it.')
    expect(await jobIn(w)).toMatchObject({ ...cedar, post: about })
  })
  it('can still be another job, which then has nothing of the last one', async () => {
    const w = await open({ closes: cedar.closes })
    await pasteOver(box(), about)
    await click('It’s another job')
    const job = await jobIn(w)
    expect(job).toMatchObject({ company: '', role: '', link: '', notes: 'Ana knows them', post: about })
    expect(job.closes).toBeUndefined()
  })
  it('goes into one that was sent under a title of their own', async () => {
    const w = await open({ status: 'sent', sent: today(day(-9)), role: 'Front Office Manager' })
    await pasteOver(box(), `Office Manager at Cedar Clinic\n\n${about}`)
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    expect(await jobIn(w)).toMatchObject({ company: 'Cedar Clinic', role: 'Front Office Manager', status: 'sent', post: `Office Manager at Cedar Clinic\n\n${about}` })
  })
  it('goes into an application that was sent', async () => {
    const w = await open({ status: 'interview', sent: today(day(-9)), closes: cedar.closes })
    await pasteOver(box(), about)
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    // Nobody can tell from this one, so it is asked, and the post it was sent for stays meanwhile.
    expect(toast()).toContain('Is that more about Office Manager at Cedar Clinic?')
    expect(await jobIn(w)).toMatchObject({ ...cedar, status: 'interview', post: CLINIC })
    await click('Yes, use it')
    expect(await jobIn(w)).toMatchObject({ ...cedar, status: 'interview', post: about })
    // Another job: this one is as it was, and that one gets a copy.
    await pasteOver(box(), CLINIC)
    expect(await jobIn(w)).toMatchObject({ ...cedar, status: 'interview', post: CLINIC })
    await pasteOver(box(), about)
    await click('No, another job')
    await wait(60)
    expect(document.querySelector('[role="dialog"]')!.textContent).toContain('New application')
    expect(document.querySelector<HTMLTextAreaElement>('[role="dialog"] textarea')!.value).toBe(about)
    expect(await jobIn(w)).toMatchObject({ ...cedar, status: 'interview', post: CLINIC })
  })
  it('is asked about where it names the employer and no title', async () => {
    const more = 'Cedar Clinic is growing! We need someone to help our six doctors, draw blood and look after the instruments. A phlebotomy certificate is required.'
    const w = await open()
    await pasteOver(box(), more)
    expect(toast()).toContain('Still for Office Manager at Cedar Clinic.')
    await click('It’s another job')
    expect(await jobIn(w)).toMatchObject({ company: 'Cedar Clinic', role: '', link: '', post: more })
    await stop()
    const v = await open({ status: 'sent', sent: today(day(-9)) })
    await pasteOver(box(), more)
    expect(toast()).toContain('Is that more about Office Manager at Cedar Clinic?')
    expect((await jobIn(v)).post).toBe(CLINIC)
  })
})

describe('the way back from another post', () => {
  const mine = { company: 'Cedar Clinic', role: 'Office Manager', link: 'https://jobs.example.com/cedar', closes: today(day(33)), post: CLINIC }

  it('is one click, and says who it is for now', async () => {
    const w = await open({ closes: mine.closes })
    await pasteOver(box(), DENTAL)
    expect(toast()).toContain('This is now for Receptionist at Harbor Dental.')
    expect(await jobIn(w)).toMatchObject({ ...NEXT, link: '' })
    await pasteOver(box(), CLINIC.replace('Cedar Clinic', 'Juniper Clinic'))
    await click('Undo')
    expect(await jobIn(w)).toMatchObject(NEXT)
  })
  it('is to put the old text back, too', async () => {
    const w = await open({ closes: mine.closes })
    await pasteOver(box(), DENTAL)
    await pasteOver(box(), CLINIC)
    expect(await jobIn(w)).toMatchObject(mine)
    // And forth.
    await pasteOver(box(), DENTAL)
    expect(await jobIn(w)).toMatchObject({ ...NEXT, link: '' })
  })
  it('is there when the assistant took it', async () => {
    const w = await open({ closes: mine.closes })
    await click('Assistant')
    await say(DENTAL)
    await click(/Use it for this one/)
    expect(toast()).toContain('This is now for Receptionist at Harbor Dental.')
    await click('Undo')
    expect(await jobIn(w)).toMatchObject(mine)
  })
})

describe('the file of an application', () => {
  const NAMED = `${ROOT}/Job applications/Cedar Clinic – Office Manager.resume`
  const names = (w: World): string[] => [...w.files.keys()].map((p) => p.slice(ROOT.length + 1)).sort()
  /** Autosave, and a moment for the name. */
  const settled = (): Promise<void> => wait(3000)

  it('is called after the job it is for now, and so is its PDF', async () => {
    localStorage.setItem('rb-own-pdfs', JSON.stringify([NAMED.replace('.resume', '.pdf')]))
    const w = await open({}, NAMED)
    w.files.set(NAMED.replace('.resume', '.pdf'), '%PDF')
    await pasteOver(box(), DENTAL)
    await settled()
    expect(names(w)).toEqual(['Job applications/Harbor Dental – Receptionist.pdf', 'Job applications/Harbor Dental – Receptionist.resume'])
    expect(titled()).toBe('Harbor Dental – Receptionist')
    expect(saved(w, NAMED.replace('Cedar Clinic – Office Manager', 'Harbor Dental – Receptionist')).job).toMatchObject(NEXT)
    await pasteOver(box(), CLINIC)
    await settled()
    expect(names(w)).toEqual(['Job applications/Cedar Clinic – Office Manager.pdf', 'Job applications/Cedar Clinic – Office Manager.resume'])
  })
  it('waits until the name is typed, and takes a number where there is one like it', async () => {
    const w = await open({}, NAMED)
    w.files.set(NAMED.replace('Office Manager', 'Practice Lead'), file(person('Dana Whitlock')))
    await click('Edit details')
    const role = [...document.querySelectorAll<HTMLInputElement>('[data-testid="job-details"] input')].find((i) => i.value === 'Office Manager')!
    await act(async () => role.focus())
    await type(role, 'Practice Lead')
    await settled()
    expect(names(w)).toContain('Job applications/Cedar Clinic – Office Manager.resume')
    await act(async () => role.blur())
    await settled()
    expect(names(w)).toEqual(['Job applications/Cedar Clinic – Practice Lead 2.resume', 'Job applications/Cedar Clinic – Practice Lead.resume'])
  })
  it('keeps a name somebody gave it, and the one it was sent with', async () => {
    const w = await open({}, `${ROOT}/For Ana.resume`)
    await pasteOver(box(), DENTAL)
    await settled()
    expect(names(w)).toEqual(['For Ana.resume'])
    await stop()
    const v = await open({ status: 'sent', sent: today(day(-9)) }, NAMED)
    await click('Edit details')
    const company = [...document.querySelectorAll<HTMLInputElement>('[data-testid="job-details"] input')].find((i) => i.value === 'Cedar Clinic')!
    await type(company, 'Cedar Clinic Group')
    await settled()
    expect(names(v)).toEqual(['Job applications/Cedar Clinic – Office Manager.resume'])
  })
})

describe('what the post asks of whoever applies', () => {
  const ASKS = `${CLINIC}\n\nYour one-page cover letter should say why you like working with patients.\nPlease send your resume as a PDF.\nWe do not accept applications written by "AI".`
  const quotes = (id: string): string[] => [...document.querySelectorAll(`[data-testid="${id}"] li span`)].map((x) => x.textContent!)
  it('stands under the match in its own words, until it has been sent', async () => {
    await open({ post: ASKS })
    expect(quotes('how-to-apply')).toEqual(['“We do not accept applications written by ‘AI’.”', '“Your one-page cover letter should say why you like working with patients.”', '“Please send your resume as a PDF.”'])
    await stop()
    await open()
    expect(document.querySelector('[data-testid="jd-results"]')!.textContent).toMatch(/keyword match/)
    expect(quotes('how-to-apply')).toEqual([])
    await stop()
    await open({ post: ASKS, status: 'sent', sent: today(day(-2)) })
    expect(quotes('how-to-apply')).toEqual([])
  })
  it('has the click that does it beside it', async () => {
    const w = await open({ post: `${CLINIC}\n\nYour cover letter should say why you like working with patients.\nPlease email your resume in Word format, and include two references.\nNo phone calls, please.` })
    const does = (): string[] => [...document.querySelectorAll('[data-testid="how-to-apply"] button')].map((b) => b.textContent!)
    expect(does()).toEqual(['Write the letter', 'Export as Word', 'Add your references'])
    await click('Write the letter')
    await wait(60)
    expect(document.querySelector('[data-testid="letter-pane"]')).toBeTruthy()
    await w.menu('job-match')
    // The people get a section the resume leaves out, and once somebody is in it, a page of their own.
    await click('Add your references')
    await wait(120)
    expect((document.activeElement as HTMLTextAreaElement).placeholder).toBe('Name, job title, company, phone number')
    await type(document.activeElement as HTMLTextAreaElement, 'Ana Ruiz, Operations Manager, Harbor House, (503) 555-0111')
    await wait(60)
    const made: { id: string; tex: string }[] = []
    const out: unknown[] = []
    Object.assign(w.api, {
      compile: async (id: string, tex: string) => (made.push({ id, tex }), { status: 'ok', durationMs: 1, diagnostics: [], pdf: new Uint8Array([1]) }),
      exportFile: async (...a: unknown[]) => (out.push(a), `${ROOT}/Dana Whitlock References – Cedar Clinic.pdf`)
    })
    await w.menu('job-match')
    expect(does()).toEqual(['Write the letter', 'Export as Word', 'Export your references'])
    // Pressed twice, the first page is given up for the second. That is no mistake of anybody's.
    let turn = 0
    Object.assign(w.api, {
      compile: async (id: string, tex: string) => {
        const mine = ++turn
        made.push({ id, tex })
        await sleep(20)
        return mine === turn ? { status: 'ok', durationMs: 1, diagnostics: [], pdf: new Uint8Array([1]) } : { status: 'cancelled', durationMs: 1, diagnostics: [] }
      }
    })
    const twice = [...document.querySelectorAll<HTMLButtonElement>('[data-testid="how-to-apply"] button')].find((b) => b.textContent === 'Export your references')!
    await act(async () => (twice.click(), twice.click()))
    await wait(120)
    expect(out).toHaveLength(1)
    expect(toast()).not.toContain('couldn’t be made')
    const page = made.find((m) => m.id.endsWith('-references'))!
    expect(page.tex).toMatch(/Ana Ruiz[\s\S]*Operations Manager, Harbor House[\s\S]*\(503\) 555-0111/)
    expect(page.tex).not.toContain('pickers')
    expect(out).toEqual([['pdf', { docId: page.id }, 'Dana Whitlock References – Cedar Clinic', ROOT]])
    expect(toast()).toContain('Exported Dana Whitlock References – Cedar Clinic.pdf')
    await jobIn(w)
    expect(saved(w, PATH).data.sections.at(-1)).toMatchObject({ title: 'References', hidden: true, items: [{ text: 'Ana Ruiz, Operations Manager, Harbor House, (503) 555-0111' }] })
  })
  it('stands where the letter is written, before there is one and after, and where the assistant is asked', async () => {
    const w = await open({ post: ASKS })
    const about = ['“We do not accept applications written by ‘AI’.”', '“Your one-page cover letter should say why you like working with patients.”']
    await w.menu('letter')
    await wait(80)
    expect(quotes('from-post')).toEqual(about)
    await click(/^Start from your resume$|^Start with an outline$/)
    await wait(120)
    expect(document.querySelector('[data-testid="letter-form"]')).toBeTruthy()
    expect(quotes('from-post')).toEqual(about)
    await w.menu('assistant')
    await wait(80)
    expect([...document.querySelectorAll('[data-testid="assistant"] li')].map((x) => x.textContent)).toEqual([about[0]])
  })
})

describe('another post in a resume that was sent', () => {
  const SENT = { status: 'sent', sent: today(day(-9)), followed: today(day(-2)) } as const
  const cedar = { company: 'Cedar Clinic', role: 'Office Manager', link: 'https://jobs.example.com/cedar', post: CLINIC, ...SENT }
  const asked = (): string[] => [...document.querySelectorAll<HTMLInputElement>('[role="dialog"] input')].map((i) => i.value)

  it('leaves what was sent as it is, and gets a copy of its own', async () => {
    const w = await open(SENT)
    await type(box(), DENTAL)
    expect(document.querySelector('[role="dialog"]')!.textContent).toMatch(/New application.*Saves as “Harbor Dental/s)
    expect(asked()).toEqual(expect.arrayContaining(['Harbor Dental', 'Receptionist']))
    expect(await jobIn(w)).toMatchObject(cedar)
    await click('Create copy')
    await wait(120)
    const made = [...w.files].find(([path]) => path.includes('Harbor Dental'))!
    expect(JSON.parse(made[1]).job).toMatchObject({ ...NEXT, status: 'preparing', sent: '' })
    expect(saved(w, PATH).job).toMatchObject(cedar)
  })
  it('does so for one as long as the old one, and for another one at the same employer', async () => {
    const short = 'Receptionist\nHarbor Dental\n\nHarbor Dental is looking for a Receptionist who greets sixty patients a day.'
    const w = await open(SENT)
    await type(box(), `${CLINIC.slice(0, 40)}\n${short}`.padEnd(CLINIC.length + 3, '.').slice(0, CLINIC.length + 3).replace(CLINIC.slice(0, 40), ''))
    expect(document.querySelector('[role="dialog"]')).toBeTruthy()
    await click('Cancel')
    expect(await jobIn(w)).toMatchObject(cedar)
    await type(box(), CLINIC.replace('Office Manager', 'Night Shift Nurse'))
    expect(asked()).toEqual(expect.arrayContaining(['Cedar Clinic', 'Night Shift Nurse']))
    expect(await jobIn(w)).toMatchObject(cedar)
  })
  it('has it in the folder where they keep them', async () => {
    const w = await open(SENT, `${ROOT}/Jobs 2026/Cedar Clinic.resume`)
    await type(box(), DENTAL)
    await click('Create copy')
    await wait(120)
    expect([...w.files.keys()].filter((path) => path.includes('Harbor'))).toEqual([`${ROOT}/Jobs 2026/Harbor Dental – Receptionist.resume`])
  })
  it('does so after the old one was cleared, which comes back', async () => {
    const w = await open(SENT)
    await click('Clear')
    await type(box(), DENTAL)
    expect(asked()).toContain('Harbor Dental')
    await click('Cancel')
    expect(await jobIn(w)).toMatchObject(cedar)
  })
  it('does so when it comes from a link', async () => {
    const w = await open(SENT)
    const link = 'https://jobs.example.com/harbor'
    w.pages.set(link, `<script type="application/ld+json">${JSON.stringify({ '@type': 'JobPosting', title: 'Receptionist', hiringOrganization: 'Harbor Dental', description: DENTAL.split('\n').slice(3).join('\n') })}</script>`)
    await pasteOver(box(), link)
    await wait(80)
    expect(asked()).toEqual(expect.arrayContaining(['Harbor Dental', 'Receptionist', link]))
    expect(await jobIn(w)).toMatchObject(cedar)
  })
  it('takes the post of the job it was sent for, which wasn’t kept or is put in other words', async () => {
    const w = await open({ ...SENT, post: '' })
    await type(box(), CLINIC)
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    expect(await jobIn(w)).toMatchObject(cedar)
    const again = `Cedar Clinic is looking for an Office Manager.\n\nCompany: Cedar Clinic\nRole: Office Manager\n\nYou lead the front desk and know Excel, scheduling and billing.`
    await type(box(), again)
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    expect(await jobIn(w)).toMatchObject({ ...cedar, post: again })
  })
  it('the assistant offers a copy and nothing else', async () => {
    const w = await open(SENT)
    await click('Assistant')
    await say(DENTAL)
    expect(chat()).toContain('is for another job, and has been sent. Shall I make a copy for this one?')
    const buttons = [...document.querySelectorAll('button')].map((b) => b.textContent)
    expect([buttons.includes('Make a copy…'), buttons.includes('Use it for this one')]).toEqual([true, false])
    expect(await jobIn(w)).toMatchObject(cedar)
  })
})
