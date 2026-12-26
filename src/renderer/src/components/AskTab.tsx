import { aiNote } from '../../../shared/resume/exports'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowUp, Check, CornerDownLeft, MessageSquareText, X } from 'lucide-react'
import type { Settings } from '../../../shared/ipc'
import { aiLabel, aiReady } from '../lib/ai'
import { Spinner, useStartIn } from './ui'
import { newNumbers } from '../../../shared/resume/applyEdit'

export interface Edit {
  find: string
  replace: string
  why: string
}

interface Msg {
  role: 'user' | 'assistant'
  text: string
  edits?: (Edit & { state?: 'applied' | 'missing' | 'ambiguous' | 'dismissed' })[]
}

interface Props {
  resume: string
  jd: string
  settings: Settings | null
  docKey?: string
  chatKey?: string
  latex?: boolean
  /** A question asked from elsewhere; a new number asks it again. */
  ask?: { text: string; n: number } | null
  onOpenSettings(): void
  onApply(edit: Edit): 'applied' | 'missing' | 'ambiguous'
}

export const COACH_SYSTEM = `You are the resume coach inside Résumière, a resume editor. You only help with this person's resume, cover letters, job applications and interview prep tied to this resume. If asked anything else (general coding, trivia, other tasks), reply briefly that you only help with their resume and suggest a resume question instead, with no edits.

Rules:
- Ground every answer in the resume text provided. Never invent employers, dates, metrics, skills or results. If a number would help but isn't in the resume, ask for it instead of making one up.
- Be direct and specific. Short paragraphs or short bullet lists. No preamble.
- The user sees every edit with its reason next to your reply. Don't repeat or announce edits there: when there are edits, the reply is at most three sentences, such as what you need to know to go on, or what the job post asks for that the resume doesn't show.
- When a concrete change to the resume would help, include it in "edits". Each edit's "find" must be an exact, contiguous substring copied from the resume text (one bullet, line or phrase), and "replace" is the new text for it. A bullet still reads like one: it starts with a verb, with no label in front. Keep the same markdown style (**bold**). At most 5 edits. Leave "edits" empty when no change is needed.
- "why" is one short sentence explaining the edit.`

/** What the coach is sent: the resume, the job post if any, and the last 8 turns. */
export function coachPrompt(resume: string, jd: string, latex: boolean, history: { role: 'user' | 'assistant'; text: string }[]): string {
  const convo = history
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'User' : 'Coach'}: ${m.text}`)
    .join('\n\n')
  return `${aiNote()}

${latex ? 'RESUME (LaTeX source; copy "find" exactly from this source, including LaTeX commands)' : 'RESUME (Markdown; copy "find" exactly, without heading or list marks)'}:\n<<<\n${resume.slice(0, 30000)}\n>>>\n\n${jd.trim() ? `JOB POST:\n<<<\n${jd.slice(0, 12000)}\n>>>\n\n` : ''}CONVERSATION:\n${convo}\n\nAnswer the user's last message.`
}

// Job-post questions only make sense once a post is pasted in Job match.
const SUGGESTIONS = [
  'What are the three weakest bullets, and how do I fix them?',
  'Tighten my summary for the job I pasted',
  'Which skills is the job post asking for that I should show more clearly?',
  'What will an interviewer most likely ask me about?'
]
const NO_JOB_SUGGESTIONS = [
  'What are the three weakest bullets, and how do I fix them?',
  'Tighten my summary',
  'Which results are missing a number?',
  'What will an interviewer most likely ask me about?'
]

export const COACH_SCHEMA = {
  type: 'object',
  properties: {
    reply: { type: 'string' },
    edits: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          find: { type: 'string' },
          replace: { type: 'string' },
          why: { type: 'string' }
        },
        required: ['find', 'replace', 'why']
      }
    }
  },
  required: ['reply', 'edits']
}

export function AskTab(p: Props) {
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const runId = useRef(0)
  const end = useRef<HTMLDivElement>(null)
  const ready = aiReady(p.settings)
  const box = useRef<HTMLTextAreaElement>(null)
  useStartIn(box, ready)

  const storeKey = `rb-chat:${p.chatKey ?? p.docKey ?? 'none'}`
  const loadedKey = useRef<string | null>(null)
  /** The chat whose earlier messages are here. */
  const [loaded, setLoaded] = useState<string | null>(null)
  const request = useRef<string | null>(null)
  useEffect(() => {
    runId.current++
    loadedKey.current = storeKey
    let saved: Msg[] = []
    try {
      saved = JSON.parse(localStorage.getItem(storeKey) ?? '[]')
    } catch {
    }
    setMsgs(Array.isArray(saved) ? saved : [])
    setLoaded(storeKey)
    setBusy(false)
    setError(null)
  }, [storeKey])
  useEffect(() => {
    try {
      if (loadedKey.current === storeKey && msgs.length) localStorage.setItem(storeKey, JSON.stringify(msgs.slice(-30)))
    } catch {
    }
  }, [msgs, storeKey])
  const stop = (): void => {
    runId.current++
    setBusy(false)
    if (request.current) void window.api.agentCancel(request.current).catch(() => {})
    request.current = null
  }
  const clear = (): void => {
    stop()
    setMsgs([])
    setError(null)
    try {
      localStorage.removeItem(storeKey)
    } catch {
    }
  }

  useEffect(() => {
    // An answer longer than the page is read from its first line.
    const last = end.current?.previousElementSibling
    const long = !busy && msgs.at(-1)?.role === 'assistant' && last && last.clientHeight > (end.current?.parentElement?.clientHeight ?? Infinity) - 40
    const how = { behavior: 'smooth' } as const
    if (long) last.scrollIntoView({ block: 'start', ...how })
    else end.current?.scrollIntoView({ block: 'end', ...how })
  }, [msgs.length, busy])

  const send = async (text: string, instead = false): Promise<void> => {
    const q = text.trim()
    if (!q || (busy && !instead)) return
    if (busy) stop()
    const id = ++runId.current
    const history = [...msgs, { role: 'user' as const, text: q }]
    setMsgs(history)
    setDraft('')
    setBusy(true)
    setError(null)
    // After one of the suggestions too: the next question goes in here, and Escape stops the answer from here.
    box.current?.focus({ preventScroll: true })
    const prompt = coachPrompt(p.resume, p.jd, !!p.latex, history)
    try {
      const rid = crypto.randomUUID()
      request.current = rid
      const r = await window.api.aiJson<{ reply: string; edits?: Edit[] }>(COACH_SYSTEM, prompt, COACH_SCHEMA, rid)
      if (id !== runId.current) return
      const edits = (r.edits ?? [])
        .filter((e) => e.find?.trim() && typeof e.replace === 'string' && e.find !== e.replace)
        .slice(0, 5)
      setMsgs((m) => [
        ...m,
        { role: 'assistant', text: String(r.reply ?? '').trim() || 'Done.', edits }
      ])
    } catch (e) {
      if (id === runId.current) setError(String(e))
    } finally {
      if (id === runId.current) setBusy(false)
    }
  }

  const asked = useRef(0)
  useEffect(() => {
    if (!p.ask || p.ask.n === asked.current || !ready || loaded !== storeKey) return
    asked.current = p.ask.n
    void send(p.ask.text, true)
  }, [p.ask, ready, loaded, storeKey])

  const mark = (mi: number, ei: number, state: 'applied' | 'missing' | 'ambiguous' | 'dismissed'): void =>
    setMsgs((m) =>
      m.map((x, i) =>
        i !== mi ? x : { ...x, edits: x.edits?.map((e, j) => (j === ei ? { ...e, state } : e)) }
      )
    )

  if (!ready)
    return (
      <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-soft text-accent">
          <MessageSquareText size={20} />
        </span>
        <div className="text-[13px] font-semibold">Ask about your resume</div>
        <p className="text-xs leading-relaxed text-fg-muted">
          Chat with a coach that knows your resume. It works through an AI app on this Mac, such as
          Claude Code or Codex, with the Claude or ChatGPT plan you have.
        </p>
        <button className="btn btn-primary" onClick={p.onOpenSettings}>
          Choose an AI app
        </button>
      </div>
    )

  return (
    <div className="flex h-full min-h-[420px] flex-col" data-testid="ask-tab">
      <div className="min-h-0 flex-1 space-y-3 overflow-auto p-4">
        {msgs.length === 0 && (
          <div className="anim-rise space-y-3">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-soft text-accent">
                <MessageSquareText size={14} />
              </span>
              <div>
                <div className="text-[13px] font-semibold">Resume coach</div>
                <div className="text-[11px] text-fg-faint">
                  {aiLabel(p.settings)} · knows this resume{p.jd.trim() ? ' and the job post' : ''}
                </div>
              </div>
            </div>
            <div className="space-y-1.5">
              {(p.jd.trim() ? SUGGESTIONS : NO_JOB_SUGGESTIONS).map((s) => (
                <button
                  key={s}
                  className="block w-full rounded-lg border border-line bg-surface px-3 py-2 text-left text-[12px] text-fg-muted transition-[background-color,color,transform] duration-150 ease-out hover:bg-surface-2 hover:text-fg active:scale-[0.98]"
                  onClick={() => void send(s)}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {msgs.map((m, mi) =>
          m.role === 'user' ? (
            <div
              key={mi}
              className="anim-rise ml-8 rounded-2xl rounded-br-md bg-accent px-3 py-2 text-[12.5px] leading-relaxed text-accent-fg [overflow-wrap:anywhere]"
            >
              {m.text}
            </div>
          ) : (
            <div key={mi} className="anim-rise scroll-mt-3 space-y-2">
              <Reply text={m.text} />
              {m.edits?.map((e, ei) => (
                <div
                  key={ei}
                  className={`rounded-xl border p-2.5 text-[12px] transition-opacity duration-200 ${e.state === 'dismissed' ? 'opacity-40' : ''} ${e.state === 'applied' ? 'border-success/40 bg-success-soft/40' : 'border-line bg-surface'}`}
                >
                  <div className="text-fg-faint line-through decoration-danger/50 [overflow-wrap:anywhere]">
                    {e.find.replace(/\*\*/g, '')}
                  </div>
                  <div className="mt-1 [overflow-wrap:anywhere]">{bold(e.replace)}</div>
                  {e.why && <div className="mt-1.5 text-[11px] text-fg-muted">{e.why}</div>}
                  {/* Coaches turn "by half" into "50%": a figure found nowhere in the resume is worth a second look. */}
                  {!e.state && newNumbers(p.resume, e.replace).length > 0 && (
                    <div className="mt-1.5 text-[11px] text-warning">Check {newNumbers(p.resume, e.replace).join(', ')}: not in your resume.</div>
                  )}
                  <div className="mt-2 flex items-center gap-1.5">
                    {!e.state && (
                      <>
                        <button
                          className="btn btn-primary h-6 px-2 text-[11.5px]"
                          onClick={() => mark(mi, ei, p.onApply(e))}
                        >
                          <Check size={12} /> Apply
                        </button>
                        <button
                          className="btn h-6 px-2 text-[11.5px] text-fg-muted"
                          onClick={() => mark(mi, ei, 'dismissed')}
                        >
                          <X size={12} /> Skip
                        </button>
                      </>
                    )}
                    {e.state === 'applied' && (
                      <span className="flex items-center gap-1 text-[11px] text-success">
                        <Check size={12} /> Applied. ⌘Z to undo
                      </span>
                    )}
                    {e.state === 'ambiguous' && (
                      <span className="text-[11px] text-warning">
                        That text appears more than once. Change it yourself in Write.
                      </span>
                    )}
                    {e.state === 'missing' && (
                      <span className="text-[11px] text-warning">
                        That text isn’t in the resume anymore.
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )
        )}
        {busy && (
          <div className="anim-rise flex items-center gap-2 text-[12px] text-fg-faint">
            <Spinner size={11} /> Thinking…
            <button
              className="ml-auto rounded-md px-2 py-0.5 text-[11.5px] text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
              onClick={stop}
            >
              Stop
            </button>
          </div>
        )}
        {error && <p className="anim-rise text-xs text-danger [overflow-wrap:anywhere]">{error}</p>}
        <div ref={end} />
      </div>
      <form
        className="@container border-t border-line p-3"
        onSubmit={(e) => {
          e.preventDefault()
          void send(draft)
        }}
      >
        <div className="relative">
          <textarea
            ref={box}
            className="field block max-h-40 min-h-[64px] resize-none pr-10 text-[12.5px]"
            placeholder="Ask about your resume…"
            aria-label="Ask about your resume"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && busy) {
                e.preventDefault()
                e.stopPropagation()
                stop()
                return
              }
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                void send(draft)
              }
            }}
          />
          <button
            type="submit"
            disabled={!draft.trim() || busy}
            aria-label="Send"
            className="absolute bottom-2 right-2 flex h-7 w-7 items-center justify-center rounded-lg bg-accent text-accent-fg transition-[opacity,transform] duration-150 ease-out active:scale-[0.92] disabled:opacity-30"
          >
            <ArrowUp size={14} />
          </button>
        </div>
        <div className="mt-1.5 flex items-center gap-2 whitespace-nowrap text-[10.5px] text-fg-faint">
          {msgs.length > 0 && (
            <button type="button" className="rounded px-1 text-fg-muted hover:text-fg" onClick={clear}>
              New chat
            </button>
          )}
          <span className="hidden items-center gap-1 @md:flex">
            <CornerDownLeft size={10} /> to send · ⇧↩ new line · esc stops
          </span>
          <span className="ml-auto">Only your resume and job post are sent</span>
        </div>
      </form>
    </div>
  )
}

/** What the coach says, with its lists set as lists. */
function Reply({ text }: { text: string }) {
  const parts: { kind: 'ul' | 'ol' | 'p'; lines: string[]; from?: number }[] = []
  for (const raw of text.split('\n')) {
    const item = /^\s*(?:([-•*])|(\d{1,2})[.)])\s+(?=\S)/.exec(raw)
    const kind = !item ? 'p' : item[1] ? 'ul' : 'ol'
    const line = (item ? raw.slice(item[0].length) : raw.replace(/^#{1,4}\s+(.+)$/, '**$1**')).trim()
    const last = parts.at(-1)
    if (!line) {
      // A list with a blank line between its items is still one list.
      if (last?.kind === 'p') parts.push({ kind: 'p', lines: [] })
    } else if (!item && last && last.kind !== 'p' && /^\s{2}/.test(raw)) last.lines.push(`${last.lines.pop()}\n${line}`)
    else if (last?.kind === kind) last.lines.push(line)
    else parts.push({ kind, lines: [line], from: item?.[2] ? Number(item[2]) : undefined })
  }
  return (
    <div className="space-y-2 text-[12.5px] leading-relaxed [overflow-wrap:anywhere]">
      {parts
        .filter((x) => x.lines.length)
        .map(({ kind: Kind, lines, from }, i) =>
          Kind === 'p' ? (
            <p key={i} className="whitespace-pre-wrap">
              {bold(lines.join('\n'))}
            </p>
          ) : (
            <Kind key={i} start={from} className={`space-y-1 whitespace-pre-wrap pl-4 marker:text-fg-muted ${Kind === 'ul' ? 'list-disc' : 'list-decimal'}`}>
              {lines.map((l, n) => (
                <li key={n}>{bold(l)}</li>
              ))}
            </Kind>
          )
        )}
    </div>
  )
}

function bold(text: string): ReactNode[] {
  return text
    .split(/(\*\*[^*]+\*\*)/g)
    .map((part, i) =>
      part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
        <strong key={i}>{part.slice(2, -2)}</strong>
      ) : (
        part
      )
    )
}
