import { aiReady } from '../lib/ai'
import { useMemo, useState } from 'react'
import { Check, Eraser, FileText, TriangleAlert } from 'lucide-react'
import type { ImportFile, Settings } from '../../../shared/ipc'
import { AI_PARSE_SYSTEM, aiImport, aiParseSchema, importDrift, parseResumeText } from '../../../shared/resume/importer'
import { fromJsonResume } from '../../../shared/resume/exports'
import type { ResumeData } from '../../../shared/resume/types'
import { Dialog, Spinner } from './ui'

interface Props {
  file: ImportFile
  text: string
  settings: Settings | null
  templates: { id: string; name: string }[]
  onImport(data: ResumeData, template: string): void
  onClose(): void
}

export function ImportDialog({ file, text, settings, templates, onImport, onClose }: Props) {
  const json = useMemo(() => (file.kind === 'json' ? fromJsonResume(text) : null), [file.kind, text])
  const ruleBased = useMemo(() => json ?? parseResumeText(text, file.kind === 'pdf'), [json, text, file.kind])
  const [data, setData] = useState<ResumeData>(ruleBased)
  const [template, setTemplate] = useState('classic')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [cleaned, setCleaned] = useState(false)
  const drift = useMemo(() => (cleaned ? importDrift(text, data) : null), [cleaned, text, data])
  const lost = useMemo(() => (json || cleaned ? [] : importDrift(text, ruleBased).missing), [json, cleaned, text, ruleBased])
  // One lost word is noise; one lost address isn't. An entry holds a single link.
  const lostLinks = lost.filter((w) => text.toLowerCase().includes(`://${w}`))
  const aiOk = aiReady(settings) && !json

  const entries = data.sections.reduce((n, s) => n + (s.kind === 'entries' ? s.items.length : 0), 0)
  const bullets = data.sections.reduce((n, s) => n + (s.kind === 'entries' ? s.items.reduce((m, e) => m + e.bullets.length, 0) : 0), 0)
  const words = text.split(/\s+/).filter(Boolean).length

  const aiClean = async (): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      const { prompt, read } = aiImport(text, ruleBased.basics)
      setData(read(await window.api.aiJson(AI_PARSE_SYSTEM, prompt, aiParseSchema())))
      setCleaned(true)
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      title="Import resume"
      subtitle={file.name}
      onClose={onClose}
      width="max-w-2xl"
      footer={
        <>
          <label className="flex items-center gap-2 text-xs text-fg-muted">
            Template
            <select className="select h-8 w-40" value={template} onChange={(e) => setTemplate(e.target.value)}>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <button className="btn ml-auto" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" data-testid="import-confirm" disabled={words < 20} onClick={() => onImport(data, template)}>
            Open in editor
          </button>
        </>
      }
    >
      <div className="space-y-4 px-6 pb-5">
        {words < 20 ? (
          <div className="flex gap-2.5 rounded-xl bg-warning-soft p-3 text-[13px] text-warning">
            <TriangleAlert size={16} className="mt-px shrink-0" />
            <div>
              This file has almost no selectable text ({words} words). It may be a scanned image, which neither this app nor an ATS can read.
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-4 gap-2">
              {[
                ['Name', data.basics.name || '—'],
                ['Sections', String(data.sections.length)],
                ['Entries', String(entries)],
                ['Bullets', String(bullets)]
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-surface-2/70 px-3 py-2.5">
                  <div className="text-[11px] text-fg-faint">{k}</div>
                  <div className="truncate text-[14px] font-semibold">{v}</div>
                </div>
              ))}
            </div>
            <div className="rounded-xl border border-line">
              <div className="border-b border-line px-3 py-2 text-[12px] font-semibold text-fg-muted">Recognized</div>
              <ul className="max-h-64 divide-y divide-line overflow-auto text-[13px]" data-testid="import-sections">
                <li className="flex gap-2 px-3 py-2">
                  <span className="w-28 shrink-0 text-fg-muted">Contact</span>
                  <span className="truncate">{[data.basics.email, data.basics.phone, data.basics.location, ...data.basics.links.map((l) => l.url.replace(/^https?:\/\/(www\.)?/, ''))].filter(Boolean).join(' · ') || 'not found'}</span>
                </li>
                {data.sections.map((s) => (
                  <li key={s.id} className="flex gap-2 px-3 py-2">
                    <span className="w-28 shrink-0 truncate text-fg-muted">{s.title}</span>
                    <span className="truncate">
                      {s.kind === 'entries'
                        ? s.items.map((e) => e.title).filter(Boolean).join(' · ') || `${s.items.length} ${s.items.length === 1 ? 'entry' : 'entries'}`
                        : s.kind === 'skills'
                          ? `${s.items.length} skill row${s.items.length === 1 ? '' : 's'}`
                          : s.kind === 'list'
                            ? `${s.items.length} item${s.items.length === 1 ? '' : 's'}`
                            : `${s.body.slice(0, 70)}…`}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex items-center gap-3 rounded-xl bg-bg/60 p-3">
              <FileText size={16} className="shrink-0 text-fg-faint" />
              <p className="flex-1 text-xs leading-relaxed text-fg-muted">
                {drift && !drift.ok
                  ? `AI changed the wording. ${drift.missing.length ? `Left out: ${drift.missing.slice(0, 6).join(', ')}. ` : ''}${drift.added.length ? `Not in your file: ${drift.added.slice(0, 6).join(', ')}.` : ''}`
                  : cleaned
                    ? 'Cleaned up by AI. Every word matches your file; check the layout before you send it anywhere.'
                    : json
                      ? 'Read from a JSON Resume file, field by field.'
                    : lost.length > 5
                      ? `Read offline, but some text didn’t fit anywhere: ${lost.slice(0, 8).join(', ')}${lost.length > 8 ? ` and ${lost.length - 8} more words` : ''}. ${aiOk ? 'AI can sort it, or add it yourself after opening.' : 'Add it yourself after opening.'}`
                      : lostLinks.length
                        ? `Read offline, except ${lostLinks.join(', ')}: each entry keeps one link. Add it to a bullet after opening if you need it.`
                        : 'Read offline from the text in your file. If sections or dates landed in the wrong place, AI can sort them without changing your wording.'}
              </p>
              {drift && !drift.ok && (
                <button
                  className="btn btn-outline shrink-0"
                  onClick={() => {
                    setData(ruleBased)
                    setCleaned(false)
                  }}
                >
                  Use offline version
                </button>
              )}
              {aiOk && !(drift && !drift.ok) && (
                <button className="btn btn-outline shrink-0" disabled={busy || cleaned} onClick={aiClean}>
                  {busy ? <Spinner size={11} /> : cleaned ? <Check size={13} /> : <Eraser size={13} />} {cleaned ? 'Cleaned' : 'Clean up with AI'}
                </button>
              )}
            </div>
            {error && <p className="text-xs text-danger">{error}</p>}
          </>
        )}
      </div>
    </Dialog>
  )
}
