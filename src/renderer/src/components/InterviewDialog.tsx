import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CalendarPlus, Check, Copy, Mail, MessageSquareText } from 'lucide-react'
import { and } from '../../../shared/resume/draft'
import { prepare, prepText } from '../../../shared/resume/interview'
import { ahead, today, withStatus } from '../../../shared/resume/job'
import { noteKinds, type NoteKind } from '../../../shared/resume/note'
import type { JobInfo, ResumeDoc } from '../../../shared/resume/types'
import { DayField, TimeField } from './DayField'
import { addDay, Dialog, useCopy } from './ui'

const upper = (t: string): string => t[0].toUpperCase() + t.slice(1)

interface Props {
  doc: ResumeDoc
  onJob(job: JobInfo): void
  onWrite(kind: NoteKind, job: JobInfo): void
  /** Goes through the questions in the chat. Not with AI off. */
  onPractice?(): void
  onError(e: unknown): void
  onClose(): void
}
/** What to have ready for an interview: your own lines next to what the post asks for, and questions both ways. */
export function InterviewDialog({ doc, onJob, onWrite, onPractice, onError, onClose }: Props) {
  const [job, setJob] = useState(doc.job!)
  const a4 = doc.page?.paper === 'a4'
  const p = useMemo(() => prepare(doc), [doc])
  const [copied, copy] = useCopy(onError)

  // Kept as you go, and when the window closes before that.
  const owed = useRef<JobInfo | null>(null)
  const keep = useRef(onJob)
  keep.current = onJob
  const save = (): void => {
    if (owed.current) keep.current(owed.current)
    owed.current = null
  }
  useEffect(() => {
    const t = window.setTimeout(save, 700)
    return () => window.clearTimeout(t)
  }, [job])
  useEffect(() => save, [])
  const change = (part: Partial<JobInfo>): void => {
    owed.current = { ...job, ...part }
    setJob(owed.current)
  }

  /** One with a day is being interviewed for, wherever it stood before. */
  const pick = (interview: string): void => change({ ...(interview && /^(?:preparing|sent)$/.test(job.status) && withStatus(job, 'interview')), interview })

  return (
    <Dialog
      title="Get ready for the interview"
      subtitle={[job.role.trim(), job.company.trim()].filter(Boolean).join(', ')}
      width="max-w-2xl"
      tall
      onClose={onClose}
      footer={
        <>
          {!(job.interview && job.interview > today()) && (
            <button className="btn first:-ml-2.5" title="For the day after" onClick={() => (save(), onWrite('thanks', job))}>
              <Mail size={13} /> Say thanks…
            </button>
          )}
          {job.interview && noteKinds(job)[0] === 'confirm' && (
            <button className="btn first:-ml-2.5" title="A short email that says you will be there" onClick={() => (save(), onWrite('confirm', job))}>
              <Mail size={13} /> Confirm it…
            </button>
          )}
          {ahead(job.interview) && (
            <button className="btn first:-ml-2.5" title="With a reminder the day before" onClick={() => addDay(job, 'interview')}>
              <CalendarPlus size={13} /> Add to Calendar
            </button>
          )}
          <button className="btn btn-outline ml-auto" title="All of this as text, to print or keep on your phone" onClick={() => void copy(prepText(p, job, a4))}>
            {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? 'Copied' : 'Copy'}
          </button>
          <button className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </>
      }
    >
      <div className="space-y-7 px-6 pb-7 pt-1" data-testid="prep">
        <div className="grid grid-cols-[10.5rem_7.5rem_1fr] gap-3">
          <DayField label="Interview on" value={job.interview ?? ''} empty="Which day" a4={a4} onChange={pick} />
          <TimeField label="Starts at" value={job.interviewAt ?? ''} empty="What time" off={!job.interview} a4={a4} onChange={(interviewAt) => change({ interviewAt: interviewAt || undefined })} />
          <label className="block">
            <span className="label">Notes</span>
            <textarea className="field block min-h-9" rows={1} value={job.notes} placeholder="Where, and who you’ll meet" onChange={(e) => change({ notes: e.target.value })} />
          </label>
        </div>

        {p.stories.length > 0 && (
          <Part title={job.post.trim() ? 'What they ask for, and what you did' : 'What to tell them'} text="For each, be ready to say what the problem was, what you did, and what changed.">
            <ul className="panel divide-y divide-line">
              {p.stories.map((s) => (
                <li key={s.line} className="px-4 py-3">
                  {s.asked.length > 0 && <div className="mb-0.5 text-xs font-medium text-accent">{upper(and(s.asked))}</div>}
                  <div className="text-[13px] leading-relaxed">{s.line}</div>
                  {s.where && <div className="mt-0.5 text-xs text-fg-muted">{s.where}</div>}
                </li>
              ))}
            </ul>
            {p.named.length > 0 && (
              <Also names={p.named} title="Named on your resume, without an example">
                Think of a time you used {p.named.length > 1 ? 'each' : 'it'}.
              </Also>
            )}
            {p.missing.length > 0 && (
              <Also names={p.missing} title="Not on your resume">
                If they ask, name the closest thing you have done.
              </Also>
            )}
            {!job.post.trim() && <p className="mt-3 text-[12.5px] text-fg-muted">Paste the job post in Job match, and this shows what they ask for too.</p>}
          </Part>
        )}

        <Part
          title="Questions to expect"
          text="Say your answers out loud once. A minute each is enough."
          action={
            onPractice && (
              <button className="btn btn-outline" title="It asks one question at a time and says how to make each answer better" onClick={() => (save(), onPractice())}>
                <MessageSquareText size={13} /> Practice with the assistant
              </button>
            )
          }
        >
          <dl className="space-y-3">
            {p.questions.map((q) => (
              <div key={q.ask}>
                <dt className="text-[13px] font-medium">{q.ask}</dt>
                <dd className="mt-0.5 text-[12.5px] leading-relaxed text-fg-muted">{q.help}</dd>
              </div>
            ))}
          </dl>
        </Part>

        <Part title="What to ask them" text="Two or three of these show you are thinking about the job.">
          <ul className="list-disc space-y-1.5 pl-4 text-[13px] marker:text-fg-faint">
            {p.yours.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
        </Part>
      </div>
    </Dialog>
  )
}

function Part({ title, text, action, children }: { title: string; text: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="mb-2.5 flex items-center justify-between gap-4">
        <div>
          <h3 className="text-[13px] font-semibold">{title}</h3>
          <p className="mt-0.5 text-[12.5px] text-fg-muted">{text}</p>
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

function Also({ names, title, children }: { names: string[]; title: string; children: ReactNode }) {
  return (
    <p className="mt-3 text-[12.5px] leading-relaxed text-fg-muted">
      {title}: <span className="text-fg">{names.join(', ')}</span>. {children}
    </p>
  )
}
