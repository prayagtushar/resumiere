import { createContext, use, useEffect, useMemo, useRef, useState } from 'react'
import type { CatalogFont, InstalledFont } from '../../../shared/fonts'
import type { FontChoice } from '../../../shared/resume/types'
import { BUNDLED_FONTS, findFonts, fontName, STANDS_FOR, USUAL_FONTS } from '../../../shared/resume/fonts'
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

  const searching = !!query.trim()
  // Icons and fonts for other scripts alone are of no use here.
  const letters = useMemo(() => catalog?.filter((f) => f.subsets.includes('latin') && !/^(icons|other)$/.test(f.category)), [catalog])
  const builtIn = findFonts(BUNDLED_FONTS, query, (f) => fontName(f.family), (f) => `${f.family} ${f.category}`)
  const onMac = system && findFonts(system, query, (f) => f)
  const own = findFonts(mine, query, (f) => f.family)
  const online = letters && findFonts(letters, query, (f) => f.family, (f) => f.category)
  const usualOf = <T,>(all: T[], names: string[], name: (f: T) => string): T[] => (searching ? [] : names.flatMap((n) => all.find((f) => name(f) === n) ?? []))
  const none = searching && !{ bundled: builtIn, system: onMac ?? [0], mine: mine.length ? own : [0], google: online ?? [0] }[tab].length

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
              {!searching && (
                <Row
                  name="Template default"
                  detail="Use the font the template was designed with"
                  active={!current}
                  onUse={() => onUse(null)}
                />
              )}
              {builtIn.map((f) => (
                <Row
                  key={f.family}
                  name={f.like ?? f.family}
                  preview={() => previewBundled(f.files.regular)}
                  detail={f.like ? `${f.family.replace(/ \(.*/, '')}, ${f.category}` : f.category}
                  active={isCurrent(f.family)}
                  onUse={() => onUse({ family: f.family, source: 'bundled', files: f.files })}
                />
              ))}
            </>
          )}

          {tab === 'system' && (
            <>
              <Hint>Fonts installed on this Mac. The PDF looks the same everywhere. To change the resume on another Mac, that one needs the font too.</Hint>
              {!onMac && <Loading />}
              {onMac && (
                <Groups
                  usual={usualOf(onMac, USUAL_FONTS.mac, (f) => f)}
                  all={onMac.slice(0, limit)}
                  row={(f) => <Row key={f} name={f} preview={f} active={isCurrent(f)} onUse={() => onUse({ family: f, source: 'system' })} />}
                />
              )}
              <More shown={limit} total={onMac?.length ?? 0} onMore={() => setLimit((l) => l + PAGE)} />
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
              {own.map((f) => (
                <Row
                  key={f.dir}
                  name={f.family}
                  preview={() => previewInstalled(f)}
                  detail={[f.source === 'google' ? 'Google Fonts' : 'added by you', ...lacks(!!f.files.bold, !!f.files.italic)].join(' · ')}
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
                {letters ? `${letters.length.toLocaleString()} families. ` : ''}Downloading needs internet once; the font then works offline and in every resume.
              </Hint>
              {catalogError && <Hint>{catalogError}</Hint>}
              {!catalog && !catalogError && <Loading />}
              {online && (
                <Groups
                  usual={usualOf(online, USUAL_FONTS.google, (f) => f.family)}
                  all={online.slice(0, limit)}
                  row={(f) => {
                    const dir = `google-${f.family.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`
                    const installed = installedDirs.has(dir)
                    const like = STANDS_FOR[f.family]
                    return (
                      <Row
                        key={f.id}
                        name={f.family}
                        preview={() => previewCatalog(f)}
                        detail={[like ? `takes the place of ${like}` : f.category, ...lacks(f.weights.some((w) => w > 500), f.styles.includes('italic'))].join(' · ')}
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
                  }}
                />
              )}
              <More shown={limit} total={online?.length ?? 0} onMore={() => setLimit((l) => l + PAGE)} />
            </>
          )}
          {none && (
            <div className="px-6 py-10 text-center text-[13px] text-fg-muted">
              No font here is called “{query.trim()}”. {tab === 'google' && 'If you have its file, add it under My Fonts.'}
              <div className="mt-3 flex justify-center gap-2">
                {tab !== 'system' && (
                  <button className="btn btn-outline" onClick={() => setTab('system')}>
                    Look on this Mac
                  </button>
                )}
                {tab !== 'google' && (
                  <button className="btn btn-outline" onClick={() => setTab('google')}>
                    Look in Google Fonts
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </Dialog>
    </Sample.Provider>
  )
}

/** What a font can't do that resumes make use of. */
const lacks = (bold: boolean, italic: boolean): string[] => (bold ? (italic ? [] : ['no italic']) : italic ? ['no bold'] : ['no bold, no italic'])

/** The usual ones for a resume under a heading of their own, then all of them. */
function Groups<T>({ usual, all, row }: { usual: T[]; all: T[]; row(font: T): React.ReactNode }) {
  const heading = 'px-6 pt-3 pb-1 text-xs font-semibold'
  if (!usual.length) return all.map(row)
  return (
    <>
      <h3 className={heading}>Often used for resumes</h3>
      <div>{usual.map(row)}</div>
      <h3 className={heading}>All, from A to Z</h3>
      <div>{all.map(row)}</div>
    </>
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
  detail?: string
  active: boolean
  onUse(): void
  onRemove?(): void
  /** What the font is called on this page, or how to get it here. That happens once the row is in sight. */
  preview?: string | (() => Promise<string>)
  busy?: boolean
  disabled?: boolean
  actionLabel?: string
}

function Row({ name, detail, active, onUse, onRemove, preview, busy, disabled, actionLabel = 'Use' }: RowProps) {
  const [family, setFamily] = useState(typeof preview === 'string' ? preview : null)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (typeof preview !== 'function') return
    let alive = true
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return
      io.disconnect()
      preview().then((f) => alive && setFamily(f), () => {})
    })
    io.observe(ref.current!)
    return () => {
      alive = false
      io.disconnect()
    }
    // The name says which font it is; the function is a new one every time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name])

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
            {use(Sample)}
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
