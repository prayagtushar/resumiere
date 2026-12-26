import { useEffect, useRef, useState } from 'react'
import { Check, Copy, FileText, Mail } from 'lucide-react'
import { firstGap, note, type NoteKind } from '../../../shared/resume/note'
import type { ResumeDoc } from '../../../shared/resume/types'
import { Dialog, Spinner } from './ui'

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

const TITLES: Record<NoteKind, string> = { apply: 'Apply by email', 'follow-up': 'Follow up', thanks: 'Thank-you note' }

/** An application, a follow-up or a thank-you, written for you to look over and send from your own mail. */
export function NoteDialog({ kind, doc, attach, onSent, onError, onClose }: { kind: NoteKind; doc: ResumeDoc; attach?: Attachment; onSent(): void; onError(e: unknown): void; onClose(): void }) {
  const [v, setV] = useState(() => note(kind, doc))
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
      onSent()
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
  const press = useRef<{ x: number; y: number } | null>(null)
  const dragged = useRef(false)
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
            <button
              type="button"
              className="btn btn-outline min-w-0 max-w-[60%] shrink-0 cursor-grab active:cursor-grabbing"
              title="Drag it into any window, or click to see it in Finder"
              onPointerDown={(e) => {
                press.current = { x: e.clientX, y: e.clientY }
                dragged.current = false
              }}
              onPointerMove={(e) => {
                if (!press.current || !(e.buttons & 1) || Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) < 5) return
                press.current = null
                dragged.current = true
                attach.drag().catch(onError)
              }}
              onPointerUp={() => (press.current = null)}
              onClick={() => !dragged.current && attach.show().catch(onError)}
            >
              <FileText size={14} className="shrink-0 text-accent" /> <span className="truncate">{attach.name}.pdf</span>
            </button>
            <p className="min-w-0 flex-1 text-xs leading-snug text-fg-muted">{app.attaches ? 'Attached when Mail opens.' : 'Finder shows it with your email. Drag it into the message there.'}</p>
          </div>
        )}
        {kind === 'follow-up' && <p className="text-xs text-fg-muted">{company || 'It'} then goes back to “{doc.job?.status === 'interview' ? 'Interviewing' : 'Waiting to hear'}”, and you’re reminded again in a week.</p>}
      </div>
    </Dialog>
  )
}
