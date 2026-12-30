import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Briefcase, Copy, FolderOpen, Mail, MessagesSquare, Plus } from 'lucide-react'
import type { FileNode } from '../../../shared/ipc'
import { applicationTable, closesWhen, closingSoon, daysSince, hasFollowed, interviewed, interviewWhen, isApplication, needsFollowUp, sentLabel, sentOn, STATUSES, today, webLink, withStatus } from '../../../shared/resume/job'
import { matchJob, resumeText } from '../../../shared/resume/jd'
import { shownResume } from '../../../shared/resume/shown'
import { afterNote, noteKinds, type NoteKind } from '../../../shared/resume/note'
import type { JobInfo, JobStatus, ResumeDoc } from '../../../shared/resume/types'
import { OpenLink, quoted, Spinner } from './ui'

export interface ResumeFile {
  node: FileNode
  abs: string
}

interface Props {
  /** The resumes in the folder by full path, or null while they are read. */
  docs: ReadonlyMap<string, ResumeDoc> | null
  hasFolder: boolean
  /** The open document, whose edits may not be on disk yet. */
  open: { abs: string; resume: ResumeDoc } | null
  backTo: string | null
  onBack(): void
  onOpen(abs: string): void
  onNew(): void
  onChooseFolder(): void
  /** Only what changed between the two is written. */
  onSetJob(abs: string, was: JobInfo, now: JobInfo): Promise<void>
  /** A new status put a row in another group: say which, and offer to take it back. */
  onMoved(text: string, undo: () => void): void
  /** The list went to the clipboard, or not. */
  onCopied(text: string, failed?: boolean): void
  /** Write to them; `sent` is for when that is done, and says what it was in the end. */
  onNote(kind: NoteKind, doc: ResumeDoc, sent: (kind: NoteKind) => void, abs: string): void
  /** What to have ready for the interview; `keep` saves its day and notes. */
  onInterview(doc: ResumeDoc, keep: (job: JobInfo) => void, abs: string): void
}

interface Row {
  abs: string
  file: string
  job: JobInfo
  doc: ResumeDoc
}

/** What can't wait comes first. */
const GROUPS: { title: string; has(j: JobInfo): boolean }[] = [
  { title: 'Closing soon', has: (j) => closingSoon(j) },
  { title: 'Offers', has: (j) => j.status === 'offer' },
  { title: 'Interviewing', has: (j) => j.status === 'interview' && !needsFollowUp(j) },
  { title: 'Time to follow up', has: (j) => needsFollowUp(j) },
  { title: 'Preparing', has: (j) => j.status === 'preparing' },
  { title: 'Waiting to hear', has: (j) => j.status === 'sent' },
  { title: 'Closed', has: (j) => j.status === 'closed' }
]

const groupOf = (j: JobInfo): string => GROUPS.find((g) => g.has(j))!.title

/** The order of interviews: a thank-you to write, then the next ones by day, then those without a day, then the ones behind you. */
const turn = (j: JobInfo): string => `${interviewed(j) ? (hasFollowed(j) ? 3 : 0) : j.interview ? 1 : 2}${j.interview ?? ''}${j.interviewAt ?? ''}`

const lastCall = (j: JobInfo): string => (j.closes ? `${j.closes < today() ? 2 : 0}${j.closes}` : '1')

/** How many of the post's keywords each resume shows, worked out once for each version of it. */
const matches = new WeakMap<ResumeDoc, number | null>()
const workOut = (r: ResumeDoc): void => {
  let m: ReturnType<typeof matchJob> | null = null
  try {
    m = r.job?.post.trim() ? matchJob(r.job.post, resumeText(shownResume(r))) : null
  } catch {
    // One post that can't be read must not empty the whole list.
  }
  matches.set(r, m?.keywords.length ? m.score : null)
}

export function Applications(p: Props) {
  // A new status shows at once, until its file has been written and read again.
  const [changed, setChanged] = useState<Record<string, { doc: ResumeDoc; job: JobInfo } | undefined>>({})
  const rows = useMemo(
    () =>
      [...new Map([...(p.docs ?? []), ...(p.open ? [[p.open.abs, p.open.resume] as const] : [])])]
        .flatMap(([abs, doc]): Row[] => {
          const job = changed[abs]?.doc === doc ? changed[abs].job : doc.job
          return isApplication(job) ? [{ abs, file: abs.split('/').pop()!.replace(/\.resume$/, ''), job, doc }] : []
        })
        .sort((a, b) => (sentOn(b.job) || '9').localeCompare(sentOn(a.job) || '9') || a.job.company.localeCompare(b.job.company)),
    [p.docs, p.open, changed]
  )

  // Hundreds of posts take a while to read. The list doesn't wait for that, nor does the window.
  const [, setWorked] = useState(0)
  useEffect(() => {
    let timer = 0
    let shown = performance.now()
    const work = (): void => {
      const until = performance.now() + 30
      const next = (): Row | undefined => rows.find((r) => !matches.has(r.doc))
      for (let r = next(); r && performance.now() < until; r = next()) workOut(r.doc)
      const more = !!next()
      if (!more || performance.now() - shown > 400) {
        shown = performance.now()
        setWorked((n) => n + 1)
      }
      if (more) timer = window.setTimeout(work)
    }
    if (rows.some((r) => !matches.has(r.doc))) timer = window.setTimeout(work)
    return () => window.clearTimeout(timer)
  }, [rows])

  const [filter, setFilter] = useState('')
  const wanted = filter.toLowerCase().split(/\s+/).filter(Boolean)
  const shown = rows.filter((r) => wanted.every((w) => `${r.job.company} ${r.job.role} ${r.file} ${r.job.notes}`.toLowerCase().includes(w)))

  const sentLately = rows.filter((r) => (daysSince(sentOn(r.job)) ?? 7) < 7).length
  const copyList = async (): Promise<void> => {
    const { html, text } = applicationTable(shown.map((r) => ({ ...r.job, company: r.job.company || r.file })))
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }) })])
      p.onCopied(`Copied ${shown.length} ${shown.length === 1 ? 'application' : 'applications'}. Paste into a spreadsheet, a document or an email.`)
    } catch {
      p.onCopied('The list couldn’t be copied. Try again.', true)
    }
  }
  const put = (r: Row, job: JobInfo, was = r.job): void => {
    setChanged((c) => ({ ...c, [r.abs]: { doc: r.doc, job } }))
    void p.onSetJob(r.abs, was, job).catch(() => setChanged((c) => ({ ...c, [r.abs]: undefined })))
  }
  // The row is drawn anew in its other group; the keyboard goes along with it.
  const list = useRef<HTMLDivElement>(null)
  const went = useRef<string | null>(null)
  useEffect(() => {
    if (went.current) list.current?.querySelector<HTMLElement>(`[data-abs="${CSS.escape(went.current)}"] select`)?.focus()
    went.current = null
  })
  const setStatus = (r: Row, status: JobStatus, el: HTMLElement): void => {
    if (document.activeElement === el) went.current = r.abs
    change(r, withStatus(r.job, status))
  }
  const writeTo = (r: Row): void =>
    p.onNote(needsFollowUp(r.job) ? 'follow-up' : noteKinds(r.job)[0], { ...r.doc, job: r.job }, (kind) => {
      went.current = r.abs
      change(r, afterNote(r.job, kind))
    }, r.abs)
  const change = (r: Row, job: JobInfo): void => {
    put(r, job)
    if (groupOf(job) !== groupOf(r.job)) p.onMoved(`${r.job.company || r.file} is now under “${groupOf(job)}”.`, () => put(r, r.job, job))
  }

  return (
    <div className="h-full overflow-auto bg-bg" data-testid="applications">
      <div className="mx-auto max-w-4xl px-8 pb-16 pt-6">
        {p.backTo && (
          <button className="btn -ml-2.5 mb-2 text-fg-muted" onClick={p.onBack}>
            <ArrowLeft size={14} /> {p.backTo}
          </button>
        )}
        <div className="@container mb-6 flex items-end gap-2">
          <div className="mr-2 min-w-0 flex-1">
            <h1 className="text-[22px] font-semibold tracking-tight">Applications</h1>
            <p className="text-balance text-[13px] text-fg-muted">
              {rows.length ? `${rows.length === 1 ? '1 application' : `${rows.length} applications`}, ${sentLately || 'none'} sent in the last 7 days` : 'Each one is its own copy of your resume, kept in your folder.'}
            </p>
          </div>
          {(rows.length > 8 || filter) && (
            <input type="search" className="find-field h-8 w-52 shrink-0" aria-label="Filter by company or role" placeholder="Filter by company or role" value={filter} onChange={(e) => setFilter(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setFilter('')} />
          )}
          {rows.length > 0 && (
            <button className="btn h-8 text-fg-muted" disabled={!shown.length} onClick={() => void copyList()} title="Copy the list as a table, for a spreadsheet or a work-search report" aria-label="Copy list">
              <Copy size={14} /> <span className="hidden @3xl:inline">Copy list</span>
            </button>
          )}
          {p.hasFolder && (
            <button className="btn btn-primary h-8" onClick={p.onNew}>
              <Plus size={14} /> New application
            </button>
          )}
        </div>

        {!p.hasFolder ? (
          <Blank icon={<FolderOpen size={22} />} title="Choose a folder first" text="Applications are resume files in a folder you pick, so you always have them." action="Choose folder…" onAction={p.onChooseFolder} />
        ) : !p.docs ? (
          <div className="flex justify-center py-16 text-fg-muted">
            <Spinner size={18} />
          </div>
        ) : rows.length === 0 ? (
          <Blank icon={<Briefcase size={22} />} title="Keep track of where you’ve applied" text="Start with a company and a job post. You get a copy of your resume to tailor, a keyword match, and a reminder to follow up after a week." action="New application" onAction={p.onNew} />
        ) : (
          <div ref={list} className="space-y-6">
            {!shown.length && <p className="py-10 text-center text-[13px] text-fg-muted">No application matches {quoted(filter.trim())}.</p>}
            {GROUPS.map((g) => {
              const list = shown.filter((r) => groupOf(r.job) === g.title)
              if (!list.length) return null
              if (g.title === 'Interviewing') list.sort((a, b) => turn(a.job).localeCompare(turn(b.job)))
              // The next to close first, then those without a day, then those that have closed.
              if (g.title === 'Closing soon' || g.title === 'Preparing') list.sort((a, b) => lastCall(a.job).localeCompare(lastCall(b.job)))
              return (
                <section key={g.title}>
                  <h2 className="mb-2 text-[13px] font-semibold">
                    {g.title} <span className="font-normal text-fg-muted">{list.length}</span>
                  </h2>
                  <ul className="panel @container divide-y divide-line">
                    {list.map((r) => (
                      <li key={r.abs} data-abs={r.abs} data-application={r.job.company} className="flex items-center gap-3 pr-3 transition-colors first:rounded-t-xl last:rounded-b-xl hover:bg-surface-2">
                        <button className="min-w-0 flex-1 rounded-xl py-3 pl-4 text-left" onClick={() => p.onOpen(r.abs)} title={`Open ${r.file}`}>
                          <span className="block truncate text-[13.5px] font-medium">{r.job.company || r.file}</span>
                          <span className="block truncate text-xs text-fg-muted">{[interviewLabel(r), closesWhen(r.job, r.doc.page?.paper === 'a4'), r.job.role || r.file, sentLabel(r.job)].filter(Boolean).join(' · ')}</span>
                          {r.job.notes.trim() && <span className="mt-0.5 block truncate text-xs text-fg-muted">{r.job.notes.trim().split('\n')[0]}</span>}
                        </button>
                        {(needsFollowUp(r.job) || (interviewed(r.job) && !hasFollowed(r.job))) && (
                          <button className="btn btn-outline h-7 shrink-0 text-xs" onClick={() => writeTo(r)}>
                            <Mail size={12} /> {needsFollowUp(r.job) ? 'Follow up' : 'Say thanks'}
                          </button>
                        )}
                        {r.job.status === 'offer' && (
                          <button className="btn btn-outline h-7 shrink-0 text-xs" title="Accept, ask for time or for more, or decline" onClick={() => writeTo(r)}>
                            <Mail size={12} /> Answer
                          </button>
                        )}
                        {r.job.status === 'interview' && !interviewed(r.job) && (
                          <button className="btn btn-outline h-7 shrink-0 text-xs" onClick={() => p.onInterview({ ...r.doc, job: r.job }, (job) => put(r, job), r.abs)}>
                            <MessagesSquare size={12} /> Get ready
                          </button>
                        )}
                        {/* Nothing to do now, but there may be something to say. */}
                        {(r.job.status === 'sent' || r.job.status === 'interview' || r.job.status === 'closed') && noteKinds(r.job).length > 0 && !needsFollowUp(r.job) && !(interviewed(r.job) && !hasFollowed(r.job)) && (
                          <button className="btn btn-icon h-7 w-7 shrink-0 text-fg-muted" title="Write to them" aria-label={`Write to ${r.job.company || r.file}`} onClick={() => writeTo(r)}>
                            <Mail size={13} />
                          </button>
                        )}
                        {matches.get(r.doc) != null && (
                          <span className="hidden w-[72px] shrink-0 text-right text-xs tabular-nums text-fg-muted @2xl:block" title="Keywords from the job post your resume shows">
                            {matches.get(r.doc)}% match
                          </span>
                        )}
                        <span className="w-7 shrink-0">{webLink(r.job.link) && <OpenLink url={webLink(r.job.link)!} />}</span>
                        <select className="select w-32 shrink-0" aria-label={`Status of ${r.job.company || r.file}`} value={r.job.status} onChange={(e) => setStatus(r, e.target.value as JobStatus, e.target)}>
                          {STATUSES.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                      </li>
                    ))}
                  </ul>
                </section>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

/** Before the role, so a narrow window can't cut it off. */
const interviewLabel = ({ job, doc }: Row): string => (job.status === 'interview' && job.interview ? `Interview ${interviewWhen(job, doc.page?.paper === 'a4')}` : '')

function Blank({ icon, title, text, action, onAction }: { icon: React.ReactNode; title: string; text: string; action: string; onAction(): void }) {
  return (
    <div className="panel flex flex-col items-center gap-2 px-8 py-14 text-center">
      <span className="mb-1 flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-accent">{icon}</span>
      <div className="text-[15px] font-semibold">{title}</div>
      <p className="max-w-96 text-[12.5px] leading-relaxed text-fg-muted">{text}</p>
      <button className="btn btn-primary mt-2" onClick={onAction}>
        {action}
      </button>
    </div>
  )
}
