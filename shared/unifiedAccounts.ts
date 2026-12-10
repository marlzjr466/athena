import { z } from 'zod'
import type { ReasoningEffort } from './conversations'
import type { ModelContextLimits } from './subagentContext'

export const claudeSubscriptionUnavailable = 'Anthropic’s terms restrict using personal Claude plans through Claude Code ACP in Athena. Use Claude Code directly or choose another connected account.'

export const accountProviderSchema = z.enum(['subscription', 'cursor', 'copilot', 'antigravity', 'cloud', 'claude-api', 'third-party', 'local'])
export type AccountProvider = z.infer<typeof accountProviderSchema>
export const accountRouteSchema = z.object({ provider: accountProviderSchema, accountId: z.string().min(1).max(200) }).strict()
export type AccountRoute = z.infer<typeof accountRouteSchema>
export interface AccountModel { localState?: string; contextLimits?: ModelContextLimits; id: string; label: string; aliases?: string[]; efforts?: ReasoningEffort[]; effortDefault?: ReasoningEffort; /** Cursor's selected reasoning and Fast choices are encoded in its model ID. */ effortModelIds?: Partial<Record<ReasoningEffort, string>>; fastModelIds?: Partial<Record<ReasoningEffort, { enabled: string; disabled: string }>>; capabilities?: string[]; available: boolean }
export interface ConnectedAccount { antigravityAccessModes?: import('./agent').AgentMode[]; route: AccountRoute; name: string; plan?: string; identity?: string; enabled: boolean; state: 'checking' | 'connected' | 'limited' | 'disconnected' | 'expired' | 'unavailable'; message?: string; lastVerifiedAt?: number | null; models: AccountModel[]; legacyCodexRoute?: boolean; modelCatalog?: 'verified' | 'stale' | 'unavailable' }
export interface UnifiedAccountCatalog { accounts: ConnectedAccount[]; refreshedAt: number; incomplete?: boolean }
export const modelSelectionSchema = accountRouteSchema.extend({ model: z.string().min(1).max(300) })
export type ModelSelection = z.infer<typeof modelSelectionSchema>
export const accountKey = (route: AccountRoute, model: string): string => JSON.stringify([route.provider, route.accountId, model])
export const accountPreferenceKey = (route: AccountRoute): string => JSON.stringify([route.provider, route.accountId])

export const executionProviderSchema = z.union([accountProviderSchema, z.literal('local'), z.literal('unconfigured')])
export type ExecutionProvider = z.infer<typeof executionProviderSchema>

export function executionEngine(provider: ExecutionProvider): 'codex-app-server' | 'antigravity-acp' | 'cursor-acp' | 'athena-sandbox' {
  if (provider === 'cursor') return 'cursor-acp'
  if (provider === 'antigravity') return 'antigravity-acp'
  return provider === 'subscription' ? 'codex-app-server' : 'athena-sandbox'
}

export function chatExecutionProvider(route: AccountRoute | undefined, defaultProvider: ExecutionProvider): ExecutionProvider {
  return route?.provider ?? defaultProvider
}
