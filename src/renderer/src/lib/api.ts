import { invoke as call } from '@tauri-apps/api/core'
import { listen, type UnlistenFn } from '@tauri-apps/api/event'
import { getCurrentWebview } from '@tauri-apps/api/webview'
import { getCurrentWindow } from '@tauri-apps/api/window'
import type { CompileResult, Diagnostic, FormAnswer, FormsContent, MenuCommand, OpenedFile, RendererApi } from '../../../shared/ipc'
import { isOurs } from '../../../shared/resume/ours'
import { plain } from './plain'
import { backslashes, slashes, WIN } from './platform'

const invoke = <T>(cmd: string, args?: Record<string, unknown>): Promise<T> =>
  call<T>(cmd, backslashes(args)).then(slashes, (e) => {
    throw plain(e)
  })

/** What the app says by itself, with every Windows path in it written the one way the page knows. */
const hear = <T>(event: string, cb: (e: { payload: T }) => void): Promise<UnlistenFn> => listen<T>(event, (e) => cb({ payload: slashes(e.payload) }))

const px = (n: number): number => (WIN ? n / window.devicePixelRatio : n)

type Outcome =
  | { status: 'ok'; durationMs: number; diagnostics: Diagnostic[] }
  | { status: 'error'; durationMs: number; diagnostics: Diagnostic[] }
  | { status: 'cancelled' }

function subscribe(start: () => Promise<UnlistenFn>): () => void {
  let un: UnlistenFn | null = null
  let cancelled = false
  start().then((fn) => (cancelled ? fn() : (un = fn)))
  return () => {
    cancelled = true
    un?.()
  }
}

function toBase64(bytes: Uint8Array): string
function toBase64(bytes?: Uint8Array): string | undefined
function toBase64(bytes?: Uint8Array): string | undefined {
  if (!bytes) return undefined
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

export const api: RendererApi = {
  async compile(docId, source, lasting = false): Promise<CompileResult> {
    // On Windows the engine is not shut in. Only the app's own LaTeX, and what its owner said yes to, gets there.
    if (WIN && !isOurs(source)) return { status: 'error', durationMs: 0, diagnostics: [{ severity: 'error', file: null, line: null, message: 'This LaTeX is waiting for your yes before it is drawn.' }] }
    const r = await invoke<Outcome>('compile', { docId, source, lasting })
    if (r.status !== 'ok') return r
    const pdf = new Uint8Array(await invoke<ArrayBuffer>('read_pdf', { docId }))
    return { ...r, pdf }
  },
  synctex: (docId) => invoke<string | null>('read_synctex', { docId }),
  openFile: () => invoke('open_file_dialog'),
  openPath: (path) => invoke('open_path', { path }),
  saveFile: (path, content, fresh = false, unopened = false) => invoke('save_file', { path, content, fresh, unopened }),
  writePdfBeside: (docId, path, replace, known) => invoke('write_pdf_beside', { docId, path, replace, known }),
  listVersions: (path) => invoke('list_versions', { path }),
  readVersion: (path, id) => invoke('read_version', { path, id }),
  peekFile: (path) => invoke('peek_file', { path }),
  saveFileAs: (content, kind, suggested = 'resume', folder) => invoke('save_file_as', { content, kind, suggested, folder }),
  exportFile: (kind, { bytes, ...payload }, suggested, folder) => invoke('export_file', { kind, suggested, folder, payload: { ...payload, base64: toBase64(bytes) } }),
  readPicture: (file, page) => invoke('read_picture', { base64: toBase64(file), page }),
  revealFile: (path) => invoke('reveal_file', { path }),
  printPdf: (docId, title) => invoke('print_pdf', { docId, title }),
  sharePdf: (docId, name, at) => invoke('share_pdf', { docId, name, at }),
  loadTemplate: (id) => invoke('load_template', { id }),
  listTemplates: () => invoke('list_templates'),
  listRecents: () => invoke('list_recents'),
  listFonts: () => invoke('list_fonts'),
  importFontsDialog: () => invoke('import_fonts_dialog'),
  importFontPaths: (paths) => invoke('import_font_paths', { paths }),
  fontCatalog: (refresh) => invoke('font_catalog', { refresh: !!refresh }),
  installCatalogFont: (font) => invoke('install_catalog_font', { font }),
  removeFont: (dir) => invoke('remove_font', { dir }),
  bundledFont: async (file) => new Uint8Array(await invoke<ArrayBuffer>('bundled_font', { file })),
  fontBytes: async (dir, file) => new Uint8Array(await invoke<ArrayBuffer>('font_bytes', { dir, file })),
  systemFonts: () => invoke('system_fonts'),
  getSettings: () => invoke('get_settings'),
  setTheme: (theme) => invoke('set_theme', { theme }),
  setSettings: (patch) => invoke('set_settings', { patch }),
  aiRewrite: (req) => invoke('ai_rewrite', { req }),
  update: (install) => invoke('update', { install }),
  finishUpdate: () => invoke('finish_update'),
  spellCheck: (texts, ignore) => invoke('spell_check', { texts, ignore }),
  aiJson: (system, prompt, schema, request) => invoke('ai_json', { system, prompt, schema, request: request ?? null }),
  macModel: () => invoke('mac_model'),
  askMac: (system, prompt, again) => invoke('ask_mac', { system, prompt, again: again ?? 0 }),
  macModelSettings: () => invoke('mac_model_settings'),
  githubSignals: (username) => invoke('github_signals', { username }),
  readPage: (url) => invoke('read_page', { url }),
  pickImportFile: () => invoke('pick_import_file'),
  workspace: () => invoke('workspace'),
  chooseWorkspace: () => invoke('choose_workspace'),
  closeWorkspace: () => invoke('close_workspace'),
  workspaceOp: (op, path, name, content) => invoke('workspace_op', { op, path, name, content }),
  workspaceImport: (path) => invoke('workspace_import', { path }),
  importDropped: (path) => invoke('import_dropped', { path }),
  // Tauri calls these positions physical, but on a Mac they come in points, which are the page's own pixels.
  // On Windows they are the screen's pixels: `px` makes the page's of them.
  onDropPaths: (cb) =>
    subscribe(() =>
      getCurrentWebview().onDragDropEvent(({ payload: p }) => {
        if (p.type === 'drop') cb(slashes(p.paths), px(p.position.x), px(p.position.y))
      })
    ),
  onFileDrag: (cb) => {
    let paths: string[] = []
    return subscribe(() =>
      getCurrentWebview().onDragDropEvent(({ payload: p }) => {
        if (p.type === 'enter') paths = slashes(p.paths)
        if (p.type === 'leave') cb({ kind: 'leave', paths, x: -1, y: -1 })
        else if (p.type === 'drop') cb({ kind: 'drop', paths: slashes(p.paths), x: px(p.position.x), y: px(p.position.y) })
        else cb({ kind: 'over', paths, x: px(p.position.x), y: px(p.position.y) })
      })
    )
  },
  onFullScreen: (cb) => {
    const w = getCurrentWindow()
    const look = (): void => void w.isFullscreen().then(cb, () => {})
    look()
    return subscribe(() => w.onResized(look))
  },
  workspaceDragOut: (paths, called) => invoke('workspace_drag_out', { paths, called }),
  quickLook: (path, docId, follow = false) => invoke('quick_look', { path, docId, follow }),
  onLookStep: (cb) => subscribe(() => hear<number>('look-step', (e) => cb(e.payload))),
  workspaceCopy: (paths, called) => invoke('workspace_copy', { paths, called }),
  openLink: (url) => invoke('open_link', { url }),
  addDay: (name, event) => invoke('add_day', { name, event }),
  showPieces: (content, open) => invoke('show_pieces', { content: JSON.stringify(content), open }),
  pieces: async () => JSON.parse((await invoke<string>('pieces')) || 'null') as FormsContent | null,
  onPieces: (cb) => subscribe(() => hear('pieces', () => cb())),
  onFormsClosed: (cb) => subscribe(() => hear<boolean>('forms-closed', (e) => cb(e.payload))),
  copyText: (text) => invoke('copy_text', { text }),
  answers: async () => JSON.parse((await invoke<string>('answers')) || '[]') as FormAnswer[],
  keepAnswers: (answers) => invoke('keep_answers', { content: JSON.stringify(answers) }),
  writeMail: (to, subject, body) => invoke('write_mail', { to, subject, body }),
  mailApp: () => invoke('mail_app'),
  mailPdf: (docId, name, to, subject, body, word) => invoke('mail_pdf', { docId, name, to, subject, body, word: toBase64(word) }),
  chatPdf: (docId, name, to, body, word) => invoke('chat_pdf', { docId, name, to, body, word: toBase64(word) }),
  showPdf: (docId, name, word) => invoke('show_pdf', { docId, name, word: toBase64(word) }),
  dragPdf: (docId, name, word) => invoke('drag_pdf', { docId, name, word: toBase64(word) }),
  pasteboardFiles: () => invoke('pasteboard_files'),
  onOpenRequest: (cb) => {
    invoke<OpenedFile[]>('take_pending_opens').then((files) => files.forEach(cb))
    return subscribe(() => hear<OpenedFile>('open-request', (e) => cb(e.payload)))
  },
  onOpenFailed: (cb) => {
    const take = (): Promise<unknown> => invoke<string[]>('take_failed_opens').then((all) => all.forEach((why) => cb(plain(why))))
    return subscribe(() => hear('open-failed', () => void take()).then((un) => (void take(), un)))
  },
  onSentJob: (cb) => {
    const take = (): Promise<unknown> => invoke<{ link: string; page: string } | null>('take_sent_job').then((job) => job && cb(job))
    // Once somebody listens: the app may have been started for one.
    return subscribe(() => hear('job-sent', () => void take()).then((un) => (void take(), un)))
  },
  jobButton: () => invoke('job_button'),
  onMenuCommand: (cb) => subscribe(() => hear<MenuCommand>('menu-command', (e) => cb(e.payload))),
  detectAgent: (id) => invoke('detect_agent', { id }),
  agentSignIn: (id) => invoke('agent_sign_in', { id }),
  agentPage: (id) => invoke('agent_page', { id }),
  agentCancel: (request) => invoke('agent_cancel', { request }),
  setUnsaved: (unsaved) => invoke('set_unsaved', { unsaved }),
  quitNow: (reopen = false) => invoke('quit_now', { reopen }),
  holdQuit: () => invoke('hold_quit'),
  onQuitRequested: (cb) => subscribe(() => hear('quit-requested', () => cb()))
}

declare global {
  interface Window {
    api: RendererApi
  }
}
window.api = api
