import { useState, type ReactNode } from 'react'
import { ArrowRight, Briefcase, FileCode2, FileInput, FilePlus2, FileText, FolderOpen } from 'lucide-react'
import type { TemplateInfo } from '../../../shared/ipc'
import { Segmented } from './ui'

interface Props {
  recents: string[]
  templates: TemplateInfo[]
  /** A copy of a resume for a job, once there is one to copy. */
  onApply?(): void
  onImport(): void
  onBlank(): void
  onOpen(): void
  onTemplate(id: string, empty: boolean): void
  onRecent(path: string): void
}

const nameOf = (p: string): string => (p.split('/').pop() ?? p).replace(/\.resume$/, '')
const folderOf = (p: string): string => p.split('/').at(-2) ?? ''

/** What you see with nothing open. */
export function Start(p: Props) {
  const [fill, setFill] = useState<'example' | 'empty'>('example')
  return (
    <div className="h-full overflow-auto bg-bg" data-testid="start">
      <div className="mx-auto max-w-3xl px-8 py-[7vh]">
        <h1 className="text-[26px] font-semibold tracking-tight">{p.recents.length ? 'Pick up where you left off' : 'Let’s write your resume'}</h1>
        <p className="mt-1 text-[14px] text-fg-muted">Your files stay on your Mac. No account, no internet needed.</p>

        {p.recents.length > 0 && (
          <ul className="panel mt-6 divide-y divide-line overflow-hidden">
            {p.recents.slice(0, 5).map((r) => (
              <li key={r}>
                <button className="group flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2" title={r} onClick={() => p.onRecent(r)}>
                  {r.endsWith('.tex') ? <FileCode2 size={16} className="text-fg-muted" /> : <FileText size={16} className="text-accent" />}
                  <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium">{nameOf(r)}</span>
                  <span className="max-w-40 truncate text-xs text-fg-muted">{folderOf(r)}</span>
                  <ArrowRight size={14} className="text-fg-faint opacity-0 transition-opacity group-hover:opacity-100" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="mb-3 mt-8 flex items-center justify-between gap-4">
          <h2 className="text-[14px] font-semibold">{p.recents.length ? 'Or start a new one' : 'How do you want to start?'}</h2>
          <button className="btn -mr-2.5 text-fg-muted" title="A .resume or .tex file (⌘O)" onClick={p.onOpen}>
            <FolderOpen size={14} /> Open a file…
          </button>
        </div>
        <div className={`grid gap-3 ${p.onApply ? 'grid-cols-3' : 'grid-cols-2'}`}>
          {p.onApply && <Choice icon={<Briefcase size={18} />} title="Apply for a job" detail="Paste the job post or its link. You get a copy of your resume to tailor." onClick={p.onApply} />}
          <Choice icon={<FileInput size={18} />} title="Import mine" detail="A PDF, a Word file or a photo. LinkedIn’s “Save to PDF” works too." onClick={p.onImport} />
          <Choice icon={<FilePlus2 size={18} />} title="Start blank" detail="An empty form to fill in, step by step" onClick={p.onBlank} />
        </div>
        <p className="mt-3 text-xs text-fg-muted">You can also drop a file anywhere in this window, or paste the text of a resume (⌘V).</p>

        <div className="mb-3 mt-8 flex items-end justify-between gap-4">
          <div>
            <h2 className="mb-1 text-[14px] font-semibold">Start from a design</h2>
            <p className="text-xs text-fg-muted">{fill === 'empty' ? 'Opens empty, ready for your own details.' : 'Comes with sample text to write over.'} You can change the look at any time.</p>
          </div>
          <Segmented<'example' | 'empty'> label="Fill it with" value={fill} onChange={setFill} options={[
              { value: 'example', label: 'Example text', title: 'Filled in, to write over' },
              { value: 'empty', label: 'Empty', title: 'Only the design, ready for your own details' }
            ]} />
        </div>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-x-4 gap-y-5">
          {p.templates.map((t) => (
            <button key={t.id} data-template={t.id} title={t.description} className="group text-left" onClick={() => p.onTemplate(t.id, fill === 'empty')}>
              <span className="block aspect-[8.5/11] overflow-hidden rounded-lg bg-white shadow-[0_0_0_1px_var(--line-strong)] transition-shadow duration-150 group-hover:shadow-[0_0_0_2px_var(--accent)]">
                {t.thumbnail && <img src={t.thumbnail} alt="" draggable={false} className="h-full w-full object-cover object-top" />}
              </span>
              <span className="mt-2 block text-[12.5px] font-medium">{t.name}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

function Choice({ icon, title, detail, onClick }: { icon: ReactNode; title: string; detail: string; onClick(): void }) {
  return (
    <button onClick={onClick} className="panel group flex flex-col items-start p-4 text-left transition-[border-color,box-shadow] duration-150 hover:border-accent hover:shadow-card">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-soft text-accent">{icon}</span>
      <span className="mt-3 block text-[13.5px] font-semibold">{title}</span>
      <span className="mt-0.5 block text-xs leading-relaxed text-fg-muted">{detail}</span>
    </button>
  )
}
