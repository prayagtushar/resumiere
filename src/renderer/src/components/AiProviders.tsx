import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowUpRight, Braces, Check, CodeXml, Laptop, LogIn, Orbit, RefreshCw, SquareTerminal, Zap } from 'lucide-react'
import type { AgentId, AgentStatus, AiProvider, MacModel, Settings } from '../../../shared/ipc'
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
let macCache: MacModel | null = null
let forceScan = false

/** Each agent reports as soon as it answers: a signed-out one can take seconds. */
function useAgents(): { agents: Found; mac: MacModel | null; refresh(): void; scanning: boolean } {
  const [agents, setAgents] = useState(cache)
  const [mac, setMac] = useState(macCache)
  const [scanning, setScanning] = useState(false)
  const busy = useRef(false)
  const refresh = useCallback(() => {
    if (busy.current) return
    busy.current = true
    setScanning(true)
    void Promise.allSettled([
      window.api.macModel().then((m) => setMac((macCache = m))),
      ...AGENT_ORDER.map((id) =>
        window.api.detectAgent(id).then((a) => {
          cache = { ...cache, [id]: a }
          setAgents(cache)
        })
      )
    ]).then(() => {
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
  return { agents, mac, refresh, scanning }
}

interface Props {
  settings: Settings
  save(patch: Partial<Settings>): Promise<void>
}

export function AiProviders({ settings, save }: Props) {
  const { agents, mac, refresh, scanning } = useAgents()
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

  const mine = mac !== null && mac !== 'unsupported'

  return (
    <div className="space-y-3" role={mine || AGENT_ORDER.some((id) => agents[id]?.installed) ? 'radiogroup' : 'group'} aria-label="Which AI to use">
      {mine && <MacCard state={mac} active={settings.aiProvider === 'apple'} onPick={() => pick('apple')} />}
      {mine && mac !== 'ready' && settings.aiProvider === 'apple' && (
        <div className="anim-rise flex items-center gap-2 rounded-xl border border-line bg-bg/50 p-3">
          <p className="min-w-0 flex-1 text-xs text-warning">{mac === 'off' ? 'Apple Intelligence is turned off on this Mac.' : 'macOS is still downloading it. It works as soon as that is done.'}</p>
          <button
            className={`btn h-7 ${mac === 'off' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => {
              forceScan = true
              void window.api.macModelSettings()
            }}
          >
            {mac === 'off' ? 'Turn it on in System Settings' : 'Open System Settings'}
          </button>
        </div>
      )}

      <div className="flex items-center gap-2 pt-1">
        <div className="min-w-0 flex-1">
          <div className="text-[13px]">{mine ? 'Or an AI app, for more' : 'AI apps on this Mac'}</div>
          <div className="text-xs leading-relaxed text-fg-faint">
            They also draft letters, score your resume and answer questions, with a plan or account you may already have. What you ask about is sent to them, without your email address and phone number.
          </div>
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

      <div className="grid grid-cols-4 gap-2">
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

      {!scanning && !settings.aiProvider && !mine && (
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
                  ? "OpenCode’s free models only work inside OpenCode. Connect a provider to use it here."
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
            It works in an empty folder, and can’t run commands, change your files or read your documents.
          </p>
        </div>
      )}
    </div>
  )
}

const STATES: Record<Exclude<MacModel, 'unsupported'>, string> = { ready: 'Ready', off: 'Turned off', loading: 'Getting ready' }

/** The model that comes with macOS. */
function MacCard({ state, active, onPick }: { state: Exclude<MacModel, 'unsupported'>; active: boolean; onPick(): void }) {
  return (
    <button
      role="radio"
      aria-checked={active}
      onClick={onPick}
      className={`group relative flex w-full items-center gap-3 rounded-xl border p-3 pr-10 text-left outline-none transition-[border-color,background-color,box-shadow,transform] duration-150 ease-out active:scale-[0.99] focus-visible:shadow-[0_0_0_2px_var(--accent)] ${
        active ? 'border-accent bg-accent-soft shadow-card' : 'border-line bg-surface hover:border-line-strong hover:bg-surface-2'
      }`}
    >
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors duration-150 ${active ? 'bg-accent text-accent-fg' : 'bg-surface-2 text-fg-muted group-hover:text-fg'}`}>
        <Laptop size={17} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 text-[13px] font-semibold">
          Apple Intelligence
          <span className="flex items-center gap-1.5 text-[11px] font-normal text-fg-muted">
            <span className={`h-1.5 w-1.5 rounded-full ${state === 'ready' ? 'bg-success' : 'bg-warning'}`} />
            {STATES[state]}
          </span>
        </span>
        <span className="mt-0.5 block text-xs font-normal leading-relaxed text-fg-muted">On this Mac and free. Improves, shortens and corrects your lines, and nothing you write leaves the Mac.</span>
      </span>
      {active && (
        <span className="anim-rise absolute right-2.5 top-2.5 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-accent-fg">
          <Check size={10} strokeWidth={3} />
        </span>
      )}
    </button>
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
