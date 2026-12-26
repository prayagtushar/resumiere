import { useDeferredValue, useMemo, useRef, useState } from 'react'
import { Briefcase, Check, ClipboardCopy, ClipboardList, ExternalLink, Mail, MessagesSquare, Plus, X } from 'lucide-react'
import { DayField, OpenLink, openPost, Ring, useStartIn } from './ui'
import { STATUSES, isApplication, readPost, today, webLink, whenIs, withStatus } from '../../../shared/resume/job'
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
  field: 'Skill',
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
  /** The window with the resume in pieces, for an application form. */
  onForms?(): void
  onSent?(): void
  /** What to have ready for the interview, and the note after it. */
  onInterview?(): void
  onThanks?(): void
  a4?: boolean
}

export function JobMatch({ job, onJobChange, jd, onJdChange, resume, onAddSkill, onCopyForJob, onForms, onSent, onInterview, onThanks, a4 }: Props) {
  const deferredJd = useDeferredValue(jd)
  const deferredResume = useDeferredValue(resume)
  const m = useMemo(() => (deferredJd.trim() ? matchJob(deferredJd, deferredResume) : null), [deferredJd, deferredResume])
  const [copied, setCopied] = useState(false)
  const post = useRef<HTMLTextAreaElement>(null)
  useStartIn(post, !jd.trim())

  // A general resume isn't for one job, so the job post comes first and the
  // tracking fields wait until they're used or asked for.
  const tracked = !!job && (!!(job.sent || job.link || job.notes) || isApplication(job))
  const [track, setTrack] = useState(tracked)
  if (tracked && !track) setTrack(true)

  const missing = m?.keywords.filter((k) => !k.found && !k.coveredBy) ?? []
  const have = m?.keywords.filter((k) => k.found || k.coveredBy) ?? []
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
            <DayField label="Sent on" value={job.sent} empty="Not sent yet" first={today()} onChange={(sent) => onJobChange({ ...job, sent })} />
            <label className="block">
              <span className="label">Link</span>
              <span className="relative block">
                <input className={`field ${webLink(job.link) ? 'pr-9' : ''}`} value={job.link} placeholder="Where it was posted" onChange={(e) => onJobChange({ ...job, link: e.target.value })} />
                {webLink(job.link) && <OpenLink url={webLink(job.link)!} className="absolute right-1 top-1/2 -translate-y-1/2" />}
              </span>
            </label>
            <label className="block">
              <span className="label">Notes</span>
              <textarea className="field block" rows={1} value={job.notes} placeholder="Contact, salary…" onChange={(e) => onJobChange({ ...job, notes: e.target.value })} />
            </label>
          </div>
        )}
        {job && onForms && onSent && isApplication(job) && job.status === 'preparing' && (
          <div className="mx-4 mt-4 flex flex-wrap items-center gap-x-1 rounded-xl bg-accent-soft px-1.5 pb-1.5 pt-2" data-testid="apply">
            <div className="w-full px-2 text-[12.5px] font-medium">Ready to apply?</div>
            {webLink(job.link) && (
              <button className="btn h-7 px-2" onClick={() => openPost(webLink(job.link)!)} title={webLink(job.link)!}>
                <ExternalLink size={13} /> Open the post
              </button>
            )}
            <button className="btn h-7 px-2" onClick={onForms} title="Copy for online forms: a small window over your browser with this resume in pieces, one click to copy each">
              <ClipboardList size={13} /> Fill in the form
            </button>
            <button className="btn h-7 px-2" onClick={onSent}>
              <Check size={13} /> Mark as sent
            </button>
          </div>
        )}
        {job && onInterview && onThanks && job.status === 'interview' && (
          <div className="mx-4 mt-4 flex flex-wrap items-center gap-x-1 rounded-xl bg-accent-soft px-1.5 pb-1.5 pt-2" data-testid="interview">
            <div className="w-full px-2 text-[12.5px] font-medium">{job.interview ? `Interview ${whenIs(job.interview, a4)}` : 'Interview coming up?'}</div>
            <button className="btn h-7 px-2" onClick={onInterview} title="What they ask for and what you did that shows it, with the questions to expect">
              <MessagesSquare size={13} /> Get ready
            </button>
            <button className="btn h-7 px-2" onClick={onThanks} title="A thank-you note for the day after">
              <Mail size={13} /> Say thanks
            </button>
          </div>
        )}
        <div className="flex flex-col p-4 pb-2">
          <span className="label">Job post</span>
          <textarea
            ref={post}
            data-testid="jd-input"
            aria-label="Job post"
            className="field h-36 resize-y font-[inherit] text-[12.5px] [field-sizing:fixed]"
            placeholder="Paste the full job post here, including the requirements and “nice to have” sections."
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
                  <button className="btn text-fg-muted" title="Add the company, status and date sent to this resume" onClick={() => {
                    setTrack(true)
                    const { company, role } = readPost(jd)
                    if (company || role) onJobChange({ ...job, company, role })
                  }}>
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
              <Missing title="Missing, and required" items={missing.filter((k) => k.required)} onAddSkill={onAddSkill} />
              <Missing title="Missing, nice to have" items={missing.filter((k) => !k.required)} onAddSkill={onAddSkill} />
              <Covered items={have} />
            </div>
          )}
        </div>
      </div>
    </>
  )
}

function Missing({ title, items, onAddSkill }: { title: string; items: KeywordMatch[]; onAddSkill?(k: KeywordMatch): void }) {
  if (!items.length) return null
  return (
    <section>
      <h2 className="mb-1.5 text-[12px] font-semibold text-fg-muted">{title}</h2>
      <ul className="space-y-px">
        {items.map((k) => (
          <li key={k.name} data-keyword={k.name} data-found={false} className="flex min-h-8 items-center gap-2.5 rounded-lg px-2 py-1 hover:bg-surface-2">
            <span className="h-4 w-4 shrink-0 rounded-full border-[1.5px] border-line-strong" />
            <span className="text-[13px] font-medium">{k.name}</span>
            <span className="text-[11px] text-fg-faint">
              {KIND_LABEL[k.kind]}
              {k.mentions > 1 && ` · ${k.mentions}× in post`}
            </span>
            {onAddSkill && k.kind !== 'term' && (
              <button className="btn ml-auto h-6 px-2 text-[11.5px] text-accent" aria-label={`Add ${k.name} to Skills`} title="Adds it to your Skills section. Only add skills you actually have." onClick={() => onAddSkill(k)}>
                <Plus size={12} /> Skills
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

function Covered({ items }: { items: KeywordMatch[] }) {
  if (!items.length) return null
  return (
    <section>
      <h2 className="mb-2 text-[12px] font-semibold text-fg-muted">Already in your resume ({items.length})</h2>
      <ul className="flex flex-wrap gap-1.5">
        {items.map((k) => (
          <li key={k.name} data-keyword={k.name} data-found className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-[12px]">
            <Check size={12} strokeWidth={2.5} className="shrink-0 text-success" />
            {k.name}
            {k.coveredBy && <span className="text-fg-muted">({k.coveredBy} counts)</span>}
          </li>
        ))}
      </ul>
    </section>
  )
}
