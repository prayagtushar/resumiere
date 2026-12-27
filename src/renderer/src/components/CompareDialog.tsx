import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { FileText, History, Undo2 } from 'lucide-react'
import type { FileNode, FileVersion } from '../../../shared/ipc'
import { diffLines, diffResumes, wordDiff, type Change } from '../../../shared/resume/diff'
import { parseResume } from '../../../shared/resume/parse'
import { shownResume } from '../../../shared/resume/shown'
import { renderers } from '../../../shared/resume/templates'
import type { ResumeDoc } from '../../../shared/resume/types'
import { Dialog, Segmented, Spinner } from './ui'

export type CompareWith = 'versions' | 'files'

interface Props {
  path: string | null
  /** What the file holds now; the version that is the same is not an earlier one. */
  now: string
  /** The open document: a resume, or LaTeX text. */
  resume: ResumeDoc | null
  tex: string
  files: { node: FileNode; abs: string }[]
  start: CompareWith
  /** The other file to begin with. */
  first?: string
  templateName(id: string): string
  onRestore(content: string, when: string): unknown
  /** The open resume with one thing the way the other one has it. */
  onTake(next: ResumeDoc): void
  /** Takes the last one of those back. */
  onUndo(): void
  /** What ⌘Z does while this is open. */
  undo: RefObject<(() => void) | null>
  onOpen(abs: string): void
  onClose(): void
}

const dayStart = (d: Date): number => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
export function whenLabel(at: number, now = new Date()): string {
  const d = new Date(at)
  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  const days = Math.round((dayStart(now) - dayStart(d)) / 86_400_000)
  if (days <= 0) return `Today, ${time}`
  if (days === 1) return `Yesterday, ${time}`
  return `${d.toLocaleDateString([], { day: 'numeric', month: 'short', ...(d.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }) })}, ${time}`
}

export function CompareDialog(p: Props) {
  const [mode, setMode] = useState<CompareWith>(p.start)
  const [versions, setVersions] = useState<FileVersion[] | null>(null)
  const [picked, setPicked] = useState<string | null>(null)
  const [other, setOther] = useState<{ key: string; content: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const ext = p.resume ? '.resume' : '.tex'
  const files = p.files.filter((f) => f.node.name.endsWith(ext) && f.abs !== p.path)

  useEffect(() => {
    if (!p.path) return setVersions([])
    window.api
      .listVersions(p.path)
      .then(async (all) => {
        const newest = all[0] && (await window.api.readVersion(p.path!, all[0].id).catch(() => null))
        setVersions(newest === p.now ? all.slice(1) : all)
      })
      .catch(() => setVersions([]))
    // Only as it opens: the list shouldn't shift while you read it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.path])
  const choices = mode === 'versions' ? (versions ?? []).map((v) => v.id) : files.map((f) => f.abs)
  const first = (mode === 'files' && choices.find((c) => c === p.first)) || (choices[0] ?? null)
  useEffect(() => setPicked(first), [mode, first])
  useEffect(() => {
    setError(null)
    if (!picked || !p.path) return setOther(null)
    let stale = false
    const read = mode === 'versions' ? window.api.readVersion(p.path, picked) : window.api.peekFile(picked)
    read.then((content) => !stale && setOther({ key: picked, content })).catch((e) => !stale && setError(String(e)))
    return () => {
      stale = true
    }
  }, [picked, mode, p.path])

  const ready = other && other.key === picked
  const changes = useMemo((): Change[] | null => {
    if (!other) return null
    // Always from the other one to the open one, so what you wrote here reads as added.
    if (!p.resume) return diffLines(other.content, p.tex)
    const them = parseResume(other.content, Object.keys(renderers))
    return them && diffResumes(shownResume(them), shownResume(p.resume), p.templateName, them)
  }, [other, p.resume, p.tex, p.templateName])
  /** How many were taken over since this was opened. */
  const [taken, setTaken] = useState(0)
  const take = (c: Change): void => {
    p.onTake(c.take!(p.resume!))
    setTaken((n) => n + 1)
  }
  const takeBack = (): void => {
    p.onUndo()
    setTaken((n) => n - 1)
  }
  p.undo.current = taken ? takeBack : null
  useEffect(() => () => void (p.undo.current = null), [])
  // The list is about what prints. A version can also differ in what is hidden or set aside.
  const same = useMemo((): boolean => {
    if (!other || !p.resume) return other?.content === p.tex
    const them = parseResume(other.content, Object.keys(renderers))
    const all = ({ job: _job, ...r }: ResumeDoc): string => JSON.stringify(r)
    return !!them && all(them) === all(p.resume)
  }, [other, p.resume, p.tex])
  const label = mode === 'versions' ? whenLabel(versions?.find((v) => v.id === picked)?.at ?? 0) : (files.find((f) => f.abs === picked)?.node.name.replace(/\.resume$/, '') ?? '')

  return (
    <Dialog
      title={mode === 'versions' ? 'Version history' : 'Compare with another resume'}
      width="max-w-4xl"
      tall
      onClose={p.onClose}
      footer={
        picked && ready ? (
          <>
            <span className="flex min-w-0 flex-1 items-center gap-2 text-xs text-fg-muted" role="status">
              {taken > 0 ? (
                <>
                  <span className="truncate">{`${taken === 1 ? 'One change' : `${taken} changes`} made to the resume you have open.`}</span>
                  <button className="btn btn-outline h-7 shrink-0" title="Undo (⌘Z)" onClick={takeBack}>
                    <Undo2 size={13} /> Undo
                  </button>
                </>
              ) : (
                <span className="truncate">{mode === 'versions' ? 'Restoring keeps what you have now in the history, and ⌘Z undoes it.' : 'Green is only in the resume you have open. Crossed out is only in the other one.'}</span>
              )}
            </span>
            {mode === 'versions' ? (
              <button className="btn btn-primary" disabled={same || changes === null} onClick={() => p.onRestore(other.content, label)}>
                Restore this version
              </button>
            ) : (
              <button className="btn btn-outline" onClick={() => p.onOpen(picked)}>
                Open {label}
              </button>
            )}
          </>
        ) : undefined
      }
    >
      <div className="flex h-full min-h-0 border-t border-line">
        <div className="flex w-56 shrink-0 flex-col border-r border-line">
          <div className="p-3">
            <Segmented<CompareWith>
              label="Compare with"
              value={mode}
              onChange={(m) => {
                // A file's path means nothing as a version, and the other way round.
                setPicked(null)
                setMode(m)
              }}
              options={[
                { value: 'versions', label: 'Earlier' },
                { value: 'files', label: 'Other files' }
              ]}
            />
          </div>
          <ul className="min-h-0 flex-1 overflow-auto px-2 pb-3">
            {(mode === 'versions' ? (versions ?? []).map((v) => ({ key: v.id, name: whenLabel(v.at), sub: '' })) : files.map((f) => ({ key: f.abs, name: f.node.name.replace(/\.resume$/, ''), sub: f.node.path.split('/').slice(0, -1).join(' / ') }))).map((c) => (
              <li key={c.key}>
                <button
                  aria-pressed={c.key === picked}
                  onClick={() => setPicked(c.key)}
                  className={`w-full rounded-lg px-2.5 py-2 text-left text-[12.5px] transition-colors ${c.key === picked ? 'bg-accent-soft font-medium text-accent' : 'hover:bg-surface-2'}`}
                >
                  <span className="block truncate" title={c.name}>
                    {c.name}
                  </span>
                  {c.sub && <span className="block truncate text-[11px] font-normal text-fg-muted">{c.sub}</span>}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="min-w-0 flex-1 select-text overflow-x-auto overflow-y-scroll bg-bg px-5 py-4" data-testid="changes" tabIndex={0} role="region" aria-label="Changes">
          {error ? (
            <p className="text-xs text-danger">{error}</p>
          ) : !picked ? (
            versions === null ? (
              <Spinner size={16} />
            ) : (
              <Empty mode={mode} saved={!!p.path} />
            )
          ) : !ready ? null : changes === null ? (
            <p className="text-[13px] text-fg-muted">That file can’t be read as a resume.</p>
          ) : changes.length === 0 ? (
            <p className="mx-auto max-w-80 py-10 text-center text-[13px] leading-relaxed text-fg-muted">
              {!same ? 'What prints is the same. They differ in text that is hidden or set aside.' : mode === 'versions' ? 'Same as what you have now.' : 'No differences.'}
            </p>
          ) : (
            <Changes
              changes={changes}
              title={mode === 'versions' ? `Changed since ${label.replace(/^Today|^Yesterday/, (d) => d.toLowerCase())}` : `How this resume differs from ${label}`}
              mono={!p.resume}
              // What only the open one has is there on purpose, or it was added since.
              does={(c) => (c.before === null && !c.moved ? (mode === 'versions' ? 'Take out' : null) : mode === 'versions' ? 'Bring back' : 'Use here')}
              onTake={take}
            />
          )}
        </div>
      </div>
    </Dialog>
  )
}

function Empty({ mode, saved }: { mode: CompareWith; saved: boolean }) {
  const Icon = mode === 'versions' ? History : FileText
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 px-8 text-center">
      <Icon size={22} className="text-fg-faint" />
      <div className="text-[13.5px] font-semibold">{mode === 'versions' ? 'No earlier versions yet' : 'Nothing to compare with'}</div>
      <p className="max-w-72 text-xs leading-relaxed text-fg-muted">
        {mode === 'versions'
          ? saved
            ? 'Versions are kept on this Mac as you save. Edit this resume and they will show up here.'
            : 'Save this resume first. After that, versions are kept on this Mac as you edit.'
          : 'Make a copy of this resume for a job, and see here how the two differ.'}
      </p>
    </div>
  )
}

function Changes({ changes, title, mono, does, onTake }: { changes: Change[]; title: string; mono: boolean; does(c: Change): string | null; onTake(c: Change): void }) {
  const box = useRef<HTMLDivElement>(null)
  /** The row goes once it is the same in both; the keyboard goes on to the next. */
  const take = (c: Change, button: HTMLElement): void => {
    const i = [...box.current!.querySelectorAll('[data-take]')].indexOf(button)
    onTake(c)
    requestAnimationFrame(() => {
      if (document.activeElement !== document.body) return
      const left = box.current?.querySelectorAll<HTMLElement>('[data-take]')
      ;(left?.[Math.min(i, left.length - 1)] ?? document.querySelector<HTMLElement>('[data-testid="changes"]'))?.focus()
    })
  }
  const groups: { where: string; list: Change[] }[] = []
  for (const c of changes) {
    const g = groups.find((x) => x.where === c.where)
    if (g) g.list.push(c)
    else groups.push({ where: c.where, list: [c] })
  }
  return (
    <>
      <h3 className="text-[13px] font-semibold">{title}</h3>
      <p className="mb-3 text-xs text-fg-muted">
        {changes.length} change{changes.length === 1 ? '' : 's'}
      </p>
      <div ref={box} className="space-y-4">
        {groups.map((g) => (
          <section key={g.where}>
            <h4 className="mb-1.5 text-[12px] font-medium text-fg-muted">{g.where}</h4>
            <ul className={`panel divide-y divide-line ${mono ? 'font-mono text-[11.5px]' : 'text-[12.5px]'}`}>
              {g.list.map((c, i) => (
                <li key={i} className="flex gap-3 px-3.5 py-2.5 leading-relaxed">
                  {c.what && <span className="w-24 shrink-0 text-xs leading-[1.7] text-fg-muted">{c.what}</span>}
                  <span className="min-w-0 flex-1 whitespace-pre-wrap [overflow-wrap:anywhere]">
                    {c.before === null ? (
                      <ins className="diff-new">{c.after}</ins>
                    ) : c.after === null ? (
                      <del className="diff-cut">{c.before}</del>
                    ) : (
                      wordDiff(c.before, c.after).map((w, n) => (w.kind === 'same' ? w.text : w.kind === 'cut' ? <del key={n} className="diff-cut">{w.text}</del> : <ins key={n} className="diff-new">{w.text}</ins>))
                    )}
                  </span>
                  {c.take && does(c) && (
                    <button data-take className="btn btn-outline -my-0.5 -mr-1 h-6 shrink-0 px-2 text-[12px]" aria-label={`${does(c)}: ${(c.before ?? c.after)!.slice(0, 80)}`} onClick={(e) => take(c, e.currentTarget)}>
                      {does(c)}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  )
}
