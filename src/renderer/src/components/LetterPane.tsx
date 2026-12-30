import { useEffect, useMemo, useRef, useState } from 'react'
import { CircleAlert, FileText, Mail, MessageSquareText, Sparkles, Target, Trash2, UserRound, X } from 'lucide-react'
import type { LineFix } from '../../../shared/resume/slips'
import { respell } from '../../../shared/resume/spelling'
import type { Settings } from '../../../shared/ipc'
import { letterParts } from '../../../shared/resume/assist'
import { aiText, canDraft } from '../../../shared/resume/exports'
import { replaceAll } from '../../../shared/resume/find'
import { forLetter, howToApply } from '../../../shared/resume/howToApply'
import { gapsIn, greetingFor, LETTER_SCHEMA, letterGaps, letterOutline, letterPrompt, newLetter, wordCount } from '../../../shared/resume/letter'
import { sentOn } from '../../../shared/resume/job'
import { doubtful } from '../../../shared/resume/question'
import { employersOf, pastOf, renamed, reuseLetter, type Former, type Slip } from '../../../shared/resume/letterReuse'
import { calledDetails, type Detail } from '../../../shared/resume/details'
import type { JobInfo, Letter, ResumeDoc } from '../../../shared/resume/types'
import { aiOff, aiReady, heldNow, rulesNow } from '../lib/ai'
import { Mended } from './Mended'
import { FromPost } from './PostSays'
import { FindBar } from './form/FindBar'
import { RichText } from './form/RichText'
import { Spinner, thenNext } from './ui'

/** A letter in one of the other resumes. */
export interface EarlierLetter {
  abs: string
  /** "Cedar Clinic – Office Manager", or what the file is called. */
  name: string
  /** When its file was last changed, in ms. */
  at: number
  job: JobInfo | undefined
  letter: Letter
}
/** How many of them show at first. */
const FEW = 4

interface Props {
  doc: ResumeDoc
  /** Letters to start from, the latest first. */
  earlier: EarlierLetter[]
  /** What it still has from another job, and the ones this was for before. */
  slip: Slip | null
  former: Former[]
  /** Phone numbers and addresses in it that were changed since. */
  gone: Detail[]
  /** Puts the ones that count now in. */
  onBringUp(gone: Detail[]): void
  /** They are right as they are. */
  onForget(gone: Detail[]): void
  job: JobInfo
  settings: Settings | null
  /** Pages the letter takes, once it's drawn. */
  pages: number | null
  /** Words a spell check didn't know. */
  typos: { word: string; fix: string | null }[]
  /** Paragraphs with a mistake in them. */
  wrong: LineFix[]
  onKeepLine(line: string): void
  onIgnoreWord(w: string): void
  /** `step` makes it its own undo step. */
  onChange(letter: Letter, step?: boolean): void
  onRemove(): void
  /** “Replace all” ran, and changed this many places. */
  onReplaced(count: number): void
  onJobChange(job: JobInfo): void
  onPasteJob(): void
  onOpenSettings(): void
  /** Goes to the assistant with the letter. */
  onAsk(text: string): void
  /** A draft came in, or failed: the pane may be out of sight by then. */
  onDrafted(error?: string): void
}

export function LetterPane(p: Props) {
  const { doc, job } = p
  const letter = doc.letter
  const ai = aiReady(p.settings)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [drafted, setDrafted] = useState<string | null>(null)
  /** The letter has other names in it now: it was started `from` another one, or this one was changed. */
  const [reused, setReused] = useState<{ from?: string; check: string[] } | null>(null)
  const [all, setAll] = useState(false)
  const request = useRef<string | null>(null)
  const latest = useRef(p)
  latest.current = p
  const form = useRef<HTMLDivElement>(null)
  const cancel = (): void => {
    if (request.current) void window.api.agentCancel(request.current).catch(() => {})
    request.current = null
  }
  // Another file was opened: its letter is not the one this draft is for.
  useEffect(() => cancel, [])

  const stop = (): void => {
    cancel()
    setBusy(false)
  }
  const draft = async (): Promise<void> => {
    const rid = crypto.randomUUID()
    request.current = rid
    const before = letter?.body
    setBusy(true)
    setError(null)
    try {
      const { system, prompt, restore } = letterPrompt(doc, job, rulesNow())
      const r = await window.api.aiJson<{ body: string }>(system, prompt, LETTER_SCHEMA, rid)
      if (request.current !== rid) return
      // It is asked for the body alone, and may still send a whole letter.
      const { body } = letterParts(restore(typeof r.body === 'string' ? r.body : ''), doc.data.basics.name)
      if (!body) throw 'The AI sent back an empty letter. Try again.'
      const now = latest.current.doc.letter
      if (now?.body !== before) return setError('You changed the letter while the draft was being written, so it was not replaced.')
      latest.current.onChange({ ...(now ?? newLetter()), body }, true)
      latest.current.onDrafted()
      setDrafted(body)
    } catch (e) {
      if (request.current !== rid) return
      setError(String(e))
      latest.current.onDrafted(String(e))
    } finally {
      if (request.current === rid) {
        request.current = null
        setBusy(false)
      }
    }
  }
  const facts = canDraft(doc.data)
  const says = useMemo(() => howToApply(job.post).filter((d) => forLetter(d) || (d.about === 'ai' && !aiOff(p.settings))), [job.post, p.settings])
  const start = async (): Promise<void> => {
    const body = facts ? (await import('../../../shared/resume/draft')).draftLetter(doc.data, job) : letterOutline(job)
    p.onChange(newLetter(body), true)
    window.setTimeout(() => selectGap(0), 60)
  }
  const reuse = (l: EarlierLetter): void => {
    const { letter: made, check } = reuseLetter(l.letter, l.job, job, pastOf(doc.data), employersOf(doc.data))
    p.onChange(made, true)
    setReused({ from: l.job?.company.trim() || l.name, check })
  }
  const select = (at: number, length: number): void => {
    const el = form.current?.querySelector<HTMLTextAreaElement>('[data-letter-body] textarea')
    if (!el) return
    el.focus()
    el.setSelectionRange(at, at + length)
    el.scrollIntoView({ block: 'nearest' })
  }
  const selectGap = (n: number): void => {
    const el = form.current?.querySelector<HTMLTextAreaElement>('[data-letter-body] textarea')
    const gap = el && letterGaps(el.value)[n]
    if (gap) select(gap.at, gap.text.length)
  }

  /** The gap after the caret, or the first one. */
  const nextGap = (): void => {
    if (!letterGaps(letter?.body ?? '').length) {
      // Only above or below the text: "Dear [Name],".
      for (const el of form.current?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-letter-to], [data-letter-greeting], [data-letter-closing]') ?? []) {
        const [gap] = letterGaps(el.value)
        if (gap) return (el.focus(), el.setSelectionRange(gap.at, gap.at + gap.text.length))
      }
    }
    const el = form.current?.querySelector<HTMLTextAreaElement>('[data-letter-body] textarea')
    const after = el ? letterGaps(el.value).findIndex((g) => g.at >= el.selectionEnd) : -1
    selectGap(Math.max(after, 0))
  }

  const jobFields = (
    <div className="grid grid-cols-2 gap-3" data-own-undo>
      <label className="block">
        <span className="label">Company</span>
        <input className="field" placeholder="Who it’s for" value={job.company} onChange={(e) => p.onJobChange({ ...job, company: e.target.value })} />
      </label>
      <label className="block">
        <span className="label">Role</span>
        <input className="field" placeholder="Job title in the post" value={job.role} onChange={(e) => p.onJobChange({ ...job, role: e.target.value })} />
      </label>
    </div>
  )
  const draftButton = (main: boolean): React.ReactNode =>
    busy ? (
      <span className="flex items-center gap-2 text-[12.5px] text-fg-muted" role="status">
        <Spinner size={12} /> Writing a draft…
        <button className="btn h-7" onClick={stop}>
          Stop
        </button>
      </span>
    ) : (
      <button className={`btn ${main ? 'btn-primary' : ''}`} onClick={() => (ai ? void draft() : p.onOpenSettings())} title={ai ? 'Uses your resume and the job post. ⌘Z brings the old text back' : 'Needs an AI app on this Mac. Settings shows which'}>
        <Sparkles size={13} /> {letter?.body.trim() ? <span>Redraft<span className="@max-xs:hidden"> with AI</span></span> : 'Draft with AI'}
      </button>
    )
  const postHint = !job.post.trim() && (
    <button className="flex items-center gap-1.5 text-left text-[12px] text-accent hover:underline" onClick={p.onPasteJob}>
      <Target size={12} className="shrink-0" /> Paste the job post for a letter that fits it
    </button>
  )

  if (!letter)
    return (
      <div className="h-full overflow-auto" data-testid="letter-pane">
        <div className="mx-auto flex max-w-md flex-col gap-5 px-6 pb-10 pt-[12vh]">
          <div className="flex flex-col items-center gap-2 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-soft text-accent">
              <Mail size={20} />
            </span>
            <h2 className="text-[15px] font-semibold">Write a cover letter</h2>
            <p className="text-balance text-[12.5px] leading-relaxed text-fg-muted">It’s saved with this resume and gets the same heading, fonts and color.</p>
          </div>
          {jobFields}
          {postHint}
          <FromPost says={says} />
          <div className="flex flex-wrap items-center justify-center gap-2">
            {ai && draftButton(true)}
            {!busy && (
              <button className={`btn ${ai ? 'btn-outline' : 'btn-primary'}`} onClick={start}>
                {facts ? 'Start from your resume' : 'Start with an outline'}
              </button>
            )}
            {!ai && !aiOff(p.settings) && draftButton(false)}
          </div>
          {error && <p className="anim-rise text-center text-xs text-danger [overflow-wrap:anywhere]">{error}</p>}
          {!busy && p.earlier.length > 0 && (
            <section>
              <h3 className="mb-2 text-center text-[12px] text-fg-muted">Or start from a letter you’ve written</h3>
              <ul className="panel max-h-72 divide-y divide-line overflow-auto" data-testid="earlier-letters">
                {(all ? p.earlier : p.earlier.slice(0, FEW)).map((l) => (
                  <li key={l.abs}>
                    <button className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left transition-colors hover:bg-surface-2" onClick={() => reuse(l)}>
                      <FileText size={14} className="shrink-0 text-fg-muted" />
                      <span className="min-w-0 flex-1 truncate text-[13px]" title={l.name}>
                        {l.name}
                      </span>
                      <span className="shrink-0 text-xs text-fg-muted">{dayLabel(l.at)}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {!all && p.earlier.length > FEW && (
                <div className="mt-1.5 text-center">
                  <button className="btn text-fg-muted" onClick={() => setAll(true)}>
                    Show all {p.earlier.length}
                  </button>
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    )

  const set = (patch: Partial<Letter>): void => p.onChange({ ...letter, ...patch })
  const gaps = gapsIn(letter)
  const words = wordCount(letter.body)
  const added = drafted ? doubtful(letter.body, { resume: aiText(doc.data), rules: rulesNow(), post: job.post, contact: heldNow().contact }) : []
  const company = job.company.trim()
  const hello = greetingFor(letter, company)
  const show = (text: string): void => {
    const at = letter.body.indexOf(text)
    if (at >= 0) select(at, text.length)
    else form.current?.querySelector<HTMLElement>(`[data-letter-${letter.greeting.includes(text) ? 'greeting' : 'to'}]`)?.focus()
  }
  const check = reused?.check.filter((s) => letter.body.includes(s)) ?? []
  const mend = (f: LineFix): void => p.onChange({ ...letter, body: letter.body.split('\n').map((t) => (t === f.was ? f.now : t)).join('\n') }, true)
  /** With the names of this job in place of the other one's. */
  const mended = p.slip && (company || p.slip.about !== 'company') ? renamed(letter, p.slip, p.former, job, doc.data) : null
  const tips: { text: string; mended?: LineFix; actions?: { label: string; run(): void }[] }[] = [
    ...(p.slip
      ? [
          {
            text: `It still ${p.slip.says}, ${p.slip.about === 'person' ? `from when this one was for ${p.slip.from.company.trim()}` : `which ${p.slip.before ? 'this one was for before' : 'is another application'}`}.`,
            actions: [...(mended && JSON.stringify(mended.letter) !== JSON.stringify(letter) ? [{ label: 'Change it', run: () => (p.onChange(mended.letter, true), setReused({ check: mended.check })) }] : []), { label: 'Show', run: () => show(p.slip!.words) }]
          }
        ]
      : []),
    ...(p.gone.length
      ? [{ text: `It has your old ${calledDetails(p.gone)}.`, actions: [{ label: p.gone.length > 1 ? 'Put the new ones in' : 'Put the new one in', run: () => p.onBringUp(p.gone) }, { label: 'Ignore', run: () => p.onForget(p.gone) }] }]
      : []),
    ...(p.pages && p.pages > 1 ? [{ text: 'It runs onto a second page. Aim for one.' }] : []),
    ...(company && words > 40 && !`${letter.greeting} ${letter.to} ${letter.body}`.toLowerCase().includes(company.toLowerCase()) ? [{ text: `${company} isn’t mentioned anywhere in the letter.` }] : []),
    ...(added.length ? [{ text: `Check ${added.join(', ')}: not in your resume.` }] : []),
    ...p.typos
      .filter(({ word }) => !p.wrong.some((f) => f.was.includes(word) && !f.now.includes(word)))
      .slice(0, 5)
      .map(({ word, fix }) => ({
        text: `Possible typo: “${word}”.${fix ? ` Should it be “${fix}”?` : ''}`,
        actions: [...(fix ? [{ label: 'Fix', run: () => p.onChange({ ...letter, body: respell(letter.body, word, fix) }, true) }] : []), { label: 'Ignore', run: () => p.onIgnoreWord(word) }]
      })),
    ...p.wrong.slice(0, 5).map((f) => ({ text: f.was, mended: f, actions: [{ label: 'Fix', run: () => mend(f) }, { label: 'Ignore', run: () => p.onKeepLine(f.was) }] }))
  ]
  return (
    <div className="flex h-full flex-col" data-testid="letter-pane">
      <div className="@container flex h-11 shrink-0 items-center gap-1 border-b border-line bg-surface pl-4 pr-3">
        {/* In a narrow window the count makes room for what is still to do. */}
        <span className={`shrink-0 pr-2 text-[12.5px] text-fg-muted ${gaps.length ? '@max-md:hidden' : ''}`} aria-live="polite">
          {words} {words === 1 ? 'word' : 'words'}
        </span>
        <span className="flex min-w-0 flex-1">
          {gaps.length > 0 && (
            <button className="flex min-w-0 items-center gap-1.5 rounded-full bg-warning-soft px-2.5 py-0.5 text-[12px] text-warning hover:underline" title="Go to the next [gap] in the letter" onClick={nextGap}>
              <CircleAlert size={12} className="shrink-0" />
              <span className="truncate">{gaps.length === 1 ? '1 gap to fill in' : `${gaps.length} gaps to fill in`}</span>
            </button>
          )}
        </span>
        {ai && !busy && letter.body.trim() && (
          <button className="btn" onClick={() => p.onAsk(letter.body)} title="Say what should be different, such as “shorter” or “less formal”">
            <MessageSquareText size={13} /> <span className="@max-md:sr-only">Ask for a change</span>
          </button>
        )}
        {!aiOff(p.settings) && draftButton(false)}
        <button className="btn btn-icon text-fg-muted" onClick={p.onRemove} title="Delete this letter" aria-label="Delete this letter">
          <Trash2 size={14} />
        </button>
      </div>
      <FindBar
        scroller={form}
        content={letter}
        label="Find in the letter"
        onReplaceAll={(query, by) => {
          const { value, count } = replaceAll(letter, query, by)
          if (count) p.onChange(value, true)
          p.onReplaced(count)
        }}
      />
      <div ref={form} data-form data-testid="letter-form" className="relative min-h-0 flex-1 overflow-auto">
        <div className="mx-auto max-w-2xl space-y-4 px-6 py-5">
          {error && <p className="anim-rise text-xs text-danger [overflow-wrap:anywhere]">{error}</p>}
          {reused && (
            <div className="anim-rise relative rounded-xl bg-accent-soft py-3 pl-3.5 pr-10 text-[12.5px] leading-relaxed" data-testid="letter-reused" role="status">
              <p>
                {reused.from ? `Started from your letter to ${reused.from}, with the names changed.` : 'The names are changed.'} {check.length ? `Is this true of ${company} too?` : 'Read it through for anything that was only true there.'}
              </p>
              {check.length > 0 && (
                <ul className="mt-1.5 space-y-1">
                  {check.map((s) => (
                    <li key={s}>
                      <button className="text-left text-accent hover:underline" onClick={() => show(s)}>
                        “{s}”
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <button className="btn btn-icon absolute right-1.5 top-1.5 h-7 w-7 text-fg-muted" onClick={() => setReused(null)} title="Done" aria-label="Done">
                <X size={13} />
              </button>
            </div>
          )}
          {jobFields}
          {postHint}
          <FromPost says={says} />
          <label className="block">
            <span className="label">Addressed to</span>
            <textarea data-letter-to className="field block" rows={2} placeholder="Name, title, address (optional)" value={letter.to} onChange={(e) => set({ to: e.target.value })} />
          </label>
          <div>
            <label className="block">
              <span className="label">Greeting</span>
              <input data-letter-greeting className="field" placeholder="Dear Hiring Manager," value={letter.greeting} onChange={(e) => set({ greeting: e.target.value })} />
            </label>
            {hello && (
              <button className="mt-1.5 flex items-center gap-1.5 text-left text-[12px] text-accent hover:underline" onClick={() => p.onChange({ ...letter, greeting: hello }, true)}>
                <UserRound size={12} className="shrink-0" /> Greet them by name: “{hello}”
              </button>
            )}
          </div>
          <div data-letter-body>
            <span className="label" aria-hidden>
              Letter
            </span>
            <RichText label="Letter" rows={14} rewrite={false} gaps={letterGaps} value={letter.body} placeholder="Leave an empty line between paragraphs. Start a line with “- ” for a bullet." onChange={(body) => set({ body })} />
          </div>
          <label className="block">
            <span className="label">Sign-off</span>
            <input data-letter-closing className="field" placeholder="Sincerely," value={letter.closing} onChange={(e) => set({ closing: e.target.value })} />
          </label>
          {tips.length > 0 && (
            <ul
              className="space-y-1.5"
              data-testid="letter-tips"
              onClickCapture={(e) => {
                const button = (e.target as Element).closest('button')
                const around = e.currentTarget.parentElement
                if (button) thenNext(button, e.currentTarget, 'button', () => around?.querySelector<HTMLElement>('[data-letter-body] textarea'))
              }}
            >
              {tips.map((t) => (
                <li key={t.text} className="flex items-center gap-2 text-[12px] text-fg-muted">
                  <CircleAlert size={13} className="shrink-0 text-warning" />
                  <span className={`min-w-0 [overflow-wrap:anywhere] ${t.mended ? 'text-fg' : ''}`}>{t.mended ? <Mended was={t.mended.was} now={t.mended.now} /> : t.text}</span>
                  {t.actions?.map((a) => (
                    <button key={a.label} className="shrink-0 rounded px-1 text-accent hover:underline" onClick={a.run}>
                      {a.label}
                    </button>
                  ))}
                </li>
              ))}
            </ul>
          )}
          <p className="text-[11.5px] text-fg-faint">Dated {sentOn(job) ? 'the day you marked it sent' : 'today, until you mark it sent in Job match'}.</p>
        </div>
      </div>
    </div>
  )
}

const dayLabel = (at: number, now = new Date()): string => {
  const d = new Date(at)
  if (d.toDateString() === now.toDateString()) return 'Today'
  return d.toLocaleDateString([], { day: 'numeric', month: 'short', ...(d.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }) })
}
