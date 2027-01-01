import type { JobInfo, PageSetup, ResumeData } from './resume/types'
import type { CatalogFont, FontImportResult, InstalledFont } from './fonts'
import type { PieceGroup } from './resume/pieces'
import type { Knows } from './resume/question'
import type { Seen } from './resume/seen'

export interface Diagnostic {
  severity: 'error' | 'warning'
  file: string | null
  line: number | null
  message: string
}

export type CompileResult =
  | { status: 'ok'; durationMs: number; diagnostics: Diagnostic[]; pdf: Uint8Array }
  | { status: 'error'; durationMs: number; diagnostics: Diagnostic[] }
  | { status: 'cancelled' }

export interface OpenedFile {
  path: string
  content: string
  /** Dragged out of an email: it lies where macOS clears up by itself, so nothing is to be saved there. */
  temporary?: boolean
}

export interface FileVersion {
  id: string
  at: number
}

export type DocKind = 'resume' | 'tex'

export type ExportKind = 'pdf' | 'docx' | 'tex' | 'txt' | 'md' | 'json' | 'html'

export interface TemplateInfo {
  id: string
  name: string
  description: string
  thumbnail: string | null
}

export interface Settings {
  /** Empty means "use the first agent found on this Mac". */
  aiProvider: AiProvider | ''
  agentModel: string
  /** What the AI is always to keep to, and what it has been told about the person. */
  instructions: string
  memory: string[]
  /** What they ask of the assistant again and again. */
  requests: string[]
  /** The assistant's edits go in at once. */
  directEdits: boolean
  workspace: string | null
  autosave: boolean
  /** Look for a newer version once a day; null until the user has been asked. */
  checkUpdates: boolean | null
  /** This copy knows where newer versions are. One built from source doesn't. */
  readonly canUpdate: boolean
  readonly version: string
  /** What this Mac prints on, which goes by its region. New resumes start with it. */
  readonly paper: PageSetup['paper']
}

export interface FileNode {
  name: string
  path: string
  isDir: boolean
  /** In seconds. */
  modified: number
  children: FileNode[]
  /** A resume's own PDF, kept beside it. The file list shows the two as one. */
  pdf?: FileNode
}

export type AgentId = 'claude-code' | 'codex' | 'opencode' | 'antigravity'
/** `apple` is the model that comes with macOS, `none` is for doing without. */
export type AiProvider = AgentId | 'apple' | 'none'
/** The model on this Mac: there, turned off in System Settings, still being downloaded, or not for this Mac. */
export type MacModel = 'ready' | 'off' | 'loading' | 'unsupported'

export interface AgentStatus {
  id: AgentId
  name: string
  installed: boolean
  signedIn: boolean
  version: string | null
  detail: string
}

export interface Workspace {
  root: string
  name: string
  tree: FileNode[]
  /** The folder can't be read: it's gone, on a drive that isn't connected, or `blocked`. */
  missing?: boolean
  /** It is there, but macOS doesn't let the app in. */
  blocked?: boolean
}

export type WorkspaceOp = 'new-resume' | 'new-application' | 'new-tex' | 'new-folder' | 'rename' | 'move' | 'duplicate' | 'trash' | 'put-back' | 'reveal' | 'abs' | 'bring-in' | 'open-default'

/** A file drag from Finder (or from the sidebar itself) over the window. x/y are CSS pixels. */
export interface FileDrag {
  kind: 'over' | 'drop' | 'leave'
  paths: string[]
  x: number
  y: number
}

export interface GithubSignals {
  login: string
  name: string
  followers: number
  publicRepos: number
  ownStars: number
  topRepos: { name: string; url: string; description: string; language: string; stars: number }[]
  mergedPrsToOthers: number
  contributions: { repo: string; stars: number; mergedPrs: number }[]
}

/** Files that open as they are. */
export const OPENS = /\.(resume|tex)$/i
/** Files a resume can be read from. The file list shows only some of them. */
export const IMPORTS = /\.(pdf|docx?|rtf|odt|txt|pages|json|png|jpe?g|heic|tiff?)$/i
/** A PDF on its way out of the app (see share.rs), let go of before it got anywhere. */
export const OWN_COPY = /\/resumiere-share-[\d-]+\/[^/]+$/
export const UNLISTED = /\.(rtf|odt|txt|pages|json|png|jpe?g|heic|tiff?)$/i
export type ImportFile = { kind: 'pdf' | 'image'; name: string; base64: string } | { kind: 'image'; name: string; bytes: Uint8Array<ArrayBuffer> } | { kind: 'docx' | 'json'; name: string; text: string; looks?: string[] }

export type AiAction = 'improve' | 'shorten' | 'quantify' | 'fix-grammar' | 'tailor'

export interface AiRequest {
  action: AiAction
  text: string
  target?: string
  /** From rulesText in assist.ts. */
  rules?: string
}

export type AiResult = { ok: true; text: string } | { ok: false; error: string }

/** A word macOS doesn't know, `start` letters into the text with that number. */
export interface Misspelling {
  text: number
  start: number
  len: number
  word: string
  /** What it should be, where macOS has no doubt. */
  fix: string | null
  /** What it could be, the likeliest first. */
  guesses?: string[]
}

export type UpdateStatus =
  | { status: 'notConfigured' }
  | { status: 'downloaded'; version: string }
  | { status: 'upToDate'; current: string }
  | { status: 'available'; current: string; version: string; notes: string | null }
  | { status: 'installed'; version: string }

export type MenuCommand =
  | 'check-updates'
  | 'new'
  | 'new-application'
  | 'job-button'
  | 'open'
  | 'save'
  | 'save-as'
  /** A file picked from File > Open Recent. */
  | `recent:${string}`
  | 'clear-recents'
  | 'print'
  | 'share'
  | 'find'
  | 'replace'
  | 'find-next'
  | 'find-previous'
  | 'export-pdf'
  | 'export-pdf-as'
  | 'forms'
  | 'export-docx'
  | 'export-tex'
  | 'export-txt'
  | 'export-md'
  | 'export-json'
  | 'export-html'
  | 'versions'
  | 'compare'
  | 'applications'
  | 'fonts'
  | 'settings'
  | 'toggle-mode'
  | 'job-match'
  | 'show-in-pdf'
  | 'import'
  | 'palette'
  | 'review'
  | 'sidebar'
  | 'zoom-in'
  | 'zoom-out'
  | 'zoom-reset'
  | 'write'
  | 'design'
  | 'letter'
  | 'undo'
  | 'redo'
  | 'bold'
  | 'italic'
  | 'link'

/** What the window for online forms shows. */
export interface FormsContent {
  /** The document it is from. Its file can get another name, and two can have the same. */
  key: string
  /** What that is called. */
  name: string
  /** What the forms are for, as far as that is known. */
  job: Pick<JobInfo, 'company' | 'role' | 'post'>
  groups: PieceGroup[]
  /** All of it as plain text. */
  text: string
  /** What a form takes as a file, called what it arrives as: the resume, and the letter once it is finished. */
  files: { docId: string; name: string }[]
  /** The title of the group to begin at. */
  first?: string
  /** What it takes to see that a kept answer names the employer of another application. */
  slips?: { others: string[]; data: ResumeData }
  /** What an AI app answers the form's own questions from. Not there without one. */
  knows?: Knows
}

/** One of the user's own answers to what forms ask every time. */
export interface FormAnswer {
  id: string
  /** "Notice period" */
  ask: string
  say: string
}

export interface ExportPayload {
  docId?: string
  /** Another document whose PDF follows the first in one file. */
  then?: string
  text?: string
  bytes?: Uint8Array
}

export interface RendererApi {
  /** With `lasting`, for text that makes the same page any day, the page is kept for the next time this is opened. */
  compile(docId: string, source: string, lasting?: boolean): Promise<CompileResult>
  /** SyncTeX map of the last PDF compiled for this document, uncompressed. */
  synctex(docId: string): Promise<string | null>
  openFile(): Promise<OpenedFile | null>
  openPath(path: string): Promise<OpenedFile>
  /** `fresh` starts a new version in the history, however recent the last one is. `unopened` is for one that is
   *  changed without being opened: it doesn't become a recent file. */
  saveFile(path: string, content: string, fresh?: boolean, unopened?: boolean): Promise<void>
  writePdfBeside(docId: string, path: string, replace: boolean, known: boolean): Promise<string>
  peekFile(path: string): Promise<string>
  /** Earlier versions of a saved file, newest first. Times are in ms. */
  listVersions(path: string): Promise<FileVersion[]>
  readVersion(path: string, id: string): Promise<string>
  /** `folder` is where the save window starts, unless exports went somewhere else last. */
  saveFileAs(content: string, kind: DocKind, suggestedName?: string, folder?: string): Promise<string | null>
  exportFile(kind: ExportKind, payload: ExportPayload, suggestedName: string, folder?: string): Promise<string | null>
  /** The words the Mac makes out on a picture, or on one page of a PDF, counted from 0. Slow the first time,
   *  when macOS gets ready for it. */
  readPicture(file: Uint8Array, page?: number): Promise<Seen[]>
  /** Shows an exported file in Finder. */
  revealFile(path: string): Promise<void>
  /** Opens the Mac's print window with the last PDF compiled for this document. */
  printPdf(docId: string, title: string): Promise<void>
  /** Opens the Mac's Share menu under a button (left, top, width, height) with that PDF, called `name`. */
  sharePdf(docId: string, name: string, at: number[]): Promise<void>
  loadTemplate(name: string): Promise<string>
  listTemplates(): Promise<TemplateInfo[]>
  listRecents(): Promise<string[]>

  listFonts(): Promise<InstalledFont[]>
  importFontsDialog(): Promise<FontImportResult | null>
  importFontPaths(paths: string[]): Promise<FontImportResult>
  fontCatalog(refresh?: boolean): Promise<CatalogFont[]>
  installCatalogFont(font: CatalogFont): Promise<InstalledFont>
  removeFont(dir: string): Promise<void>
  fontBytes(dir: string, file: string): Promise<Uint8Array>
  /** A font file that ships with the app. */
  bundledFont(file: string): Promise<Uint8Array>
  systemFonts(): Promise<string[]>
  onDropPaths(cb: (paths: string[], x: number, y: number) => void): () => void
  onFileDrag(cb: (e: FileDrag) => void): () => void
  /** With `called`, a single file goes out under that name. */
  workspaceDragOut(paths: string[], called?: string): Promise<void>
  workspaceCopy(paths: string[], called?: string): Promise<void>
  /** Fills the window for online forms, and opens it if asked to. False when there is none. */
  showPieces(content: FormsContent, open: boolean): Promise<boolean>
  /** For that window: what it shows, and when that changes. */
  pieces(): Promise<FormsContent | null>
  onPieces(cb: () => void): () => void
  /** That window is gone. True when something went from it into a form. */
  onFormsClosed(cb: (used: boolean) => void): () => void
  /** Works while another app is in front, which a page's own clipboard doesn't. */
  copyText(text: string): Promise<void>
  /** Kept on this Mac, apart from any resume. */
  answers(): Promise<FormAnswer[]>
  keepAnswers(answers: FormAnswer[]): Promise<void>
  /** A new message in the user's mail app. */
  writeMail(to: string, subject: string, body: string): Promise<void>
  /** What opens when somebody writes an email, and whether it takes a file along. */
  mailApp(): Promise<{ name: string; attaches: boolean }>
  /** The same with the finished PDF, called `name`, or with a Word file in its place. True when it is attached; otherwise
   *  Finder shows it, to be dragged in. */
  mailPdf(docId: string, name: string, to: string, subject: string, body: string, word?: Uint8Array): Promise<boolean>
  /** A WhatsApp chat with that number and the message typed; Finder shows the file, to be dragged in. */
  chatPdf(docId: string, name: string, to: string, body: string, word?: Uint8Array): Promise<void>
  showPdf(docId: string, name: string, word?: Uint8Array): Promise<void>
  /** Takes the file to another window with the pointer, whose button is down. */
  dragPdf(docId: string, name: string, word?: Uint8Array): Promise<void>
  /** A web address, in the user's browser. */
  openLink(url: string): Promise<void>
  /** An event for the user's calendar app, which asks before it adds anything. */
  addDay(name: string, event: string): Promise<void>
  pasteboardFiles(): Promise<string[]>

  getSettings(): Promise<Settings>
  /** `aiIfUnset` is what was found for someone who hasn't chosen: what they chose in the meantime stands. */
  /** Light, dark, or as the Mac is, for this window and the next start. */
  setTheme(theme: 'light' | 'dark' | 'system'): Promise<void>
  setSettings(patch: Partial<Omit<Settings, 'workspace'>> & { aiIfUnset?: AiProvider }): Promise<Settings>
  aiRewrite(req: AiRequest): Promise<AiResult>
  update(install: boolean): Promise<UpdateStatus>
  /** On Windows: puts in the update that `update(true)` fetched. The app ends with it. */
  finishUpdate(): Promise<void>
  spellCheck(texts: string[], ignore: string[]): Promise<Misspelling[]>
  aiJson<T>(system: string, prompt: string, schema: Record<string, unknown>, request?: string): Promise<T>
  macModel(): Promise<MacModel>
  /** Asks the model on this Mac. `again` when its last answer to the same couldn't be used. */
  askMac(system: string, prompt: string, again?: number): Promise<string>
  /** Opens the page of System Settings where Apple Intelligence is turned on. */
  macModelSettings(): Promise<void>
  githubSignals(username: string): Promise<GithubSignals>
  /** The page at a link, asked for once: the job post somebody gave the address of. */
  readPage(url: string): Promise<string>
  pickImportFile(): Promise<ImportFile | null>

  workspace(): Promise<Workspace | null>
  chooseWorkspace(): Promise<Workspace | null>
  closeWorkspace(): Promise<void>
  workspaceOp(op: WorkspaceOp, path: string, name?: string, content?: string): Promise<string | null>
  /** A look at a file of the folder in the Mac's own panel: the page drawn under `docId`, or without one the file itself.
   *  Asked for again, what it shows is put away; `follow` only goes along with a panel that is open. */
  quickLook(path: string, docId?: string, follow?: boolean): Promise<void>
  /** An arrow key in that panel: one file down the list (1) or up (-1). */
  onLookStep(cb: (by: number) => void): () => void
  workspaceImport(path: string): Promise<ImportFile>
  importDropped(path: string): Promise<ImportFile>

  onOpenRequest(cb: (file: OpenedFile) => void): () => void
  /** Why a file that somebody opened in Finder can't be read here. */
  onOpenFailed(cb: (message: string) => void): () => void
  /** The page of a job that “Save to Résumière” in the browser sent, as simple HTML, and where it is. */
  onSentJob(cb: (job: { link: string; page: string }) => void): () => void
  /** Opens the page in the browser that button is dragged from. */
  jobButton(): Promise<void>
  /** Whether the window fills the screen, now and whenever that changes. */
  onFullScreen(cb: (full: boolean) => void): () => void
  onMenuCommand(cb: (cmd: MenuCommand) => void): () => void
  detectAgent(id: AgentId): Promise<AgentStatus>
  agentSignIn(id: AgentId): Promise<void>
  /** Opens the web page an agent is installed from. */
  agentPage(id: AgentId): Promise<void>
  agentCancel(request: string): Promise<void>
  setUnsaved(unsaved: boolean): Promise<void>
  quitNow(reopen?: boolean): Promise<void>
  /** The user is being asked something: macOS, if it wants the app to end, isn't kept waiting for that. */
  holdQuit(): Promise<void>
  onQuitRequested(cb: () => void): () => void
}
