import { useEffect, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { Archive, Lightbulb, Plus, X } from 'lucide-react'
import { GLYPH, splitBullets } from '../../../../shared/resume/editing'
import { Grip, useReorder } from './reorder'
import { RichText } from './RichText'
import { cmd, cmd2 } from '../../lib/platform'

interface Props<T> {
  items: T[]
  text(item: T): string
  make(text: string, from?: T): T
  /** `step`: this change should be its own undo step. */
  onChange(items: T[], step?: boolean): void
  what: string
  rows: number
  target?: string
  placeholder?: string
  addLabel: string
  /** The place name of item `index`, for jumping to it. */
  at(index: number): string
  onSetAside?(index: number): void
  /** A short suggestion for the item being written. */
  hint?(text: string): string | null
  children?: ReactNode
}

export function moved<T>(list: T[], from: number, to: number): T[] {
  const next = [...list]
  next.splice(to, 0, ...next.splice(from, 1))
  return next
}

/**
 * Text boxes that behave as one list: Return starts a new item (splitting at
 * the caret), Delete at the start joins it to the one above, a pasted list
 * becomes items, and ⌃⌘↑/↓ moves the item.
 */
export function Lines<T>({ items, text, make, onChange, what, rows, target, placeholder, addLabel, at, onSetAside, hint, children }: Props<T>) {
  const order = useReorder<HTMLDivElement>((from, to) => onChange(moved(items, from, to), true))

  // The suggestion waits for a pause in typing, and has a fixed place under the
  // list, on a line of its own where the buttons leave no room: nothing moves
  // when it comes or goes.
  const [focused, setFocused] = useState<number | null>(null)
  const [tip, setTip] = useState<string | null>(null)
  const current = focused !== null && items[focused] !== undefined ? text(items[focused]) : ''
  useEffect(() => {
    if (!hint || !current) return setTip(null)
    const t = setTimeout(() => setTip(hint(current)), 500)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, items])

  const apply = (next: T[], focus: number, caret: number): void => {
    flushSync(() => onChange(next, true))
    const el = order.list.current?.querySelectorAll('textarea')[focus]
    el?.focus()
    el?.setSelectionRange(caret, caret)
  }

  return (
    <div>
      <div ref={order.list} className="space-y-1.5" data-gaps="">
        {items.map((item, i) => {
          const value = text(item)
          return (
            <div key={i} data-item="" onFocus={(e) => setFocused(e.target instanceof HTMLTextAreaElement ? i : null)} onBlur={() => setFocused(null)} className="group/row relative flex items-start gap-1">
              <Grip order={order} index={i} count={items.length} what={what} dot />
              <div className="min-w-0 flex-1" data-at={at(i)}>
                <RichText
                  value={value}
                  rows={rows}
                  target={target}
                  label={`${what[0].toUpperCase()}${what.slice(1)} ${i + 1}`}
                  placeholder={i === items.length - 1 ? placeholder : undefined}
                  onChange={(v) => onChange(items.map((x, j) => (j === i ? make(v, x) : x)))}
                  onKeyDown={(e) => {
                    const { selectionStart: a, selectionEnd: b } = e.currentTarget
                    if (e.key === 'Enter' && !e.shiftKey && !e.metaKey && !e.altKey && !e.ctrlKey) {
                      e.preventDefault()
                      // Return on an empty last item has nowhere further to go.
                      if (!value.trim() && i === items.length - 1) return
                      const next = [...items]
                      next.splice(i, 1, make(value.slice(0, a).trimEnd(), item), make(value.slice(b).trimStart()))
                      apply(next, i + 1, 0)
                    } else if (e.key === 'Backspace' && a === 0 && b === 0 && !e.metaKey && !e.altKey && items.length > 1 && (i > 0 || !value)) {
                      e.preventDefault()
                      if (i === 0) return apply(items.slice(1), 0, 0)
                      const above = text(items[i - 1])
                      const gap = above && value ? ' ' : ''
                      const next = [...items]
                      next.splice(i - 1, 2, make(above + gap + value, items[i - 1]))
                      apply(next, i - 1, above.length + gap.length)
                    } else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && cmd(e) && cmd2(e)) {
                      e.preventDefault()
                      const to = i + (e.key === 'ArrowUp' ? -1 : 1)
                      if (to >= 0 && to < items.length) apply(moved(items, i, to), to, a)
                    }
                  }}
                  onPaste={(e) => {
                    const pasted = e.clipboardData.getData('text/plain')
                    const lines = splitBullets(pasted)
                    const signed = GLYPH.test(pasted)
                    const { selectionStart: a, selectionEnd: b } = e.currentTarget
                    const behind = !!value.slice(0, a).trim()
                    if (lines.length < 2 && !(signed && lines.length && !behind)) return
                    e.preventDefault()
                    // Bullets of their own don't run on from the words before them.
                    if (signed && behind) lines.unshift('')
                    const last = lines.length - 1
                    const tail = value.slice(b)
                    const full = lines.map((l, n) => (n === 0 ? value.slice(0, a) : '') + l + (n === last ? tail : ''))
                    const next = [...items]
                    next.splice(i, 1, make(full[0], item), ...full.slice(1).map((l) => make(l)))
                    apply(next, i + last, full[last].length - tail.length)
                  }}
                />
              </div>
              <div className="row-tools">
                {onSetAside && value.trim() && (
                  <button type="button" className="btn btn-icon tool" title="Set aside: leave it out of this resume, keep the text" aria-label={`Set ${what} ${i + 1} aside`} onClick={() => onSetAside(i)}>
                    <Archive size={13} />
                  </button>
                )}
                <button type="button" className="btn btn-icon tool" title={`Delete ${what}`} aria-label={`Delete ${what} ${i + 1}`} onClick={() => onChange(items.filter((_, j) => j !== i), true)}>
                  <X size={14} />
                </button>
              </div>
            </div>
          )
        })}
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-1 pl-4">
        <button type="button" data-adds="bullet" onClick={() => apply([...items, make('')], items.length, 0)} className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent-soft">
          <Plus size={13} /> {addLabel}
        </button>
        {children}
        {hint && (
          <span className="flex h-6 min-w-0 flex-[1_1_10rem] items-center justify-end px-1 @max-lg:justify-start">
            {tip && (
              <span className="anim-rise flex min-w-0 items-center gap-1.5 text-xs text-fg-muted" title={tip} data-testid="hint">
                <Lightbulb size={13} className="shrink-0 text-accent" />
                <span className="truncate">{tip}</span>
              </span>
            )}
          </span>
        )}
      </div>
    </div>
  )
}
