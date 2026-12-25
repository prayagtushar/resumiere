import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Check } from 'lucide-react'
import { dropItem, hasItem, withItem } from '../../../../shared/resume/editing'
import { gapsIn } from '../../../../shared/resume/gaps'
import type { IdeaKind } from '../../../../shared/resume/ideas'
import { skillsLeftOut } from '../../../../shared/resume/jd'
import type { Entry, ResumeData, SkillRow } from '../../../../shared/resume/types'
import { Dialog, Spinner } from '../ui'

type Lib = typeof import('../../../../shared/resume/ideas')

/** The ideas are a good 60 KB of text, read when somebody first asks for one. */
function useLib(): Lib | null {
  const [lib, setLib] = useState<Lib | null>(null)
  useEffect(() => {
    let stale = false
    void import('../../../../shared/resume/ideas').then((l) => !stale && setLib(l))
    return () => {
      stale = true
    }
  }, [])
  return lib
}

/** American spelling as written, or British for a resume on A4, the paper of everywhere else. */
const speller = (lib: Lib | null, a4: boolean): ((t: string) => string) => (lib && a4 ? lib.inBritish : (t) => t)

function JobSelect({ lib, a4, value, onChange }: { lib: Lib; a4: boolean; value: string; onChange(name: string): void }) {
  const names = useMemo(() => lib.allJobs().map((j) => j.name), [lib])
  return (
    <label className="flex min-w-0 flex-1 items-center gap-2.5 text-[12.5px] text-fg-muted">
      Job
      <select className="select h-8 min-w-0 flex-1 text-[13px]" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Any job</option>
        {names.map((n) => (
          <option key={n} value={n}>
            {speller(lib, a4)(n)}
          </option>
        ))}
      </select>
    </label>
  )
}

const Loading = (): ReactNode => (
  <div className="flex justify-center py-12 text-fg-muted">
    <Spinner size={16} />
  </div>
)

const escaped = (t: string): string => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Lines to start from for one job, school or project. Ticking one puts it in the resume, where its gaps get filled in. */
export function IdeasDialog({ entry, kind, a4, onChange, onClose }: { entry: Entry; kind: IdeaKind; a4: boolean; onChange(bullets: string[]): void; onClose(added: boolean): void }) {
  const lib = useLib()
  const [picked, setPicked] = useState<string | null>(null)
  const [added, setAdded] = useState(0)
  const byJob = kind === 'work' || kind === 'volunteer'
  const name = picked ?? (byJob ? lib?.jobLike(entry.title)?.name : undefined) ?? ''
  const job = byJob && name ? lib?.allJobs().find((j) => j.name === name) : undefined
  const any = { work: 'Any job', volunteer: 'Volunteering and clubs', education: 'School and university', projects: 'Projects' }[kind]
  const say = speller(lib, a4)
  const groups = lib ? [...(job ? [{ title: say(job.name), list: job.bullets.map(say) }] : []), { title: any, list: lib.anyIdeas(kind).map(say) }] : []

  const toggle = (text: string): void => {
    const on = entry.bullets.includes(text)
    const rest = on ? entry.bullets.filter((b) => b !== text) : [...entry.bullets.filter((b, i) => b.trim() || i < entry.bullets.length - 1), text]
    onChange(rest.length ? rest : [''])
    setAdded((n) => Math.max(0, n + (on ? -1 : 1)))
  }
  /** Taken earlier, with its gaps filled in since. */
  const used = (text: string): boolean => {
    const like = new RegExp(`^${lib!.ideaParts(text).map((p) => (p.gap ? '.+' : escaped(p.text))).join('')}[.;]?$`, 'i')
    return entry.bullets.some((b) => b !== text && like.test(b.trim()))
  }

  // Outside the form, so nothing in here counts as one of its fields.
  return createPortal(
    <Dialog
      title={`Ideas for ${entry.title.trim() ? `“${entry.title.trim()}”` : 'your bullets'}`}
      subtitle="Tick what you really did. You fill in the gaps next."
      width="max-w-2xl"
      tall
      onClose={() => onClose(added > 0)}
      footer={
        <>
          <span role="status" className="text-[12.5px] text-fg-muted">
            {added > 0 && `${added} added`}
          </span>
          <button className="btn btn-primary ml-auto" onClick={() => onClose(added > 0)}>
            {added > 0 ? 'Fill in the gaps' : 'Done'}
          </button>
        </>
      }
    >
      {!lib ? (
        <Loading />
      ) : (
        <div className="px-6 pb-6" data-testid="ideas">
          {byJob && (
            <div className="sticky top-0 z-10 -mx-6 flex bg-surface px-6 pb-3 pt-1">
              <JobSelect lib={lib} a4={a4} value={name} onChange={setPicked} />
            </div>
          )}
          {groups.map((g, n) => (
            <section key={g.title}>
              {/* The first list is what the window, or the choice above it, already names. */}
              {n > 0 && <h3 className="mb-1.5 mt-5 text-[12.5px] font-semibold">{g.title}</h3>}
              <ul aria-label={g.title} className="panel divide-y divide-line overflow-hidden">
                {g.list.map((text) => {
                  const on = entry.bullets.includes(text)
                  const before = !on && used(text)
                  return (
                    <li key={text}>
                      <button
                        role="checkbox"
                        aria-checked={on || before}
                        disabled={before}
                        title={before ? 'Already in this resume' : undefined}
                        className="group/idea flex w-full items-start gap-3 px-3.5 py-2.5 text-left text-[13px] leading-snug outline-offset-[-2px] transition-colors enabled:hover:bg-surface-2 disabled:text-fg-muted"
                        onClick={() => toggle(text)}
                      >
                        <span
                          className={`mt-px flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border transition-colors ${on || before ? 'border-accent bg-accent text-accent-fg' : 'border-line-strong group-hover/idea:border-accent'} ${before ? 'opacity-50' : ''}`}
                          aria-hidden
                        >
                          {(on || before) && <Check size={11} strokeWidth={3} />}
                        </span>
                        <span className="min-w-0">
                          {lib.ideaParts(text).map((p, i) =>
                            p.gap ? (
                              <span key={i} className="rounded bg-accent-soft px-0.5 text-accent">
                                {p.text}
                              </span>
                            ) : (
                              p.text
                            )
                          )}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </Dialog>,
    document.body
  )
}

/** Skills people in this job list, and the ones the resume mentions without listing them. */
export function SkillIdeasDialog({ rows, data, title, a4, onChange, onClose }: { rows: SkillRow[]; data: ResumeData; title: string; a4: boolean; onChange(row: number, value: string): void; onClose(): void }) {
  const lib = useLib()
  const [picked, setPicked] = useState<string | null>(null)
  // Fixed while the window is open, so nothing moves away from under the pointer once it is ticked.
  const [mentioned] = useState(() => skillsLeftOut(data).slice(0, 12))
  const blank = rows.findIndex((r) => !r.value.trim())
  const [into, setInto] = useState(blank >= 0 ? blank : Math.max(0, rows.findIndex((r) => /skill/i.test(r.label))))
  const to = Math.min(into, rows.length - 1)
  const job = lib && (picked === null ? lib.jobLike(title) : lib.allJobs().find((j) => j.name === picked))
  const say = speller(lib, a4)
  const listed = (job?.skills ?? []).map(say)
  const all = [mentioned, listed]
  const count = new Set(all.flat().filter((s) => rows.some((r) => hasItem(r.value, s)))).size

  const toggle = (skill: string): void => {
    const at = rows.findIndex((r) => hasItem(r.value, skill))
    if (at >= 0) onChange(at, dropItem(rows[at].value, skill))
    else onChange(to, withItem(rows[to].value, skill))
  }
  const chips = (list: string[]): ReactNode => (
    <div className="flex flex-wrap gap-2">
      {list.map((s) => {
        const on = rows.some((r) => hasItem(r.value, s))
        return (
          <button key={s} role="checkbox" aria-checked={on} className={`piece flex items-center gap-1.5 ${on ? '!border-accent !bg-accent-soft text-accent' : ''}`} onClick={() => toggle(s)}>
            {on && <Check size={12} strokeWidth={2.5} className="shrink-0" />}
            {s}
          </button>
        )
      })}
    </div>
  )

  return createPortal(
    <Dialog
      title="Ideas for skills"
      subtitle="Tick what you could back up in an interview."
      width="max-w-2xl"
      onClose={onClose}
      footer={
        <>
          <span role="status" className="text-[12.5px] text-fg-muted">
            {count > 0 && `${count} in your resume`}
          </span>
          <button className="btn btn-primary ml-auto" onClick={onClose}>
            Done
          </button>
        </>
      }
    >
      {!lib ? (
        <Loading />
      ) : (
        <div className="space-y-5 px-6 pb-6 pt-1" data-testid="skill-ideas">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <JobSelect lib={lib} a4={a4} value={job?.name ?? ''} onChange={setPicked} />
            {rows.length > 1 && (
              <label className="flex items-center gap-2.5 text-[12.5px] text-fg-muted">
                Add to
                <select className="select h-8 max-w-44 text-[13px]" value={to} onChange={(e) => setInto(Number(e.target.value))}>
                  {rows.map((r, i) => (
                    <option key={r.id} value={i}>
                      {r.label.trim() || `Group ${i + 1}`}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {mentioned.length > 0 && (
            <section>
              <h3 className="mb-2 text-[12.5px] font-semibold">In your resume, but not in your skills</h3>
              {chips(mentioned)}
            </section>
          )}
          {job ? (
            <section>
              <h3 className="mb-2 text-[12.5px] font-semibold">{say(job.name)}</h3>
              {chips(listed)}
            </section>
          ) : (
            !mentioned.length && <p className="py-6 text-center text-[13px] text-fg-muted">Choose a job to see the skills people list for it.</p>
          )}
        </div>
      )}
    </Dialog>,
    document.body
  )
}

/** A note under the bullet being written while it still has gaps. */
export function gapHint(text: string): string | null {
  const [first, more] = gapsIn(text)
  return first ? `Type over ${first.text}.${more ? ' Tab goes to the next gap.' : ''}` : null
}
