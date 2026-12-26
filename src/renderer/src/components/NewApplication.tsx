import { useRef, useState } from 'react'
import type { ResumeFile } from './Applications'
import { applicationName, today } from '../../../shared/resume/job'
import { closingDay, readPost } from '../../../shared/resume/readPost'
import { onlyLink, samePost } from '../lib/postPage'
import { PostBox } from './PostBox'
import { DayField, Dialog, Spinner } from './ui'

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

interface Props {
  files: ResumeFile[]
  /** Name of the open resume, when it can be copied. */
  current: { name: string; abs: string | null } | null
  /** A job post already pasted into Job match, and the link it came from. */
  post?: string
  link?: string
  /** The resume that isn't for one job, when the open one is and there is only one: the next copy starts from there. */
  general?: string
  /** On A4 paper the day comes before the month. */
  a4?: boolean
  onCreate(input: NewApplicationInput): Promise<void>
  onClose(): void
}

export function NewApplication({ files, current, post = '', link = '', general, a4 = false, onCreate, onClose }: Props) {
  const others = files.filter((f) => f.abs !== current?.abs)
  const [base, setBase] = useState(general ?? (current ? '' : (others[0]?.abs ?? '')))
  const [v, setV] = useState({ ...readPost(post), link, post, closes: closingDay(post, a4) })
  const [busy, setBusy] = useState(false)
  // What was typed stays. What came with the post follows the post.
  const typed = useRef({ company: false, role: false, link: false, closes: false })
  const name = applicationName(v.company, v.role)
  const ok = !!name && (!!current || !!base) && !busy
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
    await onCreate({ base: base || null, ...v, ...(alone && { post: '', link: v.link || alone }) }).finally(() => setBusy(false))
  }
  return (
    <Dialog
      title="New application"
      subtitle="Makes a copy of your resume to tailor. The original stays as it is."
      onClose={onClose}
      footer={
        <>
          <span className="min-w-0 flex-1 truncate text-xs text-fg-muted">{name && `Saves as “${name}”`}</span>
          <button className="btn" onClick={onClose}>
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
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || !e.metaKey) return
          e.preventDefault()
          void create()
        }}
      >
        <div>
          <span className="label">Job post</span>
          <PostBox
            autoFocus={!post}
            placeholder="Paste the post here, or just its link. The company and role are filled in for you. Optional."
            value={v.post}
            link={v.link}
            onChange={(next) => {
              const now = readPost(next)
              const fill = (k: 'company' | 'role'): string => (typed.current[k] ? v[k] : now[k] || (next.includes(v[k]) ? v[k] : ''))
              setV({ ...v, post: next, company: fill('company'), role: fill('role'), link: typed.current.link || samePost(v.post, next) ? v.link : '', closes: typed.current.closes ? v.closes : closingDay(next, a4) })
            }}
            onRead={(page, link) => setV((v) => ({ ...v, post: page.post, company: typed.current.company ? v.company : page.company, role: typed.current.role ? v.role : page.role, link: typed.current.link ? v.link : link, closes: typed.current.closes ? v.closes : page.closes || closingDay(page.post, a4) }))}
            onLink={(link) => setV((v) => ({ ...v, post: '', link: typed.current.link ? v.link : link }))}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          {field('company', 'Company', 'Acme', !!post && !v.company)}
          {field('role', 'Role', 'Office Manager', !!post && !!v.company && !v.role)}
        </div>
        <div className="grid grid-cols-2 gap-3">
          {field('link', 'Link to the post', 'Optional')}
          <DayField
            label="Closes on"
            value={v.closes}
            empty="No date given"
            first={today()}
            calendar
            onChange={(closes) => {
              typed.current.closes = true
              setV({ ...v, closes })
            }}
          />
        </div>
        <label className="block">
          <span className="label">Start from</span>
          <select className="select h-9 w-full" value={base} onChange={(e) => setBase(e.target.value)}>
            {current && <option value="">{current.name} (open now)</option>}
            {others.map((f) => (
              <option key={f.abs} value={f.abs}>
                {f.node.path.replace(/\.resume$/, '').replaceAll('/', ' / ')}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" hidden />
      </form>
    </Dialog>
  )
}
