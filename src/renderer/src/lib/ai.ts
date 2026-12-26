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

/** Whether there is an AI app for what takes a large model: the coach, letters, the deep review. The one on this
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

/** For someone who hasn't chosen: the first AI app they are signed in to, or else the model on this Mac. */
export async function chooseAi(): Promise<Settings | null> {
  const found = async (): Promise<AiProvider | null> => {
    for (const id of AGENT_ORDER) if ((await window.api.detectAgent(id).catch(() => null))?.signedIn) return id
    return (await window.api.macModel().catch(() => null)) === 'ready' ? 'apple' : null
  }
  const aiIfUnset = await found()
  return aiIfUnset && window.api.setSettings({ aiIfUnset })
}
