import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { CatalogFont, InstalledFont } from '../../../shared/fonts'
import type { FontChoice } from '../../../shared/resume/types'
import { BUNDLED_FONTS, fontName } from '../../../shared/resume/fonts'
import { previewBundled, previewCatalog, previewInstalled } from '../lib/fontPreview'
import { confirm } from '../lib/confirm'
import { Check, Download, FolderPlus, Search, Trash2, Upload } from 'lucide-react'
import { Dialog, Segmented, Spinner } from './ui'

type Tab = 'bundled' | 'system' | 'mine' | 'google'

interface Props {
  current: FontChoice | null
  /** The user's own name and title, to see them in each font. */
  sample: string
  onUse(font: FontChoice | null): void
  onClose(): void
}

const Sample = createContext('')
const PAGE = 80

export function FontPanel({ current, sample, onUse, onClose }: Props) {
  const [tab, setTab] = useState<Tab>('bundled')
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const [system, setSystem] = useState<string[] | null>(null)
  const [mine, setMine] = useState<InstalledFont[]>([])
  const [catalog, setCatalog] = useState<CatalogFont[] | null>(null)
  const [catalogError, setCatalogError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)

  const refreshMine = () =>
    window.api
      .listFonts()
      .then((m) => alive.current && setMine(m))
      .catch(() => {})
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  const importRef = useRef<(paths?: string[]) => void>(() => undefined)

  useEffect(() => {
    refreshMine()
  }, [])

  useEffect(() => {
    setLimit(PAGE)
    if (tab === 'system' && !system)
      window.api
        .systemFonts()
        .then(setSystem)
        .catch((e) => {
          setSystem([])
          setMessage(`Could not list Mac fonts: ${String(e)}`)
        })
    if (tab === 'google' && !catalog)
      window.api
        .fontCatalog()
        .then(setCatalog)
        .catch(() => setCatalogError('The Google Fonts catalog needs an internet connection the first time. Fonts you download keep working offline.'))
  }, [tab, system, catalog])

  const q = query.trim().toLowerCase()
  const match = (s: string): boolean => !q || s.toLowerCase().includes(q)

  const importFiles = async (paths?: string[]) => {
    let r: Awaited<ReturnType<typeof window.api.importFontsDialog>>
    try {
      r = paths ? await window.api.importFontPaths(paths) : await window.api.importFontsDialog()
    } catch (e) {
      return setMessage(`Could not add fonts: ${String(e)}`)
    }
    if (!r) return
    await refreshMine()
    const names = r.installed.map((f) => f.family).join(', ')
    const skipped = r.skipped.map((s) => `${s.file}: ${s.reason}`).join(' ')
    setMessage([names && `Added ${names}.`, skipped].filter(Boolean).join(' '))
    setTab('mine')
  }

  const install = async (font: CatalogFont) => {
    setBusy(font.id)
    setMessage(null)
    try {
      const f = await window.api.installCatalogFont(font)
      if (!alive.current) return
      await refreshMine()
      onUse({ family: f.family, source: 'custom', dir: f.dir, files: f.files })
    } catch (e) {
      if (alive.current) setMessage(`Could not download ${font.family}: ${String(e)}`)
    } finally {
      setBusy(null)
    }
  }

  importRef.current = importFiles
  useEffect(
    () =>
      window.api.onDropPaths((paths) => {
        setDragging(false)
        const fonts = paths.filter((p) => /\.(ttf|otf|ttc|otc|woff2?)$/i.test(p))
        if (fonts.length) importRef.current(fonts)
        else if (paths.length) setMessage('Drop font files (.ttf, .otf, .ttc, .woff, .woff2) to add them.')
      }),
    []
  )

  const installedDirs = useMemo(() => new Set(mine.map((m) => m.dir)), [mine])
  const isCurrent = (family: string): boolean => current?.family === family

  return (
    <Sample.Provider value={sample}>
    <Dialog
      title="Fonts"
      subtitle={<>Current: <span className="text-fg">{current ? fontName(current.family) : 'Template default'}</span></>}
      onClose={onClose}
      width="max-w-3xl"
      tall
    >
      <div className="flex h-full flex-col" onDragOver={() => setDragging(true)} onDragLeave={() => setDragging(false)}>
        <div className="flex items-center gap-3 border-b border-line px-6 pb-3">
          <Segmented<Tab>
            label="Font source"
            value={tab}
            onChange={setTab}
            options={(
              [
                ['bundled', 'Built-in'],
                ['system', 'On this Mac'],
                ['mine', `My Fonts${mine.length ? ` · ${mine.length}` : ''}`],
                ['google', 'Google Fonts']
              ] as [Tab, string][]
            ).map(([value, label]) => ({ value, label }))}
          />
          <div className="relative ml-auto w-56">
            <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-faint" />
            <input
              className="field h-8 py-0 pl-8"
              placeholder="Search fonts"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setLimit(PAGE)
              }}
            />
          </div>
        </div>

        {message && (
          <div key={message} className="anim-rise border-b border-line bg-warning-soft px-6 py-2 text-xs text-warning select-text">
            {message}
          </div>
        )}

        <div key={tab} className="anim-rise relative min-h-0 flex-1 overflow-auto">
          {dragging && (
            <div className="anim-backdrop pointer-events-none absolute inset-3 z-10 flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-accent bg-accent-soft/90 text-sm font-medium text-accent">
              <Upload size={22} /> Drop font files to add them
            </div>
          )}
          {tab === 'bundled' && (
            <>
              <Hint>Included with the app and always available offline.</Hint>
              <Row
                name="Template default"
                detail="Use the font the template was designed with"
                active={!current}
                onUse={() => onUse(null)}
              />
              {BUNDLED_FONTS.filter((f) => match(f.family)).map((f) => (
                <Row
                  key={f.family}
                  name={f.like ?? f.family}
                  preview={previewBundled(f.files.regular)}
                  detail={f.like ? `${f.family.replace(/ \(.*/, '')}, ${f.category}` : f.category}
                  active={isCurrent(f.family)}
                  onUse={() => onUse({ family: f.family, source: 'bundled', files: f.files })}
                />
              ))}
            </>
          )}

          {tab === 'system' && (
            <>
              <Hint>Fonts installed on this Mac, including ones you installed with Font Book. A resume using these only compiles on Macs that have the same font.</Hint>
              {!system && <Loading />}
              {system
                ?.filter((f) => match(f))
                .slice(0, limit)
                .map((f) => (
                  <Row
                    key={f}
                    name={f}
                    preview={f}
                    detail="installed on this Mac"
                    active={isCurrent(f)}
                    onUse={() => onUse({ family: f, source: 'system' })}
                  />
                ))}
              <More shown={limit} total={system?.filter((f) => match(f)).length ?? 0} onMore={() => setLimit((l) => l + PAGE)} />
            </>
          )}

          {tab === 'mine' && (
            <>
              <div className="flex items-center gap-4 px-6 py-3">
                <span className="text-xs leading-relaxed text-fg-muted">
                  Fonts you added or downloaded. Drop font files (.ttf, .otf, .ttc, .woff, .woff2) anywhere on this window. Collections are split into styles automatically.
                </span>
                <button className="btn btn-outline shrink-0" onClick={() => importFiles()}>
                  <FolderPlus size={14} /> Add Font Files…
                </button>
              </div>
              {mine.length === 0 && (
                <div className="mx-6 mt-2 flex flex-col items-center gap-2 rounded-xl border border-dashed border-line-strong px-6 py-10 text-center text-xs text-fg-muted">
                  <Upload size={20} className="text-fg-faint" />
                  No fonts yet. Drop font files here, or download one from Google Fonts.
                </div>
              )}
              {mine
                .filter((f) => match(f.family))
                .map((f) => (
                  <Row
                    key={f.dir}
                    name={f.family}
                    preview={previewInstalled(f)}
                    detail={`${f.source === 'google' ? 'Google Fonts' : 'Custom'} · ${Object.values(f.files).filter(Boolean).length} styles`}
                    active={isCurrent(f.family)}
                    onUse={() => onUse({ family: f.family, source: 'custom', dir: f.dir, files: f.files })}
                    onRemove={async () => {
                      if (!(await confirm(`Remove ${f.family}?\n\nResumes using it will show an error until you pick another font.`, 'Remove'))) return
                      try {
                        await window.api.removeFont(f.dir)
                      } catch (e) {
                        setMessage(`Could not remove ${f.family}: ${String(e)}`)
                      }
                      refreshMine()
                    }}
                  />
                ))}
            </>
          )}

          {tab === 'google' && (
            <>
              <Hint>
                {catalog ? `${catalog.length.toLocaleString()} families. ` : ''}Downloading needs internet once; the font then works offline and in every resume.
              </Hint>
              {catalogError && <Hint>{catalogError}</Hint>}
              {!catalog && !catalogError && <Loading />}
              {catalog
                ?.filter((f) => match(f.family) || match(f.category))
                .slice(0, limit)
                .map((f) => {
                  const dir = `google-${f.family.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`
                  const installed = installedDirs.has(dir)
                  return (
                    <Row
                      key={f.id}
                      name={f.family}
                      preview={previewCatalog(f)}
                      lazy
                      detail={`${f.category} · ${f.weights.length} weights${f.styles.includes('italic') ? ' · italic' : ''}`}
                      active={isCurrent(f.family)}
                      busy={busy === f.id}
                      disabled={!!busy && !installed}
                      actionLabel={installed ? 'Use' : 'Download & Use'}
                      onUse={() => {
                        const m = mine.find((x) => x.dir === dir)
                        if (m) onUse({ family: m.family, source: 'custom', dir: m.dir, files: m.files })
                        else install(f)
                      }}
                    />
                  )
                })}
              <More
                shown={limit}
                total={catalog?.filter((f) => match(f.family) || match(f.category)).length ?? 0}
                onMore={() => setLimit((l) => l + PAGE)}
              />
            </>
          )}
        </div>
      </div>
    </Dialog>
    </Sample.Provider>
  )
}

function Hint({ children }: { children: React.ReactNode }) {
  return <p className="px-6 py-3 text-xs leading-relaxed text-fg-muted">{children}</p>
}

function Loading() {
  return (
    <div className="space-y-px px-6 pt-2">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="py-3" style={{ opacity: 1 - i * 0.14 }}>
          <div className="h-3 w-32 animate-pulse rounded bg-surface-2" />
          <div className="mt-2 h-4 w-80 animate-pulse rounded bg-surface-2" />
        </div>
      ))}
    </div>
  )
}

function More({ shown, total, onMore }: { shown: number; total: number; onMore(): void }) {
  if (shown >= total) return null
  return (
    <div className="p-4 text-center">
      <button className="btn btn-outline mx-auto" onClick={onMore}>
        Show more ({(total - shown).toLocaleString()} left)
      </button>
    </div>
  )
}

interface RowProps {
  name: string
  detail: string
  active: boolean
  onUse(): void
  onRemove?(): void
  preview?: string | Promise<string>
  lazy?: boolean
  busy?: boolean
  disabled?: boolean
  actionLabel?: string
}

function Row({ name, detail, active, onUse, onRemove, preview, lazy, busy, disabled, actionLabel = 'Use' }: RowProps) {
  const [family, setFamily] = useState<string | null>(null)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!preview) return
    let alive = true
    const start = (): void => {
      Promise.resolve(preview)
        .then((f) => alive && setFamily(f))
        .catch(() => undefined)
    }
    if (!lazy) start()
    else {
      const io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect()
          start()
        }
      })
      io.observe(ref.current!)
      return () => {
        alive = false
        io.disconnect()
      }
    }
    return () => {
      alive = false
    }
  }, [preview, lazy])

  return (
    <div
      ref={ref}
      data-font={name}
      className={`group mx-3 flex items-center gap-4 rounded-xl px-3 py-2.5 transition-colors duration-150 ${active ? 'bg-accent-soft' : 'hover:bg-surface-2'}`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="truncate text-[13px] font-medium">{name}</span>
          <span className="shrink-0 text-xs text-fg-faint">{detail}</span>
        </div>
        {preview && (
          <div
            className={`truncate text-lg transition-opacity duration-300 ${family ? 'text-fg-muted opacity-100' : 'text-fg-faint opacity-40'}`}
            style={family ? { fontFamily: `"${family}"` } : undefined}
          >
            {useContext(Sample)}
          </div>
        )}
      </div>
      {onRemove && (
        <button
          className="btn btn-icon opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 hover:!bg-danger-soft hover:!text-danger"
          title={`Remove ${name}`}
          aria-label={`Remove ${name}`}
          onClick={onRemove}
        >
          <Trash2 size={14} />
        </button>
      )}
      <button
        disabled={busy || disabled}
        onClick={onUse}
        className={`btn shrink-0 ${active ? 'btn-primary' : 'btn-outline'} disabled:!opacity-70`}
      >
        {busy ? (
          <>
            <Spinner size={11} /> Downloading
          </>
        ) : active ? (
          <>
            <Check size={13} /> In use
          </>
        ) : (
          <>
            {actionLabel !== 'Use' && <Download size={13} />}
            {actionLabel}
          </>
        )}
      </button>
    </div>
  )
}
