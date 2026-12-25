import { aiReady } from '../lib/ai'
import { useMemo, useState } from 'react'
import { Check, Eraser, FileText, ScanText, TriangleAlert } from 'lucide-react'
import type { ImportFile, Settings } from '../../../shared/ipc'
import { AI_PARSE_SYSTEM, aiImport, aiParseSchema, importDrift, parseResumeText } from '../../../shared/resume/importer'
import { fromJsonResume } from '../../../shared/resume/exports'
import { prettyUrl } from '../../../shared/resume/tex'
import type { ResumeData, Section } from '../../../shared/resume/types'
import { Dialog, Spinner } from './ui'

interface Props {
  file: ImportFile
  text: string
  /** The file has no text of its own: this was read off a picture of it. */
  pictured: boolean
  settings: Settings | null
  templates: { id: string; name: string }[]
  onImport(data: ResumeData, template: string): void
  onClose(): void
}

/** A section in a few lines to check against the file: what each thing is, and its dates. */
function rowsOf(s: Section): [string, string][] {
  const short = (list: string[], n: number): [string, string][] => [...list.slice(0, n).map((t): [string, string] => [t, '']), ...(list.length > n ? [[`and ${list.length - n} more`, ''] as [string, string]] : [])]
  if (s.kind === 'entries') return s.items.map((e) => [[e.title, e.subtitle].filter((t) => t.trim()).join(', ') || 'Untitled', e.date || (e.bullets.length ? 'no dates' : '')])
  if (s.kind === 'skills') return short(s.items.map((r) => [r.label, r.value].filter((t) => t.trim()).join(': ')), 4)
  if (s.kind === 'list') return short(s.items.map((l) => l.text), 3)
  return [[s.body, '']]
}

export function ImportDialog({ file, text, pictured, settings, templates, onImport, onClose }: Props) {
  const json = useMemo(() => (file.kind === 'json' ? fromJsonResume(text) : null), [file.kind, text])
  const ruleBased = useMemo(() => json ?? parseResumeText(text, file.kind === 'pdf' || file.kind === 'image'), [json, text, file.kind])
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

  const { basics } = data
  const contact = [basics.email, basics.phone, basics.location, ...basics.links.map((l) => prettyUrl(l.url))].filter(Boolean)
  const missing = [!basics.name && 'name', !basics.email && 'email', !basics.phone && 'phone number'].filter(Boolean)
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
              Hardly any words could be made out in this file ({words}). If it is a photo, take it again in good light, straight from above.
            </div>
          </div>
        ) : (
          <>
            <div className="max-h-[46vh] divide-y divide-line overflow-auto rounded-xl border border-line text-[13px] select-text" data-testid="import-sections" tabIndex={0} role="region" aria-label="What was read">
              <div className="px-4 py-3">
                <div className="text-[15px] font-semibold">{basics.name || 'No name found'}</div>
                {basics.headline && <div className="text-fg-muted">{basics.headline}</div>}
                {contact.length > 0 && <div className="mt-0.5 text-xs leading-relaxed text-fg-muted [overflow-wrap:anywhere]">{contact.join('  ·  ')}</div>}
                {missing.length > 0 && <div className="mt-1 text-xs text-warning">No {missing.join(' or ')} found. You can add {missing.length === 1 ? 'it' : 'them'} after opening.</div>}
              </div>
              {data.sections.map((s) => (
                <div key={s.id} className="flex gap-4 px-4 py-2.5">
                  <h3 className="w-36 shrink-0 text-xs font-medium leading-5 text-fg-muted">{s.title}</h3>
                  <ul className="min-w-0 flex-1 space-y-1 leading-5">
                    {rowsOf(s).map(([main, side], i) => (
                      <li key={i} className="flex gap-3">
                        <span className="min-w-0 flex-1 truncate" title={main}>
                          {main}
                        </span>
                        {side && <span className="shrink-0 text-xs leading-5 text-fg-muted">{side}</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            {pictured && (
              <div className="flex items-center gap-3 rounded-xl bg-warning-soft p-3 text-warning">
                <ScanText size={16} className="shrink-0" />
                <p className="text-xs leading-relaxed">This file is a picture, so the words were read off it. Look over names, numbers and addresses for a misread letter. Job sites can’t read the picture itself; what you open here is real text.</p>
              </div>
            )}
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
                        : `Read on your Mac, without sending it anywhere. You can fix anything that landed in the wrong place after opening${aiOk ? ', or let AI sort it without changing your words' : ''}.`}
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
