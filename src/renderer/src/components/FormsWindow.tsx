import { useEffect, useState } from 'react'
import { Check, ClipboardList } from 'lucide-react'
import type { FormAnswer, FormsContent } from '../../../shared/ipc'
import { forAnyForm, forThisForm, strayIn } from '../../../shared/resume/letterReuse'
import type { Piece } from '../../../shared/resume/pieces'
import { newId } from '../../../shared/resume/types'
import { FormAnswers, type Said } from './FormAnswers'
import { FormQuestion } from './FormQuestion'
import { FileChip, Segmented } from './ui'

/** The window that floats over the browser while an application form is filled in: the resume in
 *  pieces, one click to copy each. What was copied keeps a tick, so you see how far you got. */
export function FormsWindow() {
  const [content, setContent] = useState<FormsContent | null>(null)
  const [copied, setCopied] = useState<ReadonlySet<string>>(new Set())
  const [said, setSaid] = useState<Said | null>(null)
  const [view, setView] = useState<'resume' | 'answers'>('resume')
  const [answers, setAnswers] = useState<FormAnswer[]>([])
  useEffect(() => {
    // An email may have added some while this window was behind it.
    const load = (): void => void window.api.answers().then(setAnswers).catch(() => {})
    load()
    window.addEventListener('focus', load)
    return () => window.removeEventListener('focus', load)
  }, [])
  const keep = (next: FormAnswer[], done: Said): void => {
    setAnswers(next)
    setSaid(done)
    window.api.keepAnswers(next).catch((e) => setSaid({ text: String(e), failed: true }))
  }
  useEffect(() => {
    const load = (): void => void window.api.pieces().then(setContent).catch(() => {})
    load()
    return window.api.onPieces(load)
  }, [])
  // Asked for one part, it opens there.
  useEffect(() => {
    if (!content?.first) return
    setView('resume')
    requestAnimationFrame(() => [...document.querySelectorAll('[data-group]')].find((e) => e.getAttribute('data-group') === content.first)?.scrollIntoView({ block: 'start' }))
  }, [content])
  // Another resume, another form.
  useEffect(() => {
    setCopied(new Set())
    setSaid(null)
  }, [content?.key])

  /** `at` is the piece's place, so the same town in two jobs is ticked one at a time. */
  const copy = async (what: string, text: string, at = ''): Promise<void> => {
    try {
      await window.api.copyText(text)
      setCopied((c) => new Set(c).add(at))
      setSaid({ text: `Copied ${what}` })
    } catch (e) {
      setSaid({ text: String(e), failed: true })
    }
  }
  const tick = (at: string): React.ReactNode =>
    copied.has(at) && (
      <span className="anim-rise absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-success text-success-fg" aria-hidden>
        <Check size={10} strokeWidth={3} />
      </span>
    )
  const chip = (p: Piece, at: string): React.ReactNode => (
    <button key={at} className="piece max-w-full" title={`Copy: ${p.label}`} aria-label={`Copy ${p.label}: ${p.text}`} onClick={() => void copy(`“${p.text}”`, p.text, at)}>
      <span className="block truncate">{p.text}</span>
      {tick(at)}
    </button>
  )
  const block = (p: Piece, at: string, named = false): React.ReactNode => (
    <button key={at} className="piece w-full" title={`Copy: ${p.label}`} aria-label={`Copy ${p.label}: ${p.text}`} onClick={() => void copy(p.label === 'About' ? 'the text about you' : `the ${p.label.toLowerCase()}`, p.text, at)}>
      {named && <span className="block truncate text-[11.5px] text-fg-muted">{p.label}</span>}
      <span className="line-clamp-4 whitespace-pre-line [overflow-wrap:anywhere]">{p.text}</span>
      {tick(at)}
    </button>
  )

  if (!content) return <div className="h-screen bg-bg" />
  return (
    <div className="flex h-screen flex-col bg-bg text-fg">
      <header className="shrink-0 border-b border-line bg-surface px-4 py-2.5">
        <h1 className="truncate text-[13px] font-semibold" title={content.name}>
          {content.name}
        </h1>
        <p className="text-[12px] text-fg-muted">Click a piece to copy it, then ⌘V in the form.</p>
        <div className="mt-2 grid">
          <Segmented<'resume' | 'answers'> label="Copy from" value={view} onChange={setView} options={[{ value: 'resume', label: 'Your resume' }, { value: 'answers', label: 'Your answers' }]} />
        </div>
      </header>
      {/* Hidden, so a question and its answer are still there after a look at the resume. */}
      <FormAnswers
        hidden={view !== 'answers'}
        answers={answers}
        onChange={keep}
        onCopy={(a) => void copy(`“${a.ask}”`, a.say, `answer/${a.id}`)}
        tick={(id) => tick(`answer/${id}`)}
        named={(text) => forThisForm(text, content.job)}
        stray={(say) => (content.slips ? strayIn(say, { job: content.job, ...content.slips }) : null)}
      >
        {content.knows && (
          <FormQuestion
            key={content.key}
            knows={content.knows}
            onReady={() => setSaid({ text: 'Your answer is ready' })}
            onCopy={(got) => void copy('the answer', got.say, `asked/${got.say}`)}
            onKeep={(got) => {
              const [ask, say] = [got.ask, got.say].map((t) => forAnyForm(t, content.job, content.text))
              keep([...answers, { id: newId(), ask, say }], { text: say === got.say ? 'Saved with your answers' : 'Saved. In other forms it names the employer they are for.' })
            }}
            ticked={(got) => tick(`asked/${got.say}`)}
          />
        )}
      </FormAnswers>
      {view === 'resume' && (
      <main className="min-h-0 flex-1 space-y-4 overflow-auto px-4 pb-6 pt-3.5" data-testid="pieces">
        {content.files.length > 0 && (
          <section data-testid="files">
            <h2 className="mb-1.5 text-[12px] font-semibold text-fg-muted">To upload</h2>
            <div className="space-y-2">
              {content.files.map((f) => (
                <div key={f.docId} className="relative">
                  <FileChip
                    name={f.name}
                    className="w-full justify-start border-line-strong"
                    onDrag={() => window.api.dragPdf(f.docId, f.name).then(() => setCopied((c) => new Set(c).add(f.docId)))}
                    onShow={() => window.api.showPdf(f.docId, f.name)}
                    onError={(e) => setSaid({ text: String(e), failed: true })}
                  />
                  {tick(f.docId)}
                </div>
              ))}
            </div>
            <p className="mt-1.5 text-[12px] leading-snug text-fg-muted">Drag into the form, or onto the window that asks for a file.</p>
          </section>
        )}
        {!content.groups.length && <p className="py-10 text-center text-[12.5px] text-fg-muted">There is nothing in this resume yet.</p>}
        {content.groups.map((g, n) => (
          <section key={n} data-group={g.title} className="scroll-mt-3">
            <div className="mb-1.5 flex min-h-6 items-center gap-2">
              <h2 className="min-w-0 flex-1 truncate text-[12px] font-semibold text-fg-muted">{g.title}</h2>
              {g.all && g.items[0].small.length > 1 && (
                <button className="btn h-6 px-1.5 text-[12px] text-accent" onClick={() => void copy(`all ${g.items[0].small.length} ${g.title.toLowerCase()}`, g.all!)}>
                  Copy all
                </button>
              )}
            </div>
            <div className="space-y-2.5">
              {g.items.map((x, i) => (
                <div key={i} className={g.items.length > 1 || (x.small.length > 0 && x.long.length > 0) ? 'panel space-y-2 p-2.5' : 'space-y-2'}>
                  {x.small.length > 0 && <div className="flex flex-wrap gap-2">{x.small.map((p) => chip(p, `${n}/${i}/${p.label}/${p.text}`))}</div>}
                  {x.long.map((p) => block(p, `${n}/${i}/${p.text}`, x.long.some((o) => o.label !== p.label)))}
                </div>
              ))}
            </div>
          </section>
        ))}
      </main>
      )}
      <footer className="flex shrink-0 items-center gap-2 border-t border-line bg-surface py-2 pl-4 pr-2.5">
        <p role="status" className={`min-w-0 flex-1 line-clamp-2 text-[12px] leading-snug ${said?.failed ? 'text-danger' : 'text-fg-muted'}`} title={said?.text}>
          {said?.text ?? 'Nothing copied yet'}
        </p>
        {said?.undo && (
          <button className="btn shrink-0 text-accent" onClick={said.undo}>
            Undo
          </button>
        )}
        {view === 'resume' && (
          <button className="btn btn-outline shrink-0" onClick={() => void copy('the whole resume as text', content.text)}>
            <ClipboardList size={13} /> Copy all as text
          </button>
        )}
      </footer>
    </div>
  )
}
