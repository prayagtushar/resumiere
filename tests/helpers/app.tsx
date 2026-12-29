/** The whole app in a test: its files are in memory, and the AI, the pages of job sites and the PDF are stand-ins. The
 *  disk can be slow or fail, and other programs can change it. */
import { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import type { ResumeDoc } from '../../src/shared/resume/types'
import { fileText, resumeLosses } from '../../src/shared/resume/parse'
import { renderers } from '../../src/shared/resume/templates'
import { forgetLeft } from '../../src/renderer/src/lib/left'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
document.addEventListener('selectionchange', (e) => e.stopImmediatePropagation(), true)
// As in a browser: what is folded away, hidden or switched off can't have the focus.
const focus = HTMLElement.prototype.focus
HTMLElement.prototype.focus = function (this: HTMLElement, o?: FocusOptions) {
  if (!this.closest('[inert], [hidden]') && !(this as HTMLButtonElement).disabled) focus.call(this, o)
}

/** Lets the app draw as often as it does in use: inside one `act` nothing is drawn until its end. */
export const wait = async (ms = 20): Promise<void> => {
  const end = Date.now() + ms
  do await act(async () => void (await new Promise((r) => setTimeout(r, Math.max(0, Math.min(20, end - Date.now()))))))
  while (Date.now() < end)
}
/** Until it is so. On a busy Mac the app's own timers can be later than any fixed wait. */
export const until = async (is: () => boolean, most = 10_000): Promise<void> => {
  const end = Date.now() + most
  while (!is() && Date.now() < end) await wait(50)
}
export const later = <T,>(): { promise: Promise<T>; answer(v: T): void; fail(e: unknown): void } => {
  let answer!: (v: T) => void
  let fail!: (e: unknown) => void
  return { promise: new Promise<T>((r, f) => ((answer = r), (fail = f))), answer, fail }
}
export const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
export const ROOT = '/Users/x/Resumes'

export const person = (name: string, more: Partial<ResumeDoc> = {}): ResumeDoc => ({
  format: 'resume-builder', version: 1, template: 'classic', font: null,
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
export const file = (d: ResumeDoc): string => fileText(d)

/** Files that know when they were written. */
export class Files extends Map<string, string> {
  at = new Map<string, number>()
  tick = 1
  override set(k: string, v: string): this {
    ;(this.at ??= new Map()).set(k, (this.tick = (this.tick ?? 1) + 1))
    return super.set(k, v)
  }
}
type Ai = { system: string; prompt: string; rid: string; answer(v: unknown): void; fail(e: unknown): void }
export interface World {
  files: Files
  trash: Map<string, string>
  versions: Map<string, string[]>
  recents: string[]
  settings: Record<string, unknown>
  /** Every write to a file, in order. */
  log: string[]
  /** What was on the disk when the app went. */
  gone: { files: Record<string, string>; kept: string | null } | null
  menu(cmd: string): Promise<void>
  /** Opened from Finder. */
  finder(path: string): Promise<void>
  ai: Ai[]
  cancelled: string[]
  pages: Map<string, string | (() => Promise<string>)>
  quit(): Promise<void>
  focus(): Promise<void>
  api: Record<string, (...a: never[]) => unknown>
}
export interface Setup {
  settings?: Record<string, unknown>
  /** Overrides, given the world and what is there. */
  over?(w: World, api: Record<string, (...a: any[]) => any>): Record<string, unknown>
  /** Files that Finder started the app with. */
  opens?: string[]
  store?: Record<string, string>
  ws?: boolean
  strict?: boolean
}
let root: Root | null = null
/** A first start: nothing is kept from before. */
export async function start(files: Record<string, string>, open: string, settings: Record<string, unknown> = {}, strict = true): Promise<World> {
  localStorage.clear()
  return launch(files, open, { settings, strict })
}
export async function launch(files: Record<string, string>, open: string | null, s: Setup = {}): Promise<World> {
  const map = new Files()
  for (const [k, v] of Object.entries(files)) map.set(k, v)
  let onMenu: (c: string) => void = () => {}
  let onOpen: (f: { path: string; content: string }) => void = () => {}
  let onQuit: () => void = () => {}
  const w: World = {
    files: map, trash: new Map(), versions: new Map(), recents: open ? [open] : [], log: [], gone: null, api: {}, ai: [], cancelled: [], pages: new Map(),
    settings: { aiProvider: 'claude-code', agentModel: '', instructions: '', memory: [], requests: [], directEdits: true, workspace: ROOT, autosave: true, checkUpdates: false, canUpdate: false, version: '1.2.1', paper: 'letter', ...s.settings },
    menu: async (cmd) => (await act(async () => onMenu(cmd)), wait(30)),
    // As in files.rs: the file is read first, then the window is told.
    finder: async (path) => (await act(async () => onOpen({ path, content: map.get(path)! })), wait(60)),
    quit: async () => (await act(async () => onQuit()), wait(60)),
    focus: async () => (await act(async () => void window.dispatchEvent(new Event('focus'))), wait(40))
  }
  const tree = (): unknown[] => {
    const dirs = new Map<string, { name: string; path: string; isDir: boolean; modified: number; children: unknown[] }>()
    const top: unknown[] = []
    for (const abs of map.keys()) {
      if (!abs.startsWith(ROOT + '/')) continue
      const rel = abs.slice(ROOT.length + 1)
      const at = rel.lastIndexOf('/')
      const node = { name: rel.slice(at + 1), path: rel, isDir: false, modified: map.at.get(abs)!, children: [] }
      if (at < 0) top.push(node)
      else {
        const d = rel.slice(0, at)
        if (!dirs.has(d)) (dirs.set(d, { name: d, path: d, isDir: true, modified: 0, children: [] }), top.push(dirs.get(d)))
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
  const keepVersion = (p: string, c: string): void => {
    const v = w.versions.get(p) ?? []
    if (map.has(p) && v.at(-1) !== map.get(p)) v.push(map.get(p)!)
    if (v.at(-1) !== c) v.push(c)
    w.versions.set(p, v)
  }
  const api: Record<string, (...a: any[]) => any> = {
    getSettings: async () => ({ ...w.settings }),
    setSettings: async (p: Record<string, unknown>) => (Object.assign(w.settings, p), { ...w.settings }),
    listTemplates: async () => ['classic', 'modern', 'compact'].map((id) => ({ id, name: id[0].toUpperCase() + id.slice(1), description: '', thumbnail: null })),
    listRecents: async () => w.recents.filter((p) => map.has(p)),
    workspace: async () => (s.ws === false ? null : { root: ROOT, name: 'Resumes', tree: tree() }),
    chooseWorkspace: async () => ({ root: ROOT, name: 'Resumes', tree: tree() }),
    peekFile: async (p: string) => {
      if (!map.has(p)) throw 'it isn’t there any more'
      return map.get(p)!
    },
    openPath: async (p: string) => {
      if (!map.has(p)) throw `${p.split('/').pop()} isn’t there any more. It was moved, renamed or deleted.`
      w.recents = [p, ...w.recents.filter((x) => x !== p)]
      return { path: p, content: map.get(p)! }
    },
    openFile: async () => null,
    saveFile: async (p: string, c: string) => {
      // Not one from a newer version, which goes back into its file as it was.
      const lost = p.endsWith('.resume') && JSON.parse(c).version < 3 ? resumeLosses(c, Object.keys(renderers)) : []
      if (lost.length) throw new Error(`The app wrote what it can’t read: ${lost.join('; ')}`)
      keepVersion(p, c)
      w.log.push(p)
      map.set(p, c)
    },
    saveFileAs: async (c: string, kind: string, name: string) => {
      const p = `${ROOT}/${name}.${kind}`
      w.log.push(p)
      map.set(p, c)
      return p
    },
    listVersions: async (p: string) => (w.versions.get(p) ?? []).map((_, i) => ({ id: String(i), at: Date.now() - 60_000 * 60 * 24 + i })).reverse(),
    readVersion: async (p: string, id: string) => w.versions.get(p)![Number(id)],
    workspaceOp: async (op: string, path: string, name = '', content = '') => {
      const at = (rel: string): string => `${ROOT}/${rel}`
      const under = (rel: string): string[] => [...map.keys()].filter((k) => k === at(rel) || k.startsWith(at(rel) + '/'))
      const relocate = (to: string): string => {
        if (under(to).length && to.toLowerCase() !== path.toLowerCase()) throw `“${to.split('/').pop()}” already exists here.`
        for (const k of under(path)) {
          const next = at(to) + k.slice(at(path).length)
          const text = map.get(k)!
          map.delete(k)
          map.set(next, text)
          if (w.versions.has(k)) (w.versions.set(next, w.versions.get(k)!), w.versions.delete(k))
        }
        return to
      }
      const dir = path.includes('/') ? path.slice(0, path.lastIndexOf('/') + 1) : ''
      if (op === 'new-resume') {
        const rel = free(path, name)
        return (w.log.push(at(rel)), map.set(at(rel), content), rel)
      }
      if (op === 'new-application') {
        const rel = free('Job applications', name)
        return (w.log.push(at(rel)), map.set(at(rel), content), rel)
      }
      if (op === 'duplicate') {
        const rel = free(dir.slice(0, -1), path.slice(dir.length).replace(/\.\w+$/, '') + ' copy')
        return (map.set(at(rel), map.get(at(path))!), rel)
      }
      if (op === 'rename') return relocate(dir + (/\.(resume|tex|pdf)$/i.test(name) || !/\.\w+$/.test(path) ? name : name + path.slice(path.lastIndexOf('.'))))
      if (op === 'move') return relocate((name ? name + '/' : '') + path.split('/').pop())
      if (op === 'trash') {
        for (const k of under(path)) (w.trash.set(k, map.get(k)!), map.delete(k))
        return 'id'
      }
      if (op === 'put-back') {
        for (const k of [...w.trash.keys()].filter((k) => k === at(path) || k.startsWith(at(path) + '/'))) (map.set(k, w.trash.get(k)!), w.trash.delete(k))
        return path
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
    agentCancel: async (rid: string) => void w.cancelled.push(rid),
    readPage: async (url: string) => {
      const p = w.pages.get(url)
      if (p === undefined) throw 'That page can’t be reached.'
      return typeof p === 'string' ? p : p()
    },
    pasteboardFiles: async () => [],
    answers: async () => [],
    mailApp: async () => ({ name: 'Mail', attaches: true }),
    mailPdf: async () => true,
    quitNow: async () => void (w.gone ??= { files: Object.fromEntries(map), kept: localStorage.getItem('rb-recovery') }),
    onQuitRequested: (cb: () => void) => ((onQuit = cb), () => {}),
    onMenuCommand: (cb: (c: string) => void) => ((onMenu = cb), () => {}),
    onOpenRequest: (cb: typeof onOpen) => {
      onOpen = cb
      // take_pending_opens: what the app was started with, once somebody listens.
      const first = s.opens?.splice(0) ?? []
      void Promise.resolve().then(() => first.forEach((path) => cb({ path, content: map.get(path)! })))
      return () => {}
    }
  }
  w.api = api
  Object.assign(api, s.over?.(w, { ...api }) ?? {})
  ;(window as unknown as { api: unknown }).api = new Proxy(api, { get: (t, k: string) => t[k] ?? (/^on[A-Z]/.test(k) ? () => () => {} : async () => undefined) })
  Element.prototype.getClientRects = function (this: Element) {
    return (this.closest('[hidden]') || !this.isConnected ? [] : [{}]) as unknown as DOMRectList
  }
  Element.prototype.scrollIntoView = () => {}
  const { default: App } = await import('../../src/renderer/src/App')
  document.body.replaceChildren()
  const host = document.createElement('div')
  document.body.appendChild(host)
  if (open) localStorage.setItem('rb-last-files', JSON.stringify({ global: open, byRoot: open.startsWith(ROOT + '/') ? { [ROOT]: open } : {} }))
  for (const [k, v] of Object.entries(s.store ?? {})) localStorage.setItem(k, v)
  root = createRoot(host)
  await act(async () => root!.render(s.strict ? <StrictMode><App /></StrictMode> : <App />))
  await wait(120)
  return w
}
export const stop = async (): Promise<void> => {
  await act(async () => root?.unmount())
  root = null
  forgetLeft()
  document.body.replaceChildren()
}
export const titled = (): string => document.querySelector('[data-testid="doc-title"]')?.textContent ?? ''
export const state = (): string => document.querySelector('[data-testid="doc-title"]')?.nextElementSibling?.textContent ?? ''
export const toast = (): string => [...document.querySelectorAll('.anim-toast')].map((t) => t.textContent).join(' || ')
export const set = (el: Element, text: string): void => {
  const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, text)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}
export const type = (el: Element, text: string): Promise<void> => act(async () => set(el, text))
export const key = (el: Element, k: string, more: KeyboardEventInit = {}): Promise<void> => act(async () => void el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...more })))
export const at = <T extends HTMLElement = HTMLInputElement>(place: string): T => {
  const el = document.querySelector<HTMLElement>(`[data-form] [data-at="${place}"]`)
  if (!el) throw new Error(`no field ${place}`)
  return (el.matches('input,textarea') ? el : el.querySelector('input,textarea')) as T
}
export const button = (text: string | RegExp, within: ParentNode = document): HTMLButtonElement | undefined =>
  [...within.querySelectorAll<HTMLButtonElement>('button')].filter((b) => !b.closest('[hidden]')).find((b) => (typeof text === 'string' ? b.textContent!.trim() === text || b.getAttribute('aria-label') === text : text.test(b.textContent!.trim())))
export const click = async (text: string | RegExp, within: ParentNode = document, ms = 20): Promise<void> => {
  const b = button(text, within)
  if (!b) throw new Error(`no button ${text}; there are: ${[...within.querySelectorAll('button')].filter((x) => !x.closest('[hidden]')).map((x) => x.textContent!.trim() || x.getAttribute('aria-label')).join(' | ')}`)
  await act(async () => (b.focus(), b.click()))
  await wait(ms)
}
export const row = (path: string): HTMLElement => {
  const el = document.querySelector<HTMLElement>(`[data-path="${path}"]`)
  if (!el) throw new Error(`no row ${path}; there are: ${[...document.querySelectorAll('[data-path]')].map((x) => (x as HTMLElement).dataset.path).join(' | ')}`)
  return el
}
export const open = async (path: string, ms = 80): Promise<void> => (await act(async () => void row(path).click()), wait(ms))
export const rename = async (path: string, to: string, ms = 80): Promise<void> => {
  await key(row(path), 'Enter')
  const input = document.querySelector<HTMLInputElement>('[data-testid="rename-input"]')!
  await act(async () => void (input.value = to))
  await key(input, 'Enter')
  await wait(ms)
}
export const saved = (w: World, path: string): ResumeDoc => JSON.parse(w.files.get(path)!)
export const dialog = (): HTMLElement | null => document.querySelector('[role=dialog]')

/** The assistant. */
export const pane = (): HTMLElement => document.querySelector<HTMLElement>('[data-testid="assistant"]')!
export const box = (): HTMLTextAreaElement => document.querySelector<HTMLTextAreaElement>('[aria-label="Message to the assistant"]')!
export const chat = (): string => pane().textContent!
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

/** What a browser does with a paste: nothing more once the app has taken it. */
export const paste = async (el: HTMLInputElement | HTMLTextAreaElement, text: string): Promise<void> => {
  const e = new Event('paste', { bubbles: true, cancelable: true }) as Event & { clipboardData: unknown }
  e.clipboardData = { getData: (t: string) => (t === 'text/plain' ? text : ''), files: [], items: [], types: ['text/plain'] }
  await act(async () => void el.dispatchEvent(e))
  if (e.defaultPrevented) return
  const [a, b] = [el.selectionStart!, el.selectionEnd!]
  await type(el, el.value.slice(0, a) + text + el.value.slice(b))
}
