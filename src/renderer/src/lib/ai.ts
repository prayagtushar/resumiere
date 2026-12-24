import type { AgentId, Settings } from '../../../shared/ipc'

export const AGENT_NAMES: Record<AgentId, string> = {
  'claude-code': 'Claude Code',
  codex: 'Codex',
  antigravity: 'Antigravity',
  opencode: 'OpenCode'
}

/** Preferred order when nothing is picked yet. */
export const AGENT_ORDER: AgentId[] = ['claude-code', 'codex', 'antigravity', 'opencode']

export const isAgent = (p: string | undefined): p is AgentId => !!p && Object.hasOwn(AGENT_NAMES, p)

export function aiReady(s: Settings | null): boolean {
  return !!s && isAgent(s.aiProvider)
}

export function aiLabel(s: Settings | null): string {
  if (!s || !isAgent(s.aiProvider)) return ''
  return AGENT_NAMES[s.aiProvider] + (s.agentModel ? ` · ${s.agentModel}` : '')
}
