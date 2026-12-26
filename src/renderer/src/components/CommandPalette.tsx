import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CornerDownLeft, Search } from 'lucide-react'
import { fuzzy } from '../lib/fuzzy'

export interface Command {
  id: string
  label: string
  group: string
  hint?: string
  icon?: ReactNode
  keywords?: string
  /** Shown after the name in place of the group: the folder a file is in. */
  where?: string
  /** Left out until something is typed: every file in the folder would bury the rest. */
  searchOnly?: boolean
  run(): void
}

const words = (t: string): string[] => t.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean)

/** A score from here up means the words typed are really there, not just their letters in that order. */
const PLAIN = 12

/** How well a command answers the query, or null. Its name can match loosely; the words about it have to start with what was typed. */
function rank(c: Command, query: string): number | null {
  const about = words(`${c.label} ${c.group} ${c.where ?? ''} ${c.keywords ?? ''}`)
  const known = words(query).every((w) => about.some((a) => a.startsWith(w)))
  const named = fuzzy(query, c.label)
  return known ? Math.max(PLAIN, named ?? 0) : named
}

export function CommandPalette({ commands, onClose }: { commands: Command[]; onClose(): void }) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const list = useRef<HTMLDivElement>(null)
  // Opened while writing, it gives the text box back, unless the command chosen has put the focus somewhere itself.
  const from = useRef(document.activeElement as HTMLElement | null)
  useEffect(() => () => void (document.activeElement === document.body && from.current?.focus({ preventScroll: true })), [])
  const [leaving, setLeaving] = useState(false)
  const dismiss = (): void => {
    if (leaving) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return onClose()
    setLeaving(true)
    setTimeout(onClose, 130)
  }

  const results = useMemo(() => {
    if (!query.trim()) return commands.filter((c) => !c.searchOnly)
    const found = commands
      .flatMap((c) => {
        const s = rank(c, query)
        return s === null ? [] : [{ c, s }]
      })
      .sort((a, b) => b.s - a.s)
    // Long names hold almost any letters, so loose matches only help when there is nothing better.
    return found.filter((x) => x.s >= PLAIN || found[0].s < PLAIN).map((x) => x.c)
  }, [commands, query])
  // A list that opens or changes under a resting pointer moves nothing: only a real move picks a row.
  const pointer = useRef('')

  useEffect(() => setActive(0), [query])
  useEffect(() => {
    list.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const run = (c: Command | undefined): void => {
    if (!c) return
    onClose()
    c.run()
  }

  let lastGroup = ''
  return (
    <div data-leaving={leaving || undefined} className="anim-backdrop palette-backdrop fixed inset-0 z-50 flex justify-center bg-black/20 pt-[12vh] dark:bg-black/45" onMouseDown={dismiss}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="anim-dialog flex max-h-[60vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-pop"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-line px-4">
          <Search size={16} className="shrink-0 text-fg-faint" />
          <input
            autoFocus
            data-testid="palette-input"
            role="combobox"
            aria-label="Search commands"
            aria-expanded
            aria-controls="palette-list"
            aria-activedescendant={results.length ? `palette-${active}` : undefined}
            className="no-ring h-12 flex-1 bg-transparent text-[14px] outline-none"
            placeholder="Search your resumes and everything here…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                setActive((a) => Math.min(results.length - 1, a + 1))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setActive((a) => Math.max(0, a - 1))
              } else if (e.key === 'Enter') {
                e.preventDefault()
                run(results[active])
              } else if (e.key === 'Escape') {
                e.preventDefault()
                dismiss()
              }
            }}
          />
          <span className="kbd">esc</span>
        </div>
        {/* Room for the scroll bar from the start: WebKit lays the rows out without it and then has them scroll sideways. */}
        <div ref={list} className="min-h-0 flex-1 overflow-x-hidden overflow-y-scroll py-1.5 pl-1.5" role="listbox" id="palette-list" aria-label="Commands">
          {results.length === 0 && <div className="px-3 py-8 text-center text-xs text-fg-faint">No matches for “{query}”.</div>}
          {results.map((c, i) => {
            const heading = !query.trim() && c.group !== lastGroup ? c.group : null
            lastGroup = c.group
            return (
              <div key={c.id}>
                {heading && <div className="px-2.5 pb-1 pt-2.5 text-[11px] font-medium text-fg-faint">{heading}</div>}
                <button
                  data-index={i}
                  data-command={c.id}
                  role="option"
                  id={`palette-${i}`}
                  tabIndex={-1}
                  aria-selected={i === active}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors ${i === active ? 'bg-accent text-accent-fg' : 'hover:bg-surface-2'}`}
                  onMouseMove={(e) => {
                    const at = `${e.clientX},${e.clientY}`
                    if (pointer.current && pointer.current !== at) setActive(i)
                    pointer.current = at
                  }}
                  onClick={() => run(c)}
                >
                  <span className={`flex w-4 justify-center ${i === active ? '' : 'text-fg-muted'}`}>{c.icon}</span>
                  <span className="truncate">{c.label}</span>
                  {query.trim() && <span className={`shrink-0 text-[11px] ${i === active ? 'opacity-75' : 'text-fg-faint'}`}>{c.where || c.group}</span>}
                  <span className={`ml-auto pl-3 text-[11px] ${i === active ? 'opacity-80' : 'text-fg-faint'}`}>
                    {i === active ? <CornerDownLeft size={13} /> : c.hint}
                  </span>
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
