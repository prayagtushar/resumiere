import { createContext, useContext, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Plus, Search } from 'lucide-react'
import { bulletLibrary, entryLibrary, itemLibrary, type LibraryEntry, type LibraryFile, type LibraryItem } from '../../../../shared/resume/library'
import type { Entry, ResumeDoc } from '../../../../shared/resume/types'
import { Dialog, quoted } from '../ui'

/** The other resumes in the folder; null when there are none. */
export const LibraryContext = createContext<LibraryFile[] | null>(null)

interface Row {
  key: string
  text: string
  /** What it says, in small, where the first line is only a title. */
  more?: string
  /** Which job or section it is from. */
  from?: string
  files: string[]
  add(): void
}

/** A short list is quicker to read than to search. */
const SEARCH_FROM = 9

const where = ({ from, files }: Row): string => [from, `in ${files[0]}${files.length > 1 ? ` and ${files.length - 1} more` : ''}`].filter(Boolean).join(' · ')

/** Things from your other resumes, to add here with one press each. */
function Reuse(p: { title: string; subtitle: string; what: string; nothing: string; groups: { title: string; list: Row[] }[]; onClose(): void }) {
  const [query, setQuery] = useState('')
  // As it opens: the window keeps its size while rows are added and go.
  const [long] = useState(() => p.groups.reduce((n, g) => n + g.list.length, 0) >= SEARCH_FROM)
  const list = useRef<HTMLDivElement>(null)
  /** The row goes once it is added; the keyboard goes on to the next one. */
  const add = (r: Row, button: HTMLElement): void => {
    const i = [...list.current!.querySelectorAll('[data-add]')].indexOf(button)
    r.add()
    requestAnimationFrame(() => {
      if (document.activeElement !== document.body) return
      const left = list.current?.querySelectorAll<HTMLElement>('[data-add]')
      ;(left?.[Math.min(i, left.length - 1)] ?? document.querySelector<HTMLElement>('[role="dialog"] .btn-primary'))?.focus()
    })
  }
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const groups = p.groups.map((g) => ({ ...g, list: g.list.filter((r) => words.every((w) => `${r.text} ${r.more ?? ''} ${r.from ?? ''} ${r.files.join(' ')}`.toLowerCase().includes(w))) })).filter((g) => g.list.length)
  // Outside the form, so its search box keeps its own undo.
  return createPortal(
    <Dialog
      title={p.title}
      subtitle={p.subtitle}
      width="max-w-2xl"
      tall={long}
      onClose={p.onClose}
      footer={
        <button className="btn btn-primary ml-auto" onClick={p.onClose}>
          Done
        </button>
      }
    >
      {long && (
        <div className="sticky top-0 z-10 bg-surface px-6 pb-3 pt-1">
          <div className="relative">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-faint" />
            <input autoFocus className="field pl-8" aria-label={`Search ${p.what}`} placeholder={`Search your ${p.what}`} value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
        </div>
      )}
      <div ref={list} className="space-y-5 px-6 pb-6" data-testid="library">
        {!groups.length ? (
          <p className={`text-center text-[13px] text-fg-muted ${long ? 'py-12' : 'py-6'}`}>{query ? `Nothing matches ${quoted(query)}.` : p.nothing}</p>
        ) : (
          groups.map((g) => (
            <section key={g.title}>
              <h3 className="mb-1.5 text-[12.5px] font-semibold">{g.title}</h3>
              <ul className="panel divide-y divide-line">
                {g.list.map((r) => (
                  <li key={r.key} className="flex items-start gap-3 py-2.5 pl-3.5 pr-2.5">
                    <div className="min-w-0 flex-1 select-text [overflow-wrap:anywhere]">
                      <div className={`text-[13px] leading-snug ${r.more === undefined ? '' : 'font-medium'}`}>{r.text}</div>
                      {r.more && <div className="mt-0.5 line-clamp-2 text-[12.5px] leading-snug">{r.more}</div>}
                      <div className="mt-1 truncate text-[11.5px] text-fg-muted" title={r.files.join(', ')}>
                        {where(r)}
                      </div>
                    </div>
                    <button data-add className="btn btn-outline h-7 shrink-0" aria-label={`Add ${r.text.slice(0, 80)}`} onClick={(e) => add(r, e.currentTarget)}>
                      <Plus size={13} /> Add
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
    </Dialog>,
    document.body
  )
}

/** Bullets from your other resumes, to add to this entry. */
export function LibraryDialog({ entry, onAdd, onClose }: { entry: Entry; onAdd(text: string): void; onClose(): void }) {
  const files = useContext(LibraryContext)
  const all = useMemo(() => bulletLibrary(files ?? [], entry), [files, entry])
  const rows = (same: boolean): Row[] => all.filter((b) => b.same === same).map((b) => ({ key: b.text, text: b.text, from: same ? undefined : b.from, files: b.files, add: () => onAdd(b.text) }))
  return (
    <Reuse
      title="Bullets from your other resumes"
      subtitle={`Adds to ${entry.title.trim() || 'this entry'}. The other resumes stay as they are.`}
      what="bullets"
      nothing="No other bullets yet. As you make versions for different jobs, everything you’ve written shows up here."
      groups={[
        { title: `From ${entry.subtitle.trim() || entry.title.trim() || 'this job'}`, list: rows(true) },
        { title: 'From other jobs and projects', list: rows(false) }
      ]}
      onClose={onClose}
    />
  )
}

/** Whole jobs, schools or projects this resume doesn't have. */
export const useEntryLibrary = (title: string, here: ResumeDoc): LibraryEntry[] => {
  const files = useContext(LibraryContext)
  return useMemo(() => (files?.length ? entryLibrary(files, title, here) : []), [files, title, here])
}
export function EntriesDialog({ one, found, onAdd, onClose }: { one: string; found: LibraryEntry[]; onAdd(e: LibraryEntry): void; onClose(): void }) {
  const many = one === 'entry' ? 'entries' : `${one}s`
  return (
    <Reuse
      title={`${many[0].toUpperCase()}${many.slice(1)} from your other resumes`}
      subtitle="Each comes with its dates and bullets. The other resumes stay as they are."
      what={many}
      nothing={`Every one of your ${many} is in this resume now.`}
      groups={[
        {
          title: 'Not in this resume',
          list: found.map((f) => ({
            key: f.entry.id,
            text: [f.entry.title, f.entry.subtitle].map((t) => t.trim()).filter(Boolean).join(', '),
            more: f.entry.bullets.filter((b) => b.trim()).join(' • '),
            from: f.entry.date.trim(),
            files: f.files,
            add: () => onAdd(f)
          }))
        }
      ]}
      onClose={onClose}
    />
  )
}

/** Certificates, awards and other single lines this resume doesn't have. */
export const useItemLibrary = (title: string, here: ResumeDoc): LibraryItem[] => {
  const files = useContext(LibraryContext)
  return useMemo(() => (files?.length ? itemLibrary(files, title, here) : []), [files, title, here])
}
export function ItemsDialog({ title, found, onAdd, onClose }: { title: string; found: LibraryItem[]; onAdd(text: string): void; onClose(): void }) {
  const rows = (same: boolean): Row[] => found.filter((i) => i.same === same).map((i) => ({ key: i.text, text: i.text, from: same ? undefined : i.from, files: i.files, add: () => onAdd(i.text) }))
  const name = title.trim() || 'this section'
  return (
    <Reuse
      title={`${title.trim() || 'Lines'} from your other resumes`}
      subtitle={`Adds to ${name}. The other resumes stay as they are.`}
      what="lines"
      nothing="Everything you listed elsewhere is in this resume now."
      groups={[
        { title: 'Not in this resume', list: rows(true) },
        { title: 'From other sections', list: rows(false) }
      ]}
      onClose={onClose}
    />
  )
}
