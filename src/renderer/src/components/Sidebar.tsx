import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ChevronRight,
  Copy,
  FileCode2,
  FileInput,
  FilePlus2,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  PanelLeftClose,
  Pencil,
  Search,
  SquareArrowOutUpRight,
  Trash2,
  X
} from 'lucide-react'
import { createPortal } from 'react-dom'
import type { FileNode, Workspace } from '../../../shared/ipc'

interface Props {
  ws: Workspace | null
  activePath: string | null
  dirty: boolean
  onChoose(): void
  onOpen(node: FileNode): void
  onNewResume(dir: string): void
  onNewFolder(dir: string): void
  onRename(node: FileNode, name: string): void
  onMove(node: FileNode, dir: string): void
  onDuplicate(node: FileNode): void
  onTrash(node: FileNode): void
  onReveal(node: FileNode): void
  onHide(): void
  renaming: string | null
  onRenamingDone(): void
}

const EXPANDED_KEY = 'rb-tree-open'

function loadExpanded(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(EXPANDED_KEY) ?? '[]'))
  } catch {
    return new Set()
  }
}

function filterTree(nodes: FileNode[], q: string): FileNode[] {
  if (!q) return nodes
  const out: FileNode[] = []
  for (const n of nodes) {
    if (n.isDir) {
      const kids = filterTree(n.children, q)
      if (kids.length || n.name.toLowerCase().includes(q)) out.push({ ...n, children: kids })
    } else if (n.name.toLowerCase().includes(q)) out.push(n)
  }
  return out
}

const parentOf = (p: string): string => (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '')

const ago = (secs: number): string => {
  const d = Date.now() / 1000 - secs
  if (d < 60) return 'just now'
  if (d < 3600) return `${Math.floor(d / 60)} min ago`
  if (d < 86400) return `${Math.floor(d / 3600)} h ago`
  if (d < 86400 * 30) return `${Math.floor(d / 86400)} d ago`
  return new Date(secs * 1000).toLocaleDateString()
}

export function Sidebar(p: Props) {
  const [expanded, setExpanded] = useState(loadExpanded)
  const [query, setQuery] = useState('')
  const [menu, setMenu] = useState<{ x: number; y: number; node: FileNode | null } | null>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [dropTarget, setDropTarget] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)

  useEffect(() => {
    try {
      localStorage.setItem(EXPANDED_KEY, JSON.stringify([...expanded]))
    } catch {
    }
  }, [expanded])

  useEffect(() => {
    if (!p.renaming) return
    setRenaming(p.renaming)
    setSelected(p.renaming)
    const parent = parentOf(p.renaming)
    if (parent) setExpanded((e) => new Set([...e, ...parent.split('/').map((_, i, a) => a.slice(0, i + 1).join('/'))]))
    p.onRenamingDone()
  }, [p.renaming, p])

  useEffect(() => {
    if (!p.activePath) return
    const parts = p.activePath.split('/').slice(0, -1)
    if (parts.length) setExpanded((e) => new Set([...e, ...parts.map((_, i) => parts.slice(0, i + 1).join('/'))]))
  }, [p.activePath])

  const tree = useMemo(() => filterTree(p.ws?.tree ?? [], query.trim().toLowerCase()), [p.ws, query])
  const focusPath = [selected, p.activePath].find((x) => x && findNode(tree, x)) ?? tree[0]?.path
  const toggle = (path: string): void =>
    setExpanded((e) => {
      const n = new Set(e)
      if (n.has(path)) n.delete(path)
      else n.add(path)
      return n
    })

  const dirFor = (node: FileNode | null): string => (!node ? '' : node.isDir ? node.path : parentOf(node.path))

  if (!p.ws)
    return (
      <Shell onHide={p.onHide}>
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-5 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-surface-2 text-fg-muted">
            <FolderOpen size={20} />
          </span>
          <div className="text-[13px] font-medium">Keep your resumes together</div>
          <p className="text-xs leading-relaxed text-fg-muted">Choose a folder and every resume, version and cover letter in it appears here.</p>
          <button className="btn btn-primary" onClick={p.onChoose} data-testid="choose-workspace">
            Choose folder…
          </button>
        </div>
      </Shell>
    )

  if (p.ws.missing)
    return (
      <Shell onHide={p.onHide}>
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-5 text-center" role="status">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-warning-soft text-warning">
            <FolderOpen size={20} />
          </span>
          <div className="text-[13px] font-medium">Can’t find “{p.ws.name}”</div>
          <p className="text-xs leading-relaxed text-fg-muted [overflow-wrap:anywhere]">
            It may be on a drive that isn’t connected, or it was moved. It will come back on its own when the folder is there again.
          </p>
          <button className="btn" onClick={p.onChoose}>
            Choose another folder…
          </button>
        </div>
      </Shell>
    )

  return (
    <Shell
      onHide={p.onHide}
      title={
        <button className="truncate text-left text-[12.5px] font-semibold hover:text-accent" title={`${p.ws.root}\nClick to choose another folder`} onClick={p.onChoose}>
          {p.ws.name}
        </button>
      }
      actions={
        <>
          <button className="btn btn-icon h-6 w-6" title="New resume" aria-label="New resume" onClick={() => p.onNewResume(dirFor(selectedNode(p.ws!.tree, selected)))} data-testid="new-resume">
            <FilePlus2 size={14} />
          </button>
          <button className="btn btn-icon h-6 w-6" title="New folder" aria-label="New folder" onClick={() => p.onNewFolder(dirFor(selectedNode(p.ws!.tree, selected)))} data-testid="new-folder">
            <FolderPlus size={14} />
          </button>
        </>
      }
    >
      <div className="px-2.5 pb-2">
        <div className="relative">
          <Search size={12} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-fg-faint" />
          <input className="field h-7 py-0 pl-6 text-[12px]" aria-label="Filter files" placeholder="Filter files" value={query} onChange={(e) => setQuery(e.target.value)} />
          {query && (
            <button className="absolute right-0.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-fg-faint hover:text-fg" onClick={() => setQuery('')} aria-label="Clear filter">
              <X size={12} />
            </button>
          )}
        </div>
      </div>
      <div
        className={`min-h-0 flex-1 overflow-auto px-1.5 pb-3 ${dropTarget === '' ? 'bg-accent-soft/60' : ''}`}
        role="tree"
        data-testid="file-tree"
        onContextMenu={(e) => {
          e.preventDefault()
          setMenu({ x: e.clientX, y: e.clientY, node: null })
        }}
        onDragOver={(e) => {
          if (e.target === e.currentTarget) {
            e.preventDefault()
            setDropTarget('')
          }
        }}
        onDragLeave={() => setDropTarget(null)}
        onDrop={(e) => {
          const from = e.dataTransfer.getData('text/x-rb-path')
          setDropTarget(null)
          const node = findNode(p.ws!.tree, from)
          if (node && e.target === e.currentTarget) p.onMove(node, '')
        }}
      >
        {tree.length === 0 && (
          <p className="px-3 py-6 text-center text-xs text-fg-faint">{query ? 'No matching files.' : 'This folder has no resumes yet. Use + to create one.'}</p>
        )}
        <Nodes
          nodes={tree}
          depth={0}
          {...{ expanded, toggle, selected, setSelected, renaming, setRenaming, dropTarget, setDropTarget, setMenu, forceOpen: !!query, focusPath: focusPath ?? undefined }}
          props={p}
        />
      </div>
      {menu && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          items={[
            ...(menu.node && !menu.node.isDir
              ? [
                  { label: /\.(pdf|docx)$/i.test(menu.node.name) ? 'Import…' : 'Open', icon: /\.(pdf|docx)$/i.test(menu.node.name) ? <FileInput size={13} /> : <FileText size={13} />, run: () => p.onOpen(menu.node!) },
                  { sep: true as const }
                ]
              : []),
            { label: 'New resume', icon: <FilePlus2 size={13} />, run: () => p.onNewResume(dirFor(menu.node)) },
            { label: 'New folder', icon: <FolderPlus size={13} />, run: () => p.onNewFolder(dirFor(menu.node)) },
            ...(menu.node
              ? [
                  { sep: true as const },
                  { label: 'Rename', hint: 'F2', icon: <Pencil size={13} />, run: () => setRenaming(menu.node!.path) },
                  ...(!menu.node.isDir ? [{ label: 'Duplicate', icon: <Copy size={13} />, run: () => p.onDuplicate(menu.node!) }] : []),
                  { label: 'Show in Finder', icon: <SquareArrowOutUpRight size={13} />, run: () => p.onReveal(menu.node!) },
                  { sep: true as const },
                  { label: 'Move to Trash', icon: <Trash2 size={13} />, danger: true, run: () => p.onTrash(menu.node!) }
                ]
              : [])
          ]}
        />
      )}
    </Shell>
  )
}

function selectedNode(tree: FileNode[], path: string | null): FileNode | null {
  return path ? findNode(tree, path) : null
}

function findNode(nodes: FileNode[], path: string): FileNode | null {
  for (const n of nodes) {
    if (n.path === path) return n
    if (n.isDir) {
      const f = findNode(n.children, path)
      if (f) return f
    }
  }
  return null
}

function Shell({ children, title, actions, onHide }: { children: ReactNode; title?: ReactNode; actions?: ReactNode; onHide(): void }) {
  return (
    <aside className="anim-panel-left flex h-full w-[248px] shrink-0 flex-col border-r border-line bg-surface/60 t-colors" aria-label="Files" data-testid="sidebar">
      <div className="flex h-10 items-center gap-1 pl-3 pr-1.5">
        <div className="min-w-0 flex-1">{title ?? <span className="text-[12px] font-semibold text-fg-muted">Files</span>}</div>
        {actions}
        <button className="btn btn-icon h-6 w-6" title="Hide files (⌃⌘S)" aria-label="Hide files" onClick={onHide}>
          <PanelLeftClose size={14} />
        </button>
      </div>
      {children}
    </aside>
  )
}

interface NodesProps {
  nodes: FileNode[]
  depth: number
  expanded: Set<string>
  toggle(path: string): void
  selected: string | null
  setSelected(p: string | null): void
  renaming: string | null
  setRenaming(p: string | null): void
  dropTarget: string | null
  setDropTarget(p: string | null): void
  setMenu(m: { x: number; y: number; node: FileNode | null } | null): void
  forceOpen: boolean
  focusPath: string | undefined
  props: Props
}

function Nodes(n: NodesProps) {
  const p = n.props
  return (
    <ul role={n.depth ? 'group' : undefined}>
      {n.nodes.map((node) => {
        const open = node.isDir && (n.expanded.has(node.path) || n.forceOpen)
        const active = node.path === p.activePath
        const isDoc = /\.(resume|tex)$/i.test(node.name)
        const Icon = node.isDir ? (open ? FolderOpen : Folder) : node.name.endsWith('.tex') ? FileCode2 : isDoc ? FileText : FileInput
        return (
          <li key={node.path} role="treeitem" aria-expanded={node.isDir ? open : undefined} aria-selected={active || n.selected === node.path}>
            <div
              data-path={node.path}
              draggable={n.renaming !== node.path}
              tabIndex={n.focusPath === node.path ? 0 : -1}
              title={`${node.name}\nModified ${ago(node.modified)}`}
              className={`group flex h-7 cursor-default items-center gap-1.5 rounded-md pr-2 text-[12.5px] outline-none transition-colors ${
                active ? 'bg-accent-soft font-medium text-accent' : n.selected === node.path ? 'bg-surface-3' : 'hover:bg-surface-2'
              } ${n.dropTarget === node.path ? 'ring-2 ring-accent ring-inset' : ''} ${!node.isDir && !isDoc ? 'text-fg-muted' : ''}`}
              style={{ paddingLeft: 6 + n.depth * 14 }}
              onClick={() => {
                n.setSelected(node.path)
                if (node.isDir) n.toggle(node.path)
                else p.onOpen(node)
              }}
              onDoubleClick={() => !node.isDir && n.setRenaming(node.path)}
              onFocus={() => n.setSelected(node.path)}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return
                const rows = (): HTMLElement[] =>
                  [...(e.currentTarget.closest('[role="tree"]')?.querySelectorAll<HTMLElement>('[data-path]') ?? [])].filter((el) => !el.closest('[inert]'))
                const go = (el: HTMLElement | undefined): void => {
                  if (!el) return
                  e.preventDefault()
                  el.focus()
                  el.scrollIntoView({ block: 'nearest' })
                }
                if (e.key === 'F2') n.setRenaming(node.path)
                else if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  if (node.isDir) n.toggle(node.path)
                  else p.onOpen(node)
                } else if (e.key === 'Backspace' && e.metaKey) p.onTrash(node)
                else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                  const all = rows()
                  const i = all.indexOf(e.currentTarget)
                  go(all[e.key === 'ArrowDown' ? i + 1 : i - 1])
                } else if (e.key === 'Home') go(rows()[0])
                else if (e.key === 'End') go(rows().at(-1))
                else if (e.key === 'ArrowRight' && node.isDir) {
                  e.preventDefault()
                  if (!open) n.toggle(node.path)
                  else go(rows()[rows().indexOf(e.currentTarget) + 1])
                } else if (e.key === 'ArrowLeft') {
                  e.preventDefault()
                  if (node.isDir && open && !n.forceOpen) n.toggle(node.path)
                  else go(rows().find((el) => el.dataset.path === parentOf(node.path)))
                } else if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) {
                  e.preventDefault()
                  const r = e.currentTarget.getBoundingClientRect()
                  n.setMenu({ x: r.left + 24, y: r.bottom, node })
                }
              }}
              onContextMenu={(e) => {
                e.preventDefault()
                e.stopPropagation()
                n.setSelected(node.path)
                n.setMenu({ x: e.clientX, y: e.clientY, node })
              }}
              onDragStart={(e) => {
                e.dataTransfer.setData('text/x-rb-path', node.path)
                e.dataTransfer.effectAllowed = 'move'
              }}
              onDragOver={(e) => {
                if (!node.isDir) return
                e.preventDefault()
                e.stopPropagation()
                n.setDropTarget(node.path)
              }}
              onDragLeave={() => n.setDropTarget(null)}
              onDrop={(e) => {
                e.stopPropagation()
                n.setDropTarget(null)
                const from = e.dataTransfer.getData('text/x-rb-path')
                const moving = from && findNode(p.ws!.tree, from)
                if (node.isDir && moving && from !== node.path) p.onMove(moving, node.path)
              }}
            >
              <ChevronRight
                size={12}
                className={`shrink-0 text-fg-faint transition-transform duration-150 ${node.isDir ? '' : 'invisible'} ${open ? 'rotate-90' : ''}`}
                strokeWidth={2}
              />
              <Icon size={14} strokeWidth={1.75} className={`shrink-0 transition-colors duration-150 ${active ? '' : iconTone(node)}`} />
              {n.renaming === node.path ? (
                <RenameInput
                  initial={node.name}
                  onDone={(name) => {
                    n.setRenaming(null)
                    if (name && name !== node.name) p.onRename(node, name)
                  }}
                />
              ) : (
                <span className="truncate">{node.isDir || node.name.endsWith('.resume') ? node.name.replace(/\.resume$/, '') : node.name}</span>
              )}
              {active && p.dirty && <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-warning" title="Unsaved changes" />}
            </div>
            {node.isDir && (
              <div className="collapsible" data-open={open} inert={!open}>
                <div>{(open || n.forceOpen || node.children.length < 60) && <Nodes {...n} nodes={node.children} depth={n.depth + 1} />}</div>
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

function RenameInput({ initial, onDone }: { initial: string; onDone(name: string | null): void }) {
  const ref = useRef<HTMLInputElement>(null)
  const done = useRef(false)
  useEffect(() => {
    const el = ref.current!
    el.focus()
    const dot = initial.lastIndexOf('.')
    el.setSelectionRange(0, dot > 0 ? dot : initial.length)
  }, [initial])
  const finish = (v: string | null): void => {
    if (done.current) return
    done.current = true
    onDone(v)
  }
  return (
    <input
      ref={ref}
      defaultValue={initial}
      data-testid="rename-input"
      className="h-5 min-w-0 flex-1 rounded border border-accent bg-surface px-1 text-[12.5px] text-fg outline-none"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.nativeEvent.isComposing || e.keyCode === 229) return
        if (e.key === 'Enter') finish(e.currentTarget.value.trim() || null)
        if (e.key === 'Escape') finish(null)
      }}
      onBlur={(e) => finish(e.currentTarget.value.trim() || null)}
    />
  )
}

interface MenuItemDef {
  label: string
  icon: ReactNode
  hint?: string
  danger?: boolean
  run(): void
}

function ContextMenu({ x, y, items, onClose }: { x: number; y: number; items: (MenuItemDef | { sep: true })[]; onClose(): void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ x, y })
  useEffect(() => {
    const r = ref.current!.getBoundingClientRect()
    setPos({ x: Math.min(x, window.innerWidth - r.width - 8), y: Math.min(y, window.innerHeight - r.height - 8) })
    const down = (e: MouseEvent): void => {
      if (!ref.current?.contains(e.target as Node)) onClose()
    }
    const prev = document.activeElement as HTMLElement | null
    ref.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus({ preventScroll: true })
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
        prev?.focus({ preventScroll: true })
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const all = [...(ref.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
        const i = all.indexOf(document.activeElement as HTMLElement)
        all[(i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]?.focus()
      } else if (e.key === 'Tab') onClose()
    }
    window.addEventListener('mousedown', down)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('mousedown', down)
      window.removeEventListener('keydown', key)
    }
  }, [x, y, onClose])
  return createPortal(
    <div ref={ref} role="menu" data-testid="context-menu" className="anim-menu fixed z-50 min-w-48 rounded-xl border border-line bg-surface p-1 shadow-pop" style={{ left: pos.x, top: pos.y, transformOrigin: 'top left' }}>
      {items.map((it, i) =>
        'sep' in it ? (
          <div key={i} className="my-1 h-px bg-line" />
        ) : (
          <button
            key={i}
            role="menuitem"
            className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12.5px] outline-none transition-colors ${it.danger ? 'text-danger hover:bg-danger-soft focus-visible:bg-danger-soft' : 'hover:bg-surface-2 focus-visible:bg-surface-2'}`}
            onClick={() => {
              onClose()
              it.run()
            }}
          >
            <span className={it.danger ? '' : 'text-fg-muted'}>{it.icon}</span>
            {it.label}
            {it.hint && <span className="kbd ml-auto pl-4">{it.hint}</span>}
          </button>
        )
      )}
    </div>,
    document.body
  )
}

function iconTone(node: FileNode): string {
  if (node.isDir) return 'text-accent/80'
  const n = node.name.toLowerCase()
  if (n.endsWith('.pdf')) return 'text-rose-500/80'
  if (n.endsWith('.docx')) return 'text-sky-500/80'
  if (n.endsWith('.tex')) return 'text-emerald-500/80'
  return 'text-fg-muted'
}
