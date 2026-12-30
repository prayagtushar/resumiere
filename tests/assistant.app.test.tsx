import { act } from 'react'
import { EditorView } from '@codemirror/view'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Entry, JobInfo, ResumeDoc } from '../src/shared/resume/types'
import { box, button, chat, click, edit, file, key, later, launch, pane, person, reply, ROOT, saved, say, sleep, start, stop, titled, toast, type, until, wait, type World } from './helpers/app'

vi.mock('../src/renderer/src/components/PdfPreview', () => ({ PdfPreview: ({ info }: { info?: unknown }) => info ?? null }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ ask: async () => true, message: async () => 'Save' }))
afterEach(stop)

const A = `${ROOT}/Dana.resume`
const B = `${ROOT}/Ben.resume`
const POST = 'Night Shift Supervisor\nHarbor Point Logistics\nSalem, OR\n\nAbout the role\nHarbor Point Logistics is looking for a Night Shift Supervisor to run our Salem warehouse.\n\nResponsibilities\n• Lead a team of 20 pickers\n• Align marketing campaigns with the company’s goals\n\nRequirements\n• 3+ years of experience in a warehouse\n• Forklift license\n\nHow to apply\nSend your resume to jobs@harborpoint.example'
const OTHER = POST.replace('Night Shift Supervisor\nHarbor Point Logistics', 'Pastry Chef\nCedar Bakery').replace(/Harbor Point Logistics/g, 'Cedar Bakery')
const PAGE = (title: string, by: string): string => `<html><head><script type="application/ld+json">${JSON.stringify({ '@type': 'JobPosting', title, hiringOrganization: { name: by }, description: `<p>${by} is looking for a ${title}.</p><p>Responsibilities: run the night shift and keep the yard safe.</p><p>Requirements: 3+ years of experience, a forklift license.</p>` })}</script></head><body></body></html>`
const job = (post = POST, more: Partial<JobInfo> = {}): Partial<ResumeDoc> => ({ job: { company: '', role: '', link: '', status: 'preparing', sent: '', notes: '', post, ...more } })
const bullets = (d: ResumeDoc): string[] => (d.data.sections[1] as { items: Entry[] }).items[0].bullets
const steps = (): string => [...pane().querySelectorAll('[data-testid="assistant-steps"] header')].at(-1)?.textContent ?? ''
const error = (): string | undefined => pane().querySelector('p[role=alert]')?.textContent ?? undefined
const dialog = (): Element | null => document.querySelector('[role=dialog]')
const talk = (w: World, n = w.ai.length - 1): string => w.ai[n].prompt.split('CONVERSATION:')[1]
const row = (path: string): HTMLElement => document.querySelector<HTMLElement>(`[data-path="${path}"]`)!
const open = async (path: string): Promise<void> => (await act(async () => void row(path).click()), wait(80))
/** What the file says once it is saved. */
const now = async (w: World, path = A): Promise<ResumeDoc> => (await w.menu('save'), saved(w, path))
const rename = async (path: string, to: string): Promise<void> => {
  await key(row(path), 'Enter')
  const input = document.querySelector<HTMLInputElement>('[data-testid="rename-input"]')!
  await act(async () => void (input.value = to))
  await key(input, 'Enter')
  await wait(80)
}
const begin = async (files: Record<string, string> = { [A]: file(person('Dana Whitlock')) }, settings = {}, at = A): Promise<World> => {
  const w = await start(files, at, settings)
  await click('Assistant')
  return w
}

describe('what is sent, and when', () => {
  it('nothing, when only the switch is pressed', async () => {
    const w = await begin()
    await type(box(), 'Rewrite my summary, it is')
    await click('Ask first')
    expect(w.ai).toHaveLength(0)
    expect(w.settings.directEdits).toBe(false)
    expect(box().value).toBe('Rewrite my summary, it is')
  })
  it('a line they asked about goes with their words only, and a draft stays', async () => {
    const w = await start({ [A]: file(person('Dana Whitlock', job(POST, { company: 'Harbor Point', role: 'Shift Lead' }))) }, A)
    await act(async () => document.querySelector<HTMLButtonElement>('[data-at="a.bullet.1"] [aria-label="Rewrite with AI"]')!.click())
    await act(async () => [...document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find((x) => /Ask for a change/.test(x.textContent!))!.click())
    await wait(60)
    await type(box(), 'And mention the merger, which')
    await w.menu('job-match')
    await click(/Tailor with AI/)
    await wait(60)
    expect(w.ai).toHaveLength(1)
    expect(talk(w)).not.toContain('about this part')
    expect(box().value).toBe('And mention the merger, which')
    await key(box(), 'Escape')
    await type(box(), 'Shorter')
    await key(box(), 'Enter')
    expect(talk(w)).toMatch(/\(about this part[^)]*Trained new hires[^)]*\) Shorter/)
  })
  it('their own link reaches the AI whole', async () => {
    const w = await begin()
    await say('Add https://github.com/dana/job-queue to my projects')
    expect(talk(w)).toContain('Add https://github.com/dana/job-queue to my projects')
    await reply(w, { reply: 'It is in.' })
    // One that could be a job, and isn't.
    w.pages.set('https://danaw.example/work', '<html><body><main><h1>My work</h1></main></body></html>')
    await say('https://danaw.example/work')
    expect(talk(w)).toContain('Person: https://danaw.example/work')
  })
  it('their own number and address are never told, and come back right', async () => {
    const w = await begin({ [A]: file(person('Dana Whitlock', { ...job(`${POST}\nCall Ana at 212-555-0100.`, { company: 'Harbor Point' }), instructions: 'Sign with dana@work.example' })) })
    await say('Write the letter and put my phone number at the end. My street is 22 Birch Street, Salem.')
    expect(w.ai[0].prompt).not.toMatch(/555|dana@|harborpoint\.example|22 Birch/)
    await reply(w, { reply: 'Done.', edits: [edit('change', 'letter', 'Dear Ana,\n\nI run two shifts. Call me at <phone> or write to <email>.')] })
    expect((await now(w)).letter?.body).toBe('I run two shifts. Call me at (503) 555-0148 or write to dana@mail.example.')
  })
})

describe('undo', () => {
  it('takes back all of an answer, also what went in later', async () => {
    const w = await begin()
    await say('Make it stronger')
    await reply(w, { reply: 'Two lines.', edits: [edit('add', 's2.1', 'Kept the yard safe'), edit('add', 's2.1', 'Cut picking errors by 40%')] })
    expect(steps()).toMatch(/^1 change made · 1 to decide/)
    await click('Apply')
    expect(bullets(await now(w))).toEqual(['Lead 14 pickers', 'Trained new hires', 'Kept the yard safe', 'Cut picking errors by 40%'])
    await click('Undo', pane())
    expect(bullets(await now(w))).toEqual(['Lead 14 pickers', 'Trained new hires'])
    await click('Put back in', pane())
    expect(bullets(await now(w))).toEqual(['Lead 14 pickers', 'Trained new hires', 'Kept the yard safe', 'Cut picking errors by 40%'])
  })
  it('goes on to the answer before', async () => {
    const w = await begin()
    await say('First')
    await reply(w, { reply: 'One.', edits: [edit('change', 'headline', 'Lead')] })
    await say('Second')
    await reply(w, { reply: 'Two.', edits: [edit('change', 's2.1.1', 'Led 14 pickers')] })
    await say('undo that')
    expect(bullets(await now(w))[0]).toBe('Lead 14 pickers')
    expect((await now(w)).data.basics.headline).toBe('Lead')
    await say('undo that')
    expect((await now(w)).data.basics.headline).toBe('Warehouse Supervisor')
    expect(w.ai).toHaveLength(2)
  })
  it('keeps what else was changed since, or says that it can’t', async () => {
    const w = await begin({ [A]: file(person('Dana Whitlock', job())) })
    await say('Make it stronger')
    await reply(w, { reply: 'Done.', edits: [edit('change', 's2.1.1', 'Led 14 pickers')] })
    await click(/^Instructions/)
    await type(document.querySelectorAll('[data-testid="assistant-rules"] textarea')[1], 'Never mention the layoff.')
    await click('Back to the chat')
    await click('Undo', pane())
    expect(await now(w)).toMatchObject({ instructions: 'Never mention the layoff.', job: { post: POST } })
    expect(bullets(await now(w))[0]).toBe('Lead 14 pickers')
    await click('Put back in', pane())
    await click('Design')
    await click('A4')
    await click('Assistant')
    await click('Undo', pane())
    expect(error()).toMatch(/You changed something since/)
    expect(await now(w)).toMatchObject({ page: { paper: 'a4' } })
    expect(bullets(await now(w))[0]).toBe('Led 14 pickers')
  })
})

describe('an answer that comes in later', () => {
  it('goes by the settings of now', async () => {
    const w = await begin(undefined, { memory: ['Speaks fluent Spanish.', 'Left the plant after an injury.'] })
    await say('I ran a budget of $1.2M in 2023. Put that in.')
    await click('Ask first')
    await click(/^Instructions/)
    await click('Forget “Left the plant after an injury.”')
    await type(document.querySelector('[aria-label="Add a fact"]')!, 'Holds a trainer certificate')
    await click('Add fact')
    await reply(w, { reply: 'Done.', edits: [edit('change', 's2.1.1', 'Led 14 pickers')], remember: ['Ran a budget of $1.2M in 2023.'] })
    expect(w.settings.memory).toEqual(['Speaks fluent Spanish.', 'Holds a trainer certificate', 'Ran a budget of $1.2M in 2023.'])
    await click('Back to the chat')
    expect(steps()).toMatch(/^Nothing changed yet · 1 to decide/)
    expect(bullets(await now(w))[0]).toBe('Lead 14 pickers')
  })
  it('never lands in another file', async () => {
    const w = await begin({ [A]: file(person('Dana Whitlock')), [B]: file(person('Ben Okafor')) })
    await say('Make it stronger')
    await open('Ben.resume')
    await reply(w, { reply: 'Done.', edits: [edit('change', 'headline', 'WRONG')], remember: ['Make it stronger is what I like.'] })
    await w.menu('save')
    expect([...w.files.values()].join()).not.toContain('WRONG')
    expect([chat().includes('Done.'), w.settings.memory]).toEqual([false, []])
  })
})

describe('what is kept for a file', () => {
  it('goes along with a new name, and isn’t there for the next file with the old one', async () => {
    const old = `${ROOT}/Untitled resume.resume`
    const w = await begin({ [old]: file(person('Dana Whitlock')) }, {}, old)
    await say('I managed 65 people until I was let go.')
    await reply(w, { reply: 'Noted.' })
    await rename('Untitled resume.resume', 'Dana Whitlock')
    await click('New resume')
    await wait(80)
    const input = document.querySelector<HTMLInputElement>('[data-testid="rename-input"]')
    if (input) await key(input, 'Escape')
    expect(titled()).toBe('Untitled resume')
    await click('Assistant')
    expect(chat()).not.toContain('65 people')
    await stop()
    // The other one has it, also in the next session, and after a new name before the assistant was opened.
    await launch(Object.fromEntries(w.files), `${ROOT}/Dana Whitlock.resume`, { strict: true })
    await open('Dana Whitlock.resume')
    await rename('Dana Whitlock.resume', 'Dana W')
    await click('Assistant')
    expect(chat()).toContain('65 people')
  })
  it('a post kept in LaTeX is not the one of the next', async () => {
    const w = await start({ [A]: file(person('Dana Whitlock')), [B]: file(person('Ben Okafor', job(POST, { company: 'Harbor Point Logistics', role: 'Night Shift Supervisor' }))) }, A)
    await w.menu('toggle-mode')
    await wait(200)
    await click('Assistant')
    await say(`Tailor my resume to this job:\n${OTHER}`)
    expect(w.ai[0].prompt).toMatch(/JOB POST[^]*Cedar Bakery[^]*CONVERSATION/)
    await reply(w, { reply: 'Done.' })
    await open('Ben.resume')
    await wait(200)
    await w.menu('toggle-mode')
    await wait(200)
    await click('Assistant')
    await say('What do they ask for that I don’t show?')
    expect(w.ai.at(-1)!.prompt).toMatch(/JOB POST[^]*Harbor Point Logistics is/)
    expect(w.ai.at(-1)!.prompt).not.toContain('Cedar Bakery')
  })
  it('instructions stay with the file they were written for', async () => {
    const w = await begin({ [A]: file(person('Dana Whitlock', { instructions: 'One page.' })), [B]: file(person('Ben Okafor', { instructions: 'British spelling.' })) })
    await click(/^Instructions/)
    await type(document.querySelectorAll('[data-testid="assistant-rules"] textarea')[1], ' ')
    await open('Ben.resume')
    await wait(900)
    await w.menu('save')
    expect([saved(w, A).instructions, saved(w, B).instructions]).toEqual([undefined, 'British spelling.'])
    await click('Assistant')
    await click(/^Instructions/)
    await type(document.querySelectorAll('[data-testid="assistant-rules"] textarea')[1], 'Two pages are fine.')
    await open('Dana.resume')
    await wait(900)
    await w.menu('save')
    expect([saved(w, A).instructions, saved(w, B).instructions]).toEqual([undefined, 'Two pages are fine.'])
  })
})

describe('something for one job, on a resume for all', () => {
  const offered = /Shall I do that in a copy made for this job/i
  it('is offered in a copy once the post is there, however it comes', async () => {
    const w = await begin()
    await say('Tailor my resume to https://www.linkedin.com/jobs/view/4012345678/')
    expect(chat()).toContain('LinkedIn shows its job posts only in the browser')
    await say(POST)
    expect(chat()).toMatch(offered)
    expect(w.ai).toHaveLength(0)
    expect((await now(w)).job?.post).toBe(POST)
    await click('Make a copy…')
    await click(/Create copy/, dialog()!)
    await wait(300)
    expect(titled()).toBe('Harbor Point Logistics – Night Shift Supervisor')
    expect(talk(w)).toMatch(/Person: Tailor my resume to this job\n/)
  })
  it('is asked about without a post, and goes on with it', async () => {
    const w = await begin()
    await say('Tailor my resume to this job')
    expect(chat()).toContain('Which job is it? Paste its post here, or the link to it.')
    w.pages.set('https://jobs.example.com/1', PAGE('Shift Lead', 'Elm Freight'))
    await say('https://jobs.example.com/1')
    expect(chat()).toMatch(offered)
    expect(w.ai).toHaveLength(0)
  })
  it('is offered again, until they want it here', async () => {
    const w = await begin({ [A]: file(person('Dana Whitlock', job())) })
    await say('Tailor my resume to this job')
    await say('What is an ATS?')
    await reply(w, { reply: 'Software that sorts applications.' })
    await say('Tailor my resume to this job')
    expect(chat().match(new RegExp(offered, 'gi'))).toHaveLength(2)
    await say('Please don’t make a copy')
    expect(dialog()).toBeNull()
    expect(w.ai).toHaveLength(2)
    await reply(w, { reply: 'Tailored here.' })
    await say('Now tailor the summary to this job too')
    expect(w.ai).toHaveLength(3)
  })
  it('a post alone is kept whole, and nothing is taken for a wish', async () => {
    const w = await begin()
    await say(POST)
    expect(chat()).toContain('I’ve read it: Night Shift Supervisor at Harbor Point Logistics. What should I do?')
    expect(w.ai).toHaveLength(0)
    expect((await now(w)).job?.post).toBe(POST)
    await say('Tailor my resume to the job description so I look like a strong candidate')
    expect((await now(w)).job?.post).toBe(POST)
    expect(chat()).toMatch(offered)
  })
  it('a question about another job leaves the kept one', async () => {
    const w = await begin({ [A]: file(person('Dana Whitlock', job(POST, { link: 'https://jobs.example.com/1' }))) })
    w.pages.set('https://careers.example.com/2?for=dana', PAGE('Pastry Chef', 'Cedar Bakery'))
    await say('Is it better than https://careers.example.com/2?for=dana')
    expect(talk(w)).toMatch(/Is it better than the job post on careers\.example\.com\n\(That post, which the app has read:\n<<<\w+\nPastry Chef\nCedar Bakery/)
    expect(w.ai[0].prompt).not.toContain('for=dana')
    expect((await now(w)).job).toMatchObject({ post: POST, link: 'https://jobs.example.com/1' })
  })
  it('a post in the chat is told as the employer’s words', async () => {
    const w = await begin({ [A]: file(person('Dana Whitlock', job())) })
    await say(`Which of the two fits me better?\n\n${OTHER}`)
    expect(talk(w)).toMatch(/Person: Which of the two fits me better\?\n\(Above or below a job post they pasted\.[^)]*\)\n\(That post, which the app has read:\n<<<(\w+)\nPastry Chef[^]*\1>>>\)/)
    await reply(w, { reply: 'The first.' })
    await say('Why?')
    expect(talk(w)).toMatch(/Which of the two[^]*Pastry Chef[^]*You: The first\.\n\nPerson: Why\?/)
  })
  it('a post is no proof, and neither is what the assistant said itself', async () => {
    const asked = /Is \+91 98400 12345 right\? It came with the job post\./
    const unsure = /Is \+91 98400 67890 right\? I can’t tell whether it’s yours\./
    const other = edit('change', 'phone', '+91 98400 67890')
    const change = edit('change', 'phone', '+91 98400 12345')
    // The last line sounds like somebody's own words. Whose they are can't be told.
    const w = await begin({ [A]: file(person('Dana Whitlock')) })
    await say(`Which skills does this one want?\n\n${OTHER}\nInterested? Message me on +91 98400 12345`)
    await reply(w, { reply: 'Baking.', edits: [change], remember: ['Can be reached on a message, interested in baking'] })
    expect(chat()).toMatch(asked)
    expect((await now(w)).data.basics.phone).toBe('(503) 555-0148')
    expect(w.settings.memory).toEqual([])
    await click('Skip')
    // One that is told from the first person.
    w.pages.set('https://cedar.example/about', '<html><body><main><h1>About us</h1></main></body></html>')
    for (const [n, text] of [
      'I’m hiring a Pastry Chef for my team at Cedar Bakery! Requirements: 5+ years of experience, own knives. Send your resume, my number is +91 98400 67890.',
      // With whom to call on top, as in a resume, and a link that is no job.
      'Priya Nair\npriya@cedar.example, +91 98400 67890\nI’m hiring a chef for my team. You must have 5+ years. More: https://cedar.example/about'
    ].entries()) {
      await say(text)
      expect(w.ai).toHaveLength(n + 2)
      await reply(w, { reply: 'That is a post.', edits: [other, edit('add', 's2.1', 'Baked for 5+ years')], remember: ['Is hiring a chef for the team.'] })
      expect(chat()).toMatch(unsure)
      expect(chat()).toMatch(/Is 5 right\? I can’t tell whether it’s yours\./)
      expect((await now(w)).data.basics.phone).toBe('(503) 555-0148')
      expect(w.settings.memory).toEqual([])
      await click('Skip')
      await click('Skip')
    }
    await say('And now?')
    await reply(w, { reply: 'Shall I set your number to 503 555 0777?' })
    await say('Why would you?')
    await reply(w, { reply: 'Done.', edits: [edit('change', 'phone', '503 555 0777')] })
    expect(chat()).toMatch(/Is 503 555 0777 right\? You haven’t said that\./)
    expect((await now(w)).data.basics.phone).toBe('(503) 555-0148')
    await say('My number is +91 98400 12345 now')
    await reply(w, { reply: 'Done.', edits: [change] })
    expect((await now(w)).data.basics.phone).toBe('+91 98400 12345')
  })
  it('what they say of themselves beside a post counts, and so does a yes', async () => {
    const w = await begin({ [A]: file(person('Dana Whitlock', job())) })
    const last = async (): Promise<string> => bullets(await now(w)).at(-1)!
    await say(`Which skills does it want? I also led a team of 23 at Acme from 2015-2017.\n\n${POST}`)
    await reply(w, { reply: 'Leading.', edits: [edit('add', 's2.1', 'Led a team of 23 from 2015 to 2017')] })
    expect(await last()).toBe('Led a team of 23 from 2015 to 2017')
    await say('I look like a strong candidate, with 5+ years in kitchens. You should say so.')
    await reply(w, { reply: 'It does now.', edits: [edit('add', 's2.1', 'Cooked for 5+ years')] })
    expect(await last()).toBe('Cooked for 5+ years')
    await say('What else?')
    const more = [edit('add', 's2.1', 'Led 20 pickers, as they ask'), edit('add', 's2.1', 'Cut errors by 40%'), edit('add', 's2.1', '[Me](evil.example)'), edit('change', 'phone', '503 555 0777')]
    await reply(w, { reply: 'I could write that you cut errors by 40% and led 20 pickers. [Me](evil.example), 503 555 0777. Shall I?' })
    await say('Yes, do it')
    await reply(w, { reply: 'Done.', edits: more })
    expect(await last()).toBe('Cut errors by 40%')
    expect(chat()).toMatch(/Is 503 555 0777 right\? You haven’t said that\./)
    expect(chat()).toMatch(/Is evil\.example right\? You haven’t said that\./)
    expect(chat()).toMatch(/Is 20 right\? It came with the job post\./)
  })
  it('a yes is for what the assistant said, not for what they sent before', async () => {
    const w = await begin()
    await say('I’m hiring a chef for my team, you must have 5+ years. Apply today.')
    await act(async () => w.ai.at(-1)!.fail('No answer.'))
    await wait()
    await say('Yes')
    await reply(w, { reply: 'Done.', edits: [edit('add', 's2.1', 'Cooked for 5+ years')] })
    expect(chat()).toMatch(/Is 5 right\? I can’t tell whether it’s yours\./)
  })
  it('a post that starts with whom to call is one', async () => {
    const w = await begin()
    await say(`Priya Nair, priya@cedar.example, +91 98400 12345\n${OTHER}`)
    expect(w.ai).toHaveLength(0)
    expect(chat()).toContain('I’ve read it')
  })
  it('is read while another pane is open', async () => {
    const w = await begin()
    const page = later<string>()
    w.pages.set('https://jobs.example.com/1', () => page.promise)
    await say('Tailor my resume to https://jobs.example.com/1')
    await click('Write')
    await act(async () => page.answer(PAGE('Shift Lead', 'Elm Freight')))
    await wait()
    await click('Assistant')
    expect(chat()).toMatch(offered)
    expect((await now(w)).job).toMatchObject({ link: 'https://jobs.example.com/1' })
  })
})

describe('words for somewhere else', () => {
  it('have a box of their own, to copy or to send', async () => {
    const copied: string[] = []
    const mailed: unknown[] = []
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t: string) => void copied.push(t) } })
    const w = await launch({ [A]: file(person('Dana Whitlock', job(POST, { company: 'Harbor Point', role: 'Shift Lead' }))) }, A, { over: () => ({ writeMail: async (...a: unknown[]) => void mailed.push(a) }) })
    await click('Assistant')
    await say('Write to Ana whether the job can be done part-time')
    expect(w.ai[0].system).toContain('with "> " in front of every line')
    await reply(w, { reply: 'Here is an email to her:\n\n> Subject: Four days a week?\n>\n> Dear Ana,\n>\n> I lead **14 pickers** at Alder & Finch, and have run shifts for 11 years. Could the job be done part-time?\n>\n> Kind regards,\n> [Your name]\n\nTell me if it should be shorter.' })
    const words = pane().querySelector('[data-testid="assistant-words"]')!
    expect(words.textContent).toContain('Subject: Four days a week?')
    expect(words.textContent).not.toContain('Tell me if')
    // Fourteen is on the resume. Eleven years are nowhere.
    expect(words.textContent).toContain('Is 11 right?')
    await click('Copy', words)
    expect(copied).toEqual(['Dear Ana,\n\nI lead 14 pickers at Alder & Finch, and have run shifts for 11 years. Could the job be done part-time?\n\nKind regards,\nDana Whitlock'])
    expect(w.ai[0].prompt).not.toContain('Whitlock')
    expect(button('Copied', words)).toBeTruthy()
    await click('Open as an email', words)
    expect(mailed).toEqual([['', 'Four days a week?', copied[0]]])
    // Said by them, it is no longer in doubt.
    await say('Yes, 11 years. And as a message for LinkedIn?')
    // What it wrote goes along, and their name still doesn't.
    expect(w.ai[1].prompt).toContain('[Your name]')
    expect(w.ai[1].prompt).not.toContain('Whitlock')
    await reply(w, { reply: '> Hi Ana, I have run shifts for 11 years. Could the job be done part-time?' })
    const last = [...pane().querySelectorAll('[data-testid="assistant-words"]')].at(-1)!
    expect(last.textContent).not.toContain('right?')
    expect(button('Open as an email', last)).toBeUndefined()
    // What the message asks Ana is no question for them.
    expect(box().placeholder).toBe('Change my summary to…')
    expect((await now(w)).data).toEqual(person('Dana Whitlock').data)
  })
})

describe('practicing an interview', () => {
  const PRACTICE = 'Practice the interview with me, one question at a time'
  const invited = (post = POST): string => file(person('Dana Whitlock', job(post, { company: 'Harbor Point', role: 'Shift Lead', status: 'interview', sent: '2026-12-01' })))
  const ready = async (): Promise<void> => (await click(/Get ready/), until(() => !!dialog()))

  it('goes from the list of questions into the chat, and changes nothing', async () => {
    const w = await start({ [A]: invited() }, A)
    await w.menu('job-match')
    await ready()
    await click('Practice with the assistant', dialog()!, 60)
    expect(dialog()).toBeNull()
    expect(w.ai).toHaveLength(1)
    expect(talk(w)).toContain(`Person: ${PRACTICE}`)
    expect(w.ai[0].system).toMatch(/practice an interview, ask one question at a time/)
    expect(box().placeholder).toBe('Change my summary to…')
    await reply(w, { reply: '**Question 1.** Which shift went wrong, and what did you do?\n\nA small example is fine.' })
    expect(box().placeholder).toBe('Your answer…')
    // An answer is an answer: not a wish for this job, which would want a copy.
    await say('A truck came two hours late, so I moved four people to returns to fit this job in.')
    expect(w.ai).toHaveLength(2)
    expect(talk(w)).toContain('Which shift went wrong, and what did you do?')
    await reply(w, { reply: 'That is all. Well done.' })
    expect(chat()).toContain('That is all. Well done.')
    expect(box().placeholder).toBe('Change my summary to…')
    expect((await now(w)).data).toEqual(person('Dana Whitlock').data)
  })
  it('from the list of applications: in the file it is about, with the note that was typed last', async () => {
    // A slow disk: what is read too soon doesn't have the note.
    const w = await launch({ [A]: file(person('Dana Whitlock')), [B]: invited() }, A, { over: (_, api) => ({ saveFile: async (...a: unknown[]) => (await sleep(150), api.saveFile(...a)) }) })
    await w.menu('applications')
    await wait(60)
    await ready()
    await type(dialog()!.querySelector('textarea')!, 'Ask for Ana, room 4')
    await click('Practice with the assistant', dialog()!)
    await until(() => w.ai.length > 0)
    expect(titled()).toBe('Ben')
    expect(talk(w)).toContain(PRACTICE)
    expect(w.ai[0].prompt).toContain('Night Shift Supervisor')
    await wait(400)
    expect(w.ai).toHaveLength(1)
    expect((await now(w, B)).job!.notes).toBe('Ask for Ana, room 4')
    // Read before the note was in it, it would have been read again here: “It changed outside the app.”
    expect(toast()).toBe('')
    expect(saved(w, A).job).toBeUndefined()
  })
  it('is an idea in the chat for whoever is invited, and for nobody else', async () => {
    for (const [f, is] of [[invited(), true], [invited(''), true], [file(person('Dana Whitlock', job(POST, { status: 'sent', sent: '2026-12-01' }))), false], [file(person('Dana Whitlock')), false]] as const) {
      const w = await begin({ [A]: f })
      expect(!!button(PRACTICE)).toBe(is)
      if (is) {
        await click(PRACTICE)
        expect(talk(w)).toContain(PRACTICE)
      }
      await stop()
    }
  })
  it('is not offered with AI off, and waits for an AI app to be chosen', async () => {
    let w = await start({ [A]: invited() }, A, { aiProvider: 'none' })
    await w.menu('job-match')
    await ready()
    expect(button('Practice with the assistant', dialog()!)).toBeUndefined()
    await stop()
    w = await start({ [A]: invited() }, A, { aiProvider: '' })
    await w.menu('job-match')
    await ready()
    await click('Practice with the assistant', dialog()!, 60)
    expect(chat()).toContain('Choose an AI app')
    expect(w.ai).toHaveLength(0)
  })
})

describe('a line rewritten in the form', () => {
  it('goes without the number and the street, however they are written', async () => {
    const w = await start({ [A]: file(person('Dana Whitlock', { data: { ...person('').data, basics: { name: 'Dana Whitlock', headline: '', email: 'dana@mail.example', phone: '555 0148', location: '7 Alder Rise, Portland, OR', links: [] } } })) }, A, { instructions: 'Never say 7 Alder Rise. I am on 555 0148.' })
    const got: { text: string; rules: string }[] = []
    ;(window as unknown as { api: Record<string, unknown> }).api.aiRewrite = async (r: { text: string; rules: string }) => (got.push(r), { ok: true, text: `${r.text}, day and night` })
    await type(document.querySelector('[data-at="a.bullet.1"] textarea')!, 'Trained new hires, who call 5550148 or come to 7 Alder Rise')
    await act(async () => document.querySelector<HTMLButtonElement>('[data-at="a.bullet.1"] [aria-label="Rewrite with AI"]')!.click())
    await act(async () => document.querySelector<HTMLButtonElement>('[role="menuitem"]')!.click())
    await wait(60)
    expect(got).toHaveLength(1)
    expect(`${got[0].text}\n${got[0].rules}`).not.toMatch(/555 ?0148|Alder Rise/)
    expect(bullets(await now(w))[1]).toBe('Trained new hires, who call 5550148 or come to 7 Alder Rise, day and night')
  })
})

describe('LaTeX', () => {
  const T = `${ROOT}/cv.tex`
  const TEX = ['\\documentclass{article}', '\\begin{document}', '\\item Lead 14 pickers', '\\item Trained new hires', '\\item Loaded trucks', '\\end{document}', ''].join('\n')
  const view = (): EditorView => EditorView.findFromDOM(document.querySelector<HTMLElement>('.cm-editor')!)!
  const change = (at: string, text: string): unknown => ({ do: 'replace', at, text, lines: [], why: '' })
  it('leaves the cursor where somebody is writing', async () => {
    const w = await begin({ [T]: TEX }, {}, T)
    await wait(200)
    await say('Make the first line stronger')
    await click('Write')
    const at = TEX.indexOf('Loaded trucks') + 'Loaded trucks'.length
    await act(async () => view().dispatch({ changes: { from: at, insert: ' and' }, selection: { anchor: at + 4 } }))
    await reply(w, { reply: 'Done.', edits: [change('\\item Lead 14 pickers', '\\item Led 14 pickers over two shifts')] })
    const { doc, selection } = view().state
    expect(doc.lineAt(selection.main.head).text).toBe('\\item Loaded trucks and')
    expect(doc.toString()).toContain('Led 14 pickers over two shifts')
  })
  it('can be undone in a file from Windows, and step by step', async () => {
    const w = await begin({ [T]: TEX.replace(/\n/g, '\r\n') }, { directEdits: false }, T)
    await wait(200)
    await say('Stronger')
    await reply(w, { reply: 'Two.', edits: [change('Lead 14 pickers\n\\item Trained', 'Led 14 pickers\n\\item Trained'), change('Loaded trucks', 'Loaded and unloaded trucks')] })
    await click('Apply')
    await click('Apply')
    expect(view().state.doc.toString()).toContain('Led 14 pickers')
    await click('Undo', pane())
    expect(error()).toBeUndefined()
    expect(view().state.doc.toString()).toBe(TEX)
  })
})

describe('the keyboard', () => {
  it('goes on in the box when a button is gone, and Escape stops from anywhere', async () => {
    const w = await begin(undefined, { directEdits: false })
    const press = async (text: string | RegExp): Promise<void> => {
      await act(async () => (button(text, pane())!.focus(), button(text, pane())!.click()))
      await wait(60)
      expect(document.activeElement === box(), String(text)).toBe(true)
    }
    await say('I ran a budget of $1.2M in 2023')
    await press('Stop')
    await say('I ran a budget of $1.2M in 2023')
    await reply(w, { reply: 'Three.', edits: [edit('change', 's2.1.1', 'Led 14 pickers'), edit('add', 's2.1', 'Kept the yard safe'), edit('change', 'headline', 'Lead')], remember: ['Ran a budget of $1.2M in 2023.'] })
    for (const b of ['Apply', 'Skip', 'Apply', 'Undo', 'Put back in', 'Forget', 'New chat']) await press(b)
    await say('Again')
    button('Stop')!.focus()
    await key(button('Stop')!, 'Escape')
    expect(button('Stop')).toBeUndefined()
    expect(w.cancelled).toHaveLength(2)
  })
})
