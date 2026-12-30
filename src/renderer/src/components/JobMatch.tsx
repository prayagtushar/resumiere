import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { ArrowLeftRight, ArrowUpToLine, Briefcase, CalendarPlus, Check, ChevronDown, ClipboardCopy, ClipboardList, Clock, ExternalLink, Mail, MessageCircle, MessagesSquare, Pencil, Plus, Sparkles, TrendingUp, Undo2, X } from 'lucide-react'
import { cameIn, kin, onlyLink, samePost, withPost, type Kin, type PagePost } from '../lib/postPage'
import { PostBox } from './PostBox'
import { PostSays, type Does } from './PostSays'
import { DayField } from './DayField'
import { addDay, OpenLink, openPost, quoted, Ring, thenNext, useCopy, useStartIn } from './ui'
import { worked } from '../../../shared/resume/askedFor'
import { applyAddress, chatNumber } from '../../../shared/resume/byMail'
import { and } from '../../../shared/resume/draft'
import { unmark } from '../../../shared/resume/exports'
import { howToApply, type Demand } from '../../../shared/resume/howToApply'
import { fitFirst, written, type Tip } from '../../../shared/resume/ownLines'
import { STATUSES, ahead, closesWhen, emptyJob, interviewWhen, isApplication, needsFollowUp, sentLabel, sentOn, today, webLink, withStatus } from '../../../shared/resume/job'
import { jobNow } from '../../../shared/resume/leaving'
import { noteKinds, NOTES, type NoteKind } from '../../../shared/resume/note'
import { closingDay, readPost } from '../../../shared/resume/readPost'
import type { JobInfo, JobStatus, ResumeData, ResumeDoc } from '../../../shared/resume/types'
import { matchJob, skillLabel, type KeywordKind, type KeywordMatch } from '../../../shared/resume/jd'

/** What an ordinary skill is needs no saying. */
const KIND_LABEL: Partial<Record<KeywordKind, string>> = {
  language: 'Language',
  framework: 'Framework',
  cloud: 'Cloud & DevOps',
  data: 'Data',
  ai: 'AI / ML',
  tool: 'Software',
  program: 'Software',
  practice: 'Practice',
  credential: 'License or certificate',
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
  /** Another post came in, and `now` is the job with it. `is` tells what that is to the job there was. */
  onOtherPost?(was: JobInfo, now: JobInfo, is: Kin): void
  /** One came in for an application that was sent, and nobody can tell whether it is about that job. `now` is how it would be. */
  onUnsurePost?(was: JobInfo, now: JobInfo): void
  /** Make a copy of this resume for the job, whose post was at this link. With the `post` of another job, that one gets the
   *  copy. `page` is what its site told. */
  onCopyForJob?(link: string, post?: string, page?: PagePost): void
  /** The window with the resume in pieces, for an application form. */
  onForms?(): void
  /** An email to apply with, for a post that gives an address. */
  onEmail?(): void
  /** Applies in a WhatsApp chat. */
  onChat?(): void
  /** The resume with all it holds, and the other ones: they have the lines worth using here. */
  data?: ResumeData
  others?: { name: string; doc: ResumeDoc }[]
  onPutIn?(tip: Tip): void
  onSent?(): void
  /** What to have ready for the interview. */
  onInterview?(): void
  /** An email to them: about the interview, for news, or in answer to an offer. */
  onWrite?(kind: NoteKind): void
  /** Ask the AI app for edits that fit the post; there when one is set up, and `ai` is its name. */
  onTailor?(): void
  /** What does what the post asks for, where the app can. */
  meets?(d: Demand): Does[]
  ai?: string
  a4?: boolean
}

/** Something to compare with. A link alone says where the post is, not what it asks for. */
const isPost = (text: string): boolean => !!text.trim() && !onlyLink(text)
/** Enough to be a post of its own, and not just the first words of one. */
const isWhole = (text: string): boolean => text.trim().length > 30 && !onlyLink(text)

export function JobMatch({ job, onJobChange, onOtherPost, onUnsurePost, jd, onJdChange, resume, onAddSkill, onCopyForJob, onForms, onEmail, onChat, data, others, onPutIn, onSent, onInterview, onWrite, onTailor, meets, ai, a4 }: Props) {
  const deferredJd = useDeferredValue(jd)
  const deferredResume = useDeferredValue(resume)
  const m = useMemo(() => (isPost(deferredJd) ? matchJob(deferredJd, deferredResume) : null), [deferredJd, deferredResume])
  const [copied, copyText] = useCopy()
  const post = useRef<HTMLTextAreaElement>(null)
  const results = useRef<HTMLDivElement>(null)
  useStartIn(post, !isPost(jd))
  // A post that is already there makes way for what it asks for.
  const [folded, setFolded] = useState(isPost(jd))
  if (folded && !jd.trim()) setFolded(false)
  const pane = useRef<HTMLDivElement>(null)
  const saved = useRef(jd)
  saved.current = jd
  /** The job with the last post that was here. Cleared or not, the next one takes its place. */
  const last = useRef(emptyJob())
  if (jd !== last.current.post && isWhole(jd)) last.current = { ...emptyJob(), ...job, post: jd }
  // Out of sight, behind another pane.
  useEffect(() => {
    const o = new ResizeObserver(() => {
      if (pane.current?.clientHeight) return
      setEdit(false)
      if (isPost(saved.current)) setFolded(true)
    })
    o.observe(pane.current!)
    return () => o.disconnect()
  }, [])

  // A general resume isn't for one job, so the job post comes first and the
  // tracking fields wait until they're used or asked for.
  const tracked = !!job && (!!(sentOn(job) || job.link || job.notes) || isApplication(job))
  const [track, setTrack] = useState(tracked)
  /** Where the post was read from. A resume that isn't for one job doesn't keep it. */
  const [postAt, setPostAt] = useState('')
  if (tracked && !track) setTrack(true)

  /** The job at a glance, or its fields: until both are filled in, and when asked for. */
  const whole = !!(job?.company.trim() && job.role.trim())
  const [edit, setEdit] = useState(!whole)
  const fields = edit || !whole
  const company = useRef<HTMLInputElement>(null)
  const pencil = useRef<HTMLButtonElement>(null)
  const link = job ? webLink(job.link) : null

  const deferredData = useDeferredValue(data)
  const shows = useMemo(() => (m?.years.length && deferredData ? worked(deferredData, new Date(), true) : ''), [m, deferredData])
  // A resume that isn't for one job keeps the order that suits them all.
  const mine = !!job && isApplication(job)
  /** They have it already: nothing in it can be put better for them now. */
  const gone = mine && job.status !== 'preparing'
  const [had, first] = useMemo((): [Tip[], Tip[]] => {
    if (!mine || gone || !deferredData || !m) return [[], []]
    const had = written(deferredData, deferredJd, m.keywords, others ?? [])
    return [had, fitFirst(deferredData, deferredJd).filter((t) => !had.some((h) => h.entry === t.entry && (h.line === t.line || h.first)))]
  }, [mine, gone, deferredData, deferredJd, m, others])
  const asks = useMemo(() => (isPost(deferredJd) && !gone ? howToApply(deferredJd).filter((d) => !d.listed) : []), [deferredJd, gone])
  /** What has been sent to one employer isn't turned into an application to the next: that one gets a copy of its own. A post
   *  that may be either is asked about, and the one it was sent for stays meanwhile. */
  const held = (post: string, link = '', page?: PagePost): boolean => {
    const was = last.current
    if (!gone || !onCopyForJob || !was.post.trim()) return false
    const is = post ? kin(was, job, post, { ...(page ?? readPost(post)), link }) : link === job.link ? 'text' : 'another'
    if (is === 'text' || is === 'same') return false
    // It was cleared to make room for the new one.
    if (saved.current !== was.post) onJdChange(was.post)
    if (is === 'unsure' && onUnsurePost) onUnsurePost({ ...job, post: was.post }, { ...job, post, link: job.link || link })
    else onCopyForJob(link, post, page)
    return true
  }
  /** The job by the posts that were replaced here. With the text of one back, by undo or pasted again, its link and day are back. */
  const were = useRef(new Map<string, JobInfo>())
  const take = (post: Parameters<typeof withPost>[2]): void => {
    if (!job || !onJobChange) return
    const was = { ...job, post: last.current.post || job.post }
    const is = readPost(post.post)
    const what = kin(last.current, job, post.post, { company: post.company || is.company, role: post.role || is.role, link: post.link })
    const back = were.current.get(post.post)
    were.current.set(was.post, was)
    const now = gone
      ? { ...job, post: post.post, link: job.link || (post.link ?? '') }
      : back
        ? { ...job, post: post.post, company: back.company, role: back.role, link: back.link, closes: back.closes }
        : withPost(job, last.current, post, a4)
    onJobChange(now)
    if (!back && was.post.trim()) onOtherPost?.(was, now, what)
  }
  const address = useMemo(() => applyAddress(deferredJd), [deferredJd])
  const chat = useMemo(() => chatNumber(deferredJd), [deferredJd])
  const missing = m?.keywords.filter((k) => !k.found && !k.coveredBy && !k.said) ?? []
  const said = m?.keywords.filter((k) => k.said || implied(k)) ?? []
  const have = m?.keywords.filter((k) => k.found || (k.coveredBy && !implied(k))) ?? []
  const tone = !m ? '' : m.score >= 75 ? 'text-success' : m.score >= 50 ? 'text-warning' : 'text-danger'

  const lists = ([['Missing, and required', missing.filter((k) => k.required)], ['Missing, nice to have', missing.filter((k) => !k.required)]] as [string, KeywordMatch[]][]).filter(([, items]) => items.length)
  const copy = (
    <button
      className="btn -my-1 ml-auto h-6 px-2 text-[11.5px] text-fg-muted"
      title="Copy everything that is missing"
      onClick={() => void copyText(missing.map((k) => `- ${skillLabel(k.name)}`).join('\n'))}
    >
      {copied ? <Check size={12} /> : <ClipboardCopy size={12} />} {copied ? 'Copied' : 'Copy list'}
    </button>
  )

  const status = (className: string): ReactNode =>
    job && (
      <select className={`select ${className}`} aria-label="Status" value={job.status} onChange={(e) => onJobChange?.(withStatus(job, e.target.value as JobStatus))}>
        {STATUSES.map((s) => (
          <option key={s.id} value={s.id}>
            {s.label}
          </option>
        ))}
      </select>
    )
  /** What comes next for this job, and the ways to do it. */
  const step: { id: string; title: ReactNode; keep?: boolean; ways: ReactNode } | null =
    !job || !mine
      ? null
      : job.status === 'preparing' && onForms && onSent
        ? {
            id: 'apply',
            title: <>Ready to apply?{job.closes && <span className="font-normal text-fg-muted"> {closesWhen(job, a4)}.</span>}</>,
            keep: ahead(job.closes),
            ways: (
              <>
                {link && (
                  <button className="btn h-7 px-2" onClick={() => openPost(link)} title={link}>
                    <ExternalLink size={13} /> Open the post
                  </button>
                )}
                {onEmail && address && (
                  <button className="btn h-7 px-2" onClick={onEmail} title={`They ask for resumes at ${address}. Opens an email with yours`}>
                    <Mail size={13} /> Email it
                  </button>
                )}
                {onChat && chat && (
                  <button className="btn h-7 px-2" onClick={onChat} title={`They take resumes on WhatsApp at ${chat}. Opens a chat with a few lines from you`}>
                    <MessageCircle size={13} /> WhatsApp it
                  </button>
                )}
                <button className="btn h-7 px-2" onClick={onForms} title="Copy for online forms: a small window over your browser with this resume in pieces, one click to copy each">
                  <ClipboardList size={13} /> Fill in the form
                </button>
                <button className="btn h-7 px-2" onClick={onSent}>
                  <Check size={13} /> Mark as sent
                </button>
              </>
            )
          }
        : job.status === 'interview' && onInterview && onWrite
          ? {
              id: 'interview',
              title: job.interview ? `Interview ${interviewWhen(job, a4)}` : 'Interview coming up?',
              ways: (
                <>
                  <button className="btn h-7 px-2" onClick={onInterview} title="What they ask for and what you did that shows it, with the questions to expect">
                    <MessagesSquare size={13} /> Get ready
                  </button>
                  {ahead(job.interview) && (
                    <button className="btn h-7 px-2" onClick={() => addDay(job, 'interview')} title="With a reminder the day before">
                      <CalendarPlus size={13} /> Add to Calendar
                    </button>
                  )}
                  {noteKinds(job)[0] === 'confirm' && (
                    <button className="btn h-7 px-2" onClick={() => onWrite('confirm')} title="A short email that says you will be there">
                      <Mail size={13} /> Confirm
                    </button>
                  )}
                  {!(job.interview && job.interview > today()) && (
                    <button className="btn h-7 px-2" onClick={() => onWrite('thanks')} title="A thank-you note for the day after">
                      <Mail size={13} /> Say thanks
                    </button>
                  )}
                </>
              )
            }
          : job.status === 'offer' && onWrite
            ? {
                id: 'offer',
                title: 'You have an offer. What do you want to say?',
                ways: (
                  <>
                    {(
                      [
                        ['accept', Check, 'Yes, with the start date and the salary you agreed on'],
                        ['time', Clock, 'A few days to think it over'],
                        ['more', TrendingUp, 'A higher salary, before you say yes'],
                        ['decline', X, 'No, and on good terms']
                      ] as const
                    ).map(([kind, Icon, what]) => (
                      <button key={kind} className="btn h-7 px-2" onClick={() => onWrite(kind)} title={what}>
                        <Icon size={13} /> {NOTES[kind]}
                      </button>
                    ))}
                  </>
                )
              }
            : onWrite && needsFollowUp(job)
              ? {
                  id: 'follow',
                  title: 'No answer yet?',
                  ways: (
                    <button className="btn h-7 px-2" onClick={() => onWrite('follow-up')} title="A short email that asks how it stands, ready to send">
                      <Mail size={13} /> Follow up
                    </button>
                  )
                }
              : null
  /** Something else that is worth writing now, to somebody they may not have thought of. */
  const [aside, to] =
    !mine || !onWrite
      ? []
      : job.status === 'preparing'
        ? (['Know somebody there?', 'referral'] as const)
        : job.status === 'offer' && deferredData && jobNow(deferredData)
          ? (['Said yes?', 'resign'] as const)
          : noteKinds(job)[0] === 'feedback'
            ? (['Was it a no?', 'feedback'] as const)
            : []
  const also = to && onWrite && (
    <p className="w-full px-2 pb-0.5 pt-1 text-xs text-fg-muted" data-testid="also">
      {aside}{' '}
      <button className="rounded text-accent hover:underline" onClick={() => onWrite(to)}>
        {NOTES[to]}
      </button>
    </p>
  )
  const foot = (className: string): ReactNode =>
    !step ? (
      also && <div className={`px-1.5 py-1.5 ${className}`}>{also}</div>
    ) : (
      <div className={`flex flex-wrap items-center gap-x-1 bg-accent-soft px-1.5 pb-1.5 pt-2 [&_.btn:hover]:bg-accent/10 ${className}`} data-testid={step.id}>
        <div className="flex w-full items-center gap-1 px-2 text-[12.5px] font-medium">
          <span>{step.title}</span>
          {step.keep && (
            <button className="btn btn-icon -my-1 h-6 w-6 text-fg-muted" title="Add the last day to your calendar, with a reminder two days before" aria-label="Add to Calendar" onClick={() => addDay(job!, 'closes')}>
              <CalendarPlus size={13} />
            </button>
          )}
        </div>
        {step.ways}
        {also}
      </div>
    )

  const demands = asks.length > 0 && (
    <section data-testid="how-to-apply">
      <h2 className="mb-2 text-[12px] font-semibold text-fg-muted">How they want you to apply</h2>
      <PostSays says={asks} meets={meets} className="panel px-3.5 py-3" />
    </section>
  )

  return (
    <>
      <div ref={pane} className="flex flex-col">
        {job && onJobChange && track && !fields && (
          <div className="panel mx-4 mt-4 overflow-hidden" data-testid="job-card">
            <div className="flex items-start gap-1 py-2.5 pl-3.5 pr-2">
              <div className="min-w-0 flex-1 pt-0.5">
                <h2 className="text-[13.5px] font-semibold leading-snug [overflow-wrap:anywhere]">{job.role.trim()}</h2>
                <p className="mt-0.5 text-xs text-fg-muted [overflow-wrap:anywhere]">{[job.company.trim(), sentLabel(job)].filter(Boolean).join(' · ')}</p>
              </div>
              {link && job.status !== 'preparing' && <OpenLink url={link} />}
              <button
                ref={pencil}
                className="btn btn-icon h-7 w-7 shrink-0"
                title="Edit the details of this job"
                aria-label="Edit details"
                onClick={() => {
                  flushSync(() => setEdit(true))
                  company.current?.focus()
                }}
              >
                <Pencil size={13} />
              </button>
              {status('h-7 w-auto shrink-0')}
            </div>
            {job.notes.trim() && (
              <div className="border-t border-line px-3.5 py-2">
                <p className="line-clamp-3 whitespace-pre-line text-xs leading-relaxed text-fg-muted [overflow-wrap:anywhere]">{job.notes.trim()}</p>
              </div>
            )}
            {foot('border-t border-line')}
          </div>
        )}
        {job && onJobChange && track && fields && (
          <div className="grid grid-cols-2 gap-3 px-4 pt-4" data-testid="job-details" onFocus={() => setEdit(true)}>
            <label className="block">
              <span className="label">Company</span>
              <input ref={company} className="field" autoFocus={!tracked} value={job.company} placeholder="Who this version is for" onChange={(e) => onJobChange({ ...job, company: e.target.value })} />
            </label>
            <label className="block">
              <span className="label">Role</span>
              <input className="field" value={job.role} placeholder="Job title in the post" onChange={(e) => onJobChange({ ...job, role: e.target.value })} />
            </label>
            <label className="block">
              <span className="label">Status</span>
              {status('h-9 w-full')}
            </label>
            {job.status === 'preparing' ? (
              <DayField key="closes" label="Closes on" value={job.closes ?? ''} empty="No date given" a4={a4} onChange={(closes) => onJobChange({ ...job, closes: closes || undefined })} />
            ) : (
              <DayField key="sent" label="Sent on" value={job.sent} empty="Not sent yet" a4={a4} past onChange={(sent) => onJobChange({ ...job, sent })} />
            )}
            <label className="block">
              <span className="label">Link</span>
              <span className="relative block">
                <input className={`field ${link ? 'pr-9' : ''}`} value={job.link} placeholder="Where it was posted" onChange={(e) => onJobChange({ ...job, link: e.target.value })} />
                {link && <OpenLink url={link} className="absolute right-1 top-1/2 -translate-y-1/2" />}
              </span>
            </label>
            <label className="block">
              <span className="label">Notes</span>
              <textarea className="field block" rows={1} value={job.notes} placeholder="Contact, salary…" onChange={(e) => onJobChange({ ...job, notes: e.target.value })} />
            </label>
            {whole && (
              <button
                className="btn btn-outline col-start-2 justify-self-end"
                onClick={() => {
                  flushSync(() => setEdit(false))
                  pencil.current?.focus()
                }}
              >
                Done
              </button>
            )}
          </div>
        )}
        {track && fields && foot('mx-4 mt-4 rounded-xl')}
        <div className="flex flex-col p-4 pb-2">
          <span className="label">Job post</span>
          {folded ? (
            <button
              data-testid="jd-folded"
              className="field flex items-center gap-2 text-left text-[12.5px]"
              aria-expanded={false}
              onClick={() => {
                flushSync(() => setFolded(false))
                post.current?.focus({ preventScroll: true })
                post.current?.setSelectionRange(0, 0)
              }}
            >
              <span className="min-w-0 flex-1 truncate">
                <span className="sr-only">Show the job post: </span>
                {jd.split('\n').map((l) => l.trim()).filter(Boolean).join('  ·  ').slice(0, 200)}
              </span>
              <ChevronDown size={14} className="shrink-0 text-fg-muted" />
            </button>
          ) : (
            <PostBox
              box={post}
              className="resize-y font-[inherit] text-[12.5px]"
              placeholder="Paste the job post here, a picture of it, or just the link."
              value={jd}
              link={job?.link || postAt}
              onChange={(text) => {
                // Typed letter by letter, it is still the post there was.
                const typed = !!jd.trim() && cameIn(jd, text) < 8
                if (!typed && !samePost(jd, text)) setPostAt('')
                if (job && onJobChange && track && isWhole(text) && !typed && (!last.current.post.trim() || kin(last.current, job, text) !== 'text')) return void (held(text) || take({ post: text }))
                const closes = job && onJobChange && track && job.status === 'preparing' && !job.closes && closingDay(text, a4)
                if (closes) onJobChange({ ...job, post: text, closes })
                else onJdChange(text)
              }}
              onRead={(page, from) => {
                if (held(page.post, from, page)) return
                onJdChange(page.post)
                setPostAt(from)
                if (track) take({ ...page, link: from })
              }}
              onLink={(from) => {
                if (held('', from)) return
                onJdChange('')
                setPostAt(from)
                if (job && onJobChange && track && (!job.link || job.link === last.current.link)) onJobChange({ ...job, post: '', link: from })
              }}
            />
          )}
          {((jd && !folded) || (job && onJobChange && !track)) && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {job && onJobChange && !track && (
                <>
                  {onCopyForJob && (
                    <button className="btn btn-outline" title="Tailor a copy and keep this resume as it is" onClick={() => onCopyForJob(postAt)}>
                      <Briefcase size={13} /> Copy for this job…
                    </button>
                  )}
                  <button className="btn text-fg-muted" title="Add the company, status and date sent to this resume" onClick={() => {
                    setTrack(true)
                    const { company, role } = readPost(jd)
                    const closes = closingDay(jd, a4)
                    if (company || role || postAt || closes) onJobChange({ ...job, company, role, link: postAt, ...(closes && { closes }) })
                  }}>
                    Track on this resume
                  </button>
                </>
              )}
              {jd && !folded && (
                <button
                  className="btn text-fg-muted"
                  onClick={() => {
                    setPostAt('')
                    onJdChange('')
                    post.current?.focus()
                  }}
                >
                  <X size={13} /> Clear
                </button>
              )}
            </div>
          )}
        </div>

        <div ref={results} tabIndex={-1} className="p-4 pt-2 outline-none" data-testid="jd-results">
          {!m && (
            <div className="panel mt-1 p-4 text-[12.5px] leading-relaxed text-fg-muted">
              <div className="mb-1 text-[13px] font-semibold text-fg">See how well you match a job</div>
              Paste the job post above. You get the skills it asks for, which ones your resume already shows, and which are missing. This happens on your Mac, and the post is saved with this resume. It’s sent to an AI only when you use one, such as the assistant.
            </div>
          )}
          {m && m.keywords.length === 0 && (
            <div className="space-y-5">
              <p className="text-xs text-fg-muted">No skills or repeated terms found yet. Paste more of the post.</p>
              {demands}
            </div>
          )}
          {m && m.keywords.length > 0 && (
            <div
              className="anim-rise space-y-5"
              onClickCapture={(e) => {
                const button = (e.target as Element).closest('[data-next]')
                if (button) thenNext(button, e.currentTarget, '[data-next]', () => results.current)
              }}
            >
              <div className="flex items-center gap-4">
                <Ring value={m.score} className={tone} />
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-semibold" data-testid="jd-score">
                    {m.score}% keyword match
                  </div>
                  <div className="mt-0.5 text-xs leading-relaxed text-fg-muted">
                    {missing.length === 0
                      ? 'Every keyword is covered.'
                      : gone
                        ? `${missing.length} missing.${/sent|interview/.test(job.status) ? ' Have an answer ready in case they ask.' : ''}`
                        : missing.some((k) => k.required)
                          ? `${missing.length} missing. Add the ones you genuinely have, in a bullet that shows how you used them; ATS filters and recruiters both look for them.`
                          : 'Your resume shows everything they require. What’s missing is only nice to have.'}
                    {m.years.length > 0 && <span className="block">They ask for {and(m.years)} of experience.{shows && ` Your resume shows ${shows.replace(/ years?$/, '')} in all.`}</span>}
                  </div>
                  {onTailor && !gone && (
                    <button className="btn btn-outline mt-2 h-7" title={`${ai} edits this resume to fit the post. You see each change, and one press takes them back`} onClick={onTailor}>
                      <Sparkles size={13} /> Tailor with AI
                    </button>
                  )}
                </div>
              </div>
              {demands}
              {onPutIn && had.length > 0 && (
                <Own id="written" title="Already written" tips={had} onPutIn={onPutIn}>
                  {had.length > 1 ? 'You wrote these before, but they aren’t in this resume. Each shows' : 'You wrote this before, but it isn’t in this resume. It shows'} something that is missing here.
                </Own>
              )}
              {onPutIn && first.length > 0 && (
                <Own id="first" title="Worth putting first" tips={first} onPutIn={onPutIn}>
                  The top line of each job is the one that gets read. {first.length > 1 ? 'These show' : 'This one shows'} more of what they ask for.
                </Own>
              )}
              {lists.map(([title, items], i) => (
                <Missing key={title} title={title} items={items} onAddSkill={onAddSkill} right={i === 0 && copy} />
              ))}
              <Said items={said} onAddSkill={onAddSkill} />
              <Covered items={have} />
            </div>
          )}
        </div>
      </div>
    </>
  )
}

/** Lines of their own that would do more for this job than they do now. */
function Own({ id, title, tips, onPutIn, children }: { id: string; title: string; tips: Tip[]; onPutIn(tip: Tip): void; children: ReactNode }) {
  return (
    <section data-testid={id}>
      <h2 className="text-[12px] font-semibold text-fg-muted">
        {title} ({tips.length})
      </h2>
      <p className="mb-2 mt-0.5 text-pretty text-xs leading-relaxed text-fg-muted">{children}</p>
      <ul className="panel divide-y divide-line">
        {tips.map((t) => {
          const [does, Icon] = t.instead ? (['Swap in', ArrowLeftRight] as const) : t.now === 'here' ? (['Move to top', ArrowUpToLine] as const) : t.now === 'aside' ? (['Bring back', Undo2] as const) : (['Add', Plus] as const)
          return (
            <li key={t.entry + t.line} className="py-2.5 pl-3.5 pr-2">
              <div className="pr-1.5 text-[13px] leading-snug">{unmark(t.line)}</div>
              {t.instead && <div className="mt-1 pr-1.5 text-xs text-fg-muted">In place of {quoted(unmark(t.instead), 90)}</div>}
              <div className="mt-1 flex items-end gap-2">
                <div className="min-w-0 flex-1 text-xs text-fg-muted">
                  <div className="font-medium text-fg">Shows {t.shows.slice(0, 4).map(skillLabel).join(', ')}</div>
                  <div className="mt-0.5">{[t.where, t.now === 'aside' ? 'set aside' : t.now !== 'here' && `in ${quoted(t.now.file)}`].filter(Boolean).join(' · ')}</div>
                </div>
                <button data-next className="btn h-7 shrink-0 px-2 text-accent" aria-label={`${does}: ${unmark(t.line)}`} onClick={() => onPutIn(t)}>
                  <Icon size={13} /> {does}
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

const FEW = 8

function Missing({ title, items, onAddSkill, right }: { title: string; items: KeywordMatch[]; onAddSkill?(k: KeywordMatch): void; right?: ReactNode }) {
  const [all, setAll] = useState(false)
  const list = useRef<HTMLUListElement>(null)
  // One more is not worth a button.
  const long = !all && items.length > FEW + 1
  return (
    <section>
      <div className="mb-1.5 flex items-center pr-2">
        <h2 className="text-[12px] font-semibold text-fg-muted">
          {title} ({items.length})
        </h2>
        {right}
      </div>
      <ul ref={list} className="space-y-px">
        {(long ? items.slice(0, FEW) : items).map((k) => (
          <li key={k.name} data-keyword={k.name} data-found={false} className="flex min-h-8 items-center gap-2.5 rounded-lg px-2 py-1 hover:bg-surface-2">
            <span className="h-4 w-4 shrink-0 rounded-full border-[1.5px] border-line-strong" />
            <span className="text-[13px] font-medium">{skillLabel(k.name)}</span>
            <span className="text-[11px] text-fg-faint">{[KIND_LABEL[k.kind], k.as ? `“${k.as.length > 32 ? `${k.as.slice(0, 30)}…` : k.as}” in the post` : k.mentions > 1 && `${k.mentions}× in post`].filter(Boolean).join(' · ')}</span>
            {onAddSkill && k.kind !== 'term' && k.kind !== 'credential' && (
              <button data-next className="btn ml-auto h-6 px-2 text-[11.5px] text-accent" aria-label={`Add ${skillLabel(k.name)} to Skills`} title="Adds it to your Skills section. Only add skills you actually have." onClick={() => onAddSkill(k)}>
                <Plus size={12} /> Skills
              </button>
            )}
          </li>
        ))}
      </ul>
      {long && (
        <button
          className="ml-2 mt-1.5 text-[12px] text-accent hover:underline"
          onClick={() => {
            flushSync(() => setAll(true))
            list.current?.querySelectorAll('li')[FEW]?.querySelector('button')?.focus({ preventScroll: true })
          }}
        >
          Show all {items.length}
        </button>
      )}
    </section>
  )
}

/** Shown by another skill of theirs, and worth naming too: not one of a choice, nor a license below the one they hold. */
const implied = (k: KeywordMatch): boolean => !!k.coveredBy && k.kind !== 'credential' && !k.alternatives?.includes(k.coveredBy)

/** Shown by what they did or by another skill, but not named. A person sees it; a filter that looks for the word may not. */
function Said({ items, onAddSkill }: { items: KeywordMatch[]; onAddSkill?(k: KeywordMatch): void }) {
  if (!items.length) return null
  return (
    <section data-testid="said">
      <h2 className="text-[12px] font-semibold text-fg-muted">In other words ({items.length})</h2>
      <p className="mb-1.5 mt-0.5 text-pretty text-xs leading-relaxed text-fg-muted">
        Your resume shows {items.length > 1 ? 'these' : 'this'}, but doesn’t name {items.length > 1 ? 'them' : 'it'}. People see it; some filters only look for the word.
      </p>
      <ul className="space-y-px">
        {items.map((k) => (
          <li key={k.name} data-keyword={k.name} data-said className="flex min-h-8 items-center gap-2.5 rounded-lg px-2 py-1 hover:bg-surface-2">
            <Check size={14} strokeWidth={2.5} className="mx-px shrink-0 text-success" />
            <span className="min-w-0 flex-1">
              <span className="text-[13px] font-medium">{skillLabel(k.name)}</span>
              <span className="block truncate text-xs text-fg-muted" title={k.said}>
                {k.said ? quoted(k.said, 90) : `You name ${k.coveredBy}`}
              </span>
            </span>
            {onAddSkill && (
              <button data-next className="btn h-6 shrink-0 px-2 text-[11.5px] text-accent" aria-label={`Add ${skillLabel(k.name)} to Skills`} title="Adds the word to your Skills section" onClick={() => onAddSkill(k)}>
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
            {skillLabel(k.name)}
            {k.coveredBy && <span className="text-fg-muted">({skillLabel(k.coveredBy)} counts)</span>}
          </li>
        ))}
      </ul>
    </section>
  )
}
