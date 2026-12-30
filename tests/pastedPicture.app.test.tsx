/** Job ads are passed on as pictures. ⌘V reads one where a post goes: in Job match, in a new application, in the chat. */
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ImportFile } from '../src/shared/ipc'
import type { JobInfo, ResumeDoc } from '../src/shared/resume/types'
import { box, chat, click, dialog, file, later, launch, person, ROOT, saved, say, stop, toast, until, wait, type World } from './helpers/app'

const POST = 'Night Shift Supervisor\nHarbor Point Logistics\nSalem, OR\n\nAbout the role\nHarbor Point Logistics is looking for a Night Shift Supervisor to run our Salem warehouse.\n\nRequirements\n• Forklift license\n• 3+ years of experience\n\nHow to apply\nSend your resume to jobs@harborpoint.example'
const read = vi.hoisted(() => ({ text: '', files: [] as string[], wait: undefined as Promise<void> | undefined }))
vi.mock('../src/renderer/src/components/PdfPreview', () => ({ PdfPreview: ({ info }: { info?: unknown }) => info ?? null }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ ask: async () => true, message: async () => 'Save' }))
vi.mock('../src/renderer/src/lib/pdfText', async (real) => ({ ...(await real<object>()), pictureText: async () => (await read.wait, { text: read.text, pictured: true }) }))
beforeEach(() => (localStorage.clear(), Object.assign(read, { text: POST, files: [], wait: undefined })))
afterEach(stop)

const A = `${ROOT}/Dana.resume`
const job = (more: Partial<JobInfo> = {}): Partial<ResumeDoc> => ({ job: { company: 'Harbor Point', role: '', link: '', status: 'preparing', sent: '', notes: '', post: '', ...more } })
const begin = (more: Partial<ResumeDoc> = {}): Promise<World> =>
  launch({ [A]: file(person('Dana Whitlock', more)) }, A, { over: () => ({ pasteboardFiles: async () => read.files, importDropped: async (path: string): Promise<ImportFile> => ({ kind: 'docx', name: path, text: POST }) }) })
const postBox = (): HTMLTextAreaElement => [...document.querySelectorAll<HTMLTextAreaElement>('[data-testid="jd-input"]')].find((b) => !b.closest('[hidden]'))!
const picture = { type: 'image/png', name: 'image.png', arrayBuffer: async () => new ArrayBuffer(8) }
/** Whether the app took it, or left it to the box. */
const paste = async (el: Element, files: object[], text = '', html = ''): Promise<boolean> => {
  const e = new Event('paste', { bubbles: true, cancelable: true })
  Object.assign(e, { clipboardData: { files, getData: (t: string) => (t === 'text/html' ? html : text) } })
  await act(async () => void el.dispatchEvent(e))
  await wait(80)
  return e.defaultPrevented
}

describe('a picture of a job post', () => {
  it('is read in Job match', async () => {
    const w = await begin(job())
    await w.menu('job-match')
    expect(await paste(postBox(), [picture])).toBe(true)
    await until(() => /Forklift license/.test(document.body.textContent!))
    await w.menu('save')
    expect(saved(w, A).job).toMatchObject({ company: 'Harbor Point', role: 'Night Shift Supervisor' })
    expect(saved(w, A).job!.post).toContain('jobs@harborpoint.example')
  })
  it('and in a new application, also as a file', async () => {
    const w = await begin()
    await w.menu('new-application')
    await until(() => !!dialog())
    read.files = ['/Users/x/Downloads/WhatsApp Image.jpg']
    expect(await paste(postBox(), [{ type: 'image/jpeg' }], 'WhatsApp Image.jpg')).toBe(true)
    await until(() => !!postBox().value)
    expect(postBox().value).toContain('Night Shift Supervisor')
    expect([...dialog()!.querySelectorAll('input')].map((i) => i.value)).toEqual(expect.arrayContaining(['Harbor Point Logistics', 'Night Shift Supervisor']))
    // It is still the one window.
    expect(document.querySelectorAll('[role=dialog]')).toHaveLength(1)
  })
  it('and in the chat', async () => {
    await begin()
    await click('Assistant')
    expect(await paste(box(), [picture])).toBe(true)
    // As words would be: they can say what it is for, or add the next picture.
    await until(() => !!box().value)
    expect(box().value).toBe(POST)
    expect(chat()).not.toContain('I’ve read it')
    await click('Send')
    await until(() => /I’ve read it/.test(chat()))
    expect(chat()).toContain('I’ve read it: Night Shift Supervisor at Harbor Point Logistics')
  })
  it('stops no answer that is being written', async () => {
    const w = await begin()
    await click('Assistant')
    await say('Make my summary stronger')
    await until(() => w.ai.length === 1)
    await paste(box(), [picture])
    await until(() => !!box().value)
    expect(w.cancelled).toEqual([])
    await act(async () => w.ai[0].answer({ reply: 'What are you proudest of there?', edits: [] }))
    await until(() => /proudest/.test(chat()))
    expect(box().value).toBe(POST)
  })
  it('can come in two', async () => {
    const [top, rest] = [POST.slice(0, POST.indexOf('\n\nRequirements')), POST.slice(POST.indexOf('Requirements'))]
    const w = await begin(job())
    await w.menu('job-match')
    read.text = top
    await paste(postBox(), [picture])
    await until(() => /to run our Salem warehouse/.test(postBox().value))
    read.text = rest
    await paste(postBox(), [picture])
    await until(() => /Forklift license/.test(postBox().value))
    expect(postBox().value).toBe(`${top}\n${rest}`)
    // Both at once, from Finder.
    await act(async () => postBox().setSelectionRange(0, postBox().value.length))
    read.files = ['/Users/x/Desktop/1.png', '/Users/x/Desktop/2.png']
    await paste(postBox(), [{ type: 'image/png' }, { type: 'image/png' }])
    await until(() => postBox().value.split('Forklift license').length === 3)
    expect(postBox().value.split('Requirements').length).toBe(3)
  })
  it('words go in as they are, also with a picture beside them', async () => {
    const w = await begin(job())
    await w.menu('job-match')
    expect(await paste(postBox(), [], 'Night Shift Supervisor')).toBe(false)
    expect(await paste(postBox(), [picture], 'Night Shift Supervisor\nHarbor Point')).toBe(false)
    expect(await paste(postBox(), [picture], 'Shift Lead', '<b>Shift Lead</b>')).toBe(false)
    // Elsewhere a picture is nobody's business.
    await w.menu('write')
    expect(await paste(document.querySelector('[data-form] input')!, [picture])).toBe(false)
  })
  it('is one also with the picture’s own address beside it, as a browser copies it', async () => {
    const w = await begin(job())
    await w.menu('job-match')
    expect(await paste(postBox(), [picture], '', '<meta charset="utf-8"><img src="https://harborpoint.example/ad.png">')).toBe(true)
    await until(() => /Forklift license/.test(postBox().value))
  })
  describe('that is read while they go on', () => {
    const B = `${ROOT}/Cedar.resume`
    const started = async (more: Partial<JobInfo> = {}): Promise<World> => {
      const w = await launch({ [A]: file(person('Dana Whitlock', job(more))), [B]: file(person('Dana Whitlock', job({ company: 'Cedar Clinic', role: 'Clerk' }))) }, A, { over: () => ({ pasteboardFiles: async () => read.files }) })
      await w.menu('job-match')
      const wordsLater = later<void>()
      read.wait = wordsLater.promise
      await paste(postBox(), [picture])
      done = wordsLater
      return w
    }
    let done: ReturnType<typeof later<void>>
    it('goes to the job it was pasted for, also when another one is open by then', async () => {
      const w = await started()
      await w.finder(B)
      await until(() => /Cedar Clinic/.test(document.body.textContent!))
      await act(async () => done.answer())
      await until(() => /in Job match of “Dana”/.test(toast()))
      await until(() => /Forklift license/.test(saved(w, A).job!.post))
      expect(saved(w, A).job).toMatchObject({ company: 'Harbor Point', role: 'Night Shift Supervisor' })
      await w.menu('save')
      expect(saved(w, B).job).toMatchObject({ company: 'Cedar Clinic', role: 'Clerk', post: '' })
    })
    it('and to its box when that is only out of sight', async () => {
      const w = await started()
      await w.menu('write')
      await act(async () => done.answer())
      await until(() => /The post is read, and in Job match\./.test(toast()))
      await w.menu('save')
      expect(saved(w, A).job).toMatchObject({ company: 'Harbor Point', role: 'Night Shift Supervisor' })
      expect(document.querySelector('[role=dialog]')).toBeNull()
    })
    it('and nowhere once the window it was for is closed', async () => {
      const w = await begin()
      await w.menu('new-application')
      await until(() => !!dialog())
      const wordsLater = later<void>()
      read.wait = wordsLater.promise
      await paste(postBox(), [picture])
      await click('Cancel')
      await until(() => !dialog())
      await act(async () => wordsLater.answer())
      await wait(100)
      expect(dialog()).toBeNull()
      expect(document.body.textContent).not.toContain('Forklift license')
    })
  })
  it('says so when there is nothing to read', async () => {
    const w = await begin(job())
    await w.menu('job-match')
    expect(await paste(postBox(), [{ type: 'application/zip' }], 'job.zip')).toBe(true)
    expect(toast()).toContain('Paste the text of the post, a picture of it, or its link.')
    read.text = ''
    await paste(postBox(), [picture])
    expect(toast()).toContain('No words could be made out in Pasted picture.')
  })
})
