import { useEffect, useState } from 'react'
import { FileInput, FilePlus2 } from 'lucide-react'
import type { TemplateInfo } from '../../../shared/ipc'
import { Dialog, Segmented } from './ui'

interface Props {
  onPick(id: string, empty: boolean): void
  onBlank(): void
  onImport(): void
  onClose(): void
}

export function TemplatePicker({ onPick, onBlank, onImport, onClose }: Props) {
  const [templates, setTemplates] = useState<TemplateInfo[] | null>(null)
  const [fill, setFill] = useState<'example' | 'empty'>('example')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    window.api
      .listTemplates()
      .then(setTemplates)
      .catch((e) => setError(String(e)))
  }, [])

  return (
    <Dialog title="New resume" onClose={onClose} width="max-w-5xl" tall>
      {error && <p className="px-6 pb-6 text-xs text-danger">Could not load templates: {error}</p>}
      <div className="grid grid-cols-2 gap-3 px-8 pb-5">
        {[
          { icon: <FilePlus2 size={17} />, title: 'Start blank', detail: 'An empty form to fill in', run: onBlank },
          { icon: <FileInput size={17} />, title: 'Import mine', detail: 'From a PDF, Word file or photo', run: onImport }
        ].map((c) => (
          <button key={c.title} onClick={c.run} className="flex items-center gap-3 rounded-xl border border-line p-3 text-left transition-colors hover:border-accent hover:bg-accent-soft">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-soft text-accent">{c.icon}</span>
            <span>
              <span className="block text-[13px] font-semibold">{c.title}</span>
              <span className="block text-xs text-fg-muted">{c.detail}</span>
            </span>
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between px-8 pb-2">
        <h3 className="text-[13px] font-semibold">Or pick a design</h3>
        <Segmented<'example' | 'empty'> label="Fill it with" value={fill} onChange={setFill} options={[
          { value: 'example', label: 'Example text', title: 'Filled in, to write over' },
          { value: 'empty', label: 'Empty', title: 'Only the design, ready for your own details' }
        ]} />
      </div>
      <div hidden={!!error} className="grid grid-cols-3 gap-5 px-6 pb-6 pt-1">
        {(templates ?? Array.from({ length: 6 }, () => null)).map((t, i) =>
          t ? (
            <button
              key={t.id}
              data-template={t.id}
              onClick={() => onPick(t.id, fill === 'empty')}
              style={{ animationDelay: `${i * 35}ms` }}
              className="anim-rise group rounded-xl p-2 text-left transition-colors duration-150 hover:bg-surface-2"
            >
              <div className="mb-3 aspect-[8.5/11] overflow-hidden rounded-lg border border-line bg-white shadow-card transition-[transform,box-shadow] duration-300 ease-[var(--ease-out)] group-hover:-translate-y-0.5 group-hover:shadow-pop group-hover:ring-2 group-hover:ring-accent/60">
                {t.thumbnail && <img src={t.thumbnail} alt="" decoding="async" onLoad={(e) => (e.currentTarget.dataset.loaded = "1")} className="img-fade h-full w-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.02]" draggable={false} />}
              </div>
              <div className="px-1 text-[13px] font-medium transition-colors group-hover:text-accent">{t.name}</div>
              <div className="mt-0.5 px-1 text-xs leading-snug text-fg-muted">{t.description}</div>
            </button>
          ) : (
            <div key={i} className="p-2">
              <div className="mb-3 aspect-[8.5/11] animate-pulse rounded-lg bg-surface-2" />
              <div className="h-3 w-24 animate-pulse rounded bg-surface-2" />
            </div>
          )
        )}
      </div>
    </Dialog>
  )
}
