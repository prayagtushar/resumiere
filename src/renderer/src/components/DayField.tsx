import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { today } from '../../../shared/resume/job'
import { clock, readDay, readTime } from '../../../shared/resume/when'

// The Mac's own field for a date takes one number at a time: "12/29" typed into it ends up as another month. So these are fields
// of text that read what people write, with a calendar beside them.

const at = (day: string): Date => ((d) => new Date(d[0], d[1] - 1, d[2]))(day.split('-').map(Number))
const plus = (day: string, n: number): string => ((d) => today(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)))(at(day))
/** "Tue, Dec 29"; with the year where it isn't this one. */
const write = (day: string, a4: boolean): string => at(day).toLocaleDateString(a4 ? 'en-GB' : 'en-US', { weekday: 'short', month: 'short', day: 'numeric', ...(day.slice(0, 4) !== today().slice(0, 4) && { year: 'numeric' }) })

/** Text that is read while it is typed, and kept as soon as it says something. Left with what can't be read, it stays there, marked. */
function useSaid(value: string, read: (text: string) => string, onChange: (value: string) => void) {
  const [typed, setTyped] = useState<string | null>(null)
  const [wrong, setWrong] = useState(false)
  /** Kept for as long as the text says nothing. */
  const before = useRef(value)
  const got = typed === null ? value : read(typed)
  const put = (v: string): void => void (v !== value && onChange(v))
  return {
    typed,
    got,
    wrong,
    onFocus: () => void (before.current = value),
    type(text: string) {
      setTyped(text)
      setWrong(false)
      put(read(text) || (text.trim() ? before.current : ''))
    },
    set(v: string) {
      setTyped(null)
      setWrong(false)
      put((before.current = v))
    },
    /** The end of typing. False when there is still something to put right. */
    done(): boolean {
      const ok = !!got || !typed?.trim()
      if (ok) {
        setTyped(null)
        before.current = got
      }
      setWrong(!ok)
      return ok
    }
  }
}

/** A click takes all of it, so that typing starts over. The next one places the cursor. */
const takeAll = (e: MouseEvent<HTMLInputElement>): void => {
  if (document.activeElement === e.currentTarget) return
  e.preventDefault()
  e.currentTarget.focus()
  e.currentTarget.select()
}
/** Another window in front isn't the end of typing. */
const really = (e: { currentTarget: Element }): boolean => document.activeElement !== e.currentTarget

function Labeled({ id, label, says, wrong, children }: { id: string; label: string; says: string; wrong: boolean; children: ReactNode }) {
  return (
    <div>
      <div className="label flex gap-1">
        <label htmlFor={id} className="shrink-0">
          {label}
        </label>
        <span role="status" className={`truncate font-normal ${wrong ? 'text-danger' : ''}`}>
          {says && `· ${says}`}
        </span>
      </div>
      {children}
    </div>
  )
}

/** A day, typed in any words or picked in a calendar. `past` reads "Friday" as the last one. */
export function DayField({ label, value, empty, a4 = false, past, onChange }: { label: string; value: string; empty: string; a4?: boolean; past?: boolean; onChange(day: string): void }) {
  const id = useId()
  const box = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const t = useSaid(value, (text) => readDay(text, a4, past), onChange)
  const onKeyDown = (e: KeyboardEvent): void => {
    // In the calendar the arrows go from day to day; in a text that is being typed they move the cursor.
    const by = { ArrowUp: -7, ArrowDown: 7, ...(open && t.typed === null && { ArrowLeft: -1, ArrowRight: 1 }) }[e.key]
    if (by) {
      setOpen(true)
      if (open || !t.got) t.set(t.got ? plus(t.got, by) : today())
    } else if (e.key === 'Escape' && open) {
      // The calendar goes first, not the window around it.
      t.done()
      setOpen(false)
    } else if (e.key === 'Enter') {
      const ok = t.done()
      setOpen(open && !ok)
      // Without the calendar it goes on to the window around, which may be ready with it.
      if (ok && !open) return
    } else return
    e.preventDefault()
  }
  return (
    <Labeled id={id} label={label} wrong={t.wrong} says={!t.typed?.trim() ? '' : t.got ? write(t.got, a4).replace(/,? \d{4}$/, '') : `like ${a4 ? '29/12' : '12/29'}`}>
      <div ref={box} className="relative">
        <input
          id={id}
          className="field h-9 pr-8"
          autoComplete="off"
          spellCheck={false}
          aria-invalid={t.wrong || undefined}
          placeholder={empty}
          title={`Type it, like ${a4 ? '29/12' : '12/29'}, Friday or tomorrow, or pick it in the calendar`}
          value={t.typed ?? (value && write(value, a4))}
          onFocus={t.onFocus}
          onMouseDown={(e) => {
            takeAll(e)
            setOpen(true)
          }}
          onChange={(e) => t.type(e.target.value)}
          onKeyDown={onKeyDown}
          onBlur={(e) => {
            if (!really(e)) return
            t.done()
            setOpen(false)
          }}
        />
        <button
          type="button"
          tabIndex={-1}
          className="btn btn-icon absolute right-1 top-1 h-7 w-7 text-fg-muted"
          aria-label={`${label}: ${open ? 'close' : 'open'} the calendar`}
          aria-expanded={open}
          onMouseDown={(e) => {
            e.preventDefault()
            box.current!.querySelector('input')!.focus()
            setOpen(!open)
          }}
          onClick={(e) => !e.detail && setOpen(!open)}
        >
          <CalendarDays size={14} />
        </button>
      </div>
      {open && (
        <Calendar
          day={t.got}
          a4={a4}
          field={box}
          onPick={(day) => {
            t.set(day)
            setOpen(false)
          }}
          onAway={() => setOpen(false)}
        />
      )}
    </Labeled>
  )
}

function Calendar({ day, a4, field, onPick, onAway }: { day: string; a4: boolean; field: { current: HTMLElement | null }; onPick(day: string): void; onAway(): void }) {
  const list = useRef<HTMLDivElement>(null)
  const [place, setPlace] = useState<CSSProperties>({ visibility: 'hidden' })
  /** Months away from the one with the day in it. */
  const [turned, setTurned] = useState(0)
  useEffect(() => setTurned(0), [day])
  useLayoutEffect(() => {
    const { top, bottom, left } = field.current!.getBoundingClientRect()
    const { offsetHeight: tall, offsetWidth: wide } = list.current!
    const x = Math.max(8, Math.min(left, window.innerWidth - wide - 8))
    setPlace(bottom + tall + 12 > window.innerHeight && top > tall + 12 ? { left: x, bottom: window.innerHeight - top + 4, transformOrigin: 'bottom left' } : { left: x, top: bottom + 4, transformOrigin: 'top left' })
  }, [])
  const away = useRef(onAway)
  away.current = onAway
  useEffect(() => {
    const onScroll = (e: Event): void => void ((e.target as Node).contains(field.current) && away.current())
    const onResize = (): void => away.current()
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  const now = today()
  const from = at(day || now)
  const first = new Date(from.getFullYear(), from.getMonth() + turned, 1)
  // Weeks start on Monday where the day comes before the month.
  const start = plus(today(first), -((first.getDay() + (a4 ? 6 : 0)) % 7))
  const month = today(first).slice(0, 7)
  const turn = (by: number, name: string, icon: ReactNode): ReactNode => (
    <button type="button" tabIndex={-1} className="btn btn-icon h-7 w-7 text-fg-muted" aria-label={name} title={name} onClick={() => setTurned(turned + by)}>
      {icon}
    </button>
  )
  return createPortal(
    // The field keeps the focus, so a word can still be typed while the calendar shows what it means.
    <div ref={list} role="dialog" aria-label="Calendar" className="anim-menu fixed z-50 w-[238px] rounded-xl border border-line bg-surface p-2 shadow-pop" style={place} onMouseDown={(e) => e.preventDefault()}>
      <div className="flex items-center">
        <span className="flex-1 pl-2 text-[13px] font-semibold">{first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</span>
        {turn(-1, 'Previous month', <ChevronLeft size={15} />)}
        {turn(1, 'Next month', <ChevronRight size={15} />)}
      </div>
      <div className="mt-1 grid grid-cols-7 text-center">
        {[...(a4 ? 'MTWTFSS' : 'SMTWTFS')].map((d, i) => (
          <span key={i} className="pb-1 text-[11px] text-fg-muted" aria-hidden>
            {d}
          </span>
        ))}
        {Array.from({ length: 42 }, (_, i) => plus(start, i)).map((d) => (
          <button
            key={d}
            type="button"
            tabIndex={-1}
            aria-label={at(d).toLocaleDateString(a4 ? 'en-GB' : 'en-US', { dateStyle: 'full' })}
            aria-pressed={d === day}
            aria-current={d === now ? 'date' : undefined}
            className={`tabular h-[29px] rounded-lg text-[12.5px] transition-colors ${d === day ? 'bg-accent font-medium text-accent-fg' : `hover:bg-surface-2 ${d === now ? 'font-semibold text-accent' : d.startsWith(month) ? '' : 'text-fg-faint'}`}`}
            onClick={() => onPick(d)}
          >
            {Number(d.slice(8))}
          </button>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between border-t border-line pt-1.5">
        <button type="button" tabIndex={-1} className="btn h-7 px-2 text-accent" onClick={() => onPick(now)}>
          Today
        </button>
        {day && (
          <button type="button" tabIndex={-1} className="btn h-7 px-2" onClick={() => onPick('')}>
            Clear
          </button>
        )}
      </div>
    </div>,
    document.body
  )
}

/** The time on that day, typed in any way: "2:30", "230p", "14:30". */
export function TimeField({ label, value, empty, off, a4 = false, onChange }: { label: string; value: string; empty: string; off?: boolean; a4?: boolean; onChange(time: string): void }) {
  const id = useId()
  const t = useSaid(value, readTime, onChange)
  return (
    <Labeled id={id} label={label} wrong={t.wrong} says={!t.typed?.trim() ? '' : t.got ? clock(t.got, a4) : `like ${a4 ? '14:30' : '2:30 PM'}`}>
      <input
        id={id}
        className="field h-9 disabled:opacity-60"
        autoComplete="off"
        spellCheck={false}
        disabled={off}
        aria-invalid={t.wrong || undefined}
        placeholder={empty}
        value={t.typed ?? clock(value, a4)}
        onFocus={t.onFocus}
        onMouseDown={takeAll}
        onChange={(e) => t.type(e.target.value)}
        onBlur={(e) => really(e) && t.done()}
        onKeyDown={(e) => {
          const by = { ArrowUp: 15, ArrowDown: -15 }[e.key]
          if (by) {
            const [h, m] = t.got.split(':').map(Number)
            const next = t.got ? (h * 60 + m + by + 1440) % 1440 : 600
            t.set([Math.floor(next / 60), next % 60].map((n) => String(n).padStart(2, '0')).join(':'))
          } else if (e.key !== 'Enter' || t.done()) return
          e.preventDefault()
        }}
      />
    </Labeled>
  )
}
