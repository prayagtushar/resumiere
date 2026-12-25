import { AiProviders } from './AiProviders'
import { useEffect, useState, type ReactNode } from 'react'
import { Monitor, Moon, Sun } from 'lucide-react'
import type { Settings } from '../../../shared/ipc'
import { useTheme, type ThemePref } from '../lib/theme'
import { Dialog, Segmented, Switch } from './ui'

export function SettingsDialog({ onClose, onSaved }: { onClose(): void; onSaved(s: Settings): void }) {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [theme, setTheme] = useTheme()
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    window.api
      .getSettings()
      .then(setSettings)
      .catch((e) => setLoadError(String(e)))
  }, [])

  const save = async (patch: Partial<Settings>): Promise<void> => {
    setStatus(null)
    try {
      const s = await window.api.setSettings(patch)
      setSettings(s)
      onSaved(s)
      const rejected = (Object.keys(patch) as (keyof Settings)[]).filter((k) => s[k] !== patch[k])
      if (rejected.length) setStatus('That model name was not accepted. Use letters, numbers, spaces and - _ . : / ( ).')
    } catch (e) {
      setStatus(`Could not save: ${e}`)
    }
  }

  return (
    <Dialog
      title="Settings"
      width="max-w-2xl"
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

          <Section title="Saving">
            <Row label="Save automatically" hint="Saves a resume a moment after each edit, and keeps an up-to-date PDF next to it.">
              <Switch label="Save automatically" on={settings.autosave} onChange={(autosave) => save({ autosave })} />
            </Row>
          </Section>

          {settings.canUpdate && (
            <Section title="Updates">
              <Row label="Look for new versions" hint="Asks GitHub once a day. Nothing about you or your resumes is sent.">
                <Switch label="Look for new versions" on={!!settings.checkUpdates} onChange={(checkUpdates) => save({ checkUpdates })} />
              </Row>
            </Section>
          )}

          <Section title="AI" badge="Optional">
            <p className="text-xs leading-relaxed text-fg-muted">
              Powers the pen-icon rewrite help next to text fields, the coach, the deep review, cover letter drafts and import clean-up, through an AI app on this Mac. Nothing is sent until you use one of those, and your email address and phone number are left out. Everything else works fully offline.
            </p>
            <AiProviders settings={settings} save={save} />
            {status && <p key={status} className="anim-rise text-xs text-danger">{status}</p>}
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
