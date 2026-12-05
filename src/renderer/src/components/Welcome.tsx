import { FileInput, FolderOpen, LayoutTemplate } from 'lucide-react'
import type { ReactNode } from 'react'
import { Dialog } from './ui'

interface Props {
  onTemplate(): void
  onImport(): void
  onOpen(): void
  onClose(): void
}

export function Welcome({ onTemplate, onImport, onOpen, onClose }: Props) {
  return (
    <Dialog title="Welcome to Resume Builder" subtitle="Everything runs on your Mac, offline." onClose={onClose} width="max-w-xl">
      <div className="space-y-2 px-6 pb-2">
        <Choice icon={<LayoutTemplate size={18} />} title="Start from a template" detail="Six one-page designs, filled with sample content to replace." onClick={onTemplate} primary />
        <Choice icon={<FileInput size={18} />} title="Import my resume" detail="Bring in a PDF or Word file and edit it here." onClick={onImport} />
        <Choice icon={<FolderOpen size={18} />} title="Open a file" detail="A .resume or .tex file you saved before." onClick={onOpen} />
      </div>
      <div className="mx-6 mb-5 mt-4 grid grid-cols-2 gap-x-6 gap-y-1.5 border-t border-line pt-4 text-xs text-fg-muted">
        {[
          ['⌘K', 'Search every command'],
          ['⌘R', 'Score, checks & ATS review'],
          ['⌘L', 'Switch form / LaTeX'],
          ['⌘E', 'Export PDF']
        ].map(([k, v]) => (
          <div key={k} className="flex items-center gap-2">
            <kbd className="rounded border border-line bg-surface-2 px-1.5 py-px font-sans text-[11px] text-fg">{k}</kbd>
            {v}
          </div>
        ))}
      </div>
    </Dialog>
  )
}

function Choice({ icon, title, detail, onClick, primary }: { icon: ReactNode; title: string; detail: string; onClick(): void; primary?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`group flex w-full items-center gap-3.5 rounded-xl border px-4 py-3.5 text-left transition-all duration-150 active:scale-[0.99] ${
        primary ? 'border-accent/40 bg-accent-soft hover:border-accent' : 'border-line hover:border-line-strong hover:bg-surface-2'
      }`}
    >
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${primary ? 'bg-accent text-accent-fg' : 'bg-surface-2 text-fg-muted group-hover:text-fg'}`}>{icon}</span>
      <span>
        <span className="block text-[13.5px] font-medium">{title}</span>
        <span className="block text-xs text-fg-muted">{detail}</span>
      </span>
    </button>
  )
}
