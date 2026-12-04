import type { ReasoningEffort } from '../../../shared/conversations'
import { antigravityModes } from '../../../shared/antigravity'
import { resolveReasoningEfforts } from '../../../shared/modelCapabilities'
import type { AIStatus } from '../../../shared/ai'
import { openAIAPIGptModels, isAvailableOpenAIAPIGptModel } from '../../../shared/modelCatalog'
import { useChat } from '../../store/chatStore'
import { CustomSelect } from '../../components/ui/CustomSelect'
import { agentModes, type AgentMode } from '../../../shared/agent'
import { cursorModelDisplayLabel, cursorSelectableModels } from '../../../shared/cursor'
import { CursorModelSelect } from './CursorModelSelect'
import { CursorConfiguredModelSelect } from './CursorConfiguredModelSelect'
import { desktop } from '../../services/desktop'
import { useEffect, useState } from 'react'
import { UnifiedModelSelect } from './UnifiedModelSelect'
import type { UnifiedAccountCatalog } from '../../../shared/unifiedAccounts'

export function ConversationControls({ config, catalog }: { config: AIStatus; catalog?: UnifiedAccountCatalog }) {
  const { snapshot, command, pending } = useChat()
  const [changingMode, setChangingMode] = useState(false)
  const settings = snapshot.config
  const nativeCodex = settings?.accountRoute ? settings.accountRoute.provider === 'subscription' : config.provider === 'Codex CLI'
  const nativeCursor = settings?.accountRoute ? settings.accountRoute.provider === 'cursor' : config.provider === 'Cursor Subscription'
  const allCursorModels = config.provider === 'Cursor Subscription'
    ? cursorSelectableModels(config.models.map((id) => ({ id, label: config.modelLabels?.[id] ?? id })), config.modelCatalogAvailable !== false)
    : []
  const cursorModels = allCursorModels
  const supportedCursorConfigurations = config.cursorModelConfigurations ?? []
  // Routed conversations retain the legacy `provider: OpenAI` conversation
  // field. The selected account route is authoritative for provider-specific
  // catalog rules, so GPT-only filtering must apply only to the OpenAI API
  // route (or an unrouted legacy OpenAI API conversation).
  const openAIAPI = settings?.accountRoute ? settings.accountRoute.provider === 'cloud' : config.provider === 'OpenAI' && !config.inferenceProfile
  const routedAccount = catalog?.accounts.find(account => account.route.provider === settings?.accountRoute?.provider && account.route.accountId === settings?.accountRoute?.accountId)
  const models = openAIAPI
    ? openAIAPIGptModels(settings?.accountRoute ? routedAccount?.models.map(model => model.id) ?? [] : config.models)
    : config.provider === 'Cursor Subscription'
      ? cursorModels
        .filter((model) => model.id.toLowerCase() !== 'auto' && model.id.toLowerCase() !== 'auto/model').map((model) => model.id)
      : config.models
  const cursorModelId = settings?.cursorPendingModel ?? settings?.cursorModel ?? settings?.model ?? ''
  const executionStatus = snapshot.sessions?.find((session) => session.id === snapshot.sessionId)?.executionStatus
  const disabled = pending || snapshot.phase !== 'idle' || executionStatus === 'running' || executionStatus === 'queued' || !snapshot.sessionId || (!catalog && !config.active)
  const permissionsDisabled = pending || changingMode || !snapshot.sessionId
  const workspaceId = snapshot.workspaces?.[0]?.id
  useEffect(() => {
    if (settings?.accountRoute || !config.inferenceProfile || !config.active || !snapshot.sessionId || snapshot.phase !== 'idle' || pending || executionStatus === 'running' || executionStatus === 'queued') return
    if (settings?.model && models.includes(settings.model)) return
    const model = config.model && models.includes(config.model) ? config.model : models[0]
    if (model && settings?.model !== model) void command({ action: 'configure-model', id: snapshot.sessionId, model })
  }, [command, config.active, config.inferenceProfile, config.model, executionStatus, models, pending, settings?.accountRoute, settings?.model, snapshot.phase, snapshot.sessionId])
  const antigravity = settings?.accountRoute ? settings.accountRoute.provider === 'antigravity' : config.provider === 'Google Antigravity Subscription'
  const changeMode = async (mode: AgentMode) => {
    if (!snapshot.sessionId) return
    if (antigravity) {
      if (antigravityModes[mode]) await command({ action: 'agent-mode', id: snapshot.sessionId, mode })
      return
    }
    if (nativeCodex) {
      if (mode === settings?.agentMode && (mode !== 'full-access' || settings.codexFullAccessConfirmed)) return
      const confirm = mode === 'full-access' && !settings?.codexFullAccessConfirmed
      if (confirm && !window.confirm('Enable unrestricted Codex Full Access for this conversation? Codex can modify or delete files, execute commands, and access the network outside your project without asking for approval (danger-full-access / never). Operating-system, organization, and server restrictions still apply. If a task is running, this applies only to the next turn.')) return
      setChangingMode(true)
      try { await command({action:'agent-mode',id:snapshot.sessionId,mode,...(confirm ? {confirmed:true as const} : {})}) }
      finally { setChangingMode(false) }
      return
    }
    if (mode === settings?.agentMode) return
    if ((snapshot.phase !== 'idle' || executionStatus === 'running' || executionStatus === 'queued') && !window.confirm('Changing project permissions will stop the current request. Completed operations remain recorded. Continue?')) return
    if (mode !== 'full-access') { await command({ action: 'agent-mode', id: snapshot.sessionId, mode }); return }
    if (!workspaceId || snapshot.workspaces?.[0]?.authorized !== true) {
      useChat.setState({ issue: 'Reconnect this project before enabling Full Access.' }); return
    }
    setChangingMode(true)
    try {
      const access = (await desktop.getPermissions()).filesystemAccess
      if (!access) throw new Error('Could not verify the current filesystem scope. Open Permissions and try again.')
      const switchToProjectOnly = access.active && access.mode !== 'project-only'
      const needsConfirmation = settings?.fullAccessWorkspaceId !== workspaceId
      if ((needsConfirmation || switchToProjectOnly) && !window.confirm(`Enable Full Access for this conversation and project? Athena may automatically modify or overwrite files, delete files, execute terminal commands, install dependencies, change project configuration, and perform other authorized operations. Project boundaries and system permissions still apply.${switchToProjectOnly ? ' This will switch the current provider from Full Mac Access to Project Only, including its other conversations. You can restore Full Mac Access in Settings → Permissions.' : ''}`)) return
      if (switchToProjectOnly) {
        const result = await desktop.setFilesystemAccess({ mode: 'project-only' })
        if (!result.ok) { useChat.setState({ issue: result.message || 'Could not switch to Project Only.' }); return }
      }
      await command({ action: 'agent-mode', id: snapshot.sessionId, mode, ...(needsConfirmation ? { confirmed: true as const } : {}) })
    } catch (error) { useChat.setState({ issue: error instanceof Error ? error.message : 'Could not enable Full Access.' }) }
    finally { setChangingMode(false) }
  }
  const names: Record<ReasoningEffort, string> = { auto: 'Auto', none: 'None', minimal: 'Minimal', low: 'Low', medium: 'Medium', high: 'High', xhigh: 'Extra High', max: 'Max' }
  const modelOptions = [...(settings?.model && !models.includes(settings.model) && config.provider !== 'Cursor Subscription' ? [{ value: settings.model, label: antigravity || openAIAPI ? `${settings.model} · unavailable; choose a model` : `${settings.model} · saved`, disabled: true }] : []), ...models.map((model) => ({ value: model, label: config.modelLabels?.[model] ?? model }))]
  // ACP validates the persisted conversation model. Never display another
  // model as selected until the user has actually changed the conversation.
  const unavailableOpenAIAPIModel = openAIAPI && Boolean(settings?.model && (!settings?.accountRoute || routedAccount) && !isAvailableOpenAIAPIGptModel(settings.model, models))
  const selectedModel = nativeCodex || antigravity || unavailableOpenAIAPIModel
    ? settings?.model ?? ''
    : settings?.model && models.includes(settings.model) ? settings.model : config.model && models.includes(config.model) ? config.model : models[0] ?? ''
  const routedModel = routedAccount?.models.find(model => model.id === settings?.model || Object.values(model.effortModelIds ?? {}).includes(settings?.model ?? '') || Object.values(model.fastModelIds ?? {}).some(pair => pair.enabled === settings?.model || pair.disabled === settings?.model))
  const discoveredEfforts = routedModel?.efforts ?? (!settings?.accountRoute || antigravity && config.provider === 'Google Antigravity Subscription' ? config.modelEfforts?.[selectedModel] : undefined)
  const capabilityProvider = settings?.accountRoute?.provider ?? (config.provider === 'OpenAI' ? 'cloud' : config.provider === 'ChatGPT Subscription' ? 'subscription' : config.provider === 'Claude API' ? 'claude-api' : undefined)
  const resolvedEfforts = nativeCursor || antigravity || (settings?.accountRoute ? settings.accountRoute.provider === 'third-party' : Boolean(config.inferenceProfile))
    ? discoveredEfforts
    : resolveReasoningEfforts(capabilityProvider, settings?.model ?? selectedModel, discoveredEfforts)
  const supportedEfforts: ReasoningEffort[] = resolvedEfforts ?? (antigravity ? ['auto'] : [])
  const missingAcpEffort = antigravity && !!settings?.effort && !supportedEfforts.includes(settings.effort)
  const supportsReasoning = !unavailableOpenAIAPIModel && (supportedEfforts.some(effort => effort !== 'auto') || missingAcpEffort)
  const configuredEffortDefault = routedModel?.effortDefault ?? (settings?.accountRoute ? undefined : config.modelEffortDefaults?.[selectedModel])
  const effortLabel = (effort: ReasoningEffort) => effort === 'auto' && configuredEffortDefault
    ? `Auto · ${names[configuredEffortDefault]} ${config.inferenceProfile ? 'configured' : 'runtime'} default`
    : names[effort]
  const cursorSelectedEffort = settings?.accountRoute?.provider === 'cursor' && routedModel
    ? (Object.entries(routedModel.effortModelIds ?? {}).find(([, modelId]) => modelId === settings.model)?.[0]
      ?? Object.entries(routedModel.fastModelIds ?? {}).find(([, pair]) => pair.enabled === settings.model || pair.disabled === settings.model)?.[0]) as ReasoningEffort | undefined
    : undefined
  const selectedEffort = cursorSelectedEffort ?? settings?.effort ?? 'auto'
  const cursorFastVariants = settings?.accountRoute?.provider === 'cursor' ? routedModel?.fastModelIds?.[selectedEffort] : undefined
  const cursorFastEnabled = Boolean(cursorFastVariants && settings?.model === cursorFastVariants.enabled)
  const effortOptions = [
    ...(missingAcpEffort
      ? [{ value: selectedEffort, label: `${names[selectedEffort]} · unavailable for this model`, disabled: true }]
      : []),
    ...supportedEfforts.map((effort) => ({ value: effort, label: effortLabel(effort) })),
  ]
  const supportedAccess = routedAccount?.antigravityAccessModes ?? config.antigravityAccessModes
  const acpAccess = Object.entries(agentModes).map(([value, label]) => {
    const mode = value as AgentMode
    const supported = Boolean(antigravityModes[mode] && (supportedAccess?.includes(mode) ?? mode === 'ask'))
    return { value, label: supported ? label : label + ' · unavailable', disabled: !supported,
      description: supported ? 'Antigravity session mode ' + antigravityModes[mode] : 'Unavailable in this Antigravity session' }
  })
  return <div className="conversation-access-controls"><div className="conversation-selectors">
     {nativeCursor && <CustomSelect ariaLabel="Coding agent permissions" value={settings?.cursorMode ?? (settings?.agentMode === 'read-only' ? 'ask' : !settings?.agentMode || settings.agentMode === 'ask' ? 'agent' : '')}
      disabled={permissionsDisabled} options={[{value:'agent',label:'Agent · ask before changes'},{value:'plan',label:'Plan'},{value:'ask',label:'Ask · read only'}]}
      onChange={mode => { if (snapshot.sessionId && (mode === 'agent' || mode === 'plan' || mode === 'ask')) void command({action:'cursor-mode',id:snapshot.sessionId,mode}) }} menuPlacement="up" className="conversation-access-selector" />}
    {!nativeCursor && (!!snapshot.workspaces?.length || nativeCodex || antigravity) && <CustomSelect ariaLabel="Coding agent permissions" value={settings?.agentMode ?? 'ask'} disabled={permissionsDisabled} options={antigravity ? acpAccess : Object.entries(agentModes).filter(([value]) => value !== 'full-access' || workspaceId || nativeCodex).map(([value, label]) => ({ value, label: nativeCodex && value === 'full-access' && settings?.agentMode === value ? !settings.codexFullAccessConfirmed ? `${label} · confirmation required` : snapshot.codexAccess?.status === 'rejected' && snapshot.codexAccess.mode === value ? `${label} · blocked` : snapshot.codexAccess?.status !== 'verified' || snapshot.codexAccess.mode !== value ? `${label} · next turn` : label : label, ...(value === 'full-access' ? { description: nativeCodex ? 'Codex unrestricted execution without approval prompts. OS and organization restrictions still apply.' : 'Automatically allow permission-controlled operations without asking for confirmation.' } : {}) }))} onChange={(mode) => void changeMode(mode as AgentMode)} menuPlacement="up" className={`conversation-access-selector ${settings?.agentMode === 'full-access' && !antigravity && (!nativeCodex || (snapshot.codexAccess?.status === 'verified' && snapshot.codexAccess.mode === 'full-access')) ? 'full-access-active' : ''}`} />}
    {catalog ? <UnifiedModelSelect catalog={catalog} value={settings?.accountRoute && settings.model ? { ...settings.accountRoute, model: settings.model } : undefined} disabled={disabled} onChange={selection => { if (snapshot.sessionId) void command({ action: 'select-account-model', id: snapshot.sessionId, route: { provider: selection.provider, accountId: selection.accountId }, model: selection.model }) }} /> : config.provider === 'Cursor Subscription'
      ? supportedCursorConfigurations.length ? <CursorConfiguredModelSelect value={cursorModelId} models={cursorModels} configurations={supportedCursorConfigurations}
        pending={Boolean(settings?.cursorPendingModel)} disabled={disabled}
        onChange={(model) => { if (snapshot.sessionId) void command({ action: 'configure-model', id: snapshot.sessionId, model }) }} /> : <>
        <CursorModelSelect value={cursorModelId} pending={Boolean(settings?.cursorPendingModel)} catalogAvailable={config.modelCatalogAvailable !== false} disabled={disabled} models={cursorModels.filter((model) => model.id.toLowerCase() !== 'auto' && model.id.toLowerCase() !== 'auto/model').map((model) => ({ id: model.id, label: cursorModelDisplayLabel(model), family: config.modelFamilies?.[model.id] ?? model.id.split(/[\s._:/-]/)[0] }))} onChange={(model) => { if (snapshot.sessionId) void command({ action: 'configure-model', id: snapshot.sessionId, model }) }} />
      </>
      : <CustomSelect ariaLabel="Conversation model" value={selectedModel} disabled={disabled} options={modelOptions} onChange={(model) => { if (snapshot.sessionId) void command({ action: 'configure-model', id: snapshot.sessionId, model }) }} menuPlacement="up" className="conversation-model-selector" />}
    {supportsReasoning && supportedEfforts.length > 0 && <CustomSelect ariaLabel="Reasoning effort" value={selectedEffort} disabled={disabled} options={effortOptions} onChange={(effort) => {
      if (!snapshot.sessionId) return
      const selectedEffort = effort as ReasoningEffort
      const fastVariants = settings?.accountRoute?.provider === 'cursor' ? routedModel?.fastModelIds?.[selectedEffort] : undefined
      const cursorModel = fastVariants
        ? fastVariants[cursorFastEnabled ? 'enabled' : 'disabled']
        : settings?.accountRoute?.provider === 'cursor' ? routedModel?.effortModelIds?.[selectedEffort] : undefined
      if (cursorModel && settings?.accountRoute) void command({ action: 'select-account-model', id: snapshot.sessionId, route: settings.accountRoute, model: cursorModel })
      else void command({ action: 'configure-effort', id: snapshot.sessionId, effort: selectedEffort })
    }} menuPlacement="up" className="reasoning-select" />}
    {cursorFastVariants && settings?.accountRoute?.provider === 'cursor' && <button type="button" role="switch" aria-label="Cursor Fast mode" aria-checked={cursorFastEnabled} disabled={disabled} className="cursor-fast-control" onClick={() => {
      if (!snapshot.sessionId || !settings.accountRoute || settings.accountRoute.provider !== 'cursor') return
      void command({ action: 'select-account-model', id: snapshot.sessionId, route: settings.accountRoute, model: cursorFastVariants[cursorFastEnabled ? 'disabled' : 'enabled'] })
    }}><span>Fast</span><span className="cursor-picker-switch" data-checked={cursorFastEnabled} /></button>}
  </div>
  </div>
}
