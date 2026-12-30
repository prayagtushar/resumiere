import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Sparkles } from 'lucide-react'
import { and } from '../../../shared/resume/draft'
import { ANSWER_SCHEMA, answerPrompt, doubtful, roomIn, takes, type Knows } from '../../../shared/resume/question'
import { withGaps } from './Gaps'
import { FromPost } from './PostSays'
import { Spinner } from './ui'

/** The star is the form's, for "required". */
const asked = (ask: string): string => ask.trim().replace(/\s*\*+$/, '')

interface Got {
  ask: string
  say: string
}
interface Props {
  knows: Knows
  /** They may be looking elsewhere by then. */
  onReady(): void
  onCopy(got: Got): void
  /** Among their own answers, for the next form that asks it. */
  onKeep(got: Got): void
  /** The mark of one that was copied. */
  ticked(got: Got): ReactNode
}

/** A question that only this form asks, answered from the resume and the job post. */
export function FormQuestion({ knows, onReady, onCopy, onKeep, ticked }: Props) {
  const [ask, setAsk] = useState('')
  const [got, setGot] = useState<Got | null>(null)
  const [kept, setKept] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const request = useRef<string | null>(null)
  const box = useRef<HTMLTextAreaElement>(null)
  const piece = useRef<HTMLButtonElement>(null)
  const stop = (): void => {
    if (request.current) void window.api.agentCancel(request.current).catch(() => {})
    request.current = null
    setBusy(false)
  }
  useEffect(() => stop, [])
  // Return copies it, unless they are at the next question already, or write in another answer.
  useEffect(() => {
    const at = document.activeElement
    if (got && asked(ask) === got.ask && (at === box.current || !at?.matches('input, textarea'))) piece.current?.focus()
  }, [got])
  const write = async (ask: string, before = ''): Promise<void> => {
    if (!ask.trim() || request.current) return
    const rid = crypto.randomUUID()
    request.current = rid
    if (got && asked(ask) !== got.ask) setGot(null)
    setBusy(true)
    setError('')
    try {
      const { system, prompt, restore } = answerPrompt(ask, knows, before)
      const r = await window.api.aiJson<{ answer?: string }>(system, prompt, ANSWER_SCHEMA, rid)
      if (request.current !== rid) return
      const say = restore(String(r.answer ?? '')).replace(/\*\*/g, '').trim()
      if (!say) throw 'The AI sent back an empty answer. Try again.'
      setGot({ ask: asked(ask), say })
      setKept(false)
      onReady()
    } catch (e) {
      if (request.current === rid) setError(String(e).replace(/^Error: /, ''))
    } finally {
      if (request.current === rid) {
        request.current = null
        setBusy(false)
      }
    }
  }
  const doubt = got ? doubtful(got.say, knows) : []
  const room = got && roomIn(got.ask)
  const long = got ? takes(got.say, room?.of ?? 'characters') : 0
  const over = room ? long - room.most : 0
  return (
    <section className="space-y-2.5 border-b border-line pb-4" aria-label="A question about this job" data-testid="form-question">
      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault()
          void write(ask)
        }}
      >
        <label className="block">
          <span className="label">A question only this form asks</span>
          <textarea
            ref={box}
            className="field block max-h-40"
            rows={2}
            value={ask}
            placeholder="“Why do you want to work here?”"
            onChange={(e) => setAsk(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
              e.preventDefault()
              void write(ask)
            }}
          />
        </label>
        <FromPost says={knows.ai} />
        <div className="flex items-center gap-2">
          <button className="btn btn-outline" disabled={busy || !ask.trim()}>
            {busy ? <Spinner size={12} /> : <Sparkles size={13} />} {busy ? 'Writing…' : 'Write an answer'}
          </button>
          {busy && (
            <button type="button" className="btn text-fg-muted" onClick={stop}>
              Stop
            </button>
          )}
        </div>
      </form>
      {error && (
        <p className="text-[12px] leading-snug text-danger [overflow-wrap:anywhere]" role="alert">
          {error}
        </p>
      )}
      {got && (
        <div className="anim-rise space-y-1">
          <div className="relative">
            <button ref={piece} className="piece w-full" title="Copy this answer" aria-label={`Copy the answer: ${got.say}`} onClick={() => onCopy(got)}>
              <span className="whitespace-pre-line [overflow-wrap:anywhere]">{withGaps(got.say)}</span>
            </button>
            {ticked(got)}
          </div>
          {doubt.length > 0 && <p className="text-[12px] text-warning">{doubt.length > 1 ? `Are ${and(doubt)} right? They aren’t` : `Is ${doubt[0]} right? It isn’t`} in your resume.</p>}
          <div className="-mx-1.5 flex items-center">
            <button className="btn h-7 px-1.5 text-[12px] text-accent" disabled={busy} title={over > 0 ? 'Fits it into the room the form has' : 'Half as long, for a form with little room'} onClick={() => void write(got.ask, got.say)}>
              Shorter
            </button>
            {!kept && (
              <button className="btn h-7 px-1.5 text-[12px] text-accent" title="Puts it with your answers below" onClick={() => (onKeep(got), setKept(true))}>
                Keep for other forms
              </button>
            )}
            <span className={`ml-auto pr-1.5 text-right text-[12px] tabular-nums ${over > 0 ? 'font-medium text-warning' : 'text-fg-muted'}`}>
              {over > 0 ? `${over} ${over === 1 ? room!.of.slice(0, -1) : room!.of} too long` : `${long}${room ? ` of ${room.most}` : ''} ${room?.of ?? 'characters'}`}
            </span>
          </div>
        </div>
      )}
    </section>
  )
}
