import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Briefcase, FolderOpen, Plus } from 'lucide-react'
import type { FileNode } from '../../../shared/ipc'
import { daysSince, isApplication, needsFollowUp, STATUSES, withStatus } from '../../../shared/resume/job'
import { matchJob, resumeText } from '../../../shared/resume/jd'
import { parseResume } from '../../../shared/resume/parse'
import { shownResume } from '../../../shared/resume/shown'
import { renderers } from '../../../shared/resume/templates'
import type { JobInfo, JobStatus, ResumeDoc } from '../../../shared/resume/types'
import { Spinner } from './ui'

export interface ResumeFile {
  node: FileNode
  abs: string
}

interface Props {
  files: ResumeFile[]
  hasFolder: boolean
  /** The open document, whose edits may not be on disk yet. */
  open: { abs: string; resume: ResumeDoc } | null
  backTo: string | null
  onBack(): void
  onOpen(abs: string): void
  onNew(): void
  onChooseFolder(): void
  onSetJob(abs: string, job: JobInfo): Promise<void>
  /** A new status put a row in another group: say which, and offer to take it back. */
  onMoved(text: string, undo: () => void): void
}

interface Row {
  abs: string
  file: string
  job: JobInfo
  match: number | null
}

const GROUPS: { title: string; has(j: JobInfo): boolean }[] = [
  { title: 'Time to follow up', has: (j) => needsFollowUp(j) },
  { title: 'Interviewing', has: (j) => j.status === 'interview' },
  { title: 'Offers', has: (j) => j.status === 'offer' },
  { title: 'Preparing', has: (j) => j.status === 'preparing' },
  { title: 'Waiting to hear', has: (j) => j.status === 'sent' && !needsFollowUp(j) },
  { title: 'Closed', has: (j) => j.status === 'closed' }
]

const groupOf = (j: JobInfo): string => GROUPS.find((g) => g.has(j))!.title

const rowOf = (abs: string, name: string, r: ResumeDoc): Row | null => {
  if (!isApplication(r.job)) return null
  let m: ReturnType<typeof matchJob> | null = null
  try {
    m = r.job.post.trim() ? matchJob(r.job.post, resumeText(shownResume(r))) : null
  } catch {
    // One post that can't be read must not empty the whole list.
  }
  return { abs, file: name.replace(/\.resume$/, ''), job: r.job, match: m?.keywords.length ? m.score : null }
}

export function Applications(p: Props) {
  const [disk, setDisk] = useState<Record<string, Row | null> | null>(null)
  // Reread only what changed: the key carries each file's modified time.
  const key = p.files.map((f) => `${f.abs}:${f.node.modified}`).join('|')
  useEffect(() => {
    let stale = false
    void (async () => {
      const next: Record<string, Row | null> = {}
      await Promise.all(
        p.files.map(async (f) => {
          const r = await window.api
            .peekFile(f.abs)
            .then((c) => parseResume(c, Object.keys(renderers)))
            .catch(() => null)
          next[f.abs] = r && rowOf(f.abs, f.node.name, r)
        })
      )
      if (!stale) setDisk(next)
    })()
    return () => {
      stale = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const rows = useMemo(() => {
    const all = { ...disk }
    if (p.open) all[p.open.abs] = rowOf(p.open.abs, p.open.abs.split('/').pop()!, p.open.resume)
    return Object.values(all)
      .filter((r): r is Row => !!r)
      .sort((a, b) => (b.job.sent || '9').localeCompare(a.job.sent || '9') || a.job.company.localeCompare(b.job.company))
  }, [disk, p.open])

  const [filter, setFilter] = useState('')
  const wanted = filter.toLowerCase().split(/\s+/).filter(Boolean)
  const shown = rows.filter((r) => wanted.every((w) => `${r.job.company} ${r.job.role} ${r.file}`.toLowerCase().includes(w)))

  const put = (r: Row, job: JobInfo): void => {
    setDisk((d) => ({ ...d, [r.abs]: { ...r, job } }))
    void p.onSetJob(r.abs, job)
  }
  // The row is drawn anew in its other group; the keyboard goes along with it.
  const list = useRef<HTMLDivElement>(null)
  const went = useRef<string | null>(null)
  useEffect(() => {
    if (went.current) list.current?.querySelector<HTMLElement>(`[data-abs="${CSS.escape(went.current)}"] select`)?.focus()
    went.current = null
  })
  const setStatus = (r: Row, status: JobStatus, el: HTMLElement): void => {
    const job = withStatus(r.job, status)
    if (document.activeElement === el) went.current = r.abs
    put(r, job)
    if (groupOf(job) !== groupOf(r.job)) p.onMoved(`${r.job.company || r.file} is now under “${groupOf(job)}”.`, () => put(r, r.job))
  }

  return (
    <div className="h-full overflow-auto bg-bg" data-testid="applications">
      <div className="mx-auto max-w-4xl px-8 pb-16 pt-6">
        {p.backTo && (
          <button className="btn -ml-2.5 mb-2 text-fg-muted" onClick={p.onBack}>
            <ArrowLeft size={14} /> {p.backTo}
          </button>
        )}
        <div className="mb-6 flex items-end gap-4">
          <div className="min-w-0 flex-1">
            <h1 className="text-[22px] font-semibold tracking-tight">Applications</h1>
            <p className="text-[13px] text-fg-muted">Each one is its own copy of your resume, kept in your folder.</p>
          </div>
          {(rows.length > 8 || filter) && (
            <input type="search" className="find-field h-8 w-52 shrink-0" aria-label="Filter by company or role" placeholder="Filter by company or role" value={filter} onChange={(e) => setFilter(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setFilter('')} />
          )}
          {p.hasFolder && (
            <button className="btn btn-primary h-8" onClick={p.onNew}>
              <Plus size={14} /> New application
            </button>
          )}
        </div>

        {!p.hasFolder ? (
          <Blank icon={<FolderOpen size={22} />} title="Choose a folder first" text="Applications are resume files in a folder you pick, so you always have them." action="Choose folder…" onAction={p.onChooseFolder} />
        ) : disk === null ? (
          <div className="flex justify-center py-16 text-fg-muted">
            <Spinner size={18} />
          </div>
        ) : rows.length === 0 ? (
          <Blank icon={<Briefcase size={22} />} title="Keep track of where you’ve applied" text="Start with a company and a job post. You get a copy of your resume to tailor, a keyword match, and a reminder to follow up after a week." action="New application" onAction={p.onNew} />
        ) : (
          <div ref={list} className="space-y-6">
            {!shown.length && <p className="py-10 text-center text-[13px] text-fg-muted">No application matches “{filter.trim()}”.</p>}
            {GROUPS.map((g) => {
              const list = shown.filter((r) => g.has(r.job))
              if (!list.length) return null
              return (
                <section key={g.title}>
                  <h2 className="mb-2 text-[13px] font-semibold">
                    {g.title} <span className="font-normal text-fg-muted">{list.length}</span>
                  </h2>
                  <ul className="panel divide-y divide-line">
                    {list.map((r) => (
                      <li key={r.abs} data-abs={r.abs} data-application={r.job.company} className="flex items-center gap-4 pr-3 transition-colors first:rounded-t-xl last:rounded-b-xl hover:bg-surface-2">
                        <button className="min-w-0 flex-1 rounded-xl py-3 pl-4 text-left" onClick={() => p.onOpen(r.abs)} title={`Open ${r.file}`}>
                          <span className="block truncate text-[13.5px] font-medium">{r.job.company || r.file}</span>
                          <span className="block truncate text-xs text-fg-muted">{r.job.role || r.file}</span>
                        </button>
                        {r.match !== null && (
                          <span className="w-20 shrink-0 text-right text-xs tabular-nums text-fg-muted" title="Keywords from the job post your resume shows">
                            {r.match}% match
                          </span>
                        )}
                        <span className="w-28 shrink-0 text-right text-xs text-fg-muted">{sentLabel(r.job)}</span>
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

function sentLabel(j: JobInfo): string {
  const d = daysSince(j.sent)
  if (d === null || j.status === 'preparing') return ''
  return d <= 0 ? 'Sent today' : d === 1 ? 'Sent yesterday' : `Sent ${d} days ago`
}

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
