import { Sidebar } from './components/Sidebar'
import { pdfPageCount } from './lib/pdfText'
import { findFit } from '../../shared/resume/fit'
import { History } from './lib/history'
import { goesOnFrom, plainLine, proseLines, putLine, slips, stillGoing, toProofread, type LineFix } from '../../shared/resume/slips'
import { changes, marker, withChanges, type Mark } from '../../shared/resume/marks'
import { choices, ignoreList, meant, respell, spellTargets, texIgnoreList, texProse, typosIn, type Typo } from '../../shared/resume/spelling'
import { MarksContext } from './components/form/Marks'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { EditorHandle, Typos } from './components/LatexEditor'
import { PdfPreview, type PdfClick, type PreviewHandle } from './components/PdfPreview'
import { formTextAt, lineOfText, linesAt, narrowSpot, parseSynctex, placeLine, textLine } from '../../shared/resume/synctex'
import { SidePane, SplitPane } from './components/SplitPane'
import { TemplatePicker } from './components/TemplatePicker'
import { SKIP_LAST } from './components/Crash'
import { ResumeForm, type RevealTarget } from './components/ResumeForm'
import { LibraryContext } from './components/form/Library'
import { DesignPane } from './components/DesignPane'
import type { FindStep } from './components/form/FindBar'
import type { FormatMark } from './components/form/RichText'
import { FontPanel } from './components/FontPanel'
import { SettingsDialog } from './components/SettingsDialog'
import { AssistantPane, PRACTICE } from './components/AssistantPane'
import { ReviewPane, type ReviewTab } from './components/ReviewPane'
import type { Does } from './components/PostSays'
import { CommandPalette, type Command } from './components/CommandPalette'
import { ImportDialog } from './components/ImportDialog'
import { Start } from './components/Start'
import { Applications, type ResumeFile } from './components/Applications'
import { NoteDialog, type Attachment } from './components/NoteDialog'
import { useResumes } from './hooks/useResumes'
import { useDetails, type Asked } from './hooks/useDetails'
import { calledDetails, outdated, withDetails, type Detail } from '../../shared/resume/details'
import { afterNote, NOTES, type NoteKind } from '../../shared/resume/note'
import { NewApplication, type NewApplicationInput } from './components/NewApplication'
import { POST_FILE } from './components/PostBox'
import { closingDay, isJobPost, justPost, readPost, withoutPhone } from '../../shared/resume/readPost'
import { mentions, short } from '../../shared/resume/company'
import { CompareDialog, whenLabel, type CompareWith } from './components/CompareDialog'
import { sameJob, type Application } from '../../shared/resume/before'
import { closingSoon, needsFollowUp, applicationName, emptyJob, isApplication, jobChange, whenIs, withStatus } from '../../shared/resume/job'
import { hasAccent } from '../../shared/resume/accent'
import { leftOut, toWebPage } from '../../shared/resume/webpage'
import { redactContacts } from '../../shared/resume/redact'
import { streetOf } from '../../shared/resume/address'
import { aiText, toJsonResume, toMarkdown, toPlainText } from '../../shared/resume/exports'
import { flushSync } from 'react-dom'
import { typeInto } from './lib/typeInto'
import { keepCaret } from './lib/undoFocus'
import { shownResume } from '../../shared/resume/shown'
import { blankData } from '../../shared/resume/blank'
import { isBlank, isDraft, offlineScore } from '../../shared/resume/score'
import { analyzeAtsText } from '../../shared/resume/ats'
import { resumeText, texText } from '../../shared/resume/jd'
import { addSkill } from '../../shared/resume/addSkill'
import { useCompile, type CompileStatus } from './hooks/useCompile'
import { gotJob, quoted, Segmented, Spinner, useExit, useMenu } from './components/ui'
import { jobLink, kin, sentPost, withPost, type PagePost } from './lib/postPage'
import { aiOff, aiReady, chooseAi, heldNow, keepRules, rulesNow } from './lib/ai'
import { keptMoves, newAt } from './lib/chats'
import { addFormer, formerJobs, keepFormer } from './lib/former'
import { useProofs } from './lib/proofs'
import { useTheme } from './lib/theme'
import {
  Check,
  ClipboardList,
  Clock,
  Code2,
  Ellipsis,
  FileInput,
  Gauge,
  Briefcase,
  Columns2,
  Braces,
  History as HistoryIcon,
  LayoutTemplate,
  PenLine,
  Printer,
  Search,
  Share,
  ShieldCheck,
  Users,
  X,
  ChevronDown,
  CircleAlert,
  Info,
  ListChecks,
  BookmarkPlus,
  MessageCircle,
  MessageSquareText,
  MessagesSquare,
  Download,
  FileCode2,
  FilePlus2,
  FileText,
  FileType2,
  Files,
  FolderOpen,
  FolderOutput,
  Monitor,
  Save,
  Settings2,
  Target,
  TriangleAlert,
  Type,
  Copy,
  FileDown,
  Undo2,
  Redo2,
  PanelLeft,
  ScanSearch,
  Globe,
  Mail
} from 'lucide-react'
import type { PageSetup } from '../../shared/resume/types'
import { IMPORTS, OPENS, OWN_COPY, UNLISTED, type FileNode, type FormsContent, type ImportFile, type MacModel, type MenuCommand, type OpenedFile, type Settings, type TemplateInfo, type Workspace, type WorkspaceOp } from '../../shared/ipc'
import { newId, type FontChoice, type JobInfo, type Letter, type ResumeData, type ResumeDoc } from '../../shared/resume/types'
import { jobNow } from '../../shared/resume/leaving'
import { oneStop } from '../../shared/resume/name'
import { gapsIn, letterGaps, letterText, renderLetter } from '../../shared/resume/letter'
import { putIn } from '../../shared/resume/ownLines'
import { employersOf, formerOf, goesAlong, isFinished, isWritten, slipIn, strayInResume, withoutFormer, type Former } from '../../shared/resume/letterReuse'
import { formPieces, PROFILE, profilePieces } from '../../shared/resume/pieces'
import { LetterPane, type EarlierLetter } from './components/LetterPane'
import { FIT_STEPS, renderResume, renderers, TEXT_SIZES, withTemplate } from '../../shared/resume/templates'
import { fileText, parseResume, resumeLosses } from '../../shared/resume/parse'
import { applyTextEdit } from '../../shared/resume/applyEdit'
import { carryOutAll, inLetter, placeOf, rulesText, type Edit as AssistantEdit } from '../../shared/resume/assist'
import { bulletPlace, linesPrinting, movedPlace, place } from '../../shared/resume/places'
import { helpWith, howToApply, type Demand, type Help } from '../../shared/resume/howToApply'
import { refereesOf } from '../../shared/resume/referees'
import { renderReferences } from '../../shared/resume/references'
import { SMALL_OVERFLOW_LINES, canFit, contentChecks, layoutChecks, type Check as ResumeCheck, type PdfLayout } from '../../shared/resume/checks'
import { resumeFileName, sampleFor } from '../../shared/resume/samples'
import { mainFontLine, replaceMainFont } from '../../shared/resume/fonts'
import { askToSave, confirm } from './lib/confirm'
import { beyondPage, forgetKept, isSaved, keep, readKept, savesItself, type Kept } from './lib/kept'
import { pdfText, pictureText, type FileText as Read } from './lib/pdfText'
import { textOf } from './lib/pasted'
import { fromLinkedInPage, unmarked, wordHeadings } from '../../shared/resume/importer'
import { cmd, notCmd, WIN } from './lib/platform'
import { changeParts, doubt, doubtAt, doubted, texTrusted, trustTex } from './lib/trust'
import { ours } from '../../shared/resume/ours'

const LAST_KEY = 'rb-last-files'
type LastFiles = { global?: string; byRoot?: Record<string, string> }
function readLast(): LastFiles {
  try {
    return JSON.parse(localStorage.getItem(LAST_KEY) ?? '{}') ?? {}
  } catch {
    return {}
  }
}
function writeLast(v: LastFiles): void {
  try {
    localStorage.setItem(LAST_KEY, JSON.stringify(v))
  } catch {
  }
}
function lastFile(root: string | null, onlyRoot = false): string | null {
  const v = readLast()
  const inRoot = root ? v.byRoot?.[root] : undefined
  if (inRoot || onlyRoot) return inRoot ?? null
  return v.global ?? null
}
function rememberLast(root: string | null, path: string): void {
  const v = readLast()
  const byRoot = { ...v.byRoot }
  if (root && path.startsWith(root + '/')) byRoot[root] = path
  const roots = Object.keys(byRoot)
  if (roots.length > 50) delete byRoot[roots[0]]
  writeLast({ global: path, byRoot })
}
function forgetLast(path: string): void {
  const v = readLast()
  const byRoot = Object.fromEntries(Object.entries(v.byRoot ?? {}).filter(([, p]) => p !== path))
  writeLast({ global: v.global === path ? undefined : v.global, byRoot })
}

function ownPdfs(): string[] {
  try {
    return JSON.parse(localStorage.getItem('rb-own-pdfs') ?? '[]')
  } catch {
    return []
  }
}
/** Writes a document's PDF beside its file. Somebody's own PDF of that name is left alone, and one of ours that was signed
 *  or marked up since: `left` hears of that once. */
async function writeBeside(docKey: string, path: string, left: (pdf: string) => void): Promise<void> {
  const target = path.replace(/\.[^./]+$/, '') + '.pdf'
  const known = ownPdfs().includes(target)
  try {
    await window.api.writePdfBeside(docKey, path, false, known)
  } catch (e) {
    if (String(e) === 'EXISTS' && known) {
      setOwnPdfs(ownPdfs().filter((p) => p !== target))
      left(target)
    }
    throw e
  }
  markOwnPdf(target)
}
function setOwnPdfs(list: string[]): void {
  try {
    localStorage.setItem('rb-own-pdfs', JSON.stringify(list.slice(0, 1000)))
    window.dispatchEvent(new Event('rb-own-pdfs'))
  } catch {
  }
}
const onOwnPdfs = (f: () => void): (() => void) => {
  window.addEventListener('rb-own-pdfs', f)
  return () => window.removeEventListener('rb-own-pdfs', f)
}
const markOwnPdf = (p: string): void => setOwnPdfs([p, ...ownPdfs().filter((x) => x !== p)])

const LatexEditor = lazy(() => import('./components/LatexEditor').then((m) => ({ default: m.LatexEditor })))
const InterviewDialog = lazy(() => import('./components/InterviewDialog').then((m) => ({ default: m.InterviewDialog })))

type Mode = 'form' | 'latex'

/** What the left side is for. The resume itself is always on the right. */
/** What the assistant is asked from Job match. */
const TAILOR = 'Tailor my resume to this job post. Say what I already did in their words, and add nothing I haven’t done.'

type Pane = 'write' | 'design' | 'review' | 'letter' | 'assistant'

/** A tick for what was done, an "i" for what to know or do first, and a spinner for what is still going on. */
type ToastKind = 'done' | 'hint' | 'error' | 'busy'
type Answer = { label: string; run(): void }
const RELEASES = 'https://github.com/prayagtushar/resumiere/releases'

interface Toast {
  msg: string
  kind: ToastKind
  leaving?: boolean
  action?: Answer
  /** With this it is a question, and waits for its answer. */
  other?: Answer
}

const stored = <T extends string>(key: string, allowed: readonly T[], fallback: T): T => {
  try {
    const v = localStorage.getItem(key) as T | null
    return v && allowed.includes(v) ? v : fallback
  } catch {
    return fallback
  }
}

/** The form's boxes share one history, so undo also brings back a split, a deleted or a moved bullet.
 *  Other text boxes (search, job details, a job post) keep the one every text box has. */
const ownUndo = (el: HTMLElement | null): boolean =>
  !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) && (!el.closest('[data-form]') || !!el.closest('[data-own-undo]')) && !el.closest('.cm-editor')

interface Doc {
  key: string
  path: string | null
  mode: Mode
  /** Has no file on purpose: it was thrown away, or its folder can't be written to. */
  loose?: boolean
}

const basename = (p: string): string => p.split('/').pop() ?? p
const stem = (p: string): string => basename(p).replace(/\.[^.]+$/, '')
const typingName = (): boolean => document.activeElement?.getAttribute('data-at') === 'basics.name'
/** Whether a file is called that. The second of two has a number behind it, and "Harbor Dental 2025" is a name of its own. */
const isCalled = (path: string, name: string): boolean => !!name && [stem(path), stem(path).replace(/ \d$/, '')].some((x) => x.normalize('NFC') === name.normalize('NFC'))

function newResume(template: string, paper: PageSetup['paper'] = 'letter'): ResumeDoc {
  return { format: 'resume-builder', version: 1, template, font: null, ...(paper === 'a4' && { page: { paper, fit: 0 } }), data: sampleFor(template) }
}

export default function App(): React.JSX.Element {
  const [doc, setDoc] = useState<Doc | null>(null)
  const [resume, setResume] = useState<ResumeDoc | null>(null)
  const [tex, setTex] = useState('')
  const [saved, setSaved] = useState('')
  const [formBackup, setFormBackup] = useState<Kept['form']>(null)
  const [templates, setTemplates] = useState<TemplateInfo[]>([])
  const [settings, setSettings] = useState<Settings | null>(null)
  const [dialog, setDialog] = useState<'templates' | 'fonts' | 'settings' | 'palette' | 'import' | 'application' | 'compare' | 'note' | 'interview' | null>(null)
  /** `on` is the open document whose PDF goes with it. */
  const [note, setNote] = useState<{ kind: NoteKind; doc: ResumeDoc; on?: string; sent(kind: NoteKind): void } | null>(null)
  const [interview, setInterview] = useState<{ doc: ResumeDoc; keep(job: JobInfo): void; at?: string | null } | null>(null)
  const [pane, setPane] = useState<Pane>('write')
  const [reviewTab, setReviewTab] = useState<ReviewTab>(() => stored('rb-review-tab', ['score', 'job', 'ats'], 'score'))
  const openLetter = (): void => {
    if (!resume) return notify(doc ? 'Cover letters go with resumes made in the form.' : 'Open a resume first.', 'hint')
    setView('doc')
    setPane('letter')
  }
  /** The resume Job match was chosen in. Any other one without a job post starts on the Overview, not on an empty box. */
  const [matchIn, setMatchIn] = useState<string | null>(null)
  const chooseReview = (tab: ReviewTab): void => {
    setReviewTab(tab)
    setMatchIn(doc?.key ?? null)
  }
  const openReview = (tab: ReviewTab): void => {
    setView('doc')
    chooseReview(tab)
    setPane('review')
  }
  const [view, setView] = useState<'doc' | 'applications'>('doc')
  const [compareWith, setCompareWith] = useState<{ how: CompareWith; first?: string }>({ how: 'versions' })
  /** Takes back what was taken over in the comparison, while that is open. */
  const compareUndo = useRef<(() => void) | null>(null)
  /** False until the last file has been looked for, so the start screen never flashes up before it opens. */
  const [ready, setReady] = useState(false)
  const [importing, setImporting] = useState<({ file: ImportFile } & Read) | null>(null)
  const [toast, setToast] = useState<Toast | null>(null)
  const toastRef = useRef<Toast | null>(null)
  toastRef.current = toast?.leaving ? null : toast
  const [recents, setRecents] = useState<string[]>([])
  const [ws, setWs] = useState<Workspace | null>(null)
  const [sidebar, setSidebar] = useState(() => {
    try {
      return localStorage.getItem('rb-sidebar') !== '0'
    } catch {
      return true
    }
  })
  const [renamingPath, setRenamingPath] = useState<string | null>(null)
  const [themePref, setThemePref] = useTheme()
  const [fullScreen, setFullScreen] = useState(false)
  // No buttons of the window's own in the corner: on a full screen, and on Windows, which has them in a bar above.
  const bare = fullScreen || WIN
  useEffect(() => window.api.onFullScreen(setFullScreen), [])
  const dialogRef = useRef(dialog)
  dialogRef.current = dialog
  const at = useRef({ view, pane })
  at.current = { view, pane }
  const editor = useRef<EditorHandle | null>(null)
  const preview = useRef<PreviewHandle | null>(null)

  const source = useMemo(() => (doc?.mode === 'form' && resume ? renderResume(resume) : tex), [doc?.mode, resume, tex])
  const printed = useMemo(() => (resume ? shownResume(resume) : null), [resume])
  const snapshot = doc?.mode === 'form' ? JSON.stringify(resume) : tex
  const dirty = !!doc && snapshot !== saved
  const dirtyRef = useRef(dirty)
  dirtyRef.current = dirty
  // On Windows a LaTeX file from elsewhere waits for a yes before it is drawn (lib/trust.ts).
  /** The LaTeX documents that may be drawn: made here from the form, or said yes to. */
  const [texOk, setTexOk] = useState<ReadonlySet<string>>(new Set())
  const texHeld = WIN && doc?.mode === 'latex' && !texOk.has(doc.key)
  // What its owner writes in a document that may be drawn may be drawn too.
  if (WIN && doc?.mode === 'latex' && !texHeld) ours(tex)
  /** Text that its owner didn't type has come into the LaTeX: from the assistant, or from an earlier version.
   *  It is asked about before it is drawn, as a file from elsewhere is. Goes with the change, in one step. */
  const texWhy = useRef<{ key: string; who: string; before: string } | null>(null)
  const [texTurn, setTexTurn] = useState(0)
  const texAgain = (who: string, before: string): void => {
    const key = doc?.key
    if (!WIN || !key) return
    // The first text of several changes in a row is the one its owner last saw drawn.
    if (texWhy.current?.key !== key) texWhy.current = { key, who, before }
    if (doc?.path) doubtAt(doc.path, who)
    setTexOk((ok) => new Set([...ok].filter((k) => k !== key)))
    setTexTurn((n) => n + 1)
  }
  const { pdf, pdfSource, diagnostics, status, finish: finishPdf } = useCompile(texHeld ? null : (doc?.key ?? null), source, doc?.mode === 'form')
  // The letter compiles under its own id, so it never stands in for the resume's PDF.
  /** Beside the assistant is the page it is at work on: the one shown before, then the one it changed last. */
  const [letterBeside, setLetterBeside] = useState(false)
  useEffect(() => {
    if (pane !== 'assistant') setLetterBeside(pane === 'letter')
  }, [pane])
  useEffect(() => setLetterBeside(pane === 'letter'), [doc?.key])
  const letterOn = (pane === 'letter' || (pane === 'assistant' && letterBeside)) && !!resume?.letter
  const letterKey = letterOn && doc ? `${doc.key}-letter` : null
  const letterTex = useMemo(() => (letterOn && printed ? renderLetter(printed) : ''), [letterOn, printed])
  const letterPdf = useCompile(letterKey, letterTex)
  const [letterLayout, setLetterLayout] = useState<PdfLayout | null>(null)
  useEffect(() => setLetterLayout(null), [letterKey])
  const [layout, setLayout] = useState<PdfLayout | null>(null)
  const jdKey = `rb-jd:${doc?.path ?? doc?.key ?? ''}`
  /** One without a file has nothing to be found by after the app was closed. */
  const jdStore = doc?.path ? localStorage : sessionStorage
  const [localJd, setJdState] = useState('')
  const jdDoc = useRef<{ key?: string; jd: string }>({ jd: '' })
  jdDoc.current.jd = localJd
  useEffect(() => {
    try {
      const stored = jdStore.getItem(jdKey) ?? ''
      const sameDoc = jdDoc.current.key === doc?.key
      if (sameDoc && !stored && jdDoc.current.jd) jdStore.setItem(jdKey, jdDoc.current.jd)
      else setJdState(stored)
    } catch {
      setJdState('')
    }
    jdDoc.current.key = doc?.key
  }, [jdKey])
  // A resume carries its own job; the post of a LaTeX file (or an older resume) is kept by path.
  const jobDoc = resume ?? formBackup?.resume ?? null
  const job: JobInfo = jobDoc?.job ?? { ...emptyJob(), post: localJd }
  const jd = resume || !localJd ? job.post : localJd
  const hasJob = !!(jd.trim() || job.company.trim() || job.role.trim())
  const reviewShown: ReviewTab = reviewTab === 'job' && !hasJob && matchIn !== doc?.key ? 'score' : reviewTab
  // Emptying the box to paste another post must not take you away from it.
  useEffect(() => {
    if (pane === 'review' && reviewShown === 'job') setMatchIn(doc?.key ?? null)
  }, [pane, reviewShown, doc?.key])
  const [settingsRef, texRef] = [useRef(settings), useRef(tex)]
  settingsRef.current = settings
  texRef.current = tex
  /** Asked of the assistant from elsewhere. */
  const [asked, setAsked] = useState<{ text: string; quote?: string; ideas?: string[]; on?: string } | null>(null)
  // It was about the file that was open, except for a copy that was made for it.
  useEffect(() => setAsked((a) => (a?.on && a.on === doc?.path ? a : null)), [doc?.key])
  /** What the assistant is to do in the copy that is being made. */
  const askInCopy = useRef('')
  useEffect(() => {
    if (pane === 'assistant' && aiOff(settings)) setPane('write')
  }, [pane, settings])
  const askAbout = useCallback((part: string, ideas?: string[]) => {
    const quote = part.replace(/\*\*/g, '').trim()
    if (quote) setAsked({ text: '', quote, ideas })
    setPane('assistant')
  }, [])
  /** Who rewrites a line in the form. */
  const pen = useMemo(() => (aiReady(settings) ? { jd, onMac: false, ask: askAbout } : settings?.aiProvider === 'apple' ? { jd: '', onMac: true } : null), [settings, jd])
  const setJob = (next: JobInfo): void => {
    setResume((r) => {
      if (!r) return r
      const { job: _old, ...rest } = r
      return JSON.stringify(next) === JSON.stringify(emptyJob()) ? rest : { ...rest, job: next }
    })
    setJdState('')
    try {
      localStorage.removeItem(jdKey)
    } catch {
    }
  }
  /** The files that something is still to be written to, while a message or a question about them is open. */
  const abouts = useRef<{ key: string; path: string | null }[]>([])
  /** Writes what became of the job that is open now, also when another file is open by then. What is said about one
   *  application never goes into another. */
  const jobHere = (): ((was: JobInfo, now: JobInfo) => void) => {
    if (!doc) return () => undefined
    const there = { key: doc.key, path: doc.path }
    abouts.current = [...abouts.current.slice(-20), there]
    return (was, now) => {
      const change = jobChange(was, now)
      if (docKeyRef.current === there.key) setJob(change(resumeRef.current?.job ?? emptyJob()))
      else if (there.path) void setJobIn(there.path, was, now).catch(() => {})
    }
  }
  const markSent = (): void => {
    const write = jobHere()
    const sent = withStatus(job, 'sent')
    write(job, sent)
    notify('Marked as sent. After a quiet week it moves to “Time to follow up”.', false, { label: 'Undo', run: () => write(sent, job) })
  }
  const titleOf = (j: JobInfo): string => [j.role.trim(), j.company.trim()].filter(Boolean).join(' at ')
  /** Another post took the place of the one there was: who the job is for now, or that it is still for the one they had. */
  const otherPost = (was: JobInfo, now: JobInfo, is = kin(was, was, now.post)): void => {
    if (is === 'text' || is === 'same') return
    const write = jobHere()
    if ((['company', 'role'] as const).some((k) => was[k].trim() && was[k].trim() !== now[k].trim()))
      return notify(`This is now for ${titleOf(now) || 'another job'}.`, false, { label: 'Undo', run: () => write(now, was) })
    const company = now.company.trim()
    if (is !== 'unsure' || !titleOf(now)) return
    notify(company && !mentions(now.post, company).length ? `Still for ${company}, though the new post doesn’t mention it.` : `Still for ${titleOf(now)}.`, 'hint', {
      label: 'It’s another job',
      run: () => {
        if (now.status !== 'preparing') {
          write(now, was)
          return void startApplication('', now.post)
        }
        const says = readPost(now.post)
        write(now, { ...emptyJob(), notes: now.notes, post: now.post, company: says.company, role: says.role, closes: closingDay(now.post, resume?.page?.paper === 'a4') || undefined })
      }
    })
  }
  /** One that may be about the job an application was sent for, or about the next. */
  const unsurePost = (was: JobInfo, now: JobInfo): void => {
    const write = jobHere()
    ask(
      `Is that more about ${titleOf(was) || 'this job'}? You’ve applied there, so its post is still the one you had.`,
      { label: 'Yes, use it', run: () => write(was, now) },
      { label: 'No, another job', run: () => void startApplication(now.link === was.link ? '' : now.link, now.post) }
    )
  }
  /** `at` is the file it is about, where that isn't the open one. */
  const writeNote = (kind: NoteKind, about: ResumeDoc, sent: (kind: NoteKind) => void, at = doc?.path): void => {
    setNote({ kind, doc: withoutFormer(about, at === doc?.path ? formerNow.current : at ? formerJobs(at) : []), sent })
    setDialog('note')
  }
  const resign = (about: ResumeDoc): void => writeNote('resign', about, () => undefined)
  const getReady = (about: ResumeDoc, keep: (job: JobInfo) => void, at = doc?.path): void => {
    setInterview({ doc: about, keep, at })
    setDialog('interview')
  }
  /** The questions one after the other in the chat, where the resume for that job is. */
  const practice = async (): Promise<void> => {
    const at = interview?.at ?? doc?.path
    setDialog(null)
    if (at && at !== doc?.path) {
      if (!(await confirmDiscard())) return
      try {
        // Behind the note that was typed last, which is still on its way into that file.
        loadFile(await inTurn(() => window.api.openPath(at)))
      } catch (e) {
        return notify(String(e), true)
      }
    }
    setView('doc')
    setAsked({ text: PRACTICE, ...(at && { on: at }) })
    setPane('assistant')
  }
  const readyHere = (): void => {
    const write = jobHere()
    getReady({ ...resume!, job }, (next) => write(job, next))
  }
  const setJd = (v: string): void => {
    if (resume) return setJob({ ...job, post: v })
    setJdState(v)
    try {
      if (v) jdStore.setItem(jdKey, v)
      else jdStore.removeItem(jdKey)
    } catch {
    }
  }
  const plainResume = useMemo(() => (printed ? resumeText(printed) : texText(tex)), [printed, tex])
  const contact = useMemo(() => (jobDoc ? [jobDoc.data.basics.email, jobDoc.data.basics.phone] : []), [jobDoc])
  keepRules(rulesText({ always: settings?.instructions ?? '', here: resume?.instructions ?? '', memory: settings?.memory ?? [] }), contact, streetOf(jobDoc?.data.basics.location ?? ''))
  const aiResume = useMemo(() => (printed ? aiText(printed.data) : redactContacts(plainResume, contact).text), [printed, plainResume, contact])
  useEffect(() => setLayout(null), [doc?.key])

  const dismissToast = (t: { msg: string } | null): void => {
    setToast((cur) => (cur && (t === null || cur === t) ? { ...cur, leaving: true } : cur))
    window.setTimeout(() => setToast((cur) => (cur?.leaving ? null : cur)), 180)
  }
  const runSafe = (fn: () => unknown): void =>
    void Promise.resolve()
      .then(fn)
      .catch((e) => String(e) !== 'Error: cancelled' && notifyRef.current(String(e), true))
  const notifyRef = useRef<(m: string, e?: boolean) => void>(() => {})
  const notify = useCallback((msg: string, how: boolean | 'hint' = false, action?: Answer) => {
    const t: Toast = { msg: oneStop(msg).replace(/(\p{L})'(?=\p{L})/gu, '$1’'), kind: how === true ? 'error' : how || 'done', action }
    setToast(t)
    // Long enough to be read.
    if (how !== true) window.setTimeout(() => dismissToast(t), Math.max(action ? 7000 : 3500, msg.length * 65))
  }, [])
  notifyRef.current = notify
  useEffect(() => {
    const on = (e: Event): void => notify((e as CustomEvent<string>).detail, true)
    window.addEventListener('rb-error', on)
    return () => window.removeEventListener('rb-error', on)
  }, [notify])
  useEffect(() => {
    try {
      localStorage.setItem('rb-sidebar', sidebar ? '1' : '0')
    } catch {
    }
  }, [sidebar])
  useEffect(() => {
    try {
      localStorage.setItem('rb-review-tab', reviewTab)
    } catch {
    }
  }, [reviewTab])

  const history = useRef(new History<ResumeDoc>())
  const resumeRef = useRef(resume)
  resumeRef.current = resume
  const editResume = useCallback((r: ResumeDoc, step = false) => {
    if (resumeRef.current) history.current.push(resumeRef.current, Date.now(), step)
    // For whoever goes on from it before the next render.
    resumeRef.current = r
    setResume(r)
    // An offer to undo is about the change just before it; the next edit ends it.
    setToast((t) => (t?.action?.label === 'Undo' ? null : t))
  }, [])
  // What is typed in one box and in the next are two steps, however quickly one follows the other.
  useEffect(() => {
    const cut = (): void => history.current.cut()
    document.addEventListener('focusin', cut)
    window.addEventListener('rb-step', cut)
    return () => (document.removeEventListener('focusin', cut), window.removeEventListener('rb-step', cut))
  }, [])
  /** `quiet` is for a step from a window in front: what changes behind it isn't gone to. */
  const stepHistory = useCallback((dir: 'undo' | 'redo', quiet = false) => {
    const cur = resumeRef.current
    if (!cur) return false
    const r = dir === 'undo' ? history.current.undo(cur) : history.current.redo(cur)
    if (!r) return false
    // Undo is for what you wrote; where the application stands stays as it is.
    const { job: _then, ...rest } = r
    const back: ResumeDoc = cur.job ? { ...rest, job: cur.job } : rest
    setToast((t) => (t?.action?.label === 'Undo' ? null : t))
    if (quiet) return (setResume(back), true)
    // The letter and the resume each have their own page: go to the one that changes.
    const page = ({ letter: _letter, job: _job, ...r }: ResumeDoc): string => JSON.stringify(r)
    flushSync(() => setPane((p) => (page(cur) === page(back) ? 'letter' : p === 'letter' ? 'write' : p)))
    const form = document.querySelector('[data-form]:not([hidden] *)')
    keepCaret(form ?? document, () => flushSync(() => setResume(back)))
    // Nothing was retyped when a job or section only went back to its place: show where that is.
    const went = form && movedPlace(cur.data, back.data)
    if (!went) return true
    const card = form.querySelector(`[data-at="${CSS.escape(went)}"]`)?.closest('[data-item], [data-section]')
    if (card?.contains(document.activeElement)) document.activeElement!.scrollIntoView({ block: 'nearest' })
    else window.dispatchEvent(new CustomEvent<RevealTarget>('rb-reveal-field', { detail: { at: went } }))
    return true
  }, [])
  const undoable = useCallback((msg: string) => notify(msg, false, { label: 'Undo', run: () => void stepHistory('undo') }), [notify, stepHistory])
  /** ⌘Z right after something outside the form, a file deleted or moved, is for that: the message about it has the way back. */
  const takeBack = (): boolean => {
    const offer = toastRef.current?.action
    if (offer?.label !== 'Undo') return false
    dismissToast(null)
    offer.run()
    return true
  }
  const offerUndo = useCallback((what: string) => undoable(`Deleted “${what.length > 40 ? `${what.slice(0, 40)}…` : what}”.`), [undoable])
  const onReplaced = useCallback((n: number) => (n ? undoable(`Replaced ${n === 1 ? 'one place' : `${n} places`}.`) : notify('Nothing to replace: it already reads that way.', 'hint')), [undoable, notify])
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (!cmd(e) || e.key.toLowerCase() !== 'z') return
      const t = e.target as HTMLElement | null
      if (!e.shiftKey && compareUndo.current) return (e.preventDefault(), compareUndo.current())
      // A menu has nothing of its own to undo, but what it was just used for may have.
      if (!e.shiftKey && t?.tagName === 'SELECT' && !dialogRef.current && takeBack()) return e.preventDefault()
      if (ownUndo(t) || t?.closest('.cm-editor') || dialogRef.current) return
      if (!e.shiftKey && takeBack()) return e.preventDefault()
      if (!resumeRef.current || !resumeInSight()) return
      e.preventDefault()
      stepHistory(e.shiftKey ? 'redo' : 'undo')
    }
    // WebKit keeps one undo for the whole window. With nothing left to undo in the box you are in, it
    // goes on to what was typed in another one, even behind a dialog.
    const elsewhere = (e: InputEvent): void => {
      if (/^history/.test(e.inputType) && e.target !== document.activeElement) e.preventDefault()
    }
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('beforeinput', elsewhere, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('beforeinput', elsewhere, true)
    }
  }, [stepHistory])
  /** Nothing changes behind a dialog or the list of applications. */
  const resumeInSight = (): boolean => !dialogRef.current && at.current.view === 'doc'
  /** Shows the form and goes to a field in it. */
  const reveal = (target: RevealTarget): void => {
    flushSync(() => {
      setView('doc')
      setPane('write')
    })
    window.dispatchEvent(new CustomEvent<RevealTarget>('rb-reveal-field', { detail: target }))
  }

  /** What the open file held when it was last read or saved here; null when that isn't known. */
  const diskRef = useRef<string | null>(null)
  /** The next save starts a version of its own in the history. */
  const freshVersion = useRef(false)
  const loadForm = useCallback((r: ResumeDoc, path: string | null) => {
    history.current.clear()
    diskRef.current = null
    freshVersion.current = false
    setView('doc')
    setDoc({ key: crypto.randomUUID(), path, mode: 'form' })
    setResume(r)
    setTex('')
    setFormBackup(null)
    setSaved(JSON.stringify(r))
  }, [])

  const loadTex = useCallback((content: string, path: string | null) => {
    diskRef.current = null
    freshVersion.current = false
    setView('doc')
    // Letters go with form resumes.
    setPane((p) => (p === 'letter' ? 'write' : p))
    setDoc({ key: crypto.randomUUID(), path, mode: 'latex' })
    setResume(null)
    setTex(content)
    setFormBackup(null)
    setSaved(content)
  }, [])

  const closeRef = useRef<() => void>(() => {})
  const texAsking = useRef<string | null>(null)
  /** The text that was turned down without a question. Once it is another, by a key or by taking a change back, the question is due again. */
  const texRefused = useRef<string | null>(null)
  useEffect(() => {
    if (texRefused.current === null || texRefused.current === tex) return
    texRefused.current = null
    setTexTurn((n) => n + 1)
  }, [tex])
  useEffect(() => {
    if (!WIN || doc?.mode !== 'latex' || texOk.has(doc.key)) return
    const { key, path } = doc
    const text = texRef.current
    const yes = (): void => setTexOk((ok) => new Set(ok).add(key))
    // One question at a time for one document.
    if (texAsking.current === key) return
    texAsking.current = key
    // The yes is for this text and no other: if it has changed by the time the answer is in, the question comes again.
    const same = (): boolean => docKeyRef.current === key && texRef.current === text
    const again = (): void => setTexTurn((n) => n + 1)
    void (async () => {
      const why = texWhy.current?.key === key ? texWhy.current : null
      // Nothing with a null character in it is LaTeX anyone wrote.
      if (text.includes('\0')) return ((texRefused.current = text), notify('This LaTeX holds a character that can’t be shown, so it isn’t drawn.', true))
      if (await texTrusted(path, text)) {
        if (!same()) return again()
        // The text is one its owner said yes to: whatever was changed in between is gone again.
        if (path) await trustTex(path, text)
        if (!same()) return again()
        if (why && texWhy.current === why) texWhy.current = null
        return yes()
      }
      const name = path ? `“${basename(path)}”` : 'this LaTeX'
      const risk = 'LaTeX can read other files on this PC and put their text on the page.'
      let ok: boolean
      if (why) {
        await doubt(text, why.who)
        // All of the change is shown before the yes, a part at a time.
        const parts = changeParts(why.before, text)
        if (!parts) return ((texRefused.current = text), notify(`${why.who} changed more of ${name} than can be shown, so it isn’t drawn. Take the change back to see the page again.`, true))
        ok = true
        for (let i = 0; ok && i < parts.length; i++) {
          const last = i === parts.length - 1
          const part = parts.length > 1 ? ` (part ${i + 1} of ${parts.length})` : ''
          ok = await confirm(`${why.who} changed ${name}. Draw it?${part}\n\n${risk} Say yes only if the change below is what you asked for.\n\n${parts[i]}`, last ? 'Draw it' : 'Next part', false, 'Close it')
          if (docKeyRef.current !== key) return
        }
      } else {
        const by = await doubted(path, text)
        const since = by ? `${by} changed this LaTeX and got no yes for it, and that change can’t be shown here. Read the file before you say yes.\n\n` : ''
        ok = await confirm(`Draw ${name}?\n\n${since}${risk} Say yes only if you wrote it, or trust who did.`, 'Draw it', false, 'Close it')
      }
      if (docKeyRef.current !== key) return
      if (!ok) return closeRef.current()
      if (!same()) return again()
      if (path) await trustTex(path, text)
      if (!same()) return again()
      if (why && texWhy.current === why) texWhy.current = null
      yes()
    })().finally(() => {
      if (texAsking.current === key) texAsking.current = null
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc?.key, texOk, texTurn])
  // What its owner has written since, and saved, is theirs too.
  useEffect(() => {
    // Only what is in the editor now, which may be drawn: a save from before a change was taken back is not that.
    if (WIN && doc?.mode === 'latex' && doc.path && texOk.has(doc.key) && saved === texRef.current) void trustTex(doc.path, saved)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved, doc?.path, texOk])

  /** Nothing open: the start screen. */
  const closeDoc = (): void => {
    history.current.clear()
    diskRef.current = null
    setDoc(null)
    setResume(null)
    setTex('')
    setFormBackup(null)
    setSaved('')
  }
  closeRef.current = closeDoc

  const docKeyRef = useRef<string | undefined>(undefined)
  docKeyRef.current = doc?.key
  const savedPaths = useRef(new Set<string>())
  /** The last save whose PDF, kept beside the file, hasn't been written yet. */
  const owedPdf = useRef<{ key: string; path: string; source: string } | null>(null)
  const [owes, setOwes] = useState(false)
  const lossy = useRef(new Map<string, string[]>())
  const loadFile = useCallback(
    (f: OpenedFile): boolean => {
      if (f.path.endsWith('.resume')) {
        const r = parseResume(f.content, Object.keys(renderers))
        if (!r) return (notify(`${basename(f.path)} is not a valid resume file.`, true), false)
        loadForm(r, f.path)
        const lost = resumeLosses(f.content, Object.keys(renderers))
        if (lost.length) {
          lossy.current.set(f.path, lost)
          notify(`${basename(f.path)} has content this app can’t keep: ${lost.join('; ')}. Autosave is off for it. Use Save As to keep the original.`, true)
        } else lossy.current.delete(f.path)
      } else loadTex(f.content, f.path)
      diskRef.current = f.content
      return true
    },
    [loadForm, loadTex, notify]
  )

  const autosave = settings?.autosave ?? true
  /** A new resume, with a folder open for it to be saved in. */
  const files = autosave && doc?.mode === 'form' && !doc.path && !doc.loose && !!ws && !ws.missing
  const filing = useRef<Promise<string | null> | null>(null)
  /** Files made before there was a name to call them by. */
  const unnamed = useRef(new Set<string>())
  /** Gives a new resume its file in the open folder. From then on it saves itself. */
  const fileIt = (): Promise<string | null> => {
    if (!files || !resume) return Promise.resolve(null)
    const content = fileText(resume)
    const called = resumeFileName(resume.data.basics.name)
    return (filing.current ??= wsOp('new-resume', '', { name: called ?? 'Untitled resume', content })
      .then((rel) => {
        const path = rel && absOf(rel)
        if (path && !called) unnamed.current.add(path)
        if (docKeyRef.current !== doc.key) return path
        // A folder that can't be written to is said once. After that it's up to the Save button.
        if (!path) return (setDoc((d) => d && { ...d, loose: true }), null)
        savedPaths.current.add(path)
        diskRef.current = content
        owePdf(path)
        for (const a of abouts.current) if (a.key === doc.key) a.path = path
        // At once, for whoever asks next whether something is left to save.
        flushSync(() => {
          setDoc((d) => d && { ...d, path })
          setSaved(snapshot)
        })
        return path
      })
      .finally(() => (filing.current = null)))
  }
  /** A resume that comes from elsewhere: it gets a file in the open folder at once. Without a folder it is left to be saved. */
  const takeIn = async (made: ResumeDoc, called: string): Promise<boolean> => {
    const content = fileText(made)
    const rel = autosave && ws && !ws.missing ? await wsOp('new-resume', '', { name: called, content }) : null
    loadForm(made, rel ? absOf(rel) : null)
    if (rel) diskRef.current = content
    else setSaved('')
    return !!rel
  }
  /** Dragged out of an email, a file lies where macOS clears up after some days. */
  const takeFromMail = async (f: OpenedFile): Promise<void> => {
    const known = Object.keys(renderers)
    const made = f.path.endsWith('.resume') ? parseResume(f.content, known) : null
    if (!made) {
      if (f.path.endsWith('.resume')) return notify(`${basename(f.path)} is not a valid resume file.`, true)
      loadTex(f.content, null)
      setSaved('')
      return notify('This is a copy of the file in your email. Save it to keep it.', 'hint')
    }
    const kept = await takeIn(made, stem(f.path))
    const lost = resumeLosses(f.content, known)
    if (lost.length) notify(`${basename(f.path)} has content this app can’t keep: ${lost.join('; ')}. The file in your email still has it.`, true)
    else notify(kept ? `Put a copy of “${stem(f.path)}” in your folder.` : 'This is a copy of the file in your email. Save it to keep it.', kept ? undefined : 'hint')
  }
  /** Puts what is typed in its file, which a new resume gets first. False where that takes a question. */
  const settle = async (): Promise<boolean> => {
    if (files) await fileIt()
    // What was typed while the file was being made isn't in it yet.
    const { path, dirty } = diskState.current
    if (!dirty) return true
    if (!path || !autosave || lossy.current.has(path)) return false
    return Promise.resolve(actions.current.save()).then(() => true, () => false)
  }
  /** True once it is safe to open something else. Edits autosave hasn't got to yet are saved first, as when quitting. */
  const confirmDiscard = async (): Promise<boolean> => {
    if (dirty && !(await settle()) && !(await saveOrDrop('Your changes will be lost if you don’t save them.'))) return false
    return keepForm()
  }
  /** A form that never got a file, with things in it that its LaTeX doesn't have. */
  const formOnly = doc?.mode === 'latex' && formBackup && !formBackup.path && beyondPage(formBackup.resume) ? formBackup.resume : null
  /** Asks what is to become of that. False: nothing yet. */
  const keepForm = async (): Promise<boolean> => {
    if (!formOnly) return true
    const answer = await askToSave(`Save the form too?\n\nThe LaTeX file has only the page. ${beyondPage(formOnly)} would be lost.`)
    if (answer !== 'save') return answer === 'drop'
    return !!(await window.api.saveFileAs(fileText(formOnly), 'resume', name, folder).catch((e) => (notify(String(e), true), null)))
  }
  /** Asks what is to become of unsaved changes. Null: nothing yet, the resume stays open. */
  const saveOrDrop = async (otherwise: string): Promise<'saved' | 'dropped' | null> => {
    const answer = await askToSave(`Save the changes to “${name}”?\n\n${otherwise}`)
    if (answer !== 'save') return answer === 'drop' ? 'dropped' : null
    await Promise.resolve(actions.current.save()).catch(() => {})
    return diskRef.current === diskState.current.mine ? 'saved' : null
  }

  const startBlank = async (template = resume?.template ?? 'classic'): Promise<void> => {
    if (!(await confirmDiscard())) return
    setDialog(null)
    const fresh = withTemplate({ ...newResume(template, settings?.paper), data: blankData() }, template)
    loadForm(fresh, null)
    reveal({ at: 'basics.name' })
  }
  const startFrom = async (template: string, empty = false): Promise<void> => {
    if (empty) return startBlank(template)
    if (!(await confirmDiscard())) return
    setDialog(null)
    setPane('write')
    loadForm(newResume(template, settings?.paper), null)
  }

  const person = (resume ?? formBackup?.resume)?.data.basics.name
  const madeFrom = doc?.mode === 'latex' ? formBackup?.path : null
  const name = doc?.path || madeFrom ? stem((doc?.path || madeFrom)!) : (resumeFileName(person ?? '') ?? 'Resume')

  const wordsOf = async (file: ImportFile): Promise<Read> => {
    if ('text' in file) return { text: file.kind === 'json' ? file.text : fromLinkedInPage(wordHeadings(file.text, file.looks)), pictured: false }
    const reading: Toast = { kind: 'busy', msg: 'Reading the words off the picture. The first time, macOS needs a minute or two to get ready.' }
    const bytes = 'bytes' in file ? file.bytes : Uint8Array.from(atob(file.base64), (c) => c.charCodeAt(0))
    return (file.kind === 'pdf' ? pdfText : pictureText)(bytes, () => setToast(reading)).finally(() => dismissToast(reading))
  }
  const noWords = (file: ImportFile): void => notify(`No words could be made out in ${file.name}.`, true)
  /** For a picture pasted into `box`: its words land there, wherever somebody is by the time they are read. */
  const pasteInto = (box: HTMLTextAreaElement): ((files: ImportFile[]) => Promise<void>) => {
    const [write, was, key, called] = [jobHere(), job, doc?.key, name]
    const [own, inJob] = [!!box.closest('[role=dialog]'), !!resume && !!doc?.path && box.dataset.testid === 'jd-input']
    const [before, after] = [box.value.slice(0, box.selectionStart), box.value.slice(box.selectionEnd)]
    return async (files) => {
      const words: string[] = []
      for (const file of files) {
        const text = unmarked((await wordsOf(file)).text).trim()
        if (text) words.push(withoutPhone(text))
        else noWords(file)
      }
      if (!words.length) return
      if (box.isConnected && (own || docKeyRef.current === key)) {
        typeInto(box, words.join('\n'))
        // Over another post, it is told what that changed.
        if (box.closest('[hidden]') && !before.trim() && !after.trim()) notify(inJob ? 'The post is read, and in Job match.' : 'The picture is read. Its words are where you pasted it.')
        return
      }
      // That window was closed: they don't want it any more.
      if (own) return
      if (!inJob) return notify('The picture was read after you left. Paste it there again.', 'hint')
      const post = justPost([before, ...words, after].filter((t) => t.trim()).join('\n'))
      // A resume that is for no job stays so.
      const compared = { ...was, post }
      write(was, isApplication(was) ? withPost(was, was, { post }, resume?.page?.paper === 'a4') : compared)
      notify(`The post is read, and in Job match of “${called}”.`)
    }
  }
  const pasteRef = useRef(pasteInto)
  pasteRef.current = pasteInto
  const beginImport = async (file: ImportFile, isPost = dialogRef.current === 'application'): Promise<void> => {
    const said = await wordsOf(file)
    if (!said.text.trim()) return noWords(file)
    const asResume = (): void => {
      setImporting({ file, ...said })
      setDialog('import')
    }
    if (!isPost && (file.kind === 'json' || !isJobPost(said.text))) return asResume()
    const post = unmarked(said.text)
    if (!window.dispatchEvent(new CustomEvent(POST_FILE, { cancelable: true, detail: post }))) return
    const reads = `${file.name} reads like a job post.`
    const other = { label: 'It’s a resume', run: asResume }
    if (!resume && !onlyResumes.length) return notify(`${reads} Write or import your resume first, then apply with a copy of it.`, 'hint', other)
    await startApplication('', justPost(post))
    notify(reads, 'hint', other)
  }
  const importRef = useRef(beginImport)
  importRef.current = beginImport
  /** Double-click in the PDF: jump to the LaTeX line or form field that printed it. */
  const locate = async (click: PdfClick): Promise<void> => {
    if (!doc || !pdfSource) return
    const key = doc.key
    const map = await window.api.synctex(key).then((t) => (t ? parseSynctex(t) : null)).catch(() => null)
    if (docKeyRef.current !== key) return
    const lines = pdfSource.split('\n')
    const candidates = map ? linesAt(map, click.page, click.x, click.y) : []
    if (doc.mode === 'latex') {
      const line = textLine(lines, candidates, click.clicked)
      if (line) {
        flushSync(() => setPane('write'))
        editor.current?.goToLine(line, true)
      }
    } else if (printed) {
      const field = formTextAt(printed.data, lines, candidates, click.clicked)
      if (field) reveal(field)
      else notify('That part of the page comes from the template, not a form field.', 'hint')
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      // ⌘R was Review's key once.
      const to = ({ 1: 'write', 2: 'design', 3: 'review', r: 'review', 4: 'letter', 5: 'assistant' } as const)[e.key as '1' | '2' | '3' | 'r' | '4' | '5']
      if ((to === 'letter' && !resumeRef.current) || (to === 'assistant' && aiOff(settingsRef.current))) return
      if (!to || !cmd(e) || e.shiftKey || e.altKey || notCmd(e) || !docKeyRef.current || dialogRef.current) return
      e.preventDefault()
      setView('doc')
      setPane(to)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  useEffect(() => {
    // The Mac's menu for text belongs in text boxes and on words picked out. Anywhere else it is the
    // web view's own, which offers to reload the page.
    const on = (e: MouseEvent): void => {
      const el = e.target as HTMLElement
      const picked = window.getSelection()
      if (!el.closest('textarea, .cm-content, input:not([type=checkbox], [type=radio])') && !(picked && !picked.isCollapsed && picked.containsNode(el, true))) e.preventDefault()
    }
    window.addEventListener('contextmenu', on)
    return () => window.removeEventListener('contextmenu', on)
  }, [])
  const undoFrom = (dir: 'undo' | 'redo'): void => {
    const el = document.activeElement as HTMLElement | null
    if (dir === 'undo' && compareUndo.current) return compareUndo.current()
    if (el?.closest('.cm-editor')) editor.current?.step(dir)
    else if (dir === 'undo' && el?.tagName === 'SELECT' && !dialogRef.current && takeBack()) return
    else if (ownUndo(el)) document.execCommand(dir)
    else if (dir === 'undo' && !dialogRef.current && takeBack()) return
    else if (resume && resumeInSight()) stepHistory(dir)
  }
  /** `first` is the file to begin with. */
  const openCompare = (how: CompareWith, first?: string): void => {
    if (!doc) return notify('Open a resume first.', 'hint')
    setCompareWith({ how, first })
    setDialog('compare')
  }
  /** Find works in what you are writing; with nothing open there is the list of commands and files. */
  const find = (how: FindStep): void => {
    if (dialogRef.current) return
    const filter = view === 'applications' ? document.querySelector<HTMLInputElement>('[data-testid="applications"] input[type="search"]') : null
    if (filter) return filter.select()
    if (!doc || view !== 'doc') return how === 'open' ? setDialog('palette') : undefined
    if (pane !== 'letter') flushSync(() => setPane(letterOn ? 'letter' : 'write'))
    if (doc.mode === 'latex') editor.current?.find(how)
    else window.dispatchEvent(new CustomEvent<FindStep>('rb-find', { detail: how }))
  }
  const format = (mark: FormatMark): void => {
    const el = document.activeElement
    if (el instanceof HTMLTextAreaElement && el.closest('[data-form]') && !('plain' in el.dataset)) el.dispatchEvent(new CustomEvent('rb-format', { detail: mark }))
    else notify('Click into a bullet or paragraph first, then format it.', 'hint')
  }

  type Box = HTMLInputElement | HTMLTextAreaElement
  const boxes = (): Box[] => [...document.querySelectorAll<Box>('[data-form] input.field, [data-form] textarea.field, [data-form] input.title-field')].filter((b) => !b.closest('[hidden]'))
  /** The source line that prints a field. The same words can sit in two (a headline that is also the
   *  current title): the field's place among them picks the copy. `sure` when no other text could be meant. */
  const lineOf = (el: Box, lines: string[]): { line: number | null; sure: boolean } => {
    const text = el.value.trim()
    const same = boxes().filter((f) => f.value.trim() === text)
    const copies = text && printed ? linesPrinting(printed.data, lines, el.value) : []
    return { line: copies[Math.max(0, same.indexOf(el))] ?? copies[0] ?? null, sure: copies.length === same.length || text.split(/\s+/).length > 3 }
  }
  const spotOf = async (lines: string[], line: number, field: string): Promise<ReturnType<typeof placeLine>> => {
    const map = await window.api.synctex(doc!.key).then((t) => (t ? parseSynctex(t) : null)).catch(() => null)
    const runs = preview.current?.runs() ?? []
    const found = placeLine(map, runs, lines, line)
    return found && field ? narrowSpot(found, runs, field) : found
  }
  /** Scrolls the PDF to the field being written in, when it is out of view. One whose place isn't plain
   *  (a one-word title that a bullet also uses, a new empty bullet) goes by the fields around it. */
  const follow = useRef(async () => {})
  follow.current = async () => {
    const el = boxes().find((b) => b === document.activeElement)
    if (!el || !doc || !pdfSource || letterOn) return
    const lines = pdfSource.split('\n')
    const near = el.closest('[data-entry], [data-anchor]')
    for (const f of [el, ...boxes().filter((b) => near?.contains(b))]) {
      const { line, sure } = lineOf(f, lines)
      if (!line || !sure) continue
      const spot = await spotOf(lines, line, f.value)
      if (spot && document.activeElement === el) preview.current?.follow(spot)
      return
    }
  }
  useEffect(() => void (layout && follow.current()), [layout])
  useEffect(() => {
    let t = 0
    const on = (): void => {
      window.clearTimeout(t)
      t = window.setTimeout(() => void follow.current(), 150)
    }
    window.addEventListener('focusin', on)
    return () => {
      window.clearTimeout(t)
      window.removeEventListener('focusin', on)
    }
  }, [])

  const exportLetter = async (kind: 'pdf' | 'docx' | 'tex'): Promise<void> => {
    if (!resume?.letter || !letterKey) return
    if (!(await letterReady())) return
    if (kind === 'pdf' && !(await drawnNow(letterPdf.finish))) return
    const input = kind === 'pdf' ? { docId: letterKey } : kind === 'tex' ? { text: letterTex } : { bytes: await (await import('./lib/docx')).letterToDocx(resume) }
    const p = await window.api.exportFile(kind, input, sentAs('Cover Letter'), folder)
    exported(p)
  }
  /** The letter and then the resume, for a form that takes one file. */
  const exportBoth = async (): Promise<void> => {
    if (!doc || !printed?.letter || !(await letterReady()) || !(await resumeReady()) || !(await drawnNow(finishPdf))) return
    const letter = `${doc.key}-letter`
    // Away from its page the letter hasn't been drawn, or is as old as the last visit there.
    if (letterOn ? !(await drawnNow(letterPdf.finish)) : (await window.api.compile(letter, renderLetter(printed))).status !== 'ok') return
    exported(await window.api.exportFile('pdf', { docId: letter, then: doc.key }, sentAs('Cover Letter and Resume'), folder))
  }
  /** Somebody is named under "References", which the resume may leave out until an employer asks. */
  const named = useMemo(() => !!resume && refereesOf(resume.data).length > 0, [resume])
  /** Those people on a page of their own, in the design of the resume. */
  const exportReferences = async (): Promise<void> => {
    const page = resume && renderReferences(resume)
    if (!doc || !page) return
    const id = `${doc.key}-references`
    const { status } = await window.api.compile(id, page)
    // Pressed twice: the second one is at it.
    if (status === 'cancelled') return
    if (status !== 'ok') return notify('The page with your references couldn’t be made. Look for unusual characters in that section.', true)
    exported(await window.api.exportFile('pdf', { docId: id }, sentAs('References'), folder))
  }
  /** To the first of them, or to a line for them in a section the resume leaves out. */
  const addReferences = (): void => {
    if (!resume) return
    const there = resume.data.sections.find((s) => /^\W*(?:[\p{L}&]+ ){0,3}(?:references?|referees?)\b/iu.test(s.title))
    const s = there ?? { id: newId(), kind: 'list' as const, title: 'References', hidden: true, items: [{ id: newId(), text: '' }] }
    if (!there) editResume({ ...resume, data: { ...resume.data, sections: [...resume.data.sections, s] } }, true)
    reveal({ at: s.kind === 'list' ? bulletPlace(s.id, 0) : place(s.id, 'title') })
  }
  /** What does what a post asks for, where the app can. */
  const meets = (d: Demand): Does[] => {
    const letter: Does = { label: resume?.letter ? 'Go to the letter' : 'Write the letter', run: openLetter }
    const does: Record<Help, Does> = {
      letter,
      references: named ? { label: 'Export your references', run: () => runSafe(exportReferences) } : { label: 'Add your references', run: addReferences },
      'one file': finished ? { label: 'Export both in one PDF', run: () => runSafe(exportBoth) } : letter,
      word: { label: 'Export as Word', run: () => actions.current['export-docx']() },
      'letter in word': finished ? { label: 'Export the letter as Word', run: () => runSafe(() => exportLetter('docx')) } : letter
    }
    return helpWith(d).map((h) => does[h])
  }
  /** What a file is called that goes to someone: after the person, and the company it was made for. */
  const sentAs = (what: 'Resume' | 'Cover Letter' | 'Cover Letter and Resume' | 'References'): string => {
    const who = resumeFileName(person ?? '')?.replace(/Resume$/, what)
    return who ? [who, applicationName(job.company, '')].filter(Boolean).join(' – ') : what === 'Resume' ? name : `${name} – ${what}`
  }
  /** Where a save window starts: beside the resume, or in the open folder. */
  const folder = doc?.path ? doc.path.slice(0, doc.path.lastIndexOf('/')) : ws && !ws.missing ? ws.root : undefined
  /** Says where a file went, and shows it there. */
  const exported = (p: string | null, msg = `Exported ${basename(p ?? '')}.`): void => {
    if (p) notify(msg, false, { label: 'Show in Finder', run: () => runSafe(() => window.api.revealFile(p)) })
  }
  /** Waits until the PDF shows the last edit. False when there is none to use, or an older one isn't wanted. */
  const drawnNow = async (finish: typeof finishPdf, verb: 'Export' | 'Print' | 'Share' = 'Export'): Promise<boolean> => {
    const key = docKeyRef.current
    const made = await finish()
    if (docKeyRef.current !== key) return false
    if (made === 'none') notify(`Nothing to ${verb.toLowerCase()} yet. Fix the errors so it compiles first.`, 'hint')
    return made === 'latest' || (made === 'older' && (await confirm(`The latest changes have errors.\n\n${verb} the last version that compiled?`, verb, true)))
  }
  /** Gives the page on screen, resume or letter, to the Mac once it is drawn. */
  const handOver = async (verb: 'Print' | 'Share', give: (docId: string) => Promise<void>): Promise<void> => {
    const id = letterOn ? letterKey : doc?.key
    if (!id || view !== 'doc' || !(await (letterOn ? letterReady() : resumeReady()))) return
    if (await drawnNow(letterOn ? letterPdf.finish : finishPdf, verb)) await give(id)
  }
  /** Asks before a resume goes out with something still to be filled in, or with the name of another employer, and goes there if
   *  that isn't meant to be. */
  const resumeReady = async (): Promise<boolean> => {
    const gaps = doc?.mode === 'form' ? contentList.find((c) => c.id === 'gaps') : undefined
    if (!gaps || (await confirm(`The resume still has ${gaps.at!.length === 1 && gaps.title.startsWith('1 ') ? 'a gap' : gaps.title.replace(' to fill in', '')} to fill in.\n\n${gaps.detail}`, 'Use it anyway', false, 'Fill in'))) return namesRight()
    reveal({ at: gaps.at![0] })
    return false
  }
  const namesRight = async (): Promise<boolean> => {
    const now = job.company.trim()
    if (!strayHere || !now || isMeant(`resume ${strayHere.company}`)) return true
    const before = former.some((j) => short(j.company) === strayHere.company)
    if (await meansIt(`resume ${strayHere.company}`, `The resume names ${strayHere.company}.\n\n${before ? `This one is for ${now} now` : `That is another application; this one is for ${now}`}.`, 'Show it')) return true
    reveal({ at: strayHere.at })
    return false
  }
  /** What names another company on purpose. That is asked once. */
  const meantIt = useRef(new Set<string>())
  const isMeant = (what: string): boolean => meantIt.current.has(`${docKeyRef.current} ${what}`)
  const meansIt = async (what: string, question: string, no?: string): Promise<boolean> => {
    if (!(await confirm(question, 'Use it anyway', false, no))) return false
    meantIt.current.add(`${docKeyRef.current} ${what}`)
    return true
  }
  const letterReady = async (): Promise<boolean> => {
    const gaps = resume?.letter ? gapsIn(resume.letter) : []
    if (gaps.length && !(await confirm(`The letter still has ${gaps.length === 1 ? 'a gap' : `${gaps.length} gaps`} to fill in.\n\n${gaps.slice(0, 3).join('\n')}`, 'Use it anyway'))) return false
    if (!slip || isMeant(slip.says)) return true
    const now = (slip.about === 'role' ? job.role : job.company).trim()
    return meansIt(slip.says, `The letter ${slip.says}.\n\n${slip.before ? `This one is for ${now || 'another company'} now` : `That is another application${now ? `; this one is for ${now}` : ''}`}.`)
  }
  /** The application as an email, or in a WhatsApp chat, for employers who ask for that; or the resume to somebody who works
   *  there. */
  const applyBy = async (kind: 'apply' | 'chat' | 'referral'): Promise<void> => {
    if (!resume) return notify('This needs a resume made with the form.', 'hint')
    if (!(await resumeReady()) || (kind === 'apply' && isFinished(resume.letter) && !(await letterReady()))) return
    setNote({ kind, doc: withoutFormer({ ...resume, job }, formerNow.current), on: doc?.key, sent: () => undefined })
    setDialog('note')
  }
  // With another one open, that window would send the wrong PDF. What was typed in it is kept.
  useEffect(() => {
    if (note?.on && note.on !== doc?.key) (setNote(null), setDialog((d) => (d === 'note' ? null : d)))
  }, [doc?.key])
  const applyByMail = (): Promise<void> => applyBy('apply')
  const askSent = (told: string): void =>
    setToast({ msg: `${told} Did you send ${job.company.trim() ? `your application to ${job.company.trim()}` : 'it'}?`.trim(), kind: 'hint', action: { label: 'Mark as sent', run: markSent }, other: { label: 'Not yet', run: () => undefined } })
  /** The resume as a Word file, made once for as long as it stays the same: a drag that has begun can't wait for it. */
  const wordMade = useRef<{ of: unknown[]; file: Promise<Uint8Array> } | null>(null)
  const asWord = (): Promise<Uint8Array> => {
    if (!resume) return Promise.reject('This needs a resume made with the form.')
    const of = [resume.data, resume.page, layout?.pages]
    if (!wordMade.current || of.some((x, i) => x !== wordMade.current!.of[i])) {
      const file = import('./lib/docx').then(({ resumeToDocx }) => resumeToDocx(resume.data, resume.page, layout?.pages))
      wordMade.current = { of, file }
      file.catch(() => (wordMade.current = null))
    }
    return wordMade.current.file
  }
  /** The file that goes with it: the PDF, or Word for who asks for that. */
  const attachment = (docId: string, kind: NoteKind): Attachment => {
    const called = sentAs('Resume')
    const give = async (word: boolean, to: (file?: Uint8Array) => Promise<void>): Promise<boolean> => {
      if (!word && !(await drawnNow(finishPdf, 'Share'))) return false
      await to(word ? await asWord() : undefined)
      return true
    }
    const opened = (msg: string): void => (kind !== 'referral' && isApplication(job) && job.status === 'preparing' ? askSent(msg) : notify(msg))
    const what = (word: boolean): string => (word ? 'Word file' : 'PDF')
    return {
      name: called,
      prepare: asWord,
      show: async (word) => void (await give(word, (file) => window.api.showPdf(docId, called, file))),
      drag: async (word) => window.api.dragPdf(docId, called, word ? await asWord() : undefined),
      mail: (word, to, subject, body) =>
        give(word, async (file) => {
          const attached = await window.api.mailPdf(docId, called, to, subject, body, file)
          opened(attached ? `Your email is open, with the ${what(word)} attached.` : `Your email is open. Drag the ${what(word)} from Finder into it.`)
        }),
      chat: (word, to, body) =>
        give(word, async (file) => {
          await window.api.chatPdf(docId, called, to, body, file)
          opened(`Your chat is open. Drag the ${what(word)} from Finder into it.`)
        })
    }
  }
  const copyLetter = async (): Promise<void> => {
    if (!resume?.letter) return notify('This resume has no cover letter yet.', 'hint')
    if (!(await letterReady())) return
    await navigator.clipboard.writeText(letterText(resume))
    notify('Letter copied as plain text.')
  }

  /** What the window for online forms shows: the resume in pieces, and the letter once it is finished. */
  const pieces = (): FormsContent | null => {
    const from = resume ?? formBackup?.resume
    if (!from) return null
    const letter = letterGoes(from.letter) ? letterText(from).trim() : ''
    return {
      key: doc?.key ?? '',
      name,
      job: { company: job.company, role: job.role, post: jd },
      groups: [...formPieces(from.data), ...(letter ? [{ title: 'Cover letter', items: [{ small: [], long: [{ label: 'Cover letter', text: letter }] }] }] : []), ...profilePieces(from.data)],
      text: toPlainText(from.data),
      files: doc && pdf ? [{ docId: doc.key, name: sentAs('Resume') }] : [],
      ...(others.length > 0 && { slips: { others, data: from.data } }),
      ...(aiReady(settings) && { knows: { resume: aiResume, post: jd, company: job.company, role: job.role, rules: rulesNow(), ...heldNow(), ai: howToApply(jd).filter((d) => d.about === 'ai') } })
    }
  }
  const formsOpen = useRef(false)
  const filling = useRef(0)
  /** The letter that window has as a PDF. */
  const letterSent = useRef('')
  /** Written, and not to somebody else: what that window has for another job stays out of it. */
  const letterGoes = (l: Letter | undefined): boolean => isFinished(l) && (!slip || isMeant(slip.says))
  /** Fills that window. The letter goes with it as a PDF too, drawn here as its own page may never have been open. */
  const fillForms = async (open: boolean, first?: string): Promise<void> => {
    const content = pieces()
    if (!content) return
    const run = ++filling.current
    const letter = doc && printed && letterGoes(printed.letter) ? { docId: `${doc.key}-to-send`, name: sentAs('Cover Letter') } : null
    const show = async (how: boolean): Promise<void> => {
      const files = letter && letterSent.current === letter.docId ? [...content.files, letter] : content.files
      formsOpen.current = await window.api.showPieces({ ...content, files, first: how ? first : undefined }, how)
    }
    // The text doesn't wait for the drawing. Until it is done the letter stays as it was.
    await show(open)
    if (!letter) return
    const had = letterSent.current
    const made = await window.api.compile(letter.docId, renderLetter(printed!)).catch(() => null)
    if (run !== filling.current) return
    letterSent.current = made?.status === 'ok' ? letter.docId : ''
    if (letterSent.current !== had) await show(false)
  }
  useEffect(() => {
    if (!formsOpen.current) return
    const t = window.setTimeout(() => void fillForms(false).catch(() => {}), 500)
    return () => window.clearTimeout(t)
  }, [resume, formBackup, name, !!pdf, jd, settings])
  /** Back from filling in a form: the tracker should know if it went out. */
  const formsClosed = useRef((_used: boolean): void => {})
  formsClosed.current = (used) => {
    formsOpen.current = false
    if (used && isApplication(job) && job.status === 'preparing') askSent('')
  }
  useEffect(() => window.api.onFormsClosed((used) => formsClosed.current(used)), [])

  const owePdf = (path: string): void => {
    if (!autosave || !doc) return
    owedPdf.current = { key: doc.key, path, source }
    setOwes(true)
  }
  /** Why the open file can't be saved, until it can. The app tries again after every pause in typing, and says it once. */
  const [stuck, setStuck] = useState('')
  const bySelf = useRef(false)
  useEffect(() => setStuck(''), [doc?.key, doc?.path])
  const actions = useRef({} as Record<MenuCommand, () => Promise<void> | void>)
  Object.assign(actions.current, {
    new: () => setDialog('templates'),
    open: async () => {
      if (!(await confirmDiscard())) return
      const f = await window.api.openFile()
      if (f) loadFile(f)
    },
    'clear-recents': () => setRecents([]),
    'save-as': async () => {
      if (!doc) return
      const kind = doc.mode === 'form' ? 'resume' : 'tex'
      const content = doc.mode === 'form' ? fileText(resume!) : tex
      const key = doc.key
      const p = await window.api.saveFileAs(content, kind, name, folder).catch((e) => (notify(String(e), true), null))
      if (!p || docKeyRef.current !== key) return
      savedPaths.current.add(p)
      diskRef.current = content
      owePdf(p)
      setDoc({ ...doc, path: p })
      setSaved(snapshot)
    },
    save: async () => {
      if (!doc) return
      const told = bySelf.current && stuck
      if (!doc.path) return (await fileIt()) ? undefined : actions.current['save-as']()
      const lost = lossy.current.get(doc.path)
      if (lost) {
        if (!(await confirm(`Saving will overwrite ${basename(doc.path)} and drop: ${lost.join('; ')}.\n\nUse Save As to keep the original file.`, 'Overwrite'))) throw new Error('cancelled')
        lossy.current.delete(doc.path)
      }
      const content = doc.mode === 'form' ? fileText(resume!) : tex
      const { key } = doc
      await inTurn(async () => {
        // Another one was opened while this waited its turn, or it was given another name.
        const { path } = diskState.current
        if (docKeyRef.current !== key || !path) return
        if ((await outside(path, content)) === 'theirs') throw new Error('cancelled')
        if (docKeyRef.current !== key) return
        const was = diskRef.current
        diskRef.current = content
        const write = window.api.saveFile(path, content, freshVersion.current)
        writing.current = write.catch(() => {})
        try {
          await write
        } catch (e) {
          if (docKeyRef.current === key) diskRef.current = was
          if (told !== String(e)) notify(String(e), true, { label: 'Save as…', run: () => void actions.current['save-as']() })
          if (docKeyRef.current === key) setStuck(String(e))
          throw e
        }
        if (docKeyRef.current !== key) return
        if (stuck) dismissToast(null)
        setStuck('')
        freshVersion.current = false
        savedPaths.current.add(path)
        owePdf(path)
        setSaved(snapshot)
      })
    },
    'export-pdf': async () => {
      if (letterOn) return exportLetter('pdf')
      if (!doc || !(await resumeReady()) || !(await drawnNow(finishPdf))) return
      if (doc.path) {
        if (dirty) await actions.current.save()
        const target = doc.path.replace(/\.[^./]+$/, '') + '.pdf'
        let p = await window.api.writePdfBeside(doc.key, doc.path, false, ownPdfs().includes(target)).catch((e) => String(e))
        if (p === 'EXISTS' && (await confirm(`${basename(target)} already exists in this folder.\n\nReplace it with this resume?`, 'Replace'))) {
          p = await window.api.writePdfBeside(doc.key, doc.path, true, false).catch((e) => String(e))
        }
        if (p === 'EXISTS') return
        if (p !== target) return notify(p, true)
        markOwnPdf(target)
        exported(p, `Saved ${basename(p)} next to ${basename(doc.path)}.`)
        return
      }
      exported(await window.api.exportFile('pdf', { docId: doc.key }, sentAs('Resume'), folder))
    },
    'export-pdf-as': async () => {
      if (letterOn) return exportLetter('pdf')
      if (doc && (await resumeReady()) && (await drawnNow(finishPdf))) exported(await window.api.exportFile('pdf', { docId: doc.key }, sentAs('Resume'), folder))
    },
    forms: async () => {
      if (!pieces()) return notify('This needs a resume made with the form.', 'hint')
      if (!(await resumeReady()) || (isFinished(resume?.letter) && !(await letterReady()))) return
      await finishPdf()
      await fillForms(true)
    },
    print: () => handOver('Print', (id) => window.api.printPdf(id, sentAs(letterOn ? 'Cover Letter' : 'Resume'))),
    // What lands in someone's mail is called after the person, not after the file it was made from.
    share: () =>
      handOver('Share', (id) => {
        const called = resumeFileName(person ?? '') ?? name
        const { left, top, width, height } = document.querySelector('header [aria-label="Export"]')!.getBoundingClientRect()
        return window.api.sharePdf(id, letterOn ? `${called.replace(/ Resume$/, '')} Cover Letter` : called, [left, top, width, height])
      }),
    'export-docx': async () => {
      if (letterOn) return exportLetter('docx')
      const data = resume ?? formBackup?.resume
      if (!data) return notify('Word export needs a resume made with the form editor. LaTeX-only documents can be exported as PDF.', 'hint')
      if (doc?.mode === 'latex') notify('Word export uses the form data, not your LaTeX edits.', 'hint')
      if (!(await resumeReady())) return
      const { resumeToDocx } = await import('./lib/docx')
      const p = await window.api.exportFile('docx', { bytes: await resumeToDocx(data.data, data.page, layout?.pages) }, sentAs('Resume'), folder)
      exported(p)
    },
    'export-tex': async () => {
      if (letterOn) return exportLetter('tex')
      const p = await window.api.exportFile('tex', { text: source }, name, folder)
      exported(p)
    },
    ...Object.fromEntries(
      (
        [
          ['html', 'Web page', (d: ResumeDoc) => toWebPage(d.data, hasAccent(d.template) ? d.accent : undefined)],
          ['txt', 'Plain text', (d: ResumeDoc) => toPlainText(d.data)],
          ['md', 'Markdown', (d: ResumeDoc) => toMarkdown(d.data)],
          ['json', 'JSON Resume', (d: ResumeDoc) => `${JSON.stringify(toJsonResume(d.data), null, 2)}\n`]
        ] as const
      ).map(([kind, label, make]) => [
        `export-${kind}`,
        async () => {
          const data = resume ?? formBackup?.resume
          if (!data) return notify(`${label} export needs a resume made with the form.`, 'hint')
          if (!(await resumeReady())) return
          const p = await window.api.exportFile(kind, { text: make(data) }, name, folder)
          exported(p, `Exported ${basename(p ?? '')}${kind === 'html' && leftOut(data.data) ? `, without ${leftOut(data.data)}` : ''}.`)
        }
      ])
    ),
    letter: () => openLetter(),
    assistant: () => (aiOff(settings) ? notify('AI is off. You can turn it on in Settings.', 'hint') : (setView('doc'), setPane('assistant'))),
    versions: () => openCompare('versions'),
    compare: () => openCompare('files'),
    applications: () => setView(view === 'applications' ? 'doc' : 'applications'),
    'new-application': () => runSafe(startApplication),
    fonts: () => setDialog('fonts'),
    settings: () => setDialog('settings'),
    'job-button': () => window.api.jobButton().then(() => notify('The three steps are in your browser.', 'hint')),
    'job-match': () => (view === 'doc' && pane === 'review' && reviewShown === 'job' ? setPane('write') : openReview('job')),
    review: () => (setView('doc'), setPane(pane === 'review' && view === 'doc' ? 'write' : 'review')),
    write: () => (setView('doc'), setPane('write')),
    design: () => (setView('doc'), setPane('design')),
    // From the Edit menu; the keys reach the form before the menu does.
    undo: () => undoFrom('undo'),
    redo: () => undoFrom('redo'),
    find: () => find('open'),
    replace: () => find('replace'),
    'find-next': () => find('next'),
    'find-previous': () => find('previous'),
    bold: () => format('bold'),
    italic: () => format('italic'),
    link: () => format('link'),
    palette: () => setDialog(dialog === 'palette' ? null : 'palette'),
    sidebar: () => setSidebar((v) => !v),
    'zoom-in': () => void window.dispatchEvent(new CustomEvent('rb-zoom', { detail: 1 })),
    'zoom-out': () => void window.dispatchEvent(new CustomEvent('rb-zoom', { detail: -1 })),
    'zoom-reset': () => void window.dispatchEvent(new CustomEvent('rb-zoom', { detail: 0 })),
    'show-in-pdf': async () => {
      if (!doc || !pdf || !pdfSource) return notify('Nothing to show yet. The preview appears once the resume compiles.', 'hint')
      const lines = pdfSource.split('\n')
      const el = doc.mode === 'form' ? boxes().find((b) => b === document.activeElement && b.value.trim()) : undefined
      if (doc.mode === 'form' && !el) return notify('Click into a field first, then choose Show in PDF.', 'hint')
      const line = el ? (lineOf(el, lines).line ?? lineOfText(lines, el.value.trim())) : (editor.current?.cursorLine() ?? null)
      if (!line) return notify('That text isn’t printed in the PDF.', 'hint')
      const found = await spotOf(lines, line, el?.value ?? '')
      if (!found) return notify('Couldn’t find that line in the PDF. Lines that only set layout print nothing.', 'hint')
      preview.current?.show(found)
    },
    'check-updates': async () => {
      try {
        const s = await window.api.update(false)
        if (s.status === 'notConfigured') return notify('Updates aren’t set up in this build yet.', 'hint')
        if (s.status === 'upToDate') return notify(`You’re up to date (version ${s.current}).`)
        if (s.status !== 'available') return
        // Windows puts the new version in by closing this one: nothing unsaved may be open then.
        if (WIN && dirty) return notify(`Version ${s.version} is available. Save your changes first: installing it closes Résumière and opens it again.`, 'hint')
        const closes = WIN ? '\n\nRésumière closes to install it, and opens again.' : ''
        const ok = await confirm(`Version ${s.version} is available.\n\nYou have ${s.current}.${s.notes ? `\n\n${s.notes.slice(0, 600)}` : ''}${closes}`, 'Install update', true)
        if (!ok) return
        if (WIN && dirtyRef.current) return notify('Save your changes first, then install the update.', 'hint')
        setToast({ msg: 'Downloading the update…', kind: 'busy' })
        const done = await window.api.update(true)
        // Windows has it fetched now, and ends the app to put it in. What was typed meanwhile is asked about first.
        if (done.status === 'downloaded') {
          dismissToast(null)
          if (dirtyRef.current) return notify(`Version ${done.version} is ready. Save your changes, then choose Check for Updates again.`, 'hint')
          return void (await window.api.finishUpdate())
        }
        if (done.status === 'installed') setToast({ msg: `Version ${done.version} is installed.`, kind: 'done', action: { label: 'Reopen now', run: () => void quitFlow.current(true) }, other: { label: 'Later', run: () => undefined } })
        else dismissToast(null)
      } catch (e) {
        notify(String(e), true)
      }
    },
    import: async () => {
      try {
        const file = await window.api.pickImportFile()
        if (!file) return
        await beginImport(file)
      } catch (e) {
        notify(String(e), true)
      }
    },
    'toggle-mode': async () => {
      if (!doc) return
      if (doc.mode === 'form' && resume) {
        const ok = await confirm(
          'Switch to LaTeX?\n\nYour resume becomes a LaTeX document you can edit freely. You can switch back to the form, but any LaTeX edits will be lost when you do.',
          'Switch to LaTeX',
          true
        )
        if (!ok) return
        if (dirty && (doc.path || files)) {
          try {
            if (files) await fileIt()
            if (diskState.current.dirty) await actions.current.save()
          } catch {
            return
          }
        }
        const { path = null } = diskState.current
        setPane('write')
        const generated = renderResume(resume)
        setFormBackup({ resume, path, saved: path ? JSON.stringify(resume) : saved, disk: diskRef.current })
        const key = crypto.randomUUID()
        // The app's own LaTeX, made from the form.
        setTexOk((ok) => new Set(ok).add(key))
        setDoc({ key, path: null, mode: 'latex' })
        setResume(null)
        setTex(generated)
        // Edits that were never saved aren't any safer for being LaTeX now.
        setSaved(path || !dirty ? generated : '')
      } else if (doc.mode === 'latex' && formBackup) {
        if (tex !== renderResume(formBackup.resume) && !(await confirm('Switch back to the form?\n\nYour LaTeX edits will be lost.', 'Switch to Form'))) return
        const back = formBackup
        setPane('write')
        setDoc({ key: crypto.randomUUID(), path: back.path, mode: 'form' })
        setResume(back.resume)
        setTex('')
        setFormBackup(null)
        setSaved(back.saved)
        diskRef.current = back.disk ?? null
      }
    }
  })

  // With nothing open, ⌘V imports: a file copied in Finder, a screenshot, or the text of a resume. Where a job post goes,
  // the picture of one is read: many are passed on as that.
  const startShown = useRef(false)
  startShown.current = !doc && view === 'doc'
  useEffect(() => {
    const here = (e: Event): boolean => startShown.current && !dialogRef.current && !ownUndo(e.target as HTMLElement)
    const forPost = (e: Event): boolean => !!(e.target as HTMLElement).closest?.('[data-post]')
    // WebKit only pastes outside a text box, or a picture into one, where this says so.
    const before = (e: Event): void => void ((here(e) || forPost(e)) && e.preventDefault())
    const paste = (e: ClipboardEvent): void => {
      const post = forPost(e)
      if (!(post || here(e)) || !e.clipboardData) return
      const { files, ...data } = { files: [...e.clipboardData.files], html: e.clipboardData.getData('text/html'), text: e.clipboardData.getData('text/plain') }
      // Words go in as they are. With a file comes its name at most.
      if (post && (!files.length || (data.html && textOf(data.html).trim()) || data.text.trim().includes('\n'))) return
      e.preventDefault()
      const put = post ? pasteRef.current(e.target as HTMLTextAreaElement) : ([file]: ImportFile[]): Promise<void> => importRef.current(file)
      runSafe(async () => {
        const read: ImportFile[] = []
        // A long post is often in two pictures.
        for (const path of (await window.api.pasteboardFiles()).filter((p) => IMPORTS.test(p)).slice(0, post ? 9 : 1)) read.push(await window.api.importDropped(path))
        if (!read.length) for (const f of files.filter((f) => f.type.startsWith('image/'))) read.push({ kind: 'image', name: 'Pasted picture', bytes: new Uint8Array(await f.arrayBuffer()) })
        if (read.length) return put(read)
        if (post) return notify('That can’t be read. Paste the text of the post, a picture of it, or its link.', 'hint')
        const text = (data.html && textOf(data.html)) || data.text
        if (text.split(/\s+/).length < 20) return notify('Copy the whole text of a resume first, then paste it here.', 'hint')
        await importRef.current({ kind: 'docx', name: 'Pasted text', text })
      })
    }
    window.addEventListener('beforepaste', before)
    window.addEventListener('paste', paste)
    return () => {
      window.removeEventListener('beforepaste', before)
      window.removeEventListener('paste', paste)
    }
  }, [])
  const recentRef = useRef<(p: string) => unknown>(() => undefined)
  useEffect(() => window.api.onMenuCommand((cmd) => runSafe(() => (cmd.startsWith('recent:') ? recentRef.current(cmd.slice(7)) : actions.current[cmd]?.()))), [])
  const openRef = useRef<(f: OpenedFile) => void>(() => undefined)
  /** Opened from outside while the app was starting, or with a window open in front: it comes after that. */
  const toOpen = useRef<string | null>(null)
  const starting = useRef(true)
  openRef.current = async (f) => {
    if (starting.current || dialogRef.current) {
      toOpen.current = f.path
      // These two hold nothing that somebody wrote, so they make room.
      if (dialogRef.current === 'palette' || dialogRef.current === 'templates') setDialog(null)
      else if (dialogRef.current) notify(`“${stem(f.path)}” opens once you close this.`, 'hint')
      return
    }
    // It is open. What was read may be from before the last edits; what others wrote since is looked at as always.
    if (f.path === diskState.current.path) {
      setView('doc')
      return void diskState.current.outside(f.path, diskState.current.mine).catch(() => {})
    }
    if (await confirmDiscard()) f.temporary ? await takeFromMail(f) : loadFile(f)
  }
  const openWaiting = (): void => {
    const path = toOpen.current
    toOpen.current = null
    if (path) runSafe(async () => openRef.current(await window.api.openPath(path)))
  }
  useEffect(() => {
    if (!dialog && !starting.current) openWaiting()
  }, [dialog])
  useEffect(() => window.api.onOpenRequest((f) => openRef.current(f)), [])
  useEffect(() => window.api.onOpenFailed((why) => notify(why, true)), [])
  /** Not a copy of our own that comes back, nor what the window for fonts or the file list takes by itself. */
  const taken = (paths: string[], x: number, y: number): string | null | undefined => {
    if (!paths.length || dialogRef.current === 'fonts' || paths.every((p) => OWN_COPY.test(p))) return null
    if (document.elementFromPoint(x, y)?.closest('[data-testid="file-tree"]') && !paths.every((p) => UNLISTED.test(p))) return null
    return paths.find((p) => OPENS.test(p)) ?? paths.find((p) => IMPORTS.test(p))
  }
  /** A file held over the window, and what letting go of it does. */
  const [held, setHeld] = useState<{ does: string; what: string } | null>(null)
  useEffect(
    () =>
      window.api.onFileDrag(({ kind, paths, x, y }) => {
        // Files somebody else has yet to write, such as those attached to an email, have no names before they are dropped.
        if (kind === 'over' && !paths.length) return setHeld((h) => (dialogRef.current === 'fonts' ? null : h ?? { does: 'Drop to read it', what: 'A resume, or a job post sent as a file.' }))
        const file = kind === 'over' ? taken(paths, x, y) : null
        const does = file === null ? '' : !file ? 'This can’t be read' : OPENS.test(file) ? 'Drop to open' : dialogRef.current === 'application' ? 'Drop to read the job post' : 'Drop to import'
        setHeld((h) => (!does ? null : h?.does === does ? h : { does, what: file ? basename(file) : 'Try a PDF, a Word file or a photo of a resume.' }))
      }),
    []
  )
  useEffect(
    () =>
      window.api.onDropPaths(async (paths, x, y) => {
        const file = taken(paths, x, y)
        if (file === null) return
        try {
          if (file && OPENS.test(file)) openRef.current(await window.api.openPath(file))
          else if (file) await importRef.current(await window.api.importDropped(file))
          else notify('Drop a .resume or .tex file to open it, or a PDF, Word file or photo of a resume to import it.', 'hint')
        } catch (e) {
          notify(String(e), true)
        }
      }),
    []
  )

  /** A job that “Save to Résumière” sent from the browser. It waits for the start to be over, and for a window somebody writes in. */
  const [sentJob, setSentJob] = useState<(PagePost & { link: string }) | null>(null)
  useEffect(() => window.api.onSentJob(({ link, page }) => (gotJob(), setSentJob({ ...sentPost(page), link: link && jobLink(link) }))), [])
  const sentRef = useRef((_: PagePost & { link: string }): unknown => undefined)
  sentRef.current = async ({ link, ...sent }) => {
    // Its application is open, and only the post is missing. Any website can send one, so it doesn't go in unseen.
    if (resume && isApplication(job) && !job.post?.trim() && sameJob(job.link, link)) {
      const key = doc?.key
      const a4 = resume.page?.paper === 'a4'
      const closes = job.closes || sent.closes || closingDay(sent.post, a4)
      openReview('job')
      const until = closes && closes !== job.closes ? `\n\nThe job closes ${whenIs(closes, a4)}. That is noted as well.` : ''
      if (!(await confirm(`Add this job post to “${name}”?\n\nIt came from your browser and begins: ${quoted(sent.post.replace(/\s+/g, ' '), 300)}${until}`, 'Add It', true)) || docKeyRef.current !== key) return
      return setJob({ ...(resumeRef.current?.job ?? job), post: sent.post, ...(closes && { closes }) })
    }
    return resume || onlyResumes.length ? startApplication(link, sent.post, false, sent) : notify('Write or import your resume first, then apply with a copy of it.', 'hint')
  }
  const busyWith = dialog && !['application', 'palette', 'templates'].includes(dialog)
  useEffect(() => {
    if (!sentJob || !ready) return
    if (busyWith) return notify('A job came in from your browser. It’s next, once you close this.', 'hint')
    setSentJob(null)
    runSafe(() => sentRef.current(sentJob))
  }, [sentJob, ready, busyWith])

  // A link or words from a browser, let go of beside the boxes: the job they are about. Into a box they go by themselves.
  const wordsRef = useRef((_link: string, _text: string): unknown => undefined)
  wordsRef.current = (link, text) => {
    if (link) return resume || onlyResumes.length ? startApplication(link, '', true) : notify('Write or import your resume first, then apply with a copy of it.', 'hint')
    if (text.split(/\s+/).length < 20) return notify('Drop words into a box. A whole job post, or a link to one, can go anywhere.', 'hint')
    return importRef.current({ kind: 'docx', name: 'What you dropped', text })
  }
  useEffect(() => {
    /** The drag began here: words on their way from one box to another. */
    let own = false
    let gone = 0
    const kind = (e: DragEvent): 'link' | 'words' | null => {
      const types = e.dataTransfer?.types ?? []
      if (own || dialogRef.current || types.includes('Files') || (e.target as Element).closest?.('input, textarea, .cm-editor')) return null
      return types.includes('text/uri-list') ? 'link' : types.includes('text/plain') ? 'words' : null
    }
    const start = (): void => void (own = true)
    const end = (): void => void (own = false)
    const over = (e: DragEvent): void => {
      const what = kind(e)
      const does = what === 'link' ? 'Drop to apply for this job' : 'Drop to read it'
      setHeld((h) => (!what ? null : h?.does === does ? h : { does, what: what === 'link' ? 'The post is read for you.' : 'A job post, or the text of a resume.' }))
      if (!what) return
      e.preventDefault()
      e.dataTransfer!.dropEffect = 'copy'
      // WebKit doesn't say when a drag leaves the window, only no more that it is there.
      window.clearTimeout(gone)
      gone = window.setTimeout(() => setHeld(null), 400)
    }
    const drop = (e: DragEvent): void => {
      const what = kind(e)
      own = false
      setHeld(null)
      if (!what) return
      e.preventDefault()
      const data = e.dataTransfer!
      const link = data.getData('text/uri-list').split(/\r?\n/).find((l) => /^https?:/i.test(l)) ?? ''
      const text = (data.getData('text/html') && textOf(data.getData('text/html'))) || data.getData('text/plain')
      runSafe(() => wordsRef.current(link, text))
    }
    const on = { dragstart: start, dragend: end, dragenter: over, dragover: over, drop }
    for (const [name, does] of Object.entries(on)) window.addEventListener(name, does as (e: Event) => void)
    return () => {
      window.clearTimeout(gone)
      for (const [name, does] of Object.entries(on)) window.removeEventListener(name, does as (e: Event) => void)
    }
  }, [])

  useEffect(() => {
    window.api.listTemplates().then(setTemplates)
    window.api.listRecents().then(setRecents)
    window.api.getSettings().then(async (st) => {
      setSettings(st)
      if (st.aiProvider) return
      const chosen = await chooseAi()
      if (chosen) setSettings(chosen)
    })
    void Promise.all([window.api.getSettings(), window.api.listRecents()]).then(([st, before]) => {
      // Somebody who had an older one finds things in other places.
      const had = localStorage.getItem('rb-version')
      localStorage.setItem('rb-version', st.version)
      if (had ? had !== st.version : before.length) {
        const told: Toast = { msg: `Résumière was updated to version ${st.version}.`, kind: 'done', action: { label: 'What’s new', run: () => runSafe(() => window.api.openLink(RELEASES)) } }
        setToast(told)
        window.setTimeout(() => dismissToast(told), 15_000)
      }
      // Going online is for the user to allow: asked once, of someone who has come back.
      if (!st.canUpdate || st.checkUpdates !== null || !before.length) return
      const answer = (label: string, checkUpdates: boolean): Answer => ({ label, run: () => runSafe(async () => setSettings(await window.api.setSettings({ checkUpdates }))) })
      window.setTimeout(() => toastRef.current ?? setToast({ msg: 'Look for new versions of Résumière once a day?', kind: 'hint', action: answer('Yes', true), other: answer('No', false) }), 4000)
    })
    const kept = readKept()
    recovering.current = !!kept
    const skip = localStorage.getItem(SKIP_LAST)
    localStorage.removeItem(SKIP_LAST)
    void (async () => {
      const w = await window.api.workspace().catch(() => null)
      setWs(w)
      wsRootRef.current = w?.root ?? null
      await window.api.listRecents().then(setRecents).catch(() => {})
      const before = lastFile(w?.root ?? null)
      // A new resume that had just got its file is the last one opened.
      const file = kept && (kept.path ?? before)
      const now = file ? await window.api.peekFile(file).catch(() => null) : null
      const left = kept && !isSaved(kept, now) ? kept : null
      const autosave = !skip && !!(await window.api.getSettings().catch(() => null))?.autosave
      const started = (): void => {
        setReady(true)
        starting.current = false
        openWaiting()
      }
      if (left && autosave && savesItself(left, now, !!w && !w.missing) && bringBack(left, now)) {
        notify('Résumière stopped before your last changes were saved. They’re back.')
        return started()
      }
      const last = skip || toOpen.current ? null : before
      if (last && !(w?.missing && last.startsWith(w.root + '/'))) {
        const why = await window.api.openPath(last).then(loadFile).then(() => null, String)
        if (why) forgetLast(last)
        if (why) notify(why, true)
      }
      setReady(true)
      if (left) {
        const since = left.path && now !== null && left.on !== undefined && left.on !== now ? ' The file has changed since then. What it says now stays in Version history.' : ''
        const when = whenLabel(left.at).replace(/^[TY]/, (c) => c.toLowerCase())
        const ok = await confirm(`Restore unsaved changes?\n\n${left.path ? basename(left.path) : 'An untitled resume'} has changes that weren’t saved (${when}).${since}`, 'Restore', true, 'Don’t restore')
        const back = ok && bringBack(left, now)
        if (!back) forgetKept()
        if (ok && !back) notify('That copy can’t be read.', true)
      } else if (kept) forgetKept()
      recovering.current = false
      started()
    })()
  }, [loadForm])

  useEffect(() => {
    if (!autosave || !dirty || (doc?.path ? lossy.current.has(doc.path) : !files)) return
    // A new resume waits for its name to be typed: the file is called after it.
    const save = (): unknown => {
      if (!doc?.path) return typingName() ? arm() : fileIt()
      bySelf.current = true
      const done = actions.current.save()
      bySelf.current = false
      return done?.catch?.(() => {})
    }
    let t = 0
    const arm = (): void => void (t = window.setTimeout(save, 1500))
    arm()
    return () => window.clearTimeout(t)
  }, [autosave, dirty, doc?.path, files, snapshot, notify])

  // One that was filed before it had a name gets it from the first one typed.
  useEffect(() => {
    const [path, called] = [doc?.path, resumeFileName(person ?? '')]
    if (!path || dirty || !called || !unnamed.current.has(path)) return
    const t = window.setInterval(() => {
      const rel = relOf(path)
      if (!rel || typingName() || renamingPath) return
      window.clearInterval(t)
      unnamed.current.delete(path)
      void relocate('rename', { name: basename(rel), path: rel, isDir: false, modified: 0, children: [] }, called)
        .then(refreshWs)
        .catch(() => {})
    }, 1000)
    return () => window.clearInterval(t)
  }, [doc?.path, dirty, person, renamingPath])

  // Who it was for before: a letter or a summary that still names them was written for that job.
  const [former, setFormer] = useState<Former[]>([])
  /** The same without waiting for a pause, for whoever leaves the file before that. */
  const formerNow = useRef<Former[]>([])
  const jobWas = useRef<{ key?: string; job: JobInfo; letter?: Letter }>({ job: emptyJob() })
  /** The box with one of its names in it that somebody is typing in, and the job as it was before that: half a name is no job
   *  it was for. */
  const naming = useRef<{ box: Element; job: JobInfo; letter?: Letter } | null>(null)
  useEffect(() => {
    const had = jobWas.current
    if (had.key !== doc?.key) {
      naming.current = null
      formerNow.current = doc?.path ? formerJobs(doc.path) : []
      return setFormer(formerNow.current)
    }
    const box = document.activeElement
    const typing = box instanceof HTMLInputElement && [job.company, job.role].includes(box.value)
    const from = typing && naming.current?.box === box ? naming.current : had
    if (typing && naming.current?.box !== box) box.addEventListener('blur', () => (naming.current = null), { once: true })
    naming.current = typing ? { box, job: from.job, letter: from.letter } : null
    formerNow.current = addFormer(formerNow.current, from.job, from.letter, job)
    if (doc?.path) keepFormer(doc.path, formerNow.current)
    const t = window.setTimeout(() => setFormer(formerNow.current), 1200)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc?.key, job.company, job.role])
  useEffect(() => {
    if (doc?.path && jobWas.current.key === doc.key && formerNow.current.length) keepFormer(doc.path, formerNow.current)
  }, [doc?.path])
  // After the two above, which look at what was there before.
  useEffect(() => void (jobWas.current = { key: doc?.key, job, letter: resume?.letter }))

  // The file of an application, and its PDF, are called after the job. With another job they get that name, until it is sent or
  // somebody gives them one.
  const jobName = resume && isApplication(job) ? applicationName(job.company, job.role) : ''
  const calledAfterJob = useRef<string | null>(null)
  useEffect(() => {
    calledAfterJob.current = doc?.path && isCalled(doc.path, jobName) ? doc.path : null
    // As it is opened or gets a name, and not when its job changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc?.key, doc?.path])
  const nameDue = (): { path: string; name: string } | null => (doc?.path && jobName && calledAfterJob.current === doc.path && job.status === 'preparing' && !isCalled(doc.path, jobName) ? { path: doc.path, name: jobName } : null)
  useEffect(() => {
    const due = nameDue()
    if (!due || dirty) return
    const t = window.setInterval(() => {
      const at = document.activeElement
      // Not in the middle of typing it.
      if (!relOf(due.path) || renamingPath || (at instanceof HTMLInputElement && [job.company, job.role].includes(at.value))) return
      window.clearInterval(t)
      void nameAfter(due.path, due.name)
    }, 1000)
    return () => window.clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc?.path, dirty, jobName, job.status, renamingPath])
  // Left before that, it gets its name on the way out.
  const owedName = useRef<{ path: string; name: string } | null>(null)
  const nameOwed = useRef(async (): Promise<void> => {})
  nameOwed.current = async () => {
    const owed = owedName.current
    owedName.current = null
    if (owed) await nameAfter(owed.path, owed.name)
  }
  useEffect(() => () => void nameOwed.current(), [doc?.key])
  useEffect(() => void (owedName.current = nameDue()))

  useEffect(() => {
    void window.api.setUnsaved(dirty || owes || !!formOnly).catch(() => {})
  }, [dirty, owes, !!formOnly])
  /** PDFs of files that aren't open, still being written. */
  const leaving = useRef<Promise<void>>(Promise.resolve())
  const finishLater = (work: Promise<unknown>): void => {
    setOwes(true)
    const all = Promise.all([leaving.current, work.catch(() => {})]).then(() => {
      if (leaving.current === all) setOwes(!!owedPdf.current)
    })
    leaving.current = all
  }
  const leftAlone = (pdf: string): void => notifyRef.current(`${basename(pdf)} was changed by another app, so it stays as it is. Export makes a new PDF.`)
  const quitFlow = useRef(async (_reopen?: boolean) => {})
  quitFlow.current = async (reopen = false) => {
    const quit = async (): Promise<void> => {
      forgetKept()
      // The PDF beside the file should say what the file says. One that takes long isn't waited for.
      const last = async (): Promise<void> => {
        await leaving.current
        await nameOwed.current()
        const owed = owedPdf.current
        if (owed && (await finishPdf()) === 'latest') await writeBeside(owed.key, owed.path, leftAlone)
      }
      await Promise.race([last(), new Promise((r) => window.setTimeout(r, 5000))]).catch(() => {})
      await window.api.quitNow(reopen)
    }
    if (!doc) return quit()
    if (dirty) {
      keepRecovery()
      if (!(await settle())) {
        const left = await saveOrDrop('If you don’t, you can still bring them back the next time you open Résumière.')
        if (!left) return
        // Without `quit`, which forgets the copy for the next start.
        if (left === 'dropped') return void ((await keepForm()) && (await window.api.quitNow(reopen)))
      }
    }
    if (await keepForm()) await quit()
  }
  const quitting = useRef(false)
  useEffect(
    () =>
      window.api.onQuitRequested(() => {
        // Asked for again while a question about it is open: that question is still the answer.
        if (quitting.current) return void window.api.holdQuit()
        quitting.current = true
        void quitFlow.current().finally(() => (quitting.current = false))
      }),
    []
  )
  /** A copy of the unsaved text, for the next start. */
  const keepRecovery = (): void => {
    if (dirty && doc) keep({ path: doc.path, mode: doc.mode, content: snapshot, form: formBackup, on: diskRef.current, at: Date.now() })
    else forgetKept()
  }
  /** Until it is settled what becomes of the last copy, that copy stays. */
  const recovering = useRef(false)
  const waiting = useRef(0)
  useEffect(() => {
    // Soon after the last key, and every three seconds while somebody types on without a pause.
    waiting.current ||= Date.now()
    const t = window.setTimeout(
      () => {
        waiting.current = 0
        if (!recovering.current) keepRecovery()
      },
      Math.max(0, Math.min(800, waiting.current + 3000 - Date.now()))
    )
    return () => window.clearTimeout(t)
  }, [dirty, doc, snapshot, formBackup])
  /** Opens the copy as it was being written. `now` is what its file holds. */
  const bringBack = ({ path, mode, content, form }: Kept, now: string | null): boolean => {
    const read = (text: string): ResumeDoc | null => parseResume(text, Object.keys(renderers))
    if (mode === 'form') {
      const r = read(content)
      if (!r) return false
      loadForm(r, path)
    } else {
      loadTex(content, path)
      const from = form && read(JSON.stringify(form.resume))
      if (form && from) setFormBackup({ ...form, resume: from })
    }
    setSaved('')
    // A file with content this app can’t keep isn't saved over unasked.
    if (path && now !== null) {
      diskRef.current = now
      const lost = mode === 'form' ? resumeLosses(now, Object.keys(renderers)) : []
      if (lost.length) lossy.current.set(path, lost)
    }
    recovering.current = false
    return true
  }

  useEffect(() => {
    window.api.listRecents().then(setRecents)
    if (doc?.path) rememberLast(ws?.root ?? null, doc.path)
  }, [doc?.path])

  // A warning about a file belongs to that file: clear it once another is open.
  useEffect(() => {
    const name = doc?.path && basename(doc.path)
    setToast((t) => (t?.kind === 'error' && (/outside the app|can’t be reached|isn’t there any more|not a valid resume file|couldn’t be read/.test(t.msg) || (/can’t keep:/.test(t.msg) && !(name && t.msg.startsWith(name)))) ? null : t))
  }, [doc?.path])
  /** Something else may have written the open file since it was read or saved here (another Mac, another
   *  app). With edits here too, you pick which one goes on; the other one stays in the version history. */
  const asking = useRef<Promise<'mine' | 'theirs'> | null>(null)
  /** The save on its way to the file. Read before it lands, the file would look like someone else's. */
  const writing = useRef<Promise<void>>(Promise.resolve())
  /** Files are written one after the other. Of two at once, the older text could be the one that stays. */
  const turn = useRef<Promise<unknown>>(Promise.resolve())
  const inTurn = <T,>(write: () => Promise<T>): Promise<T> => {
    const mine = turn.current.then(write)
    turn.current = mine.catch(() => {})
    return mine
  }
  const outside = async (path: string, mine: string): Promise<'same' | 'mine' | 'theirs'> => {
    if (asking.current) return asking.current
    const key = docKeyRef.current
    let theirs: string | null
    let before: Promise<void>
    do {
      before = writing.current
      await before
      theirs = await window.api.peekFile(path).catch(() => null)
    } while (before !== writing.current)
    if (theirs === null || diskRef.current === null || theirs === diskRef.current || theirs === mine || docKeyRef.current !== key) return 'same'
    if (path.endsWith('.resume') && !parseResume(theirs, Object.keys(renderers))) {
      // Cut short, or no resume any more: the good copy is the one here, and it isn't in its file.
      diskRef.current = theirs
      setSaved('')
      notify(`${basename(path)} was damaged outside the app. ${autosave && !lossy.current.has(path) ? 'Your version is put back.' : 'Save to put your version back.'} What it says now stays in Version history.`, true)
      return 'mine'
    }
    if (!diskState.current.dirty) {
      const f = await window.api.openPath(path)
      if (docKeyRef.current !== key) return 'same'
      // Unless somebody typed while it was read: then it is a question.
      if (!diskState.current.dirty) {
        if (loadFile(f)) notify(`Reloaded ${basename(path)}. It changed outside the app.`)
        return 'theirs'
      }
    }
    const ask = async (): Promise<'mine' | 'theirs'> => {
      const load = await confirm(`${basename(path)} changed outside the app.\n\nYou have edits here too. Keep yours, or load the other version? The one you don’t pick stays in Version history.`, 'Load the other', false, 'Keep mine')
      if (docKeyRef.current !== key) return 'mine'
      diskRef.current = theirs
      if (!load) return 'mine'
      // One after the other, so that both are in the history.
      await window.api.saveFile(path, diskState.current.mine)
      await window.api.saveFile(path, theirs, true)
      loadFile(await window.api.openPath(path))
      return 'theirs'
    }
    asking.current ??= ask().finally(() => (asking.current = null))
    return asking.current
  }
  const mineNow = doc?.mode === 'form' && resume ? fileText(resume) : tex
  /** Goes along with a file that got another name or place in Finder, or on another Mac: what it says tells which it is. */
  const goAlong = async (path: string, w: Workspace | null): Promise<boolean> => {
    if (!w || w.missing || !path.startsWith(w.root + '/')) return false
    const all = (nodes: FileNode[]): string[] => nodes.flatMap((n) => (n.isDir ? all(n.children) : [`${w.root}/${n.path}`]))
    const [text, kind, before] = [diskRef.current, path.slice(path.lastIndexOf('.')), new Set(all(ws?.tree ?? []))]
    // One that was there all along is a copy.
    const fresh = all(w.tree).filter((p) => p.endsWith(kind) && !before.has(p)).sort((a, b) => Number(basename(b) === basename(path)) - Number(basename(a) === basename(path)))
    for (const p of fresh.slice(0, 50)) {
      if ((await window.api.peekFile(p).catch(() => null)) !== text) continue
      if (diskState.current.path !== path) return true
      setWs(w)
      await followed({ name: basename(path), path: path.slice(w.root.length + 1), isDir: false, modified: 0, children: [] }, p.slice(w.root.length + 1))
      const where = p.slice(0, p.lastIndexOf('/'))
      notify(basename(p) === basename(path) ? `${basename(p)} is in “${basename(where)}” now. It goes on there.` : `${basename(path)} is called ${basename(p)} now.`)
      return true
    }
    return false
  }
  const diskState = useRef({ path: doc?.path, dirty, notify, outside, goAlong, mine: mineNow })
  diskState.current = { path: doc?.path, dirty, notify, outside, goAlong, mine: mineNow }
  useEffect(() => {
    let warned: string | null = null
    const check = async (): Promise<void> => {
      const { path, notify, goAlong } = diskState.current
      if (!path || diskRef.current === null) return
      try {
        await window.api.peekFile(path)
      } catch {
        // A folder on a disconnected drive can't be saved into: point to Save As instead. The list may not know of it yet.
        const w = await window.api.workspace().catch(() => null)
        const away = !!w?.missing && path.startsWith(w.root + '/')
        if (warned === path || (!away && (await goAlong(path, w)))) return
        const elsewhere = { label: 'Save as…', run: () => void actions.current['save-as']() }
        if (away) notify(`${basename(path)} can’t be reached: its folder is ${w.blocked ? 'closed to Résumière' : 'missing or on a drive that isn’t connected'}. Your text is still here; use Save As to keep a copy elsewhere.`, true, elsewhere)
        else notify(`${basename(path)} was moved or deleted outside the app. Save to keep your copy, or pick another place for it.`, true, elsewhere)
        warned = path
        return
      }
      warned = null
      if (diskState.current.path === path) await diskState.current.outside(path, diskState.current.mine).catch(() => {})
    }
    const onFocus = (): void => void check()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [])

  const lookForUpdate = useRef(async () => {})
  lookForUpdate.current = async () => {
    const today = new Date().toDateString()
    if (!settings?.canUpdate || !settings.checkUpdates || localStorage.getItem('rb-looked') === today) return
    const found = await window.api.update(false)
    // Something else is being said: this can wait for the next time the window is used.
    if (found.status === 'available' && toastRef.current) return
    localStorage.setItem('rb-looked', today)
    if (found.status === 'available') setToast({ msg: `Version ${found.version} of Résumière is out.`, kind: 'hint', action: { label: 'See what’s new', run: () => void actions.current['check-updates']() }, other: { label: 'Later', run: () => undefined } })
  }
  useEffect(() => {
    const look = (): void => void lookForUpdate.current().catch(() => {})
    look()
    window.addEventListener('focus', look)
    return () => window.removeEventListener('focus', look)
  }, [settings?.checkUpdates])

  const wsRootRef = useRef<string | null | undefined>(undefined)
  const wasMissing = useRef(false)
  useEffect(() => {
    const back = wasMissing.current && ws && !ws.missing
    wasMissing.current = !!ws?.missing
    if (!back || doc?.path || dirty) return
    const last = lastFile(ws.root, true)
    if (last) void window.api.openPath(last).then(loadFile).catch(() => {})
  }, [ws?.missing])

  useEffect(() => {
    const root = ws?.root ?? null
    if (wsRootRef.current === undefined || wsRootRef.current === root) return
    wsRootRef.current = root
    // What you're writing stays open. Without a file yet, it gets one in this folder.
    if (!root || (doc?.path ? doc.path.startsWith(root + '/') : dirty)) return
    const last = lastFile(root, true)
    if (!last) return
    void (async () => {
      if (!(await confirmDiscard())) return
      await window.api.openPath(last).then(loadFile).catch(() => forgetLast(last))
    })()
  }, [ws?.root])

  useEffect(() => {
    if (!doc?.path || dirty || status.kind !== 'ok' || !pdf || pdfSource !== source || !settings?.autosave || !savedPaths.current.has(doc.path)) return
    const { key, path } = doc
    const t = window.setTimeout(
      () =>
        void writeBeside(key, path, leftAlone)
          .then(() => {
            if (owedPdf.current?.source !== pdfSource) return
            owedPdf.current = null
            setOwes(false)
          })
          .catch(() => {}),
      400
    )
    return () => window.clearTimeout(t)
  }, [pdf, pdfSource === source, doc?.path, doc?.key, dirty, status.kind, settings?.autosave])
  // Another file was opened before the last edit was drawn: finish that PDF in the background, so it
  // never says less than the resume it sits beside.
  useEffect(() => {
    const owed = owedPdf.current
    if (!owed || owed.key === doc?.key) return
    owedPdf.current = null
    finishLater(
      window.api
        .compile(owed.key, owed.source)
        // Open again already: then its own compile sees to it.
        .then((r) => (r.status === 'ok' && diskState.current.path !== owed.path ? writeBeside(owed.key, owed.path, leftAlone) : undefined))
    )
  }, [doc?.key])

  useEffect(() => {
    document.title = `${doc?.path ? basename(doc.path) : name}${dirty ? ' — Edited' : ''}`
  }, [doc?.path, name, dirty])

  const useFontRef = useRef<(font: FontChoice | null) => void>(() => {})
  const useFontLatest = useCallback((font: FontChoice | null) => useFontRef.current(font), [])
  useFontRef.current = (font: FontChoice | null) => {
    if (doc?.mode === 'form' && resume) editResume({ ...resume, font })
    else if (doc?.mode === 'latex') {
      if (!font) return notify('In LaTeX mode, edit the \\setmainfont line to go back to a template font.', 'hint')
      const line = mainFontLine(font)!
      editor.current?.setText(replaceMainFont(tex, line))
    }
  }

  const [learned, setLearned] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('rb-spell-ignore') ?? '[]')
    } catch {
      return []
    }
  })
  const [typos, setTypos] = useState<Typo[]>([])
  useEffect(() => {
    if (doc?.mode !== 'form' || !resume) return setTypos([])
    const t = window.setTimeout(() => {
      const targets = spellTargets(shownResume(resume))
      window.api
        .spellCheck(targets.map((x) => x.text), ignoreList(resume, learned))
        .then((found) => setTypos(typosIn(found, targets)))
        .catch(() => setTypos([]))
    }, 1200)
    return () => window.clearTimeout(t)
  }, [resume, doc?.mode, learned])
  const [letterTypos, setLetterTypos] = useState<{ word: string; fix: string | null; guesses: string[] }[]>([])
  const letterBody = pane === 'letter' ? (resume?.letter?.body ?? '') : ''
  useEffect(() => {
    if (!letterBody.trim() || !resumeRef.current) return setLetterTypos([])
    const t = window.setTimeout(() => {
      const known = `${job.company} ${job.role} ${resumeRef.current?.letter?.to ?? ''}`.split(/[^\p{L}\p{N}]+/u).filter(Boolean)
      // Gaps, links and marks aren't prose.
      const text = letterBody.replace(/\[[^\][]+\](?!\()/g, ' ').replace(/\]\([^)]*\)|https?:\S+|[*[]/g, ' ')
      window.api
        .spellCheck([text], [...ignoreList(resumeRef.current!, learned), ...known])
        .then((found) => setLetterTypos([...new Map(found.map((m) => [m.word, { word: m.word, fix: meant(m.word, m.fix), guesses: choices(m, meant(m.word, m.fix)) }])).values()]))
        .catch(() => setLetterTypos([]))
    }, 1200)
    return () => window.clearTimeout(t)
  }, [letterBody, job.company, job.role, learned])
  const ignoreWord = (w: string): void => {
    const next = [...new Set([...learned, w])]
    setLearned(next)
    try {
      localStorage.setItem('rb-spell-ignore', JSON.stringify(next))
    } catch {
    }
  }
  // The sentences themselves: what is wrong for certain, and on a Mac with a model of its own, what that finds.
  const [mac, setMac] = useState<MacModel>('unsupported')
  useEffect(() => {
    const look = (): void => void window.api.macModel().then(setMac, () => {})
    look()
    if (mac !== 'off' && mac !== 'loading') return
    window.addEventListener('focus', look)
    return () => window.removeEventListener('focus', look)
  }, [mac, dialog === 'settings'])
  const prose = useMemo(() => (printed ? proseLines(printed.data) : []), [printed])
  const letterProse = useMemo(
    () => letterBody.split('\n').flatMap((text, i, all) => (text.trim() && !letterGaps(text).length ? [{ at: 'letter', under: '', text, past: false, on: goesOnFrom(text, all[i - 1]) }] : [])),
    [letterBody]
  )
  const { proofs, reading, know } = useProofs(
    useMemo(() => [...toProofread(prose), ...toProofread(letterProse)], [prose, letterProse]),
    mac === 'ready' && !!settings && settings.aiProvider !== 'none'
  )
  const [kept, setKept] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('rb-kept-lines') ?? '[]')
    } catch {
      return []
    }
  })
  /** They meant it that way. */
  const keepLine = (line: string): void => {
    const next = [...kept, line].slice(-300)
    setKept(next)
    try {
      localStorage.setItem('rb-kept-lines', JSON.stringify(next))
    } catch {
    }
  }
  const wrong = useMemo(() => slips(prose, proofs).filter((f) => !kept.includes(f.was)), [prose, proofs, kept])
  const wrongInLetter = useMemo(() => slips(letterProse, proofs).filter((f) => !kept.includes(f.was)), [letterProse, proofs, kept])
  // One thing at a time for the same line.
  const going = useMemo(() => stillGoing(prose).filter((f) => !kept.includes(f.was) && !wrong.some((w) => w.at === f.at)), [prose, wrong, kept])
  const putLines = (some: LineFix[]): void => {
    const now = resumeRef.current
    if (!now) return
    editResume({ ...now, data: some.reduce(putLine, now.data) }, true)
    undoable(some.length === 1 ? 'Corrected the line.' : `Corrected ${some.length} lines.`)
  }
  /** A check about single lines, each with its own fix. */
  const lineCheck = (id: string, level: ResumeCheck['level'], title: string, detail: string | undefined, fixes: LineFix[]): ResumeCheck[] =>
    doc?.mode !== 'form' || !fixes.length
      ? []
      : [{ id, level, title, detail, lines: fixes.map((f) => ({ ...f, fix: () => putLines([f]), keep: () => keepLine(f.was) })), actions: fixes.length > 1 ? [{ label: `Fix all ${fixes.length}`, fix: true, run: () => putLines(fixes) }] : undefined }]
  // LaTeX mode: the same macOS spell check, on the prose between the commands.
  const [texTypos, setTexTypos] = useState<Typos | null>(null)
  useEffect(() => {
    if (doc?.mode !== 'latex') return setTexTypos(null)
    const text = tex
    const t = window.setTimeout(() => {
      const prose = texProse(text)
      window.api
        .spellCheck(prose.map((p) => p.text), texIgnoreList(prose, learned))
        .then((found) => setTexTypos({ text, ranges: found.map((m) => ({ from: prose[m.text].from + m.start, to: prose[m.text].from + m.start + m.len, word: m.word, fix: meant(m.word, m.fix) })) }))
        .catch(() => setTexTypos(null))
    }, 1200)
    return () => window.clearTimeout(t)
  }, [tex, doc?.mode, learned])

  const [underline, setUnderline] = useState(() => {
    try {
      return localStorage.getItem('rb-marks') !== '0'
    } catch {
      return true
    }
  })
  useEffect(() => {
    // The Mac's own underlines would be under every name and most skills.
    document.body.spellcheck = false
    try {
      localStorage.setItem('rb-marks', underline ? '1' : '0')
    } catch {
    }
  }, [underline])
  // Each word once, and none that is put right with its line.
  const uniqTypos = [...new Map(typos.filter((t) => !wrong.some((f) => f.was === t.target.raw && !f.now.includes(t.word))).map((t) => [t.word.toLowerCase(), t])).values()]
  /** Puts words right wherever they are, with a capital or without. */
  const spellRight = (some: Typo[]): void => {
    const about = typos.filter((t) => some.some((x) => x.word.toLowerCase() === t.word.toLowerCase()))
    const right = (text: string): string => about.reduce((t, { word, fix }) => (fix ? respell(t, word, fix) : t), text)
    const lines = new Map(typos.map(({ target: { at, under, raw } }) => [`${at} ${raw}`, { at, under, was: raw, now: right(raw) }]))
    putLines([...lines.values()].filter((l) => l.now !== l.was))
    setTypos((all) => all.filter((t) => !about.includes(t)).map((t) => ({ ...t, target: { ...t.target, raw: right(t.target.raw) } })))
  }
  const sure = uniqTypos.filter((t) => t.fix)
  /** What a line should say, and how to say that it should say something else. */
  const lineFix = (line: string): { now: string; know(text: string, now: string): void } | undefined => {
    const inLetter = letterProse.some((l) => l.text === line)
    const f = (inLetter ? wrongInLetter : wrong).find((x) => x.was === line)
    return f && { now: f.now, know: (text, now) => know(plainLine(inLetter ? letterProse : prose, text), now) }
  }
  /** One of several in a line was put right: the others are still what they were, without having it all read again. */
  const markFixed = useRef((_line: string, _next: string): void => {})
  markFixed.current = (line, next) => {
    const f = lineFix(line)
    if (f && changes({ was: next, now: f.now }).length < changes({ was: line, now: f.now }).length) f.know(next, f.now)
  }
  const leaveMark = useRef((_m: Mark): void => {})
  leaveMark.current = (m) => {
    if (m.kind === 'grammar') {
      const f = lineFix(m.line)
      const all = f ? changes({ was: m.line, now: f.now }) : []
      return f && all.length > 1 ? f.know(m.line, withChanges(m.line, all.filter((c) => c.at !== m.within))) : keepLine(m.line)
    }
    ignoreWord(m.text)
    setTypos((all) => all.filter((t) => t.word !== m.text))
    setLetterTypos((all) => all.filter((t) => t.word !== m.text))
  }
  // The same where it is written: underlined, with the right word at a click.
  const toMark = JSON.stringify([[...typos, ...letterTypos].map((t) => [t.word, t.guesses]), [...wrong, ...wrongInLetter].map(({ was, now }) => [was, now])])
  const marks = useMemo(
    () => (underline ? { find: marker(new Map([...typos, ...letterTypos].map((t) => [t.word, t.guesses])), [...wrong, ...wrongInLetter]), leave: (m: Mark) => leaveMark.current(m), fixed: (line: string, next: string) => markFixed.current(line, next) } : null),
    [underline, toMark]
  )
  const shown = letterOn ? letterPdf.diagnostics : diagnostics
  const errors = shown.filter((d) => d.severity === 'error')
  const notices = shown.filter((d) => d.severity === 'warning' && d.line === null)
  const margin = diagnostics.filter((d) => d.severity === 'warning' && d.message.startsWith('Text runs'))
  const contentList = useMemo(() => (printed ? contentChecks(printed) : []), [printed])
  /** What one press can do about how much of the page is used. */
  const pageFix = (c: ResumeCheck): { label: string; run(): void }[] | undefined => {
    if (!resume || doc?.mode !== 'form') return
    const page = resume.page
    if (c.id === 'underfill' && !(page?.size === 'large' && page.fit === -1)) return [{ label: 'Larger text, more space', run: () => fillPage() }]
    if (c.id === 'overflow' && c.level === 'warning' && layout && canFit(layout, page)) return [{ label: 'Fit to one page', run: () => fitOnePage() }]
    if (c.id === 'overflow' && c.level === 'info' && !page?.numbers) return [{ label: 'Number the pages', run: () => numberPages(true) }]
  }
  /** A fix from the review, on the whole resume, hidden parts too. */
  const putRight = (fix: NonNullable<ResumeCheck['fixes']>[number]): void => {
    const now = resumeRef.current
    if (!now) return
    editResume({ ...now, data: fix.apply(now.data) }, true)
    undoable(fix.done)
  }
  const atsWarnings = useMemo(() => (layout?.text ? analyzeAtsText(layout.text).checks.filter((c) => c.level === 'warning') : []), [layout])
  const draft = useMemo(() => !!printed && isDraft(printed), [printed])
  const resumeFiles = useMemo((): ResumeFile[] => {
    const out: ResumeFile[] = []
    const walk = (nodes: FileNode[]): void => {
      for (const node of nodes) {
        if (node.isDir) walk(node.children)
        else if (/\.(resume|tex)$/i.test(node.name)) out.push({ node, abs: `${ws!.root}/${node.path}` })
      }
    }
    if (ws && !ws.missing) walk(ws.tree)
    return out
  }, [ws])
  const onlyResumes = useMemo(() => resumeFiles.filter((f) => f.node.name.endsWith('.resume')), [resumeFiles])
  const docs = useResumes(onlyResumes)
  /** Changes a resume that isn't open, leaving everything else in its file alone. */
  const rewrite = (abs: string, how: (r: ResumeDoc) => ResumeDoc): Promise<void> =>
    inTurn(async () => window.api.saveFile(abs, JSON.stringify(how(JSON.parse(await window.api.peekFile(abs))), null, 2), false, true))
  /** Draws the PDFs beside files that were changed without being opened, so that they say what the files say. */
  const redraw = (files: string[]): void => {
    const there = new Set<string>()
    const walk = (nodes: FileNode[]): void => nodes.forEach((n) => (n.isDir ? walk(n.children) : there.add(absOf(n.path))))
    walk(ws?.tree ?? [])
    const beside = files.filter((abs) => ((pdf) => ownPdfs().includes(pdf) && there.has(pdf))(abs.replace(/\.resume$/, '.pdf')))
    if (!beside.length) return
    const draw = async (abs: string): Promise<void> => {
      // Open by now: then its own compile sees to it.
      if (diskState.current.path === abs) return
      const r = parseResume(await window.api.peekFile(abs), Object.keys(renderers))
      if (r && (await window.api.compile('beside', renderResume(r))).status === 'ok') await writeBeside('beside', abs, leftAlone)
    }
    finishLater(beside.reduce((before, abs) => before.then(() => draw(abs)).catch(() => {}), leaving.current))
  }
  const ask = (msg: string, action: Answer, other: Answer): Asked => {
    const t: Toast = { msg, kind: 'hint', action, other }
    setToast(t)
    return { open: () => toastRef.current === t, withdraw: () => toastRef.current === t && dismissToast(t) }
  }
  const { old: oldDetails, keepOld } = useDetails({
    open: doc && resume ? { key: doc.key, path: doc.path, resume } : null,
    docs,
    nameOf: stem,
    edit: async (abs, how) => {
      const r = resumeRef.current
      if (r && abs === (diskState.current.path ?? null)) return editResume(how(r), true)
      await rewrite(abs!, how)
      // Opened now, it draws its PDF anew.
      savedPaths.current.add(abs!)
    },
    onChanged: async (files) => {
      await refreshWs()
      redraw(files)
    },
    ask,
    say: notify,
    onShowApplications: () => setView('applications')
  })
  const allChecks: ResumeCheck[] = [
    // A form says where its gaps are itself.
    ...layoutChecks(layout).filter((c) => c.id !== 'placeholder' || doc?.mode !== 'form').map((c) => ({ ...c, actions: pageFix(c)?.map((a) => ({ ...a, fix: true })) })),
    ...(margin.length
      ? [
          {
            id: 'margin',
            level: 'warning' as const,
            title: margin.length === 1 ? 'Text runs past the margin' : `Text runs past the margin in ${margin.length} places`,
            detail:
              margin[0].message.replace(/^Text runs (\d+ mm) past the right margin\./, 'By up to $1.') +
              (doc?.mode === 'latex' && margin[0].line ? ` First at line ${margin[0].line}.` : '')
          }
        ]
      : []),
    ...(doc?.mode === 'form' ? contentList.map((c) => (c.fixes ? { ...c, actions: c.fixes.map((f) => ({ label: f.label, fix: true, run: () => putRight(f) })) } : c)) : []),
    ...lineCheck('grammar', 'warning', wrong.length === 1 ? 'One line has a mistake in it' : `${wrong.length} lines have a mistake in them`, undefined, wrong),
    ...lineCheck('tense', 'info', going.length === 1 ? 'A line about a past job is in the present tense' : `${going.length} lines about past jobs are in the present tense`, 'What you did in a job that has ended reads better in the past.', going),
    ...(uniqTypos.length
      ? [
          {
            id: 'spelling',
            level: 'warning' as const,
            title: uniqTypos.length === 1 ? `Possible typo: “${uniqTypos[0].word}”` : `${uniqTypos.length} possible typos`,
            detail: 'Technical terms and your own names are already ignored.',
            lines: uniqTypos.slice(0, 30).map((t) => ({
              at: t.target.at,
              under: t.target.under,
              was: t.target.raw,
              now: t.fix ? respell(t.target.raw, t.word, t.fix) : t.target.raw,
              word: t.fix ? undefined : t.word,
              fix: t.fix ? () => spellRight([t]) : undefined,
              keepLabel: `Ignore “${t.word}”`,
              keep: () => ignoreWord(t.word)
            })),
            actions: sure.length > 1 ? [{ label: `Fix all ${sure.length}`, fix: true, run: () => spellRight(sure) }] : undefined
          }
        ]
      : []),
    ...atsWarnings
  ]
  // A name from another application: in the letter, or in a summary that came along with a copy.
  const otherJobs = useMemo((): Former[] => [...former, ...[...(docs ?? [])].flatMap(([abs, d]) => (abs !== doc?.path && d.job?.company.trim() ? [d.job] : []))], [docs, doc?.path, former])
  const others = useMemo(() => otherJobs.map((j) => j.company), [otherJobs])
  const slip = useMemo(() => (resume?.letter ? slipIn(resume.letter, job, former, otherJobs.slice(former.length), resume.data) : null), [resume?.letter, resume?.data, job.company, job.role, job.post, former, otherJobs])
  const strayHere = useMemo(() => (printed ? strayInResume(printed.data, job, others) : null), [printed, job.company, job.role, job.post, others])
  // A phone number or an address that was changed in the others and is still the old one here.
  const goneHere = useMemo(() => (resume && resume.job?.status !== 'closed' ? outdated({ data: resume.data }, oldDetails) : []), [resume?.data, resume?.job?.status, oldDetails])
  const goneInLetter = useMemo(() => (resume?.letter ? outdated({ data: withDetails({ data: resume.data }, oldDetails).data, letter: resume.letter }, oldDetails) : []), [resume?.data, resume?.letter, oldDetails])
  /** Puts the ones that count now in, in the resume and in its letter. */
  const bringUp = (some: Detail[]): void => {
    if (!resumeRef.current) return
    editResume(withDetails(resumeRef.current, some), true)
    undoable(`Your new ${calledDetails(some)} ${some.length > 1 ? 'are' : 'is'} in.`)
  }
  const forgetOld = (some: Detail[]): void => keepOld(oldDetails.filter((d) => !some.includes(d)))
  if (goneHere.length)
    allChecks.unshift({
      id: 'old-details',
      level: 'warning',
      title: `Your old ${calledDetails(goneHere)} ${goneHere.length > 1 ? 'are' : 'is'} still here`,
      detail: `You changed ${goneHere.length > 1 ? 'them' : 'it'} in another resume.`,
      lines: goneHere.map((d) => ({
        at: d.kind === 'link' ? 'basics.links' : `basics.${d.kind}`,
        under: 'Personal details',
        was: d.kind === 'link' ? d.was : resume!.data.basics[d.kind],
        now: d.now,
        fix: () => bringUp([d]),
        keepLabel: 'Leave it, it is right here',
        keep: () => forgetOld([d])
      })),
      actions: goneHere.length > 1 ? [{ label: `Fix all ${goneHere.length}`, fix: true, run: () => bringUp(goneHere) }] : undefined
    })
  if (strayHere)
    allChecks.unshift({
      id: 'stray',
      level: 'warning',
      title: `It names ${strayHere.company}, which ${former.some((j) => short(j.company) === strayHere.company) ? 'this one was for before' : 'is another application'}`,
      detail: job.company.trim() ? `This one is for ${job.company.trim()}. Change the name before you send it.` : 'Take the name out, or change it to the company this one is for.',
      at: [strayHere.at]
    })
  // Nothing else is worth saying about a page that can't be made, least of all that all is well.
  const broken = diagnostics.filter((d) => d.severity === 'error')
  if (broken.length)
    allChecks.unshift({
      id: 'broken',
      level: 'warning',
      title: broken.length === 1 ? 'An error keeps the page from being made' : `${broken.length} errors keep the page from being made`,
      detail: `${broken[0].line && doc?.mode === 'latex' ? `Line ${broken[0].line}: ` : ''}${broken[0].message}`,
      actions: broken[0].line && doc?.mode === 'latex' ? [{ label: 'Show', run: () => {
              flushSync(() => setPane('write'))
              editor.current?.goToLine(broken[0].line!, true)
            } }] : undefined
    })
  // Review's first steps already ask for these; a new resume isn't full of problems yet.
  const checks = draft ? allChecks.filter((c) => !/^(name|contact|underfill|ats-.*)$/.test(c.id)) : allChecks
  const score = useMemo(() => (printed && !draft ? offlineScore(printed, layout).total : null), [printed, layout, draft])
  const warnCount = checks.filter((c) => c.level === 'warning').length

  const templateName = useCallback((id: string) => templates.find((t) => t.id === id)?.name ?? id, [templates])
  const openRecent = async (p: string): Promise<void> => {
    if (!(await confirmDiscard())) return
    try {
      loadFile(await window.api.openPath(p))
    } catch (e) {
      notify(String(e), true)
      window.api.listRecents().then(setRecents).catch(() => {})
    }
  }
  recentRef.current = openRecent
  const openApplication = (abs: string): void => (abs === doc?.path ? setView('doc') : void openRecent(abs))

  const sideExit = useExit(sidebar && true, 240)
  // There from the start, the file list doesn't slide in.
  const sideStill = useRef(true)
  if (!sideExit.shown) sideStill.current = false
  const ownList = useSyncExternalStore(onOwnPdfs, () => localStorage.getItem('rb-own-pdfs'))
  const ownPdfSet = useMemo(() => new Set(ownPdfs()), [ownList])
  const refreshWs = useCallback(async () => setWs(await window.api.workspace()), [])
  useEffect(() => {
    if (!ws) return
    const tick = (): void => {
      if (document.hidden || !document.hasFocus()) return
      window.api.workspace().then((n) => setWs((o) => (JSON.stringify(o) === JSON.stringify(n) ? o : n))).catch(() => {})
    }
    const t = setInterval(tick, 4000)
    window.addEventListener('focus', tick)
    return () => {
      clearInterval(t)
      window.removeEventListener('focus', tick)
    }
  }, [ws?.root])
  const absOf = (rel: string): string => `${ws!.root}/${rel}`
  const relOf = (abs: string | null | undefined): string | null =>
    ws && abs && abs.startsWith(ws.root + '/') ? abs.slice(ws.root.length + 1) : null
  const lastOthers = useRef<{ name: string; doc: ResumeDoc }[]>([])
  const otherDocs = useMemo(() => {
    const now = [...(docs ?? [])].filter(([abs]) => abs !== doc?.path).slice(0, 200).map(([abs, d]) => ({ name: stem(abs), doc: d }))
    // Saving the open one reads the list again. As long as the others are the same, so is this, and the form isn't drawn anew.
    const was = lastOthers.current
    return now.length === was.length && now.every((x, i) => x.doc === was[i].doc && x.name === was[i].name) ? was : (lastOthers.current = now)
  }, [docs, doc?.path])
  const letters = useMemo(
    (): EarlierLetter[] =>
      pane !== 'letter' || resume?.letter
        ? []
        : onlyResumes
            .flatMap(({ abs, node }) => {
              const d = abs === doc?.path ? undefined : docs?.get(abs)
              return isWritten(d?.letter) ? [{ abs, name: applicationName(d!.job?.company ?? '', d!.job?.role ?? '') || stem(abs), at: node.modified * 1000, job: d!.job, letter: d!.letter }] : []
            })
            .sort((a, b) => b.at - a.at),
    [pane, resume?.letter, onlyResumes, docs, doc?.path]
  )
  /** What the next application starts from while one for another job is open. */
  const generalResume = useMemo(() => {
    if (!isApplication(resume?.job)) return undefined
    const general = [...(docs ?? [])].filter(([abs, d]) => abs !== doc?.path && !isApplication(d.job))
    return general.length === 1 ? general[0][0] : undefined
  }, [docs, doc?.path, resume?.job])
  const applications = useMemo(
    (): Application[] => [...(docs ?? [])].flatMap(([abs, d]) => ((j) => (isApplication(j) ? [{ abs, job: j }] : []))(abs === doc?.path && resume ? resume.job : d.job)),
    [docs, doc?.path, resume?.job]
  )
  // Applications that have waited a week for an answer, and those about to close.
  const due = applications.filter(({ job: j }) => needsFollowUp(j) || closingSoon(j)).length
  /** Updates the job kept in a file that isn't open. Says so and fails if it can't. */
  const setJobIn = async (abs: string, was: JobInfo, now: JobInfo): Promise<void> => {
    const change = jobChange(was, now)
    if (abs === diskState.current.path && resumeRef.current) return setJob(change(resumeRef.current.job ?? emptyJob()))
    try {
      await rewrite(abs, (r) => ({ ...r, job: change(r.job ?? emptyJob()) }))
      // It is open as LaTeX: the form it goes back to has it too.
      const now = await window.api.peekFile(abs)
      const r = parseResume(now, Object.keys(renderers))
      if (r) setFormBackup((b) => (b?.path === abs ? { ...b, resume: { ...b.resume, job: r.job }, saved: JSON.stringify({ ...b.resume, job: r.job }), disk: now } : b))
      await refreshWs()
      const called = r?.job?.status === 'preparing' ? applicationName(r.job.company, r.job.role) : ''
      if (called && !isCalled(abs, called) && isCalled(abs, applicationName(was.company, was.role))) await nameAfter(abs, called)
    } catch (e) {
      notify(String(e), true)
      throw e
    }
  }
  /** A yes to one is a no to the others. */
  const onAccepted = (mine: ResumeDoc): void => {
    const open = applications.filter(({ job: j }) => /^(?:sent|interview|offer)$/.test(j.status) && !(j.company === mine.job?.company && j.role === mine.job?.role)).length
    const said = `Congratulations on the new job!${open ? ` ${open === 1 ? 'One other application is' : `${open} other applications are`} still open. A short message withdraws ${open === 1 ? 'it' : 'them'}.` : ''}`
    if (!open || view === 'applications') return notify(said, false, jobNow(mine.data) ? { label: NOTES.resign, run: () => resign(mine) } : undefined)
    ask(said, { label: 'Show applications', run: () => setView('applications') }, { label: 'Later', run: () => undefined })
  }
  const newApplication = async (input: NewApplicationInput): Promise<void> => {
    try {
      const base = input.base ? parseResume(await window.api.peekFile(input.base), Object.keys(renderers)) : resume
      if (!base) return notify('That resume can’t be read.', true)
      // The original stays as it is, so one that was never saved gets its own file first.
      if (resume && !doc?.path && dirty) {
        if (!(await wsOp('new-resume', '', { name, content: fileText(resume) }))) return
      } else if (!(await confirmDiscard())) return
      const from = input.base ?? doc?.path
      const rel = relOf(from)
      const { base: _base, closes, ...details } = input
      // One that was sent a while ago can have a phone number that is no longer yours.
      const gone = outdated(base, oldDetails)
      // A letter written for one company doesn't go along to the next, whether or not they said which it was for.
      const { letter, ...rest } = withDetails(base, gone)
      const along = letter && !base.job?.company.trim() && goesAlong(letter, input.company, toMarkdown(base.data), employersOf(base.data))
      const made: ResumeDoc = { ...rest, ...(along ? { letter } : {}), job: { ...emptyJob(), ...details, ...(closes && { closes }) } }
      const dir = rel?.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : ''
      // Whoever keeps applications in a folder of their own has the next one there, too.
      const file = await wsOp(dir && isApplication(base.job) ? 'new-resume' : 'new-application', dir, { name: applicationName(input.company, input.role), content: fileText(made) })
      if (!file) return
      const was = from ? formerJobs(from) : []
      keepFormer(absOf(file), base.job?.company.trim() ? [formerOf(base.job, along ? letter : undefined, was), ...was] : was)
      setDialog(null)
      loadFile(await window.api.openPath(absOf(file)))
      const wish = askInCopy.current
      askInCopy.current = ''
      if (wish) {
        setAsked({ text: wish, on: absOf(file) })
        setPane('assistant')
      } else openReview('job')
      if (gone.length) notify(`It has your new ${calledDetails(gone)}. ${from ? `“${stem(from)}”` : 'The resume it comes from'} still had the old.`, 'hint')
      else if (!along && !base.job?.company.trim() && isWritten(letter)) notify(`The cover letter in ${from ? `“${stem(from)}”` : 'the resume it comes from'} stays there, as it was written for another job. You can start from it under Letter.`, 'hint')
    } catch (e) {
      notify(String(e), true)
    }
  }
  const chooseFolder = async (): Promise<Workspace | null> => {
    try {
      const w = await window.api.chooseWorkspace()
      if (w) (setWs(w), setSidebar(true))
      return w
    } catch (e) {
      notify(String(e), true)
      return null
    }
  }
  /** Where the post in Job match was read from. */
  const postLink = useRef('')
  const readLink = useRef(false)
  const sentPage = useRef<PagePost | undefined>(undefined)
  /** Counts them: what the last one left in the dialog doesn't stay for the next. */
  const [applying, setApplying] = useState(0)
  /** A job post that came as a file, for a new application. */
  const [posted, setPosted] = useState('')
  /** Applications are files, so the first one needs a folder. Picked here, it doesn't open its last resume over this one. */
  /** With `read`, the post at the link is fetched right away. `sent` is one that came from the browser. */
  const startApplication = async (link: unknown = '', post = '', read = false, sent?: PagePost): Promise<void> => {
    askInCopy.current = ''
    if (!ws || ws.missing) {
      const w = await chooseFolder()
      if (!w) return
      wsRootRef.current = w.root
    }
    postLink.current = typeof link === 'string' ? link : ''
    readLink.current = read === true
    sentPage.current = sent
    setApplying((n) => n + 1)
    setPosted(post)
    setDialog('application')
  }
  /** With the wish it goes on with there. `other` is a job this resume isn't for. */
  const copyThenAsk = (wish: string, other?: { post: string; link: string }): void => {
    void startApplication(other ? other.link : job.link, other?.post).then(() => {
      askInCopy.current = wish
    })
  }
  const wsOp = async (op: WorkspaceOp, path: string, extra?: { name?: string; content?: string }): Promise<string | null> => {
    try {
      const r = await window.api.workspaceOp(op, path, extra?.name, extra?.content)
      if (r && /^(?:new-resume|new-application|duplicate)$/.test(op)) newAt(absOf(r))
      // What was written for another job is so in the copy, too.
      if (r && op === 'duplicate') keepFormer(absOf(r), formerJobs(absOf(path)))
      await refreshWs()
      return r
    } catch (e) {
      notify(String(e), true)
      return null
    }
  }
  const openNode = async (node: FileNode): Promise<void> => {
    if (absOf(node.path) === doc?.path) return setView('doc')
    if (/\.(pdf|docx?)$/i.test(node.name)) {
      try {
        // A PDF named like the resume beside it is that resume, printed: look at it, don't import it.
        const bare = (p: string): string => p.replace(/\.[^./]+$/, '')
        if (/\.pdf$/i.test(node.name) && resumeFiles.some((f) => bare(f.node.path) === bare(node.path))) return void (await window.api.workspaceOp('open-default', node.path))
        const file = await window.api.workspaceImport(node.path)
        await beginImport(file)
      } catch (e) {
        notify(String(e), true)
      }
      return
    }
    if (!(await confirmDiscard())) return
    try {
      loadFile(await window.api.openPath(absOf(node.path)))
    } catch (e) {
      notify(String(e), true)
    }
  }
  /** A look at a file without opening it: a resume as the page it prints as. */
  const lookAt = async (n: FileNode, follow = false): Promise<void> => {
    const path = absOf(n.path)
    if (!/\.(resume|tex)$/i.test(n.name)) return window.api.quickLook(n.path, undefined, follow)
    if (path === doc?.path && (await finishPdf()) !== 'none') return window.api.quickLook(n.path, doc.key, follow)
    const text = await window.api.peekFile(path)
    const form = /\.resume$/i.test(n.name)
    const r = form ? parseResume(text, Object.keys(renderers)) : null
    if (form && !r) return notify(`${n.name} is not a valid resume file.`, true)
    if (!r && !(await texTrusted(path, text))) return notify(`Open ${n.name} to see its page.`, 'hint')
    if (!r) ours(text)
    const { status } = await window.api.compile('look', r ? renderResume(r) : text, form)
    if (status === 'error') return notify(`${n.name} has mistakes in it, so there is no page to show. Open it to see them.`, true)
    if (status === 'ok') await window.api.quickLook(n.path, 'look', follow)
  }
  const followed = async (n: FileNode, rel: string): Promise<void> => {
    const from = absOf(n.path)
    const to = absOf(rel)
    const moved = (p: string): string => (p === from ? to : p.startsWith(from + '/') ? to + p.slice(from.length) : p)
    for (const p of [...savedPaths.current]) if (moved(p) !== p) (savedPaths.current.delete(p), savedPaths.current.add(moved(p)))
    for (const [p, v] of [...lossy.current]) if (moved(p) !== p) (lossy.current.delete(p), lossy.current.set(moved(p), v))
    // What was kept for one that is gone and had this name isn't about this file.
    if (!n.isDir) newAt(to)
    keptMoves(moved)
    // Another file may have been opened meanwhile: only a document that sits there moves along. At once, for whoever writes to it next.
    flushSync(() => {
      setDoc((d) => (d?.path && moved(d.path) !== d.path ? { ...d, path: moved(d.path) } : d))
      setFormBackup((b) => (b?.path && moved(b.path) !== b.path ? { ...b, path: moved(b.path) } : b))
    })
    for (const a of abouts.current) if (a.path) a.path = moved(a.path)
    if (owedPdf.current) owedPdf.current.path = moved(owedPdf.current.path)
    if (n.isDir) return setOwnPdfs(ownPdfs().map(moved))
    if (!/\.(resume|tex)$/i.test(n.name)) return
    const pdf = from.replace(/\.[^./]+$/, '.pdf')
    const pdfRel = n.path.replace(/\.[^./]+$/, '.pdf')
    if (!ownPdfs().includes(pdf)) return
    const want = to.replace(/\.[^./]+$/, '.pdf')
    const wantDir = rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : ''
    const fromDir = n.path.includes('/') ? n.path.slice(0, n.path.lastIndexOf('/')) : ''
    try {
      let r = pdfRel
      if (wantDir !== fromDir) r = (await window.api.workspaceOp('move', r, wantDir)) ?? r
      if (basename(r) !== basename(want)) r = (await window.api.workspaceOp('rename', r, basename(want))) ?? r
      setOwnPdfs([absOf(r), ...ownPdfs().filter((p) => p !== pdf && p !== absOf(r))])
    } catch {
    }
  }
  /** The file or folder as it is after the move; null if it could not be moved. */
  /** Gives a file another place or name, and what belongs to it with it. Never while it is being written, or the old one would come back. */
  const relocate = (op: 'move' | 'rename', n: FileNode, to: string): Promise<string | null> =>
    inTurn(async () => {
      const rel = await window.api.workspaceOp(op, n.path, to)
      if (rel) await followed(n, rel)
      return rel
    })
  /** Names an application after its job, with a number where that name is taken: by another one, or by a PDF of their own. */
  const nameAfter = async (path: string, called: string): Promise<void> => {
    const rel = relOf(path)
    if (!rel || !path.startsWith(`${wsRootRef.current}/`)) return
    const has = (nodes: FileNode[], file: string): boolean => nodes.some((n) => n.path.toLowerCase() === file.toLowerCase() || has(n.children, file))
    const file = { name: basename(rel), path: rel, isDir: false, modified: 0, children: [] }
    for (let n = 1; n < 10; n++) {
      const to = n > 1 ? `${called} ${n}` : called
      const pdf = `${rel.slice(0, -file.name.length)}${to}.pdf`
      if (has(ws!.tree, pdf) && !ownPdfs().includes(absOf(pdf))) continue
      if (await relocate('rename', file, to).then(() => true, (e) => !/already exists/.test(String(e)))) break
    }
    await refreshWs().catch(() => {})
  }
  const moveNode = async (n: FileNode, dir: string): Promise<FileNode | null> => {
    const rel = await relocate('move', n, dir).catch((e) => (notify(String(e), true), null))
    return rel ? { ...n, path: rel } : null
  }
  const called = (files: string[]): string => (files.length > 1 ? `${files.length} items` : `“${basename(files[0]).replace(/\.resume$/, '')}”`)
  /** The resume last made from the file list. */
  const justMade = useRef('')
  const newInWorkspace = async (dir: string): Promise<void> => {
    if (!(await confirmDiscard())) return
    // An empty form, with your own details already in it when a resume is open.
    const fresh: ResumeDoc = { ...newResume(resume?.template ?? 'classic', resume ? resume.page?.paper : settings?.paper), data: { ...blankData(), ...(resume ? { basics: structuredClone(resume.data.basics) } : {}) } }
    const rel = await wsOp('new-resume', dir, { name: 'Untitled resume', content: fileText(fresh) })
    if (!rel) return
    setPane('write')
    loadForm(fresh, absOf(rel))
    diskRef.current = fileText(fresh)
    justMade.current = absOf(rel)
    setRenamingPath(rel)
  }
  const duplicateAs = async (): Promise<void> => {
    const rel = relOf(doc?.path ?? (await fileIt()))
    if (!rel) return notify('Save this resume into your folder first, then duplicate it per job.', 'hint')
    try {
      if (dirty) await actions.current.save()
      const copy = await wsOp('duplicate', rel)
      if (!copy) return
      loadFile(await window.api.openPath(absOf(copy)))
      setRenamingPath(copy)
      setSidebar(true)
    } catch (e) {
      if (String(e) !== 'Error: cancelled') notify(String(e), true)
    }
  }

  /** What the assistant changes, as one step. It can be taken back from its chat as long as nothing came after it. */
  const doEdits = (edits: AssistantEdit[]): { done: boolean[]; undo(): boolean } => {
    if (doc?.mode === 'latex') {
      // As the editor has it, whatever the file ends its lines with.
      const before = texRef.current.replace(/\r\n?/g, '\n')
      let after = before
      const done = edits.map((e) => {
        const r = e.do === 'replace' ? applyTextEdit(after, e.was, e.text) : null
        if (r?.result === 'applied') after = r.text
        return r?.result === 'applied'
      })
      const put = (text: string): void => {
        editor.current?.setText(text)
        texRef.current = text
      }
      // On Windows LaTeX can read any file, and the assistant's words may come from a job post or a web page.
      // So there its owner is asked before what it wrote is drawn.
      if (after !== before) (texAgain('The assistant', before), put(after))
      return { done, undo: () => texRef.current === after && (texAgain('Taking back the assistant’s change', after), put(before), true) }
    }
    const before = resumeRef.current
    if (!before) return { done: edits.map(() => false), undo: () => false }
    const { doc: after, done } = carryOutAll(before, edits)
    if (done.some(Boolean)) editResume(after, true)
    const wrote = edits.filter((e, i) => done[i] && e.do !== 'design')
    if (wrote.length) setLetterBeside(wrote.every(inLetter))
    // Whatever else was changed since counts, or it would be gone. The page may have been fitted again, which is not
    // somebody's work, and no edit touches the job or the instructions: they stay as they are now.
    const written = (r: ResumeDoc): string => JSON.stringify({ ...r, job: null, instructions: null, page: r.page && { ...r.page, fit: r.page.onePage ? null : r.page.fit } })
    return {
      done,
      undo: () => {
        const now = resumeRef.current
        if (!now || written(now) !== written(after)) return false
        const { job: _job, instructions: _own, ...rest } = before
        editResume({ ...rest, ...(now.job && { job: now.job }), ...(now.instructions && { instructions: now.instructions }) }, true)
        return true
      }
    }
  }
  const setPage = (patch: Partial<PageSetup>): void => {
    if (!resume) return notify('Page settings apply to resumes made with the form editor.', 'hint')
    editResume({ ...resume, page: { paper: 'letter', fit: 0, ...resume.page, ...patch } })
  }
  // One click keeps tightening, a step per compile, until the resume fits on
  // one page or the tightest step is reached.
  // "Keep on one page": when the content changes, trial-compile nearby fit
  // steps in the background and apply the loosest one that fits. The preview
  // never shows the trials, and the same content always gives the same step,
  // so it can't bounce between one and two pages.
  const fitAnnounce = useRef(false)
  const fitRun = useRef(0)
  function fitOnePage(): void {
    fitAnnounce.current = true
    setPage({ onePage: true })
  }
  /** The other way round: a short resume with larger text and more space looks less empty. */
  function fillPage(): void {
    setPage({ size: 'large', fit: -1 })
    undoable('Larger text, and more space around it.')
  }
  function numberPages(on: boolean): void {
    setPage({ numbers: on })
    undoable(on ? 'Your name and the page number are at the foot, from page 2 on.' : 'Took the page numbers off.')
  }
  const fitKey = resume?.page?.onePage && doc?.mode === 'form' ? JSON.stringify([printed?.data, resume.template, resume.font, resume.page.paper, resume.page.size, resume.page.numbers]) : null
  useEffect(() => {
    // One that is still being tried was for what was open before.
    const run = ++fitRun.current
    if (!fitKey || !doc) return
    const trialId = `${doc.key}-fit`
    const t = setTimeout(async () => {
      const r0 = resumeRef.current
      if (!r0?.page) return
      const page = r0.page
      const pagesAt = async (fit: PageSetup['fit']): Promise<number | null> => {
        if (run !== fitRun.current) return null
        const res = await window.api.compile(trialId, renderResume({ ...r0, page: { ...page, fit } })).catch(() => null)
        if (!res || res.status !== 'ok' || run !== fitRun.current) return null
        return pdfPageCount(res.pdf)
      }
      const found = await findFit(page.fit, pagesAt)
      if (!found || run !== fitRun.current) return
      const cur = resumeRef.current
      // Asked to fit, large text gives way before the page gets tight. This runs again for that.
      if (fitAnnounce.current && cur?.page?.size === 'large' && (found.fit > 1 || !found.fits)) return setResume({ ...cur, page: { ...cur.page, fit: 0, size: undefined } })
      if (cur?.page?.onePage && cur.page.fit !== found.fit) setResume({ ...cur, page: { ...cur.page, fit: found.fit } })
      if (!fitAnnounce.current) return
      fitAnnounce.current = false
      if (!found.fits) notify(`Still runs onto page 2 at the tightest setting. Cut a few lines${cur?.page?.size === 'small' ? '' : ', or pick a smaller text size in Design'}.`, true)
      else notify(found.fit <= 0 ? 'Fits on one page.' : `Fits on one page: ${FIT_STEPS[found.fit].does.toLowerCase()}.`)
    }, fitAnnounce.current ? 0 : 400)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey, doc?.key])
  useEffect(() => () => void (fitAnnounce.current = false), [doc?.key])

  const lately = recents.filter((p) => p !== doc?.path).slice(0, 5)
  const finished = isFinished(resume?.letter)
  const allCommands: Command[] = [
    { id: 'write', group: 'Go to', label: 'Write', hint: '⌘1', icon: <PenLine size={14} />, keywords: 'form edit text', run: () => setPane('write') },
    { id: 'design', group: 'Go to', label: 'Design: template, color, font, page', hint: '⌘2', icon: <LayoutTemplate size={14} />, keywords: 'template color colour accent paper spacing look style', run: () => setPane('design') },
    { id: 'review-score', group: 'Go to', label: 'Review: score and what to fix', hint: '⌘3', icon: <Gauge size={14} />, keywords: 'rating grade warnings overflow problems checks spelling', run: () => openReview('score') },
    { id: 'review-job', group: 'Go to', label: 'Job match: compare with a job post', hint: '⌘J', icon: <Target size={14} />, keywords: 'jd job description keywords', run: () => openReview('job') },
    { id: 'review-ats', group: 'Go to', label: 'ATS view: what job sites read', icon: <ShieldCheck size={14} />, keywords: 'applicant tracking system parse', run: () => openReview('ats') },
    ...(aiOff(settings) ? [] : [{ id: 'ask', group: 'Go to', label: 'Assistant: say what to change', hint: '⌘5', icon: <MessageSquareText size={14} />, keywords: 'chat ai question help coach instructions memory rules', run: () => setPane('assistant') }]),
    ...(resume ? [{ id: 'email', group: 'File', label: 'Apply by email…', icon: <Mail size={14} />, keywords: 'send mail message attach address recruiter hr', run: applyByMail }, { id: 'chat', group: 'File', label: 'Apply on WhatsApp…', icon: <MessageCircle size={14} />, keywords: 'send chat message phone number recruiter hr', run: () => applyBy('chat') }] : []),
    ...(resume && isApplication(job) ? [{ id: 'interview', group: 'Go to', label: 'Get ready for the interview', icon: <MessagesSquare size={14} />, keywords: 'prepare questions answers', run: () => getReady({ ...resume, job }, setJob) }] : []),
    ...(resume && isApplication(job) ? [{ id: 'referral', group: 'File', label: 'Ask for a referral…', icon: <Users size={14} />, keywords: 'refer friend colleague employee contact recommend', run: () => applyBy('referral') }] : []),
    ...(resume && jobNow(resume.data) ? [{ id: 'resign', group: 'File', label: 'Write your resignation…', icon: <Mail size={14} />, keywords: 'resign quit leave job notice period last day letter', run: () => resign({ ...resume, job }) }] : []),
    { id: 'underline', group: 'Edit', label: underline ? 'Don’t underline mistakes while writing' : 'Underline mistakes while writing', icon: <ListChecks size={14} />, keywords: 'spell check spelling typo dictionary grammar red', run: () => setUnderline((v) => !v) },
    { id: 'spell-reset', group: 'Edit', label: `Forget ignored spellings (${learned.length})`, icon: <ListChecks size={14} />, keywords: 'spell dictionary', run: () => { setLearned([]); try { localStorage.removeItem('rb-spell-ignore') } catch {} } },
    { id: 'check-updates', group: 'App', label: 'Check for updates…', icon: <Download size={14} />, keywords: 'update version upgrade', run: () => actions.current['check-updates']() },
    { id: 'undo-form', group: 'Edit', label: 'Undo form change', hint: '⌘Z', icon: <Undo2 size={14} />, keywords: 'back revert', run: () => void (stepHistory('undo') || notify('Nothing to undo.', 'hint')) },
    { id: 'redo-form', group: 'Edit', label: 'Redo form change', hint: '⇧⌘Z', icon: <Redo2 size={14} />, run: () => void (stepHistory('redo') || notify('Nothing to redo.', 'hint')) },
    { id: 'find', group: 'Edit', label: 'Find and replace…', hint: '⌥⌘F', icon: <Search size={14} />, keywords: 'search text word change everywhere', run: () => actions.current.replace() },
    { id: 'fit', group: 'Page', label: 'Fit to one page', icon: <Gauge size={14} />, keywords: 'shrink margins overflow squeeze', run: fitOnePage },
    { id: 'fit-reset', group: 'Page', label: 'Reset page fit', icon: <Gauge size={14} />, keywords: 'margins default one page off', run: () => setPage({ fit: 0, onePage: false }) },
    ...(resume ? [{ id: 'numbers', group: 'Page', label: resume.page?.numbers ? 'Turn off page numbers' : 'Number the pages', icon: <FileText size={14} />, keywords: 'page number footer name second page', run: () => numberPages(!resume.page?.numbers) }] : []),
    ...(['small', 'normal', 'large'] as const).map((size) => ({ id: `text-${size}`, group: 'Page', label: `Text size: ${TEXT_SIZES[size].name}${resume && (resume.page?.size ?? 'normal') === size ? ' (current)' : ''}`, icon: <Type size={14} />, keywords: 'font size bigger smaller larger points pt', run: () => setPage({ size: size === 'normal' ? undefined : size }) })),
    { id: 'paper-a4', group: 'Page', label: `Paper size: A4${resume?.page?.paper === 'a4' ? ' (current)' : ''}`, icon: <FileText size={14} />, keywords: 'europe india paper', run: () => setPage({ paper: 'a4' }) },
    { id: 'paper-letter', group: 'Page', label: `Paper size: US Letter${resume && (resume.page?.paper ?? 'letter') === 'letter' ? ' (current)' : ''}`, icon: <FileText size={14} />, keywords: 'paper', run: () => setPage({ paper: 'letter' }) },
    { id: 'new-application', group: 'File', label: 'New application: copy this resume for a job…', hint: '⇧⌘N', icon: <Briefcase size={14} />, keywords: 'job company tailor variant apply', run: startApplication },
    { id: 'job-button', group: 'File', label: 'Save jobs from your browser…', icon: <BookmarkPlus size={14} />, keywords: 'bookmark button extension clip linkedin indeed naukri glassdoor chrome safari', run: () => actions.current['job-button']() },
    { id: 'versions', group: 'File', label: 'Version history…', icon: <HistoryIcon size={14} />, keywords: 'restore earlier previous backup', run: () => openCompare('versions') },
    { id: 'compare', group: 'File', label: 'Compare with another resume…', icon: <Columns2 size={14} />, keywords: 'diff difference side by side', run: () => openCompare('files') },
    { id: 'export-pdf', group: 'Export', label: 'Export PDF', hint: '⌘E', icon: <FileText size={14} />, run: () => actions.current['export-pdf']() },
    { id: 'export-docx', group: 'Export', label: 'Export Word (.docx)', icon: <FileType2 size={14} />, run: () => actions.current['export-docx']() },
    { id: 'share', group: 'Export', label: 'Share by mail, message or AirDrop…', icon: <Share size={14} />, keywords: 'send email attach pdf', run: () => actions.current.share() },
    { id: 'print', group: 'Export', label: 'Print…', hint: '⌘P', icon: <Printer size={14} />, keywords: 'paper printer', run: () => actions.current.print() },
    { id: 'export-pdf-as', group: 'Export', label: 'Export PDF to another folder…', icon: <FolderOutput size={14} />, keywords: 'save as name', run: () => actions.current['export-pdf-as']() },
    ...(finished ? [{ id: 'export-both', group: 'Export', label: 'Export letter and resume in one PDF…', icon: <Files size={14} />, keywords: 'cover letter combined together merge single file', run: exportBoth }] : []),
    ...(named ? [{ id: 'export-references', group: 'Export', label: 'Export your references as a PDF…', icon: <Users size={14} />, keywords: 'referees reference page list sheet contacts', run: exportReferences }] : []),
    { id: 'forms', group: 'Export', label: 'Copy for online forms', icon: <ClipboardList size={14} />, keywords: 'workday greenhouse portal application fields paste text', run: () => actions.current.forms() },
    { id: 'profile', group: 'Export', label: 'Copy a headline and “About” for LinkedIn', icon: <ClipboardList size={14} />, keywords: 'linkedin naukri profile summary bio social', run: () => (pieces() ? fillForms(true, PROFILE) : notify('This needs a resume made with the form.', 'hint')) },
    { id: 'export-txt', group: 'Export', label: 'Export plain text (.txt)', icon: <FileText size={14} />, keywords: 'txt portal', run: () => actions.current['export-txt']() },
    { id: 'copy-letter', group: 'Export', label: 'Copy the cover letter as text', icon: <FileText size={14} />, keywords: 'letter application', run: copyLetter },
    { id: 'export-html', group: 'Export', label: 'Export a web page', icon: <Globe size={14} />, keywords: 'html website portfolio site online', run: () => actions.current['export-html']() },
    { id: 'export-tex', group: 'Export', label: 'Export LaTeX (.tex)', icon: <FileCode2 size={14} />, run: () => actions.current['export-tex']() },
    { id: 'export-md', group: 'Export', label: 'Export Markdown', icon: <FileText size={14} />, keywords: 'md', run: () => actions.current['export-md']() },
    { id: 'export-json', group: 'Export', label: 'Export JSON Resume', icon: <Braces size={14} />, keywords: 'json standard', run: () => actions.current['export-json']() },
    { id: 'applications', group: 'Go to', label: 'Applications', hint: '⇧⌘A', icon: <Briefcase size={14} />, keywords: 'jobs tracker applied status follow up', run: () => setView('applications') },
    { id: 'new', group: 'File', label: 'New from template…', hint: '⌘N', icon: <FilePlus2 size={14} />, run: () => actions.current.new() },
    { id: 'open', group: 'File', label: 'Open…', hint: '⌘O', icon: <FolderOpen size={14} />, run: () => actions.current.open() },
    { id: 'import', group: 'File', label: 'Import a resume (PDF, Word or photo)…', hint: '⇧⌘I', icon: <FileInput size={14} />, keywords: 'upload docx doc rtf odt pages pdf parse linkedin scan picture screenshot', run: () => actions.current.import() },
    { id: 'save', group: 'File', label: 'Save', hint: '⌘S', icon: <Save size={14} />, run: () => actions.current.save() },
    { id: 'duplicate-as', group: 'File', label: 'Duplicate as new version…', icon: <Copy size={14} />, keywords: 'job variant copy tailor', run: () => void duplicateAs() },
    { id: 'cover-letter', group: 'Go to', label: 'Cover letter', hint: '⌘4', icon: <FileText size={14} />, keywords: 'letter application', run: openLetter },
    { id: 'sidebar', group: 'View', label: sidebar ? 'Hide files' : 'Show files', hint: '⌃⌘S', icon: <FolderOpen size={14} />, keywords: 'sidebar project tree workspace', run: () => setSidebar((v) => !v) },
    { id: 'workspace', group: 'File', label: ws ? 'Change folder…' : 'Choose a folder…', icon: <FolderOpen size={14} />, keywords: 'project workspace', run: () => void chooseFolder() },
    { id: 'save-as', group: 'File', label: 'Save as…', hint: '⇧⌘S', icon: <Save size={14} />, run: () => actions.current['save-as']() },
    { id: 'show-in-pdf', group: 'View', label: 'Show in PDF', hint: '⇧⌘J', icon: <ScanSearch size={14} />, keywords: 'synctex jump find locate preview line field forward search', run: () => actions.current['show-in-pdf']() },
    { id: 'toggle-mode', group: 'Edit', label: doc?.mode === 'latex' ? 'Switch to form' : 'Switch to LaTeX', hint: '⌘L', icon: <Code2 size={14} />, run: () => actions.current['toggle-mode']() },
    { id: 'fonts', group: 'Edit', label: 'Fonts…', hint: '⌘T', icon: <Type size={14} />, run: () => actions.current.fonts() },
    { id: 'theme', group: 'App', label: `Theme: ${themePref === 'system' ? 'System' : themePref === 'light' ? 'Light' : 'Dark'} (change)`, icon: <Monitor size={14} />, keywords: 'dark light appearance', run: () => setThemePref(themePref === 'system' ? 'light' : themePref === 'light' ? 'dark' : 'system') },
    { id: 'settings', group: 'App', label: 'Settings…', hint: '⌘,', icon: <Settings2 size={14} />, keywords: 'ai agent claude codex antigravity opencode preferences', run: () => actions.current.settings() },
    ...templates.map((t) => ({
      id: `tpl-${t.id}`,
      group: 'Templates',
      label: doc?.mode === 'form' ? `Use template: ${t.name}` : `New from template: ${t.name}`,
      icon: <LayoutTemplate size={14} />,
      run: async () => {
        if (doc?.mode === 'form' && resume) return editResume(withTemplate(resume, t.id), true)
        if (await confirmDiscard()) loadForm(newResume(t.id, settings?.paper), null)
      }
    })),
    ...lately.map((p) => ({ id: `recent-${p}`, group: 'Recent', label: basename(p).replace(/\.resume$/, ''), icon: <Clock size={14} />, run: () => void openRecent(p) })),
    ...resumeFiles
      .filter((f) => f.abs !== doc?.path && !lately.includes(f.abs))
      .map((f): Command => ({ id: `file-${f.abs}`, group: 'Files', searchOnly: true, where: f.node.path.split('/').slice(0, -1).join(' / '), label: f.node.name.replace(/\.resume$/, ''), icon: <FileText size={14} />, run: () => void openRecent(f.abs) }))
  ]
  // What people reach for first comes first; groups stay together.
  const GROUPS = ['Recent', 'Files', 'Go to', 'Export', 'File', 'Edit', 'Page', 'View', 'Templates', 'App']
  const NEEDS_DOC = new Set(['Go to', 'Export', 'View', 'Edit', 'Page'])
  const commands = allCommands
    .filter((c) => doc || /^(sidebar|applications)$/.test(c.id) || !(NEEDS_DOC.has(c.group) || /^(save|save-as|duplicate-as|cover-letter|copy-letter|versions|compare)$/.test(c.id)))
    .filter((c) => c.id !== 'spell-reset' || learned.length > 0)
    .sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group))
  const canToggle = doc?.mode === 'form' || !!formBackup

  // Review keeps its chat, results and scroll place once opened.
  const reviewedRef = useRef(false)
  if (pane === 'review') reviewedRef.current = true
  const reviewed = reviewedRef.current
  // A letter being drafted takes half a minute: it goes on while you look at something else.
  // An answer goes on being written while another step is looked at.
  const helpedRef = useRef(false)
  if (pane === 'assistant') helpedRef.current = true
  const helped = helpedRef.current && !aiOff(settings)
  const letteredRef = useRef(false)
  if (pane === 'letter') letteredRef.current = true
  const lettered = letteredRef.current
  const modeButton = (
    <button
      className="btn shrink-0 text-fg-muted"
      onClick={() => runSafe(() => actions.current['toggle-mode']())}
      title={doc?.mode === 'latex' ? 'Back to the form (⌘L)' : 'Edit the LaTeX source (⌘L)'}
      data-testid="toggle-mode"
    >
      {doc?.mode === 'latex' ? <PenLine size={13} /> : <Code2 size={13} />} <span className={doc?.mode === 'latex' ? '' : '@max-2xl:sr-only'}>{doc?.mode === 'latex' ? 'Form' : 'LaTeX'}</span>
    </button>
  )

  const unsavable = dirty && stuck
  const savedLabel = !doc?.path ? 'Not saved yet' : unsavable ? 'Not saved' : dirty ? 'Edited' : 'Saved'

  return (
    <div className="flex h-full flex-col overflow-hidden bg-bg text-fg">
      <div className="flex min-h-0 flex-1 overflow-hidden">
      {sideExit.shown && (
        <SidePane leaving={sideExit.leaving} still={sideStill.current}>
        <Sidebar
          ws={ws}
          activePath={view === 'doc' ? relOf(doc?.path) : null}
          dirty={dirty}
          writing={files}
          ownPdfs={ownPdfSet}
          pdfName={(pdf) => `${resumeFileName(docs?.get(absOf(pdf.path.replace(/\.pdf$/i, '.resume')))?.data.basics.name ?? '') ?? pdf.name.replace(/\.pdf$/i, '')}.pdf`}
          due={due}
          onChoose={() => void chooseFolder()}
          applicationsOpen={view === 'applications'}
          onApplications={() => actions.current.applications()}
          onOpen={(n) => void openNode(n)}
          onNewResume={(d) => void newInWorkspace(d)}
          onNewFolder={async (d) => {
            const rel = await wsOp('new-folder', d, { name: 'New folder' })
            if (rel) setRenamingPath(rel)
          }}
          onRename={async (n, newName) => {
            await relocate('rename', n, newName).catch((e) => notify(String(e), true))
            await refreshWs()
          }}
          onMove={async (nodes, dir) => {
            const moved: { now: FileNode; from: string }[] = []
            for (const n of nodes) {
              const now = await moveNode(n, dir)
              if (now) moved.push({ now, from: n.path.split('/').slice(0, -1).join('/') })
            }
            await refreshWs()
            if (moved.length < nodes.length) return
            const back = async (): Promise<void> => {
              for (const { now, from } of moved.reverse()) await moveNode(now, from)
              await refreshWs()
            }
            notify(`Moved ${called(nodes.map((n) => n.path))} to “${basename(dir) || ws!.name}”.`, false, { label: 'Undo', run: () => runSafe(back) })
          }}
          onDuplicate={async (nodes) => {
            // The copy has the last words too, unless saving is left to you.
            const open = relOf(doc?.path)
            if (open && dirty && autosave && !lossy.current.has(doc!.path!) && nodes.some((n) => open === n.path || open.startsWith(`${n.path}/`))) await Promise.resolve(actions.current.save()).catch(() => {})
            let last: string | null = null
            for (const n of nodes) last = (await wsOp('duplicate', n.path)) ?? last
            if (nodes.length === 1 && last) setRenamingPath(last)
          }}
          onTrash={async (nodes) => {
            if (!nodes.length) return
            const inside = (rel: string, path: string | null | undefined): boolean => path === absOf(rel) || !!path?.startsWith(absOf(rel) + '/')
            const was = doc && nodes.some((n) => inside(n.path, doc.path)) ? doc.path! : null
            if (was) {
              // It goes with what was written last, and is closed before that, or its PDF could be drawn again after it.
              if (dirty && lossy.current.has(was) && !(await confirm(`Move “${stem(was)}” to the Trash without your last changes?\n\nThey aren’t in the file, as it has content this app can’t keep. Use Save As first to have them in a file of their own.`, 'Move to Trash'))) return
              if (dirty && !lossy.current.has(was)) {
                await Promise.resolve(actions.current.save()).catch(() => {})
                if (diskRef.current !== mineNow) return
              }
              owedPdf.current = null
              setOwes(false)
              closeDoc()
            }
            await leaving.current
            const gone: { path: string; id: string | null }[] = []
            const failed: string[] = []
            for (const path of nodes.flatMap((n) => [n.path, ...(n.pdf ? [n.pdf.path] : [])]))
              await window.api.workspaceOp('trash', path).then(
                (id) => gone.push({ path, id }),
                (e) => failed.push(`${basename(path)}: ${e}`)
              )
            // Another PDF may get that name one day.
            const ours = ownPdfs().filter((p) => gone.some((g) => inside(g.path, p)))
            if (ours.length) setOwnPdfs(ownPdfs().filter((p) => !ours.includes(p)))
            await refreshWs()
            await window.api.listRecents().then(setRecents)
            if (failed.length) {
              if (was && !gone.some((g) => inside(g.path, was))) await window.api.openPath(was).then(loadFile, () => {})
              return notify(failed.join('\n'), true)
            }
            if (was) forgetLast(was)
            const back = async (): Promise<void> => {
              let again: string | null = null
              for (const { path, id } of gone.reverse()) {
                const rel = await wsOp('put-back', path, { name: id! })
                if (rel && was && inside(path, was)) again = absOf(rel) + was.slice(absOf(path).length)
                if (rel) setOwnPdfs([...ours.filter((p) => inside(path, p)).map((p) => absOf(rel) + p.slice(absOf(path).length)), ...ownPdfs()])
              }
              if (again && !docKeyRef.current) loadFile(await window.api.openPath(again))
            }
            notify(`Moved ${called(nodes.map((n) => n.path))}${nodes.length === 1 && nodes[0].pdf ? ' and its PDF' : ''} to the Trash.`, false, gone.every((g) => g.id) ? { label: 'Undo', run: () => runSafe(back) } : undefined)
          }}
          onBringIn={async (dir, paths) => {
            const added = JSON.parse((await wsOp('bring-in', dir, { content: JSON.stringify(paths) })) ?? '[]') as string[]
            const back = async (): Promise<void> => {
              for (const path of added) await window.api.workspaceOp('trash', path)
              await refreshWs()
            }
            if (added.length) notify(`Added ${called(added)} to “${basename(dir) || ws!.name}”.`, false, { label: 'Undo', run: () => runSafe(back) })
            return added
          }}
          notify={notify}
          onReveal={(n) => void wsOp('reveal', n.path)}
          onLook={(n, follow) => runSafe(() => lookAt(n, follow))}
          comparable={!!resume}
          onCompare={(n) => openCompare('files', absOf(n.path))}
          renaming={renamingPath}
          onRenamingDone={() => setRenamingPath(null)}
          onNamed={() => {
            // A new resume has its name: on to the first thing to fill in.
            const at = doc?.path === justMade.current ? boxes().find((b) => !b.value.trim())?.dataset.at : undefined
            if (at) reveal({ at })
            return !!at
          }}
        />
        </SidePane>
      )}
      {/* One button in one place: over the file list when that is open, in the bar when it is not. */}
          <button
            className={`btn btn-icon fixed top-[10px] z-10 ${bare ? 'left-3' : 'left-[84px]'}`}
            onClick={() => setSidebar((v) => !v)}
            title={sidebar ? 'Hide files (⌃⌘S)' : 'Show files (⌃⌘S)'}
            aria-label={sidebar ? 'Hide files' : 'Show files'}
            aria-pressed={sidebar}
            data-testid="toggle-sidebar"
          >
            <PanelLeft size={16} />
          </button>
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Room for the window's own buttons, which a full screen doesn't show, and for the button above. */}
      <header data-tauri-drag-region className={`t-colors grid h-[52px] shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-line bg-surface pr-3 transition-[padding] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none ${sidebar ? 'pl-3' : bare ? 'pl-[52px]' : 'pl-[124px]'}`}>
        <div data-tauri-drag-region className="flex min-w-0 items-center gap-2">
          {doc && view === 'doc' && (
            <div data-tauri-drag-region className="flex min-w-0 flex-col leading-tight" title={doc.path ?? undefined}>
              <h1 data-tauri-drag-region className="truncate text-[13px] font-semibold" data-testid="doc-title">
                {doc.path ? basename(doc.path).replace(/\.resume$/, '') : name}
              </h1>
              <span data-tauri-drag-region className="flex items-center gap-1 text-[11px] text-fg-muted">
                {dirty && <span className={`h-1.5 w-1.5 rounded-full ${unsavable ? 'bg-danger' : 'bg-warning'}`} />}
                <span title={unsavable || undefined}>{savedLabel}</span>
                {(!doc.path || unsavable) && (
                  <button className="rounded px-1 font-medium text-accent hover:underline" title={unsavable ? 'Save it somewhere else (⇧⌘S)' : 'Save it as a file (⌘S)'} onClick={() => runSafe(() => actions.current[unsavable ? 'save-as' : 'save']())}>
                    {unsavable ? 'Save as…' : files ? 'Save' : 'Save…'}
                  </button>
                )}
              </span>
            </div>
          )}
        </div>

        {doc && view === 'doc' ? (
          <Segmented<Pane>
            label="Step"
            value={pane}
            onChange={setPane}
            options={[
              { value: 'write', label: 'Write', title: 'Write (⌘1)' },
              { value: 'design', label: 'Design', title: 'Template, color, font and page (⌘2)' },
              {
                value: 'review',
                title: 'Score, problems and job match (⌘3)',
                label: (
                  <span className="flex min-w-[66px] items-center justify-center gap-1.5" data-testid="review-toggle">
                    Review
                    {warnCount > 0 ? (
                      <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-warning px-1 text-[10px] font-bold text-warning-fg" data-testid="checks" aria-label={`${warnCount} to fix`}>
                        {warnCount}
                      </span>
                    ) : (
                      score !== null && (
                        <span className={`text-[11px] font-semibold tabular-nums ${score >= 75 ? 'text-success' : score >= 50 ? 'text-warning' : 'text-danger'}`} data-testid="score-badge" aria-label={`Score ${score}`}>
                          {score}
                        </span>
                      )
                    )}
                  </span>
                )
              },
              ...(resume ? [{ value: 'letter' as const, label: 'Letter', title: 'Cover letter (⌘4)' }] : []),
              ...(aiOff(settings) ? [] : [{ value: 'assistant' as const, label: 'Assistant', title: 'Say what to change, and it’s done (⌘5)' }])
            ]}
          />
        ) : (
          <span />
        )}

        <div data-tauri-drag-region className="flex items-center justify-end gap-1.5">
          <button className="btn btn-icon" onClick={() => actions.current.palette()} title="Search everything (⌘K)" aria-label="Search commands" data-testid="open-palette">
            <Search size={15} />
          </button>
          <Menu
            label="More"
            icon
            trigger={<Ellipsis size={17} />}
            items={[
              { label: 'New…', hint: '⌘N', icon: <FilePlus2 size={14} />, onSelect: () => actions.current.new() },
              { label: 'Open…', hint: '⌘O', icon: <FolderOpen size={14} />, onSelect: () => actions.current.open() },
              { label: 'Import a resume…', hint: '⇧⌘I', icon: <FileInput size={14} />, onSelect: () => actions.current.import() },
              ...(doc
                ? [
                    { separator: true } as const,
                    { label: 'Save', hint: '⌘S', icon: <Save size={14} />, onSelect: () => actions.current.save() },
                    ...(resume ? [{ label: 'Copy for a job…', icon: <Briefcase size={14} />, onSelect: startApplication }] : []),
                    { label: 'Version history…', icon: <HistoryIcon size={14} />, onSelect: () => openCompare('versions') },
                    { label: 'Compare with…', icon: <Columns2 size={14} />, onSelect: () => openCompare('files') },
                    ...(resume ? [{ label: 'Cover letter', hint: '⌘4', icon: <Mail size={14} />, onSelect: openLetter }] : [])
                  ]
                : []),
              { separator: true } as const,
              { label: 'Settings…', hint: '⌘,', icon: <Settings2 size={14} />, onSelect: () => actions.current.settings() }
            ]}
          />
          {doc && view === 'doc' && (
            <Menu
              label="Export"
              primary
              trigger={
                <>
                  Export <ChevronDown size={13} className="-mr-0.5 opacity-80" />
                </>
              }
              items={
                letterOn
                  ? [
                      { label: 'Letter as PDF…', hint: '⌘E', icon: <FileText size={14} />, onSelect: () => actions.current['export-pdf']() },
                      { label: 'Letter and resume in one PDF…', icon: <Files size={14} />, onSelect: () => runSafe(exportBoth) },
                      { label: 'Letter as Word (.docx)…', icon: <FileType2 size={14} />, onSelect: () => actions.current['export-docx']() },
                      { label: 'Copy as plain text', icon: <Copy size={14} />, onSelect: () => runSafe(copyLetter) },
                      { separator: true },
                      { label: 'Share…', icon: <Share size={14} />, onSelect: () => actions.current.share() },
                      { label: 'Print…', hint: '⌘P', icon: <Printer size={14} />, onSelect: () => actions.current.print() },
                      { separator: true },
                      { label: 'Letter as LaTeX (.tex)…', icon: <FileCode2 size={14} />, onSelect: () => actions.current['export-tex']() }
                    ]
                  : [
                { label: doc.path ? 'PDF' : 'PDF…', hint: '⌘E', icon: <FileText size={14} />, onSelect: () => actions.current['export-pdf']() },
                ...(doc.path ? [{ label: 'PDF to another folder…', icon: <FolderOutput size={14} />, onSelect: () => actions.current['export-pdf-as']() }] : []),
                ...(finished ? [{ label: 'PDF with the cover letter…', icon: <Files size={14} />, onSelect: () => runSafe(exportBoth) }] : []),
                ...(named ? [{ label: 'Your references as a PDF…', icon: <Users size={14} />, onSelect: () => runSafe(exportReferences) }] : []),
                { label: 'Word (.docx)…', icon: <FileType2 size={14} />, onSelect: () => actions.current['export-docx']() },
                { label: 'Copy for online forms', icon: <ClipboardList size={14} />, onSelect: () => actions.current.forms() },
                { separator: true },
                { label: 'Share…', icon: <Share size={14} />, onSelect: () => actions.current.share() },
                { label: 'Print…', hint: '⌘P', icon: <Printer size={14} />, onSelect: () => actions.current.print() },
                { separator: true },
                { label: 'Plain text (.txt)…', icon: <FileText size={14} />, onSelect: () => actions.current['export-txt']() },
                { label: 'Web page (.html)…', icon: <Globe size={14} />, onSelect: () => actions.current['export-html']() },
                { label: 'LaTeX source (.tex)…', icon: <FileCode2 size={14} />, onSelect: () => actions.current['export-tex']() },
                { label: 'Markdown (.md)…', icon: <FileText size={14} />, onSelect: () => actions.current['export-md']() },
                { label: 'JSON Resume (.json)…', icon: <Braces size={14} />, onSelect: () => actions.current['export-json']() }
              ]
              }
            />
          )}
        </div>
      </header>

      <div className="flex min-h-0 flex-1 overflow-hidden">
      {view === 'applications' && (
        <main className="min-w-0 flex-1">
          <Applications
            docs={docs}
            hasFolder={!!ws && !ws.missing}
            open={doc?.path && resume ? { abs: doc.path, resume } : null}
            backTo={doc ? `Back to ${name}` : 'Back to start'}
            onBack={() => setView('doc')}
            onOpen={openApplication}
            onNew={startApplication}
            onChooseFolder={() => void chooseFolder()}
            onSetJob={setJobIn}
            onMoved={(text, undo) => notify(text, false, { label: 'Undo', run: undo })}
            onCopied={notify}
            onNote={writeNote}
            onInterview={getReady}
          />
        </main>
      )}
      {/* Hidden, not removed, so the editor keeps its place and undo history. */}
      <main className={view === 'doc' ? 'flex min-w-0 flex-1' : 'hidden'}>
      {!doc ? (
        <div className="min-w-0 flex-1">
          {ready && (
            <Start
              recents={recents}
              templates={templates}
              onApply={onlyResumes.length ? () => runSafe(startApplication) : undefined}
              onImport={() => void actions.current.import()}
              onBlank={() => void startBlank()}
              onOpen={() => runSafe(() => actions.current.open())}
              onTemplate={(id, empty) => void startFrom(id, empty)}
              onRecent={(p) => void openRecent(p)}
            />
          )}
        </div>
      ) : (
      <SplitPane
        left={
          <div className="flex h-full flex-col bg-bg">
            {/* The writing pane stays mounted, so its place and folded cards survive a look at Design or Review. */}
            <div key={doc.mode} hidden={pane !== 'write'} className="min-h-0 flex-1">
              {doc.mode === 'form' && resume && (
                <LibraryContext.Provider value={onlyResumes.some((f) => f.abs !== doc.path) ? otherDocs : null}>
                  <MarksContext.Provider value={marks}>
                    <ResumeForm key={doc.key} doc={resume} pen={pen} onChange={editResume} onRemoved={offerUndo} onReplaced={onReplaced} tools={modeButton} />
                  </MarksContext.Provider>
                </LibraryContext.Provider>
              )}
              {doc.mode === 'latex' && (
                <div className="flex h-full flex-col">
                  <div className="@container flex h-11 shrink-0 items-center gap-2 border-b border-line bg-surface pl-4 pr-3">
                    <span className="min-w-0 flex-1 truncate text-[12.5px] text-fg-muted">Editing the LaTeX source</span>
                    {aiReady(settings) && (
                      <button className="btn" onClick={() => askAbout(editor.current?.picked() ?? '', ['Shorter', 'Stronger wording', 'Fix the grammar'])} title="About what you have selected, or the line the cursor is on">
                        <MessageSquareText size={13} className="text-fg-muted" /> <span className="@max-md:sr-only">Ask for a change</span>
                      </button>
                    )}
                    <button className="btn" onClick={() => actions.current.fonts()}>
                      <Type size={13} className="text-fg-muted" /> Font
                    </button>
                    {canToggle && modeButton}
                  </div>
                  <div className="min-h-0 flex-1">
                    <Suspense fallback={<div className="flex h-full items-center justify-center gap-2 text-fg-muted"><Spinner /> Loading editor…</div>}>
                      <LatexEditor docKey={doc.key} initialValue={tex} diagnostics={diagnostics} onChange={setTex} handleRef={editor} typos={texTypos} onIgnoreWord={ignoreWord} />
                    </Suspense>
                  </div>
                </div>
              )}
            </div>
            {pane === 'design' && (
              <div className="min-h-0 flex-1">
                {doc.mode === 'form' && resume ? (
                  <DesignPane doc={resume} docKey={doc.key} active pages={layout?.pages} templates={templates} onChange={editResume} onOpenFonts={() => setDialog('fonts')} />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-3 px-8 text-center">
                    <FileCode2 size={24} className="text-fg-faint" />
                    <div className="text-[14px] font-semibold">This one is designed in LaTeX</div>
                    <p className="max-w-80 text-[12.5px] leading-relaxed text-fg-muted">
                      {canToggle ? 'Templates, colors and spacing work on the form version. Switch back to use them.' : 'Templates, colors and spacing only work on resumes made with the form. Change the look in the source instead.'}
                    </p>
                    <div className="flex gap-2">
                      {canToggle && (
                        <button className="btn btn-primary" onClick={() => runSafe(() => actions.current['toggle-mode']())}>
                          Back to the form
                        </button>
                      )}
                      <button className="btn btn-outline" onClick={() => setDialog('fonts')}>
                        Change font…
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
            {(pane === 'letter' || lettered) && resume && (
              <div hidden={pane !== 'letter'} className="min-h-0 flex-1">
                <MarksContext.Provider value={marks}>
                <LetterPane
                  key={doc.key}
                  doc={resume}
                  earlier={letters}
                  slip={slip}
                  former={former}
                  gone={goneInLetter}
                  onBringUp={bringUp}
                  onForget={forgetOld}
                  job={job}
                  settings={settings}
                  pages={letterLayout?.pages ?? null}
                  typos={letterTypos}
                  wrong={wrongInLetter}
                  onKeepLine={keepLine}
                  onIgnoreWord={ignoreWord}
                  onChange={(letter, step) => editResume({ ...(resumeRef.current ?? resume), letter }, step)}
                  onRemove={() => {
                    const { letter: _gone, ...rest } = resume
                    editResume(rest, true)
                    offerUndo('Cover letter')
                  }}
                  onReplaced={onReplaced}
                  onJobChange={setJob}
                  onPasteJob={() => openReview('job')}
                  onOpenSettings={() => setDialog('settings')}
                  onAsk={(text) => askAbout(text, ['Shorter', 'Less formal', 'A stronger opening', ...(jd.trim() ? ['Closer to the job post'] : [])])}
                  onDrafted={(error) => {
                    if (at.current.view === 'doc' && at.current.pane === 'letter') return
                    if (error) notify(`The cover letter wasn’t written. ${error}`, true)
                    else notify('Your cover letter draft is ready.', false, { label: 'Show', run: openLetter })
                  }}
                />
                </MarksContext.Provider>
              </div>
            )}
            {(pane === 'review' || reviewed) && (
              <div hidden={pane !== 'review'} className="min-h-0 flex-1">
                <ReviewPane
                  tab={reviewShown}
                  onTab={chooseReview}
                  fixes={warnCount}
                  resume={doc.mode === 'form' ? printed : null}
                  plainResume={plainResume}
                  aiResume={aiResume}
                  layout={layout}
                  pdf={pdf}
                  checks={checks}
                  reading={reading}
                  job={doc.mode === 'form' && resume ? job : undefined}
                  onJobChange={setJob}
                  onOtherPost={otherPost}
                  onUnsurePost={unsurePost}
                  jd={jd}
                  onJdChange={setJd}
                  onAddSkill={doc.mode === 'form' && resume ? (k) => editResume(addSkill(resume, k), true) : undefined}
                  onCopyForJob={(link, post, page) => {
                    void startApplication(link, post, false, page)
                    if (isApplication(job) && job.status !== 'preparing') notify(`This one has been sent${job.company.trim() ? ` to ${job.company.trim()}` : ''} and stays as it is. The new job gets a copy of its own.`, 'hint')
                  }}
                  onForms={() => runSafe(() => actions.current.forms())}
                  onEmail={() => runSafe(applyByMail)}
                  onChat={() => runSafe(() => applyBy('chat'))}
                  data={doc.mode === 'form' ? resume?.data : undefined}
                  others={otherDocs}
                  onPutIn={(tip) => {
                    if (!resume) return
                    editResume({ ...resume, data: putIn(resume.data, tip) }, true)
                    const place = tip.first ? 'at the top of its job' : 'second in its job'
                    undoable(tip.instead ? 'Swapped. The line it replaces is set aside.' : tip.now === 'here' ? 'Moved to the top of its job.' : tip.now === 'aside' ? `Back in the resume, ${place}.` : `Added, ${place}.`)
                  }}
                  onSent={markSent}
                  onInterview={() => resume && readyHere()}
                  onWrite={(kind) => {
                    if (kind === 'referral') return runSafe(() => applyBy(kind))
                    const write = jobHere()
                    if (resume) writeNote(kind, { ...resume, job }, (sent) => write(job, afterNote(job, sent)))
                  }}
                  onUseAtsLayout={doc.mode === 'form' && resume ? () => editResume({ ...resume, template: ATS_TEMPLATE, font: null }, true) : undefined}
                  atsLayout={resume?.template === ATS_TEMPLATE && !resume.font}
                  settings={settings}
                  onOpenSettings={() => setDialog('settings')}
                  docKey={doc.key}
                  meets={resume ? meets : undefined}
                  onTailor={() => {
                    setAsked({ text: TAILOR })
                    setPane('assistant')
                  }}
                  onShow={(at) => reveal({ at })}
                />
              </div>
            )}
            {(pane === 'assistant' || helped) && (
              <div hidden={pane !== 'assistant'} className="min-h-0 flex-1">
                <AssistantPane
                  key={doc.key}
                  doc={doc.mode === 'form' ? resume : null}
                  tex={tex}
                  templates={templates}
                  contact={contact}
                  design={resume ? `template ${resume.template}, color ${resume.accent ?? 'default'}, size ${resume.page?.size ?? 'normal'}, paper ${resume.page?.paper ?? 'letter'}, one page ${resume.page?.onePage ? 'on' : 'off'}, ${layout ? `prints on ${layout.pages} page${layout.pages === 1 ? '' : 's'}` : 'length not known'}. Templates: ${templates.map((x) => x.id).join(', ')}` : layout ? `prints on ${layout.pages} page${layout.pages === 1 ? '' : 's'}` : ''}
                  broken={status.kind === 'error' ? diagnostics.filter((d) => d.severity === 'error').map((d) => `${d.line ? `Line ${d.line}: ` : ''}${d.message}`).join('\n') : ''}
                  jd={jd}
                  jdLink={job.link}
                  job={[job.role, job.company].filter((x) => x.trim()).join(' at ')}
                  settings={settings}
                  chatKey={doc.path ?? doc.key}
                  ask={asked}
                  onAsked={() => setAsked(null)}
                  name={name}
                  main={!resume || !isApplication(job)}
                  invited={job.status === 'interview'}
                  sent={isApplication(job) && job.status !== 'preparing'}
                  onCopy={resume ? copyThenAsk : undefined}
                  onEdits={doEdits}
                  onInstructions={(text) => {
                    if (docKeyRef.current !== doc.key) return
                    const { instructions: _was, ...rest } = resumeRef.current ?? resume!
                    editResume(text.trim() ? { ...rest, instructions: text } : rest)
                  }}
                  onSettings={async (patch) => setSettings(await window.api.setSettings(patch))}
                  onOpenSettings={() => setDialog('settings')}
                  onShow={(edit) => {
                    if (edit.do === 'replace') {
                      flushSync(() => setPane('write'))
                      const at = tex.indexOf(edit.text)
                      return at < 0 ? notify('That isn’t in the LaTeX any more.', 'hint') : editor.current?.goToLine(tex.slice(0, at).split('\n').length, true)
                    }
                    if (inLetter(edit)) return setPane('letter')
                    const at = resumeRef.current && placeOf(edit, resumeRef.current)
                    if (at) reveal({ at })
                    else notify('That isn’t in the resume any more.', 'hint')
                  }}
                  onJobPost={(text, link = '') => {
                    const post = justPost(text)
                    if (!resume) return setJd(post)
                    // A resume that is for no job stays so.
                    const compared = { ...job, post, link }
                    const now = isApplication(job) ? withPost(job, job, { post, link }, resume.page?.paper === 'a4') : compared
                    setJob(now)
                    if (job.post.trim()) otherPost(job, now)
                  }}
                  onMatch={() => openReview('job')}
                />
              </div>
            )}
            {notices.length > 0 && errors.length === 0 && (
              <ul className="anim-rise max-h-24 shrink-0 overflow-auto border-t border-line bg-warning-soft text-xs text-warning select-text">
                {notices.map((d, i) => (
                  <li key={i} className="flex gap-2 px-4 py-2">
                    <TriangleAlert size={14} className="mt-px shrink-0" /> {d.message}
                  </li>
                ))}
              </ul>
            )}
            {errors.length > 0 && (
              <ul className="anim-rise max-h-40 shrink-0 overflow-auto border-t border-line bg-danger-soft text-xs select-text">
                {errors.map((d, i) => (
                  <li key={i}>
                    <button
                      className="flex w-full gap-2 px-4 py-2 text-left text-fg transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                      onClick={() => d.line && doc?.mode === 'latex' && editor.current?.goToLine(d.line)}
                      title={doc?.mode === 'latex' && d.line ? 'Jump to this line' : undefined}
                    >
                      <CircleAlert size={14} className="mt-px shrink-0 text-danger" />
                      <span>
                        {d.line && doc?.mode === 'latex' && <span className="mr-1.5 font-mono font-medium text-danger">Line {d.line}</span>}
                        {d.message}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        }
        right={
          letterOn ? (
            <PdfPreview
              key="letter"
              pdf={letterPdf.pdf}
              docKey={letterKey!}
              compiling={letterPdf.status.kind === 'compiling'}
              failed={letterPdf.status.kind === 'error'}
              onLayout={setLetterLayout}
              handleRef={preview}
              info={<PageInfo status={letterPdf.status} errorCount={errors.length} layout={letterLayout} />}
            />
          ) : (
          <PdfPreview
            pdf={pdf}
            docKey={doc.key}
            empty={doc.mode === 'form' && !!printed && isBlank(printed)}
            compiling={status.kind === 'compiling'}
            failed={status.kind === 'error'}
            unasked={texHeld}
            onLayout={setLayout}
            onLocate={(c) => void locate(c)}
            handleRef={preview}
            info={<PageInfo status={status} errorCount={errors.length} layout={layout} onFit={doc.mode === 'form' && resume && layout && canFit(layout, resume.page) ? fitOnePage : undefined} />}
          />
          )
        }
      />
      )}
      </main>
      </div>
      </div>
      </div>

      {dialog === 'templates' && (
        <TemplatePicker
          onClose={() => setDialog(null)}
          onPick={(id, empty) => void startFrom(id, empty)}
          onBlank={() => void startBlank()}
          onImport={() => {
            setDialog(null)
            void actions.current.import()
          }}
        />
      )}
      {dialog === 'fonts' && (
        <FontPanel current={doc?.mode === 'form' ? (resume?.font ?? null) : null} sample={[person || 'Alex Morgan', (resume ?? formBackup?.resume)?.data.basics.headline || 'Office Manager', '2019 – 2026'].join('  ·  ')} onUse={useFontLatest} onClose={() => setDialog(null)} />
      )}
      {dialog === 'note' && note && (!note.on || note.on === doc?.key) && <NoteDialog kind={note.kind} doc={note.doc} attach={note.on ? attachment(note.on, note.kind) : undefined} onSent={(kind) => (note.sent(kind), kind === 'accept' && onAccepted(note.doc))} onError={(e) => notify(String(e), true)} onClose={() => setDialog(null)} />}
      {dialog === 'interview' && interview && (
        <Suspense fallback={null}>
          <InterviewDialog doc={interview.doc} onJob={interview.keep} onWrite={(kind, j) => writeNote(kind, { ...interview.doc, job: j }, (sent) => interview.keep(afterNote(j, sent)), interview.at)} onPractice={aiOff(settings) ? undefined : () => void practice()} onError={(e) => notify(String(e), true)} onClose={() => setDialog(null)} />
        </Suspense>
      )}
      {dialog === 'settings' && <SettingsDialog onClose={() => setDialog(null)} onSaved={setSettings} />}
      {dialog === 'palette' && <CommandPalette commands={commands.map((c) => ({ ...c, run: () => runSafe(c.run) }))} onClose={() => setDialog(null)} />}
      {dialog === 'application' && (
        <NewApplication key={applying} files={onlyResumes} current={doc && resume ? { name, abs: doc.path } : null} post={posted || (isApplication(job) ? '' : jd)} link={postLink.current} sent={sentPage.current} readLink={readLink.current} general={generalResume} a4={(resume ? resume.page?.paper : settings?.paper) === 'a4'} before={applications} onOpen={(abs) => (setDialog(null), openApplication(abs))} onCreate={newApplication} onClose={() => setDialog(null)} />
      )}
      {dialog === 'compare' && doc && (
        <CompareDialog
          path={doc.path}
          now={doc.mode === 'form' ? fileText(resume!) : tex}
          resume={resume}
          tex={tex}
          files={resumeFiles}
          start={compareWith.how}
          first={compareWith.first}
          templateName={templateName}
          onTake={(next) => editResume(next, true)}
          onUndo={() => void stepHistory('undo', true)}
          undo={compareUndo}
          onClose={() => setDialog(null)}
          onOpen={(abs) => {
            setDialog(null)
            void openRecent(abs)
          }}
          onRestore={async (content, when) => {
            const r = doc.mode === 'form' ? parseResume(content, Object.keys(renderers)) : null
            if (doc.mode === 'form' && !r) return notify('That version can’t be read.', true)
            // What you have now goes into the history first, and the version put back starts one of its own.
            if (dirty && doc.path)
              try {
                await actions.current.save()
              } catch {
                return
              }
            if (docKeyRef.current !== doc.key) return
            freshVersion.current = true
            if (r) editResume({ ...r, ...(resume?.job ? { job: resume.job } : {}) }, true)
            else (texAgain('Restoring an earlier version', texRef.current), editor.current?.setText(content))
            setDialog(null)
            setView('doc')
            notify(`Restored the version from ${when.replace(/^Today|^Yesterday/, (d) => d.toLowerCase())}.`)
          }}
        />
      )}
      {dialog === 'import' && importing && (
        <ImportDialog
          key={importing.file.name + importing.text.length}
          file={importing.file}
          text={importing.text}
          pictured={importing.pictured}
          settings={settings}
          templates={templates}
          onClose={() => setDialog(null)}
          onImport={async (data: ResumeData, template: string) => {
            if (!(await confirmDiscard())) return
            setDialog(null)
            const made = withTemplate({ ...newResume(template, importing.paper ?? settings?.paper), data }, template)
            const kept = await takeIn(made, resumeFileName(data.basics.name) ?? stem(importing.file.name))
            notify(kept ? 'Imported. Check that everything landed in the right place.' : 'Imported. Check each section, then save.')
          }}
        />
      )}

      {held && (
        <div className="anim-swap pointer-events-none fixed inset-0 z-[55] flex items-center justify-center bg-bg/70 p-8 backdrop-blur-[2px]" data-testid="held">
          <div className="flex max-w-md flex-col items-center rounded-2xl border-2 border-dashed border-accent bg-surface px-10 py-8 text-center shadow-pop">
            <FileDown size={26} className="mb-3 text-accent" />
            <span className="text-[15px] font-semibold">{held.does}</span>
            <span className="mt-1 text-[12.5px] text-fg-muted [overflow-wrap:anywhere]">{held.what}</span>
          </div>
        </div>
      )}

      {toast && (
        <div
          key={toast.msg}
          data-leaving={toast.leaving || undefined}
          role={toast.kind === 'error' ? 'alert' : 'status'}
          className="anim-toast fixed bottom-6 left-1/2 z-[60] flex max-w-[560px] -translate-x-1/2 items-center gap-2 rounded-xl border border-white/10 bg-neutral-900 px-4 py-2.5 text-[13px] text-white shadow-pop dark:bg-neutral-800"
        >
          {toast.kind === 'busy' ? (
            <Spinner size={13} />
          ) : toast.kind === 'error' ? (
            <CircleAlert size={14} className="shrink-0 text-red-400" />
          ) : toast.kind === 'hint' ? (
            <Info size={14} className="shrink-0 text-white/70" />
          ) : (
            <Check size={14} className="shrink-0 text-emerald-400" />
          )}
          <span className="min-w-0 select-text [overflow-wrap:anywhere]">{toast.msg}</span>
          {[toast.action, toast.other].map(
            (a) =>
              a && (
                <button
                  key={a.label}
                  className="ml-1 shrink-0 rounded-md bg-white/15 px-2 py-0.5 font-medium hover:bg-white/25"
                  onClick={() => {
                    dismissToast(null)
                    a.run()
                  }}
                >
                  {a.label}
                </button>
              )
          )}
          {!toast.other && (
            <button className="-mr-1 ml-1 flex h-6 w-6 items-center justify-center rounded text-white/60 hover:text-white" onClick={() => dismissToast(null)} aria-label="Dismiss">
              <X size={13} />
            </button>
          )}
        </div>
      )}
    </div>
  )
}

const ATS_TEMPLATE = 'classic'

type MenuItem =
  | { label: string; hint?: string; icon?: React.ReactNode; onSelect(): unknown }
  | { separator: true }
  | { heading: string }

function Menu({ label, trigger, items, primary, icon }: { label: string; trigger: React.ReactNode; items: MenuItem[]; primary?: boolean; icon?: boolean }) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  useMenu(open, list, () => setOpen(false), button)
  return (
    <div className="relative">
      <button
        ref={button}
        className={`btn ${primary ? 'btn-primary' : ''} ${icon ? 'btn-icon' : ''} ${open && !primary ? 'bg-surface-3' : ''}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title={icon ? label : undefined}
        onClick={() => setOpen(!open)}
      >
        {trigger}
      </button>
      {open && (
        <div ref={list} role="menu" className="anim-menu absolute right-0 top-[34px] z-30 min-w-52 rounded-xl border border-line bg-surface p-1 shadow-pop">
          {items.map((it, i) =>
            'separator' in it ? (
              <div key={i} className="my-1 h-px bg-line" />
            ) : 'heading' in it ? (
              <div key={i} className="px-2.5 pb-1 pt-1.5 text-[11px] font-medium text-fg-faint">{it.heading}</div>
            ) : (
              <button
                key={i}
                role="menuitem"
                className="no-ring flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] outline-none transition-colors hover:bg-surface-2 focus-visible:bg-surface-2"
                onClick={() => {
                  setOpen(false)
                  void Promise.resolve()
                    .then(() => it.onSelect())
                    .catch((e) => String(e) !== 'Error: cancelled' && window.dispatchEvent(new CustomEvent('rb-error', { detail: String(e) })))
                }}
              >
                {it.icon && <span className="text-fg-muted">{it.icon}</span>}
                <span className="truncate">{it.label}</span>
                {it.hint && <span className="kbd ml-auto pl-4">{it.hint}</span>}
              </button>
            )
          )}
        </div>
      )}
    </div>
  )
}

/** How the page stands: how many there are, and one press to pull a second one in. */
function PageInfo({ status, errorCount, layout, onFit }: { status: CompileStatus; errorCount: number; layout: PdfLayout | null; onFit?(): void }) {
  if (status.kind === 'error')
    return (
      <span className="flex items-center gap-1.5 whitespace-nowrap font-medium text-danger" data-testid="status">
        <CircleAlert size={13} /> {errorCount || 1} error{errorCount > 1 ? 's' : ''}
      </span>
    )
  if (!layout) return <span className="whitespace-nowrap text-fg-muted" data-testid="status">Updating…</span>
  // A few stray lines are a mistake, a second page of its own is a choice.
  const spill = layout.pages === 2 && layout.lastPageLines <= SMALL_OVERFLOW_LINES
  return (
    <span className="flex items-center gap-2 whitespace-nowrap" data-testid="status" data-state={status.kind} role="status">
      <span className={spill ? 'font-medium text-warning' : 'text-fg-muted'} data-testid={layout.pages > 1 ? 'overflow-badge' : undefined}>
        {layout.pages === 1 ? '1 page' : spill ? `${layout.lastPageLines} line${layout.lastPageLines === 1 ? '' : 's'} over` : `${layout.pages} pages`}
      </span>
      {onFit && (
        <button className={spill ? 'rounded-md bg-warning px-2 py-0.5 text-[11.5px] font-semibold text-warning-fg hover:opacity-90' : 'rounded-md px-1.5 py-0.5 text-[11.5px] font-medium text-fg hover:bg-surface-2'} onClick={onFit} data-testid="fit-page">
          Fit to one page
        </button>
      )}
    </span>
  )
}
