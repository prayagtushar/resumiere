/** Job ads are passed on as pictures. ⌘V reads one where a post goes: in Job match, in a new application, in the chat. */
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ImportFile } from '../src/shared/ipc'
import type { JobInfo, ResumeDoc } from '../src/shared/resume/types'
import { box, chat, click, dialog, file, launch, person, ROOT, saved, stop, toast, until, wait, type World } from './helpers/app'

const POST = 'Night Shift Supervisor\nHarbor Point Logistics\nSalem, OR\n\nAbout the role\nHarbor Point Logistics is looking for a Night Shift Supervisor to run our Salem warehouse.\n\nRequirements\n• Forklift license\n• 3+ years of experience\n\nHow to apply\nSend your resume to jobs@harborpoint.example'
const read = vi.hoisted(() => ({ text: '', files: [] as string[] }))
vi.mock('../src/renderer/src/components/PdfPreview', () => ({ PdfPreview: ({ info }: { info?: unknown }) => info ?? null }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ ask: async () => true, message: async () => 'Save' }))
vi.mock('../src/renderer/src/lib/pdfText', async (real) => ({ ...(await real<object>()), pictureText: async () => ({ text: read.text, pictured: true }) }))
beforeEach(() => (localStorage.clear(), Object.assign(read, { text: POST, files: [] })))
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
    await until(() => /I’ve read it/.test(chat()))
    expect(chat()).toContain('I’ve read it: Night Shift Supervisor at Harbor Point Logistics')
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
