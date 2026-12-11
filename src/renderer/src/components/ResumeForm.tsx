import { FIT_STEPS, SIDE_COLUMN } from '../../../shared/resume/templates'
import { memo, useCallback, useEffect, useRef, useState, type ReactNode, createContext, useContext } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, PenLine, Plus, Scissors, SpellCheck, Target, Trash2, TrendingUp, Undo2, X } from 'lucide-react'
import { Spinner } from './ui'
import type { AiAction } from '../../../shared/ipc'
import type { Entry, ResumeDoc, Section, SectionKind } from '../../../shared/resume/types'
import { newId } from '../../../shared/resume/types'
import { newNumbers } from '../../../shared/resume/applyEdit'
import { confirm } from '../lib/confirm'

interface Props {
  doc: ResumeDoc
  templates: { id: string; name: string }[]
  onChange(doc: ResumeDoc): void
  onOpenFonts(): void
  jd?: string
}

type Edit = (fn: (d: ResumeDoc) => void) => void

/** A stable edit function. Sections the edit left alone keep their old objects,
 *  so their (memoized) cards skip re-rendering while the user types. */
function useEdit(doc: ResumeDoc, onChange: (d: ResumeDoc) => void): Edit {
  const latest = useRef({ doc, onChange })
  latest.current = { doc, onChange }
  return useCallback((fn) => {
    const prev = latest.current.doc
    const next = structuredClone(prev)
    fn(next)
    next.data.sections = next.data.sections.map((sec) => {
      const old = prev.data.sections.find((o) => o.id === sec.id)
      return old && JSON.stringify(old) === JSON.stringify(sec) ? old : sec
    })
    latest.current.onChange(next)
  }, [])
}

function move<T>(list: T[], i: number, by: number): void {
  const j = i + by
  if (j < 0 || j >= list.length) return
  ;[list[i], list[j]] = [list[j], list[i]]
}

const emptyEntry = (): Entry => ({ id: newId(), title: '', subtitle: '', date: '', location: '', url: '', urlLabel: '', bullets: [''] })

const NEW_SECTION: Record<SectionKind, { title: string; make(): Section }> = {
  entries: { title: 'Experience', make: () => ({ id: newId(), kind: 'entries', title: 'Experience', items: [emptyEntry()] }) },
  text: { title: 'Summary', make: () => ({ id: newId(), kind: 'text', title: 'Summary', body: '' }) },
  skills: { title: 'Skills', make: () => ({ id: newId(), kind: 'skills', title: 'Skills', items: [{ id: newId(), label: '', value: '' }] }) },
  list: { title: 'List', make: () => ({ id: newId(), kind: 'list', title: 'Certifications', items: [{ id: newId(), text: '' }] }) }
}

const KIND_LABEL: Record<SectionKind, string> = {
  entries: 'Jobs, schools, projects',
  text: 'Paragraph',
  skills: 'Label + value rows',
  list: 'Simple list'
}

const JobContext = createContext('')

export function ResumeForm({ doc, templates, onChange, onOpenFonts, jd = '' }: Props) {
  const edit = useEdit(doc, onChange)
  const b = doc.data.basics
  const scroller = useRef<HTMLDivElement>(null)
  const jump = (id: string): void => {
    const el = scroller.current?.querySelector<HTMLElement>(`[data-anchor="${id}"]`)
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    el.classList.remove('flash')
    void el.offsetWidth
    el.classList.add('flash')
  }
  const side = SIDE_COLUMN[doc.template]

  // Double-clicking text in the PDF reveals the field it came from.
  useEffect(() => {
    const reveal = (e: Event): void => {
      const { text, nth } = (e as CustomEvent<{ text: string; nth: number }>).detail
      const fields = [...(scroller.current?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input.field, textarea.field') ?? [])]
      const same = fields.filter((f) => f.value === text)
      const el = same[Math.min(nth, same.length - 1)] ?? fields.find((f) => f.value.trim() && f.value.includes(text))
      if (!el) return
      el.focus({ preventScroll: true })
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      el.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' })
      el.classList.remove('flash')
      void el.offsetWidth
      el.classList.add('flash')
    }
    window.addEventListener('rb-reveal-field', reveal)
    return () => window.removeEventListener('rb-reveal-field', reveal)
  }, [])

  return (
    <JobContext.Provider value={jd}>
    <div className="h-full overflow-auto bg-bg select-text t-colors" ref={scroller}>
      <nav
        aria-label="Sections"
        className="sticky top-0 z-10 flex gap-1 overflow-x-auto border-b border-line bg-bg/85 px-5 py-2 backdrop-blur [scrollbar-width:none]"
      >
        {[{ id: 'personal', title: 'Personal' }, ...doc.data.sections.map((s) => ({ id: s.id, title: s.title || 'Untitled' }))].map((s) => (
          <button
            key={s.id}
            className="shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-medium text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
            onClick={() => jump(s.id)}
          >
            {s.title}
          </button>
        ))}
      </nav>
      <div className="mx-auto max-w-2xl space-y-3 px-5 py-5">
        <Card>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="label">Template</span>
              <div className="relative">
                <select
                  data-field="template"
                  aria-label="Template"
                  className="field appearance-none pr-8"
                  value={doc.template}
                  onChange={(e) => edit((d) => void (d.template = e.target.value))}
                >
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-fg-faint" />
              </div>
            </div>
            <div>
              <span className="label">Font</span>
              <button data-field="font" onClick={onOpenFonts} className="field flex items-center text-left">
                <span className="truncate">{doc.font?.family ?? 'Template default'}</span>
                <span className="ml-auto pl-2 text-xs text-accent">Change</span>
              </button>
            </div>
            <div>
              <span className="label">Paper</span>
              <div className="relative">
                <select
                  data-field="paper"
                  aria-label="Paper"
                  className="field appearance-none pr-8"
                  value={doc.page?.paper ?? 'letter'}
                  onChange={(e) => edit((d) => void (d.page = { fit: 0, ...d.page, paper: e.target.value as 'letter' | 'a4' }))}
                >
                  <option value="letter">US Letter</option>
                  <option value="a4">A4</option>
                </select>
                <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-fg-faint" />
              </div>
            </div>
            <div>
              <span className="label">Fit</span>
              <div className="relative">
                <select
                  data-field="fit"
                  aria-label="Fit"
                  className="field appearance-none pr-8"
                  value={doc.page?.onePage ? 'auto' : (doc.page?.fit ?? 0)}
                  onChange={(e) => {
                    const v = e.target.value
                    edit((d) => void (d.page = v === 'auto' ? { paper: 'letter', fit: 0, ...d.page, onePage: true } : { paper: 'letter', ...d.page, fit: Number(v) as 0 | 1 | 2 | 3, onePage: false }))
                  }}
                >
                  <option value="auto">{doc.page?.onePage ? `Auto: one page (${FIT_STEPS[doc.page.fit].toLowerCase()})` : 'Auto: keep on one page'}</option>
                  {FIT_STEPS.map((label, i) => (
                    <option key={i} value={i}>
                      {label}
                    </option>
                  ))}
                </select>
                <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-fg-faint" />
              </div>
            </div>
          </div>
          {side && !doc.data.sections.some((s) => s.column === 'side') && doc.data.sections.some((s) => s.kind === 'skills' || s.kind === 'list') && (
            <div className="anim-rise mt-3 flex items-center gap-2 rounded-lg bg-accent-soft px-3 py-2 text-[12px]">
              <span className="min-w-0 flex-1">
                {side === 'right'
                  ? 'The right column is empty, so everything runs full width. Move short sections there to use the two-column layout.'
                  : 'The sidebar only holds your contact details. Move short sections there to fill it.'}
              </span>
              <button
                className="btn btn-primary h-7 shrink-0"
                onClick={() =>
                  onChange({
                    ...doc,
                    data: { ...doc.data, sections: doc.data.sections.map((s) => (s.kind === 'skills' || s.kind === 'list' ? { ...s, column: 'side' } : s)) }
                  })
                }
              >
                {side === 'right' ? 'Move skills & lists right' : 'Move skills & lists to sidebar'}
              </button>
            </div>
          )}
          <p className="mt-3 text-[11.5px] text-fg-faint">
            Tip: type <code className="text-fg-muted">**bold**</code>, <code className="text-fg-muted">*italic*</code> or{' '}
            <code className="text-fg-muted">[link text](https://…)</code> in bullets, summaries and skills.
          </p>
        </Card>

        <Collapsible anchor="personal" title={<span className="text-[13px] font-semibold">Personal details</span>}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Full name" value={b.name} onChange={(v) => edit((d) => void (d.data.basics.name = v))} />
            <Field label="Headline" value={b.headline} placeholder="e.g. Product Designer" onChange={(v) => edit((d) => void (d.data.basics.headline = v))} />
            <Field label="Email" value={b.email} onChange={(v) => edit((d) => void (d.data.basics.email = v))} />
            <Field label="Phone" value={b.phone} onChange={(v) => edit((d) => void (d.data.basics.phone = v))} />
            <Field label="Location" value={b.location} onChange={(v) => edit((d) => void (d.data.basics.location = v))} />
          </div>
          <div className="mt-4">
            <span className="label">Links</span>
            <div className="space-y-2">
              {b.links.map((l, i) => (
                <Row key={l.id}>
                  <input className="field w-36" aria-label={`Link ${i + 1} label`} placeholder="Label" value={l.label} onChange={(e) => edit((d) => void (d.data.basics.links[i].label = e.target.value))} />
                  <input className="field flex-1" aria-label={`Link ${i + 1} URL`} placeholder="https://…" value={l.url} onChange={(e) => edit((d) => void (d.data.basics.links[i].url = e.target.value))} />
                  <Tools>
                    <IconBtn title="Remove link" onClick={() => edit((d) => void d.data.basics.links.splice(i, 1))}>
                      <X size={14} />
                    </IconBtn>
                  </Tools>
                </Row>
              ))}
            </div>
            <AddBtn onClick={() => edit((d) => void d.data.basics.links.push({ id: newId(), label: '', url: '' }))}>Add link</AddBtn>
          </div>
        </Collapsible>

        {doc.data.sections.map((s, si) => (
          <SectionCard
            key={s.id}
            section={s}
            side={side}
            index={si}
            last={si === doc.data.sections.length - 1}
            editDoc={edit}
          />
        ))}

        <div className="pt-2">
          <div className="mb-2 px-1 text-[11.5px] font-medium text-fg-faint">Add a section</div>
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(NEW_SECTION) as SectionKind[]).map((k) => (
              <button
                key={k}
                data-add-section={k}
                className="group rounded-xl border border-dashed border-line-strong px-3.5 py-2.5 text-left transition-all duration-150 hover:border-accent hover:bg-accent-soft active:scale-[0.98]"
                onClick={() => edit((d) => void d.data.sections.push(NEW_SECTION[k].make()))}
              >
                <span className="flex items-center gap-1.5 text-[13px] font-medium">
                  <Plus size={14} className="text-fg-faint transition-colors group-hover:text-accent" />
                  {NEW_SECTION[k].title}
                </span>
                <span className="mt-0.5 block pl-5 text-[11.5px] text-fg-faint">{KIND_LABEL[k]}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
    </JobContext.Provider>
  )
}

interface SectionCardProps {
  section: Section
  side: 'left' | 'right' | undefined
  index: number
  last: boolean
  editDoc: Edit
}

const SectionCard = memo(function SectionCard({ section: s, side, index, last, editDoc }: SectionCardProps) {
  const first = index === 0
  const edit = (fn: (s: Section) => void): void => editDoc((d) => fn(d.data.sections[index]))
  const onMove = (by: number): void => editDoc((d) => move(d.data.sections, index, by))
  const onRemove = async (): Promise<void> => {
    if (await confirm(`Delete the "${s.title}" section?`, 'Delete')) editDoc((d) => void d.data.sections.splice(index, 1))
  }
  return (
    <Collapsible
      anchor={s.id}
      data-section={s.title}
      title={
        <input
          className="min-w-0 flex-1 rounded-md bg-transparent px-1.5 py-0.5 text-[13px] font-semibold outline-none transition-colors hover:bg-surface-2 focus:bg-surface-2"
          value={s.title}
          aria-label="Section title"
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => edit((x) => void (x.title = e.target.value))}
        />
      }
      tools={
        <>
          {side && (
            <select
              className="field h-7 w-auto py-0 text-xs"
              value={s.column ?? 'main'}
              onChange={(e) => edit((x) => void (x.column = e.target.value as 'main' | 'side'))}
              title="Column"
            >
              <option value="main">{side === 'right' ? 'Left column' : 'Main column'}</option>
              <option value="side">{side === 'right' ? 'Right column' : 'Sidebar'}</option>
            </select>
          )}
          <Tools>
            <IconBtn title="Move section up" disabled={first} onClick={() => onMove(-1)}>
              <ArrowUp size={14} />
            </IconBtn>
            <IconBtn title="Move section down" disabled={last} onClick={() => onMove(1)}>
              <ArrowDown size={14} />
            </IconBtn>
            <IconBtn title="Delete section" danger onClick={onRemove}>
              <Trash2 size={14} />
            </IconBtn>
          </Tools>
        </>
      }
    >
      <div className="space-y-3">
        {s.kind === 'text' && <AiText value={s.body} rows={4} onChange={(v) => edit((x) => x.kind === 'text' && void (x.body = v))} />}

        {s.kind === 'entries' &&
          s.items.map((e, i) => (
            <div key={e.id} className="group/entry anim-rise rounded-xl border border-line bg-bg/60 p-3" data-entry={e.title}>
              <div className="mb-2.5 flex items-center gap-1">
                <span className="truncate text-xs font-medium text-fg-muted">{e.title || 'New entry'}</span>
                <span className="ml-auto" />
                <div className="flex opacity-0 transition-opacity duration-150 group-hover/entry:opacity-100 focus-within:opacity-100">
                  <IconBtn title="Move up" disabled={i === 0} onClick={() => edit((x) => x.kind === 'entries' && move(x.items, i, -1))}>
                    <ArrowUp size={14} />
                  </IconBtn>
                  <IconBtn title="Move down" disabled={i === s.items.length - 1} onClick={() => edit((x) => x.kind === 'entries' && move(x.items, i, 1))}>
                    <ArrowDown size={14} />
                  </IconBtn>
                  <IconBtn title="Delete entry" danger onClick={() => edit((x) => x.kind === 'entries' && void x.items.splice(i, 1))}>
                    <Trash2 size={14} />
                  </IconBtn>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    ['title', 'Role / degree / project'],
                    ['subtitle', 'Company / school / tech'],
                    ['date', 'Dates'],
                    ['location', 'Location'],
                    ['url', 'Link (optional)'],
                    ['urlLabel', 'Link text']
                  ] as [keyof Entry, string][]
                ).map(([k, label]) => (
                  <Field key={k} label={label} value={e[k] as string} onChange={(v) => edit((x) => x.kind === 'entries' && void ((x.items[i][k] as string) = v))} />
                ))}
              </div>
              <div className="mt-3">
                <span className="label">Bullet points</span>
                <div className="space-y-1.5">
                  {e.bullets.map((bullet, bi) => (
                    <Row key={bi}>
                      <span className="mt-[15px] h-1 w-1 shrink-0 rounded-full bg-fg-faint" />
                      <div className="flex-1">
                        <AiText
                          value={bullet}
                          rows={2}
                          target={`${e.title} ${e.subtitle}`.trim()}
                          onChange={(v) => edit((x) => x.kind === 'entries' && void (x.items[i].bullets[bi] = v))}
                        />
                      </div>
                      <Tools>
                        <IconBtn title="Move up" disabled={bi === 0} onClick={() => edit((x) => x.kind === 'entries' && move(x.items[i].bullets, bi, -1))}>
                          <ArrowUp size={14} />
                        </IconBtn>
                        <IconBtn title="Remove bullet" danger onClick={() => edit((x) => x.kind === 'entries' && void x.items[i].bullets.splice(bi, 1))}>
                          <X size={14} />
                        </IconBtn>
                      </Tools>
                    </Row>
                  ))}
                </div>
                <AddBtn onClick={() => edit((x) => x.kind === 'entries' && void x.items[i].bullets.push(''))}>Add bullet</AddBtn>
              </div>
            </div>
          ))}
        {s.kind === 'entries' && <AddBtn onClick={() => edit((x) => x.kind === 'entries' && void x.items.push(emptyEntry()))}>Add entry</AddBtn>}

        {s.kind === 'skills' && (
          <div>
            <div className="space-y-2">
              {s.items.map((r, i) => (
                <Row key={r.id}>
                  <input className="field w-40" aria-label={`Skill group ${i + 1} label`} placeholder="Label" value={r.label} onChange={(e) => edit((x) => x.kind === 'skills' && void (x.items[i].label = e.target.value))} />
                  <input className="field flex-1" aria-label={`Skill group ${i + 1} skills`} placeholder="Value" value={r.value} onChange={(e) => edit((x) => x.kind === 'skills' && void (x.items[i].value = e.target.value))} />
                  <Tools>
                    <IconBtn title="Move up" disabled={i === 0} onClick={() => edit((x) => x.kind === 'skills' && move(x.items, i, -1))}>
                      <ArrowUp size={14} />
                    </IconBtn>
                    <IconBtn title="Remove row" danger onClick={() => edit((x) => x.kind === 'skills' && void x.items.splice(i, 1))}>
                      <X size={14} />
                    </IconBtn>
                  </Tools>
                </Row>
              ))}
            </div>
            <AddBtn onClick={() => edit((x) => x.kind === 'skills' && void x.items.push({ id: newId(), label: '', value: '' }))}>Add row</AddBtn>
          </div>
        )}

        {s.kind === 'list' && (
          <div>
            <div className="space-y-2">
              {s.items.map((l, i) => (
                <Row key={l.id}>
                  <div className="flex-1">
                    <AiText value={l.text} rows={1} onChange={(v) => edit((x) => x.kind === 'list' && void (x.items[i].text = v))} />
                  </div>
                  <Tools>
                    <IconBtn title="Move up" disabled={i === 0} onClick={() => edit((x) => x.kind === 'list' && move(x.items, i, -1))}>
                      <ArrowUp size={14} />
                    </IconBtn>
                    <IconBtn title="Remove item" danger onClick={() => edit((x) => x.kind === 'list' && void x.items.splice(i, 1))}>
                      <X size={14} />
                    </IconBtn>
                  </Tools>
                </Row>
              ))}
            </div>
            <AddBtn onClick={() => edit((x) => x.kind === 'list' && void x.items.push({ id: newId(), text: '' }))}>Add item</AddBtn>
          </div>
        )}
      </div>
    </Collapsible>
  )
})

function Card({ children }: { children: ReactNode }) {
  return <div className="card t-colors p-4">{children}</div>
}

function Collapsible({ title, tools, children, anchor, ...rest }: { title: ReactNode; tools?: ReactNode; children: ReactNode; anchor?: string; 'data-section'?: string }) {
  const [open, setOpen] = useState(true)
  return (
    <div className="card t-colors group/card anim-rise scroll-mt-14" data-anchor={anchor} {...rest}>
      <div className="flex items-center gap-1.5 px-3 py-2.5">
        <button
          className="btn btn-icon h-6 w-6"
          title={open ? 'Collapse' : 'Expand'}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <ChevronRight size={15} className={`transition-transform duration-200 ${open ? 'rotate-90' : ''}`} />
        </button>
        {title}
        <span className="flex-1" />
        {tools}
      </div>
      <div className="collapsible" data-open={open} inert={!open}>
        <div>
          <div className="border-t border-line px-4 pb-4 pt-3.5">{children}</div>
        </div>
      </div>
    </div>
  )
}

function Row({ children }: { children: ReactNode }) {
  return <div className="group/row anim-rise flex items-start gap-2">{children}</div>
}

function Tools({ children }: { children: ReactNode }) {
  return (
    <div className="flex shrink-0 items-center pt-[3px] opacity-0 transition-opacity duration-150 group-hover/card:opacity-60 group-hover/row:!opacity-100 focus-within:!opacity-100">
      {children}
    </div>
  )
}

function Field({ label, value, placeholder, onChange }: { label: string; value: string; placeholder?: string; onChange(v: string): void }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <input className="field" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

function IconBtn({ danger, className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { danger?: boolean }) {
  return (
    <button
      {...props}
      aria-label={props.title}
      className={`btn btn-icon h-7 w-7 shrink-0 ${danger ? 'hover:!bg-danger-soft hover:!text-danger' : ''} ${className ?? ''}`}
    />
  )
}

function AddBtn({ onClick, children }: { onClick(): void; children: ReactNode }) {
  return (
    <button onClick={onClick} className="mt-2 inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent-soft">
      <Plus size={13} /> {children}
    </button>
  )
}

const AI_ACTIONS: [AiAction, string, string, ReactNode][] = [
  ['improve', 'Improve wording', 'Clearer, same length', <PenLine key="i" size={13} />],
  ['shorten', 'Make shorter', 'Aim for one line', <Scissors key="s" size={13} />],
  ['quantify', 'Show impact', 'Scope and results, no made-up numbers', <TrendingUp key="q" size={13} />],
  ['fix-grammar', 'Fix grammar', 'Spelling and punctuation only', <SpellCheck key="g" size={13} />]
]

function AiText({ value, rows, target, onChange }: { value: string; rows: number; target?: string; onChange(v: string): void }) {
  const jd = useContext(JobContext)
  const [menu, setMenu] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [added, setAdded] = useState<string[]>([])
  const [undo, setUndo] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const current = useRef(value)
  current.current = value
  const produced = useRef<string | null>(null)
  useEffect(() => {
    if (produced.current !== null && value !== produced.current) {
      produced.current = null
      setUndo(null)
      setAdded([])
    }
    setError(null)
  }, [value])

  useEffect(() => {
    if (!menu) return
    const onDown = (e: MouseEvent): void => {
      if (!box.current?.contains(e.target as Node)) setMenu(false)
    }
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setMenu(false)
    }
    window.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [menu])

  const run = async (action: AiAction): Promise<void> => {
    setMenu(false)
    setBusy(true)
    setError(null)
    const before = value
    let r: Awaited<ReturnType<typeof window.api.aiRewrite>>
    try {
      r = await window.api.aiRewrite({ action, text: before, target: action === 'tailor' ? jd.slice(0, 6000) : target })
    } catch (e) {
      r = { ok: false, error: String(e) } as typeof r
    } finally {
      setBusy(false)
    }
    if (current.current !== before) return setError('The text changed while the AI was working, so its suggestion was not applied.')
    if (r.ok) {
      setUndo(before)
      setAdded(newNumbers(before, r.text))
      produced.current = r.text
      onChange(r.text)
    } else setError(r.error)
  }

  return (
    <div ref={box} className="group/ai relative">
      <textarea
        className={`field block pr-9 ${busy ? 'animate-pulse' : ''}`}
        rows={rows}
        style={{ minHeight: `${rows * 1.45 + 1.1}em` }}
        value={value}
        disabled={busy}
        onChange={(e) => onChange(e.target.value)}
      />
      <button
        title="Rewrite with AI"
        aria-label="Rewrite with AI"
        aria-haspopup="menu"
        aria-expanded={menu}
        className={`absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-md text-fg-faint transition-all duration-150 hover:bg-accent-soft hover:text-accent ${
          menu || busy ? 'bg-accent-soft text-accent opacity-100' : 'opacity-0 group-hover/ai:opacity-100 group-focus-within/ai:opacity-100'
        }`}
        onClick={() => setMenu(!menu)}
      >
        {busy ? <Spinner size={11} /> : <PenLine size={13} />}
      </button>
      {menu && (
        <div role="menu" className="anim-menu absolute right-0 top-8 z-20 w-60 rounded-xl border border-line bg-surface p-1 shadow-pop">
          {[...AI_ACTIONS, ...(jd.trim() ? ([['tailor', 'Tailor to job', 'Use the job post’s wording', <Target key="t" size={13} />]] as typeof AI_ACTIONS) : [])].map(([a, label, hint, icon]) => (
            <button key={a} role="menuitem" className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-1.5 text-left transition-colors hover:bg-surface-2" onClick={() => run(a)}>
              <span className="mt-0.5 text-fg-muted">{icon}</span>
              <span className="min-w-0">
                <span className="block text-[13px]">{label}</span>
                <span className="block text-[11px] text-fg-faint">{hint}</span>
              </span>
            </button>
          ))}
        </div>
      )}
      {(error || undo !== null) && (
        <div className="anim-rise mt-1 flex gap-2 text-[11.5px]">
          {error && <span className="text-danger">{error}</span>}
          {undo !== null && !error && (
            <button
              className="inline-flex items-center gap-1 text-accent hover:underline"
              onClick={() => {
                produced.current = null
                setUndo(null)
                setAdded([])
                onChange(undo)
              }}
            >
              <Undo2 size={12} /> Undo AI change
            </button>
          )}
          {undo !== null && !error && added.length > 0 && (
            <span className="text-warning">Check {added.join(', ')}: not in your original.</span>
          )}
        </div>
      )}
    </div>
  )
}
