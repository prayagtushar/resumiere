import type { AgentId, AiProvider, Settings } from '../../../shared/ipc'

export const AGENT_NAMES: Record<AgentId, string> = {
  'claude-code': 'Claude Code',
  codex: 'Codex',
  antigravity: 'Antigravity',
  opencode: 'OpenCode'
}

/** What each one runs on, in words people know from their bill. */
export const AGENT_PLANS: Record<AgentId, string> = {
  'claude-code': 'Claude plan',
  codex: 'ChatGPT plan',
  antigravity: 'Google account',
  opencode: 'Other AI plans'
}

/** Preferred order when nothing is picked yet. */
export const AGENT_ORDER: AgentId[] = ['claude-code', 'codex', 'antigravity', 'opencode']

export const isAgent = (p: string | undefined): p is AgentId => !!p && Object.hasOwn(AGENT_NAMES, p)

/** Whether there is an AI app for what takes a large model: the assistant, letters, the deep review. The one on this
 *  Mac isn't up to those. */
export function aiReady(s: Settings | null): boolean {
  return !!s && isAgent(s.aiProvider)
}

/** They do without: nothing offers it to them then. */
export const aiOff = (s: Settings | null): boolean => s?.aiProvider === 'none'

export function aiLabel(s: Settings | null): string {
  if (!s || !isAgent(s.aiProvider)) return ''
  return AGENT_NAMES[s.aiProvider] + (s.agentModel ? ` · ${s.agentModel}` : '')
}

/** What goes behind every request that has something written, see rulesText, and what is held back from each. */
let rules = ''
let held: { contact: string[]; street: string[] } = { contact: [], street: [] }
export const keepRules = (text: string, contact: string[], street: string[]): void => {
  rules = text
  held = { contact, street }
}
export const rulesNow = (): string => rules
export const heldNow = (): typeof held => held

/** For someone who hasn't chosen: the first AI app they are signed in to, or else the model on this Mac. */
export async function chooseAi(): Promise<Settings | null> {
  // All asked at once, so one that is slow to answer holds up nobody but itself.
  const agents = AGENT_ORDER.map((id) => window.api.detectAgent(id).catch(() => null))
  const mac = window.api.macModel().catch(() => null)
  const first = async (): Promise<AiProvider | null> => {
    for (const asked of agents) {
      const agent = await asked
      if (agent?.signedIn) return agent.id
    }
    return (await mac) === 'ready' ? 'apple' : null
  }
  const aiIfUnset = await first()
  return aiIfUnset && window.api.setSettings({ aiIfUnset })
}
