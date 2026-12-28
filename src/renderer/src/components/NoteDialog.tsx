import { useEffect, useRef, useState } from 'react'
import { Check, Copy, Mail } from 'lucide-react'
import { firstGap, note, noteKinds, NOTES, type Note, type NoteKind } from '../../../shared/resume/note'
import { refereesOf } from '../../../shared/resume/personal'
import type { ResumeDoc } from '../../../shared/resume/types'
import { Dialog, PdfChip, Segmented, Spinner } from './ui'

/** The PDF that goes with a message. */
export interface Attachment {
  /** What it arrives as, without the ending. */
  name: string
  /** Opens the message with it. False when it didn't come to that. */
  mail(to: string, subject: string, body: string): Promise<boolean>
  /** In Finder. */
  show(): Promise<void>
  /** To another window, with the pointer. */
  drag(): Promise<void>
}

const TITLES: Record<NoteKind, string> = {
  apply: 'Apply by email',
  'follow-up': 'Follow up',
  confirm: 'Confirm the interview',
  thanks: 'Thank-you note',
  references: 'Send your references',
  accept: 'Accept the offer',
  time: 'Ask for time to decide',
  more: 'Ask for more',
  decline: 'Decline the offer',
  withdraw: 'Withdraw your application'
}

const helloOf = (body: string): string => body.split('\n')[0]

/** An application, a follow-up, a thank-you or an answer, written for you to look over and send from your own mail.
 *  `kind` is what it starts with; what else fits the moment is a click away. */
export function NoteDialog({ kind: first, doc, attach, onSent, onError, onClose }: { kind: NoteKind; doc: ResumeDoc; attach?: Attachment; onSent(kind: NoteKind): void; onError(e: unknown): void; onClose(): void }) {
  const [kind, setKind] = useState(first)
  const all = doc.job ? noteKinds(doc.job) : []
  const kinds = all.includes(first) ? all : [first]
  // Each keeps what was typed into it.
  const [written, setWritten] = useState<Partial<Record<NoteKind, Note>>>(() => ({ [first]: note(first, doc) }))
  const v = written[kind]!
  const setV = (next: Note): void => setWritten({ ...written, [kind]: next })
  const go = (to: NoteKind): void => {
    if (!written[to]) {
      const made = note(to, doc)
      // The address and the name you filled in are the same people's.
      const hello = firstGap(helloOf(made.body)) && !firstGap(helloOf(v.body)) ? helloOf(v.body) : helloOf(made.body)
      setWritten({ ...written, [to]: { ...made, to: v.to || made.to, body: hello + made.body.slice(helloOf(made.body).length) } })
    }
    setKind(to)
  }
  const [app, setApp] = useState({ name: '', attaches: true })
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const to = useRef<HTMLInputElement>(null)
  const text = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const gap = firstGap(v.body)
    if (!gap && !v.to) return to.current!.focus()
    text.current!.focus({ preventScroll: true })
    text.current!.setSelectionRange(...(gap ?? [0, 0]))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => void window.api.mailApp().then(setApp, () => {}), [])
  const company = doc.job?.company.trim()
  const send = (how: Promise<unknown>): void =>
    void how.then(() => {
      onSent(kind)
      onClose()
    }, onError)
  const open = (): void => {
    if (!attach) return send(window.api.writeMail(v.to, v.subject, v.body))
    setBusy(true)
    void attach
      .mail(v.to, v.subject, v.body)
      .then((ok) => ok && onClose(), onError)
      .finally(() => setBusy(false))
  }
  const copy = (): void => {
    const done = navigator.clipboard.writeText(v.body)
    if (!attach) return send(done)
    void done.then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    }, onError)
  }
  return (
    <Dialog
      title={TITLES[kind]}
      subtitle={[doc.job?.role.trim(), company].filter(Boolean).join(', ')}
      width="max-w-xl"
      onClose={onClose}
      footer={
        <>
          {kind === 'follow-up' && (
            <button className="btn mr-auto" title="You already called or wrote" onClick={() => send(Promise.resolve())}>
              Already done
            </button>
          )}
          <button className="btn btn-outline ml-auto" onClick={copy}>
            {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? 'Copied' : 'Copy'}
          </button>
          <button className="btn btn-primary" disabled={busy} onClick={open}>
            {busy ? <Spinner size={11} /> : <Mail size={13} />} Open in {app.name || 'Mail'}
          </button>
        </>
      }
    >
      <div className="space-y-4 px-6 pb-6 pt-1">
        {kinds.length > 1 && <Segmented<NoteKind> label="What to write" value={kind} onChange={go} options={kinds.map((k) => ({ value: k, label: NOTES[k] }))} />}
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="label">To</span>
            <input ref={to} type="email" className="field" value={v.to} placeholder="name@company.com" onChange={(e) => setV({ ...v, to: e.target.value })} />
          </label>
          <label className="block">
            <span className="label">Subject</span>
            <input className="field" value={v.subject} title={v.subject} onChange={(e) => setV({ ...v, subject: e.target.value })} />
          </label>
        </div>
        <label className="block">
          <span className="label">Message</span>
          <textarea ref={text} className="field block max-h-[max(9rem,calc(100vh-22.5rem))]" rows={12} value={v.body} onChange={(e) => setV({ ...v, body: e.target.value })} />
        </label>
        {attach && (
          <div className="flex items-center gap-3">
            <PdfChip name={attach.name} className="max-w-[60%] shrink-0" onDrag={attach.drag} onShow={attach.show} onError={onError} />
            <p className="min-w-0 flex-1 text-xs leading-snug text-fg-muted">{app.attaches ? 'Attached when Mail opens.' : 'Finder shows it with your email. Drag it into the message there.'}</p>
          </div>
        )}
        {kind === 'follow-up' && <p className="text-xs text-fg-muted">{company || 'It'} then goes back to “{doc.job?.status === 'interview' ? 'Interviewing' : 'Waiting to hear'}”, and you’re reminded again in a week.</p>}
        {kind === 'references' && (
          <p className="text-xs leading-relaxed text-fg-muted">
            {refereesOf(doc.data).length ? 'From the “References” section of this resume.' : 'Tip: put them in a “References” section and hide it from the resume. The next time they are filled in for you.'} Let them know first that somebody may call.
          </p>
        )}
        {(kind === 'decline' || kind === 'withdraw') && <p className="text-xs text-fg-muted">{company || 'It'} then moves to “Closed”.</p>}
      </div>
    </Dialog>
  )
}
