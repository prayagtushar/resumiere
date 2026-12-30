import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  Briefcase,
  ChevronRight,
  ClipboardPaste,
  Copy,
  CopyPlus,
  Columns2,
  Eye,
  Link2,
  FileCode2,
  FileInput,
  FilePlus2,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  Pencil,
  Search,
  SquareArrowOutUpRight,
  Trash2,
  X,
  ChevronsUpDown
} from 'lucide-react'
import { createPortal } from 'react-dom'
import { OWN_COPY, UNLISTED, type FileDrag, type FileNode, type Workspace } from '../../../shared/ipc'
import { quoted, useMenu } from './ui'
import { cmd as cmdKey } from '../lib/platform'

interface Props {
  ws: Workspace | null
  activePath: string | null
  dirty: boolean
  /** A new resume is open that gets its file in this folder once there is something in it. */
  writing: boolean
  /** The PDFs the app wrote next to its resumes, by full path. */
  ownPdfs: ReadonlySet<string>
  /** What a resume's PDF is called outside the app: “Jane Doe Resume.pdf”, whatever its file is called here. */
  pdfName(pdf: FileNode): string
  /** Applications to follow up on, or about to close. */
  due: number
  onChoose(): void
  onOpen(node: FileNode): void
  onNewResume(dir: string): void
  onNewFolder(dir: string): void
  onRename(node: FileNode, name: string): void
  onMove(nodes: FileNode[], dir: string): Promise<void>
  onDuplicate(nodes: FileNode[]): void
  onTrash(nodes: FileNode[]): void
  /** A quick look at a file; with `follow` only if one is being looked at already. */
  onLook(node: FileNode, follow?: boolean): void
  /** A resume is open that another can be compared with. */
  comparable: boolean
  onCompare(node: FileNode): void
  onReveal(node: FileNode): void
  /** Copies files from elsewhere (Finder, Paste) into a folder of the list. The answer is where they are now. */
  onBringIn(dir: string, paths: string[]): Promise<string[]>
  notify(text: string, how?: boolean | 'hint'): void
  onApplications(): void
  applicationsOpen: boolean
  renaming: string | null
  onRenamingDone(): void
  /** Return was pressed on the name of something just made. True when the focus goes on elsewhere from here. */
  onNamed(): boolean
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

const bare = (name: string): string => name.replace(/\.[^./]+$/, '')
const isDocName = (name: string): boolean => /\.(resume|tex)$/i.test(name)
/** A resume and the PDF the app keeps of it take one row. */
function withPdfs(nodes: FileNode[], isOwn: (path: string) => boolean): FileNode[] {
  const docs = new Set(nodes.filter((n) => !n.isDir && isDocName(n.name)).map((n) => bare(n.name)))
  const pdfs = new Map(nodes.filter((n) => /\.pdf$/i.test(n.name) && docs.has(bare(n.name)) && isOwn(n.path)).map((n) => [bare(n.name), n]))
  return nodes.flatMap((n) => (n.isDir ? { ...n, children: withPdfs(n.children, isOwn) } : pdfs.get(bare(n.name)) === n ? [] : isDocName(n.name) ? { ...n, pdf: pdfs.get(bare(n.name)) } : n))
}

/** A short list is quicker to read than to filter. */
const FILTER_FROM = 9
const countFiles = (nodes: FileNode[]): number => nodes.reduce((n, x) => n + 1 + countFiles(x.children), 0)

const openPdf = (pdf: FileNode): void => void window.api.workspaceOp('open-default', pdf.path)
const parentOf = (p: string): string => (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '')
/** Resumes go by their name alone; other files keep their ending. */
const shownName = (n: FileNode): string => (n.isDir ? n.name : n.name.replace(/\.resume$/, ''))
const firstFile = (nodes: FileNode[]): FileNode | null => {
  for (const n of nodes) {
    const f = n.isDir ? firstFile(n.children) : n
    if (f) return f
  }
  return null
}

/** Every key typed in the resume redraws the app around this list. The list itself is drawn again only when
 *  something it shows changes; its callbacks reach the app as it is now all the same. */
export function Sidebar(p: Props) {
  const live = useRef(p)
  live.current = p
  const [calls] = useState(() => {
    const names = (Object.keys(p) as (keyof Props)[]).filter((k) => typeof p[k] === 'function')
    return Object.fromEntries(names.map((k) => [k, (...a: never[]) => (live.current[k] as (...a: never[]) => unknown)(...a)])) as Partial<Props>
  })
  return <Files {...p} {...calls} />
}

const Files = memo(function Files(p: Props) {
  const [expanded, setExpanded] = useState(loadExpanded)
  const [query, setQuery] = useState('')
  const [menu, setMenu] = useState<{ x: number; y: number; node: FileNode | null; canPaste: boolean } | null>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [dropTarget, setDropTarget] = useState<string | null>(null)
  const [selection, setSelection] = useState<Set<string>>(new Set())
  const [anchor, setAnchor] = useState<string | null>(null)
  const selected = anchor
  const setSelected = (path: string | null): void => {
    setSelection(new Set(path ? [path] : []))
    setAnchor(path)
  }
  const treeRef = useRef<HTMLDivElement>(null)
  const rowOf = (path: string): HTMLElement | null => treeRef.current?.querySelector<HTMLElement>(`[data-path="${CSS.escape(path)}"]`) ?? null
  /** Naming something new, as opposed to renaming. */
  const naming = useRef(false)
  /** A row to go back to once the list shows it, a moment from now: after a rename its path is new. */
  const returnTo = useRef<{ path: string; until: number } | null>(null)
  useEffect(() => {
    const row = returnTo.current && rowOf(returnTo.current.path)
    if (row && returnTo.current!.until > Date.now()) row.focus()
    if (row) returnTo.current = null
  })
  const spring = useRef<{ path: string; timer: number } | null>(null)

  useEffect(() => {
    try {
      localStorage.setItem(EXPANDED_KEY, JSON.stringify([...expanded]))
    } catch {
    }
  }, [expanded])

  useEffect(() => {
    if (!p.renaming) return
    naming.current = true
    setRenaming(p.renaming)
    setSelected(p.renaming)
    const parent = parentOf(p.renaming)
    if (parent) setExpanded((e) => new Set([...e, ...parent.split('/').map((_, i, a) => a.slice(0, i + 1).join('/'))]))
    p.onRenamingDone()
  }, [p.renaming, p])

  useEffect(() => {
    if (!p.activePath) return
    setSelected(p.activePath)
    const parts = p.activePath.split('/').slice(0, -1)
    if (parts.length) setExpanded((e) => new Set([...e, ...parts.map((_, i) => parts.slice(0, i + 1).join('/'))]))
  }, [p.activePath])

  /** Return and Escape leave the name box from the keyboard, so the keyboard carries on from there. */
  const finishName = (node: FileNode, name: string | null, byKey: boolean): void => {
    setRenaming(null)
    const shown = shownName(node)
    const changed = !!name && name !== shown
    const left = byKey && !!name && naming.current && p.onNamed()
    if (byKey && !left) {
      const path = changed ? [parentOf(node.path), name + node.name.slice(shown.length)].filter(Boolean).join('/') : node.path
      returnTo.current = { path, until: Date.now() + 2000 }
    }
    naming.current = false
    if (changed) p.onRename(node, name)
  }

  const whole = useMemo(() => withPdfs(p.ws?.tree ?? [], (path) => p.ownPdfs.has(`${p.ws!.root}/${path}`)), [p.ws, p.ownPdfs])
  const tree = useMemo(() => filterTree(whole, query.trim().toLowerCase()), [whole, query])
  const focusPath = [selected, p.activePath].find((x) => x && findNode(tree, x)) ?? tree[0]?.path
  const toggle = (path: string): void =>
    setExpanded((e) => {
      const n = new Set(e)
      if (n.has(path)) n.delete(path)
      else n.add(path)
      return n
    })

  const dirFor = (node: FileNode | null): string => (!node ? '' : node.isDir ? node.path : parentOf(node.path))
  const root = p.ws?.root ?? ''
  const abs = (rel: string): string => (rel ? `${root}/${rel}` : root)

  /** The selected nodes if `node` is one of them, otherwise just `node` (Finder's rule). */
  const targets = (node: FileNode): FileNode[] => {
    if (!selection.has(node.path) || selection.size < 2) return [node]
    const all = [...selection].map((x) => findNode(whole, x)).filter((x): x is FileNode => !!x)
    // Drop children whose folder is also selected, so nothing is handled twice.
    return all.filter((n) => !all.some((o) => o !== n && o.isDir && n.path.startsWith(o.path + '/')))
  }

  /** Rows about to go: the keyboard carries on from the one that takes their place. */
  const stepOff = (items: FileNode[], from: HTMLElement): void => {
    const rows = visibleRows(from)
    const stays = (el: HTMLElement): boolean => !items.some((n) => `${el.dataset.path}/`.startsWith(`${n.path}/`))
    const at = rows.indexOf(from)
    ;(rows.slice(at).find(stays) ?? rows.slice(0, at).reverse().find(stays))?.focus()
  }

  /** The arrow keys, pressed while a file is being looked at. */
  const lookOn = useRef((_by: number): void => {})
  lookOn.current = (by) => {
    const from = selected && rowOf(selected)
    if (!from) return
    const isFile = (el: HTMLElement): boolean => !findNode(tree, el.dataset.path!)?.isDir
    const rows = visibleRows(from).filter((el) => el === from || isFile(el))
    const to = rows[rows.indexOf(from) + by]
    if (!to) return
    setSelected(to.dataset.path!)
    to.scrollIntoView({ block: 'nearest' })
    // The panel has the keyboard. Given the focus meanwhile, WebKit would leave a ring around the row before.
    if (document.hasFocus()) to.focus()
    else onReturn.current = to.dataset.path!
    p.onLook(findNode(tree, to.dataset.path!)!, true)
  }
  const onReturn = useRef('')
  useEffect(() => {
    const back = (): void => {
      if (onReturn.current) rowOf(onReturn.current)?.focus()
      onReturn.current = ''
    }
    window.addEventListener('focus', back)
    const off = window.api.onLookStep((by) => lookOn.current(by))
    return () => (window.removeEventListener('focus', back), off())
  }, [])

  /** Set when it is a resume's own PDF that leaves the app. */
  const outside = (items: FileNode[]): string | undefined => (findNode(whole, items[0].path) ? undefined : p.pdfName(items[0]))
  const copy = async (nodes: FileNode[]): Promise<void> => {
    try {
      const called = outside(nodes)
      await window.api.workspaceCopy(nodes.map((n) => n.path), called)
      p.notify(`Copied ${nodes.length === 1 ? `“${called ?? nodes[0].name}”` : `${nodes.length} items`}. Paste here, in Finder or in an email.`)
    } catch (e) {
      p.notify(String(e), true)
    }
  }
  const paste = async (dir: string): Promise<void> => {
    const files = await window.api.pasteboardFiles().catch(() => [])
    if (!files.length) return p.notify('Nothing to paste. Copy files here or in Finder first.', 'hint')
    await bringIn(dir, files)
  }
  const bringIn = async (dir: string, files: string[]): Promise<void> => {
    const added = await p.onBringIn(dir, files)
    if (!added.length) return
    if (dir) setExpanded((x) => new Set([...x, dir]))
    setSelection(new Set(added))
    setAnchor(added[0])
  }

  /** Where a drop at (x, y) would land: a folder path, '' for the top level, or null (not on the list). */
  const hoverAt = (x: number, y: number): { target: string | null; node: FileNode | null } => {
    const hit = x < 0 ? null : document.elementFromPoint(x, y)
    if (!hit?.closest('[data-testid="file-tree"]')) return { target: null, node: null }
    const row = hit.closest<HTMLElement>('[data-path]')
    const node = row ? findNode(p.ws?.tree ?? [], row.dataset.path!) : null
    return { target: node ? dirFor(node) : '', node }
  }
  const showHover = (x: number, y: number): void => {
    const { target, node } = hoverAt(x, y)
    setDropTarget(target)
    if (node?.isDir && !expanded.has(node.path)) {
      if (spring.current?.path !== node.path) {
        if (spring.current) clearTimeout(spring.current.timer)
        const path = node.path
        spring.current = { path, timer: window.setTimeout(() => setExpanded((x) => new Set([...x, path])), 650) }
      }
    } else if (spring.current) {
      clearTimeout(spring.current.timer)
      spring.current = null
    }
  }
  const endHover = (): void => {
    setDropTarget(null)
    if (spring.current) clearTimeout(spring.current.timer)
    spring.current = null
  }
  /** Moves workspace items (relative paths) into `target`, skipping no-ops. */
  const moveInto = async (rels: string[], target: string): Promise<void> => {
    const going: FileNode[] = []
    for (const rel of rels) {
      const n = findNode(p.ws?.tree ?? [], rel)
      if (!n || parentOf(rel) === target || rel === target) continue
      if (n.isDir && target.startsWith(rel + '/')) {
        p.notify(`“${n.name}” can’t be moved into itself.`, true)
        continue
      }
      going.push(n)
    }
    if (!going.length) return
    await p.onMove(going, target)
    if (target) setExpanded((x) => new Set([...x, target]))
  }

  // Drags that start in the list are handled here (fast, exact). Only when the
  // pointer leaves the window does it become a native drag, so Finder, the
  // Desktop or Mail can take the files.
  const [drag, setDrag] = useState<{ items: FileNode[]; x: number; y: number; /** A resume's PDF: it stays where it is, and is dragged to give it to another app. */ toOthers: boolean } | null>(null)
  const dragRef = useRef(drag)
  dragRef.current = drag
  const startDrag = (items: FileNode[], x: number, y: number): void => setDrag({ items, x, y, toOthers: !findNode(whole, items[0].path) })
  useEffect(() => {
    if (!drag) return
    document.body.style.userSelect = 'none'
    document.body.style.cursor = 'grabbing'
    const move = (e: PointerEvent): void => {
      const d = dragRef.current
      if (!d) return
      const out = e.clientX <= 0 || e.clientY <= 0 || e.clientX >= window.innerWidth - 1 || e.clientY >= window.innerHeight - 1
      if (out) {
        setDrag(null)
        endHover()
        void window.api.workspaceDragOut(d.items.map((x) => x.path), d.toOthers ? p.pdfName(d.items[0]) : undefined).catch((err) => p.notify(String(err), true))
        return
      }
      setDrag({ ...d, x: e.clientX, y: e.clientY })
      if (!d.toOthers) showHover(e.clientX, e.clientY)
    }
    const up = (e: PointerEvent): void => {
      const d = dragRef.current
      setDrag(null)
      const { target } = hoverAt(e.clientX, e.clientY)
      endHover()
      if (d && !d.toOthers && target !== null) void moveInto(d.items.map((x) => x.path), target)
    }
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        setDrag(null)
        endHover()
      }
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    window.addEventListener('keydown', key)
    return () => {
      document.body.style.userSelect = ''
      document.body.style.cursor = ''
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('keydown', key)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!drag])

  // Files dragged in from Finder (or a native drag of ours coming back).
  const dropRef = useRef<(e: FileDrag) => void>(() => undefined)
  dropRef.current = (e) => {
    if (dragRef.current) return
    if (e.kind === 'leave') return endHover()
    if (e.kind === 'over') return showHover(e.x, e.y)
    const { target } = hoverAt(e.x, e.y)
    endHover()
    if (target === null || e.paths.every((x) => UNLISTED.test(x) || OWN_COPY.test(x))) return
    const inside = (x: string): string | null => (root && x.startsWith(root + '/') ? x.slice(root.length + 1) : null)
    const ours = e.paths.map(inside)
    void (ours.every((x) => x !== null) ? moveInto(ours as string[], target) : bringIn(target, e.paths))
  }
  useEffect(() => window.api.onFileDrag((e) => dropRef.current(e)), [])
  useEffect(
    () => () => {
      if (spring.current) clearTimeout(spring.current.timer)
    },
    []
  )

  const openMenu = async (x: number, y: number, node: FileNode | null): Promise<void> => {
    const canPaste = (await window.api.pasteboardFiles().catch(() => [])).length > 0
    setMenu({ x, y, node, canPaste })
  }

  const menuItems = (node: FileNode | null, canPaste: boolean): (MenuItemDef | { sep: true })[] => {
    const many = node ? targets(node) : []
    const n = many.length
    const label = (one: string, several: string): string => (n > 1 ? several.replace('#', String(n)) : one)
    const pasteItem = { label: 'Paste', hint: '⌘V', icon: <ClipboardPaste size={13} />, disabled: !canPaste, run: () => void paste(dirFor(node)) }
    if (!node)
      return [
        { label: 'New resume', icon: <FilePlus2 size={13} />, run: () => p.onNewResume('') },
        { label: 'New folder', icon: <FolderPlus size={13} />, run: () => p.onNewFolder('') },
        { sep: true },
        pasteItem,
        { label: 'Show in Finder', icon: <SquareArrowOutUpRight size={13} />, run: () => void window.api.workspaceOp('reveal', '') }
      ]
    const isImport = !node.isDir && /\.(pdf|docx?)$/i.test(node.name)
    return [
      ...(n === 1 && !node.isDir
        ? [
            { label: isImport ? 'Import…' : 'Open', hint: '⌘O', icon: isImport ? <FileInput size={13} /> : <FileText size={13} />, run: () => p.onOpen(node) },
            ...(node.pdf
              ? [
                  { label: 'Open PDF', icon: <SquareArrowOutUpRight size={13} />, run: () => openPdf(node.pdf!) },
                  { label: 'Copy PDF', icon: <Copy size={13} />, run: () => void copy([node.pdf!]) }
                ]
              : []),
            ...(isImport ? [{ label: `Open in ${node.name.toLowerCase().endsWith('.pdf') ? 'Preview' : 'default app'}`, icon: <SquareArrowOutUpRight size={13} />, run: () => void window.api.workspaceOp('open-default', node.path) }] : []),
            { label: 'Quick Look', hint: 'Space', icon: <Eye size={13} />, run: () => p.onLook(node) },
            ...(p.comparable && /\.resume$/i.test(node.name) && node.path !== p.activePath ? [{ label: 'Compare with the open one…', icon: <Columns2 size={13} />, run: () => p.onCompare(node) }] : []),
            { sep: true as const }
          ]
        : []),
      { label: 'New resume', icon: <FilePlus2 size={13} />, run: () => p.onNewResume(dirFor(node)) },
      { label: 'New folder', icon: <FolderPlus size={13} />, run: () => p.onNewFolder(dirFor(node)) },
      { sep: true },
      { label: 'Rename', hint: '↩', icon: <Pencil size={13} />, disabled: n > 1, run: () => setRenaming(node.path) },
      { label: label('Duplicate', 'Duplicate # items'), hint: '⌘D', icon: <CopyPlus size={13} />, run: () => p.onDuplicate(many) },
      { label: label('Copy', 'Copy # items'), hint: '⌘C', icon: <Copy size={13} />, run: () => void copy(many) },
      pasteItem,
      { label: 'Copy path', hint: '⌥⌘C', icon: <Link2 size={13} />, run: () => void navigator.clipboard.writeText(many.map((m) => abs(m.path)).join('\n')).then(() => p.notify('Path copied.')) },
      { label: 'Show in Finder', icon: <SquareArrowOutUpRight size={13} />, run: () => p.onReveal(node) },
      { sep: true },
      { label: label('Move to Trash', 'Move # items to Trash'), hint: '⌘⌫', icon: <Trash2 size={13} />, danger: true, run: () => p.onTrash(many) }
    ]
  }

  if (!p.ws)
    return (
      <Shell>
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-5 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-surface-2 text-fg-muted">
            <FolderOpen size={20} />
          </span>
          <div className="text-[13px] font-medium">Keep your resumes together</div>
          <p className="text-xs leading-relaxed text-fg-muted">Choose a folder for them. What you write is saved there by itself, and listed here.</p>
          <button className="btn btn-outline" onClick={p.onChoose} data-testid="choose-workspace">
            Choose folder…
          </button>
        </div>
      </Shell>
    )

  if (p.ws.missing)
    return (
      <Shell>
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-5 text-center" role="status">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-warning-soft text-warning">
            <FolderOpen size={20} />
          </span>
          <div className="text-[13px] font-medium">{p.ws.blocked ? 'macOS keeps' : 'Can’t find'} “{p.ws.name}”{p.ws.blocked && ' closed'}</div>
          <p className="text-xs leading-relaxed text-fg-muted [overflow-wrap:anywhere]">
            {p.ws.blocked
              ? 'Your files are still in there. Choose the folder again to let Résumière in, or allow it in System Settings → Privacy & Security → Files and Folders.'
              : 'It may be on a drive that isn’t connected, or it was moved. It will come back on its own when the folder is there again.'}
          </p>
          <button className="btn btn-outline" onClick={p.onChoose}>
            {p.ws.blocked ? 'Choose it again…' : 'Choose another folder…'}
          </button>
        </div>
      </Shell>
    )

  return (
    <Shell
      title={
        <button className="group/ws -mx-1.5 flex min-w-0 max-w-full items-center gap-1 rounded-md px-1.5 py-0.5 text-left text-[13px] font-semibold transition-colors hover:bg-surface-3" title={`${p.ws.root}\nClick to choose another folder`} onClick={p.onChoose}>
          <span className="truncate">{p.ws.name}</span>
          <ChevronsUpDown size={11} className="shrink-0 text-fg-faint transition-colors group-hover/ws:text-fg-muted" />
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
      <button
        className={`mx-1.5 mb-1.5 flex h-8 items-center gap-2 rounded-md px-2 text-[12.5px] transition-colors ${p.applicationsOpen ? 'bg-accent-soft font-medium text-accent' : 'text-fg hover:bg-surface-2'}`}
        aria-pressed={p.applicationsOpen}
        title={p.due ? `${p.due} to act on: time to follow up, or closing soon (⇧⌘A)` : 'Where you’ve applied, and what’s next (⇧⌘A)'}
        onClick={p.onApplications}
      >
        <Briefcase size={14} className={p.applicationsOpen ? '' : 'text-fg-muted'} /> Track applications
        {p.due > 0 && (
          <span className="ml-auto min-w-4 rounded-full bg-warning px-1 text-center text-[10px] font-bold leading-4 text-warning-fg" aria-label={`${p.due} to act on`}>
            {p.due}
          </span>
        )}
      </button>
      <div className="px-2.5 pb-2" hidden={!query && countFiles(whole) < FILTER_FROM}>
        <div className="relative">
          <Search size={12} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-fg-faint" />
          <input className="field h-7 py-0 pl-6 pr-7 text-[12px]" aria-label="Filter files" placeholder="Filter files" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => {
              const first = firstFile(tree)
              if (e.key === 'Escape' && query) setQuery('')
              else if (e.key === 'Enter' && query.trim() && first) p.onOpen(first)
              else if (e.key === 'ArrowDown') (first && query.trim() ? rowOf(first.path) : treeRef.current?.querySelector<HTMLElement>('[data-path]'))?.focus()
              else return
              e.preventDefault()
            }} />
          {query && (
            <button className="absolute right-0.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-fg-faint hover:text-fg" onClick={() => setQuery('')} aria-label="Clear filter">
              <X size={12} />
            </button>
          )}
        </div>
      </div>
      <div
        ref={treeRef}
        className={`min-h-0 flex-1 overflow-auto px-1.5 pb-3 transition-colors ${dropTarget === '' ? 'bg-accent-soft/60' : ''}`}
        role="tree"
        aria-multiselectable
        data-testid="file-tree"
        onContextMenu={(e) => {
          e.preventDefault()
          void openMenu(e.clientX, e.clientY, null)
        }}
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) setSelected(null)
        }}
        onKeyDown={(e) => {
          if (cmdKey(e) && e.key.toLowerCase() === 'v') {
            e.preventDefault()
            void paste(dirFor(selectedNode(p.ws!.tree, anchor)))
          }
        }}
      >
        {tree.length === 0 && (
          <div className="flex flex-col items-center gap-2.5 px-3 py-6 text-center text-xs leading-relaxed text-fg-muted">
            {query ? `No file here is called ${quoted(query.trim())}.` : p.writing ? 'Your resume is saved here as soon as you start typing.' : 'This folder has no resumes yet.'}
            {!query && !p.writing && (
              <button className="btn btn-outline" onClick={() => p.onNewResume('')}>
                <FilePlus2 size={13} /> New resume
              </button>
            )}
          </div>
        )}
        <Nodes
          nodes={tree}
          depth={0}
          {...{ expanded, toggle, selection, setSelection, anchor, setAnchor, renaming, setRenaming, finishName, dropTarget, openMenu, forceOpen: !!query, focusPath: focusPath ?? undefined, targets, stepOff, copy, paste, dirFor, startDrag, dragging: !!drag }}
          props={p}
        />
      </div>
      {drag &&
        createPortal(
          <div
            className="pointer-events-none fixed z-50 flex items-center gap-1.5 rounded-md border border-line bg-surface/95 px-2 py-1 text-[12px] shadow-pop backdrop-blur"
            style={{ left: drag.x + 12, top: drag.y + 8 }}
            data-testid="drag-ghost"
          >
            <FileText size={12} className="text-fg-muted" />
            {drag.toOthers ? p.pdfName(drag.items[0]) : drag.items.length === 1 ? drag.items[0].name.replace(/\.resume$/, '') : `${drag.items.length} items`}
            {dropTarget !== null && <span className="text-fg-faint">→ {dropTarget ? dropTarget.split('/').pop() : p.ws!.name}</span>}
          </div>,
          document.body
        )}
      {menu && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          items={menuItems(menu.node, menu.canPaste)}
        />
      )}
    </Shell>
  )
})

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

function Shell({ children, title, actions }: { children: ReactNode; title?: ReactNode; actions?: ReactNode }) {
  return (
    <aside className="flex h-full w-[var(--side,clamp(232px,18vw,280px))] max-w-[max(232px,calc(100vw-656px))] shrink-0 flex-col bg-surface-2 t-colors" aria-label="Files" data-testid="sidebar">
      {/* The window's own buttons and the one that hides this list sit at the left of this row. */}
      <div data-tauri-drag-region className="flex h-[52px] shrink-0 items-center justify-end gap-0.5 pr-2.5">
        {actions}
      </div>
      <div className="flex h-8 shrink-0 items-center px-3.5">{title ?? <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-faint">Files</span>}</div>
      {children}
    </aside>
  )
}

interface NodesProps {
  nodes: FileNode[]
  depth: number
  expanded: Set<string>
  toggle(path: string): void
  selection: Set<string>
  setSelection(s: Set<string>): void
  anchor: string | null
  setAnchor(p: string | null): void
  renaming: string | null
  setRenaming(p: string | null): void
  finishName(node: FileNode, name: string | null, byKey: boolean): void
  dropTarget: string | null
  openMenu(x: number, y: number, node: FileNode | null): Promise<void>
  forceOpen: boolean
  focusPath: string | undefined
  targets(node: FileNode): FileNode[]
  stepOff(items: FileNode[], from: HTMLElement): void
  copy(nodes: FileNode[]): Promise<void>
  paste(dir: string): Promise<void>
  dirFor(node: FileNode | null): string
  startDrag(items: FileNode[], x: number, y: number): void
  dragging: boolean
  props: Props
}

/** Pointer travel before a press becomes a drag, like Finder. */
const DRAG_SLOP = 4

const visibleRows = (from: Element): HTMLElement[] =>
  [...(from.closest('[role="tree"]')?.querySelectorAll<HTMLElement>('[data-path]') ?? [])].filter((el) => !el.closest('[inert]'))

function Nodes(n: NodesProps) {
  const p = n.props
  /** The press that is going on became a drag, so the click at its end isn't one. */
  const dragged = useRef(false)
  /** The focus that comes now leaves the selection alone: a press or ⇧ with an arrow sees to that itself. */
  const keep = useRef(false)
  const many = n.selection.size > 1
  return (
    <ul role={n.depth ? 'group' : 'none'}>
      {n.nodes.map((node) => {
        const open = node.isDir && (n.expanded.has(node.path) || n.forceOpen)
        const active = node.path === p.activePath
        const picked = n.selection.has(node.path)
        const isDoc = /\.(resume|tex)$/i.test(node.name)
        const Icon = node.isDir ? (open ? FolderOpen : Folder) : node.name.endsWith('.tex') ? FileCode2 : isDoc ? FileText : FileInput
        const pickOnly = (path = node.path): void => {
          n.setSelection(new Set([path]))
          n.setAnchor(path)
        }
        /** Everything from the row picked first to this one. */
        const pickTo = (row: HTMLElement): boolean => {
          const paths = visibleRows(row).map((el) => el.dataset.path!)
          const [i, j] = [paths.indexOf(n.anchor ?? node.path), paths.indexOf(row.dataset.path!)].sort((x, y) => x - y)
          if (i >= 0) n.setSelection(new Set(paths.slice(i, j + 1)))
          return i >= 0
        }
        /** Follows the pointer anywhere in the window: a quick pull leaves the row before it moves in it. */
        const press = (e: React.PointerEvent, what: FileNode): void => {
          if (e.button !== 0 || n.renaming === node.path) return
          dragged.current = false
          const from = { x: e.clientX, y: e.clientY }
          const move = (m: PointerEvent): void => {
            if (m.buttons & 1 && Math.hypot(m.clientX - from.x, m.clientY - from.y) < DRAG_SLOP) return
            done()
            if (!(m.buttons & 1)) return
            dragged.current = true
            const items = n.targets(what)
            if (!n.selection.has(node.path)) pickOnly()
            n.startDrag(items, m.clientX, m.clientY)
          }
          const done = (): void => {
            window.removeEventListener('pointermove', move)
            window.removeEventListener('pointerup', done)
            window.removeEventListener('pointercancel', done)
          }
          window.addEventListener('pointermove', move)
          window.addEventListener('pointerup', done)
          window.addEventListener('pointercancel', done)
        }
        return (
          <li key={node.path} role="treeitem" aria-expanded={node.isDir ? open : undefined} aria-selected={picked}>
            <div
              data-path={node.path}
              tabIndex={n.focusPath === node.path ? 0 : -1}
              title={`${node.name}\nModified ${new Date(node.modified * 1000).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}`}
              className={`group flex h-7 cursor-default select-none items-center gap-1.5 rounded-md pr-2 text-[12.5px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent/60 ${
                active ? 'font-medium text-accent' : ''
              } ${picked && many ? 'bg-accent-soft' : active && !many ? 'bg-accent-soft' : picked ? 'bg-surface-3' : 'hover:bg-surface-2'} ${n.dropTarget === node.path ? 'ring-2 ring-accent ring-inset' : ''} ${!node.isDir && !isDoc ? 'text-fg-muted' : ''}`}
              style={{ paddingLeft: 6 + n.depth * 14 }}
              // The app does the dragging. Without the mark, though, WebKit selects the text of every field that the row
              // is dragged across, and carries that along the next time.
              draggable={n.renaming !== node.path}
              onDragStart={(e) => e.preventDefault()}
              onPointerDown={(e) => {
                keep.current = true
                window.setTimeout(() => (keep.current = false))
                press(e, node)
              }}
              onClick={(e) => {
                if (dragged.current) return
                if (cmdKey(e)) {
                  const next = new Set(n.selection)
                  if (next.has(node.path)) next.delete(node.path)
                  else next.add(node.path)
                  n.setSelection(next)
                  n.setAnchor(node.path)
                  return
                }
                if (e.shiftKey && pickTo(e.currentTarget)) return
                pickOnly()
                if (node.isDir) n.toggle(node.path)
                else p.onOpen(node)
              }}
              onFocus={() => !picked && !keep.current && pickOnly()}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return
                const rows = (): HTMLElement[] => visibleRows(e.currentTarget)
                const go = (el: HTMLElement | undefined): void => {
                  if (!el) return
                  e.preventDefault()
                  if (!e.shiftKey || !pickTo(el)) pickOnly(el.dataset.path)
                  keep.current = true
                  el.focus()
                  keep.current = false
                  el.scrollIntoView({ block: 'nearest' })
                }
                const key = e.key.toLowerCase()
                const cmd = cmdKey(e)
                if (e.key === 'F2' || (e.key === 'Enter' && !cmd)) {
                  e.preventDefault()
                  n.setRenaming(node.path)
                } else if ((cmd && (key === 'o' || e.key === 'ArrowDown')) || (e.key === 'Enter' && cmd)) {
                  e.preventDefault()
                  if (node.isDir) n.toggle(node.path)
                  else p.onOpen(node)
                } else if (e.key === ' ') {
                  e.preventDefault()
                  if (node.isDir) n.toggle(node.path)
                  else p.onLook(node)
                } else if (cmd && e.key === 'Backspace') {
                  e.preventDefault()
                  const items = n.targets(node)
                  n.stepOff(items, e.currentTarget)
                  p.onTrash(items)
                } else if (cmd && e.altKey && key === 'c') {
                  e.preventDefault()
                  void navigator.clipboard.writeText(n.targets(node).map((x) => `${p.ws!.root}/${x.path}`).join('\n')).then(() => p.notify('Path copied.'))
                } else if (cmd && key === 'c') {
                  e.preventDefault()
                  void n.copy(n.targets(node))
                } else if (cmd && key === 'v') {
                  e.preventDefault()
                  e.stopPropagation()
                  void n.paste(n.dirFor(node))
                } else if (cmd && key === 'd') {
                  e.preventDefault()
                  p.onDuplicate(n.targets(node))
                } else if (cmd && key === 'a') {
                  e.preventDefault()
                  n.setSelection(new Set(rows().map((el) => el.dataset.path!)))
                } else if (e.key === 'Escape') {
                  n.setSelection(new Set([node.path]))
                } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                  const all = rows()
                  go(all[all.indexOf(e.currentTarget) + (e.key === 'ArrowDown' ? 1 : -1)])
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
                  void n.openMenu(r.left + 24, r.bottom, node)
                }
              }}
              onContextMenu={(e) => {
                e.preventDefault()
                e.stopPropagation()
                if (!picked) pickOnly()
                void n.openMenu(e.clientX, e.clientY, node)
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
                  initial={shownName(node)}
                  onDone={(name, byKey) => n.finishName(node, name, byKey)}
                />
              ) : (
                <span
                  className="truncate"
                  onDoubleClick={(e) => {
                    // Double-click the name to rename it (files and folders).
                    e.stopPropagation()
                    if (node.isDir) n.toggle(node.path)
                    n.setRenaming(node.path)
                  }}
                >
                  {shownName(node)}
                </span>
              )}
              {active && p.dirty && <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-warning" title="Unsaved changes" />}
              {node.pdf && n.renaming !== node.path && (
                <button
                  tabIndex={-1}
                  className={`shrink-0 rounded border border-current/25 px-1 text-[10px] font-semibold leading-4 text-fg-muted hover:border-accent hover:text-accent ${active ? '' : 'hidden group-hover:block group-focus-visible:block'} ${active && p.dirty ? '' : 'ml-auto'}`}
                  title="Open the PDF. Drag it into an email or an upload box."
                  aria-label={`Open the PDF of ${shownName(node)}`}
                  onPointerDown={(e) => {
                    e.stopPropagation()
                    press(e, node.pdf!)
                  }}
                  onClick={(e) => {
                    e.stopPropagation()
                    if (!dragged.current) openPdf(node.pdf!)
                  }}
                >
                  PDF
                </button>
              )}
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

function RenameInput({ initial, onDone }: { initial: string; onDone(name: string | null, byKey: boolean): void }) {
  const ref = useRef<HTMLInputElement>(null)
  const done = useRef(false)
  useEffect(() => {
    const el = ref.current!
    el.focus()
    const dot = initial.lastIndexOf('.')
    el.setSelectionRange(0, dot > 0 ? dot : initial.length)
  }, [initial])
  const finish = (v: string | null, byKey = false): void => {
    if (done.current) return
    done.current = true
    onDone(v, byKey)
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
        if (e.key === 'Enter') finish(e.currentTarget.value.trim() || null, true)
        if (e.key === 'Escape') finish(null, true)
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
  disabled?: boolean
  run(): void
}

function ContextMenu({ x, y, items, onClose }: { x: number; y: number; items: (MenuItemDef | { sep: true })[]; onClose(): void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ x, y })
  const from = useRef(document.activeElement as HTMLElement | null)
  useMenu(true, ref, onClose, undefined, from)
  useEffect(() => {
    const r = ref.current!.getBoundingClientRect()
    setPos({ x: Math.min(x, window.innerWidth - r.width - 8), y: Math.min(y, window.innerHeight - r.height - 8) })
    ref.current!.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')?.focus({ preventScroll: true })
  }, [x, y])
  return createPortal(
    <div ref={ref} role="menu" data-testid="context-menu" className="anim-menu fixed z-50 min-w-48 rounded-xl border border-line bg-surface p-1 shadow-pop" style={{ left: pos.x, top: pos.y, transformOrigin: 'top left' }}>
      {items.map((it, i) =>
        'sep' in it ? (
          <div key={i} className="my-1 h-px bg-line" />
        ) : (
          <button
            key={i}
            role="menuitem"
            disabled={it.disabled}
            className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12.5px] outline-none transition-colors disabled:pointer-events-none disabled:opacity-40 ${it.danger ? 'text-danger hover:bg-danger-soft focus-visible:bg-danger-soft' : 'hover:bg-surface-2 focus-visible:bg-surface-2'}`}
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
  if (/\.docx?$/.test(n)) return 'text-sky-500/80'
  if (n.endsWith('.tex')) return 'text-emerald-500/80'
  return 'text-fg-muted'
}
