import { useDeferredValue, useMemo, useState } from 'react'
import { Briefcase, Check, ClipboardCopy, Plus, X } from 'lucide-react'
import { Ring } from './ui'
import { STATUSES, isApplication, today, withStatus } from '../../../shared/resume/job'
import type { JobInfo, JobStatus } from '../../../shared/resume/types'
import { matchJob, type KeywordKind, type KeywordMatch } from '../../../shared/resume/jd'

const KIND_LABEL: Record<KeywordKind, string> = {
  language: 'Language',
  framework: 'Framework',
  cloud: 'Cloud & DevOps',
  data: 'Data',
  ai: 'AI / ML',
  tool: 'Tool',
  practice: 'Practice',
  term: 'From the post'
}

interface Props {
  /** The application this resume is for; absent for LaTeX files, which can't store one. */
  job?: JobInfo
  onJobChange?(job: JobInfo): void
  jd: string
  onJdChange(jd: string): void
  resume: string
  onAddSkill?(k: KeywordMatch): void
  /** Make a copy of this resume for the job. */
  onCopyForJob?(): void
}

export function JobMatch({ job, onJobChange, jd, onJdChange, resume, onAddSkill, onCopyForJob }: Props) {
  const deferredJd = useDeferredValue(jd)
  const deferredResume = useDeferredValue(resume)
  const m = useMemo(() => (deferredJd.trim() ? matchJob(deferredJd, deferredResume) : null), [deferredJd, deferredResume])
  const [copied, setCopied] = useState(false)

  // A general resume isn't for one job, so the job post comes first and the
  // tracking fields wait until they're used or asked for.
  const tracked = !!job && (!!(job.sent || job.link || job.notes) || isApplication(job))
  const [track, setTrack] = useState(tracked)
  if (tracked && !track) setTrack(true)

  const missing = m?.keywords.filter((k) => !k.found && !k.coveredBy) ?? []
  const required = m?.keywords.filter((k) => k.required) ?? []
  const nice = m?.keywords.filter((k) => !k.required) ?? []
  const tone = !m ? '' : m.score >= 75 ? 'text-success' : m.score >= 50 ? 'text-warning' : 'text-danger'

  return (
    <>
      <div className="flex flex-col">
        {job && onJobChange && track && (
          <div className="grid grid-cols-2 gap-3 px-4 pt-4" data-testid="job-details">
            <label className="block">
              <span className="label">Company</span>
              <input className="field" autoFocus={!tracked} value={job.company} placeholder="Who this version is for" onChange={(e) => onJobChange({ ...job, company: e.target.value })} />
            </label>
            <label className="block">
              <span className="label">Role</span>
              <input className="field" value={job.role} placeholder="Job title in the post" onChange={(e) => onJobChange({ ...job, role: e.target.value })} />
            </label>
            <label className="block">
              <span className="label">Status</span>
              <select className="select h-9 w-full" value={job.status} onChange={(e) => onJobChange(withStatus(job, e.target.value as JobStatus))}>
                {STATUSES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="label">Sent on</span>
              {job.sent ? (
                <input className="field h-9" type="date" value={job.sent} onChange={(e) => onJobChange({ ...job, sent: e.target.value })} />
              ) : (
                // An empty date box shows today's date on macOS, as if it were filled in.
                <button type="button" className="field h-9 text-left text-fg-muted" onClick={() => onJobChange({ ...job, sent: today() })}>
                  Not sent yet
                </button>
              )}
            </label>
            <label className="block">
              <span className="label">Link</span>
              <input className="field" value={job.link} placeholder="Where it was posted" onChange={(e) => onJobChange({ ...job, link: e.target.value })} />
            </label>
            <label className="block">
              <span className="label">Notes</span>
              <input className="field" value={job.notes} placeholder="Contact, salary, next step" onChange={(e) => onJobChange({ ...job, notes: e.target.value })} />
            </label>
          </div>
        )}
        <div className="flex flex-col p-4 pb-2">
          <span className="label">Job post</span>
          <textarea
            data-testid="jd-input"
            aria-label="Job post"
            className="field h-36 resize-y font-[inherit] text-[12.5px] [field-sizing:fixed]"
            placeholder={'Paste the full job post here, including the requirements and "nice to have" sections.'}
            value={jd}
            onChange={(e) => onJdChange(e.target.value)}
          />
          {(jd || (job && onJobChange && !track)) && (
            <div className="mt-2 flex items-center gap-2">
              {job && onJobChange && !track && (
                <>
                  {onCopyForJob && (
                    <button className="btn btn-outline" title="Tailor a copy and keep this resume as it is" onClick={onCopyForJob}>
                      <Briefcase size={13} /> Copy for this job…
                    </button>
                  )}
                  <button className="btn text-fg-muted" title="Add the company, status and date sent to this resume" onClick={() => setTrack(true)}>
                    Track on this resume
                  </button>
                </>
              )}
              {jd && (
                <button className="btn text-fg-muted" onClick={() => onJdChange('')}>
                  <X size={13} /> Clear
                </button>
              )}
            </div>
          )}
        </div>

        <div className="p-4 pt-2" data-testid="jd-results">
          {!m && (
            <div className="panel mt-1 p-4 text-[12.5px] leading-relaxed text-fg-muted">
              <div className="mb-1 text-[13px] font-semibold text-fg">See how well you match a job</div>
              Paste the job post above. You get the skills it asks for, which ones your resume already shows, and which are missing. This happens on your Mac, and the post is saved with this resume. It’s sent to an AI only if you use one, such as the coach.
            </div>
          )}
          {m && m.keywords.length === 0 && <p className="text-xs text-fg-muted">No skills or repeated terms found yet. Paste more of the post.</p>}
          {m && m.keywords.length > 0 && (
            <div className="anim-rise space-y-5">
              <div className="flex items-center gap-4">
                <Ring value={m.score} className={tone} />
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-semibold" data-testid="jd-score">
                    {m.score}% keyword match
                  </div>
                  <div className="mt-0.5 text-xs leading-relaxed text-fg-muted">
                    {missing.length === 0
                      ? 'Every keyword is covered.'
                      : `${missing.length} missing. Add the ones you genuinely have, in a bullet that shows how you used them; ATS filters and recruiters both look for them.`}
                    {m.years.length > 0 && <> Asks for {m.years.join(', ')} of experience.</>}
                  </div>
                </div>
                {missing.length > 0 && (
                  <button
                    className="btn btn-outline shrink-0"
                    onClick={() => {
                      navigator.clipboard
                        .writeText(missing.map((k) => `- ${k.name}`).join('\n'))
                        .then(() => {
                          setCopied(true)
                          setTimeout(() => setCopied(false), 1500)
                        })
                        .catch(() => {})
                    }}
                  >
                    {copied ? <Check size={13} /> : <ClipboardCopy size={13} />} {copied ? 'Copied' : 'Copy'}
                  </button>
                )}
              </div>
              <Group title="Required" items={required} onAddSkill={onAddSkill} />
              <Group title="Nice to have" items={nice} onAddSkill={onAddSkill} />
            </div>
          )}
        </div>
      </div>
    </>
  )
}

function Group({ title, items, onAddSkill }: { title: string; items: KeywordMatch[]; onAddSkill?(k: KeywordMatch): void }) {
  if (!items.length) return null
  items = [...items].sort((a, b) => Number(!!(a.found || a.coveredBy)) - Number(!!(b.found || b.coveredBy)))
  const have = items.filter((k) => k.found || k.coveredBy).length
  return (
    <section>
      <h3 className="mb-1.5 flex items-center gap-2 text-[12px] font-semibold text-fg-muted">
        {title}
        <span className="normal-case tracking-normal">
          {have}/{items.length}
        </span>
      </h3>
      <ul className="space-y-px">
        {items.map((k) => (
          <li key={k.name} data-keyword={k.name} data-found={k.found || !!k.coveredBy} className="group flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-surface-2">
            <span
              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                k.found || k.coveredBy ? 'bg-success text-success-fg' : 'border-[1.5px] border-line-strong'
              }`}
            >
              {(k.found || k.coveredBy) && <Check size={10} strokeWidth={3} />}
            </span>
            <span className={`text-[13px] ${k.found || k.coveredBy ? 'text-fg-muted' : 'font-medium'}`}>{k.name}</span>
            <span className="text-[11px] text-fg-faint">
              {KIND_LABEL[k.kind]}
              {k.mentions > 1 && ` · ${k.mentions}× in post`}
              {k.coveredBy && ` · ${k.coveredBy} counts`}
            </span>
            {!k.found && !k.coveredBy && onAddSkill && k.kind !== 'term' && (
              <button
                className="btn ml-auto h-6 px-2 text-[11.5px] text-accent opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100"
                title="Append to your Skills section. Only add skills you actually have."
                onClick={() => onAddSkill(k)}
              >
                <Plus size={12} /> Skills
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
