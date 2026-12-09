import { AskTab, type Edit } from './AskTab'
import { aiLabel, aiReady } from '../lib/ai'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  Check,
  ChevronRight,
  CircleCheck,
  GitBranch,
  Info,
  Lightbulb,
  ShieldCheck,
  MessageSquareText,
  ClipboardCheck,
  Star,
  TriangleAlert,
  X
} from 'lucide-react'
import type { GithubSignals, Settings } from '../../../shared/ipc'
import type { Check as ResumeCheck, PdfLayout } from '../../../shared/resume/checks'
import { analyzeAtsText } from '../../../shared/resume/ats'
import type { KeywordMatch } from '../../../shared/resume/jd'
import { offlineScore } from '../../../shared/resume/score'
import { ROLES, normalizeScore, scorePrompt, scoreSchema, type AiScore } from '../../../shared/resume/roles'
import type { ResumeDoc } from '../../../shared/resume/types'
import { JobMatch } from './JobMatch'
import { Ring, Segmented, Spinner } from './ui'

export type ReviewTab = 'score' | 'checks' | 'ats' | 'job' | 'ask'

interface Props {
  tab: ReviewTab
  onTab(t: ReviewTab): void
  onClose(): void
  resume: ResumeDoc | null
  plainResume: string
  layout: PdfLayout | null
  checks: ResumeCheck[]
  jd: string
  onJdChange(jd: string): void
  onAddSkill?(k: KeywordMatch): void
  onUseAtsLayout?(): void
  atsLayout: boolean
  settings: Settings | null
  onOpenSettings(): void
  docKey?: string
  chatKey?: string
  askSource?: string
  onApplyEdit(edit: Edit): 'applied' | 'missing' | 'ambiguous'
}

export function Inspector(p: Props) {
  const warnings = p.checks.filter((c) => c.level === 'warning').length
  const [visited, setVisited] = useState(() => new Set<ReviewTab>([p.tab]))
  if (!visited.has(p.tab)) setVisited(new Set([...visited, p.tab]))
  return (
    <aside className="anim-panel flex h-full w-[380px] shrink-0 flex-col border-l border-line bg-surface t-colors" aria-label="Review" data-testid="inspector">
      <div className="flex items-center gap-2 px-3 pb-2 pt-3">
        <Segmented<ReviewTab>
          label="Review"
          value={p.tab}
          onChange={p.onTab}
          options={[
            { value: 'score', label: 'Score' },
            {
              value: 'checks',
              label: (
                <span className="flex items-center gap-1">
                  Checks
                  {warnings > 0 && <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-warning px-1 text-[10px] font-bold text-warning-fg">{warnings}</span>}
                </span>
              )
            },
            { value: 'ats', label: 'ATS' },
            { value: 'job', label: 'Job' },
            { value: 'ask', label: <span className="flex items-center gap-1"><MessageSquareText size={11} />Ask</span> }
          ]}
        />
        <button className="btn btn-icon ml-auto" onClick={p.onClose} title="Close (⌘R)" aria-label="Close review panel">
          <X size={15} />
        </button>
      </div>
      <div className="min-h-0 flex-1 select-text overflow-auto border-t border-line">
        {visited.has('score') && (
          <div hidden={p.tab !== 'score'} className="anim-rise">
            <ScoreTab {...p} />
          </div>
        )}
        {p.tab === 'checks' && (
          <div className="anim-rise">
            <ChecksTab checks={p.checks} />
          </div>
        )}
        {p.tab === 'ats' && (
          <div className="anim-rise">
            <AtsTab text={p.layout?.text ?? null} onUseAtsLayout={p.onUseAtsLayout} atsLayout={p.atsLayout} />
          </div>
        )}
        {visited.has('ask') && (
          <div hidden={p.tab !== 'ask'} className="anim-rise h-full">
            <AskTab resume={p.askSource ?? p.plainResume} latex={p.askSource !== undefined} jd={p.jd} settings={p.settings} docKey={p.docKey} chatKey={p.chatKey} onOpenSettings={p.onOpenSettings} onApply={p.onApplyEdit} />
          </div>
        )}
        {visited.has('job') && (
          <div hidden={p.tab !== 'job'} className="anim-rise">
            <JobMatch jd={p.jd} onJdChange={p.onJdChange} resume={p.plainResume} onAddSkill={p.onAddSkill} />
          </div>
        )}
      </div>
    </aside>
  )
}

const tone = (frac: number): string => (frac >= 0.75 ? 'text-success' : frac >= 0.5 ? 'text-warning' : 'text-danger')
const barTone = (frac: number): string => (frac >= 0.75 ? 'bg-success' : frac >= 0.5 ? 'bg-warning' : 'bg-danger')

function Bar({ value, max }: { value: number; max: number }) {
  const frac = max ? value / max : 0
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-3">
      <div className={`h-full rounded-full ${barTone(frac)}`} style={{ width: `${frac * 100}%`, transition: 'width 500ms cubic-bezier(0.2,0.8,0.2,1)' }} />
    </div>
  )
}

function Section({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="px-4 py-3.5">
      <h3 className="mb-2 flex items-center gap-2 text-[12px] font-semibold text-fg-muted">
        {title}
        {right && <span className="ml-auto normal-case tracking-normal">{right}</span>}
      </h3>
      {children}
    </section>
  )
}

function ScoreTab(p: Props) {
  const score = useMemo(() => (p.resume ? offlineScore(p.resume, p.layout) : null), [p.resume, p.layout])
  const [open, setOpen] = useState<string | null>(null)

  if (!score)
    return (
      <div className="space-y-4 p-4">
        <p className="text-xs leading-relaxed text-fg-muted">The instant score reads the form data. In LaTeX mode, the AI review below still works on your text.</p>
        <AiReview {...p} />
      </div>
    )

  const lowest = [...score.categories].sort((a, b) => a.score / a.max - b.score / b.max)[0]
  return (
    <div className="divide-y divide-line">
      <div className="flex items-center gap-4 px-4 py-4">
        <Ring value={score.total} className={tone(score.total / 100)} size={68} label={`Resume score ${score.total} of 100`} />
        <div className="min-w-0">
          <div className="text-[15px] font-semibold" data-testid="score-total">
            {score.total}
            <span className="text-fg-faint"> / 100</span>
          </div>
          <div className="mt-0.5 text-xs leading-relaxed text-fg-muted">
            {score.total >= 85 ? 'Strong. Polish the details below.' : `Biggest gain: ${lowest.label.toLowerCase()}.`} Instant and offline; updates as you type.
          </div>
        </div>
      </div>

      <Section title="Breakdown">
        <ul className="-mx-2 space-y-0.5">
          {score.categories.map((c) => {
            const expanded = open === c.key
            return (
              <li key={c.key} data-category={c.key}>
                <button className="w-full rounded-lg px-2 py-2 text-left transition-colors hover:bg-surface-2" onClick={() => setOpen(expanded ? null : c.key)} aria-expanded={expanded}>
                  <div className="mb-1.5 flex items-center gap-2 text-[13px]">
                    <ChevronRight size={13} className={`text-fg-faint transition-transform duration-200 ${expanded ? 'rotate-90' : ''}`} />
                    {c.label}
                    <span className="ml-auto tabular-nums text-fg-muted">
                      {c.score}/{c.max}
                    </span>
                  </div>
                  <div className="pl-5">
                    <Bar value={c.score} max={c.max} />
                  </div>
                </button>
                <div className="collapsible" data-open={expanded} inert={!expanded}>
                  <div>
                    <ul className="space-y-1.5 pb-2 pl-7 pr-2 pt-0.5">
                      {c.tips.length === 0 && (
                        <li className="flex gap-1.5 text-xs text-success">
                          <CircleCheck size={13} className="mt-px shrink-0" /> Nothing to fix here.
                        </li>
                      )}
                      {c.tips.map((t) => (
                        <li key={t} className="flex gap-1.5 text-xs leading-relaxed text-fg-muted">
                          <Lightbulb size={13} className="mt-px shrink-0 text-warning" /> {t}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      </Section>

      {score.signals.length > 0 && (
        <Section title="Bonus signals found">
          <div className="flex flex-wrap gap-1.5">
            {score.signals.map((s) => (
              <span key={s.label} className="inline-flex items-center gap-1 rounded-full bg-success/12 px-2.5 py-1 text-xs text-success">
                <Star size={11} /> {s.label}
              </span>
            ))}
          </div>
        </Section>
      )}

      <div className="p-4">
        <AiReview {...p} />
      </div>
    </div>
  )
}

function githubUser(text: string): string {
  return text.match(/github\.com\/([A-Za-z0-9-]{1,39})(?![\w-])/i)?.[1] ?? ''
}

function AiReview(p: Props) {
  const [roleId, setRoleId] = useState(ROLES[0].id)
  const role = ROLES.find((r) => r.id === roleId)!
  const [user, setUser] = useState(() => githubUser(p.plainResume))
  const [gh, setGh] = useState<GithubSignals | null>(null)
  const [ghBusy, setGhBusy] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<(ReturnType<typeof normalizeScore> & { roleId: string }) | null>(null)
  const runId = useRef(0)
  const request = useRef<string | null>(null)
  const stop = (): void => {
    runId.current++
    setBusy(false)
    if (request.current) void window.api.agentCancel(request.current).catch(() => {})
    request.current = null
  }
  useEffect(() => stop, [])
  useEffect(() => {
    stop()
    setResult(null)
    setGh(null)
    setBusy(false)
    setError(null)
    setUser(githubUser(p.plainResume))
  }, [p.docKey])
  const ghFresh = gh && gh.login.toLowerCase() === user.trim().toLowerCase() ? gh : null
  const shownRole = ROLES.find((r) => r.id === result?.roleId) ?? role

  const provider = aiLabel(p.settings)
  const ready = aiReady(p.settings)

  const fetchGithub = async (): Promise<void> => {
    setGhBusy(true)
    setError(null)
    try {
      setGh(await window.api.githubSignals(user))
    } catch (e) {
      setError(String(e))
    } finally {
      setGhBusy(false)
    }
  }

  const run = async (): Promise<void> => {
    const id = ++runId.current
    const rid = crypto.randomUUID()
    request.current = rid
    const r0 = role
    const g = ghFresh
    setBusy(true)
    setError(null)
    try {
      const ghText = g
        ? `Profile ${g.login}: ${g.publicRepos} public repos, ${g.followers} followers, ${g.ownStars} stars on own repos.\nOwn repositories: ${g.topRepos.map((r) => `${r.name} (${r.stars}★, ${r.language || 'n/a'}) ${r.description}`).join('; ') || 'none'}.\nMerged pull requests to other people's repositories: ${g.mergedPrsToOthers}${g.contributions.length ? ` — ${g.contributions.map((c) => `${c.repo} (${c.stars}★, ${c.mergedPrs} PRs)`).join('; ')}` : ''}.`
        : undefined
      const { system, prompt } = scorePrompt(r0, p.plainResume, ghText)
      const scored = normalizeScore(r0, await window.api.aiJson<AiScore>(system, prompt, scoreSchema(), rid))
      if (id === runId.current) setResult({ ...scored, roleId: r0.id })
    } catch (e) {
      if (id === runId.current) setError(String(e))
    } finally {
      if (id === runId.current) {
        setBusy(false)
        request.current = null
      }
    }
  }

  return (
    <div className="rounded-xl border border-line bg-bg/50 p-3.5" data-testid="ai-review">
      <div className="flex items-center gap-2">
        <ClipboardCheck size={15} className="text-accent" />
        <div className="text-[13px] font-semibold">Deep review</div>
        <span className="ml-auto rounded-full bg-surface-2 px-2 py-0.5 text-[10.5px] text-fg-muted">{provider}</span>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-fg-muted">Scores your resume against a hiring rubric, with evidence for every number and the change that would raise it most.</p>

      <label className="mt-3 block">
        <span className="label">Rubric</span>
        <select className="field" value={roleId} disabled={busy} onChange={(e) => setRoleId(e.target.value)}>
          {ROLES.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
        <span className="mt-1 block text-[11px] text-fg-faint">{role.description}</span>
      </label>

      <div className="mt-3">
        <span className="label">GitHub (optional, public data only)</span>
        <div className="flex gap-1.5">
          <div className="relative flex-1">
            <GitBranch size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-faint" />
            <input className="field h-8 py-0 pl-7" placeholder="username" value={user} onChange={(e) => setUser(e.target.value)} />
          </div>
          <button className="btn btn-outline h-8 shrink-0" disabled={!user.trim() || ghBusy} onClick={fetchGithub}>
            {ghBusy ? <Spinner size={11} /> : ghFresh ? <Check size={13} /> : null} {ghFresh ? 'Fetched' : 'Fetch'}
          </button>
        </div>
        {ghFresh && (
          <div className="anim-rise mt-1.5 text-[11.5px] text-fg-muted">
            {ghFresh.publicRepos} repos · {ghFresh.ownStars}★ on own repos · {ghFresh.mergedPrsToOthers} merged PRs to other projects
          </div>
        )}
      </div>

      {ready ? (
        <button className={`btn mt-3 w-full justify-center ${busy ? 'btn-outline' : 'btn-primary'}`} onClick={busy ? stop : run} data-testid="run-ai-review">
          {busy ? (
            <>
              <Spinner size={12} /> Reviewing… <span className="text-fg-faint">Stop</span>
            </>
          ) : result ? (
            'Review again'
          ) : (
            'Run deep review'
          )}
        </button>
      ) : (
        <button className="btn btn-outline mt-3 w-full justify-center" onClick={p.onOpenSettings}>
          Set up AI in Settings
        </button>
      )}
      {error && <p className="anim-rise mt-2 text-xs text-danger">{error}</p>}

      {result && (
        <div className="anim-rise mt-4 space-y-3" data-testid="ai-result">
          <div className="flex items-center gap-3">
            <Ring value={result.total} max={result.max + shownRole.bonusMax} className={tone(result.total / result.max)} size={52} />
            <div>
              <div className="text-[13px] font-semibold">
                {result.total} <span className="text-fg-faint">/ {result.max}</span>
                {result.bonuses.length > 0 && <span className="ml-1 text-[11px] font-normal text-success">incl. bonuses</span>}
              </div>
              <p className="text-xs leading-relaxed text-fg-muted">{result.summary}</p>
              {shownRole.id !== roleId && <p className="mt-0.5 text-[11px] text-fg-faint">Scored with the {shownRole.name} rubric. Review again to use the new one.</p>}
            </div>
          </div>
          {result.topFixes.length > 0 && (
            <div className="rounded-lg bg-accent-soft p-2.5">
              <div className="mb-1 text-[12px] font-semibold text-accent">Top fixes</div>
              <ol className="list-decimal space-y-1 pl-4 text-xs leading-relaxed">
                {result.topFixes.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ol>
            </div>
          )}
          {result.categories.map((c) => {
            const meta = shownRole.categories.find((x) => x.key === c.key)
            if (!meta) return null
            return (
              <div key={c.key}>
                <div className="mb-1 flex text-[12.5px]">
                  {meta.label}
                  <span className="ml-auto tabular-nums text-fg-muted">
                    {c.score}/{meta.max}
                  </span>
                </div>
                <Bar value={c.score} max={meta.max} />
                {c.evidence && <p className="mt-1 text-[11.5px] leading-relaxed text-fg-muted">{c.evidence}</p>}
                {c.improve && (
                  <p className="mt-0.5 flex gap-1 text-[11.5px] leading-relaxed">
                    <Lightbulb size={12} className="mt-0.5 shrink-0 text-warning" /> {c.improve}
                  </p>
                )}
              </div>
            )
          })}
          {(result.bonuses.length > 0 || result.deductions.length > 0) && (
            <ul className="space-y-1 text-xs">
              {result.bonuses.map((b) => (
                <li key={b.label} className="flex gap-2">
                  <span className="w-8 shrink-0 font-medium text-success">+{b.points}</span>
                  {b.label}
                </li>
              ))}
              {result.deductions.map((d) => (
                <li key={d.label} className="flex gap-2">
                  <span className="w-8 shrink-0 font-medium text-danger">{d.points}</span>
                  <span>
                    {d.label}
                    {d.reason && <span className="text-fg-muted"> · {d.reason}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

function ChecksTab({ checks }: { checks: ResumeCheck[] }) {
  if (!checks.length)
    return (
      <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-success/15 text-success">
          <ShieldCheck size={20} />
        </span>
        <div className="text-[13px] font-medium">All checks pass</div>
        <p className="text-xs text-fg-muted">Layout, contact details, ATS parsing and sample text all look good.</p>
      </div>
    )
  return (
    <ul className="space-y-1.5 p-3" data-testid="checks-list">
      {checks.map((c) => (
        <li key={c.id} data-check={c.id} className="flex gap-2.5 rounded-lg bg-surface-2/60 px-3 py-2.5">
          {c.level === 'warning' ? <TriangleAlert size={15} className="mt-px shrink-0 text-warning" /> : <Info size={15} className="mt-px shrink-0 text-fg-faint" />}
          <div>
            <div className="text-[13px] font-medium">{c.title}</div>
            {c.detail && <div className="mt-0.5 text-xs leading-relaxed text-fg-muted">{c.detail}</div>}
            {c.actions && c.actions.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {c.actions.map((a) => (
                  <button key={a.label} className="rounded-md border border-line px-1.5 py-0.5 text-[11px] text-fg-muted transition-colors hover:border-accent hover:text-accent" onClick={a.run}>
                    {a.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}

function AtsTab({ text, onUseAtsLayout, atsLayout }: { text: string | null; onUseAtsLayout?(): void; atsLayout: boolean }) {
  const report = useMemo(() => (text ? analyzeAtsText(text) : null), [text])
  const [showText, setShowText] = useState(false)
  if (!text || !report) return <p className="p-4 text-xs text-fg-muted">The parser view appears once the preview has compiled.</p>
  const warnings = report.checks.filter((c) => c.level === 'warning').length
  return (
    <div className="divide-y divide-line" data-testid="ats-checks">
      <div className="flex items-center gap-3 px-4 py-4">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${warnings ? 'bg-warning-soft text-warning' : 'bg-success/15 text-success'}`}>
          {warnings ? <TriangleAlert size={18} /> : <ShieldCheck size={18} />}
        </span>
        <div>
          <div className="text-[13px] font-semibold">{warnings ? `${warnings} parsing problem${warnings === 1 ? '' : 's'}` : 'Parses cleanly'}</div>
          <div className="text-xs leading-relaxed text-fg-muted">What an applicant tracking system reads from your PDF, the way HackerRank’s hiring agent reads it.</div>
        </div>
      </div>

      <Section title="What a parser finds">
        <ul className="space-y-0.5">
          <Found ok={!!report.email} label="Email" value={report.email ?? 'not found'} />
          <Found ok={!!report.phone} label="Phone" value={report.phone ?? 'not recognized'} />
          {['Experience', 'Education', 'Skills'].map((h) => (
            <Found key={h} ok={report.headings.includes(h)} label={`${h} heading`} value={report.headings.includes(h) ? 'found' : 'missing'} />
          ))}
        </ul>
      </Section>

      {report.checks.length > 0 && (
        <Section title="Problems">
          <div className="space-y-1.5">
            {report.checks.map((c) => (
              <div key={c.id} data-check={c.id} className="flex gap-2.5 rounded-lg bg-surface-2/60 px-3 py-2">
                {c.level === 'warning' ? <TriangleAlert size={15} className="mt-px shrink-0 text-warning" /> : <Info size={15} className="mt-px shrink-0 text-fg-faint" />}
                <div>
                  <div className="text-[13px] font-medium">{c.title}</div>
                  {c.detail && <div className="mt-0.5 text-xs leading-relaxed text-fg-muted">{c.detail}</div>}
                </div>
              </div>
            ))}
          </div>
        </Section>
      )}

      {onUseAtsLayout && (
        <Section title="ATS-safe layout">
          <p className="text-xs leading-relaxed text-fg-muted">Single column, standard headings, no icons or colour, and a font whose text extracts as plain ASCII. Your content stays the same.</p>
          <button data-testid="use-ats-layout" className="btn btn-primary mt-2.5" disabled={atsLayout} onClick={onUseAtsLayout}>
            {atsLayout ? (
              <>
                <Check size={13} /> Using the ATS-safe layout
              </>
            ) : (
              'Switch to ATS-safe layout'
            )}
          </button>
        </Section>
      )}

      <Section
        title="Extracted text"
        right={
          <button className="text-[11.5px] font-medium text-accent hover:underline" onClick={() => setShowText(!showText)}>
            {showText ? 'Hide' : 'Show'}
          </button>
        }
      >
        <div className="collapsible" data-open={showText} inert={!showText}>
          <div>
            <pre data-testid="ats-text" className="max-h-[420px] overflow-auto whitespace-pre-wrap rounded-lg bg-bg p-3 font-mono text-[11px] leading-relaxed text-fg-muted select-text">
              {text.replace(/\n\f\n/g, '\n\n──── next page ────\n\n')}
            </pre>
          </div>
        </div>
      </Section>
    </div>
  )
}

function Found({ ok, label, value }: { ok: boolean; label: string; value: string }) {
  return (
    <li className="flex items-center gap-2.5 py-1 text-[13px]">
      <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${ok ? 'bg-success text-success-fg' : 'bg-warning-soft text-warning'}`}>
        {ok ? <Check size={10} strokeWidth={3} /> : <span className="text-[10px] font-bold">!</span>}
      </span>
      <span className="w-36 shrink-0 text-fg-muted">{label}</span>
      <span className="truncate font-mono text-[11.5px]">{value}</span>
    </li>
  )
}
