import type { Settings } from '../../../shared/settings'
import type { ConversationConfig } from '../../../shared/conversations'
import { localChatCompatibility, type LocalModel } from '../../../shared/localAI'
import { ChatError, type AIProvider } from './AIProvider'
import { MLXProvider } from './MLXProvider'
import { OllamaProvider, validateIsolatedLocalEffort } from './OllamaProvider'
import type { OllamaService } from './ollamaService'

/** This factory has no cloud provider or credential resolver to fall back to. */
export function localCompanionProvider(service: OllamaService, settings: Settings, config: ConversationConfig,
  isolated = false, ready?: (model: LocalModel) => void, instructions?: (model: string) => string | ((request: string, projectAvailable: boolean) => string), _userData?: string | null): Promise<AIProvider> {
  const local = structuredClone(settings.localAI)
  const unsupportedEffort = config.effort === 'max' || config.effort === 'none' || config.effort === 'minimal'
  const isolatedReasoning = config.effort === 'max' || config.effort === 'none' || config.effort === 'minimal' ? 'auto' : config.effort
  if (isolated && unsupportedEffort) return Promise.reject(new ChatError('This reasoning level is not supported by the local agent. Choose one of its available levels.'))
  const model = isolated ? config.model : local.model
  if (!model) return Promise.reject(new ChatError('Choose an installed local model for Athena before starting a companion conversation.'))
  if (!isolated && config.model && config.model !== model) return Promise.reject(new ChatError('This companion conversation belongs to a different local model. Select that model or start a new companion conversation.'))
  return service.modelDetails(model).then(metadata => {
    if (localChatCompatibility(metadata) === 'unsupported') throw new ChatError('This installed local model does not advertise chat completion. Choose a chat-capable model in Settings → AI → Local AI.')
    if (isolated) {
      if (!metadata.capabilities.includes('tools')) throw new ChatError('This local model has no verified tool-calling support for sub-agents.')
      validateIsolatedLocalEffort(metadata, isolatedReasoning)
    }
    ready?.(metadata)
    if (service.managed && metadata.provider === 'llama.cpp') return service.managed.provider(model,instructions?.(model))
    const Provider = metadata.provider === 'mlx' ? MLXProvider : OllamaProvider
    return new Provider(service, model, isolated ? { ...local, reasoning: isolatedReasoning, maxOutputTokens: Math.min(local.maxOutputTokens, 4096) } : local, metadata, instructions?.(model))
  })
}

/** Dedicated Athena Chat sessions choose their own installed model. No online fallback. */
export function localChatProvider(service: OllamaService, settings: Settings, config: ConversationConfig,
  isolated = false, ready?: (model: LocalModel) => void, instructions?: (model: string) => string | ((request: string, projectAvailable: boolean) => string), _userData?: string | null): Promise<AIProvider> {
  const model = config.model
  if (!model) return Promise.reject(new ChatError('Choose an installed local model for this Athena Chat conversation.'))
  const local = structuredClone(settings.localAI)
  const unsupportedEffort = config.effort === 'max' || config.effort === 'none' || config.effort === 'minimal'
  const isolatedReasoning = config.effort === 'max' || config.effort === 'none' || config.effort === 'minimal' ? 'auto' : config.effort
  if (isolated && unsupportedEffort) return Promise.reject(new ChatError('This reasoning level is not supported by the local agent. Choose one of its available levels.'))
  return service.modelDetails(model).then(metadata => {
    if (localChatCompatibility(metadata) === 'unsupported') throw new ChatError('This installed local model does not advertise chat completion. Choose a chat-capable local model.')
    if (isolated) {
      if (!metadata.capabilities.includes('tools')) throw new ChatError('This local model has no verified tool-calling support for sub-agents.')
      validateIsolatedLocalEffort(metadata, isolatedReasoning)
    }
    ready?.(metadata)
    if (service.managed && metadata.provider === 'llama.cpp') return service.managed.provider(model,instructions?.(model))
    const Provider = metadata.provider === 'mlx' ? MLXProvider : OllamaProvider
    return new Provider(service, model, isolated ? { ...local, reasoning: isolatedReasoning, maxOutputTokens: Math.min(local.maxOutputTokens, 4096) } : local, metadata, instructions?.(model))
  })
}

/** Local inference must never obtain an OpenAI search client via context setup. */
export function localCompanionSettings(settings: Settings): Settings {
  return { ...settings, aiMode: 'local', webAccess: {
    ...settings.webAccess, searchProvider:'searxng',
    webSearchEnabled: settings.automationPermissions.browserAccess && settings.webAccess.webSearchEnabled,
    automaticSearch: settings.automationPermissions.browserAccess && settings.webAccess.automaticSearch && settings.webAccess.searchProvider === 'searxng',
  } }
}
