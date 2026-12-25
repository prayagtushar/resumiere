import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowUpRight, Braces, Check, CodeXml, LogIn, Orbit, RefreshCw, SquareTerminal, Zap } from 'lucide-react'
import type { AgentId, AgentStatus, AiProvider, Settings } from '../../../shared/ipc'
import { AGENT_NAMES, AGENT_ORDER, AGENT_PLANS, isAgent } from '../lib/ai'
import { Spinner } from './ui'

const MODELS: Record<AgentId, { value: string; label: string }[]> = {
  'claude-code': [
    { value: '', label: 'Plan default' },
    { value: 'haiku', label: 'Haiku · fastest' },
    { value: 'sonnet', label: 'Sonnet · balanced' },
    { value: 'opus', label: 'Opus · best' }
  ],
  codex: [{ value: '', label: 'Codex default' }],
  antigravity: [
    { value: '', label: 'Hydrogen Medium' },
    { value: 'Gemini 4 Hydrogen (Low)', label: 'Hydrogen Low · fastest' },
    { value: 'Gemini 4 Hydrogen (High)', label: 'Hydrogen High · best' }
  ],
  opencode: [{ value: '', label: 'OpenCode default' }]
}

const ICONS: Record<AgentId, ReactNode> = {
  'claude-code': <SquareTerminal size={16} />,
  codex: <Braces size={16} />,
  antigravity: <Orbit size={16} />,
  opencode: <CodeXml size={16} />
}

type Found = Partial<Record<AgentId, AgentStatus>>
let cache: Found = {}
let forceScan = false

/** Each agent reports as soon as it answers: a signed-out one can take seconds. */
function useAgents(): { agents: Found; refresh(): void; scanning: boolean } {
  const [agents, setAgents] = useState(cache)
  const [scanning, setScanning] = useState(false)
  const busy = useRef(false)
  const refresh = useCallback(() => {
    if (busy.current) return
    busy.current = true
    setScanning(true)
    void Promise.allSettled(
      AGENT_ORDER.map((id) =>
        window.api.detectAgent(id).then((a) => {
          cache = { ...cache, [id]: a }
          setAgents(cache)
        })
      )
    ).then(() => {
      busy.current = false
      setScanning(false)
    })
  }, [])
  useEffect(() => {
    refresh()
    let last = Date.now()
    const onFocus = (): void => {
      if (!forceScan && Date.now() - last < 20000) return
      forceScan = false
      last = Date.now()
      refresh()
    }
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [refresh])
  return { agents, refresh, scanning }
}

interface Props {
  settings: Settings
  save(patch: Partial<Settings>): Promise<void>
}

export function AiProviders({ settings, save }: Props) {
  const { agents, refresh, scanning } = useAgents()
  const [test, setTest] = useState<{ busy: boolean; text?: string; ok?: boolean }>({ busy: false })
  const testRun = useRef(0)
  const pick = (p: AiProvider): void => {
    testRun.current++
    setTest({ busy: false })
    if (p !== settings.aiProvider) void save({ aiProvider: p })
  }

  const runTest = async (): Promise<void> => {
    const run = ++testRun.current
    setTest({ busy: true })
    const t0 = performance.now()
    try {
      const r = await window.api.aiJson<{ reply: string }>(
        'You are a connection test.',
        'Reply with reply set to "ready".',
        {
          type: 'object',
          properties: { reply: { type: 'string' } },
          required: ['reply']
        }
      )
      const s = ((performance.now() - t0) / 1000).toFixed(1)
      if (run !== testRun.current) return
      setTest({
        busy: false,
        ok: true,
        text: `Connected. Answered “${String(r.reply).slice(0, 40)}” in ${s}s.`
      })
    } catch (e) {
      if (run === testRun.current) setTest({ busy: false, ok: false, text: String(e) })
    }
  }

  const current = isAgent(settings.aiProvider) ? agents[settings.aiProvider] : undefined

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <div className="text-[13px]">AI apps on this Mac</div>
          <div className="text-xs text-fg-faint">Each works with a plan or account you may already have. No API key needed.</div>
        </div>
        <button
          className="btn btn-icon h-7 w-7"
          onClick={refresh}
          title="Look again"
          aria-label="Look for AI apps again"
          disabled={scanning}
        >
          <RefreshCw size={13} className={scanning ? 'anim-spin' : ''} />
        </button>
      </div>

      <div className="grid grid-cols-4 gap-2" role={AGENT_ORDER.every((id) => agents[id] && !agents[id].installed) ? 'group' : 'radiogroup'} aria-label="AI app">
        {AGENT_ORDER.map((id) => (
          <AgentCard
            key={id}
            id={id}
            agent={agents[id]}
            active={settings.aiProvider === id}
            onPick={() => pick(id)}
            onGet={() => {
              // Back from installing it: look again straight away.
              forceScan = true
              void window.api.agentPage(id)
            }}
          />
        ))}
      </div>

      {!scanning && !settings.aiProvider && (
        <p className="anim-rise text-xs text-fg-muted">
          {Object.values(agents).some((a) => a.signedIn)
            ? 'Pick the one to use. Until you do, the first one signed in is used.'
            : Object.values(agents).some((a) => a.installed)
              ? 'Pick one to sign in to it.'
              : 'None found yet. Get one, sign in to it, and come back here.'}
        </p>
      )}

      {isAgent(settings.aiProvider) && (
        <div
          key={settings.aiProvider}
          className="anim-rise space-y-2.5 rounded-xl border border-line bg-bg/50 p-3"
        >
          {current && !current.installed && (
            <p className="text-xs text-warning">
              {current.name} isn't installed any more. Get it again, or pick another.
            </p>
          )}
          {current?.installed && !current.signedIn && (
            <div className="flex items-center gap-2">
              <p className="min-w-0 flex-1 text-xs text-warning">
                {current.id === 'opencode'
                  ? "OpenCode's free models only work inside OpenCode. Connect a provider to use it here."
                  : `${current.name} is installed but not signed in.`}
              </p>
              <button
                className="btn btn-primary h-7"
                onClick={() => {
                  forceScan = true
                  void window.api.agentSignIn(current.id)
                }}
              >
                <LogIn size={13} /> {current.id === 'opencode' ? 'Connect in Terminal' : 'Sign in in Terminal'}
              </button>
            </div>
          )}
          <Row label="Model">
            <ModelField
              id={settings.aiProvider}
              value={settings.agentModel}
              onChange={(m) => void save({ agentModel: m })}
            />
          </Row>
          <div className="flex items-center gap-2">
            <button
              className="btn btn-outline h-7"
              onClick={runTest}
              disabled={test.busy || (current ? !current.signedIn : false)}
            >
              {test.busy ? <Spinner size={11} /> : <Zap size={13} />}{' '}
              {test.busy ? 'Testing…' : 'Test connection'}
            </button>
            {test.text && (
              <span
                key={test.text}
                className={`anim-rise min-w-0 flex-1 text-xs [overflow-wrap:anywhere] ${test.ok ? 'text-success' : 'text-danger'}`}
              >
                {test.text}
              </span>
            )}
          </div>
          <p className="text-[11px] leading-relaxed text-fg-faint">
            Runs headless in an empty folder. Claude Code gets no tools; Codex, Antigravity and
            OpenCode run inside a macOS sandbox that blocks running commands, writing outside their
            own folders and reading your documents.
          </p>
        </div>
      )}
    </div>
  )
}

function AgentCard({
  id,
  agent,
  active,
  onPick,
  onGet
}: {
  id: AgentId
  /** Undefined while it's still being checked. */
  agent?: AgentStatus
  active: boolean
  onPick(): void
  /** Opens the web page it comes from. */
  onGet(): void
}) {
  const missing = !!agent && !agent.installed
  const tone = !agent?.installed ? 'bg-fg-faint' : agent.signedIn ? 'bg-success' : 'bg-warning'
  return (
    <button
      {...(missing ? { title: `Open the web page of ${AGENT_NAMES[id]}` } : { role: 'radio', 'aria-checked': active })}
      onClick={missing ? onGet : onPick}
      className={`group relative flex h-[118px] flex-col items-start gap-1 overflow-hidden rounded-xl border p-3 text-left outline-none transition-[border-color,background-color,box-shadow,transform] duration-150 ease-out active:scale-[0.97] focus-visible:shadow-[0_0_0_2px_var(--accent)] ${
        active
          ? 'border-accent bg-accent-soft shadow-card'
          : 'border-line bg-surface hover:border-line-strong hover:bg-surface-2'
      } ${!agent || agent.installed ? '' : 'border-dashed bg-transparent font-normal text-fg-muted'}`}
    >
      <span
        className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors duration-150 ${active ? 'bg-accent text-accent-fg' : 'bg-surface-2 text-fg-muted group-hover:text-fg'}`}
      >
        {ICONS[id]}
      </span>
      <span className="mt-auto flex w-full items-center gap-1.5 text-[13px] font-semibold">
        <span className="whitespace-nowrap">{AGENT_NAMES[id]}</span>
        {agent?.version && (
          <span title={agent.version} className="min-w-0 truncate text-[10.5px] font-normal tabular-nums text-fg-faint">
            {agent.version}
          </span>
        )}
      </span>
      <span className="w-full truncate text-[11px] text-fg-muted">{AGENT_PLANS[id]}</span>
      {missing ? (
        <span className="flex items-center gap-0.5 text-[11px] font-medium text-accent group-hover:underline">
          Get it <ArrowUpRight size={11} />
        </span>
      ) : (
        <span className="flex w-full items-center gap-1.5 text-[11px] text-fg-muted">
          <span className={`relative h-1.5 w-1.5 shrink-0 rounded-full ${tone}`}>
            {agent?.signedIn && active && (
              <span className={`absolute inset-0 animate-ping rounded-full ${tone} opacity-60`} />
            )}
          </span>
          <span className="truncate">{agent?.detail ?? 'Checking…'}</span>
        </span>
      )}
      {active && (
        <span className="anim-rise absolute right-2.5 top-2.5 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-accent-fg">
          <Check size={10} strokeWidth={3} />
        </span>
      )}
    </button>
  )
}

function ModelField({
  id,
  value,
  onChange
}: {
  id: AgentId
  value: string
  onChange(v: string): void
}) {
  const options = MODELS[id]
  const custom = value && !options.some((o) => o.value === value)
  const [other, setOther] = useState(!!custom)
  return (
    <div className="flex gap-1.5">
      <select
        className="field w-44"
        value={custom || other ? '__custom' : value}
        onChange={(e) => {
          const v = e.target.value
          setOther(v === '__custom')
          if (v !== '__custom') onChange(v)
        }}
        aria-label="Agent model"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
        <option value="__custom">{custom ? value : 'Other…'}</option>
      </select>
      {(custom || other) && (
        <input
          key={value}
          autoFocus={!custom}
          className="anim-rise field w-32"
          placeholder="model id"
          defaultValue={custom ? value : ''}
          aria-label="Custom model id"
          onBlur={(e) => {
            const v = e.target.value.trim()
            if (v && v !== value) onChange(v)
          }}
        />
      )}
    </div>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1 text-[12.5px]">{label}</div>
      {children}
    </div>
  )
}
