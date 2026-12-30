import { useRef, useState, type ReactNode } from 'react'
import { Pencil, Plus } from 'lucide-react'
import type { FormAnswer } from '../../../shared/ipc'
import { newId } from '../../../shared/resume/types'
import { withGaps } from './Gaps'
import { cmd } from '../lib/platform'

/** What forms ask again and again, each with an example of an answer. */
const OFTEN: [string, string][] = [
  ['Street address', '18 Alder Lane, Seattle, WA 98101'],
  ['Earliest start date', 'Two weeks after an offer'],
  ['Notice period', 'Two weeks'],
  ['Desired salary', '$62,000 a year'],
  ['Permission to work', 'I am authorized to work in the United States and need no sponsorship.'],
  ['Reference', 'Ana Ruiz, my manager at Cedar Clinic\nana.ruiz@example.com, (555) 010-0142'],
  ['How I heard about it', 'LinkedIn'],
  ['Why I want to work here', 'I would like to work at [Company] because… In each form, [Company] is the name of that one.']
]

/** What the window says at its foot, and what takes it back. */
export interface Said {
  text: string
  failed?: boolean
  undo?(): void
}

interface Props {
  answers: FormAnswer[]
  onChange(answers: FormAnswer[], said: Said): void
  onCopy(answer: FormAnswer): void
  tick(id: string): ReactNode
  /** With the names of the job at hand. */
  named(text: string): string
  /** The employer of another application that a text names. */
  stray(text: string): string | null
  /** What comes before them: a question that only this form asks. */
  children?: ReactNode
  hidden?: boolean
}

/** The user's own answers, beside the resume in the window for online forms. */
export function FormAnswers({ answers, onChange, onCopy, tick, named, stray, children, hidden }: Props) {
  const [open, setOpen] = useState<FormAnswer | null>(null)
  const list = useRef<HTMLElement>(null)
  const isNew = open && !answers.some((a) => a.id === open.id)
  const left = OFTEN.filter(([ask]) => ask === 'Reference' || (!answers.some((a) => a.ask.trim().toLowerCase() === ask.toLowerCase()) && open?.ask !== ask))
  /** The keyboard goes on where the form was. */
  const close = (id: string): void => {
    setOpen(null)
    requestAnimationFrame(() => (list.current?.querySelector<HTMLElement>(`[data-answer="${id}"]`) ?? list.current?.querySelector<HTMLElement>('[data-add]'))?.focus())
  }
  const keep = (a: FormAnswer): void => {
    onChange(isNew ? [...answers, a] : answers.map((x) => (x.id === a.id ? a : x)), { text: `Saved “${a.ask}”` })
    close(a.id)
  }
  const drop = (a: FormAnswer): void => {
    const was = answers
    onChange(answers.filter((x) => x.id !== a.id), { text: `Deleted “${a.ask}”`, undo: () => onChange(was, { text: `“${a.ask}” is back` }) })
    close('')
  }
  const form = open && <Answer key={open.id} from={open} example={OFTEN.find(([ask]) => ask === open.ask)?.[1]} onKeep={keep} onCancel={() => close(isNew ? '' : open.id)} onDrop={isNew ? undefined : () => drop(open)} />

  return (
    <main ref={list} hidden={hidden} className="min-h-0 flex-1 space-y-2.5 overflow-auto px-4 pb-6 pt-3.5" data-testid="answers">
      {children}
      {!answers.length && !open && (
        <p className="pb-1 text-[12.5px] leading-relaxed text-fg-muted">Forms ask the same things every time. Keep your answers here and copy them with one click. They stay on this Mac and are never part of a resume.</p>
      )}
      {answers.map((a) => {
        if (open?.id === a.id) return form
        const [ask, say] = [named(a.ask), named(a.say)]
        const other = stray(say)
        return (
          <div key={a.id} className="relative">
            <button data-answer={a.id} className="piece w-full pr-9" title={`Copy: ${ask}`} aria-label={`Copy ${ask}: ${say}`} onClick={() => onCopy({ ...a, ask, say })}>
              <span className="block truncate text-[11.5px] text-fg-muted">{ask}</span>
              <span className="line-clamp-4 whitespace-pre-line [overflow-wrap:anywhere]">{withGaps(say)}</span>
              {tick(a.id)}
            </button>
            <button className="btn absolute right-1 top-1 h-7 w-7 justify-center p-0 text-fg-muted" aria-label={`Change ${ask}`} title="Change" onClick={() => setOpen(a)}>
              <Pencil size={12} />
            </button>
            {other && <p className="mt-1 px-0.5 text-[12px] leading-snug text-warning">Names {other}, which is another application.</p>}
          </div>
        )
      })}
      {isNew && form}
      {!open && (
        <button data-add className="btn btn-outline w-full" onClick={() => setOpen({ id: newId(), ask: '', say: '' })}>
          <Plus size={13} /> Add an answer
        </button>
      )}
      {!open && left.length > 0 && (
        <section className="pt-1.5">
          <h2 className="mb-1 text-[12px] font-semibold text-fg-muted">Often asked</h2>
          <div className="-ml-2 flex flex-wrap">
            {left.map(([ask]) => (
              <button key={ask} className="btn h-7 px-2 text-[12.5px] text-accent" onClick={() => setOpen({ id: newId(), ask, say: '' })}>
                <Plus size={12} /> {ask}
              </button>
            ))}
          </div>
        </section>
      )}
    </main>
  )
}

function Answer({ from, example, onKeep, onCancel, onDrop }: { from: FormAnswer; example?: string; onKeep(a: FormAnswer): void; onCancel(): void; onDrop?(): void }) {
  const [v, setV] = useState(from)
  const ok = !!v.ask.trim() && !!v.say.trim()
  const save = (): void => {
    if (ok) onKeep({ ...v, ask: v.ask.trim(), say: v.say.trim() })
  }
  return (
    <form
      className="panel space-y-2.5 p-3"
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onCancel()
        else if (e.key === 'Enter' && cmd(e)) save()
        else return
        e.preventDefault()
        e.stopPropagation()
      }}
    >
      <label className="block">
        <span className="label">What they ask</span>
        <input className="field" autoFocus={!from.ask} value={v.ask} placeholder="Notice period" onChange={(e) => setV({ ...v, ask: e.target.value })} />
      </label>
      <label className="block">
        <span className="label">Your answer</span>
        <textarea className="field block max-h-64" autoFocus={!!from.ask} rows={2} value={v.say} placeholder={example ?? 'Two weeks'} onChange={(e) => setV({ ...v, say: e.target.value })} />
      </label>
      <div className="flex items-center gap-1.5">
        {onDrop && (
          <button type="button" className="btn -ml-1.5 text-danger" onClick={onDrop}>
            Delete
          </button>
        )}
        <button type="button" className="btn ml-auto" onClick={onCancel}>
          Cancel
        </button>
        <button className="btn btn-primary" disabled={!ok}>
          Save
        </button>
      </div>
    </form>
  )
}
