/** The whole app in a test: its files are in memory, and the AI, the pages of job sites and the PDF are stand-ins. */
import { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import type { ResumeDoc } from '../../src/shared/resume/types'
import { fileText } from '../../src/shared/resume/parse'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
document.addEventListener('selectionchange', (e) => e.stopImmediatePropagation(), true)

export const wait = (ms = 20): Promise<void> => act(async () => void (await new Promise((r) => setTimeout(r, ms))))
export const later = <T,>(): { promise: Promise<T>; answer(v: T): void; fail(e: unknown): void } => {
  let answer!: (v: T) => void
  let fail!: (e: unknown) => void
  return { promise: new Promise<T>((r, f) => ((answer = r), (fail = f))), answer, fail }
}

export const person = (name: string, more: Partial<ResumeDoc> = {}): ResumeDoc => ({
  format: 'resume-builder',
  version: 1,
  template: 'classic',
  font: null,
  data: {
    basics: { name, headline: 'Warehouse Supervisor', email: 'dana@mail.example', phone: '(503) 555-0148', location: 'Portland, OR', links: [] },
    sections: [
      { id: 'sum', title: 'Summary', kind: 'text', body: 'Runs two shifts in a busy warehouse.' },
      { id: 'exp', title: 'Experience', kind: 'entries', items: [
        { id: 'a', title: 'Warehouse Supervisor', subtitle: 'Alder & Finch', date: '2021 – Present', location: 'Portland, OR', url: '', urlLabel: '', bullets: ['Lead 14 pickers', 'Trained new hires'] },
        { id: 'b', title: 'Forklift Operator', subtitle: 'Juniper Freight', date: '2018 – 2021', location: 'Portland, OR', url: '', urlLabel: '', bullets: ['Loaded trucks'] }
      ] }
    ]
  },
  ...more
})

type Ai = { system: string; prompt: string; rid: string; answer(v: unknown): void; fail(e: unknown): void }
export interface World {
  files: Map<string, string>
  recents: string[]
  settings: Record<string, unknown>
  ai: Ai[]
  cancelled: string[]
  pages: Map<string, string | (() => Promise<string>)>
  menu(cmd: string): Promise<void>
  openFile(path: string): Promise<void>
  confirm: string[]
}
export const ROOT = '/Users/x/Resumes'

export let root: Root | null = null
export async function start(files: Record<string, string>, open: string, settings: Record<string, unknown> = {}, strict = true): Promise<World> {
  localStorage.clear()
  return again(files, open, settings, strict)
}
export async function again(files: Record<string, string>, open: string, settings: Record<string, unknown> = {}, strict = true): Promise<World> {
  const map = new Map(Object.entries(files))
  let onMenu: (c: string) => void = () => {}
  let onOpen: (f: { path: string; content: string }) => void = () => {}
  const w: World = {
    files: map,
    recents: open ? [open] : [],
    settings: { aiProvider: 'claude-code', agentModel: '', instructions: '', memory: [], requests: [], directEdits: true, workspace: ROOT, autosave: true, checkUpdates: false, canUpdate: false, version: '1.2.1', paper: 'letter', ...settings },
    ai: [],
    cancelled: [],
    pages: new Map(),
    confirm: [],
    menu: async (cmd) => (await act(async () => onMenu(cmd)), wait(30)),
    openFile: async (path) => (await act(async () => onOpen({ path, content: map.get(path)! })), wait(30))
  }
  const tree = (): unknown[] => {
    const dirs = new Map<string, { name: string; path: string; isDir: boolean; modified: number; children: unknown[] }>()
    const top: unknown[] = []
    for (const [abs, c] of map) {
      const rel = abs.slice(ROOT.length + 1)
      const at = rel.lastIndexOf('/')
      const node = { name: rel.slice(at + 1), path: rel, isDir: false, modified: c.length, children: [] }
      if (at < 0) top.push(node)
      else {
        const d = rel.slice(0, at)
        if (!dirs.has(d)) {
          dirs.set(d, { name: d, path: d, isDir: true, modified: 0, children: [] })
          top.push(dirs.get(d))
        }
        dirs.get(d)!.children.push(node)
      }
    }
    return top
  }
  const free = (dir: string, stem: string, ext = 'resume'): string => {
    for (let n = 1; ; n++) {
      const rel = `${dir ? dir + '/' : ''}${n < 2 ? stem : `${stem} ${n}`}.${ext}`
      if (!map.has(`${ROOT}/${rel}`)) return rel
    }
  }
  const api: Record<string, unknown> = {
    getSettings: async () => ({ ...w.settings }),
    setSettings: async (p: Record<string, unknown>) => (Object.assign(w.settings, p), { ...w.settings }),
    listTemplates: async () => ['classic', 'modern', 'compact'].map((id) => ({ id, name: id[0].toUpperCase() + id.slice(1), description: '', thumbnail: null })),
    listRecents: async () => [...w.recents],
    workspace: async () => ({ root: ROOT, name: 'Resumes', tree: tree() }),
    chooseWorkspace: async () => ({ root: ROOT, name: 'Resumes', tree: tree() }),
    peekFile: async (p: string) => {
      if (!map.has(p)) throw 'gone'
      return map.get(p)!
    },
    openPath: async (p: string) => {
      if (!map.has(p)) throw `${p} isn’t there any more.`
      w.recents = [p, ...w.recents.filter((x) => x !== p)]
      return { path: p, content: map.get(p)! }
    },
    openFile: async () => null,
    saveFile: async (p: string, c: string) => void map.set(p, c),
    workspaceOp: async (op: string, path: string, name = '', content = '') => {
      if (op === 'new-resume') {
        const rel = free(path, name)
        map.set(`${ROOT}/${rel}`, content)
        return rel
      }
      if (op === 'new-application') {
        const rel = free('Job applications', name)
        map.set(`${ROOT}/${rel}`, content)
        return rel
      }
      if (op === 'rename') {
        const to = `${path.includes('/') ? path.slice(0, path.lastIndexOf('/') + 1) : ''}${name.replace(/\.resume$/, '')}.resume`
        map.set(`${ROOT}/${to}`, map.get(`${ROOT}/${path}`)!)
        map.delete(`${ROOT}/${path}`)
        return to
      }
      if (op === 'trash') {
        map.delete(`${ROOT}/${path}`)
        return 'id'
      }
      return null
    },
    compile: async () => ({ status: 'ok', durationMs: 1, diagnostics: [], pdf: new Uint8Array([1]) }),
    synctex: async () => null,
    spellCheck: async () => [],
    macModel: async () => 'unsupported',
    detectAgent: async (id: string) => ({ id, name: id, installed: true, signedIn: true, version: '1', detail: '' }),
    writePdfBeside: async (_d: string, p: string) => p.replace(/\.[^./]+$/, '') + '.pdf',
    aiJson: (system: string, prompt: string, _s: unknown, rid: string) => {
      const l = later<unknown>()
      w.ai.push({ system, prompt, rid, answer: l.answer, fail: l.fail })
      return l.promise
    },
    agentCancel: async (r: string) => void w.cancelled.push(r),
    readPage: async (url: string) => {
      const p = w.pages.get(url)
      if (p === undefined) throw 'That page can’t be reached.'
      return typeof p === 'string' ? p : p()
    },
    pasteboardFiles: async () => [],
    mailApp: async () => ({ name: 'Mail', attaches: true }),
    answers: async () => [],
    onMenuCommand: (cb: (c: string) => void) => ((onMenu = cb), () => {}),
    onOpenRequest: (cb: typeof onOpen) => ((onOpen = cb), () => {})
  }
  ;(window as unknown as { api: unknown }).api = new Proxy(api, {
    get: (t, k: string) => t[k] ?? (/^on[A-Z]/.test(k) ? () => () => {} : async () => undefined)
  })
  // A window with sizes: happy-dom has none.
  Element.prototype.getClientRects = function (this: Element) {
    return (this.closest('[hidden]') || !this.isConnected ? [] : [{}]) as unknown as DOMRectList
  }
  Element.prototype.scrollIntoView = () => {}
  const { default: App } = await import('../../src/renderer/src/App')
  document.body.replaceChildren()
  const host = document.createElement('div')
  document.body.appendChild(host)
  if (open) localStorage.setItem('rb-last', open)
  root = createRoot(host)
  await act(async () => root!.render(strict ? <StrictMode><App /></StrictMode> : <App />))
  await wait(60)
  if (open && !titled()) await w.openFile(open)
  await wait(30)
  return w
}
export const stop = async (): Promise<void> => {
  await act(async () => root?.unmount())
  root = null
  document.body.replaceChildren()
}
export const titled = (): string => document.querySelector('[data-testid="doc-title"]')?.textContent ?? ''
export const pane = (): HTMLElement => document.querySelector<HTMLElement>('[data-testid="assistant"]')!
export const box = (): HTMLTextAreaElement => document.querySelector<HTMLTextAreaElement>('[aria-label="Message to the assistant"]')!
export const set = (el: Element, text: string): void => {
  const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, text)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}
export const type = (el: Element, text: string): Promise<void> => act(async () => set(el, text))
export const key = (el: Element, k: string, more: KeyboardEventInit = {}): Promise<void> => act(async () => void el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...more })))
export const button = (text: string | RegExp, within: ParentNode = document): HTMLButtonElement | undefined =>
  [...within.querySelectorAll<HTMLButtonElement>('button')].filter((b) => !b.closest('[hidden]')).find((b) => (typeof text === 'string' ? (b.textContent!.trim() === text || b.getAttribute('aria-label') === text) : text.test(b.textContent!.trim())))
export const click = async (text: string | RegExp, within: ParentNode = document): Promise<void> => {
  const b = button(text, within)
  if (!b) throw new Error(`no button ${text}; there are: ${[...within.querySelectorAll('button')].filter((x) => !x.closest('[hidden]')).map((x) => x.textContent!.trim() || x.getAttribute('aria-label')).join(' | ')}`)
  await act(async () => (b.focus(), b.click()))
  await wait(20)
}
export const say = async (text: string): Promise<void> => {
  await type(box(), text)
  await key(box(), 'Enter')
  await wait(20)
}
export const reply = async (w: World, r: { reply?: string; edits?: unknown[]; remember?: string[] }, n = w.ai.length - 1): Promise<void> => {
  await act(async () => w.ai[n].answer({ reply: '', edits: [], remember: [], ...r }))
  await wait(30)
}
export const edit = (what: string, at: string, text = '', lines: string[] = []): unknown => ({ do: what, at, text, lines, why: 'Because' })
export const saved = (w: World, path: string): ResumeDoc => JSON.parse(w.files.get(path)!)
export const file = (d: ResumeDoc): string => fileText(d)
export const chat = (): string => pane().innerText ?? pane().textContent!
