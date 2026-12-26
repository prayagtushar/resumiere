import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Plus, Search } from 'lucide-react'
import { bulletLibrary } from '../../../../shared/resume/library'
import type { Entry, ResumeDoc } from '../../../../shared/resume/types'
import { Dialog, quoted, Spinner } from '../ui'

/** Reads the other resumes in the folder; null when there are none to read. */
export const LibraryContext = createContext<(() => Promise<{ name: string; doc: ResumeDoc }[]>) | null>(null)

/** Bullets from your other resumes, to add to this entry. */
export function LibraryDialog({ entry, onAdd, onClose }: { entry: Entry; onAdd(text: string): void; onClose(): void }) {
  const load = useContext(LibraryContext)
  const [files, setFiles] = useState<{ name: string; doc: ResumeDoc }[] | null>(null)
  const [query, setQuery] = useState('')
  useEffect(() => {
    let stale = false
    void (load?.() ?? Promise.resolve([])).then((f) => !stale && setFiles(f)).catch(() => !stale && setFiles([]))
    return () => {
      stale = true
    }
  }, [load])
  const all = useMemo(() => (files ? bulletLibrary(files, entry) : []), [files, entry])
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const shown = all.filter((b) => words.every((w) => `${b.text} ${b.from} ${b.files.join(' ')}`.toLowerCase().includes(w)))
  const groups = [
    { title: `From ${entry.subtitle.trim() || entry.title.trim() || 'this job'}`, list: shown.filter((b) => b.same) },
    { title: 'From other jobs and projects', list: shown.filter((b) => !b.same) }
  ].filter((g) => g.list.length)

  // Outside the form, so its search box keeps its own undo.
  return createPortal(
    <Dialog
      title="Bullets from your other resumes"
      subtitle={`Adds to ${entry.title.trim() || 'this entry'}. The other resumes stay as they are.`}
      width="max-w-2xl"
      tall
      onClose={onClose}
      footer={
        <button className="btn btn-primary ml-auto" onClick={onClose}>
          Done
        </button>
      }
    >
      <div className="sticky top-0 z-10 bg-surface px-6 pb-3 pt-1">
        <div className="relative">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-faint" />
          <input autoFocus className="field pl-8" aria-label="Search bullets" placeholder="Search your bullets" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>
      <div className="space-y-5 px-6 pb-6" data-testid="library">
        {files === null ? (
          <div className="flex justify-center py-12 text-fg-muted">
            <Spinner size={16} />
          </div>
        ) : !groups.length ? (
          <p className="py-12 text-center text-[13px] text-fg-muted">{query ? `Nothing matches ${quoted(query)}.` : 'No other bullets yet. As you make versions for different jobs, everything you’ve written shows up here.'}</p>
        ) : (
          groups.map((g) => (
            <section key={g.title}>
              <h3 className="mb-1.5 text-[12.5px] font-semibold">{g.title}</h3>
              <ul className="panel divide-y divide-line">
                {g.list.map((b) => (
                  <li key={b.text} className="flex items-start gap-3 py-2.5 pl-3.5 pr-2.5">
                    <div className="min-w-0 flex-1 select-text [overflow-wrap:anywhere]">
                      <div className="text-[13px] leading-snug">{b.text}</div>
                      <div className="mt-1 truncate text-[11.5px] text-fg-muted" title={b.files.join(', ')}>
                        {[g.list[0].same ? '' : b.from, `in ${b.files[0]}${b.files.length > 1 ? ` and ${b.files.length - 1} more` : ''}`].filter(Boolean).join(' · ')}
                      </div>
                    </div>
                    <button className="btn btn-outline h-7 shrink-0" onClick={() => onAdd(b.text)}>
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
