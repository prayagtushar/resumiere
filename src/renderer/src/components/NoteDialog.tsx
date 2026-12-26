import { useEffect, useRef, useState } from 'react'
import { Copy, Mail } from 'lucide-react'
import { firstGap, note, type NoteKind } from '../../../shared/resume/note'
import type { ResumeDoc } from '../../../shared/resume/types'
import { Dialog } from './ui'

/** A follow-up or a thank-you, written for you to look over and send from your own mail. */
export function NoteDialog({ kind, doc, onSent, onError, onClose }: { kind: NoteKind; doc: ResumeDoc; onSent(): void; onError(e: unknown): void; onClose(): void }) {
  const [v, setV] = useState(() => note(kind, doc))
  const text = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const gap = firstGap(v.body)
    text.current!.focus()
    text.current!.setSelectionRange(...(gap ?? [0, 0]))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const company = doc.job?.company.trim()
  const send = (how: Promise<unknown>): void =>
    void how.then(() => {
      onSent()
      onClose()
    }, onError)
  return (
    <Dialog
      title={kind === 'thanks' ? 'Thank-you note' : 'Follow up'}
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
          <button className="btn btn-outline ml-auto" onClick={() => send(navigator.clipboard.writeText(v.body))}>
            <Copy size={13} /> Copy
          </button>
          <button className="btn btn-primary" onClick={() => send(window.api.writeMail(v.to, v.subject, v.body))}>
            <Mail size={13} /> Open in Mail
          </button>
        </>
      }
    >
      <div className="space-y-4 px-6 pb-6 pt-1">
        <label className="block">
          <span className="label">Subject</span>
          <input className="field" value={v.subject} onChange={(e) => setV({ ...v, subject: e.target.value })} />
        </label>
        <label className="block">
          <span className="label">Message</span>
          <textarea ref={text} className="field block" rows={12} value={v.body} onChange={(e) => setV({ ...v, body: e.target.value })} />
        </label>
        {kind === 'follow-up' && <p className="text-xs text-fg-muted">{company || 'It'} then goes back to “{doc.job?.status === 'interview' ? 'Interviewing' : 'Waiting to hear'}”, and you’re reminded again in a week.</p>}
      </div>
    </Dialog>
  )
}
