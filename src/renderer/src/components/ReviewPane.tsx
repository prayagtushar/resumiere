import { AskTab, type Edit } from './AskTab'
import { aiLabel, aiOff, aiReady } from '../lib/ai'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  Check,
  GitBranch,
  Info,
  Lightbulb,
  ShieldCheck,
  ClipboardCheck,
  TriangleAlert,
  X
} from 'lucide-react'
import type { GithubSignals, Settings } from '../../../shared/ipc'
import type { Check as ResumeCheck, PdfLayout } from '../../../shared/resume/checks'
import { analyzeAtsText, filledIn, type Filled } from '../../../shared/resume/ats'
import { parseResumeText } from '../../../shared/resume/importer'
import { pdfText } from '../lib/pdfText'
import type { KeywordMatch } from '../../../shared/resume/jd'
import type { NoteKind } from '../../../shared/resume/note'
import type { Tip } from '../../../shared/resume/ownLines'
import { firstSteps, isDraft, offlineScore } from '../../../shared/resume/score'
import { ROLES, normalizeScore, scorePrompt, scoreSchema, type AiScore } from '../../../shared/resume/roles'
import type { JobInfo, ResumeData, ResumeDoc } from '../../../shared/resume/types'
import { JobMatch } from './JobMatch'
import { Mended } from './Mended'
import { Ring, Segmented, Spinner } from './ui'

export type ReviewTab = 'score' | 'ats' | 'job' | 'ask'

interface Props {
  tab: ReviewTab
  onTab(t: ReviewTab): void
  /** How many things there are to fix: the number on the Review step. A dot leads to the tab that lists them. */
  fixes: number
  resume: ResumeDoc | null
  /** For keyword matching. */
  plainResume: string
  /** For the coach and the deep review: with dates and structure. */
  aiResume: string
  layout: PdfLayout | null
  /** The finished page, to read back as a job site does. */
  pdf: Uint8Array | null
  checks: ResumeCheck[]
  /** The model on this Mac still has sentences to look through. */
  reading?: boolean
  job?: JobInfo
  onJobChange?(job: JobInfo): void
  jd: string
  onJdChange(jd: string): void
  onAddSkill?(k: KeywordMatch): void
  onCopyForJob?(link: string): void
  onForms?(): void
  onEmail?(): void
  onChat?(): void
  /** All of the resume, what was set aside too, and the other ones in the folder. */
  data?: ResumeData
  others?: { name: string; doc: ResumeDoc }[]
  onPutIn?(tip: Tip): void
  onSent?(): void
  onInterview?(): void
  onWrite?(kind: NoteKind): void
  onUseAtsLayout?(): void
  atsLayout: boolean
  settings: Settings | null
  onOpenSettings(): void
  docKey?: string
  chatKey?: string
  askSource?: string
  onApplyEdit(edit: Edit): 'applied' | 'missing' | 'ambiguous'
  /** Go to a field in the form (see places.ts). */
  onShow(at: string): void
}

/** What the coach is asked from Job match. */
const TAILOR = 'Tailor my resume to this job post. Say what I already did in their words, and add nothing I haven’t done.'

export function ReviewPane(p: Props) {
  const [visited, setVisited] = useState(() => new Set<ReviewTab>([p.tab]))
  const [ask, setAsk] = useState<{ text: string; n: number } | null>(null)
  if (!visited.has(p.tab)) setVisited(new Set([...visited, p.tab]))
  return (
    <div className="flex h-full flex-col bg-bg t-colors" data-testid="review-pane">
      <div className="flex h-11 shrink-0 items-center border-b border-line bg-surface px-4">
        <Segmented<ReviewTab>
          label="Review"
          value={p.tab}
          onChange={p.onTab}
          options={[
            {
              value: 'score',
              title: 'Your score and what to fix',
              label: (
                <span className="relative">
                  Overview
                  {p.fixes > 0 && p.tab !== 'score' && <span className="absolute -right-2 top-0.5 h-1.5 w-1.5 rounded-full bg-warning" role="img" aria-label={`${p.fixes} to fix`} data-testid="fix-dot" />}
                </span>
              )
            },
            { value: 'job', label: 'Job match', title: 'Compare with a job post (⌘J)' },
            { value: 'ats', label: 'ATS view', title: 'What an applicant tracking system reads' },
            ...(aiOff(p.settings) ? [] : [{ value: 'ask' as const, label: 'Coach', title: 'Ask questions about this resume' }])
          ]}
        />
      </div>
      <div className="min-h-0 flex-1 select-text overflow-auto">
        <div className="mx-auto h-full max-w-2xl px-2">
          {visited.has('score') && (
            <div hidden={p.tab !== 'score'}>
              <Overview {...p} />
            </div>
          )}
          {p.tab === 'ats' && <AtsTab text={p.layout?.text ?? null} pdf={p.pdf} data={p.resume?.data ?? null} onShow={p.onShow} onUseAtsLayout={p.onUseAtsLayout} atsLayout={p.atsLayout} />}
          {visited.has('ask') && (
            <div hidden={p.tab !== 'ask'} className="h-full">
              <AskTab resume={p.askSource ?? p.aiResume} latex={p.askSource !== undefined} jd={p.jd} settings={p.settings} docKey={p.docKey} chatKey={p.chatKey} ask={ask} onOpenSettings={p.onOpenSettings} onApply={p.onApplyEdit} />
            </div>
          )}
          {visited.has('job') && (
            <div hidden={p.tab !== 'job'}>
              <JobMatch key={p.docKey} job={p.job} onJobChange={p.onJobChange} jd={p.jd} onJdChange={p.onJdChange} resume={p.plainResume} onAddSkill={p.onAddSkill} onCopyForJob={p.onCopyForJob} onForms={p.onForms} onEmail={p.onEmail} onChat={p.onChat} data={p.data} others={p.others} onPutIn={p.onPutIn} onSent={p.onSent} onInterview={p.onInterview} onWrite={p.onWrite} onTailor={aiReady(p.settings) ? () => (setAsk({ text: TAILOR, n: (ask?.n ?? 0) + 1 }), p.onTab('ask')) : undefined} ai={aiLabel(p.settings)} a4={p.resume?.page?.paper === 'a4'} />
            </div>
          )}
        </div>
      </div>
    </div>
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
      <h2 className="mb-2 flex items-center gap-2 text-[14px] font-semibold">
        {title}
        {right && <span className="ml-auto font-normal">{right}</span>}
      </h2>
      {children}
    </section>
  )
}

interface Fix {
  key: string
  level: 'warning' | 'tip' | 'info'
  title: string
  detail?: string
  at?: string[]
  gain?: number
  actions?: ResumeCheck['actions']
  lines?: ResumeCheck['lines']
}

function Overview(p: Props) {
  const draft = !!p.resume && isDraft(p.resume)
  const score = useMemo(() => (p.resume && !draft ? offlineScore(p.resume, p.layout) : null), [p.resume, p.layout, draft])
  const fixes = useMemo((): Fix[] => {
    const noContact = p.checks.some((x) => x.id === 'contact')
    const tips = (score?.categories ?? []).flatMap((c) =>
      // Page length is already covered, in more detail, by the layout checks.
      c.key === 'length' && p.checks.some((x) => x.id === 'overflow' || x.id === 'underfill')
        ? []
        : c.tips.filter((t) => !(noContact && /^Add (your email|a phone number)/.test(t))).map((t, i): Fix => ({ key: t, level: 'tip', title: t, at: c.where[t], gain: c.worth ? c.worth[t] : i === 0 && c.max > c.score ? c.max - c.score : undefined }))
    )
    const checks = p.checks
      .filter((c) => !(c.id === 'long-bullets' && tips.some((t) => t.title.includes('240 characters'))))
      .map((c): Fix => ({ key: c.id, level: c.level, title: c.title, detail: c.detail, at: c.at, actions: c.actions, lines: c.lines }))
    return [...checks.filter((c) => c.level === 'warning'), ...tips.sort((a, b) => (b.gain ?? 0) - (a.gain ?? 0)), ...checks.filter((c) => c.level === 'info')]
  }, [score, p.checks])
  const problems = fixes.filter((f) => f.level === 'warning').length

  return (
    <div className="pb-10 pt-2">
      {score && (
        <div className="flex items-center gap-4 px-4 pb-3 pt-4">
          {/* Never green while something must be fixed first. */}
          <Ring value={score.total} className={problems && score.total >= 75 ? 'text-warning' : tone(score.total / 100)} size={72} label={`Resume score ${score.total} of 100`} />
          <div className="min-w-0">
            <div className="text-[17px] font-semibold tracking-tight" data-testid="score-total">
              {score.total < 50 ? 'Let’s build this up' : problems ? `${problems} thing${problems === 1 ? '' : 's'} to fix before you send it` : fixes.length === 0 ? 'Ready to send' : score.total >= 85 ? 'Strong, with a few ideas left' : 'Good start, room to improve'}
            </div>
            <div className="mt-0.5 text-[12.5px] text-fg-muted">{p.reading ? 'Reading your sentences for mistakes…' : 'Checked on your Mac, as you type.'}</div>
          </div>
        </div>
      )}

      {draft && p.resume && <FirstSteps resume={p.resume} onShow={p.onShow} />}

      {!(draft && !fixes.length) && <Section title={draft ? 'Also' : fixes.length ? 'What to do next' : 'Checks'}>
        {fixes.length === 0 ? (
          <div className="panel flex items-center gap-3 px-4 py-3.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-success/15 text-success">
              <ShieldCheck size={18} />
            </span>
            <div>
              <div className="text-[13px] font-medium">Nothing to fix</div>
              <p className="text-xs text-fg-muted">Layout, contact details, your sentences and ATS parsing all look good.</p>
            </div>
          </div>
        ) : (
          <ul className="panel divide-y divide-line outline-none" data-testid="checks-list" tabIndex={-1}>
            {fixes.map((f) => (
              <FixRow key={f.key} fix={f} onShow={p.resume ? p.onShow : undefined} />
            ))}
          </ul>
        )}
      </Section>}

      {score && (
        <Section title="Score">
          <ul className="grid grid-cols-2 gap-x-6 gap-y-3.5">
            {score.categories.map((c) => (
              <li key={c.key} data-category={c.key}>
                <div className="mb-1.5 flex text-[12.5px]">
                  {c.label}
                  <span className="ml-auto tabular-nums text-fg-muted">
                    {c.score}/{c.max}
                  </span>
                </div>
                <Bar value={c.score} max={c.max} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      {!draft && !aiOff(p.settings) && (
        <div className="p-4">
          <AiReview {...p} />
        </div>
      )}
    </div>
  )
}

/** In place of a score while there is too little to score. */
function FirstSteps({ resume, onShow }: { resume: ResumeDoc; onShow(at: string): void }) {
  const steps = firstSteps(resume)
  const done = steps.filter((s) => s.done).length
  const next = steps.find((s) => !s.done)
  return (
    <section className="px-4 pb-1 pt-4" data-testid="first-steps">
      <h2 className="text-[17px] font-semibold tracking-tight">{done === 0 ? 'Five things to start with' : next ? `${done} of ${steps.length} done` : 'The basics are in'}</h2>
      <p className="mb-3 mt-0.5 text-[12.5px] text-fg-muted">{next ? 'Your score appears once there’s a little more to go on.' : 'Add a few more bullets and your score appears here.'}</p>
      <ol className="panel divide-y divide-line">
        {steps.map((s) => (
          <li key={s.label} data-done={s.done} className="flex items-center gap-3 px-4 py-3">
            <span className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full ${s.done ? 'bg-success text-success-fg' : 'border-[1.5px] border-line-strong'}`}>{s.done && <Check size={11} strokeWidth={3} />}</span>
            <span className={`min-w-0 flex-1 text-[13px] ${s.done ? 'text-fg-muted' : ''}`}>
              {s.label}
              {s.done && <span className="sr-only"> (done)</span>}
            </span>
            {!s.done && (
              <button className={`btn -my-0.5 h-6 shrink-0 px-2 text-[12px] ${s === next ? 'btn-primary' : 'btn-outline'}`} onClick={() => onShow(s.at)}>
                {s === next ? 'Start here' : 'Go'}
              </button>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}

function FixRow({ fix: f, onShow }: { fix: Fix; onShow?(at: string): void }) {
  // Several fields can share one problem: each press goes to the next.
  const [n, setN] = useState(0)
  const places = f.at ?? []
  const Icon = f.level === 'warning' ? TriangleAlert : f.level === 'tip' ? Lightbulb : Info
  return (
    <li data-check={f.key} className="flex gap-3 px-4 py-3">
      <Icon size={16} className={`mt-px shrink-0 ${f.level === 'warning' ? 'text-warning' : f.level === 'tip' ? 'text-accent' : 'text-fg-faint'}`} />
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <div className={`text-[13px] leading-snug ${f.level === 'tip' ? '' : 'font-medium'}`}>{f.title}</div>
        {f.detail && <div className="mt-0.5 text-xs leading-relaxed text-fg-muted">{f.detail}</div>}
        {f.lines && <LineFixes lines={f.lines} onShow={onShow} />}
        {f.actions && f.actions.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {f.actions.map((a) => (
              <button key={a.label} className={a.fix ? 'btn btn-outline h-6 px-2 text-[12px]' : 'rounded-md border border-line px-1.5 py-0.5 text-[11.5px] text-fg-muted transition-colors hover:border-accent hover:text-accent'} onClick={(e) => {
                const list = e.currentTarget.closest('ul')
                a.run()
                // The row goes with what it was about; the keyboard stays in the list.
                requestAnimationFrame(() => document.activeElement === document.body && list?.focus())
              }}>
                {a.label}
              </button>
            ))}
          </div>
        )}
      </div>
      {f.gain !== undefined && <span className="mt-px shrink-0 text-[11.5px] tabular-nums text-fg-muted" title="Points this could add to your score">+{f.gain}</span>}
      {onShow && places.length > 0 && (
        <button
          className="btn btn-outline -my-0.5 h-6 shrink-0 px-2 text-[12px]"
          onClick={() => {
            onShow(places[n % places.length])
            setN(n + 1)
          }}
        >
          {places.length > 1 ? `Show ${(n % places.length) + 1} of ${places.length}` : places[0].startsWith('add:') ? 'Add it' : 'Show'}
        </button>
      )}
    </li>
  )
}

const FEW = 4

/** The lines a check is about, each with what would change in it. */
function LineFixes({ lines, onShow }: { lines: NonNullable<Fix['lines']>; onShow?(at: string): void }) {
  const [all, setAll] = useState(false)
  const list = useRef<HTMLUListElement>(null)
  /** The line goes with its mistake; the keyboard stays with the next one. */
  const then = (i: number, run: () => void) => (): void => {
    run()
    requestAnimationFrame(() => {
      const left = list.current?.querySelectorAll<HTMLElement>('[data-fix]')
      if (document.activeElement === document.body) (left?.[Math.min(i, left.length - 1)] ?? document.querySelector<HTMLElement>('[data-testid="checks-list"]'))?.focus()
    })
  }
  return (
    <>
      <ul ref={list} className="@container mt-1.5 space-y-1.5" data-testid="line-fixes">
        {(all ? lines : lines.slice(0, FEW)).map((l, i) => (
          <li key={`${l.at} ${l.word ?? ''} ${l.now}`} className="flex flex-wrap items-start gap-1.5 pb-1.5 @3xs:flex-nowrap @3xs:pb-0">
            <button className="group/line min-w-0 flex-1 basis-full rounded-md text-left text-[12.5px] leading-relaxed @3xs:basis-0" title="Go to this line" onClick={() => onShow?.(l.at)}>
              <span className="group-hover/line:underline">
                <Mended was={l.was} now={l.now} word={l.word} />
              </span>{' '}
              <span className="inline-block max-w-full truncate align-bottom text-[11.5px] text-fg-faint">{l.under}</span>
            </button>
            {l.fix && (
              <button data-fix className="btn btn-outline h-6 shrink-0 px-2 text-[12px]" aria-label={`Fix: ${l.now}`} onClick={then(i, l.fix)}>
                Fix
              </button>
            )}
            <button data-fix={l.fix ? undefined : ''} className="btn btn-icon h-6 w-6 shrink-0 text-fg-muted" title={l.keepLabel ?? 'Leave it as it is'} aria-label={l.keepLabel ?? 'Leave it as it is'} onClick={then(i, l.keep)}>
              <X size={12} />
            </button>
          </li>
        ))}
      </ul>
      {!all && lines.length > FEW && (
        <button className="mt-1.5 text-[12px] text-accent hover:underline" onClick={() => setAll(true)}>
          Show all {lines.length}
        </button>
      )}
    </>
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
  // A nurse has no use for it.
  const codes = role.id !== 'general' || /\bgithub\b/i.test(p.plainResume)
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
    const g = codes ? ghFresh : null
    setBusy(true)
    setError(null)
    try {
      const ghText = g
        ? `Profile ${g.login}: ${g.publicRepos} public repos, ${g.followers} followers, ${g.ownStars} stars on own repos.\nOwn repositories: ${g.topRepos.map((r) => `${r.name} (${r.stars}★, ${r.language || 'n/a'}) ${r.description}`).join('; ') || 'none'}.\nMerged pull requests to other people's repositories: ${g.mergedPrsToOthers}${g.contributions.length ? ` — ${g.contributions.map((c) => `${c.repo} (${c.stars}★, ${c.mergedPrs} PRs)`).join('; ')}` : ''}.`
        : undefined
      const { system, prompt } = scorePrompt(r0, p.aiResume, ghText)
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
    <div className="panel p-4" data-testid="ai-review">
      <div className="flex items-center gap-2">
        <ClipboardCheck size={15} className="text-accent" />
        <div className="text-[13px] font-semibold">Deep review</div>
        {ready && <span className="ml-auto rounded-full bg-surface-2 px-2 py-0.5 text-[10.5px] text-fg-muted">{provider}</span>}
      </div>
      <p className="mt-1 text-xs leading-relaxed text-fg-muted">Scores your resume against a hiring rubric, with evidence for every number and the change that would raise it most.</p>

      {ready && (
      <>
      <label className="mt-3 block">
        <span className="label">Rubric</span>
        <select className="select h-9 w-full" value={roleId} disabled={busy} onChange={(e) => setRoleId(e.target.value)}>
          {ROLES.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
        <span className="mt-1 block text-[11px] text-fg-faint">{role.description}</span>
      </label>

      {codes && (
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
      )}
      </>
      )}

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
          Choose an AI app to use this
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

function AtsTab({ text, pdf, data, onShow, onUseAtsLayout, atsLayout }: { text: string | null; pdf: Uint8Array | null; data: ResumeData | null; onShow(at: string): void; onUseAtsLayout?(): void; atsLayout: boolean }) {
  const report = useMemo(() => (text ? analyzeAtsText(text) : null), [text])
  const [showText, setShowText] = useState(false)
  const [read, setRead] = useState<ResumeData | null>(null)
  useEffect(() => {
    if (!pdf) return
    let on = true
    void pdfText(pdf).then(
      (t) => on && setRead(parseResumeText(t.text)),
      () => {}
    )
    return () => {
      on = false
    }
  }, [pdf])
  const filled = useMemo(() => (read ? filledIn(read, data) : null), [read, data])
  if (!text || !report) return <p className="p-4 text-xs text-fg-muted">This appears once the preview is ready.</p>
  const warnings = report.checks.filter((c) => c.level === 'warning').length
  const short = report.checks.some((c) => c.id === 'ats-no-text')
  const gaps = !short && !!filled?.some((f) => !f.ok)
  return (
    <div className="pb-10 pt-2" data-testid="ats-checks">
      <div className="flex items-center gap-3 px-4 py-4">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${warnings || gaps ? 'bg-warning-soft text-warning' : 'bg-success/15 text-success'}`}>
          {warnings || gaps ? <TriangleAlert size={18} /> : <ShieldCheck size={18} />}
        </span>
        <div>
          <div className="text-[13px] font-semibold">{warnings ? `${warnings} thing${warnings === 1 ? '' : 's'} an ATS may get wrong` : gaps ? 'Job sites can read most of this resume' : 'Job sites can read this resume'}</div>
          <div className="text-xs leading-relaxed text-fg-muted">What an applicant tracking system (ATS) gets when it reads your PDF.</div>
        </div>
      </div>

      {!short && (
        <Section title="What it fills in for you">
          {filled ? (
            <ul className="divide-y divide-line rounded-xl border border-line bg-surface" data-testid="ats-filled">
              {filled.map((f) => (
                <Found key={f.label} {...f} onShow={onShow} />
              ))}
            </ul>
          ) : (
            <p className="text-xs text-fg-muted">Reading your PDF…</p>
          )}
        </Section>
      )}

      {report.checks.length > 0 && (
        <Section title="Problems">
          <div className="space-y-1.5">
            {report.checks.map((c) => (
              <div key={c.id} data-check={c.id} className="flex gap-2.5 rounded-lg border border-line bg-surface px-3 py-2">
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
          <p className="text-xs leading-relaxed text-fg-muted">Single column, standard headings, no icons or color, and a font that software reads without mistakes. Your words stay the same.</p>
          {atsLayout ? (
            <p role="status" className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-success">
              <Check size={13} /> You’re using it.
            </p>
          ) : (
            <button data-testid="use-ats-layout" className="btn btn-primary mt-2.5" onClick={onUseAtsLayout}>
              Switch to ATS-safe layout
            </button>
          )}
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
            <pre data-testid="ats-text" className="max-h-[420px] overflow-auto whitespace-pre-wrap rounded-lg border border-line bg-surface p-3 font-mono text-[11px] leading-relaxed text-fg-muted select-text">
              {text.replace(/\n\f\n/g, '\n\n──── next page ────\n\n')}
            </pre>
          </div>
        </div>
      </Section>
    </div>
  )
}

function Found({ ok, label, lines, onShow }: Filled & { onShow(at: string): void }) {
  const add = (l: Filled['lines'][number]): ReactNode =>
    l.at && (
      <button className="ml-2 text-xs font-medium text-accent hover:underline" aria-label={`Add it: ${label}${l.miss ? `, ${l.main}` : ''}`} onClick={() => onShow(l.at!)}>
        Add it
      </button>
    )
  return (
    <li className="flex gap-2.5 px-3.5 py-2.5 text-[13px]">
      <span role="img" aria-label={ok ? 'Found' : 'Something is missing'} className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${ok ? 'bg-success text-success-fg' : 'bg-warning-soft text-warning'}`}>
        {ok ? <Check size={10} strokeWidth={3} /> : <span className="text-[10px] font-bold">!</span>}
      </span>
      <span className="w-20 shrink-0 text-fg-muted">{label}</span>
      <ul className="min-w-0 flex-1 space-y-2 [overflow-wrap:anywhere]">
        {lines.map((l, i) => (
          <li key={i} className="flex gap-3">
            <div className="min-w-0 flex-1">
              <div>
                {l.main}
                {!l.miss && add(l)}
              </div>
              {l.sub && <div className="text-xs text-fg-muted">{l.sub}</div>}
              {l.miss && (
                <div className="text-xs font-medium text-warning">
                  {l.miss}
                  {add(l)}
                </div>
              )}
            </div>
            {l.date && <span className="shrink-0 pt-px text-xs text-fg-muted tabular">{l.date}</span>}
          </li>
        ))}
      </ul>
    </li>
  )
}
