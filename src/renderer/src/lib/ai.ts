import type { AgentId, Settings } from '../../../shared/ipc'

export const AGENT_NAMES: Record<AgentId, string> = { 'claude-code': 'Claude Code', codex: 'Codex', opencode: 'OpenCode' }

export const isAgent = (p: string | undefined): p is AgentId => p === 'claude-code' || p === 'codex' || p === 'opencode'

export function aiReady(s: Settings | null): boolean {
  if (!s) return false
  return s.aiProvider === 'ollama' || isAgent(s.aiProvider) || s.hasApiKey
}

export function aiLabel(s: Settings | null): string {
  if (!s) return ''
  if (s.aiProvider === 'ollama') return `Ollama · ${s.ollamaModel}`
  if (isAgent(s.aiProvider)) return AGENT_NAMES[s.aiProvider] + (s.agentModel ? ` · ${s.agentModel}` : '')
  return 'Anthropic API'
}
