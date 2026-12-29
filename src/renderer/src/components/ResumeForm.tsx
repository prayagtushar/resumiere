import { createContext, memo, useCallback, useContext, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { GLYPH, splitBullets } from '../../../shared/resume/editing'
import { ArrowDown, ArrowUp, ChevronRight, Eye, EyeOff, Lightbulb, Link2, Plus, Trash2, Undo2, X } from 'lucide-react'
import { SIDE_COLUMN } from '../../../shared/resume/templates'
import { emptyEntry } from '../../../shared/resume/blank'
import { canDraft } from '../../../shared/resume/exports'
import { gapsIn } from '../../../shared/resume/gaps'
import type { IdeaKind } from '../../../shared/resume/ideas'
import { bulletPlace, place } from '../../../shared/resume/places'
import { bulletHint } from '../../../shared/resume/score'
import { newId, type Entry, type ResumeDoc, type Section } from '../../../shared/resume/types'
import { replaceAll } from '../../../shared/resume/find'
import { FindBar } from './form/FindBar'
import { gapHint, IdeasDialog, SkillIdeasDialog } from './form/Ideas'
import { addFromLibrary, sectionKind, type LibraryEntry } from '../../../shared/resume/library'
import { EntriesDialog, ItemsDialog, LibraryContext, LibraryDialog, useEntryLibrary, useItemLibrary } from './form/Library'
import { JumpPill, useJump } from './form/jump'
import { Lines, moved } from './form/Lines'
import { Grip, useReorder } from './form/reorder'
import { Marks } from './form/Marks'
import { PenContext, RichText, selectGap } from './form/RichText'
import { thenNext } from './ui'

interface Props {
  doc: ResumeDoc
  /** `step`: undo this change on its own, not merged with the typing around it. */
  onChange(doc: ResumeDoc, step?: boolean): void
  /** Something was deleted; offer to put it back. */
  onRemoved?(what: string): void
  /** “Replace all” ran, and changed this many places. */
  onReplaced?(count: number): void
  /** Who rewrites a line, and the job post to rewrite it towards. Null while there is no AI. */
  pen?: { jd: string; onMac: boolean } | null
  /** Sits at the end of the section bar. */
  tools?: ReactNode
}

const NO_POST = { jd: '', onMac: false }

type Edit = (fn: (d: ResumeDoc) => void, step?: boolean) => void

/** The title of the latest job, as it was typed. */
const latestJob = (doc: ResumeDoc): string => {
  const jobs = doc.data.sections.find((s) => s.kind === 'entries' && wordsFor(s.title).one === 'job')
  return (jobs?.kind === 'entries' && jobs.items.find((e) => e.title.trim())?.title) || ''
}

/** A stable edit function. Sections the edit left alone keep their old objects,
 *  so their (memoized) cards skip re-rendering while the user types. */
function useEdit(doc: ResumeDoc, onChange: Props['onChange']): Edit {
  const latest = useRef({ doc, onChange })
  latest.current = { doc, onChange }
  return useCallback((fn, step) => {
    const prev = latest.current.doc
    const next = structuredClone(prev)
    fn(next)
    next.data.sections = next.data.sections.map((sec) => {
      const old = prev.data.sections.find((o) => o.id === sec.id)
      return old && JSON.stringify(old) === JSON.stringify(sec) ? old : sec
    })
    latest.current.onChange(next, step)
  }, [])
}

const ADD: { label: string; hint: string; first?: boolean; make(): Section }[] = [
  { label: 'Experience', hint: 'Jobs, with dates and bullets', make: () => ({ id: newId(), kind: 'entries', title: 'Experience', items: [emptyEntry()] }) },
  { label: 'Projects', hint: 'Work to show, with a link', make: () => ({ id: newId(), kind: 'entries', title: 'Projects', items: [emptyEntry()] }) },
  { label: 'Education', hint: 'Degrees and schools', make: () => ({ id: newId(), kind: 'entries', title: 'Education', items: [emptyEntry()] }) },
  { label: 'Skills', hint: 'Grouped, like “Software”', make: () => ({ id: newId(), kind: 'skills', title: 'Skills', items: [{ id: newId(), label: '', value: '' }] }) },
  { label: 'Summary', hint: 'A short paragraph on top', first: true, make: () => ({ id: newId(), kind: 'text', title: 'Summary', body: '' }) },
  { label: 'Certifications', hint: 'Or awards, or any other list', make: () => ({ id: newId(), kind: 'list', title: 'Certifications', items: [{ id: newId(), text: '' }] }) },
  { label: 'Languages', hint: 'And how well you speak them', make: () => ({ id: newId(), kind: 'list', title: 'Languages', items: [{ id: newId(), text: '' }] }) },
  { label: 'References', hint: 'Hidden until you’re asked', make: () => ({ id: newId(), kind: 'list', title: 'References', hidden: true, items: [{ id: newId(), text: '' }] }) }
]

/** What an empty line in a list could say. */
const exampleFor = (title: string): string =>
  /language/i.test(title)
    ? 'Spanish (fluent)'
    : /referenc|referee/i.test(title)
      ? 'Name, job title, company, phone number'
      : /award|honou?r/i.test(title)
        ? 'Employee of the Month, March 2024'
        : /hobb|interest/i.test(title)
          ? 'Long-distance running'
          : 'First Aid and CPR, Red Cross (2024)'

/** What an entry's fields are called depends on the section it is in. */
interface Words {
  one: string
  title: string
  subtitle: string
  date: string
  bullet: string
}
function wordsFor(title: string): Words {
  const kind = sectionKind(title)
  if (kind === 'school') return { one: 'school', title: 'Degree', subtitle: 'School', date: '2017 – 2021', bullet: 'Honors, coursework or thesis (optional)' }
  if (kind === 'project') return { one: 'project', title: 'Project', subtitle: 'Role or tools', date: '2024', bullet: 'What it was for and what came of it' }
  if (kind === 'job') return { one: 'job', title: 'Job title', subtitle: 'Company', date: 'Jan 2022 – Present', bullet: 'What you did and what changed because of it' }
  return { one: 'entry', title: 'Title', subtitle: 'Organization', date: 'Jan 2022 – Present', bullet: 'One result or detail' }
}

/** Which ideas suit a section; none for a list of papers or awards. */
const ideasFor = (title: string): IdeaKind | null =>
  /volunt|leadership|activit|communit|club|involve/i.test(title) ? 'volunteer' : ((({ school: 'education', project: 'projects', job: 'work' }) as Record<string, IdeaKind>)[wordsFor(title).one] ?? null)

/** The resume as it is now, for what looks at more than its own section. */
const Whole = createContext<() => ResumeDoc>(() => {
  throw new Error('outside the form')
})

/** Goes to the first gap in a card, or to the end of its last text. */
const toGap = (box: Element | null | undefined, block: ScrollLogicalPosition = 'nearest'): void => {
  const all = [...(box?.querySelectorAll<HTMLTextAreaElement>('textarea.field') ?? [])]
  const open = all.find((t) => gapsIn(t.value).length)
  if (open) {
    selectGap(open, gapsIn(open.value)[0])
    open.scrollIntoView({ block })
  } else enter(all.at(-1))
}

// Which cards are folded, by id. Kept outside React so reopening a file or switching panes doesn't unfold them.
const folded = new Set<string>()

/** Fold state that answers to `rb-fold` events, so a jump to a field can open what hides it. */
function useFold(id: string, ref: React.RefObject<HTMLElement | null>): [boolean, (open: boolean) => void] {
  const [open, setOpen] = useState(!folded.has(id))
  const set = useCallback(
    (v: boolean): void => {
      if (v) folded.delete(id)
      else folded.add(id)
      setOpen(v)
    },
    [id]
  )
  useEffect(() => {
    const el = ref.current!
    const on = (e: Event): void => set((e as CustomEvent<boolean>).detail)
    el.addEventListener('rb-fold', on)
    return () => el.removeEventListener('rb-fold', on)
  }, [ref, set])
  return [open, set]
}

const flash = (el: HTMLElement): void => {
  el.classList.remove('flash')
  void el.offsetWidth
  el.classList.add('flash')
}
const calm = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Where the form should go: the field that printed some text, or a named place (see places.ts). */
export type RevealTarget = { text: string; nth: number } | { at: string }

/** Goes to a field that an edit is about to add. */
const revealNew = (at: string): void => void setTimeout(() => window.dispatchEvent(new CustomEvent<RevealTarget>('rb-reveal-field', { detail: { at } })), 0)

const boxAt = (at: string): HTMLElement | null => document.querySelector<HTMLElement>(`[data-form] [data-at="${CSS.escape(at)}"]`)

/** Puts the caret at the end of a field. */
function enter(el: Element | null | undefined): void {
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return
  el.focus()
  el.setSelectionRange(el.value.length, el.value.length)
}

/** The field after this one, passing over what is folded away. */
function nextField(el: HTMLElement): Element | undefined {
  const all = [...el.closest('[data-form]')!.querySelectorAll('input.field, textarea.field, input.title-field')].filter((f) => !f.closest('[inert]'))
  return all[all.indexOf(el) + 1]
}

const withKeys = (e: KeyboardEvent): boolean => e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.nativeEvent.isComposing

/** Links and skill groups work like bullets: Return starts another row, or leaves the list from an
 *  empty one, and Backspace takes an empty row out. */
function rowKeys(e: KeyboardEvent<HTMLElement>, row: { empty: boolean; only: boolean; add(): void; remove(): void }): void {
  const boxes = [...e.currentTarget.querySelectorAll<HTMLElement>('.field')]
  const last = boxes.at(-1)!
  if (!boxes.includes(e.target as HTMLElement) || withKeys(e) || (e.key !== 'Enter' && !(e.key === 'Backspace' && row.empty && !row.only))) return
  e.preventDefault()
  const { previousElementSibling: above, nextElementSibling: below } = e.currentTarget
  const next = e.key === 'Enter' ? nextField(row.empty && !row.only ? last : (e.target as HTMLElement)) : null
  if (!row.empty && e.target === last) return row.add()
  if (row.empty && !row.only) flushSync(row.remove)
  enter(next ?? [...(above?.querySelectorAll('.field') ?? [])].at(-1) ?? below?.querySelector('.field'))
}

/** A list of skills pasted a line each becomes one line; a wrapped line is joined back up. */
const oneLine = (t: string): string => t.replace(/\s*\n\s*/g, t.includes(',') ? ' ' : ', ')

/** Arrow keys run on from one bullet into the next, as if the list were one text. */
function arrowKeys(e: KeyboardEvent, el: HTMLTextAreaElement): void {
  const up = e.key === 'ArrowUp'
  const { selectionStart: at, selectionEnd: end, value } = el
  const fits = (t: HTMLTextAreaElement): boolean => {
    const c = getComputedStyle(t)
    return t.scrollHeight - parseFloat(c.paddingTop) - parseFloat(c.paddingBottom) < parseFloat(c.lineHeight) * 1.5
  }
  // Inside a wrapped bullet the arrows still go line by line.
  if (at !== end || (!fits(el) && at !== (up ? 0 : value.length))) return
  const row = el.closest('[data-item]')
  const to = (up ? row?.previousElementSibling : row?.nextElementSibling)?.querySelector('textarea')
  if (!to) return
  e.preventDefault()
  const caret = Math.min(up ? (fits(el) && fits(to) ? at : Infinity) : fits(el) ? at : 0, to.value.length)
  to.focus()
  to.setSelectionRange(caret, caret)
}

export function ResumeForm({ doc, onChange, onRemoved, onReplaced, pen = NO_POST, tools }: Props) {
  const edit = useEdit(doc, onChange)
  const latest = useRef(doc)
  latest.current = doc
  const whole = useCallback(() => latest.current, [])
  const b = doc.data.basics
  // "Charge Nurse" of "Charge Nurse, Cardiac ICU".
  const lastJob = latestJob(doc).split(/\s*[,|(–—]|\s+-\s/)[0].trim()
  const scroller = useRef<HTMLDivElement>(null)
  const sections = doc.data.sections
  const draftable = canDraft(doc.data)
  const removed = useRef(onRemoved)
  removed.current = onRemoved
  const onGone = useCallback((what: string) => removed.current?.(what), [])

  useEffect(() => {
    const reveal = (e: Event): void => {
      const t = (e as CustomEvent<RevealTarget>).detail
      const root = scroller.current
      if (!root) return
      // "add:Skills": the button that adds one also goes to it.
      if ('at' in t && t.at.startsWith('add:')) return root.querySelector<HTMLElement>(`[data-add-section="${t.at.slice(4)}"]`)?.click()
      let el: HTMLElement | undefined
      const find = (at: string): HTMLElement | undefined => root.querySelector<HTMLElement>(`[data-at="${CSS.escape(at)}"]`) ?? undefined
      if ('at' in t) {
        el = find(t.at)
        // A job without bullets, or an entry without a box for its link: the button for one.
        const [, id, what] = (!el && /^(.*)\.(bullet|url)(?:\.\d+)?$/.exec(t.at)) || []
        if (id) {
          const card = find(place(id, 'title'))?.closest('[data-entry]') ?? root.querySelector(`[data-lines="${CSS.escape(id)}"]`)
          const add = card?.querySelector<HTMLElement>(`[data-adds="${what}"]`) ?? undefined
          if (what === 'url') add?.click()
          el = find(t.at) ?? add
        }
        // A place can be a group (all links): go to its first field.
        if (el && !el.matches('input, textarea, button')) el = el.querySelector<HTMLElement>('input, textarea, button') ?? el
      } else {
        const fields = [...root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input.field, textarea.field, input.title-field')]
        const same = fields.filter((f) => f.value === t.text)
        el = same[Math.min(t.nth, same.length - 1)] ?? fields.find((f) => f.value.trim() && f.value.includes(t.text))
      }
      if (!el) return
      const target = el
      for (let p = target.parentElement; p && p !== root; p = p.parentElement) if (p.dataset.fold === 'closed') p.dispatchEvent(new CustomEvent('rb-fold', { detail: true }))
      // Give React a frame to unfold: a field inside an inert card can't take focus.
      setTimeout(() => {
        target.focus({ preventScroll: true })
        const gap = target instanceof HTMLTextAreaElement && gapsIn(target.value)[0]
        if (gap) selectGap(target, gap)
        target.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' })
        flash(target)
      }, 30)
    }
    window.addEventListener('rb-reveal-field', reveal)
    return () => window.removeEventListener('rb-reveal-field', reveal)
  }, [])

  // What the arrow keys move keeps its place on screen, and the rest slides past it.
  const held = useRef<{ grip: HTMLElement; top: number } | null>(null)
  const onKeyDownCapture = (e: KeyboardEvent): void => {
    const grip = e.target as HTMLElement
    held.current = grip.matches('[data-grip]') && /^Arrow(Up|Down)$/.test(e.key) ? { grip, top: grip.getBoundingClientRect().top } : null
  }
  const onKeyDown = (e: KeyboardEvent): void => {
    const el = e.target
    // A window opened from a card ("Reuse…") has its keys to itself.
    if (!scroller.current!.contains(el as Node)) return
    if (held.current) scroller.current!.scrollTop += held.current.grip.getBoundingClientRect().top - held.current.top
    else if (e.defaultPrevented || withKeys(e)) return
    else if (e.key === 'Enter' && el instanceof HTMLInputElement) {
      e.preventDefault()
      enter(nextField(el))
    } else if (/^Arrow(Up|Down)$/.test(e.key) && el instanceof HTMLTextAreaElement) arrowKeys(e, el)
  }
  /** Deleting from the keyboard takes the pressed button with it: go on from what is in its place. */
  const onClick = (e: MouseEvent): void => {
    const row = (e.target as HTMLElement).closest('[data-item], [data-section]')
    const list = row?.parentElement
    if (e.detail !== 0 || !row || !list || !scroller.current!.contains(row)) return
    const i = [...list.children].indexOf(row)
    setTimeout(() => {
      if (row.isConnected) return
      const next = list.children[i] ?? list.children[i - 1] ?? list.nextElementSibling
      // In a card that is folded, the button that opens it.
      const box = [...(next?.querySelectorAll<HTMLElement>('input, textarea') ?? [])].find((el) => !el.closest('[inert]'))
      ;(box ?? next?.querySelector<HTMLElement>('button[aria-expanded]') ?? next?.querySelector<HTMLElement>('button') ?? (next as HTMLElement | null))?.focus()
    }, 0)
  }
  const addLink = (i: number): void => {
    const made = { id: newId(), label: '', url: '' }
    flushSync(() => edit((d) => void d.data.basics.links.splice(i, 0, made), true))
    enter(boxAt(place(made.id, 'url')))
  }
  const removeLink = (i: number): void => edit((d) => void d.data.basics.links.splice(i, 1), true)

  return (
    <Whole.Provider value={whole}>
      <PenContext.Provider value={pen}>
        <div className="flex h-full flex-col bg-bg t-colors" data-form>
          <SectionBar sections={sections} scroller={scroller} onMove={(from, to) => edit((d) => void (d.data.sections = moved(d.data.sections, from, to)), true)} tools={tools} />
          <FindBar
            scroller={scroller}
            content={doc}
            label="Find in the resume"
            onReplaceAll={(query, by) => {
              const { value, count } = replaceAll(doc.data, query, by)
              if (count) edit((d) => void (d.data = value), true)
              onReplaced?.(count)
            }}
          />
          <div className="@container relative min-h-0 flex-1 overflow-auto" ref={scroller} data-testid="form-scroller" onKeyDownCapture={onKeyDownCapture} onKeyDown={onKeyDown} onClick={onClick}>
            <div className="mx-auto max-w-2xl space-y-7 px-6 pb-16 pt-5 @max-lg:px-3.5">
              <Block id="personal" title={<h2 className="px-1.5 text-[14px] font-semibold">Personal details</h2>}>
                <div className="panel p-4">
                  {/* Too narrow for two long texts side by side: they get a row each. */}
                  <div className="grid grid-cols-2 gap-3 @max-md:grid-cols-[3fr_2fr]">
                    <Field className="@max-md:col-span-2" at="basics.name" label="Full name" value={b.name} onChange={(v) => edit((d) => void (d.data.basics.name = v))} />
                    <Field className="@max-md:col-span-2" at="basics.headline" words label="Headline" value={b.headline} placeholder={lastJob ? `Such as ${lastJob}` : 'Your job title'} onChange={(v) => edit((d) => void (d.data.basics.headline = v))} />
                    <Field className="@max-sm:col-span-2" at="basics.email" label="Email" value={b.email} onChange={(v) => edit((d) => void (d.data.basics.email = v))} />
                    <Field className="@max-sm:col-span-2" at="basics.phone" label="Phone" value={b.phone} onChange={(v) => edit((d) => void (d.data.basics.phone = v))} />
                    <div className="col-span-2">
                      <Field at="basics.location" label="Location" value={b.location} placeholder={doc.page?.paper === 'a4' ? 'City, Country' : 'City, State'} onChange={(v) => edit((d) => void (d.data.basics.location = v))} />
                    </div>
                  </div>
                  <div className="mt-3" data-at="basics.links">
                    <span className="label">Links</span>
                    <div className="space-y-1.5">
                      {b.links.map((l, i) => (
                        <div
                          key={l.id}
                          data-item=""
                          className="group/row relative flex items-start gap-1"
                          onKeyDown={(e) => rowKeys(e, { empty: !l.url.trim(), only: b.links.length === 1, add: () => addLink(i + 1), remove: () => removeLink(i) })}
                        >
                          <input
                            className="field flex-1"
                            data-at={place(l.id, 'url')}
                            aria-label={`Link ${i + 1}`}
                            placeholder="linkedin.com/in/you"
                            value={l.url}
                            onChange={(e) => edit((d) => void (d.data.basics.links[i].url = e.target.value))}
                          />
                          <div className="row-tools">
                            <button type="button" className="btn btn-icon tool" title="Delete link" aria-label={`Delete link ${i + 1}`} onClick={() => removeLink(i)}>
                              <X size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                    <AddBtn onClick={() => addLink(b.links.length)}>Add link</AddBtn>
                  </div>
                </div>
              </Block>

              {sections.map((s, i) => (
                <SectionBlock key={s.id} section={s} side={SIDE_COLUMN[doc.template]} index={i} last={i === sections.length - 1} draftable={draftable} editDoc={edit} onRemoved={onGone} />
              ))}

              <div>
                <h2 className="mb-2 px-1.5 text-[14px] font-semibold">Add a section</h2>
                <div className="grid grid-cols-2 gap-2 @2xl:grid-cols-3">
                  {ADD.map((a) => (
                    <button
                      key={a.label}
                      data-add-section={a.label}
                      className="group flex flex-col items-start rounded-xl border border-dashed border-line-strong px-3 py-2.5 text-left transition-colors duration-150 hover:border-accent hover:bg-accent-soft"
                      onClick={() => {
                        const made = a.make()
                        edit((d) => void d.data.sections.splice(a.first ? 0 : d.data.sections.length, 0, made), true)
                        revealNew(made.kind === 'entries' ? place(made.items[0].id, 'title') : made.kind === 'skills' ? place(made.items[0].id, 'label') : made.kind === 'list' ? bulletPlace(made.id, 0) : place(made.id, 'body'))
                      }}
                    >
                      <span className="flex items-center gap-1.5 text-[13px] font-medium">
                        <Plus size={14} className="text-fg-faint transition-colors group-hover:text-accent" />
                        {a.label}
                      </span>
                      <span className="mt-0.5 block pl-5 text-[11.5px] text-fg-muted">{a.hint}</span>
                    </button>
                  ))}
                </div>
              </div>

              <p className="px-1.5 text-[11.5px] leading-relaxed text-fg-muted">
                Select text and press <kbd className="key">⌘B</kbd> for bold, <kbd className="key">⌘I</kbd> for italic or <kbd className="key">⇧⌘K</kbd> for a link. Press <kbd className="key">↩</kbd> for a new bullet, or paste a whole list at once.
              </p>
            </div>
          </div>
        </div>
      </PenContext.Provider>
    </Whole.Provider>
  )
}

/** Jump between sections, see which one is in view, and drag to put them in order. */
function SectionBar({ sections, scroller, onMove, tools }: { sections: Section[]; scroller: React.RefObject<HTMLDivElement | null>; onMove(from: number, to: number): void; tools?: ReactNode }) {
  const order = useReorder<HTMLDivElement>(onMove, 'x')
  const bar = order.list
  const { active, jump } = useJump(scroller, ['personal', ...sections.map((s) => s.id)])

  useEffect(() => {
    const el = bar.current
    const pill = el?.querySelector<HTMLElement>('[aria-current]')
    if (!el || !pill) return
    const l = pill.offsetLeft - el.offsetLeft
    if (l < el.scrollLeft + 24 || l + pill.offsetWidth > el.scrollLeft + el.clientWidth - 24) el.scrollTo({ left: l - el.clientWidth / 2 + pill.offsetWidth / 2, behavior: calm() ? 'auto' : 'smooth' })
  }, [active, bar])

  const [edges, setEdges] = useState({ l: false, r: false })
  useEffect(() => {
    const el = bar.current!
    const on = (): void => {
      const next = { l: el.scrollLeft > 2, r: el.scrollLeft + el.clientWidth < el.scrollWidth - 2 }
      setEdges((o) => (o.l === next.l && o.r === next.r ? o : next))
    }
    on()
    el.addEventListener('scroll', on, { passive: true })
    const ro = new ResizeObserver(on)
    ro.observe(el)
    return () => {
      el.removeEventListener('scroll', on)
      ro.disconnect()
    }
  }, [bar, sections])

  const pill = (id: string, title: string, hidden?: boolean): ReactNode => (
    <JumpPill on={active === id} onClick={() => !order.dragged() && jump(id)}>
      {hidden && <EyeOff size={11} aria-label="Hidden" />}
      <span className="max-w-40 truncate">{title}</span>
    </JumpPill>
  )
  return (
    <div className="@container flex h-11 shrink-0 items-center gap-2 border-b border-line bg-surface pl-3 pr-3">
      <nav aria-label="Sections" className="flex min-w-0 flex-1 items-center">
        {pill('personal', 'Personal')}
        <div ref={bar} className="scroll-fade flex min-w-0 items-center overflow-x-auto [scrollbar-width:none]" data-l={edges.l || undefined} data-r={edges.r || undefined}>
          {sections.map((s, i) => (
            <div key={s.id} data-item="" className="shrink-0 touch-none rounded-full" title="Click to jump, drag to reorder" onPointerDown={(e) => order.start(e, i)}>
              {pill(s.id, s.title || 'Untitled', s.hidden)}
            </div>
          ))}
        </div>
        {edges.r && (
          <button className="btn btn-icon tool shrink-0" title="More sections" aria-label="More sections" onClick={() => bar.current?.scrollBy({ left: bar.current.clientWidth * 0.8, behavior: calm() ? 'auto' : 'smooth' })}>
            <ChevronRight size={14} />
          </button>
        )}
      </nav>
      {tools}
    </div>
  )
}

interface SectionProps {
  section: Section
  side: 'left' | 'right' | undefined
  index: number
  last: boolean
  /** There is enough in the resume to write a summary from. */
  draftable: boolean
  editDoc: Edit
  onRemoved(what: string): void
}

const SectionBlock = memo(function SectionBlock({ section: s, side, index, last, draftable, editDoc, onRemoved }: SectionProps) {
  const edit = useCallback((fn: (s: Section) => void, step?: boolean): void => editDoc((d) => fn(d.data.sections[index]), step), [editDoc, index])
  const words = wordsFor(s.title)
  const titleBox = useRef<HTMLInputElement>(null)
  const order = useReorder<HTMLDivElement>((from, to) => edit((x) => x.kind === 'entries' && void (x.items = moved(x.items, from, to)), true))
  const addEntry = (at: number): void => {
    const made = emptyEntry()
    edit((x) => x.kind === 'entries' && void x.items.splice(at, 0, made), true)
    revealNew(place(made.id, 'title'))
  }
  const whole = useContext(Whole)
  const draft = async (e: MouseEvent<HTMLElement>): Promise<void> => {
    const box = e.currentTarget.parentElement
    const { draftSummary } = await import('../../../shared/resume/draft')
    const body = draftSummary(whole().data)
    if (!body) return
    flushSync(() => edit((x) => x.kind === 'text' && void (x.body = body), true))
    toGap(box)
  }
  /** The section keeps its place on screen, so it can be moved again; the rest of the form slides past it. */
  const shift = (e: MouseEvent<HTMLElement>, to: number): void => {
    const button = e.currentTarget
    const held = document.activeElement === button
    const top = button.getBoundingClientRect().top
    flushSync(() => editDoc((d) => void (d.data.sections = moved(d.data.sections, index, to)), true))
    const form = button.closest('[data-testid="form-scroller"]')
    if (form) form.scrollTop += button.getBoundingClientRect().top - top
    // At the end of the way this button is switched off, and the focus would be gone with it.
    const other = index > to ? button.nextElementSibling : button.previousElementSibling
    if (held && button.matches(':disabled')) (other as HTMLElement | null)?.focus()
  }

  return (
    <Block
      id={s.id}
      hidden={s.hidden}
      data-section={s.title}
      title={
        <span className="relative min-w-0 flex-1">
          <input
            ref={titleBox}
            className="title-field w-full rounded-md bg-transparent px-1.5 py-0.5 text-[14px] font-semibold outline-none transition-colors hover:bg-surface-3/70 focus:bg-surface-3/70"
            value={s.title}
            placeholder="Section title"
            aria-label="Section title"
            data-at={place(s.id, 'title')}
            onChange={(e) => edit((x) => void (x.title = e.target.value))}
          />
          <Marks box={titleBox} value={s.title} onChange={(v) => edit((x) => void (x.title = v))} />
        </span>
      }
      tools={
        <>
          {side && !s.hidden && (
            <select
              className="select h-7 text-xs"
              value={s.column ?? 'main'}
              aria-label={`Column for ${s.title}`}
              onChange={(e) => edit((x) => void (x.column = e.target.value as 'main' | 'side'), true)}
            >
              <option value="main">{side === 'right' ? 'Left column' : 'Main column'}</option>
              <option value="side">{side === 'right' ? 'Right column' : 'Sidebar'}</option>
            </select>
          )}
          <div className="tools-quiet flex">
            {s.kind === 'entries' && (
              <Tool title={`Add ${words.one} at the top`} onClick={() => addEntry(0)}>
                <Plus size={14} />
              </Tool>
            )}
            <Tool title="Move section up" disabled={index === 0} onClick={(e) => shift(e, index - 1)}>
              <ArrowUp size={14} />
            </Tool>
            <Tool title="Move section down" disabled={last} onClick={(e) => shift(e, index + 1)}>
              <ArrowDown size={14} />
            </Tool>
            <Tool title={s.hidden ? 'Show in resume' : 'Hide from resume (keeps the text)'} pressed={s.hidden} onClick={() => edit((x) => void (x.hidden = x.hidden ? undefined : true), true)}>
              {s.hidden ? <EyeOff size={14} /> : <Eye size={14} />}
            </Tool>
            <Tool
              title="Delete section"
              danger
              onClick={() => {
                editDoc((d) => void d.data.sections.splice(index, 1), true)
                onRemoved(s.title || 'Section')
              }}
            >
              <Trash2 size={14} />
            </Tool>
          </div>
        </>
      }
    >
      {s.kind === 'text' && (
        <div data-at={place(s.id, 'body')}>
          <RichText prose value={s.body} rows={3} label={s.title || 'Paragraph'} placeholder="Two or three sentences: who you are, what you’re best at, what you want next." onChange={(v) => edit((x) => x.kind === 'text' && void (x.body = v))} />
          {draftable && !s.body.trim() && /summary|profile|about|objective|statement/i.test(s.title) && (
            <button type="button" className={`mt-1.5 ${IDEAS}`} onClick={draft}>
              <Lightbulb size={13} /> Start with one made from your resume
            </button>
          )}
        </div>
      )}

      {s.kind === 'entries' && (
        <>
          <div ref={order.list} className="space-y-2">
            {s.items.map((e, i) => (
              <div key={e.id} data-item="">
                <EntryCard
                  entry={e}
                  section={s.title}
                  words={words}
                  grip={<Grip order={order} index={i} count={s.items.length} what={words.one} />}
                  edit={(fn, step) => edit((x) => x.kind === 'entries' && fn(x.items[i]), step)}
                  onRemove={() => {
                    edit((x) => x.kind === 'entries' && void x.items.splice(i, 1), true)
                    onRemoved(e.title || `Empty ${words.one}`)
                  }}
                />
              </div>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <AddBtn onClick={() => addEntry(s.items.length)}>Add {words.one}</AddBtn>
            <ReuseEntries
              title={s.title}
              one={words.one}
              onAdd={(found) => editDoc((d) => void addFromLibrary(d, index, found), true)}
            />
          </div>
        </>
      )}

      {s.kind === 'skills' && <SkillRows section={s} edit={edit} />}

      {s.kind === 'list' && (
        <div className="panel p-3" data-lines={s.id}>
          <Lines
            items={s.items}
            text={(l) => l.text}
            make={(text, from) => ({ id: from?.id ?? newId(), text })}
            onChange={(items, step) => edit((x) => x.kind === 'list' && void (x.items = items), step)}
            what="item"
            rows={1}
            placeholder={exampleFor(s.title)}
            addLabel="Add item"
            at={(i) => bulletPlace(s.id, i)}
          >
            <ReuseItems title={s.title} onAdd={(text) => edit((x) => x.kind === 'list' && void (x.items = [...x.items.filter((l) => l.text.trim()), { id: newId(), text }]), true)} />
          </Lines>
        </div>
      )}
    </Block>
  )
})

/** Offers what your other resumes have and this one doesn't. With nothing to offer, there is no button. */
function ReuseEntries({ title, one, onAdd }: { title: string; one: string; onAdd(found: LibraryEntry): void }) {
  const found = useEntryLibrary(title, useContext(Whole)())
  const [open, setOpen] = useState(false)
  if (!found.length && !open) return null
  return (
    <>
      <button type="button" className={`mt-1.5 ${QUIET}`} title={`Add a ${one} from your other resumes, with everything in it`} onClick={() => setOpen(true)}>
        Reuse {one === 'entry' ? 'one' : `a ${one}`}…
      </button>
      {open && <EntriesDialog one={one} found={found} onAdd={onAdd} onClose={() => setOpen(false)} />}
    </>
  )
}
function ReuseItems({ title, onAdd }: { title: string; onAdd(text: string): void }) {
  const found = useItemLibrary(title, useContext(Whole)())
  const [open, setOpen] = useState(false)
  if (!found.length && !open) return null
  return (
    <>
      <button type="button" className={QUIET} title="Add lines from your other resumes" onClick={() => setOpen(true)}>
        Reuse…
      </button>
      {open && <ItemsDialog title={title} found={found} onAdd={onAdd} onClose={() => setOpen(false)} />}
    </>
  )
}

function SkillRows({ section: s, edit }: { section: Section & { kind: 'skills' }; edit(fn: (s: Section) => void, step?: boolean): void }) {
  const order = useReorder<HTMLDivElement>((from, to) => edit((x) => x.kind === 'skills' && void (x.items = moved(x.items, from, to)), true))
  const add = (i: number): void => {
    const made = { id: newId(), label: '', value: '' }
    flushSync(() => edit((x) => x.kind === 'skills' && void x.items.splice(i, 0, made), true))
    enter(boxAt(place(made.id, 'label')))
  }
  const remove = (i: number): void => edit((x) => x.kind === 'skills' && void x.items.splice(i, 1), true)
  const whole = useContext(Whole)
  const [ideas, setIdeas] = useState(false)
  return (
    <div className="panel p-3">
      <div ref={order.list} className="space-y-1.5">
        {s.items.map((r, i) => (
          <div
            key={r.id}
            data-item=""
            className="group/row relative flex items-start gap-1"
            onKeyDown={(e) => rowKeys(e, { empty: !r.label.trim() && !r.value.trim(), only: s.items.length === 1, add: () => add(i + 1), remove: () => remove(i) })}
          >
            <Grip order={order} index={i} count={s.items.length} what="skill group" dot />
            <div className="flex min-w-0 flex-1 gap-1.5">
              <input
                className="field w-[34%] max-w-44 self-start"
                data-at={place(r.id, 'label')}
                aria-label={`Skill group ${i + 1} name`}
                placeholder="Software"
                value={r.label}
                onChange={(e) => edit((x) => x.kind === 'skills' && void (x.items[i].label = e.target.value))}
              />
              <textarea
                className="field flex-1"
                rows={1}
                data-at={place(r.id, 'value')}
                data-plain
                aria-label={`Skill group ${i + 1} skills`}
                placeholder="Excel, QuickBooks, Salesforce"
                value={r.value}
                onPaste={(e) => {
                  const pasted = e.clipboardData.getData('text/plain')
                  const lines = splitBullets(pasted)
                  if (lines.length < 2 && !(GLYPH.test(pasted) && lines.length)) return
                  e.preventDefault()
                  const el = e.currentTarget
                  const { selectionStart: a, selectionEnd: b } = el
                  // A list with commas has only wrapped; one with signs or without commas has a skill a line.
                  const one = GLYPH.test(pasted) || !pasted.includes(',') ? lines.join(', ') : pasted.trim().replace(/\s*\n\s*/g, ' ')
                  const [before, after] = [r.value.slice(0, a).trimEnd(), r.value.slice(b).trimStart()]
                  const start = before + (before && !/[,;:(]$/.test(before) ? ', ' : before && ' ') + one
                  flushSync(() => edit((x) => x.kind === 'skills' && void (x.items[i].value = start + (after && !/^[,;)]/.test(after) ? ', ' : '') + after), true))
                  el.setSelectionRange(start.length, start.length)
                }}
                onChange={(e) => edit((x) => x.kind === 'skills' && void (x.items[i].value = oneLine(e.target.value)))}
              />
            </div>
            <div className="row-tools">
              <button type="button" className="btn btn-icon tool" title="Delete group" aria-label={`Delete skill group ${i + 1}`} onClick={() => remove(i)}>
                <X size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-1 pl-4">
        <AddBtn onClick={() => add(s.items.length)}>Add group</AddBtn>
        {!/language|interest|hobb|award/i.test(s.title) && s.items.length > 0 && (
          <button type="button" className={`mt-1.5 ${s.items.some((r) => r.value.trim()) ? QUIET : IDEAS}`} title="Skills people in your job list" onClick={() => setIdeas(true)}>
            {!s.items.some((r) => r.value.trim()) && <Lightbulb size={13} />} Ideas…
          </button>
        )}
      </div>
      {ideas && (
        <SkillIdeasDialog
          rows={s.items}
          data={whole().data}
          title={latestJob(whole()) || whole().data.basics.headline}
          a4={whole().page?.paper === 'a4'}
          onChange={(row, value) => edit((x) => x.kind === 'skills' && void (x.items[row].value = value), true)}
          onClose={() => setIdeas(false)}
        />
      )}
    </div>
  )
}

function EntryCard({ entry: e, section, words, grip, edit, onRemove }: { entry: Entry; section: string; words: Words; grip: ReactNode; edit(fn: (e: Entry) => void, step?: boolean): void; onRemove(): void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useFold(e.id, ref)
  const shown = open && !e.hidden
  const summary = [e.subtitle, e.date].filter((x) => x.trim()).join(' · ')
  const aside = e.aside ?? []
  const [showAside, setShowAside] = useState(false)
  const library = useContext(LibraryContext)
  const [browsing, setBrowsing] = useState(false)
  const kind = ideasFor(section)
  const whole = useContext(Whole)
  const [ideas, setIdeas] = useState(false)
  const written = e.bullets.some((x) => x.trim())
  // Few jobs or schools have a link to print, so the box waits until it is asked for, and then stays.
  const [linking, setLinking] = useState(false)
  const hasLink = !!(e.url.trim() || e.urlLabel.trim())
  if (hasLink && !linking) setLinking(true)
  const linked = linking || words.one === 'project'
  /** From a bullet that was set aside to the next one, or after the last to the end of those that print. */
  const next = (ev: MouseEvent<HTMLElement>): void =>
    thenNext(ev.currentTarget, ev.currentTarget.closest('ul'), `button[title="${ev.currentTarget.title}"]`, () => [...(ref.current?.querySelectorAll<HTMLElement>('[data-gaps] textarea') ?? [])].at(-1))
  return (
    <div ref={ref} className="panel group/entry" data-entry={e.title} data-fold={shown ? 'open' : 'closed'}>
      <div className="flex h-10 items-center gap-0.5 pl-1 pr-1.5">
        {grip}
        <button
          type="button"
          className="flex h-full min-w-0 flex-1 items-center gap-1.5 rounded-md text-left"
          aria-expanded={shown}
          disabled={e.hidden}
          title={e.hidden ? undefined : open ? 'Fold (⌥-click folds all)' : 'Unfold (⌥-click unfolds all)'}
          onClick={(ev) => {
            if (!ev.altKey) return setOpen(!open)
            const list = ref.current?.parentElement?.parentElement
            list?.querySelectorAll('[data-entry]').forEach((x) => x.dispatchEvent(new CustomEvent('rb-fold', { detail: !open })))
          }}
        >
          <ChevronRight size={14} className={`shrink-0 text-fg-faint transition-transform duration-200 ${shown ? 'rotate-90' : ''}`} />
          <span className={`truncate text-[13px] font-medium ${e.title.trim() ? '' : 'text-fg-muted'} ${e.hidden ? 'text-fg-muted' : ''}`}>{e.title.trim() || `New ${words.one}`}</span>
          {!shown && summary && <span className="min-w-0 truncate text-xs text-fg-muted">{summary}</span>}
        </button>
        {e.hidden && <HiddenTag />}
        <div className={`flex shrink-0 ${e.hidden ? '' : 'tools-quiet'}`}>
          {!linked && !e.hidden && (
            <Tool
              data-adds="url"
              title={`Add a link to this ${words.one}`}
              onClick={() => {
                setOpen(true)
                flushSync(() => setLinking(true))
                enter(boxAt(place(e.id, 'url')))
              }}
            >
              <Link2 size={14} />
            </Tool>
          )}
          <Tool title={e.hidden ? 'Show in resume' : 'Hide from resume (keeps the text)'} pressed={e.hidden} onClick={() => edit((x) => void (x.hidden = x.hidden ? undefined : true), true)}>
            {e.hidden ? <EyeOff size={14} /> : <Eye size={14} />}
          </Tool>
          <Tool title={`Delete ${words.one}`} danger onClick={onRemove}>
            <Trash2 size={14} />
          </Tool>
        </div>
      </div>
      {browsing && (
        <LibraryDialog entry={e} here={whole()} onClose={() => setBrowsing(false)} onAdd={(text) => edit((x) => void (x.bullets = [...x.bullets.filter((b, i) => b.trim() || i < x.bullets.length - 1), text]), true)} />
      )}
      {ideas && kind && (
        <IdeasDialog
          entry={e}
          kind={kind}
          a4={whole().page?.paper === 'a4'}
          onChange={(list) => edit((x) => void (x.bullets = list), true)}
          onClose={(added) => {
            setIdeas(false)
            // Once the window is gone and has handed the focus back.
            if (added) setTimeout(() => toGap(ref.current?.querySelector('[data-gaps]'), 'center'), 0)
          }}
        />
      )}
      {!e.hidden && (
        <div className="collapsible" data-open={open} inert={!open}>
          <div>
            <div className="px-4 pb-3 pt-1 @max-md:px-3">
              <div className="grid grid-cols-2 gap-2.5 @max-md:grid-cols-[3fr_2fr]">
                {(
                  [
                    ['title', words.title, ''],
                    ['subtitle', words.subtitle, ''],
                    ['date', 'Dates', words.date],
                    ['location', 'Location', 'City or Remote'],
                    ...(linked ? [['url', 'Link', 'Optional']] : []),
                    ...(hasLink ? [['urlLabel', 'Link text', 'Optional']] : [])
                  ] as ['title' | 'subtitle' | 'date' | 'location' | 'url' | 'urlLabel', string, string][]
                ).map(([k, label, placeholder]) => (
                  <Field key={k} at={place(e.id, k)} words={k === 'title'} className={k === 'title' || k === 'subtitle' ? '@max-lg:col-span-2' : ''} label={label} placeholder={placeholder} value={e[k]} onChange={(v) => edit((x) => void (x[k] = v))} />
                ))}
              </div>
              <div className="mt-3">
                <span className="label">Bullet points</span>
                <div className="-ml-3">
                  <Lines
                    items={e.bullets}
                    text={(x) => x}
                    make={(t) => t}
                    onChange={(items, step) => edit((x) => void (x.bullets = items), step)}
                    what="bullet"
                    rows={1}
                    target={`${e.title} ${e.subtitle}`.trim()}
                    placeholder={words.bullet}
                    addLabel="Add bullet"
                    at={(i) => bulletPlace(e.id, i)}
                    hint={(t) => gapHint(t) ?? bulletHint(t, e.bullets, section)}
                    onSetAside={(i) => edit((x) => void (x.aside = [...(x.aside ?? []), ...x.bullets.splice(i, 1)]), true)}
                  >
                    {kind && (
                      <button type="button" className={written ? QUIET : IDEAS} title={`Lines to start from${kind === 'work' ? ', for many kinds of jobs' : ''}`} onClick={() => setIdeas(true)}>
                        {!written && <Lightbulb size={13} />} Ideas…
                      </button>
                    )}
                    {library && (
                      <button type="button" className={QUIET} title="Add bullets you wrote in your other resumes" onClick={() => setBrowsing(true)}>
                        Reuse…
                      </button>
                    )}
                    {aside.length > 0 && (
                      <button type="button" className={QUIET} aria-expanded={showAside} onClick={() => setShowAside(!showAside)}>
                        {aside.length} set aside
                      </button>
                    )}
                  </Lines>
                </div>
                {aside.length > 0 && showAside && (
                  <ul className="anim-rise mt-1.5 space-y-1 rounded-lg bg-surface-2/70 p-1.5" aria-label="Bullets set aside">
                    {aside.map((t, i) => (
                      <li key={i} className="flex items-start gap-1 py-0.5 pl-2 text-[12.5px] leading-relaxed text-fg-muted">
                        <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{t}</span>
                        <Tool
                          title="Put back"
                          onClick={(ev) => {
                            next(ev)
                            edit((x) => {
                              const [back] = x.aside!.splice(i, 1)
                              if (!x.aside!.length) delete x.aside
                              x.bullets = [...x.bullets.filter((y, n) => y.trim() || n < x.bullets.length - 1), back]
                            }, true)
                          }}
                        >
                          <Undo2 size={13} />
                        </Tool>
                        <Tool
                          title="Delete for good"
                          danger
                          onClick={(ev) => {
                            next(ev)
                            edit((x) => {
                              x.aside!.splice(i, 1)
                              if (!x.aside!.length) delete x.aside
                            }, true)
                          }}
                        >
                          <X size={13} />
                        </Tool>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

const IDEAS = 'inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent-soft'
const QUIET = 'shrink-0 rounded-md px-1.5 py-1 text-xs font-medium text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg'

const HiddenTag = (): ReactNode => <span className="mr-1 shrink-0 rounded-full bg-surface-3 px-2 py-0.5 text-[11px] font-medium text-fg-muted">Not in resume</span>

/** A titled part of the form: a heading row, then its content, which folds away. */
function Block({ id, title, tools, hidden, children, ...rest }: { id: string; title: ReactNode; tools?: ReactNode; hidden?: boolean; children: ReactNode; 'data-section'?: string }) {
  const ref = useRef<HTMLElement>(null)
  const [open, setOpen] = useFold(id, ref)
  return (
    <section ref={ref} className="group/block scroll-mt-4" data-anchor={id} data-fold={open ? 'open' : 'closed'} {...rest}>
      <div className="mb-1.5 flex h-8 items-center gap-0.5">
        <button type="button" className="btn btn-icon h-6 w-6" title={open ? 'Fold' : 'Unfold'} aria-label={open ? 'Fold' : 'Unfold'} aria-expanded={open} onClick={() => setOpen(!open)}>
          <ChevronRight size={15} className={`transition-transform duration-200 ${open ? 'rotate-90' : ''}`} />
        </button>
        {title}
        {hidden && <HiddenTag />}
        {tools}
      </div>
      {/* Wider than its content: the folding box would clip focus rings and shadows. */}
      <div className="collapsible -mx-1" data-open={open} inert={!open}>
        <div className={hidden ? 'opacity-55 transition-opacity focus-within:opacity-100' : ''}>
          <div className="px-1 pb-1 pt-0.5">{children}</div>
        </div>
      </div>
    </section>
  )
}

/** `words`: something written, not a name or a number, so what is spelled wrong in it is underlined. */
function Field({ label, value, placeholder, at, words, className = '', onChange }: { label: string; value: string; placeholder?: string; at?: string; words?: boolean; className?: string; onChange(v: string): void }) {
  const box = useRef<HTMLInputElement>(null)
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      <span className="relative block">
        <input ref={box} className="field" data-at={at} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
        {words && <Marks box={box} value={value} onChange={onChange} />}
      </span>
    </label>
  )
}

function Tool({ title, danger, pressed, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { danger?: boolean; pressed?: boolean }) {
  return <button type="button" {...props} title={title} aria-label={title} aria-pressed={pressed} className={`btn btn-icon tool ${danger ? 'hover:!bg-danger-soft hover:!text-danger' : ''}`} />
}

function AddBtn({ onClick, children }: { onClick(): void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="mt-1.5 inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent-soft">
      <Plus size={13} /> {children}
    </button>
  )
}
