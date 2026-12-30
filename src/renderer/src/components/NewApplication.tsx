import { useEffect, useMemo, useRef, useState } from 'react'
import type { ResumeFile } from './Applications'
import { earlier, saysEarlier, type Application } from '../../../shared/resume/before'
import { applicationName } from '../../../shared/resume/job'
import { closingDay, readPost } from '../../../shared/resume/readPost'
import { forgetLeft, leave, leftIn } from '../lib/left'
import { cameIn, kin, onlyLink, type PagePost } from '../lib/postPage'
import { PostBox } from './PostBox'
import { DayField } from './DayField'
import { Dialog, getButton, hasButton, Spinner, StartOver } from './ui'

export interface NewApplicationInput {
  /** File to copy; null for the resume that is open. */
  base: string | null
  company: string
  role: string
  link: string
  post: string
  /** The last day to apply, YYYY-MM-DD, or empty. */
  closes: string
}

interface Typed {
  /** What the window was opened with. */
  from: string
  v: PagePost & { link: string; closes: string }
  base: string
  typed: { company: boolean; role: boolean; link: boolean; closes: boolean }
}

interface Props {
  files: ResumeFile[]
  /** Name of the open resume, when it can be copied. */
  current: { name: string; abs: string | null } | null
  /** A job post already pasted into Job match, and the link it came from. */
  post?: string
  link?: string
  /** The same from a page in the browser, which tells more than the text of the post. */
  sent?: PagePost
  /** The link was just given, for its post to be read. */
  readLink?: boolean
  /** The resume that isn't for one job, when the open one is and there is only one: the next copy starts from there. */
  general?: string
  /** On A4 paper the day comes before the month. */
  a4?: boolean
  /** Every application there is, to notice when one is about to be made twice. */
  before?: Application[]
  onOpen?(abs: string): void
  onCreate(input: NewApplicationInput): Promise<void>
  onClose(): void
}

export function NewApplication({ files, current, post = '', link = '', sent, readLink, general, a4 = false, before = [], onOpen, onCreate, onClose }: Props) {
  const others = files.filter((f) => f.abs !== current?.abs)
  const own = others.filter((f) => !before.some((b) => b.abs === f.abs))
  const copies = others.filter((f) => !own.includes(f))
  const from = JSON.stringify([post, link, sent])
  const fresh = (): Typed => ({
    from,
    v: { ...(sent ?? readPost(post)), link, post, closes: sent?.closes || closingDay(post, a4) },
    base: general ?? (current ? '' : ((own[0] ?? copies[0])?.abs ?? '')),
    typed: { company: false, role: false, link: false, closes: false }
  })
  // Closed too soon, it goes on where it was, unless it is opened for another job.
  const [kept, setKept] = useState(() => {
    const was = leftIn<Typed>('application')
    return was?.from === from && !readLink ? was : null
  })
  const [start] = useState(() => (kept ? { ...kept, base: others.some((f) => f.abs === kept.base) ? kept.base : fresh().base } : fresh()))
  const [base, setBase] = useState(start.base)
  const [v, setV] = useState(start.v)
  const [busy, setBusy] = useState(false)
  // What was typed stays. What came with the post follows the post.
  const typed = useRef(start.typed)
  const done = useRef(false)
  const now = useRef(v)
  now.current = v
  const chosen = useRef(base)
  chosen.current = base
  useEffect(
    () => () => {
      if (done.current || JSON.stringify(now.current) === JSON.stringify(fresh().v)) forgetLeft('application')
      else leave('application', { from, v: now.current, base: chosen.current, typed: typed.current })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )
  const box = useRef<HTMLTextAreaElement>(null)
  const startOver = (): void => {
    const anew = fresh()
    typed.current = anew.typed
    setV(anew.v)
    setBase(anew.base)
    setKept(null)
    box.current?.focus()
  }
  const name = applicationName(v.company, v.role)
  const ok = !!name && (!!current || !!base) && !busy
  const had = useMemo(() => (busy ? null : earlier(before, v)), [before, busy, v.company, v.role, v.link])
  const field = (k: 'company' | 'role' | 'link', label: string, placeholder: string, auto = false): React.ReactNode => (
    <label className="block">
      <span className="label">{label}</span>
      <input
        className="field"
        autoFocus={auto}
        placeholder={placeholder}
        value={v[k]}
        onChange={(e) => {
          typed.current[k] = !!e.target.value.trim()
          setV({ ...v, [k]: e.target.value })
        }}
      />
    </label>
  )
  const create = async (): Promise<void> => {
    if (!ok) return
    setBusy(true)
    // A link alone is where the post is, not what it says.
    const alone = onlyLink(v.post)
    done.current = true
    await onCreate({ base: base || null, ...v, ...(alone && { post: '', link: v.link || alone }) }).finally(() => setBusy(false))
  }
  // Still open after that, it didn't come to a copy.
  useEffect(() => {
    if (!busy) done.current = false
  }, [busy])
  return (
    <Dialog
      title="New application"
      subtitle="Makes a copy of your resume to tailor. The original stays as it is."
      onClose={onClose}
      footer={
        <>
          <span className="min-w-0 flex-1 truncate text-xs text-fg-muted">{name && `Saves as “${name}”`}</span>
          <button className="btn" onClick={() => ((done.current = true), onClose())}>
            Cancel
          </button>
          <button className="btn btn-primary" disabled={!ok} onClick={() => void create()}>
            {busy && <Spinner size={11} />} Create copy
          </button>
        </>
      }
    >
      <form
        className="space-y-3 px-6 pb-5 pt-1"
        onSubmit={(e) => {
          e.preventDefault()
          void create()
        }}
      >
        <div className="relative">
          <span className="label">Job post</span>
          {kept && <StartOver what="Without what you typed before" onClick={startOver} />}
          {!kept && !v.post && !v.link && !hasButton() && (
            <button type="button" className="absolute right-0 top-0 text-[12.5px] text-accent hover:underline" title="Puts a button in your browser. On LinkedIn, Indeed or any other site, one click sends the job here" onClick={getButton}>
              Save jobs from your browser…
            </button>
          )}
          <PostBox
            box={box}
            autoFocus={!post}
            placeholder="Paste the post, a picture of it or its link here, or drop its file. The company and role are filled in for you. Optional."
            value={v.post}
            link={v.link}
            readNow={readLink}
            hint={sent?.doubt && v.post === sent.post ? 'Is this the job? If not, open it on a page of its own, or select its text there, and click the button again.' : undefined}
            onChange={(next) => {
              // A link says nothing until it is read.
              const now = onlyLink(next) ? { company: '', role: '' } : readPost(next)
              // Typed letter by letter, or more of the same post from the employer's own page.
              const same = !!next.trim() && ((!!v.post.trim() && cameIn(v.post, next) < 8) || /^(?:text|same)$/.test(kin(v, v, next, now)))
              const fill = (k: 'company' | 'role'): string => (typed.current[k] ? v[k] : now[k] || (same || next.includes(v[k]) ? v[k] : ''))
              setV({ ...v, post: next, company: fill('company'), role: fill('role'), link: typed.current.link || same ? v.link : '', closes: typed.current.closes ? v.closes : closingDay(next, a4) || (same ? v.closes : '') })
            }}
            onRead={(page, link) => setV((v) => ({ ...v, post: page.post, company: typed.current.company ? v.company : page.company, role: typed.current.role ? v.role : page.role, link: typed.current.link ? v.link : link, closes: typed.current.closes ? v.closes : page.closes || closingDay(page.post, a4) }))}
            onLink={(link) => setV((v) => ({ ...v, post: '', link: typed.current.link ? v.link : link }))}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          {field('company', 'Company', 'Acme', !!post && !v.company)}
          {field('role', 'Role', 'Office Manager', !!post && !!v.company && !v.role)}
        </div>
        <div role="status" className="empty:hidden" data-testid="earlier">
          {had && (
            <div className={`flex items-center gap-3 rounded-xl py-1.5 pl-3 pr-1.5 text-[12.5px] leading-snug ${had.same ? 'bg-warning-soft text-warning' : 'bg-surface-2'}`}>
              <span className="min-w-0 flex-1">{saysEarlier(had, a4)}</span>
              {onOpen && (
                <button type="button" className="btn h-7 shrink-0 px-2" onClick={() => onOpen(had.abs)}>
                  Open it
                </button>
              )}
            </div>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3">
          {field('link', 'Link to the post', 'Optional')}
          <DayField
            label="Closes on"
            value={v.closes}
            empty="No date given"
            a4={a4}
            onChange={(closes) => {
              typed.current.closes = true
              setV({ ...v, closes })
            }}
          />
        </div>
        {current || others.length ? (
          <label className="block">
            <span className="label">Start from</span>
            <select className="select h-9 w-full" value={base} onChange={(e) => setBase(e.target.value)}>
              {current && <option value="">{current.name} (open now)</option>}
              {own.map((f) => (
                <option key={f.abs} value={f.abs}>
                  {f.node.path.replace(/\.resume$/, '').replaceAll('/', ' / ')}
                </option>
              ))}
              {copies.length > 0 && (
                <optgroup label="Made for a job">
                  {copies.map((f) => (
                    <option key={f.abs} value={f.abs}>
                      {f.node.name.replace(/\.resume$/, '')}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </label>
        ) : (
          <p className="rounded-xl bg-surface-2 px-3 py-2 text-[12.5px] leading-snug">An application starts as a copy of your resume, and there is none here yet. Write or import one first.</p>
        )}
        <button type="submit" hidden />
      </form>
    </Dialog>
  )
}
