import { useEffect, useRef, useState } from 'react'
import { Check, CircleAlert, Copy, Mail, MessageCircle } from 'lucide-react'
import { answersKept, asksAgain } from '../../../shared/resume/askedFor'
import { helpWith, howToApply } from '../../../shared/resume/howToApply'
import { jobNow } from '../../../shared/resume/leaving'
import { letterGaps } from '../../../shared/resume/letter'
import { chatWhole, firstGap, note, noteKinds, NOTES, type Note, type NoteKind } from '../../../shared/resume/note'
import { refereesOf } from '../../../shared/resume/referees'
import { newId, type ResumeDoc } from '../../../shared/resume/types'
import { forgetLeft, leave, leftIn } from '../lib/left'
import { Dialog, FileChip, Segmented, Spinner, StartOver, Switch, useCopy } from './ui'

/** The file that goes with a message: a PDF, or a Word file where they ask for `word`. */
export interface Attachment {
  /** What it arrives as, without the ending. */
  name: string
  /** Makes the Word file, so that it is there when it is dragged. */
  prepare(): Promise<unknown>
  /** Opens the message with it. False when it didn't come to that. */
  mail(word: boolean, to: string, subject: string, body: string): Promise<boolean>
  /** Opens a WhatsApp chat instead, with the file ready to drag in. */
  chat(word: boolean, to: string, body: string): Promise<boolean>
  /** In Finder. */
  show(word: boolean): Promise<void>
  /** To another window, with the pointer. */
  drag(word: boolean): Promise<void>
}

const TITLES: Record<NoteKind, string> = {
  apply: 'Apply by email',
  chat: 'Apply on WhatsApp',
  referral: 'Ask for a referral',
  'follow-up': 'Follow up',
  confirm: 'Confirm the interview',
  thanks: 'Thank-you note',
  references: 'Send your references',
  accept: 'Accept the offer',
  time: 'Ask for time to decide',
  more: 'Ask for more',
  decline: 'Decline the offer',
  withdraw: 'Withdraw your application',
  feedback: 'Write back after a no',
  resign: 'Your resignation'
}

const helloOf = (body: string): string => body.split('\n')[0]
type Written = Partial<Record<NoteKind, Note>>

/** An application, a follow-up, a thank-you or an answer, written for you to look over and send from your own mail.
 *  `kind` is what it starts with; what else fits the moment is a click away. */
export function NoteDialog({ kind: first, doc, attach, onSent, onError, onClose }: { kind: NoteKind; doc: ResumeDoc; attach?: Attachment; onSent(kind: NoteKind): void; onError(e: unknown): void; onClose(): void }) {
  const [kind, setKind] = useState(first)
  const all = doc.job ? noteKinds(doc.job) : []
  const kinds = all.includes(first) ? all : [first]
  // Each keeps what was typed into it, also when the window is closed too soon. Once the job says something else, a new
  // one is written.
  const place = `note ${first} ${[doc.job?.company, doc.job?.role, doc.job?.link].join(' · ')}`
  const [made] = useState(() => note(first, doc))
  const [kept, setKept] = useState(() => {
    const was = leftIn<{ made: string; written: Written }>(place)
    return was?.made === JSON.stringify(made) ? was.written : null
  })
  const [written, setWritten] = useState<Written>(kept ?? { [first]: made })
  const typed = useRef(!!kept)
  const sent = useRef(false)
  const now = useRef(written)
  now.current = written
  useEffect(
    () => () => {
      if (typed.current && !sent.current) leave(place, { made: JSON.stringify(made), written: now.current })
      else forgetLeft(place)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )
  const v = written[kind]!
  const setV = (next: Note): void => {
    typed.current = true
    setWritten({ ...written, [kind]: next })
  }
  const startOver = (): void => {
    typed.current = false
    setKind(first)
    setWritten({ [first]: made })
    setKept(null)
  }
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
  const [copied, copyText] = useCopy(onError)
  const to = useRef<HTMLInputElement>(null)
  const subject = useRef<HTMLInputElement>(null)
  const text = useRef<HTMLTextAreaElement>(null)
  // "Send your resume with your current CTC and notice period": what you answered before is filled in.
  const applying = first === 'apply' || first === 'chat'
  const post = (applying && doc.job?.post) || ''
  const again = asksAgain(post)
  const [asked] = useState(() => howToApply(post).some((d) => helpWith(d).includes('word')))
  const [word, setWord] = useState(asked)
  useEffect(() => {
    if (word) attach?.prepare().catch(() => undefined)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [word])
  const [keep, setKeep] = useState(true)
  const [mine, setMine] = useState(false)
  useEffect(() => {
    if (!(again || first === 'resign') || kept) return
    const plain = made.body
    void window.api.answers().then((answers) => {
      if (!answers.length) return
      setWritten((w) => (w[first]?.body === plain ? { ...w, [first]: { ...w[first], body: note(first, doc, answers).body } } : w))
      setMine(true)
    }, () => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kept])
  useEffect(() => {
    const gap = firstGap(text.current!.value)
    if (!gap && !v.to) return to.current!.focus()
    text.current!.focus({ preventScroll: true })
    text.current!.setSelectionRange(...(gap ?? [0, 0]))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mine, kept])
  // "Office Manager - [location]": what a post wants in the subject can be left open too.
  const inSubject = kind === 'chat' ? [] : letterGaps(v.subject)
  const inText = letterGaps(v.body)
  const gaps = [...inSubject, ...inText]
  const whole = kind === 'chat' ? chatWhole(doc, v.to) : ''
  const nextGap = (): void => {
    const line = inSubject.length > 0 && document.activeElement !== subject.current
    const el = line || !inText.length ? subject.current! : text.current!
    const here = el === subject.current ? inSubject : inText
    const gap = here.find((g) => g.at >= el.selectionEnd!) ?? here[0]
    el.focus()
    el.setSelectionRange(gap.at, gap.at + gap.text.length)
  }
  const keepAnswers = (): void => {
    if (!again || !keep || kind !== first) return
    void window.api.answers().then((answers) => {
      const next = answersKept(answers, post, v.body, newId)
      return next === answers ? undefined : window.api.keepAnswers(next)
    }).catch(onError)
  }
  useEffect(() => void window.api.mailApp().then(setApp, () => {}), [])
  const company = doc.job?.company.trim()
  const about = kind === 'resign' ? jobNow(doc.data, true) : null
  const send = (how: Promise<unknown>): void =>
    void how.then(() => {
      sent.current = true
      onSent(kind)
      onClose()
    }, onError)
  const open = (): void => {
    keepAnswers()
    if (!attach) return send(window.api.writeMail(v.to, v.subject, v.body))
    setBusy(true)
    void (kind === 'chat' ? attach.chat(word, whole, v.body) : attach.mail(word, v.to, v.subject, v.body))
      .then((ok) => {
        if (!ok) return
        sent.current = true
        onClose()
      }, onError)
      .finally(() => setBusy(false))
  }
  const copy = (): void => {
    keepAnswers()
    if (!attach) return send(navigator.clipboard.writeText(v.body))
    void copyText(v.body)
  }
  return (
    <Dialog
      title={TITLES[kind]}
      subtitle={(kind === 'resign' ? [about?.title, about?.company] : [doc.job?.role.trim(), company]).filter(Boolean).join(', ')}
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
          <button className="btn btn-primary" disabled={busy || (kind === 'chat' && !whole)} onClick={open}>
            {busy ? <Spinner size={11} /> : kind === 'chat' ? <MessageCircle size={13} /> : <Mail size={13} />} Open {kind === 'chat' ? 'WhatsApp' : `in ${app.name || 'Mail'}`}
          </button>
        </>
      }
    >
      <div className="space-y-4 px-6 pb-6 pt-1">
        {kinds.length > 1 && <Segmented<NoteKind> label="What to write" value={kind} onChange={go} options={kinds.map((k) => ({ value: k, label: NOTES[k] }))} />}
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="label">{kind === 'chat' ? 'WhatsApp number' : 'To'}</span>
            <input
              ref={to}
              type={kind === 'chat' ? 'tel' : 'email'}
              className="field"
              value={v.to}
              placeholder={kind === 'chat' ? '+91 98765 43210' : 'name@company.com'}
              aria-describedby={kind === 'chat' && !whole ? 'chat-country' : undefined}
              onChange={(e) => setV({ ...v, to: e.target.value })}
            />
          </label>
          {kind === 'chat' ? (
            !whole && (
              <p id="chat-country" className="self-end pb-2.5 text-xs leading-snug text-fg-muted">
                {v.to.trim() ? 'Put the country in front, like +91 or +44.' : 'The number they want resumes at.'}
              </p>
            )
          ) : (
            <label className="block">
              <span className="label">Subject</span>
              <input ref={subject} className="field" value={v.subject} title={v.subject} onChange={(e) => setV({ ...v, subject: e.target.value })} />
            </label>
          )}
        </div>
        <div className="relative">
          {kept && <StartOver what="Writes it anew, without what you typed before" onClick={startOver} />}
          <label className="block">
            <span className="label">Message</span>
            <textarea ref={text} className="field block max-h-[max(9rem,calc(100vh-24rem))]" rows={12} value={v.body} onChange={(e) => setV({ ...v, body: e.target.value })} />
          </label>
        </div>
        {(gaps.length > 0 || (again && kind === first)) && (
          <div className="-mt-1 flex min-h-6 items-center gap-3">
            {gaps.length > 0 && (
              <button className="flex min-w-0 items-center gap-1.5 rounded-full bg-warning-soft px-2.5 py-0.5 text-[12px] text-warning hover:underline" title="Go to the next [gap] in the message" onClick={nextGap}>
                <CircleAlert size={12} className="shrink-0" />
                <span className="truncate">{gaps.length === 1 ? '1 gap to fill in' : `${gaps.length} gaps to fill in`}</span>
              </button>
            )}
            {again && kind === first && (
              <label className="ml-auto flex shrink-0 items-center gap-2 text-[12.5px] text-fg-muted" title="Pay, notice period and place. They stay on this Mac, under “Your answers” in the window for online forms.">
                Keep my answers for next time
                <Switch on={keep} onChange={setKeep} label="Keep my answers for next time" />
              </label>
            )}
          </div>
        )}
        {attach && (
          <div>
            <div className="flex items-center justify-between gap-3">
              <FileChip name={attach.name} kind={word ? 'docx' : 'pdf'} onDrag={() => attach.drag(word)} onShow={() => attach.show(word)} onError={onError} />
              <Segmented
                label="Send it as"
                value={word ? 'word' : 'pdf'}
                onChange={(as) => setWord(as === 'word')}
                options={[
                  { value: 'pdf', label: 'PDF' },
                  { value: 'word', label: 'Word', title: 'For an employer or a recruiter who asks for Word' }
                ]}
              />
            </div>
            <p className="mt-1.5 text-xs leading-snug text-fg-muted">
              {asked && 'They ask for Word. '}
              {kind === 'chat' ? 'Finder opens with it. Drag it into the chat.' : app.attaches ? 'Attached when Mail opens.' : 'Finder shows it with your email. Drag it into the message there.'}
            </p>
          </div>
        )}
        {kind === 'follow-up' && <p className="text-xs text-fg-muted">{company || 'It'} then goes back to “{doc.job?.status === 'interview' ? 'Interviewing' : 'Waiting to hear'}”, and you’re reminded again in a week.</p>}
        {kind === 'references' && (
          <p className="text-xs leading-relaxed text-fg-muted">
            {refereesOf(doc.data).length ? 'From the “References” section of this resume.' : 'Tip: put them in a “References” section and hide it from the resume. The next time they are filled in for you.'} Let them know first that somebody may call.
          </p>
        )}
        {kind === 'referral' && <p className="text-xs leading-relaxed text-fg-muted">To somebody you know there. For LinkedIn or WhatsApp, press Copy and drag the file into the chat.</p>}
        {kind === 'resign' && <p className="text-xs leading-relaxed text-fg-muted">Send it once the new contract is signed, and tell your manager in person first.</p>}
        {(kind === 'decline' || kind === 'withdraw') && <p className="text-xs text-fg-muted">{company || 'It'} then moves to “Closed”.</p>}
      </div>
    </Dialog>
  )
}
