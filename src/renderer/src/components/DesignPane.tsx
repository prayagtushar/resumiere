import { useMemo, useRef, type ReactNode } from 'react'
import { Check, Type } from 'lucide-react'
import type { TemplateInfo } from '../../../shared/ipc'
import { ACCENTS, hasAccent, ownAccent } from '../../../shared/resume/accent'
import { bodySize, fillSide, FIT_STEPS, renderResume, SIDE_COLUMN, TEXT_SIZES, withTemplate } from '../../../shared/resume/templates'
import { fontName } from '../../../shared/resume/fonts'
import { isDraft } from '../../../shared/resume/score'
import { shownResume } from '../../../shared/resume/shown'
import type { PageSetup, ResumeDoc } from '../../../shared/resume/types'
import { useTemplateThumbs } from '../hooks/useTemplateThumbs'
import { JumpPill, useJump } from './form/jump'
import { Segmented, Spinner, Switch } from './ui'

interface Props {
  doc: ResumeDoc
  docKey: string
  active: boolean
  /** How many the PDF has, once it is known. */
  pages?: number
  templates: TemplateInfo[]
  onChange(doc: ResumeDoc, step?: boolean): void
  onOpenFonts(): void
}

const STEPS = ([-1, 0, 1, 2, 3] as const).map((fit) => ({ value: String(fit), label: FIT_STEPS[fit].name, title: FIT_STEPS[fit].does }))
const SIZES = (['small', 'normal', 'large'] as const).map((value) => ({ value, label: TEXT_SIZES[value].name }))
const PARTS = ['Template', 'Color', 'Font and page']

export function DesignPane({ doc, docKey, active, pages = 1, templates, onChange, onOpenFonts }: Props) {
  // Only what prints matters here; memoized so typing elsewhere doesn't redraw eleven pages.
  const printed = useMemo(() => shownResume(doc), [doc])
  const ids = useMemo(() => templates.map((t) => t.id), [templates])
  // Nearly blank pages all look alike, so the samples stand in until there's something to lay out.
  const draft = useMemo(() => isDraft(printed), [printed])
  const thumbs = useTemplateThumbs(printed, ids, docKey, active && !draft)
  const set = (patch: Partial<ResumeDoc>): void => onChange({ ...doc, ...patch }, true)
  const page: PageSetup = { paper: 'letter', fit: 0, ...doc.page }
  const setPage = (patch: Partial<PageSetup>): void => set({ page: { ...page, ...patch } })
  const current = templates.find((t) => t.id === doc.template)
  const side = SIDE_COLUMN[doc.template]
  const filled = side && !doc.data.sections.some((s) => s.column === 'side') ? fillSide(doc.data.sections, doc.template) : null
  const own = useMemo(() => ownAccent(renderResume({ ...doc, accent: undefined }), doc.template), [doc])
  const colored = hasAccent(doc.template)
  const scroller = useRef<HTMLDivElement>(null)
  const part = useJump(scroller, PARTS)

  return (
    <div className="flex h-full flex-col bg-bg">
      <nav aria-label="Design" className="flex h-11 shrink-0 items-center border-b border-line bg-surface px-3">
        {PARTS.map((p) => (
          <JumpPill key={p} on={part.active === p} onClick={() => part.jump(p)}>
            {p}
          </JumpPill>
        ))}
      </nav>
      <div ref={scroller} className="@container min-h-0 flex-1 overflow-auto" data-testid="design-pane">
      <div className="mx-auto max-w-3xl space-y-8 px-6 pb-16 pt-5 @max-lg:px-4">
        <Part title="Template" steady note={`${current?.description ?? ''}${draft ? ' Shown with sample text until yours has more in it.' : ''}`}>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(124px,1fr))] gap-x-4 gap-y-5 @max-lg:grid-cols-3 @max-lg:gap-x-3" role="radiogroup" aria-label="Template">
            {templates.map((t) => {
              const thumb = draft ? undefined : thumbs[t.id]
              const on = t.id === doc.template
              return (
                <button key={t.id} role="radio" aria-checked={on} data-template={t.id} title={t.description} className="group text-left" onClick={() => !on && onChange(withTemplate(doc, t.id), true)}>
                  <span
                    className={`relative block overflow-hidden rounded-lg bg-white transition-shadow duration-150 ${page.paper === 'a4' ? 'aspect-[210/297]' : 'aspect-[8.5/11]'} ${
                      on ? 'shadow-[0_0_0_2px_var(--surface),0_0_0_4px_var(--accent)]' : 'shadow-[0_0_0_1px_var(--line-strong)] group-hover:shadow-[0_0_0_1px_var(--fg-faint),var(--shadow)]'
                    }`}
                  >
                    {(thumb?.url || t.thumbnail) && (
                      <img src={thumb?.url || t.thumbnail!} alt="" draggable={false} className={`h-full w-full object-cover object-top ${thumb || draft ? '' : 'opacity-35 blur-[2px]'}`} />
                    )}
                    {!thumb && !draft && (
                      <span className="absolute inset-0 flex items-center justify-center text-neutral-500">
                        <Spinner size={14} />
                      </span>
                    )}
                    {thumb && thumb.pages > 1 && <span className="absolute bottom-1.5 right-1.5 rounded-full bg-neutral-900/80 px-2 py-0.5 text-[10.5px] font-medium text-white">{thumb.pages} pages</span>}
                    {on && (
                      <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-accent-fg">
                        <Check size={12} strokeWidth={3} />
                      </span>
                    )}
                  </span>
                  <span className={`mt-2 block text-[12.5px] ${on ? 'font-semibold' : 'font-medium text-fg-muted group-hover:text-fg'}`}>{t.name}</span>
                </button>
              )
            })}
          </div>
          {filled && (
            <div className="anim-rise mt-4 flex items-center gap-3 rounded-lg bg-accent-soft px-3 py-2.5 text-[12.5px]">
              <span className="min-w-0 flex-1">{side === 'right' ? 'The right column is empty, so everything runs full width.' : 'The sidebar only holds your contact details.'}</span>
              <button className="btn btn-primary shrink-0" onClick={() => set({ data: { ...doc.data, sections: filled } })}>
                {side === 'right' ? 'Use both columns' : 'Move skills and lists there'}
              </button>
            </div>
          )}
        </Part>

        <Part title="Color" note={colored ? undefined : `${current?.name ?? 'This template'} is black and white by design. Pick another template to use a color.`}>
          <div className={`flex flex-wrap gap-2.5 ${colored ? '' : 'hidden'}`} role="radiogroup" aria-label="Accent color">
            {own && <Swatch hex={own} name="Template default" on={!doc.accent} onClick={() => set({ accent: undefined })} />}
            {ACCENTS.filter((a) => a.hex !== own).map((a) => (
              <Swatch key={a.hex} hex={a.hex} name={a.name} on={doc.accent === a.hex} onClick={() => set({ accent: a.hex })} />
            ))}
          </div>
        </Part>

        <Part title="Font and page">
          <div className="panel divide-y divide-line">
            <Setting label="Font" hint={doc.font ? undefined : 'The one this template was designed with'}>
              <button className="btn btn-outline" data-field="font" onClick={onOpenFonts}>
                <Type size={13} className="text-fg-muted" /> {doc.font ? fontName(doc.font.family) : 'Template font'}
              </button>
            </Setting>
            <Setting label="Text size" hint={`About ${Math.round(bodySize(doc) * 2) / 2} pt`}>
              <Segmented label="Text size" value={page.size ?? 'normal'} onChange={(size) => setPage({ size: size === 'normal' ? undefined : size })} options={SIZES} />
            </Setting>
            <Setting label="Spacing" hint={page.onePage ? `Set for you: ${FIT_STEPS[page.fit].name.toLowerCase()}` : FIT_STEPS[page.fit].does}>
              <Segmented
                label="Spacing"
                value={String(page.fit)}
                onChange={(v) => setPage({ fit: Number(v) as PageSetup['fit'], onePage: false })}
                options={STEPS}
              />
            </Setting>
            <Setting label="Keep on one page" hint="Tightens or loosens the spacing for you as you write">
              <Switch label="Keep on one page" on={!!page.onePage} onChange={(onePage) => setPage({ onePage })} />
            </Setting>
            {(pages > 1 || page.numbers) && (
              <Setting label="Page numbers" hint="From page 2 on, with your name">
                <Switch label="Page numbers" on={!!page.numbers} onChange={(numbers) => setPage({ numbers })} />
              </Setting>
            )}
            <Setting label="Paper">
              <Segmented
                label="Paper"
                value={page.paper}
                onChange={(paper) => setPage({ paper })}
                options={[
                  { value: 'letter', label: 'US Letter' },
                  { value: 'a4', label: 'A4' }
                ]}
              />
            </Setting>
          </div>
        </Part>
      </div>
      </div>
    </div>
  )
}

/** `steady`: the note keeps room for two lines, so what's below doesn't move when it changes. */
function Part({ title, note, steady, children }: { title: string; note?: string; steady?: boolean; children: ReactNode }) {
  return (
    <section data-anchor={title} className="scroll-mt-5">
      <h2 className="text-[14px] font-semibold">{title}</h2>
      {note && <p className={`mt-0.5 text-xs leading-relaxed text-fg-muted ${steady ? 'min-h-[2lh]' : ''}`}>{note}</p>}
      <div className="mt-3">{children}</div>
    </section>
  )
}

function Setting({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5">
      <div className="min-w-32 flex-1">
        <div className="text-[13px] font-medium">{label}</div>
        {hint && <div className="text-xs text-fg-muted">{hint}</div>}
      </div>
      {children}
    </div>
  )
}

function Swatch({ hex, name, on, onClick }: { hex: string; name: string; on: boolean; onClick(): void }) {
  return (
    <button
      role="radio"
      aria-checked={on}
      aria-label={name}
      title={name}
      onClick={onClick}
      className="flex h-8 w-8 items-center justify-center rounded-full text-white transition-transform duration-150 active:scale-95"
      style={{ background: `#${hex}`, boxShadow: on ? `0 0 0 2px var(--bg), 0 0 0 4px #${hex}` : 'inset 0 0 0 1px rgb(255 255 255 / 0.15)' }}
    >
      {on && <Check size={14} strokeWidth={3} />}
    </button>
  )
}
