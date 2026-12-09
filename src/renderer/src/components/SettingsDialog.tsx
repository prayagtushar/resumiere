import { useEffect, useState, type ReactNode } from 'react'
import { Check, KeyRound, Monitor, Moon, Sun } from 'lucide-react'
import type { Settings } from '../../../shared/ipc'
import { useTheme, type ThemePref } from '../lib/theme'
import { Dialog, Segmented } from './ui'

export function SettingsDialog({ onClose, onSaved }: { onClose(): void; onSaved(s: Settings): void }) {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [key, setKey] = useState('')
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null)
  const [theme, setTheme] = useTheme()
  const [loadError, setLoadError] = useState<string | null>(null)
  const [models, setModels] = useState<{ id: string; name: string }[]>([])
  useEffect(() => {
    if (settings?.hasApiKey && settings.aiProvider === 'anthropic') window.api.aiModels().then(setModels).catch(() => setModels([]))
  }, [settings?.hasApiKey, settings?.aiProvider])

  useEffect(() => {
    window.api
      .getSettings()
      .then(setSettings)
      .catch((e) => setLoadError(String(e)))
  }, [])

  const save = async (patch: Partial<Settings>): Promise<void> => {
    try {
      const s = await window.api.setSettings(patch)
      setSettings(s)
      onSaved(s)
      const rejected = (Object.keys(patch) as (keyof Settings)[]).filter((k) => s[k] !== patch[k])
      if (rejected.length) setStatus({ ok: false, text: 'That value was not accepted. Ollama must run on this Mac (localhost), and model names can only use letters, numbers, dots, dashes and colons.' })
    } catch (e) {
      setStatus({ ok: false, text: String(e) })
    }
  }

  return (
    <Dialog
      title="Settings"
      onClose={onClose}
      footer={
        <button className="btn btn-primary ml-auto" onClick={onClose}>
          Done
        </button>
      }
    >
      {loadError && <p className="px-6 pb-6 text-xs text-danger">Could not load settings: {loadError}</p>}
      {settings && (
        <div className="space-y-6 px-6 pb-6 pt-1">
          <Section title="Appearance">
            <Row label="Theme" hint="System follows your macOS setting.">
              <Segmented<ThemePref>
                label="Theme"
                value={theme}
                onChange={setTheme}
                options={[
                  { value: 'system', label: <Opt icon={<Monitor size={13} />}>System</Opt> },
                  { value: 'light', label: <Opt icon={<Sun size={13} />}>Light</Opt> },
                  { value: 'dark', label: <Opt icon={<Moon size={13} />}>Dark</Opt> }
                ]}
              />
            </Row>
          </Section>

          <Section title="Preview">
            <Row label="Update the preview" hint="How long to wait after you stop typing.">
              <Segmented<string>
                label="Recompile delay"
                value={String(settings.compileDelayMs)}
                onChange={(v) => save({ compileDelayMs: Number(v) })}
                options={[500, 1000, 1500, 2000].map((ms) => ({ value: String(ms), label: `${ms / 1000}s` }))}
              />
            </Row>
          </Section>

          <Section title="AI" badge="Optional">
            <p className="text-xs leading-relaxed text-fg-muted">
              Used for the ✦ writing help, the deep review and cleaning up imports. Nothing is sent until you click one of those. Everything else works fully offline.
            </p>
            <Row label="Model runs on" hint={settings.aiProvider === 'ollama' ? 'A local model through Ollama: free and private.' : 'The Anthropic API, with your own key.'}>
              <Segmented<'anthropic' | 'ollama'>
                label="AI provider"
                value={settings.aiProvider}
                onChange={(v) => save({ aiProvider: v })}
                options={[
                  { value: 'anthropic', label: 'Anthropic API' },
                  { value: 'ollama', label: 'Ollama (local)' }
                ]}
              />
            </Row>
            {settings.aiProvider === 'ollama' ? (
              <div key="ollama" className="anim-rise grid grid-cols-[1fr_1.4fr] gap-2">
                <label>
                  <span className="label">Model</span>
                  <input key={settings.ollamaModel} className="field" defaultValue={settings.ollamaModel} placeholder="gemma3:4b" onBlur={(e) => e.target.value !== settings.ollamaModel && save({ ollamaModel: e.target.value.trim() })} />
                </label>
                <label>
                  <span className="label">Server (this Mac only)</span>
                  <input key={settings.ollamaUrl} className="field" defaultValue={settings.ollamaUrl} placeholder="http://127.0.0.1:11434" onBlur={(e) => e.target.value !== settings.ollamaUrl && save({ ollamaUrl: e.target.value.trim() })} />
                </label>
                <p className="col-span-2 text-[11.5px] text-fg-faint">
                  Install Ollama, run <code className="text-fg-muted">ollama pull {settings.ollamaModel}</code>, and keep <code className="text-fg-muted">ollama serve</code> running. Larger models give better reviews.
                </p>
                {status && !status.ok && <p className="anim-rise col-span-2 text-xs text-danger">{status.text}</p>}
              </div>
            ) : (
              <div key="anthropic" className="anim-rise space-y-3">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <KeyRound size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-faint" />
                  <input
                    type="password"
                    className="field pl-8"
                    placeholder={settings.hasApiKey ? 'Key saved. Paste a new one to replace it.' : 'sk-ant-…'}
                    value={key}
                    onChange={(e) => setKey(e.target.value)}
                  />
                </div>
                <button
                  className="btn btn-primary h-auto"
                  disabled={!key.trim()}
                  onClick={async () => {
                    try {
                      const s = await window.api.setApiKey(key)
                      setSettings(s)
                      onSaved(s)
                      setKey('')
                      setStatus({ ok: true, text: 'Key saved.' })
                    } catch (e) {
                      setStatus({ ok: false, text: String(e) })
                    }
                  }}
                >
                  Save key
                </button>
                {settings.hasApiKey && (
                  <button
                    className="btn btn-outline h-auto"
                    onClick={async () => {
                      try {
                        const s = await window.api.setApiKey('')
                        setSettings(s)
                        onSaved(s)
                        setStatus({ ok: true, text: 'Key removed.' })
                      } catch (e) {
                        setStatus({ ok: false, text: String(e) })
                      }
                    }}
                  >
                    Remove
                  </button>
                )}
              </div>
              {status && (
                <p key={status.text} className={`anim-rise flex items-center gap-1 text-xs ${status.ok ? 'text-success' : 'text-danger'}`}>
                  {status.ok && <Check size={12} />} {status.text}
                </p>
              )}
              {!status && settings.hasApiKey && (
                <p className="flex items-center gap-1 text-xs text-success">
                  <Check size={12} /> A key is saved.
                </p>
              )}
              <Row label="Model">
                <select className="field w-64" value={settings.aiModel} onChange={(e) => save({ aiModel: e.target.value })}>
                  <option value="">Newest available</option>
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                  {settings.aiModel && !models.some((m) => m.id === settings.aiModel) && <option value={settings.aiModel}>{settings.aiModel}</option>}
                </select>
              </Row>
              </div>
            )}
          </Section>
        </div>
      )}
    </Dialog>
  )
}

function Section({ title, badge, children }: { title: string; badge?: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h3 className="flex items-center gap-2 text-[12px] font-semibold text-fg-muted">
        {title}
        {badge && <span className="rounded-full bg-surface-2 px-1.5 py-px text-[10px] normal-case tracking-normal text-fg-muted">{badge}</span>}
      </h3>
      {children}
    </section>
  )
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-4">
      <div className="min-w-0 flex-1">
        <div className="text-[13px]">{label}</div>
        {hint && <div className="text-xs text-fg-faint">{hint}</div>}
      </div>
      {children}
    </div>
  )
}

function Opt({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      {icon}
      {children}
    </span>
  )
}
