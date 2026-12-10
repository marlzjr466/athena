import { publishChatUpdates } from './ai/chatUpdates'
import { sensitiveComputerControl } from '../../shared/desktopIntent'
import { calculatorRequest } from '../../shared/calculatorRequest'
import { hostname } from 'node:os'
import { ChatAutomationPreviews } from './ai/chatAutomationPreview'
import { isProjectPreviewAddress, requestsChatComputer, type ChatPreviewCommand } from '../../shared/chatAutomation'
import type { Conversation } from './ai/conversationRepository'
import type { VoiceComputerBinding, VoiceComputerTarget } from './desktop/voiceComputerAuthorization'
import { AutomationPreview } from './desktop/automationPreview'
import { CoveredWindowActions } from './desktop/coveredWindow'
import { realtimeTools, functionParameters } from '../../shared/realtimeVoice'
import { deferredSecureStorage } from './permissions/deferredSecureStorage'
import { createRealtimeDesktop } from './voice/realtimeDesktop'
import { realtimeCost } from '../../shared/realtimeVoice'
import { randomUUID } from 'node:crypto'
import { ChatComputerBudget, browserTargetKey } from './ai/chatComputerBudget'
import type { BrowserCheckpoint } from '../../shared/agent'
import { AsyncLocalStorage } from 'node:async_hooks'
import { authorizeCua, CodexCua, CuaPolicyDenied, CuaSessionStopped, CuaUnavailable, type CuaBinding } from './ai/codexCua'
import { CodexCuaControls, cuaOperation, StaleCuaTarget, UnsupportedCuaControl, type CuaControlContext } from './desktop/codexCuaControls'
import { CodexVoiceAutomation } from './ai/codexVoiceAutomation'
import type { AutomationEngineStatus, BrowserSearchRequest } from '../../shared/applicationAutomation'
import { CodexComputerTools, containsSpokenSearchText } from './desktop/codexComputerTools'
import type { AppIdentifier } from '../../shared/desktopActions'
import { AudioDeviceService } from './voice/audioDeviceService'
import { NativeAudioEndpoints, enrichAudioEndpoints } from './voice/nativeAudioEndpoints'
import { CopilotService } from './ai/copilotService'
import { CopilotProvider } from './ai/CopilotProvider'
import { AntigravityProvider } from './ai/AntigravityProvider'
import { ACP_FRAME_BYTES, AntigravityACPService, AntigravityGeneralWorkspace } from './ai/antigravityACP'
import { credentialEntry } from './ai/secureCredentialEntry'
import { voiceHistoryCipher } from './voice/voiceHistoryCipher'
import { MeetingService } from './meetings/meetingService'
import { OllamaProvider as MeetingOllamaProvider } from './ai/OllamaProvider'
import { knownReasoningEfforts, supportsImageInput } from '../../shared/modelCapabilities'
import { app, dialog, ipcMain, Menu, nativeTheme, powerMonitor, safeStorage, screen, session, shell, type Tray } from 'electron'
import { createHash } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { mkdir, realpath } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { AthenaController } from './athenaController'
import { SettingsRepository } from './settingsRepository'
import { registerIPC } from './ipcHandlers'
import { createTray } from './tray'
import { log } from './logger'
import { AIConfiguration } from './ai/aiConfiguration'
import { KeychainCredentialStore } from './ai/credentialStore'
import { OpenAIConnection } from './ai/openAIConnection'
import { OpenAIProvider } from './ai/OpenAIProvider'
import { ThirdPartyAIProvider, ThirdPartyInferenceService } from './ai/thirdPartyInference'
import { inferenceCatalogSelectable } from '../../shared/thirdPartyInference'
import { UnifiedAccounts } from './ai/unifiedAccounts'
import { ChatController } from './ai/chatController'
import { IPC } from '../../shared/ipcChannels'
import { PermissionRepository } from './permissions/permissionRepository'
import { MacOSPermissionAdapter } from './permissions/macOSPermissionAdapter'
import { PermissionService } from './permissions/permissionService'
import { ConversationRepository } from './ai/conversationRepository'
import { UsageLedger, apiUsageAccount } from './ai/usageLedger'
import { ProviderUsageService } from './ai/providerUsageService'
import { FULL_MAC_WORKSPACE_ID, WorkspaceService } from './ai/workspaceService'
import { ProjectIntelligence } from './ai/projectIntelligence'
import { SlashCommandService } from './ai/slashCommandService'
import { AttachmentService, decodeAttachmentImage } from './ai/attachmentService'
import { ChatContextService } from './ai/chatContextService'
import { AgentTools } from './ai/agentTools'
import { supportsProjectTools } from './ai/projectTools'
import { WorkspaceGrants } from './ai/workspaceGrants'
import { VoiceController } from './voice/voiceController'
import { OpenAITranscriptionService } from './voice/transcriptionService'
import { allowsVoiceMedia, mainFrameMediaRequestContext } from './voice/mediaPolicy'
import { ChatError, type ProjectTools } from './ai/AIProvider'
import { ComputerScopeNotGranted, VoiceComputerAuthorization, voiceComputerTargetKey, type VoiceComputerScope, type VoiceComputerConsent } from './desktop/voiceComputerAuthorization'
import { showVoiceComputerConsent, showWindowConsent } from './desktop/voiceComputerConsentWindow'
import { SpeechController } from './voice/speechController'
import { ActionNarrator } from './voice/actionNarrator'
import { ApplicationDetectionController } from './applicationDetection/applicationDetectionController'
import { MacOSApplicationDetectionService } from './applicationDetection/macOSApplicationDetectionService'
import { MacOSDesktopPlatform } from './desktop/macOSDesktopPlatform'
import { WindowsDesktopPlatform } from './desktop/windowsDesktopPlatform'
import { ExistingBrowser } from './desktop/existingBrowser'
import { contextualControl } from './ai/voiceActionPlan'
import { APPLICATIONS, appIdentifierSchema, routineCalculatorKey } from '../../shared/desktopActions'
import { DesktopContext, browserApps, knownApplication, chooseWindow, otherWindow, windowRequest, workspaceStateSchema, workspaceResultSchema, type BrowserApp } from './desktop/desktopContext'
import { ForegroundWatch, type FocusStamp } from './desktop/foregroundWatch'
import { internalBounds, internalTarget } from './desktop/internalInteraction'
import { InteractionOverlay, screenRect } from './desktop/interactionOverlay'
import { sameTargetImage } from './desktop/targetImage'
import { ObservationRequired } from './desktop/observationRequired'
import { isPublicBrowserURL, VoiceBrowser } from './desktop/voiceBrowser'
import { dictatedBrowserText, voiceDesktopActions } from './ai/voiceDesktopActions'
import { DesktopTools } from './desktop/desktopTools'
import { MacOSScreenCapture } from './screenCapture/macOSScreenCapture'
import { ScreenCaptureTools } from './screenCapture/screenCaptureTools'
import { LocalWhisperTranscription, RoutedTranscription } from './voice/localVoiceServices'
import { ChatterboxSpeech } from './voice/chatterboxSpeech'
import { SelectedLocalSpeech } from './voice/selectedLocalSpeech'
import { InstalledApplications, type InstalledApplication } from './desktop/installedApplications'
import { AuthorizedApplications, isInstalledAuthorized } from './desktop/authorizedApplications'
import { HandsFreeController } from './voice/handsFreeController'
import { OllamaService } from './ai/ollamaService'
import { AcademyService } from './ai/academyService'
import { AcademyIntegrations } from './ai/academyIntegrations'
import { AcademyStudio } from './ai/academyStudio'
import { MLXInference } from './ai/mlxInference'
import { AcademyTraining } from './ai/academyTraining'
import { chatExecutionProvider } from '../../shared/unifiedAccounts'
import { requireOnlineProvider, requireOnlineHistory, onlineContextSettings } from './ai/onlineIsolation'
import { ChatGPTAuth } from './ai/chatGPTAuth'
import { AutomationAuditLog, safeAutomationDiagnostic } from './ai/automationAudit'
import { ApplicationAutomation } from './ai/applicationAutomation'
import { AutomationJournal } from './ai/automationJournal'
import { approvedWindowDriver } from './desktop/approvedWindowDriver'
import { chatComputerInstruction, isPageSearchRequest, matchesSearchTopic } from '../../shared/applicationAutomation'
import { realtimeBrowserIntent, requestsBackgroundOnly, submitRealtimeSearch, youtubeBrowserStep, youtubeVoiceCommand } from '../../shared/realtimeBrowserIntent'
import { NativeActionRegistry } from './ai/nativeActionRegistry'
import { voiceProjectActions } from './ai/voiceProjectActions'
import { ClaudeAPIConfiguration, ClaudeAPIProvider, ClaudeCredentialStore } from './ai/claudeAPI'
import { CursorACPProvider, CursorACPService } from './ai/cursorACP'
import { CodexAppServerProvider } from './ai/CodexAppServerProvider'
import { CodexCLIService } from './ai/codexCLIService'
import { CursorGeneralWorkspace } from './ai/cursorGeneralWorkspace'
import { cursorModelAvailable, resolveCursorModel } from '../../shared/cursor'
import { BraveSearchCredentialStore, explicitPageUrls, corporateBrowserPage, WebSearchService } from './ai/webSearchService'
import { SearxngRuntime } from './ai/searxngRuntime'
import type { LocalModel } from '../../shared/localAI'
import { LocalActivityBridge } from './ai/localActivityBridge'
import { localChatProvider, localCompanionProvider, localCompanionSettings } from './ai/localCompanion'
import { LlamaServer } from './ai/llamaServer'
import { ManagedModels } from './ai/managedModels'
import { localStatusReader, ModelHubCredential } from './ai/localManagementIPC'
import { localRoute } from '../../shared/managedLocal'
import { installAthenaRendererHandler, registerAthenaRendererScheme, setAthenaArtifactResolver } from './rendererProtocol'
import { developmentUserDataPath } from './developmentPaths'
import { TaskNotifications } from './ai/taskNotifications'
import { cursorMedia } from './media/cursorMedia'
import { MediaRegistry } from './media/registry'
import { MediaService } from './media/mediaService'
import { GeneratedArtifactManager } from './ai/artifactService'
import { StartupSplash } from './startupSplash'
import { startupIntro, startupIntroIdentity } from './startupIntro'

if (process.argv.includes('--athena-browser-worker')) {
  void import('./ai/browserWorker').then(({ runBrowserWorker }) => runBrowserWorker())
} else {
app.setName('Athena')
registerAthenaRendererScheme()
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')
// Development and packaged Athena must not share Electron's single-instance
// lock or write the same settings database while both are open. The explicit
// integration-test profile remains the highest-priority override.
if (!app.isPackaged) {
  const developmentData = developmentUserDataPath(app.getPath('appData'), process.env.ATHENA_TEST_DATA)
  mkdirSync(developmentData, { recursive: true, mode: 0o700 })
  app.setPath('userData', developmentData)
}
const lock = app.requestSingleInstanceLock()
let controller: AthenaController | undefined
let chat: ChatController | undefined
let disposeProjectGit = () => {}
let voiceDesktopLocked = false
const automationFocus=new ForegroundWatch()
let interactionOverlay:InteractionOverlay|undefined
let voiceBrowser: VoiceBrowser | undefined
let companion: ChatController | undefined
let athenaChat: ChatController | undefined
let companionAgentTools: AgentTools | undefined
let athenaChatAgentTools: AgentTools | undefined
let companionCapture: ScreenCaptureTools | undefined
let athenaChatCapture: ScreenCaptureTools | undefined
let agentTools: AgentTools | undefined
let tray: Tray | undefined
let voice: VoiceController | undefined
let handsFree: HandsFreeController | undefined
let closeLocal: (()=>Promise<void>) | undefined
let closeCursor: (() => Promise<void>) | undefined
let closeAntigravity: (() => Promise<void>) | undefined
let closeCodex: (()=>Promise<void>) | undefined
let closeLiveVoice: (()=>Promise<void>) | undefined
let audioDevices: AudioDeviceService | undefined
let meetings: MeetingService | undefined
let speech: SpeechController | undefined
let localVoice: SelectedLocalSpeech | undefined
let desktopActions: DesktopTools | undefined
let screenCapture: ScreenCaptureTools | undefined
let taskNotifications: TaskNotifications | undefined
let startup: StartupSplash | undefined
let localSearch: SearxngRuntime | undefined
if (!lock) app.quit()
else {
  let quitting = false
  let cleanupFinished = false
  app.on('second-instance', () => controller?.windows.showControl())
  void app.whenReady().then(async () => {
    if (quitting) return
    installAthenaRendererHandler()
    session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
    session.defaultSession.setPermissionCheckHandler(() => false)
    startup = new StartupSplash(process.env.ATHENA_SPLASH_DURATION_SECONDS, message => {
      log('application.start_failed')
      dialog.showErrorBox('Athena could not start', message)
      app.quit()
    })
    const intro = startupIntro(app.getPath('userData'), startupIntroIdentity(app.getVersion(), app.getAppPath(), app.isPackaged))
    startup.create(intro.show, intro.markPresented)
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      { label: 'Athena', submenu: [{ role: 'about' }, { type: 'separator' }, { label: 'Settings…', accelerator: 'CmdOrCtrl+,', click: () => controller?.command('open-settings') }, { role: 'hide' }, { role: 'quit' }] },
      { label: 'Edit', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
      { label: 'Window', submenu: [{ role: 'minimize' }, { label: 'Open Athena', click: () => controller?.command('open-control') }] },
    ]))
    const usageLedger = new UsageLedger(app.getPath('userData'))
    usageLedger.importHistory(app.getPath('userData'))
    const providerUsage = new ProviderUsageService(usageLedger, app.getPath('userData'))
    let webSearch!: WebSearchService
    let thirdPartyInference!: ThirdPartyInferenceService
    const ai = new AIConfiguration(new KeychainCredentialStore(), new OpenAIConnection(), () => { webSearch?.clearOpenAIValidation(); voice?.cancel('AI configuration changed. Please record again.'); chat?.stopAll('AI configuration changed. Send a new message or retry.') })
    webSearch = new WebSearchService(new BraveSearchCredentialStore())
    thirdPartyInference = new ThirdPartyInferenceService(join(app.getPath('userData'),'third-party-inference'), () => {
      voice?.cancel('Inference profiles changed. Please record again.')
      chat?.stopAll('Inference profiles changed. Continue the preserved task using the current provider.')
    })
    const resolveOpenAIWebSearch = async (requestedModel: string | null) => {
      const connection = await ai.getStatus()
      if (!connection.status.hasKey) return { model: null, validated: false, note: 'Configure an OpenAI API key in Settings → AI. ChatGPT Subscription authentication does not grant Responses API access.' }
      if (!connection.status.active) return { model: null, validated: false, note: 'Verify the OpenAI API key in Settings → AI before testing Responses web search.' }
      const model = requestedModel ?? controller?.settings.webAccess.openAIModel ?? connection.status.model
      if (!model) return { model: null, validated: false, note: 'Select an available OpenAI API model in Settings → AI before testing web search. This search model is independent of the active chat provider.' }
      if (!connection.status.models.includes(model)) return { model: null, validated: false, note: `The selected OpenAI search model (${model}) is not in this API key’s available-model catalog. Choose another model in Settings → AI → Tools & Web Access.` }
      const config = await ai.getActiveConfiguration(model)
      const validated = webSearch.isOpenAIValidated(config.apiKey, config.model)
      return { apiKey: config.apiKey, model: config.model, validated, note: validated
        ? undefined
        : `OpenAI Responses web search has not yet been verified for ${config.model}. Test it here, or let the first requested search verify it automatically; Athena will not switch to Brave.` }
    }
    // Each ChatGPT provider is constructed with an immutable account token/model
    // snapshot for the whole request. Account settings therefore affect the
    // next request without cancelling or retargeting work already in flight.
    const chatGPT = new ChatGPTAuth()
    const codexVoiceCwd=join(app.getPath('userData'),'codex-voice-workspaces')
    const codexCLI = new CodexCLIService(app.getVersion(),codexVoiceCwd)
    closeCodex = () => codexCLI.shutdown()
    const claudeAPI = new ClaudeAPIConfiguration(new ClaudeCredentialStore(), undefined, () => { voice?.cancel('AI configuration changed. Please record again.'); chat?.stopAll('AI configuration changed. Send a new message or retry.') })
    const cursorACP = new CursorACPService(undefined, undefined, undefined, join(app.getPath('userData'), 'cursor-cli-status.json'))
    closeCursor = () => cursorACP.shutdown()
    const cursorGeneralWorkspace = new CursorGeneralWorkspace(app.getPath('userData'), new WorkspaceGrants(join(app.getPath('userData'), 'cursor-general-workspace-grants')))
    const permissions = new PermissionService(new PermissionRepository(app.getPath('userData')), new MacOSPermissionAdapter(), () => {
      const mode = controller?.settings.aiMode
      if (mode === 'unconfigured' || mode === 'local') return 'unknown'
      return mode === 'subscription' ? `subscription:${chatGPT.selectedAccountId() ?? 'disconnected'}` : mode ?? 'unknown'
    })
    const applications = new ApplicationDetectionController(new MacOSApplicationDetectionService(), () => permissions.isCapabilityAllowed('applicationDetection'))
    const copilot = new CopilotService(join(app.getPath('userData'), 'copilot'))
    app.once('before-quit', () => { void copilot.shutdown() })
    const antigravityACP = new AntigravityACPService(app.getPath('userData'))
    closeAntigravity = () => antigravityACP.shutdown()
    const antigravityGeneralWorkspace = new AntigravityGeneralWorkspace(app.getPath('userData'))
    const modelRoot = join(app.getPath('userData'),'athena-local','gguf')
    const hubCredential = new ModelHubCredential(modelRoot)
    const localChanged = (catalog:boolean) => {
      const win=controller?.windows.control
      if (win && !win.isDestroyed()) win.webContents.send(IPC.localProgress,{model:'',status:catalog?'catalog':'runtime',done:catalog})
    }
    const developmentRoot = basename(app.getAppPath()) === 'out-dev' ? dirname(app.getAppPath()) : app.getAppPath()
    const llama = new LlamaServer(app.isPackaged ? join(process.resourcesPath,'llama-runtime') : join(developmentRoot,'build','llama-runtime',process.platform+'-'+process.arch),
      app.isPackaged ? join(process.resourcesPath,'llama-supervisor.cjs') : join(developmentRoot,'scripts','llama-supervisor.cjs'),()=>localChanged(false))
    const managed = new ManagedModels(modelRoot,llama,()=>controller!.settings.localAI,localChanged,()=>hubCredential.read())
    closeLocal = async () => { await Promise.allSettled([llama.dispose(),managed.pause()]) }
    const unifiedAccounts = new UnifiedAccounts({ local:()=>({route:localRoute,name:'Local Models',enabled:true,state:llama.available?'connected':'unavailable',
      models:managed.list().filter(model=>model.usable && model.capabilities.includes('completion')).map(model=>({id:model.name,label:model.label ?? model.name,efforts:[],available:true,capabilities:model.capabilities,
        localState:llama.status.model===model.name?llama.status.state:'installed',contextLimits:{contextWindow:model.contextLength,source:'reported'}}))}), ai, codex: codexCLI, chatGPT, cursor: cursorACP, copilot, claude: claudeAPI, antigravity: antigravityACP, thirdParty: thirdPartyInference }, () => controller?.settings.unifiedAccountEnabled ?? {})
    const filesAllowed = () => permissions.isCapabilityAllowed('personalFiles')
    const workspaces = new WorkspaceService(filesAllowed, new WorkspaceGrants(app.getPath('userData')), () => permissions.filesystemMode())
    const slashCommands = new SlashCommandService(workspaces, app.getPath('userData'), filesAllowed)
    const attachments = new AttachmentService(app.getPath('userData'), filesAllowed, decodeAttachmentImage)
    const artifacts = new GeneratedArtifactManager(join(app.getPath('userData'), 'athena-artifacts'))
    setAthenaArtifactResolver(async token => artifacts.readAssetToken(token))
    const ollama = new OllamaService(() => controller?.settings.localAI.endpoint ?? 'http://127.0.0.1:11434')
    const academy = new AcademyService(join(app.getPath('userData'), 'athena-local', 'academy'), ollama)
    const academyIntegrations = new AcademyIntegrations()
    const academyStudio = new AcademyStudio(join(app.getPath('userData'), 'athena-local', 'academy'), ollama)
    const academyTraining = new AcademyTraining(join(app.getPath('userData'), 'athena-local', 'academy', 'training'))
    const mlx = new MLXInference(join(app.getPath('userData'), 'athena-local', 'mlx-inference'))
    academyTraining.mlx = mlx; ollama.mlx = mlx
    ollama.managed = managed
    ollama.managedStatus = localStatusReader(managed,hubCredential,()=>controller!.settings.localAI,()=>mlx.list().map(m=>mlx.metadata(m.id)))
    ollama.hubCredential = hubCredential
    app.once('before-quit', () => mlx.cancel())
    let context: ChatContextService
    let companionContext: ChatContextService
    let athenaChatContext: ChatContextService
    let companionModel: LocalModel | undefined
    const athenaChatModels = new Map<string, LocalModel>()
    let athenaChatVisible = false
    let narrator: ActionNarrator | undefined
    const voiceSubmissions = new Map<string,string>()
    let floatingMediaRequest: string | undefined
    const chatProvider = (conversation: import('./ai/conversationRepository').Conversation) =>
      chatExecutionProvider(conversation.config.accountRoute, conversation.nativeCodex ? 'subscription' : controller!.settings.aiMode)
    const currentChatProvider = () => chat?.activeExecution()?.execution?.routing?.provider ?? chatProvider(chat!.current())
    const publishOnlineChat = publishChatUpdates(update => {
      const window = controller?.windows.control
      if (window && !window.isDestroyed()) window.webContents.send(IPC.chatChanged, update)
    })
    chat = new ChatController({
      executionProvider: chatProvider,
      requiresChatComputer: (session, text) => wantsChatTools(session, text),
      defaultAccountRoute: provider => provider === 'third-party' && controller!.settings.thirdPartyConnectionId
        ? { provider, accountId: controller!.settings.thirdPartyConnectionId } : undefined,
      prepareACPComputer: (session, user, signal) => wantsChatTools(session, user.content)
        ? makeChatComputerTurn(session, user.content, user.id, signal) : undefined,
      resolveComputerCommand:(session,text,id,signal)=>session.config.accountRoute?.provider !== 'local' && chatComputerInstruction(text) && /\b(?:Athena|conversation|chat)\b/i.test(text) && !/\b(?:browser|Chrome|screen|window|desktop|YouTube)\b/i.test(text)
        ? context.resolveNativeVoiceCommand(session,text,id,signal,false) : Promise.resolve({handled:false}),
      mediaChanged: job => {
        if(job.requestId!==floatingMediaRequest) return
        controller?.setVoiceMedia(job)
        if(['failed','stopped','ready'].includes(job.status))floatingMediaRequest=undefined
      },
      contextDefaults: () => controller!.settings.aiContext,
      rememberedPermissions: permissions.remembered,
      origin: 'online-chat',
      maxConcurrent: () => controller?.settings.backgroundTasks.enabled ? controller.settings.backgroundTasks.maxConcurrent : 1,
      isViewed: sessionId => chat?.snapshot().sessionId === sessionId && Boolean(controller?.windows.control.isVisible() && controller.windows.control.isFocused()),
      unreadChanged: count => taskNotifications?.badge(count),
      executionEnded: event => taskNotifications?.completed(event),
      visualTurn: reply => controller?.coreActivity.chat(reply),
      taskEnded: (sessionId,reply) => {
        controller?.coreActivity.chat(reply)
        const messages = chat?.getSession(sessionId)?.messages
        const index = messages?.findIndex(m=>m.id===reply.id) ?? -1
        const parent = index>0 ? messages?.[index-1] : undefined
        const id = parent && voiceSubmissions.get(parent.id)
        if (!parent || !id) return
        voiceSubmissions.delete(parent.id)
        const floating = controller?.windows.floating
        if (floating && !floating.isDestroyed() && !voiceDesktopLocked && controller?.settings.computerUse.voice && controller.settings.computerUse.enabled)
          floating.webContents.send(IPC.voiceSubmissionEnded,id,reply.status==='complete')
      },
      approvalChanged: event => taskNotifications?.approval(event),
      activityImagesAllowed: filesAllowed,
      storeArtifact: input => artifacts.store(input.name, input.mimeType, input.bytes, { provider: input.provider }),
      childModel: config => config.accountRoute && config.model ? unifiedAccounts.model(config.accountRoute, config.model) : undefined,
      accountIdentity: async () => {
        const bound = chat?.activeExecution()?.execution?.routing
        const route = chat?.current().config.accountRoute
        if (bound?.accountId) return `${bound.provider}:${bound.accountId}`
        if (route) return `${route.provider}:${route.accountId}`
        const mode = currentChatProvider()
        if (mode === 'copilot') return copilot.identity()
        if (mode === 'subscription') {
          const identity = (await codexCLI.status()).identity
          return identity ? `codex:${createHash('sha256').update(identity.trim().toLowerCase()).digest('hex')}` : null
        }
        return null
      },
      usageProviderId: () => {
        const mode = currentChatProvider()
        if (mode === 'local') return 'local-ai'
        if (mode === 'cloud') return 'openai-api'
        if (mode === 'subscription') return 'codex-subscription'
        if (mode === 'claude-api') return 'claude-api'
        if (mode === 'cursor') return 'cursor-subscription'
        if (mode === 'copilot') return 'github-copilot-subscription'
        if (mode === 'antigravity') return 'google-antigravity-subscription'
        if (mode === 'third-party') return `third-party:${chat?.activeExecution()?.execution?.routing?.accountId ?? chat?.current().config.accountRoute?.accountId ?? controller!.settings.thirdPartyConnectionId ?? 'unselected'}`
        return 'unknown'
      },
      provider: async (config, child) => {
        const settings = controller!.settings
        const route = config.accountRoute
        const mode = chatExecutionProvider(route, child?.executionProvider ?? settings.aiMode)
        const singleton = { cursor: 'cursor', antigravity: 'antigravity', cloud: 'openai-api', 'claude-api': 'claude-api' } as const
        const configuredAccount = mode in singleton ? singleton[mode as keyof typeof singleton] :
          mode === 'subscription' ? 'codex-local' : mode === 'third-party' ? settings.thirdPartyConnectionId : undefined
        if (mode === 'local') {
          if (route?.accountId !== localRoute.accountId || !config.model) throw new ChatError('Choose an installed local model in the conversation composer.')
          const model=managed.record(config.model)
          if (child?.isolated && child.coding && !managed.metadata(model).capabilities.includes('tools')) throw new ChatError('This local model has no verified tool support.')
          return managed.provider(model.name, (request,project)=>academy.instructionsFor(model.name,request,project))
        }
        if (mode === 'unconfigured') requireOnlineProvider({...settings, aiMode: mode})
        if (route && !unifiedAccounts.isEnabled(route) || !route && configuredAccount && mode !== 'unconfigured' && !unifiedAccounts.isEnabled({provider:mode,accountId:configuredAccount})) throw new ChatError('This account is disabled. Re-enable it in Settings → AI or choose another enabled model. The conversation history is preserved.')
        if (route) {
          if (route.provider in singleton && configuredAccount !== route.accountId) throw new ChatError('The selected account reference is invalid. Choose its model again from the connected account catalog.')
        }
        requireOnlineHistory(settings, chat!.current().messages)
        if (child?.isolated && mode === 'cursor') throw new ChatError('Cursor’s native agent does not expose Athena’s scoped child-tool interface. Independent sub-agents are unavailable with this provider.')
        if (child?.isolated && mode === 'subscription' && child.purpose !== 'voice-planning') throw new ChatError('Codex owns native sub-agent execution. Athena cannot wrap it in a second agent loop.')
        if (child?.isolated && mode !== 'third-party' && !supportsProjectTools(config.model)) throw new ChatError('The requested sub-agent model has no verified application tool support. Select a compatible model in Settings → AI → Sub-agents.')
        if (mode === 'copilot') {
          if (child?.isolated) throw new ChatError('Copilot sub-agent budget enforcement is not yet supported. No child was launched.')
          const { account, models } = await copilot.active()
          if (!unifiedAccounts.isEnabled({provider:'copilot',accountId:account.id})) throw new ChatError('This GitHub Copilot account is disabled in Athena.')
          if (route && route.accountId !== account.id) throw new ChatError('The selected GitHub Copilot account changed. Reconnect it in Settings → AI.')
          if (route && !models.some(item => item.id === config.model)) throw new ChatError('This model is no longer available in the selected GitHub Copilot account. Refresh its model catalog.')
          const model = config.model ?? models[0]?.id
          if (!model) throw new ChatError('Select an available Copilot model.')
          return new CopilotProvider(copilot, model, account.id)
        }
        if (mode === 'subscription') {
          // The separate voice planner is not a main-text Codex conversation.
          if(child?.purpose === 'voice-planning') {
            const {accessToken,model,accountId,requestIdentity,contextWindow}=await chatGPT.activeModel(config.model,route?.accountId==='codex-local'?undefined:route?.accountId)
            return new OpenAIProvider(accessToken,model,undefined,settings.aiGeneration,true,rejected=>chatGPT.accessTokenForRound(accountId,rejected),requestIdentity,usageLedger.forAccount('chatgpt-subscription',accountId),contextWindow)
          }
          const status = await codexCLI.status()
          if (!status.authenticated || !status.identity) throw new ChatError(`${status.message} No alternate execution path or API billing was used.`)
          if (route?.accountId !== 'codex-local') {
            const account = (await chatGPT.status()).accounts.find(a => route ? a.id === route.accountId : a.active)
            if ((route || account) && account?.email?.toLowerCase() !== status.identity.toLowerCase()) throw new ChatError('Sign in to Codex with the selected ChatGPT account, or explicitly select the Codex account in the model menu. No account was substituted.')
          }
          if (status.modelCatalog !== 'verified') throw new ChatError(status.message)
          const model = config.model ?? status.defaultModel
          if (!model || !status.models.some(entry => entry.id === model)) throw new ChatError('Select a model from the Codex catalog. The previous model was not silently replaced.')
          return new CodexAppServerProvider(codexCLI, model, status.identity)
        }
        if (mode === 'claude-api') {
          if (child?.isolated && config.contextSettings?.taskSpendLimitUsd != null) throw new ChatError('Athena cannot enforce a dollar cap with the current Claude adapter. This capped sub-agent was not launched.')
          if (route && !config.model) throw new ChatError('Select a Claude API model for this conversation.')
          const { apiKey, model, capacity } = await claudeAPI.getActiveConfiguration(config.model)
          if (route && model !== config.model) throw new ChatError('The selected Claude API model is unavailable. Refresh its model catalog and choose a model again.')
          if (child?.isolated && model !== config.model) throw new ChatError('The requested Claude sub-agent model is unavailable. No fallback model was used.')
          const efforts = knownReasoningEfforts('claude-api', model)
          if (config.effort !== 'auto' && !efforts?.includes(config.effort)) throw new ChatError('The selected Claude model does not advertise that reasoning effort. Choose a supported level or Auto.')
          const reasoning = config.effort === 'auto' ? undefined : { output_config: { effort: config.effort } }
          return new ClaudeAPIProvider(apiKey, model, undefined, { reasoning, ...capacity })
        }
        if (mode === 'cursor') {
          const sessionId = chat!.current().id
          const workspace = chat!.current().workspaces[0]
          if (workspace && !workspaces.authorized(workspace.id)) throw new ChatError('The project attached to this conversation is unavailable or no longer authorized. Reconnect that folder before continuing; Athena will not switch to another project.')
          const cursorStatus = await cursorACP.status()
          if (!cursorStatus.authenticated && cursorStatus.authenticationStatus !== 'unknown') throw new ChatError('Cursor CLI reports that it is not signed in. Connect it in Settings → AI. Athena will not switch providers automatically.')
          if (route && (!config.model || !cursorModelAvailable(cursorStatus, config.model))) throw new ChatError('The selected Cursor model is unavailable for this account. Refresh its model catalog in Settings → AI.')
          let root: string
          let assertWorkspace: () => Promise<void>
          if (workspace) {
            root = await workspaces.authorizedRoot(workspace.id)
            assertWorkspace = async () => {
              const current = chat!.getSession(sessionId)
              if (!current || current.workspaces[0]?.id !== workspace.id || !workspaces.authorized(workspace.id) || await workspaces.authorizedRoot(workspace.id) !== root) throw new ChatError('The active project authorization changed. Cursor stopped before accessing another folder.')
            }
          } else {
            const managed = await cursorGeneralWorkspace.authorize(sessionId)
            root = managed.root
            assertWorkspace = async () => {
              const current = chat!.getSession(sessionId)
              if (!current || current.workspaces.length) throw new ChatError('The active conversation workspace changed. Cursor stopped this request before entering another folder.')
              await managed.assertAccess()
            }
          }
          const requested = config.model ?? config.cursorModel
          if (requested && !cursorModelAvailable(cursorStatus, requested)) throw new ChatError('The selected model is unavailable from the active Cursor account. Refresh the catalog and choose an available model.')
          const model = requested ?? resolveCursorModel(cursorStatus, null)
          if (cursorStatus.modelCatalogAvailable && !model) throw new ChatError('Select an available Cursor model in this conversation before sending a request. Cursor did not provide a reliable default.')
          return new CursorACPProvider(cursorACP, root, config.agentMode === 'read-only', cursorStatus.identity, model,
            assertWorkspace, undefined, undefined, () => artifacts.prepareProviderOutput(root, 'images'))
        }
        if (mode === 'antigravity') {
          if (child?.purpose === 'voice-planning') throw new ChatError('Antigravity personal sign-in is available in interactive chat. Choose a supported voice planner in Settings.')
          if (child?.isolated) throw new ChatError('Antigravity ACP does not expose Athena’s bounded sub-agent interface. No child task was started.')
          if (route) {
            const status = await antigravityACP.status()
            if (status.authState !== 'authenticated' || !config.model || !status.models.some(model => model.id === config.model)) throw new ChatError('The selected Google Antigravity model is unavailable. Reconnect the account or refresh its model catalog.')
          }
          const sessionId = chat!.current().id
          const workspace = chat!.current().workspaces[0]
          let root: string
          let assertWorkspace: () => Promise<void>
          if (workspace) {
            if (!workspaces.authorized(workspace.id)) throw new ChatError('The attached project is no longer authorized. Reconnect it before using Antigravity.')
            root = await workspaces.authorizedRoot(workspace.id)
            assertWorkspace = async () => {
              const current = chat!.getSession(sessionId)
              if (current?.workspaces[0]?.id !== workspace.id || !workspaces.authorized(workspace.id) || await workspaces.authorizedRoot(workspace.id) !== root) throw new ChatError('The project authorization changed. Antigravity stopped before accessing another folder.')
            }
          } else {
            const managed = await antigravityGeneralWorkspace.authorize(sessionId)
            root = managed.root
            assertWorkspace = async () => {
              if (chat!.getSession(sessionId)?.workspaces.length !== 0) throw new ChatError('The conversation workspace changed. Antigravity stopped before accessing another folder.')
              await managed.assertAccess()
            }
          }
          return new AntigravityProvider(antigravityACP, root, config.model, assertWorkspace, config.effort)
        }
        if(mode==='third-party') {
          const disabledProfile = route ? (await thirdPartyInference.list()).find(profile => profile.id === route.accountId && !profile.enabled) : undefined
          if (disabledProfile) throw new ChatError('This third-party inference account is disabled. Re-enable it in Settings → AI or choose another enabled model.')
          const profile=await thirdPartyInference.active(route?.accountId ?? settings.thirdPartyConnectionId)
          if(!profile) throw new ChatError('Select an enabled, tested third-party inference connection in Settings → AI.')
          const model=config.model??profile.defaultModel
          if(!model||!profile.models.some(item=>item.id===model&&item.enabled)) throw new ChatError('Select an enabled model for this third-party inference profile in Settings → AI, then choose it in the conversation.')
          if(!inferenceCatalogSelectable(profile)) throw new ChatError('Test the selected third-party connection before sending a request.')
          if (child?.isolated && child.coding) await thirdPartyInference.verifyProjectTools(profile, model)
          return new ThirdPartyAIProvider(thirdPartyInference,profile,model)
        }
        if (mode !== 'cloud') throw new ChatError('Select a connected provider for this conversation. No provider fallback was used.')
        const apiStatus = await ai.getStatus()
        if (config.model && (!apiStatus.status.active || !apiStatus.status.models.includes(config.model))) throw new ChatError('The selected OpenAI API model is unavailable. Refresh its model catalog or reconnect the API account.')
        if (child?.isolated && (!config.model || !apiStatus.status.models.includes(config.model))) throw new ChatError('The requested OpenAI sub-agent model is unavailable in this account. No fallback model was used.')
        const selectedModel = config.model && apiStatus.status.models.includes(config.model) ? config.model : apiStatus.status.model
        const { apiKey, model } = await ai.getActiveConfiguration(selectedModel)
        return new OpenAIProvider(apiKey, model, undefined, settings.aiGeneration, false, undefined, {}, usageLedger.forAccount('openai-api', apiUsageAccount(apiKey)))
      },
      // API-key checkpoints may contain encrypted provider state. Never reuse
      // one with a distinct ChatGPT OAuth account, even for the same model ID.
      useCheckpoint: () => currentChatProvider() === 'cloud',
      effectiveModel: () => chat?.current().config.accountRoute ? chat.current().config.model : controller?.settings.aiMode === 'cursor' ? chat?.current().config.model ?? 'cursor-managed' : controller?.settings.aiMode === 'antigravity' ? chat?.current().config.model ?? null : controller?.settings.aiMode === 'subscription' ? chat?.current().config.model ?? null : controller?.settings.aiMode==='third-party'?chat?.current().config.model??null:null,
      modelSupportsEffort: (model, effort, route) => {
        if (route?.provider === 'local') return effort === 'auto'
        if ((route?.provider ?? controller?.settings.aiMode) === 'antigravity') return antigravityACP.supportsEffortCached(model ?? '', effort)
        if (route?.provider === 'cloud' || !route && controller?.settings.aiMode === 'cloud') {
          if (effort === 'auto') return true
          const advertised = route ? unifiedAccounts.model(route, model ?? '')?.efforts : undefined
          return (advertised ?? knownReasoningEfforts('cloud', model))?.includes(effort) ?? false
        }
        if (route && ['third-party', 'cursor', 'copilot', 'claude-api'].includes(route.provider)) {
          const advertised = unifiedAccounts.model(route, model ?? '')?.efforts
          // Auto means “let the provider decide” and sends no explicit effort
          // value, so it remains valid even when the model explicitly reports
          // no configurable effort levels.
          if (effort === 'auto') return true
          return advertised !== undefined ? advertised.includes(effort) : Boolean(knownReasoningEfforts(route.provider, model)?.includes(effort))
        }
        if ((route?.provider ?? controller?.settings.aiMode) === 'subscription') return codexCLI.supportsEffortCached(model ?? '', effort)
        const provider = route?.provider ?? (controller?.settings.aiMode === 'subscription' ? 'subscription' : controller?.settings.aiMode)
        const trusted = knownReasoningEfforts(provider, model)
        return trusted ? trusted.includes(effort) : undefined
      },
      voiceApproval:(request,signal)=>confirmVoiceOperation(request,signal),
      voiceTimeoutMs: () => (controller?.settings.voiceInteraction.aiResponseTimeoutSeconds ?? 120) * 1000,
      adaptiveVoiceReasoning: () => controller?.settings.voiceInteraction.adaptiveVoiceReasoning ?? true,
      nativeHistoryPages: async function* (conversation) {
        const state = conversation.nativeCodex!
        const connection = await codexCLI.connection(), account = await codexCLI.account(connection)
        if (state.account !== `${connection.accountId ?? account.email}:${account.email}`) throw new ChatError('Codex account changed. Restore the thread account before reading history.')
        await codexCLI.assertChatThread(state.threadId)
        const history = await codexCLI.turns(state.threadId)
        for (const turn of history.data.toReversed()) {
          const message = conversation.messages.find(entry => entry.nativeTurnId === turn.id)
          if (turn.status === 'inProgress' || message?.nativeHistorySynced) continue
          if (!message && turn.id !== state.turnId) continue
          for await (const items of codexCLI.itemPages(state.threadId, turn.id)) yield {turn, items}
          yield {turn, items: [], done: true}
        }
      },
      codexVideoRoots: async conversation => {
        const granted = await Promise.all(conversation.workspaces.filter(workspace => workspace.id !== FULL_MAC_WORKSPACE_ID)
          .map(workspace => workspaces.authorizedRoot(workspace.id).catch(() => undefined)))
        const roots = granted.filter((root): root is string => root !== undefined)
        const managed = await realpath(join(app.getPath('userData'), 'codex-workspaces')).catch(() => undefined)
        if (managed && /^[\da-f-]{36}$/i.test(conversation.id)) {
          const directory = join(managed, conversation.id)
          if (await realpath(directory).catch(() => undefined) === directory) roots.push(directory)
        }
        return roots
      },
      releaseCursor: id => cursorACP.releaseSession(id),
      releaseAntigravity: id => { void antigravityACP.releaseSession(id) },
      prepareACPAttachments: async (conversation, user, signal) => {
        const files = []
        let remaining = ACP_FRAME_BYTES
        for (const attachment of user.attachments ?? []) {
          signal.throwIfAborted()
          if (attachment.kind === 'video') throw new ChatError('Video input is unavailable for this ACP connection. Remove the video before sending.')
          const size = attachment.kind === 'image' ? 4 * Math.ceil(attachment.size / 3) : attachment.characters
          if (size > remaining) throw new ChatError('These attachments exceed Athena’s 32 MiB ACP limit. Split the request before sending.')
          const file = await attachments.prepare(conversation.id, attachment)
          remaining -= Buffer.byteLength(file.data)
          files.push(file)
        }
        return files
      },
      prepareNative: async (conversation, messages, signal) => {
        signal.throwIfAborted()
        const roots = await Promise.all(conversation.workspaces.map(w => workspaces.authorizedRoot(w.id)))
        let cwd = roots[0]
        if (!cwd) {
          const safe = join(app.getPath('userData'), 'codex-workspaces', conversation.id)
          await mkdir(safe, {recursive:true, mode:0o700}); cwd = await realpath(safe)
          roots.push(cwd)
        }
        const files = []
        for (const attachment of messages.findLast(m=>m.role==='user')?.attachments ?? []) {
          signal.throwIfAborted()
          files.push(await attachments.prepareForCodex(conversation.id, attachment))
        }
        const user = messages.findLast(message=>message.role==='user')
        const previous = user?.queuedFrom ? conversation.messages.find(m=>m.id===user.queuedFrom) : undefined
        const checkpoint = previous?.execution?.browserCheckpoint
        const resume = user && checkpoint?.nextMessageId===user.id ? checkpoint : undefined
        if (resume && (!conversation.nativeCodex?.threadId || conversation.nativeCodex.threadId!==previous?.execution?.routing?.nativeSessionId))
          throw new ChatError('The original native thread is unavailable. Browser verification remains unfinished.')
        const objective=resume?.objective ?? user?.content ?? ''
        const computerUnavailable = controller!.settings.strictOffline ? 'Strict Offline Mode blocks online chat computer use.'
          : !controller!.settings.computerUse.enabled ? 'Computer use is disabled in Athena settings.' : undefined
        const computer = computerUnavailable ? undefined : prepareChatComputerCatalog(conversation, objective, signal, resume)
        if (resume) {
          if (!computer?.verifyContinuationTarget) throw new ChatError('Restore computer access and the authorized tab to continue the saved browser verification.')
          try { await computer.verifyContinuationTarget(signal) }
          catch (error) {
            await computer.dispose?.()
            throw error
          }
        }
        return {cwd, writableRoots:roots, computer, computerUnavailable, context:{attachments:files.map(a=>a.kind==='pdf'?{...a,kind:'text' as const}:a),repositoryText:'',sources:[]}}
      },
      prepare: (conversation, messages, signal, voiceOnly) => context.prepare(conversation, messages, signal, voiceOnly),
      resolveCommand: (conversation, command, text, signal) => slashCommands.resolve(conversation, command, text, signal),
      authorized: (id) => workspaces.authorized(id),
      workspaceRoot: id => workspaces.authorizedRoot(id),
      workspaceOnly: () => workspaces.filesystemMode() === 'project-only',
      phase: () => { /* Online requests do not own the companion's animation lane. */ },
      borrowSnapshots: true,
      changed: (snapshot, streamingMessageId) => {
        voice?.reconcile()
        publishOnlineChat(snapshot, streamingMessageId)
      },
    }, new ConversationRepository(app.getPath('userData')))
    await workspaces.restore(chat.workspaceReferences())
    if (quitting) return
    controller = new AthenaController(new SettingsRepository(app.getPath('userData')), startup)
    localSearch = new SearxngRuntime(join(app.getPath('userData'), 'search'), app.isPackaged ? join(process.resourcesPath, 'search-runtime') : join(app.getAppPath().endsWith('out-dev') ? dirname(app.getAppPath()) : app.getAppPath(), 'build', 'search-runtime', `${process.platform}-${process.arch}`))
    webSearch.configure(() => controller!.settings, localSearch)
    void localSearch.initialize().then(() => webSearch.reconcile())
    // Hydrate the non-secret Cursor status hint once at application startup.
    // This discovers an existing official CLI login after an upgrade or before
    // the first Settings visit; subsequent page visits remain cache-only.
    if (controller.settings.aiMode === 'cursor') void cursorACP.status().catch(() => {})
    taskNotifications = new TaskNotifications(() => controller?.windows.control, () => controller!.settings, route => {
      if (route.source === 'local') { controller?.windows.showControl('my-athena-chat'); athenaChat?.command({ action: 'switch', id: route.sessionId }) }
      else if (route.source === 'companion') { controller?.windows.showControl('companion'); companion?.command({ action: 'switch', id: route.sessionId }) }
      else { controller?.command('open-chat'); chat?.command({ action: 'switch', id: route.sessionId }); if(route.mediaMessageId)chat?.focusMedia(route.mediaMessageId) }
    }, join(app.getPath('userData'), 'notifications', 'approvals.json'))
    taskNotifications.badge(chat.unreadCompletions())
    controller.windows.control.on('focus', () => chat?.markViewed())
    const companionDirectory = join(app.getPath('userData'), 'athena-local', 'companion')
    const companionWorkspaces = new WorkspaceService(filesAllowed, new WorkspaceGrants(companionDirectory), () => permissions.filesystemModeFor('local'))
    const companionAttachments = new AttachmentService(companionDirectory, filesAllowed, decodeAttachmentImage)
    const companionCommands = new SlashCommandService(companionWorkspaces, companionDirectory, filesAllowed)
    const localActivity = new LocalActivityBridge(() => controller, () => athenaChatVisible && controller!.settings.athenaChatAvatarLinked ? athenaChat!.selectedSessionId() : companion!.selectedSessionId())
    const reconcileLocalActivity = () => {
      localActivity.reset()
      const active = athenaChatVisible && controller!.settings.athenaChatAvatarLinked ? athenaChat : companion
      const snapshot = active?.snapshot()
      if (snapshot && snapshot.phase !== 'idle') { localActivity.phase(snapshot.phase, snapshot.ownership); localActivity.activity(snapshot) }
    }
    const automationAudit = new AutomationAuditLog(join(app.getPath('userData'), 'automation'))
    const toolDialogs = new AsyncLocalStorage<string[]>()
    let approvalLane:Promise<unknown>=Promise.resolve()
    const showApproval=<T>(signal:AbortSignal,open:()=>Promise<T>):Promise<T>=>{
      const next=approvalLane.then(async()=>{
        signal.throwIfAborted()
        controller!.windows.dialogActive=true
        try{return await open()}finally{controller!.windows.dialogActive=false}
      })
      approvalLane=next.catch(()=>{})
      return next
    }
    const approvalParent=()=>controller!.windows.panel.isVisible() ? controller!.windows.panel : controller!.windows.control
    const confirmVoiceOperation = async (request: { title: string; description: string; allowLabel?:string }, signal: AbortSignal) => {
      signal.throwIfAborted()
      const kind=request.title==='Allow routine control of this browser tab?'?'tab access':
        request.title==='Share this context with Codex?'?'structured context':
        request.title==='Share this window with Codex?'?'window sharing':'action approval'
      return showApproval(signal,async()=>{
        toolDialogs.getStore()?.push(kind)
        const result = await dialog.showMessageBox(approvalParent(), { type: 'question', title: request.title, message: request.title, detail: request.description, buttons: ['Deny', request.allowLabel ?? 'Allow once'], defaultId: 0, cancelId: 0, noLink: true, signal })
        return result.response === 1 && !signal.aborted
      })
    }
    const publishCompanionChat = publishChatUpdates(update => {
      for (const window of [controller!.windows.panel, controller!.windows.floating]) {
        if (!window.isDestroyed()) window.webContents.send(IPC.chatChanged, update)
      }
    })
    companion = new ChatController({
      voiceApproval: confirmVoiceOperation,
      voiceActionAudit: (tool, status, durationMs) => { void automationAudit.record({ actionId: `athena.tool.${tool.replaceAll(/[^a-zA-Z0-9]/g, '')}`, permission: 'shared-executor', status, ...(durationMs === undefined ? {} : { durationMs }) }).catch(() => log('automation.audit_failed', { status })) },
      contextDefaults: () => controller!.settings.aiContext,
      rememberedPermissions: permissions.remembered,
      origin: 'athena-local',
      resource: 'local',
      maxConcurrent: () => 1,
      provider: (config, child) => localCompanionProvider(ollama, controller!.settings, config, child?.isolated, model => { if (!child?.isolated && model.name === controller!.settings.localAI.model) companionModel = model }, model => (request, project) => academy.instructionsFor(model, request, project), app.getPath('userData')),
      useCheckpoint: () => false,
      effectiveModel: () => controller!.settings.localAI.model,
      voiceTimeoutMs: () => controller!.settings.voiceInteraction.aiResponseTimeoutSeconds * 1000,
      adaptiveVoiceReasoning: () => controller!.settings.voiceInteraction.adaptiveVoiceReasoning,
      prepare: (session, messages, signal, voiceOnly) => companionContext.prepare(session, messages, signal, voiceOnly),
      resolveVoiceCommand: async (session, request, requestId, signal) => {
        if (voiceDesktopLocked) return {handled:true,success:false,text:'Unlock your desktop to use voice actions.'}
        const target = chat!.getSession(chat!.selectedSessionId())!
        const openMedia = /^(?:please )?(?:open|show|display) (?:me )?(?:(?:my|the) )?(?:last|latest|previous) (?:generated )?(image|photo|picture|video|clip)[.!?]?$/i.exec(request.trim())
        if (openMedia) {
          signal.throwIfAborted()
          if (!controller!.settings.automationPermissions.internalNavigation) return {handled:true,success:false,text:'Enable Athena navigation to open generated media by voice.'}
          const kind = /video|clip/i.test(openMedia[1]) ? 'video/' : 'image/'
          const last = [...target.messages].reverse().find(m => m.role==='assistant' && m.artifacts?.some(a=>a.mimeType.startsWith(kind)))
          if (!last) return {handled:true,success:false,text:'This conversation has no matching generated media.'}
          controller!.windows.showControl('conversation')
          const focused=chat!.focusMedia(last.id)
          return {handled:true,success:focused,action:'show_media',text:focused?'Opened the generated media in your conversation.':'This media is no longer available.'}
        }
        const op = chat!.mediaIntent(request)
        if (op) {
          signal.throwIfAborted()
          if (!controller!.settings.automationPermissions.externalMessageSubmission) return { handled:true,success:false,text:'Enable External message submission to send a media request to the active conversation.' }
          floatingMediaRequest=requestId
          const result = await chat!.mediaCommand({action:'generate',sessionId:target.id,requestId,operation:op,prompt:request,options:{}})
          const message = target.messages.find(m=>m.mediaJob?.requestId===requestId)
          return {handled:true,success:!!message,action:'generate_media',text:message?'Your generation request is in the active conversation.':('message' in result?result.message:'Media generation could not start.')}
        }
        return companionContext.resolveNativeVoiceCommand(session, request, requestId, signal, true)
      },
      resolveCommand: (session, command, text, signal) => companionCommands.resolve(session, command, text, signal),
      authorized: id => companionWorkspaces.authorized(id),
      workspaceRoot: id => companionWorkspaces.authorizedRoot(id),
      workspaceOnly: () => companionWorkspaces.filesystemMode() === 'project-only',
      phase: (phase, owner, source) => { if (source !== 'floating-voice') localActivity.phase(phase, owner) },
      approvalChanged: event => taskNotifications?.approval({ ...event, source: 'companion' }),
      beforeAction: event => event.ownership?.origin === 'athena-local' ? narrator?.beforeAction(event) ?? Promise.resolve(undefined) : Promise.resolve(undefined),
      visualTurn: reply => controller?.coreActivity.chat(reply),
      taskEnded: (_sessionId, message) => { controller?.coreActivity.chat(message);localActivity.ended(message) },
      activityImagesAllowed: filesAllowed,
      storeArtifact: input => artifacts.store(input.name, input.mimeType, input.bytes, { provider: input.provider }),
      borrowSnapshots: true,
      changed: (snapshot, streamingMessageId) => {
        controller!.setVoiceAutomationProgress(snapshot.automationProgress)
        localActivity.activity(snapshot)
        speech?.reconcile()
        publishCompanionChat(snapshot, streamingMessageId)
      },
    }, new ConversationRepository(companionDirectory))
    const selectCompanionModel = () => {
      const model = controller!.settings.localAI.model
      if (companion!.current().config.model === model) return
      companion!.clearHandsFreeContext()
      const saved = companion!.snapshot().sessions?.find(session => session.config.model === model)
      if (saved) companion!.command({ action: 'switch', id: saved.id })
      else if (companion!.current().messages.length || companion!.current().attachments.length || companion!.current().workspaces.length) companion!.command({ action: 'create' })
      if (model) companion!.command({ action: 'configure-model', id: companion!.current().id, model })
    }
    selectCompanionModel()
    await companionWorkspaces.restore(companion.workspaceReferences())
    if (quitting) return
    const athenaChatDirectory = join(app.getPath('userData'), 'athena-local', 'chat')
    const athenaChatWorkspaces = new WorkspaceService(filesAllowed, new WorkspaceGrants(athenaChatDirectory), () => permissions.filesystemModeFor('local'))
    const athenaChatAttachments = new AttachmentService(athenaChatDirectory, filesAllowed, decodeAttachmentImage)
    const athenaChatCommands = new SlashCommandService(athenaChatWorkspaces, athenaChatDirectory, filesAllowed)
    const publishPrivateChat = publishChatUpdates(update => {
      const window = controller!.windows.control
      if (!window.isDestroyed()) window.webContents.send(IPC.athenaChatChanged, update)
    })
    athenaChat = new ChatController({
      resolveComputerCommand:(session,text,id,signal)=>chatComputerInstruction(text)?athenaChatContext.resolveNativeVoiceCommand(session,text,id,signal,false):Promise.resolve({handled:false}),
      contextDefaults: () => controller!.settings.aiContext,
      rememberedPermissions: permissions.remembered,
      origin: 'athena-local',
      resource: 'local',
      maxConcurrent: () => 1,
      provider: (config, child) => localChatProvider(ollama, controller!.settings, config, child?.isolated, model => athenaChatModels.set(model.name, model), model => (request, project) => academy.instructionsFor(model, request, project), app.getPath('userData')),
      useCheckpoint: () => false,
      effectiveModel: () => athenaChat!.current().config.model,
      prepare: (session, messages, signal, voiceOnly) => athenaChatContext.prepare(session, messages, signal, voiceOnly),
      resolveCommand: (session, command, text, signal) => athenaChatCommands.resolve(session, command, text, signal),
      authorized: id => athenaChatWorkspaces.authorized(id),
      workspaceRoot: id => athenaChatWorkspaces.authorizedRoot(id),
      workspaceOnly: () => athenaChatWorkspaces.filesystemMode() === 'project-only',
      approvalChanged: event => taskNotifications?.approval({ ...event, source: 'local' }),
      phase: (phase, owner) => localActivity.phase(phase, owner),
      visualTurn: reply => controller?.coreActivity.chat(reply),
      taskEnded: (_sessionId, message) => { controller?.coreActivity.chat(message);localActivity.ended(message) },
      activityImagesAllowed: filesAllowed,
      storeArtifact: input => artifacts.store(input.name, input.mimeType, input.bytes, { provider: input.provider }),
      borrowSnapshots: true,
      changed: (snapshot, streamingMessageId) => {
        localActivity.activity(snapshot)
        publishPrivateChat(snapshot, streamingMessageId)
      },
    }, new ConversationRepository(athenaChatDirectory))
    athenaChat.initializeModel(controller.settings.localAI.model)
    await athenaChatWorkspaces.restore(athenaChat.workspaceReferences())
    if (quitting) return
    taskNotifications.reconcile([
      ...chat.pendingApprovals().map(entry => ({ ...entry, source: 'online' as const })),
      ...athenaChat.pendingApprovals().map(entry => ({ ...entry, source: 'local' as const })),
      ...companion.pendingApprovals().map(entry => ({ ...entry, source: 'companion' as const })),
    ])
    const nativeWindowAccess=()=>!voiceDesktopLocked && permissions.isCapabilityAllowed('accessibilityControl') && controller!.settings.automationPermissions.desktopUIInteraction
    const desktopPlatform=process.platform==='win32'?new WindowsDesktopPlatform():new MacOSDesktopPlatform(process.platform,undefined,undefined,nativeWindowAccess)
    const installedApps=new InstalledApplications()
    const trustedInstalled = (target: InstalledApplication) => !voiceDesktopLocked && isInstalledAuthorized(controller!.settings.computerUse, target)
    const verifyInstalled = async (target: InstalledApplication, signal: AbortSignal) => {
      const allowed = (app: InstalledApplication) => trustedInstalled(app) && controller!.settings.computerUse.enabled &&
        controller!.settings.automationPermissions.desktopApplicationControl && permissions.isCapabilityAllowed('applicationDetection') && permissions.isCapabilityAllowed('desktopAutomation')
      if (!allowed(target)) throw new ChatError('Application authorization changed.')
      const verified = await installedApps.verify(target, signal)
      if (!allowed(verified)) throw new ChatError('Application authorization changed.')
      return verified
    }
    const authorizedApplications = new AuthorizedApplications(installedApps, () => controller!.settings.computerUse,
      computerUse => { controller!.updateSettings({ computerUse }) },
      () => !voiceDesktopLocked && permissions.isCapabilityAllowed('applicationDetection'),
      async path => (await app.getFileIcon(path, { size: 'small' })).resize({ width: 24, height: 24 }).toDataURL())
    const desktopContext=new DesktopContext((app,request,signal)=>desktopPlatform.workspace(app,request,signal),signal=>desktopActions!.runningApplications(signal))
    let windowPreview:AutomationPreview|undefined
    interactionOverlay=new InteractionOverlay(()=>controller!.settings.computerUse,target=>(chatPreviews.scope.getStore()?.preview ?? windowPreview)?.mark(target.bounds,target.label,!!target.click))
    controller.windows.clearAutomationFeedback=()=>interactionOverlay?.hide()
    desktopActions = new DesktopTools(desktopPlatform, () => permissions.isCapabilityAllowed('desktopAutomation'), () => controller!.settings.doNotDisturb,
      (sessionId, index) => webSearch!.resultAt(sessionId, index),interactionOverlay,verifyInstalled)
    const foreground=async(signal:AbortSignal)=>{
      const active=(await desktopActions!.runningApplications(signal)).find(a=>a.active)
      if(!active || active.app===app.getName() || active.app==='com.athena.companion')return
      const id=knownApplication(active)
      if(id)return {key:id,name:APPLICATIONS[id].name,id}
      const installed=await installedApps.foreground(active,trustedInstalled,signal)
      return installed ? {key:installed.key,name:installed.name,installed} : undefined
    }
    const canObserveForeground=()=>controller!.settings.computerUse.applicationAwareness && nativeWindowAccess() && controller!.settings.automationPermissions.desktopApplicationControl && permissions.isCapabilityAllowed('applicationDetection') && permissions.isCapabilityAllowed('desktopAutomation')
    const capturePlatform=new MacOSScreenCapture(process.platform,interactionOverlay)
    const canPreview=(target?:import('./desktop/automationPreview').PreviewTarget)=>!voiceDesktopLocked && (!target?.installed || !!controller && isInstalledAuthorized(controller.settings.computerUse,target.installed)) && (!target || !controller?.settings.computerUse.blockedApps.some(id=>(APPLICATIONS[id as AppIdentifier]?.name??id)===target.application)) && !!controller?.settings.computerUse.enabled && controller.settings.computerUse.vision &&
      controller.settings.automationPermissions.screenObservation && permissions.isCapabilityAllowed('screenCapture')
    const preview=windowPreview=new AutomationPreview(capturePlatform,()=>controller!.settings.computerUse,canPreview,frame=>{
      const win=controller?.windows.control
      if(!win || win.isDestroyed() || !controller!.windows.isTrustedURL(win.webContents,win.webContents.getURL()))return
      win.webContents.send(IPC.previewFrame,frame)
    },(id,on)=>controller?.setComputerUseActive('preview:'+id,on))
    ipcMain.on(IPC.previewReady,event=>{
      if(event.sender===controller?.windows.control.webContents && event.senderFrame===event.sender.mainFrame)preview.paint()
    })
    const chatPreviews = new ChatAutomationPreviews({
      capture: capturePlatform, settings: () => controller!.settings.computerUse,
      allowed: target => canPreview(target) && canObserveForeground() && !controller!.settings.strictOffline,
      selected: () => chat?.selectedSessionId(),
      publish: update => {
        const win = controller?.windows.control
        if (win && !win.isDestroyed() && controller!.windows.isTrustedURL(win.webContents, win.webContents.getURL()))
          win.webContents.send(IPC.chatPreviewFrame, update)
      },
      browserSelection: async (pin, capture, signal) => {
        const app = pin.app as BrowserApp
        if (!canObserveForeground() || !browserApps.includes(app) || controller!.settings.computerUse.blockedApps.includes(app)) return
        const observe = (tab?: string) => desktopPlatform.workspace(app, {operation:'observe', tabs:true, details:true,
          pid:pin.pid, window:pin.window, tab}, signal).then(state => workspaceStateSchema.parse(state))
        let state = await observe(pin.tab)
        const window = () => state.pid === pin.pid && state.windows.find(w => w.id === pin.window && w.captureId === capture && !w.hidden && !w.minimized)
        const win = window()
        if (!win) return
        const selected = win.tabs?.filter(t => t.selected)
        if (selected?.length !== 1 || pin.tab && selected[0].id !== pin.tab) return
        const tab = selected[0].id
        if (win.address) return {tab, url:win.address}
        state = await observe(tab)
        const current = window()
        if (current && current.tabs?.some(t => t.selected && t.id === tab)) return {tab, url:current.address}
      },
    })
    ipcMain.on(IPC.chatPreviewCommand, (event, id:unknown, action:ChatPreviewCommand, taskId?:string) => {
      const win = controller?.windows.control
      if (!win || win.isDestroyed() || event.sender !== win.webContents || event.senderFrame !== event.sender.mainFrame ||
          !controller!.windows.isTrustedURL(event.sender, event.sender.getURL()) || typeof id !== 'string' ||
          !['attach','detach','hide','show'].includes(action)) return
      chatPreviews.command(id, action, taskId)
    })
    app.once('before-quit', () => chatPreviews.clear())
    let deviceEpoch=0
    const covered=desktopPlatform instanceof MacOSDesktopPlatform?new CoveredWindowActions({
      workspace:async(target,input,signal)=>typeof target==='string'?desktopPlatform.workspace(target,input,signal):
        desktopPlatform.workspaceInstalled(await verifyInstalled(target,signal),input,signal),
      get preview() { return chatPreviews.scope.getStore()?.preview ?? preview },
      resolveInstalled:async(name,signal)=>{
        if(!canObserveForeground())throw new ChatError('Application Detection and desktop access are required.')
        const installed=await installedApps.resolve(name,()=>true,signal)
        if(controller!.settings.computerUse.blockedApps.some(id=>[installed.key,installed.bundleId,installed.name].includes(id)))throw new ChatError('This application is disabled in Computer use.')
        if(!trustedInstalled(installed)){
          const config=controller!.settings.computerUse
          if(config.authorizedApplications.some(item=>item.key===installed.key && !item.enabled))throw new ChatError(installed.name+' is disabled in Authorized applications.')
          if(!await confirmVoiceOperation({title:'Authorize '+installed.name+'?',description:'Add '+installed.name+' to Athena’s Authorized applications so Athena can use its accessible windows for this and future requests?'},signal))
            throw new ChatError('Application access was declined.')
          if(!isInstalledAuthorized(controller!.settings.computerUse,installed))await authorizedApplications.run({action:'add',key:installed.key})
        }
        return verifyInstalled(installed,signal)
      },
      canCapture:()=>canPreview(),
      routineNavigation:()=>controller!.settings.computerUse.approvalMode==='full-access',
      snapshot:async(pin,signal)=>{if(!canPreview())throw new ChatError('Screen awareness permission is unavailable.');return capturePlatform.snapshotTarget(pin.capture,pin.pid,signal)},
      allowed:(app,mutating)=>{const cfg=controller!.settings
        return !voiceDesktopLocked && !cfg.strictOffline && cfg.computerUse.enabled && cfg.computerUse.backgroundControl &&
          (typeof app==='string'?!cfg.computerUse.blockedApps.includes(app):trustedInstalled(app) && !cfg.computerUse.blockedApps.some(id=>[app.key,app.bundleId,app.name].includes(id))) && canObserveForeground() && cfg.automationPermissions.desktopUIInteraction &&
          permissions.isCapabilityAllowed('accessibilityControl') && (!mutating || cfg.computerUse.input)
      },
      launch:(app,signal)=>desktopPlatform.openInBackground(app,signal),
      call:(app,input,pin,signal)=>desktopPlatform.coveredWindow(app,input,pin,signal),
      confirm:(description,signal)=>confirmVoiceOperation({title:'Allow window action?',description},signal),
    }):undefined
    app.once('before-quit',()=>{preview.dispose();capturePlatform.dispose()})
    const automationJournal=new AutomationJournal(join(app.getPath('userData'),'automation'),deferredSecureStorage(safeStorage,process.platform))
    const computerTools=new CodexComputerTools()
    const nativeCua=new CodexCua()
    const scopedConsent=new AsyncLocalStorage<(request:VoiceComputerConsent,signal:AbortSignal)=>Promise<ReadonlySet<VoiceComputerScope>|undefined>>()
    const voiceAuthorization=new VoiceComputerAuthorization((appId,model)=>{
      const {approvalMode,authorizationMinutes,trustedRoutineApps,realtimeAutoShare,codexAutoShare}=controller!.settings.computerUse
      return {mode:approvalMode,timeoutMinutes:authorizationMinutes,trusted:appId!==undefined && trustedRoutineApps.some(id=>id===appId),
        autoShare:model==='gpt-realtime-2.1'?realtimeAutoShare:model===controller!.settings.applicationAutomation.model?codexAutoShare:[]}
    },(request,signal)=>scopedConsent.getStore()?.(request,signal)??Promise.resolve(undefined),event=>{
      void automationAudit.record({actionId:'athena.voice.authorization',permission:'computerUse',status:event.status,durationMs:event.waitMs,
        diagnostics:{grantId:event.id,scopes:event.scopes.join(', ')}}).catch(()=>log('automation.audit_write_failed'))
    })
    // Chat reuses the scoped authority with a distinct grant store. Realtime's
    // standing data-sharing preferences apply only to the voice recipient.
    const chatAuthorities = new Map<string,VoiceComputerAuthorization>()
    const createChatAuthority = (codex:boolean) => new VoiceComputerAuthorization(appId => {
      const cfg = controller!.settings.computerUse
      const installed = appId?.startsWith('installed:') && cfg.authorizedApplications.some(item => item.key === appId.slice(10) && item.enabled)
      return {mode:cfg.approvalMode, timeoutMinutes:cfg.authorizationMinutes, trusted:!!installed || cfg.trustedRoutineApps.some(id => id === appId),autoShare:codex?cfg.codexAutoShare:[]}
    }, (request, signal) => scopedConsent.getStore()?.(request, signal) ?? Promise.resolve(undefined))
    const activeChatComputers = new Set<() => void>()
    const chatComputerIdentities = new Map<string,string>()
    const chatAuthority = (owner:string,codex:boolean) => {
      let authority = chatAuthorities.get(owner)
      if (!authority) { authority = createChatAuthority(codex); chatAuthorities.set(owner,authority) }
      return authority
    }
    const resetChatAuthorization = () => {
      for (const stop of activeChatComputers) stop()
      for (const authority of chatAuthorities.values()) authority.revoke()
      chatAuthorities.clear()
      chatPreviews.clear()
    }
    // A loopback grant belongs to one approved project turn and is visible only
    // inside that turn's executor calls. Other browser callers keep public-only access.
    type BrowserTabIdentity = {app:BrowserApp;pid:number;window:string;tab:string}
    type BrowserTurnScope = { owner:string; objective:string; voice:boolean; requireExactPage?:boolean; requireBackground?:boolean; resolvedSearch?:BrowserSearchRequest; authorizedControl?:(target:import('./desktop/codexComputerTools').CodexBrowserTarget)=>boolean; selection?:BrowserTabIdentity; previewOrigin?:string; requestedCorporatePage?:(value:string, selected?:import('./desktop/codexComputerTools').CodexBrowserTarget)=>Promise<boolean>; approvedProjectPage?:(target:import('./desktop/codexComputerTools').CodexBrowserTarget)=>boolean; focusGrant?:{app:string;pid:number;window:string;tab:string}; clearGrant?():void }
    const browserScope=new AsyncLocalStorage<BrowserTurnScope>()
    const openWindow=(target:AppIdentifier,objective:string,gate:()=>Promise<void>,signal:AbortSignal,observed?:Record<string,unknown>,recipient?:'codex',codexWindowGrants?:Set<string>,scoped?:import('./desktop/approvedWindowDriver').WindowDriverServices['scoped'])=>{
      let observation:import('./desktop/interactionOverlay').InteractionHandle|undefined
      return approvedWindowDriver({
        recipient,codexWindowGrants,scoped,
        desktop:desktopActions!,platform:capturePlatform,workspace:(app,query,s)=>desktopPlatform.workspace(app,query,s),athenaPid:process.pid,sameTarget:sameTargetImage,
        observing:async(target,s)=>{observation=await interactionOverlay?.begin({label:'Observing '+APPLICATIONS[target].name},s)},
        stopObserving:()=>observation?.finish(false),
        confirm:(title,description,s)=>confirmVoiceOperation({title,description,allowLabel:codexWindowGrants && title==='Share this window with Codex?'?'Share for this voice session':undefined},s),
        allowed:(app,input,clipboard)=>{
          const {computerUse:c,automationPermissions:p,strictOffline}=controller!.settings
          return !strictOffline && !voiceDesktopLocked && c.enabled && c.vision && !c.blockedApps.includes(app) && p.screenObservation &&
            p.desktopApplicationControl && p.desktopUIInteraction && permissions.isCapabilityAllowed('screenCapture') && permissions.isCapabilityAllowed('applicationDetection') &&
            permissions.isCapabilityAllowed('accessibilityControl') && permissions.isCapabilityAllowed('desktopAutomation') && (!input||c.input) && (!clipboard||c.clipboard)
        },
      },target,objective,gate,signal,observed)
    }
    const applicationAutomation=new ApplicationAutomation({
      config:()=>controller!.settings.applicationAutomation,
      cloudAllowed:()=>!voiceDesktopLocked && !controller!.settings.strictOffline && controller!.settings.computerUse.enabled,
      credential:()=>ai.mediaCredential(),account:()=>ai.usageAccountId(),
      confirm:(title,description,signal)=>confirmVoiceOperation({title,description},signal),
      visual:openWindow,
    },automationJournal)
    app.once('before-quit',()=>applicationAutomation.stop())
    powerMonitor.on('lock-screen',()=>applicationAutomation.stop())
    const currentControlPage=async():Promise<string|undefined>=>{
      const w=controller!.windows.control
      if(w.isDestroyed() || !controller!.windows.isTrustedURL(w.webContents,w.webContents.getURL()))return
      return w.webContents.executeJavaScript('document.querySelector("main[data-active-page]")?.dataset.activePage')
    }
    const nativeActions:NativeActionRegistry = new NativeActionRegistry({
      meeting:async(intent,request,signal,owner)=>{if(!meetings)throw new Error('Meeting Awareness is starting.');return meetings.address(intent,request,signal,owner)},
      focusedOnlineComposer:async id=>{
        const w=controller!.windows.control
        return !w.isDestroyed() && w.isFocused() && await currentControlPage()==='conversation' &&
          !w.isDestroyed() && w.isFocused() && chat?.selectedSessionId()===id
      },
      complexAutomation:async(options,signal)=>{
        const {localChat,voiceOnly,userText,requestId}=options, preferences=controller!.settings
        const localOnly=preferences.strictOffline || localChat.current().config.accountRoute?.provider==='local' || localChat===athenaChat || voiceOnly && (!preferences.automationPermissions.externalMessageSubmission || preferences.computerUse.planner==='local')
        const nativeLocal=localOnly || preferences.computerUse.planner==='local'
        const planner=nativeLocal ? (localChat===athenaChat?athenaChat!:companion!) : chat!
        const owner=localChat.current().id, scope=chat!.selectedSessionId()
        const screenQuestion=/\b(?:what (?:can you see|is|do you see)|describe|inspect|look at)\b.*\b(?:screen|window)\b/i.test(userText)
        const pageSearch=isPageSearchRequest(userText)
        const currentTarget=screenQuestion||pageSearch?await foreground(signal):undefined
        const visualTarget=options.visualTarget ?? (screenQuestion || pageSearch && browserApps.some(id=>id===currentTarget?.id)?currentTarget?.id:undefined)
        return applicationAutomation.run({id:requestId,owner:(voiceOnly?'voice:':'chat:')+owner+'|'+scope,text:userText,localOnly,nativeLocal,visualTarget,
          check:async s=>{
            s.throwIfAborted()
            const current=controller!.settings
            if(voiceDesktopLocked || !current.computerUse.enabled || localChat.current().id!==owner || voiceOnly && !current.computerUse.voice)throw new ChatError('The desktop, conversation or automation permission changed.')
            if(!localOnly && (current.strictOffline || voiceOnly && (!current.automationPermissions.externalMessageSubmission || current.computerUse.planner==='local')))throw new ChatError('External automation planning permission changed.')
            if(voiceOnly)await localChat.beforeVoiceStep(s)
          },
          nativePlan:(prompt,s,format)=>{
            if(!nativeLocal && controller!.settings.computerUse.planner==='local')throw new ChatError('The native planner changed to local. Resume with the updated preference.')
            return planner.proposeComputerAction(prompt,s,format)
          },
          observe:async s=>{
            s.throwIfAborted()
            const allowed=controller!.settings.automationPermissions
            const active=canObserveForeground()?await foreground(s):undefined
            const state=active?.id?workspaceStateSchema.parse(await desktopPlatform.workspace(active.id,{operation:'observe',details:true},s)):undefined
            const window=state?.focused?state.windows.find(w=>w.focused):undefined
            return {application:active?.name,window:window?.id,capture:window?.captureId,pid:window?state?.pid:undefined,minimized:window?.minimized,
              conversation:allowed.conversationManagement?chat!.selectedSessionId():undefined}
          },
          tools:(text,id)=>nativeActions.createTools({...options,userText:text,requestId:id}),
          announce:(task,phase,message)=>{
            if(phase!=='running')void automationAudit.record({actionId:'athena.automation.task',permission:'screenObservation',status:phase==='complete'?'completed':phase==='cancelled'?'cancelled':'failed',durationMs:Date.now()-task.started,
              diagnostics:{taskId:task.id,sessionId:owner,provider:task.engine,model:task.engine==='OpenAI'?controller!.settings.applicationAutomation.model:(planner.current().config.model??'Configured native model'),
                targetApplication:task.application??'Resolved by executor',executionMethod:'Existing automation orchestrator',observationMethod:visualTarget?'Scoped window capture':'Registered structured observations',
                verification:phase==='complete'?'Executor returned verified result':'Not verified',result:phase==='complete'?'Task completed; response retained in its conversation.':safeAutomationDiagnostic(message??phase),cursor:'Desktop feedback tied to actual executor actions',apiRequests:String(task.requests??0)}}).catch(()=>{})
            const previous=localChat.snapshot().automationProgress
            localChat.setAutomationProgress({id:requestId,task:task.action,engine:task.engine,application:task.application,phase,paused:task.paused,verifiedSteps:task.steps,apiRequests:task.requests,startedAt:task.started,updatedAt:Date.now(),cancelTarget:voiceOnly?'voice':'chat',steps:previous?.id===requestId?previous.steps:[],message})
          },
        },signal)
      },
      contextualPlan:async(text,signal)=>{
        const meeting=meetings?.voiceIntent(text,'floating:'+companion!.current().id)
        if(meeting)return {kind:'meeting-'+meeting.operation,steps:[{name:'athena_meeting_awareness',input:meeting}]}
        if(!contextualControl(text) || !canObserveForeground())return
        const target=await foreground(signal)
        if(!target || ['chrome','safari','edge','firefox'].includes(target.key))return
        return {kind:'foreground-control',steps:[{name:'athena_desktop_observed_control',input:{target:target.key}}]}
      },
      authorizedNames:async signal=>{
        const cfg=controller!.settings
        if(voiceDesktopLocked || !cfg.computerUse.enabled || !cfg.automationPermissions.desktopApplicationControl || !permissions.isCapabilityAllowed('applicationDetection'))return []
        return (await installedApps.list(signal)).filter(trustedInstalled).map(a=>a.name)
      },
      beginInteraction:async(action,input,signal,onConflict)=>{
        const settings=controller!.settings.computerUse
        const win=controller!.windows.control, selector=internalTarget(action,input)
        const controlInput=/^athena\.desktop\.(clickAccessibleElement|scroll|setAccessibleText|pressShortcut)$/.test(action)
        const native=controlInput && typeof input.label==='string'
        const coordinates=()=>native ? desktopActions!.interactionBounds(input.app,String(input.label),signal) :
          selector && controller!.windows.isTrustedURL(win.webContents,win.webContents.getURL()) ? internalBounds(win,selector,!!preview.owner) : Promise.resolve(undefined)
        const bounds=await coordinates()
        if(preview.owner && !win.isDestroyed() && win.isVisible() && !win.isMinimized() &&
          /^athena\.(?:navigate|navigation\.|chat\.|localChat\.|project\.)/.test(action)){
          const activity=action.split('.').at(-1)!.replace(/([a-z])([A-Z])/g,'$1 $2').toLowerCase()
          preview.target({pid:process.pid,captureId:win.getMediaSourceId(),application:'Athena',title:win.getTitle(),
            bounds:win.getBounds(),background:!win.isFocused()},activity,onConflict)
          if(!win.isFocused()){
            const finish=preview.mark(bounds,activity,false)
            return {status:'Selected Athena window',finish:(verified:boolean)=>finish?.(verified),recheck:async()=>{signal.throwIfAborted()}}
          }
        }
        let displayBounds:import('../../shared/desktopActions').DesktopRect|undefined
        if(!bounds && canObserveForeground()){
          const target=appIdentifierSchema.safeParse(input.app)
          const id=target.success?target.data:(await foreground(signal))?.id
          if(id && !settings.blockedApps.includes(id)){
            const view=workspaceStateSchema.parse(await desktopPlatform.workspace(id,{operation:'observe',details:true},signal))
            displayBounds=(view.windows.find(w=>w.focused)??(view.windows.length===1?view.windows[0]:undefined))?.bounds
          }
        }
        let baseline:FocusStamp|undefined
        const watch=settings.applicationAwareness && nativeWindowAccess() && permissions.isCapabilityAllowed('applicationDetection') && settings.pauseOnConflict && (controlInput || !!bounds)
          ? automationFocus.subscribe(stamp=>{if(baseline && (stamp.pid!==baseline.pid || stamp.window!==baseline.window || JSON.stringify(stamp.bounds)!==JSON.stringify(baseline.bounds))){onConflict();interactionOverlay?.hide()} baseline=stamp}) : undefined
        const label=action==='athena.browser.action'?String(input.operation??input.action).replaceAll('-',' '):action.split('.').at(-1)!.replace(/([a-z])([A-Z])/g,'$1 $2').toLowerCase()
        let overlayError:string|undefined
        const indicator=await interactionOverlay?.begin({bounds,displayBounds,nativePixels:!!native||!!displayBounds,label,click:action==='athena.desktop.clickAccessibleElement'},signal).catch(error=>{overlayError=safeAutomationDiagnostic(error instanceof Error?error.message:'Overlay failed');return undefined})
        return {status:indicator?.status??overlayError??'Overlay unavailable',finish:(verified:boolean)=>{watch?.();indicator?.finish(verified)},recheck:async()=>{
          if(bounds && JSON.stringify(await coordinates())!==JSON.stringify(bounds))throw new ChatError('The interaction target moved or lost focus. Inspect it again.')
        }}
      }, onVoiceSubmitted:(message,id)=>{
      if (voiceSubmissions.size >= 64) voiceSubmissions.delete(voiceSubmissions.keys().next().value!)
      voiceSubmissions.set(message,id)
    }, computerLocked:()=>voiceDesktopLocked, controller, onlineChat: chat!, localAthenaChat: athenaChat!, validateLocalModel: async model => {
      try {
        const details = await ollama.modelDetails(model)
        return !details.capabilities.length || details.capabilities.includes('completion')
      } catch { return false }
    }, chatGPT, permissions, confirmDesktopAction: (description, signal) => confirmVoiceOperation({ title: 'Allow desktop interaction?', description }, signal), desktop: desktopActions, academy, academyTraining, audit: automationAudit,
      requestAutomationPermission: async (permission, actionId) => {
        const descriptions = {
          projectManagement: 'Manage explicitly authorized project folders.',
          gitOperations: 'Inspect local Git state and perform explicitly requested safe branch changes.',
          browserInteraction: 'Operate public pages in Athena’s dedicated browser or in an existing browser window you authorize for desktop control.',
          desktopUIInteraction: 'Operate accessible controls only with separate OS accessibility authorization.',
          screenObservation: 'Observe screens only with separate Screen Capture permission and target approval.',
          internalNavigation: 'Let Floating Athena navigate between Athena pages when you explicitly ask.',
          conversationManagement: 'Let Floating Athena create, open, and manage Athena conversations when you explicitly ask.',
          browserAccess: 'Let Floating Athena open requested public web addresses and use separately configured public web tools. This does not enable Brave Search.',
          desktopApplicationControl: 'Let Floating Athena launch supported desktop applications when you explicitly ask. macOS may also ask for Desktop Automation consent.',
          fileReading: 'Let Floating Athena read only files or projects you separately authorize.',
          fileModification: 'Let Floating Athena propose and apply bounded file changes using existing approvals.',
          terminalExecution: 'Let Floating Athena use the existing bounded, approval-controlled project command tools.',
          externalMessageSubmission: 'Let Floating Athena submit exact dictated text to the selected online conversation when you explicitly say send or submit.',
          destructiveOperations: 'Let Floating Athena request individual destructive actions, which still require a separate confirmation.',
        } satisfies Record<import('../../shared/automation').AutomationPermission, string>
        const window = controller!.windows.control
        if (!window.isVisible()) controller!.windows.showControl()
        controller!.windows.dialogActive = true
        try {
          const response = await dialog.showMessageBox(window, { type: 'question', title: 'Allow Athena automation?', message: `Allow ${permission.replaceAll(/([A-Z])/g, ' $1').toLowerCase()}?`, detail: `${descriptions[permission]}\n\nRequested by: ${actionId}. You can revoke this capability in Settings → AI → Automation Permissions.`, buttons: ['Not now', 'Allow and continue'], defaultId: 0, cancelId: 0, noLink: true })
          if (response.response !== 1) return false
          controller!.updateSettings({ automationPermissions: { ...controller!.settings.automationPermissions, [permission]: true } })
          return controller!.settings.automationPermissions[permission]
        } finally { controller!.windows.dialogActive = false }
      },
      openExternalURL: async (url, signal) => {
        signal.throwIfAborted()
        try {
          // The dev Electron shell API activated Chrome during the live voice
          // test but did not navigate it. Use macOS LaunchServices directly;
          // ATHENA_TEST_DATA keeps the Electron integration test isolated.
          const opened = !app.isPackaged && process.env.ATHENA_TEST_DATA
            ? (await shell.openExternal(url, { activate: true }), { ok: true, message: 'macOS accepted the test URL request.' })
            : await desktopActions!.openURLWithBrowserAccess(url, signal)
          if (!opened.ok) throw new Error(opened.message)
          log('automation.browser_open', { result: 'os-accepted', host: new URL(url).host })
          return { ok: true, message: `macOS accepted ${new URL(url).host} for opening in your default browser. Page loading was not verified.` }
        } catch {
          log('automation.browser_open', { result: 'os-rejected', host: new URL(url).host })
          return { ok: false, message: 'macOS did not accept the URL open request. Check the default browser and try again.' }
        }
      },
      confirmDelete: async title => {
        controller!.windows.dialogActive = true
        try {
          const response = await dialog.showMessageBox(controller!.windows.control, { type: 'warning', title: 'Delete conversation?', message: `Delete “${title.slice(0, 120)}”?`, detail: 'This archives the selected online conversation locally. The action cannot be undone from this dialog.', buttons: ['Cancel', 'Delete conversation'], defaultId: 0, cancelId: 0, noLink: true })
          return response.response === 1
        } finally { controller!.windows.dialogActive = false }
      },
    })
    screenCapture = new ScreenCaptureTools(capturePlatform, () => permissions.getPermissionStatus('screenCapture').enabled, () => permissions.isCapabilityAllowed('screenCapture'), () => `online provider ${controller!.settings.aiMode}`)
    const appRoot = app.getAppPath()
    const voiceRoot = app.isPackaged ? process.resourcesPath : basename(appRoot) === 'out-dev' ? dirname(appRoot) : appRoot
    const chatterbox = new ChatterboxSpeech(() => controller!.settings, join(voiceRoot, 'voice-service', 'chatterbox.py'))
    localVoice = new SelectedLocalSpeech(() => controller!.settings, chatterbox, join(app.getPath('userData'), 'voice-cache', 'wake'))
    speech = new SpeechController(localVoice, {
      context: () => { const snapshot = companion!.snapshot(); return { sessionId: snapshot.sessionId!, idle: snapshot.phase === 'idle', lastMessage: companion!.current().messages.at(-1), findMessage: (id: string) => companion!.current().messages.find((entry) => entry.id === id) } },
      settings: () => controller!.settings,
      changed: (status) => {
        controller?.setSpeechState(status.phase)
        controller?.windows.panel.webContents.send(IPC.speechChanged, status)
      },
    })
    narrator = new ActionNarrator(() => controller!.settings, (request) => speech!.announce(request))
    controller.onSettingsChange = (previous, next) => {
      if (previous.strictOffline !== next.strictOffline || previous.computerUse.approvalMode !== next.computerUse.approvalMode ||
          JSON.stringify([previous.computerUse.codexAutoShare, previous.computerUse.blockedApps, previous.computerUse.authorizedApplications, previous.automationPermissions]) !==
          JSON.stringify([next.computerUse.codexAutoShare, next.computerUse.blockedApps, next.computerUse.authorizedApplications, next.automationPermissions]) ||
          previous.computerUse.enabled !== next.computerUse.enabled || previous.computerUse.vision !== next.computerUse.vision ||
          previous.computerUse.input !== next.computerUse.input || previous.computerUse.backgroundControl !== next.computerUse.backgroundControl) resetChatAuthorization()
      const previewPreferences=['enabled','vision','livePreview','previewQuality','visibleCursor','highlightTargets','previewAlwaysOnTop'] as const
      if(previewPreferences.some(key=>previous.computerUse[key]!==next.computerUse[key]) || previous.automationPermissions.screenObservation!==next.automationPermissions.screenObservation || previous.computerUse.blockedApps.join()!==next.computerUse.blockedApps.join())preview.reconcile()
      if(!next.computerUse.enabled || !next.computerUse.backgroundControl || previous.computerUse.blockedApps.join()!==next.computerUse.blockedApps.join())covered?.forget()
      for (const entry of previous.computerUse.authorizedApplications) {
        if (entry.enabled && !next.computerUse.authorizedApplications.some(app => app.key === entry.key && app.enabled)) desktopActions?.revokeInstalledApplication(entry.key)
      }
      if (previous.voiceInteraction.handsFreeEnabled !== next.voiceInteraction.handsFreeEnabled) controller!.windows.floating.webContents.setBackgroundThrottling(!next.voiceInteraction.handsFreeEnabled)
      if (previous.computerUse !== next.computerUse || previous.automationPermissions !== next.automationPermissions) {
        if (JSON.stringify([previous.computerUse,previous.automationPermissions]) !== JSON.stringify([next.computerUse,next.automationPermissions])) companion?.cancelHandsFreeReply()
      }
      voiceBrowser?.reconcile()
      if(!next.computerUse.enabled || !next.computerUse.visibleCursor && !next.computerUse.highlightTargets)interactionOverlay?.hide()
      if (previous.strictOffline !== next.strictOffline || JSON.stringify(previous.webAccess) !== JSON.stringify(next.webAccess)) webSearch.reconcile()
      if (JSON.stringify(previous.unifiedAccountEnabled) !== JSON.stringify(next.unifiedAccountEnabled)) unifiedAccounts.invalidate()
      if (previous.aiMode !== next.aiMode) {
        voice?.cancel('AI configuration changed. Please record again.')
      }
      // Chat's default route is independent of an active Floating Athena turn.
      const companionPreferencesChanged = JSON.stringify({ ...previous.localAI, defaultModel: null }) !== JSON.stringify({ ...next.localAI, defaultModel: null })
      if (previous.strictOffline !== next.strictOffline || companionPreferencesChanged) {
        speech?.stop(); companion?.stop('Local model configuration changed. Retry with the updated settings.'); companion?.clearHandsFreeContext(); companionModel = undefined
        selectCompanionModel()
        if (previous.strictOffline !== next.strictOffline || JSON.stringify({ ...previous.localAI, model: null, visionModel: null }) !== JSON.stringify({ ...next.localAI, model: null, visionModel: null })) athenaChat?.stop('Local inference settings changed. Retry with the updated settings.')
      }
      if (previous.athenaChatAvatarLinked !== next.athenaChatAvatarLinked) reconcileLocalActivity()
      if (previous.voiceInteraction.handsFreeEnabled && !next.voiceInteraction.handsFreeEnabled) {
        handsFree?.deactivate(); companion?.clearHandsFreeContext(); controller?.clearHandsFreeActivity()
      }
      speech?.reconcile()
      if (JSON.stringify(previous.notificationPreferences) !== JSON.stringify(next.notificationPreferences) || previous.doNotDisturb !== next.doNotDisturb || previous.backgroundTasks.badge !== next.backgroundTasks.badge || previous.backgroundTasks.nativeNotifications !== next.backgroundTasks.nativeNotifications) taskNotifications?.settingsChanged()
      if (previous.backgroundTasks.badge !== next.backgroundTasks.badge) taskNotifications?.badge(chat?.unreadCompletions() ?? 0)
      if (previous.backgroundTasks.maxConcurrent !== next.backgroundTasks.maxConcurrent || previous.backgroundTasks.enabled !== next.backgroundTasks.enabled) chat?.updateConcurrency()
    }
    context = new ChatContextService(chat, attachments, workspaces, {
      files: async () => {
        controller!.windows.dialogActive = true
        try { return (await dialog.showOpenDialog(controller!.windows.panel.isVisible() ? controller!.windows.panel : controller!.windows.control, { title: 'Attach files to this conversation', message: 'Saved locally. Relevant contents are sent to the account selected for this conversation when you send a message.', properties: ['openFile', 'multiSelections'] })).filePaths }
        finally { controller!.windows.dialogActive = false }
      },
      folder: async () => {
        controller!.windows.dialogActive = true
        try { return (await dialog.showOpenDialog(controller!.windows.panel.isVisible() ? controller!.windows.panel : controller!.windows.control, { title: 'Authorize a project folder', message: 'Remember access to this project on this Mac, including after restart. Relevant source is sent to your AI provider only for your requests. Changes follow the conversation permission mode. Deleting the project or disabling Personal File Access revokes saved access.', properties: ['openDirectory'] })).filePaths[0] }
        finally { controller!.windows.dialogActive = false }
      },
      saveFile: async (name) => {
        controller!.windows.dialogActive = true
        try { return (await dialog.showSaveDialog(controller!.windows.panel.isVisible() ? controller!.windows.panel : controller!.windows.control, { title: 'Save attachment', defaultPath: name })).filePath }
        finally { controller!.windows.dialogActive = false }
      },
      openFile: async (path) => { const error = await shell.openPath(path); if (error) throw new ChatError(error) },
    }, filesAllowed, agentTools = new AgentTools(workspaces, app.getPath('userData'), () => currentChatProvider() === 'local' && controller!.settings.strictOffline, undefined, () => permissions.isCapabilityAllowed('browserAutomation')), applications, desktopActions, screenCapture,
    session => {
      const active = chatProvider(session) === 'local'
      const model = active ? managed.list().find(m=>m.usable && m.name===session.config.model) : undefined
      return {active,vision:!!model?.capabilities.includes('vision'),tools:!!model?.capabilities.includes('tools'),contextCharacters:(model ? managed.config(model).contextLength : 4096)*3}
    }, webSearch, () => currentChatProvider() === 'local' ? localCompanionSettings(controller!.settings) : onlineContextSettings(controller!.settings), resolveOpenAIWebSearch, undefined, artifacts, async (model, session) => {
      const running = chat!.activeExecution()?.execution?.routing
      const account = session.config.accountRoute?.accountId ?? (running?.conversationId === session.id && running.provider === 'third-party' ? running.accountId : undefined)
      const profile=await thirdPartyInference.active(account ?? controller!.settings.thirdPartyConnectionId)
      if(!profile)return undefined
      const caps=thirdPartyInference.runtimeCapabilities(profile,model ?? profile.defaultModel)
      return {contextWindow:caps.contextWindow,imageInput:caps.imageInput===true,toolCalling:caps.toolCalling===true||caps.functionCalling===true}
    })
    companionCapture = new ScreenCaptureTools(new MacOSScreenCapture(process.platform,interactionOverlay), () => permissions.getPermissionStatus('screenCapture').enabled, () => permissions.isCapabilityAllowed('screenCapture'), () => `local model ${controller!.settings.localAI.model ?? ''}`)
    const companionDialog = async <T,>(operation: () => Promise<T>): Promise<T> => {
      controller!.windows.dialogActive = true
      try { return await operation() } finally { controller!.windows.dialogActive = false }
    }
    companionContext = new ChatContextService(companion, companionAttachments, companionWorkspaces, {
      files: () => companionDialog(async () => (await dialog.showOpenDialog(controller!.windows.panel, { title: 'Attach local companion files', message: 'Used only by the local companion model.', properties: ['openFile', 'multiSelections'] })).filePaths),
      folder: () => companionDialog(async () => (await dialog.showOpenDialog(controller!.windows.panel, { title: 'Authorize a local companion project', properties: ['openDirectory'] })).filePaths[0]),
      saveFile: name => companionDialog(async () => (await dialog.showSaveDialog(controller!.windows.panel, { title: 'Save attachment', defaultPath: name })).filePath),
      openFile: async (path) => { const error = await shell.openPath(path); if (error) throw new ChatError(error) },
    }, filesAllowed, companionAgentTools = new AgentTools(companionWorkspaces, companionDirectory, () => controller!.settings.strictOffline, undefined, () => permissions.isCapabilityAllowed('browserAutomation')), applications, desktopActions, companionCapture,
    () => ({ active: true, vision: companionModel?.capabilities.includes('vision') ?? false, tools: companionModel?.capabilities.includes('tools') ?? false, contextCharacters: controller!.settings.localAI.contextLength * 3 }),
    webSearch, () => localCompanionSettings(controller!.settings), undefined, (model, question, signal) => academy.retrieve(model, question, signal), artifacts)
    athenaChatCapture = new ScreenCaptureTools(new MacOSScreenCapture(process.platform,interactionOverlay), () => permissions.getPermissionStatus('screenCapture').enabled, () => permissions.isCapabilityAllowed('screenCapture'), () => `local model ${athenaChat!.current().config.model ?? ''}`)
    athenaChatContext = new ChatContextService(athenaChat, athenaChatAttachments, athenaChatWorkspaces, {
      files: () => companionDialog(async () => (await dialog.showOpenDialog(controller!.windows.control, { title: 'Attach files to Athena Chat', message: 'Files are used only by the selected local model.', properties: ['openFile', 'multiSelections'] })).filePaths),
      folder: () => companionDialog(async () => (await dialog.showOpenDialog(controller!.windows.control, { title: 'Authorize a local Athena Chat project', properties: ['openDirectory'] })).filePaths[0]),
      saveFile: name => companionDialog(async () => (await dialog.showSaveDialog(controller!.windows.control, { title: 'Save local chat attachment', defaultPath: name })).filePath),
      openFile: async (path) => { const error = await shell.openPath(path); if (error) throw new ChatError(error) },
    }, filesAllowed, athenaChatAgentTools = new AgentTools(athenaChatWorkspaces, athenaChatDirectory, () => controller!.settings.strictOffline, undefined, () => permissions.isCapabilityAllowed('browserAutomation')), applications, desktopActions, athenaChatCapture,
    session => { const model = athenaChatModels.get(session.config.model ?? ''); return { active: true, vision: model?.capabilities.includes('vision') ?? false, tools: model?.capabilities.includes('tools') ?? false, contextCharacters: controller!.settings.localAI.contextLength * 3 } },
    webSearch, () => localCompanionSettings(controller!.settings), undefined, (model, question, signal) => academy.retrieve(model, question, signal), artifacts)
    const projectScope = async (name: string) => {
      const tags = await ollama.call('api/tags', undefined, new AbortController().signal, 10_000)
      const body = await tags.json() as { models?: Array<{ name: string; digest: string }> }
      const model = body.models?.find(m => m.name === name)
      const profile = academy.snapshot().profiles.find(p => p.model === name && p.digest === model?.digest)
      const embedding = body.models?.find(m => m.name === profile?.embeddingModel)
      if (!model?.digest || !embedding?.digest) throw new Error('Choose verified local and embedding models in Academy before indexing project knowledge.')
      return { model: name, digest: model.digest, embeddingModel: embedding.name, embeddingDigest: embedding.digest }
    }
    context.setProjectIntelligence(new ProjectIntelligence(workspaces, slashCommands, app.getPath('userData'), ollama), projectScope)
    companionContext.setProjectIntelligence(new ProjectIntelligence(companionWorkspaces, companionCommands, companionDirectory, ollama), projectScope)
    disposeProjectGit = () => { context.dispose(); companionContext.dispose(); athenaChatContext.dispose() }
    athenaChatContext.setProjectIntelligence(new ProjectIntelligence(athenaChatWorkspaces, athenaChatCommands, athenaChatDirectory, ollama), projectScope)
    const confirmBrowser=async (message:string) => companionDialog(async () => {
      toolDialogs.getStore()?.push('browser input')
      const result = await dialog.showMessageBox(controller!.windows.panel.isVisible() ? controller!.windows.panel : controller!.windows.control, { type: 'question', title: 'Allow browser interaction?', message, detail: 'Check the target page. This may submit data or change the website. Athena will not repeat it automatically.', buttons: ['Cancel', 'Allow once'], defaultId: 0, cancelId: 0, noLink: true })
      return result.response === 1
    })
    let existingChatBrowser: ExistingBrowser
    voiceBrowser = new VoiceBrowser(() => Boolean(!voiceDesktopLocked && controller?.settings.computerUse.enabled && controller.settings.automationPermissions.browserInteraction && controller.settings.automationPermissions.browserAccess && controller.settings.webAccess.webSearchEnabled), confirmBrowser, undefined, () => controller!.settings.computerUse.browser, async (kind,host,signal)=>{
      const authorized=()=>{
        const s=controller!.settings,p=s.automationPermissions
        return !voiceDesktopLocked && s.computerUse.enabled && (browserScope.getStore()?.voice===false || s.computerUse.voice) && p.browserInteraction && p.browserAccess &&
          permissions.isCapabilityAllowed('personalFiles') && (kind==='upload'?p.fileReading&&p.externalMessageSubmission:p.fileModification)
      }
      if(!authorized())throw new ChatError('Enable the relevant file and browser permissions. Uploading also requires External message submission.')
      const parent=controller!.windows.control
      const path=await companionDialog(async()=>kind==='upload'
        ? (await dialog.showOpenDialog(parent,{title:'Choose a file to share with '+host,properties:['openFile']})).filePaths[0]
        : (await dialog.showSaveDialog(parent,{title:'Save a download from '+host,buttonLabel:'Save new file'})).filePath)
      signal.throwIfAborted()
      if(!authorized())throw new ChatError('File transfer permission changed.')
      return path
    },existingChatBrowser = new ExistingBrowser({
      chromeTab:desktopPlatform instanceof MacOSDesktopPlatform?(req,signal)=>desktopPlatform.backgroundYouTubeTab(req,signal):undefined,
      athenaPid:process.pid,
      requireBackground:()=>browserScope.getStore()?.requireBackground===true,
      expectedSelection:()=>browserScope.getStore()?.selection,
      canSelectFile:()=>permissions.isCapabilityAllowed('personalFiles') && controller!.settings.automationPermissions.fileReading && controller!.settings.automationPermissions.externalMessageSubmission,
      routineControl:target=>controller!.settings.computerUse.approvalMode==='full-access' && browserScope.getStore()?.authorizedControl?.(target)===true,
      nativeScopedVideo:()=>browserScope.getStore()?.requireExactPage===true,
      allowSelectedPage:target=>browserScope.getStore()?.requireExactPage ? browserScope.getStore()!.authorizedControl?.(target)===true : true,
      backgroundOwner:()=>{
        const turn=browserScope.getStore()
        return turn && (turn.voice || turn.authorizedControl || controller!.settings.computerUse.handsFreeBrowserSearches && isPageSearchRequest(turn.objective)) ? turn.owner : undefined
      },
      handsFreeSearch:()=>{
        const turn=browserScope.getStore()
        return !!turn && (turn.requireExactPage ? !!(turn.resolvedSearch??realtimeBrowserIntent(turn.objective).search) : controller!.settings.computerUse.handsFreeBrowserSearches && isPageSearchRequest(turn.objective))
      },
      allowBackground:target=>{
        const turn=browserScope.getStore()
        return turn?.authorizedControl ? turn.authorizedControl(target) : computerTools.allowsVoiceBrowser(turn?.owner,target)
      },
      allowSearch:(target,text)=>{
        const turn=browserScope.getStore()
        return !!turn && (turn.voice || turn.authorizedControl || controller!.settings.computerUse.handsFreeBrowserSearches) &&
          (turn.authorizedControl ? turn.authorizedControl(target) : computerTools.allowsVoiceBrowser(turn.owner,target)) && (turn.requireExactPage ? matchesSearchTopic((turn.resolvedSearch??realtimeBrowserIntent(turn.objective).search)?.query??'',text,turn.objective) : dictatedBrowserText(turn.objective,text,true))
      },
      context:desktopContext,mark:(target,signal)=>interactionOverlay!.begin(target,signal),canDiscover:()=>nativeWindowAccess() && controller!.settings.automationPermissions.desktopApplicationControl && permissions.isCapabilityAllowed('applicationDetection') && permissions.isCapabilityAllowed('desktopAutomation'),feedback:()=>controller!.settings.computerUse,settings:()=>controller!.settings.computerUse,
      requireExisting:()=>!!browserScope.getStore(),
      consumeFocusGrant:target=>{
        const scope=browserScope.getStore(), grant=scope?.focusGrant
        scope?.clearGrant?.()
        return !!grant && grant.app===target.app && grant.pid===target.pid && grant.window===target.window && grant.tab===target.tab
      },
      publicURL:async (value,selected)=>{
        const scope=browserScope.getStore(),grant=scope?.previewOrigin
        if(selected && value===selected.url && scope?.approvedProjectPage?.(selected))return true
        if(grant){const url=new URL(value);if(url.origin===grant && !url.username && !url.password)return true}
        return await isPublicBrowserURL(value) || await scope?.requestedCorporatePage?.(value,selected) === true
      },confirm:confirmBrowser,
      defaultBrowser:()=>{const name=app.getApplicationNameForProtocol('https').toLowerCase();return browserApps.find(id=>name.includes(id))},
      allowed:(id,input)=>{const cfg=controller!.settings;return !voiceDesktopLocked && cfg.computerUse.enabled && (browserScope.getStore()?.voice===false || cfg.computerUse.voice) && cfg.automationPermissions.browserInteraction && cfg.automationPermissions.browserAccess && cfg.webAccess.webSearchEnabled && nativeWindowAccess() && permissions.isCapabilityAllowed('desktopAutomation') && permissions.isCapabilityAllowed('applicationDetection') && cfg.automationPermissions.desktopApplicationControl && !cfg.computerUse.blockedApps.includes(id) && (!input || cfg.computerUse.input)},
      onOtherDisplay:(a,b)=>!!a.bounds && !!b.bounds && screen.getDisplayMatching(screenRect(a.bounds,true)).id!==screen.getDisplayMatching(screenRect(b.bounds,true)).id,
      launch:(id,signal)=>desktopPlatform.openApplication(id,signal),nativePage:(id,request,signal)=>desktopPlatform.browserPage(id,request,signal),
    }),()=>controller!.settings.computerUse)
    context.setAuthorizedBrowserPageReader((url, signal) => {
      const session = chat!.current()
      return browserScope.run({owner:'local-page:'+session.id,objective:'Read the requested local page',voice:false}, async () => {
        const page = await existingChatBrowser.readRequestedPage(url,signal)
        return { ...page, url, links:[], retrievedAt:new Date().toISOString() }
      })
    })
    nativeActions.register(voiceDesktopActions(desktopActions, voiceBrowser,app=>!controller!.settings.computerUse.blockedApps.includes(app),{
      contextAction:async(input,text,signal,revalidate)=>{
        const focused=await foreground(signal), intent=contextualControl(text)
        if(!focused || focused.key!==input.target || !intent || /terminal|powershell|command prompt|iterm|console/i.test(focused.name))throw new ChatError('Focus an authorized application control and repeat the instruction.')
        const {id,installed}=focused
        const check=async()=>{
          await revalidate()
          if(!canObserveForeground() || !controller!.settings.computerUse.input || id && controller!.settings.computerUse.blockedApps.includes(id) || (await foreground(signal))?.key!==focused.key)throw new ChatError('The target is unavailable or the foreground changed. Name an authorized application.')
        }
        await check()
        const view=installed ? await desktopActions!.installedAction(installed,'inspect','',signal) : await desktopActions!.inspectAccessibleUI(id,signal)
        const matches=(view.elements??[]).filter(e=>e.enabled && (intent.label ? e.label===intent.label : intent.operation==='scroll' ? /scrollbar/i.test(e.role) : e.focused && /button/i.test(e.role)))
        if(matches.length!==1){
          if(id)throw new ObservationRequired(id,'The foreground application did not expose one matching accessible control. No input was issued; a scoped visual observation is required.')
          throw new ChatError('Which control? Say its exact accessible name and application.')
        }
        const target=matches[0]
        if(intent.operation!=='scroll' && !await confirmVoiceOperation({title:'Allow desktop interaction?',description:intent.operation+' in '+focused.name+' on “'+target.label+'”. Review the target and its effects.'},signal))throw new ChatError('Application action declined.')
        await check()
        if(installed){
          const {ok,message}=await desktopActions!.installedAction(installed,intent.operation==='type'?'set-text':intent.operation,target.label,signal,intent.text??intent.direction)
          return {ok,message}
        }
        const bounds=await desktopActions!.interactionBounds(id,target.label,signal)
        const mark=await interactionOverlay?.begin({bounds,nativePixels:true,label:intent!.operation,click:intent!.operation==='click'},signal)
        let verified=false
        try{
          await check()
          if(JSON.stringify(bounds)!==JSON.stringify(await desktopActions!.interactionBounds(id,target.label,signal)))throw new ChatError('The target moved. Inspect it again.')
          const result=intent!.operation==='scroll'?await desktopActions!.scrollAccessible(id,target.label,intent!.direction as 'up'|'down',signal):intent!.operation==='type'?await desktopActions!.setAccessibleText(id,target.label,intent!.text!,signal):await desktopActions!.clickAccessibleElement(id,target.label,signal)
          verified=result.verified
          return {...result}
        }finally{mark?.finish(verified)}
      },
      selectWindow:async(selection,name,signal)=>{
        const active=(await desktopActions!.runningApplications(signal)).find(a=>a.active)
        const id=name?.toLowerCase()==='browser'?await desktopContext.browser(undefined,signal):
          name?knownApplication({app:name.toLowerCase()==='vs code'?'vscode':name,name}):knownApplication(active)
        const cfg=()=>controller!.settings.computerUse
        if(id && cfg().blockedApps.includes(id))throw new ChatError('The application is disabled in Computer use settings.')
        const installed=id?undefined:name?await installedApps.resolve(name,trustedInstalled,signal):active && await installedApps.foreground(active,trustedInstalled,signal)
        const scope = installed ? desktopActions!.installedSignal(installed.key, signal) : signal
        const invoke=async(request:import('./desktop/desktopContext').WorkspaceRequest)=>{
          if(!nativeWindowAccess() || !cfg().enabled || (id?cfg().blockedApps.includes(id):!installed || !trustedInstalled(installed)))throw new ChatError('Application authorization changed.')
          if (id) return desktopPlatform.workspace(id,request,scope)
          const verified = await verifyInstalled(installed!, scope)
          scope.throwIfAborted()
          return desktopPlatform.workspaceInstalled(verified,request,scope)
        }
        const state=workspaceStateSchema.parse(await invoke({operation:'observe',details:true}))
        const original=chooseWindow(state)
        if(!original)throw new ChatError('The application has no accessible window.')
        let dest=selection==='other'?otherWindow(state,original):original
        if(selection==='other-display'){
          if(!original.bounds)throw new ChatError('The active window has no observable display bounds.')
          const monitor=screen.getDisplayMatching(screenRect(original.bounds,true)).id
          dest=chooseWindow(state,w=>!!w.bounds && screen.getDisplayMatching(screenRect(w.bounds,true)).id!==monitor)!
        }
        return workspaceResultSchema.parse(await invoke({operation:'activate',...windowRequest(state,dest),details:true}))
      },
      catalog:installedApps,
      trusted:trustedInstalled,
      confirm:(description,signal)=>confirmVoiceOperation({title:'Allow application action?',description},signal),
    }))
    nativeActions.register(voiceProjectActions({ chat, context, catalog: () => unifiedAccounts.list(), provider: () => controller!.settings.aiMode,
      location:currentControlPage,
      showConversation: background => controller!.windows.showControl('conversation',background),
      pickFolder: createName => companionDialog(async () => (await dialog.showOpenDialog(controller!.windows.panel.isVisible() ? controller!.windows.panel : controller!.windows.control, {
        title: createName ? 'Choose parent folder for the new project' : 'Authorize a project folder',
        message: createName ? `Create “${createName}” inside the folder you select. Only the new folder receives project access.` : 'Authorize this folder as a project. Changes follow its conversation permission mode.',
        properties: ['openDirectory'],
      })).filePaths[0]),
      reveal: async folder => { const error = await shell.openPath(folder); if (error) throw new ChatError('The file manager could not open this project folder.') },
    }))
    function chatOwner(session: Conversation) {
      const provider = chatProvider(session), route = session.config.accountRoute
      return 'chat:'+JSON.stringify([session.id,provider,route?.accountId ?? (provider==='third-party'?controller!.settings.thirdPartyConnectionId:null),session.config.model])
    }
    function wantsChatTools(session: Conversation, text: string) {
      if (session.config.accountRoute?.provider === 'local') return false
      const owner = chatOwner(session)
      const location = session.computerLocation
      const userMessages = session.messages.filter(message=>message.role==='user')
      const previousUser = userMessages.at(userMessages.at(-1)?.content===text ? -2 : -1)
      const followsTarget = !!location && location.owner===owner && previousUser?.id===location.userMessageId
      const applications = controller!.settings.computerUse.authorizedApplications.filter(app=>app.enabled).map(app=>app.name)
      return /\bcalculator\b/i.test(text) && !!calculatorRequest(text) || requestsChatComputer(text, session.workspaces.length > 0, followsTarget, applications)
    }
    // Native dynamic declarations belong to the thread. Target selection and
    // sharing consent belong to the user instruction that requested the action.
    function prepareChatComputerCatalog(session: Conversation, objective: string, signal: AbortSignal, resume?: BrowserCheckpoint): ProjectTools | undefined {
      let current = makeChatComputerTurn(session, objective, randomUUID(), signal, resume)
      if (!current || resume || wantsChatTools(session, objective)) return current
      const inConversation = AsyncLocalStorage.snapshot()
      let binding: { turn: CuaBinding; denied: boolean } | undefined
      return {
        chatOperationBudget: true, definitions: current.definitions, policy: current.policy, maxCalls: current.maxCalls, maxArgumentBytes: current.maxArgumentBytes,
        bindComputerTurn(turn, denied) { binding = {turn, denied}; current?.bindComputerTurn?.(turn, denied) },
        adoptComputerRequest(text) {
          if (signal.aborted) return
          current?.dispose?.()
          current = inConversation(() => makeChatComputerTurn(session, text, randomUUID(), signal))
          if (binding) current?.bindComputerTurn?.(binding.turn, binding.denied)
        },
        assertAccess() {
          if (!current) throw new ChatError('Computer use was disabled or Strict Offline Mode was enabled.')
          current.assertAccess()
        },
        execute(name, input, callSignal) {
          if (!current) throw new ChatError('Computer use is disabled for this conversation.')
          return current.execute(name, input, callSignal)
        },
        formatOutput: raw => current?.formatOutput?.(raw),
        invalidate: () => current?.invalidate?.(),
        dispose: () => current?.dispose?.(),
      }
    }
    function makeChatComputerTurn(session: Conversation, objective: string, requestId: string, signal: AbortSignal, resume?: BrowserCheckpoint) {
      if (!controller!.settings.computerUse.enabled || controller!.settings.strictOffline) return
      const provider = chatProvider(session), owner = chatOwner(session)
      const execution = chat!.activeExecution()?.execution
      const live = () => chat!.getSession(session.id)
      const identity = (): VoiceComputerBinding | undefined => {
        const current = live()
        if (!current || chatOwner(current) !== owner) return
        const native = provider==='subscription'?current.nativeCodex:provider==='cursor'?current.nativeCursor:provider==='antigravity'?current.nativeAntigravity:undefined
        if (['subscription','cursor','antigravity'].includes(provider) && !native) return
        const thread = native ? ('threadId' in native ? native.threadId : native.id) : session.id
        const account = native ? ('account' in native ? native.account : native.accountScope) :
          execution?.accountId ?? session.config.accountRoute?.accountId ?? requestId
        const model = execution?.routing?.effectiveModel ?? execution?.modelId ?? session.config.model ?? (native && 'model' in native ? native.model : undefined) ?? requestId
        return {owner, thread, account:provider+':'+account, model}
      }
      const previousIdentity = chatComputerIdentities.get(owner)
      const current = identity()
      if (previousIdentity && (!current || previousIdentity!==JSON.stringify([current.thread,current.account,current.model]))) {
        chatAuthorities.get(owner)?.revoke()
        computerTools.forget(owner)
        nativeCua.forget(owner)
        voiceBrowser?.forgetBackground(owner)
        voiceBrowser?.forgetYouTube(owner)
        chatComputerIdentities.delete(owner)
      }
      return makeComputerTurn(owner,objective,requestId,false,signal,session.workspaces.length>0,undefined,undefined,undefined,undefined,
        {id:session.id,provider,identity,visual:wantsChatTools(session,objective), resume, maximum:(session.config.contextSettings ?? controller!.settings.aiContext).maxToolCalls})
    }
    function makeComputerTurn(owner:string,objective:string,requestId:string,voiceOnly:boolean,turnSignal:AbortSignal,project=false,voiceCheck?:(s:AbortSignal)=>Promise<void>,voiceModel?:string,voiceAccount?:string,mark?:(stage:string)=>void,chatRoute?:{id:string;provider:string;visual:boolean;maximum:number;resume?:BrowserCheckpoint;identity:()=>VoiceComputerBinding|undefined}) {
      const localChat=voiceOnly?companion!:chat!
      const chatPreview = chatRoute?.visual ? chatPreviews.create(chatRoute.id, requestId) : undefined
      const taskPreview = chatPreview?.preview ?? preview
      const authority = chatRoute ? chatAuthority(owner,chatRoute.provider==='subscription') : voiceAuthorization
      const revokeChat = () => { taskAbort.abort(); chatPreview?.close() }
      let chatCallId = requestId
      let initialIdentity: string | undefined
      const accessOwner=owner
      const originalEpoch=deviceEpoch,taskAbort=new AbortController()
      const turnScope:BrowserTurnScope={voice:voiceOnly,owner:accessOwner,objective}
      const approvalMode=controller!.settings.computerUse.approvalMode
      const chatBackgroundOnly=!!chatRoute && requestsBackgroundOnly(objective)
      let stoppedCua:CuaSessionStopped|undefined
      const check=async(signal:AbortSignal)=>{
        turnSignal.throwIfAborted()
        signal.throwIfAborted()
        taskAbort.signal.throwIfAborted()
        if(originalEpoch!==deviceEpoch)throw new ChatError('This desktop task ended when the device session changed.')
        if (chatRoute) {
          const current = chatRoute.identity()
          if (!current) throw new ChatError('The conversation, account or provider session changed.')
          const identity = JSON.stringify([current.thread,current.account,current.model])
          if (initialIdentity && initialIdentity!==identity) { revokeChat(); throw new ChatError('The active provider session changed during computer use.') }
          initialIdentity = identity
          const previous = chatComputerIdentities.get(owner)
          if (previous && previous!==identity) { revokeChat(); throw new ChatError('The provider session that authorized this window has changed.') }
          chatComputerIdentities.set(owner,identity)
        }
        if (chatRoute && controller!.settings.computerUse.approvalMode !== approvalMode) throw new ChatError('The computer-use authorization changed.')
        if(stoppedCua)throw stoppedCua
        const cfg=controller!.settings
        if (chatRoute) {
          if (voiceDesktopLocked) throw new ChatError('Unlock the desktop session before using computer controls.')
          if (cfg.strictOffline) throw new ChatError('Strict Offline Mode blocks online chat computer use.')
          if (!cfg.computerUse.enabled) throw new ChatError('Computer use is disabled in Athena settings.')
        }
        if(voiceDesktopLocked || cfg.strictOffline || !cfg.computerUse.enabled || voiceOnly && (!cfg.computerUse.voice || cfg.applicationAutomation.engine!=='codex'))
          throw new ChatError('Computer use is unavailable. Check the current engine, desktop lock and automation permissions.')
        if(voiceOnly && (approvalMode!==cfg.computerUse.approvalMode || voiceModel && voiceModel!==cfg.applicationAutomation.model))throw new ChatError('The computer-use model or approval mode changed.')
        if(voiceCheck)await voiceCheck(signal)
      }
      const listWindows=async(target:AppIdentifier,signal:AbortSignal,pinned?:import('./desktop/codexComputerTools').CodexBrowserTarget)=>{
        await check(signal)
        if(!canObserveForeground() || controller!.settings.computerUse.blockedApps.includes(target))throw new ChatError('Window inspection requires application detection and authorized desktop access.')
        return workspaceStateSchema.parse(await desktopPlatform.workspace(target,{operation:'observe',tabs:true,details:true,...(pinned && (chatRoute || pinned.tab)?{pid:pinned.pid,window:pinned.window,tab:pinned.tab}:{})},signal))
      }
      const selectWindow=(state:import('./desktop/desktopContext').WorkspaceState,pin?:VoiceComputerTarget)=>{
        if (!chatRoute || !pin) return chooseWindow(state)
        if (state.pid!==pin.pid) return
        return state.windows.find(w=>w.id===pin.window && !w.hidden && !w.minimized &&
          (!pin.capture || w.captureId===pin.capture) && (!pin.tab || w.tabs?.some(t=>t.selected && t.id===pin.tab)))
      }
      const savedLocation = chatRoute && chat?.getSession(chatRoute.id)?.computerLocation
      const identity = chatRoute?.identity()
      const savedApp = appIdentifierSchema.safeParse(savedLocation?.app)
      const savedBrowser = savedLocation && savedApp.success && browserApps.includes(savedApp.data as BrowserApp) &&
        identity && savedLocation.owner===identity.owner && savedLocation.thread===identity.thread &&
        savedLocation.account===identity.account && savedLocation.model===identity.model
        ? {app:savedApp.data,pid:savedLocation.pid,window:savedLocation.window,tab:savedLocation.tab,url:savedLocation.origin} : undefined
      const currentSelection = /\b(?:currently selected|selected|current|new|different) (?:browser )?(?:window|tab)\b/i.test(objective)
      let lastSelected:import('./desktop/codexComputerTools').CodexBrowserTarget|undefined =
        chatRoute && currentSelection && !chatRoute.resume ? undefined : computerTools.previousBrowser(owner) ?? savedBrowser
      const requestedProjectOrigins = new Set((objective.match(/https?:\/\/[^\s)`"'<>]+/gi) ?? [])
        .filter(value=>URL.canParse(value) && isProjectPreviewAddress(new URL(value))).map(value=>new URL(value).origin))
      const browserTarget=async(signal:AbortSignal,initialSearch?:Pick<import('../../shared/applicationAutomation').BrowserSearchRequest,'browser'|'destination'>)=>{
        await check(signal)
        if(!canObserveForeground() || !controller!.settings.automationPermissions.browserInteraction)throw new ChatError('Enable browser interaction and desktop application detection to inspect the browser.')
        const background=(voiceOnly || chatRoute || controller!.settings.computerUse.handsFreeBrowserSearches && isPageSearchRequest(objective)) && await voiceBrowser?.backgroundTarget(signal)
        const namedBrowser = chatRoute && browserApps.find(app => new RegExp('\\b'+app+'\\b','i').test(objective))
        if(background && (!namedBrowser || namedBrowser===background.app) && (!chatRoute || !lastSelected || background.pid===lastSelected.pid && background.window===lastSelected.window && background.tab===lastSelected.tab))return background
        if(process.platform==='darwin' && initialSearch && controller!.settings.computerUse.handsFreeBrowserSearches && isPageSearchRequest(objective)){
          const current=await voiceBrowser?.initialSearchTarget(initialSearch.browser,initialSearch.destination,signal)
          if(current)return current
        }
        const target=chatRoute ? namedBrowser || lastSelected?.app || await desktopContext.foregroundBrowser(signal) || await desktopContext.uniqueBackgroundBrowser(undefined,signal)
          : await desktopContext.browser(undefined,signal)??lastSelected?.app
        if(!target || !browserApps.includes(target as BrowserApp))return
        const pin=lastSelected?.app===target?lastSelected:undefined
        let state=await listWindows(target,signal,pin)
        let win=chatRoute && !pin && requestedProjectOrigins.size && state.windows.length>1
          ? state.windows.find(window=>window.focused) : selectWindow(state,pin)
        // A background Chromium observation returns tab identity before it
        // returns a committed document. Re-read only the unique selected tab.
        // This identifies a potential consent target without activating Chrome
        // or sending its page contents to the planner.
        if((scopeForVoice || chatRoute) && !state.focused && win && !win.address && state.windows.filter(w=>!w.hidden && !w.minimized).length===1){
          const tabs=win.tabs?.filter(tab=>tab.selected)
          if(tabs?.length===1){
            const selected={app:target,pid:state.pid,window:win.id,tab:tabs[0].id}
            const verified=await listWindows(target,signal,selected)
            const visible=verified.windows.filter(w=>!w.hidden && !w.minimized)
            const current=visible[0]
            if(verified.pid===selected.pid && visible.length===1 && current.id===selected.window &&
              current.tabs?.filter(tab=>tab.selected).length===1 && current.tabs.some(tab=>tab.selected && tab.id===selected.tab)){
              state=verified
              win=current
            }
          }
        }
        if (chatRoute && !pin && requestedProjectOrigins.size) {
          const matching = state.windows.filter(window=>!window.hidden && !window.minimized && window.address && URL.canParse(window.address) &&
            requestedProjectOrigins.has(new URL(window.address).origin) && window.tabs?.some(tab=>tab.selected))
          if (matching.length===1) win=matching[0]
          else if (matching.length>1 && !matching.some(window=>window===win && window.focused))
            throw new ChatError('Several windows match this project server. Select the intended project tab.')
        }
        if(chatRoute && !win && !pin && state.windows.length>1) throw new ChatError('Several browser windows are available. Select the intended project tab.')
        if(win){
          const observed={app:target,pid:state.pid,window:win.id,capture:win.captureId,tab:win.tabs?.find(t=>t.selected)?.id,url:win.address,focused:state.focused && win.focused}
          if(!chatRoute && observed.tab && observed.url)lastSelected=observed
          return observed
        }
        if (chatRoute && pin) throw new ChatError('The previously selected browser window or tab is no longer available. Select the intended tab before continuing.')
      }
      const confirm=async(title:string,description:string,signal:AbortSignal,present?:()=>Promise<boolean>)=>{
        const active=canObserveForeground()?await foreground(signal):undefined
        const before=active?.id?await listWindows(active.id,signal):undefined
        const original=before?.windows.find(w=>w.focused && !w.hidden && !w.minimized)
        turnScope.clearGrant?.()
        let changed=false
        const unsubscribe=original && before ? automationFocus.subscribe(stamp=>{
          if(stamp.pid!==process.pid && (stamp.pid!==before.pid || stamp.window!==original.id)){
            changed=true;turnScope.clearGrant?.()
          }
        }):undefined
        let expiry:ReturnType<typeof setTimeout>|undefined
        const clear=()=>{unsubscribe?.();clearTimeout(expiry);turnScope.focusGrant=undefined;turnScope.clearGrant=undefined}
        turnScope.clearGrant=clear
        let approved=false
        try{
          const allowLabel=voiceOnly && title==='Allow routine control of this browser tab?' ? 'Allow for this voice session' :
            voiceOnly && title==='Share this context with Codex?' ? 'Share for this voice session' : undefined
          if (chatRoute) {
            // Older local drivers describe the Codex recipient in their review.
            // The same review in an ACP/sandbox turn names its actual recipient.
            const recipient = chatRoute.provider === 'subscription' ? 'Codex' : chatRoute.provider
            description = description.replace(/your ChatGPT subscription|this Codex thread|Codex/g, recipient)
            title = title.replace(/Codex/g, recipient)
          }
          approved=await (present?.()??confirmVoiceOperation({title,description,allowLabel},signal))
          if(approved && !changed && active?.id && before?.focused && original && (!chatRoute || !requestsBackgroundOnly(objective))){
            const after=await listWindows(active.id,signal)
            const same=after.windows.find(w=>w.id===original.id && !w.minimized && !w.hidden)
            const tab=original.tabs?.find(t=>t.selected)?.id
            if(!changed && same && after.foreground===process.pid && after.pid===before.pid && tab===same.tabs?.find(t=>t.selected)?.id){
              if(tab && browserApps.some(id=>id===active.id)){
                turnScope.focusGrant={app:active.id,pid:before.pid,window:original.id,tab}
                expiry=setTimeout(clear,2000)
              }
              await desktopPlatform.workspace(active.id,{operation:'activate',...windowRequest(after,same),details:true},signal)
            }
          }
        }finally{if(!turnScope.focusGrant)clear()}
        return approved
      }
      let binding:CuaBinding|undefined, cuaDenied=false
      const scopedBinding=()=>{
        if (chatRoute) {
          const context = chatRoute.identity()
          if (!context || binding && binding.threadId !== context.thread) return
          return approvalMode==='always-ask'?{...context,thread:context.thread+':'+chatCallId}:context
        }
        return voiceOnly && voiceAccount && voiceModel && binding && approvalMode!=='always-ask'
        ? {owner,thread:binding.threadId,account:voiceAccount,model:voiceModel} : undefined
      }
      const scopeForVoice=voiceOnly && !!voiceAccount && !!voiceModel && approvalMode!=='always-ask'
      const voiceConsent=async(request:VoiceComputerConsent,signal:AbortSignal)=>{
        let selected:ReadonlySet<VoiceComputerScope>|undefined
        await confirm('Authorize computer use','',signal,()=>showApproval(signal,async()=>{
          toolDialogs.getStore()?.push('scoped authorization')
          selected=await showVoiceComputerConsent(approvalParent(),request,signal)
          return !!selected?.size
        }))
        return selected
      }
      const targetBinding=(youtube:boolean)=>{
        const context=scopedBinding()
        return context && chatRoute && youtube ? {...context,owner:context.owner+':youtube'} : context
      }
      const hasScope=(target:VoiceComputerTarget,scope:VoiceComputerScope,youtube=false)=>{
        const context=targetBinding(youtube), settings=controller!.settings
        return !!context && settings.computerUse.enabled && (!!chatRoute || settings.computerUse.voice) && settings.computerUse.approvalMode===approvalMode &&
          !settings.strictOffline && !voiceDesktopLocked && (!!chatRoute || settings.automationPermissions.externalMessageSubmission) &&
          !settings.computerUse.blockedApps.includes(target.app) && authority.has(context,target,scope)
      }
      const requireScope=(scopeForVoice || chatRoute)?async(target:import('./desktop/voiceComputerAuthorization').VoiceComputerTarget,scopes:readonly VoiceComputerScope[],signal:AbortSignal,revalidate?:()=>Promise<boolean>,youtube=false)=>{
        const context=targetBinding(youtube)
        if(!context)throw new ChatError(chatRoute?'The chat automation session is unavailable.':'The voice automation thread is not ready.')
        await check(signal)
        if (chatRoute && !youtube && browserApps.includes(target.app as BrowserApp) && scopes.some(scope=>scope!=='control') &&
            (!target.tab || !target.url)) throw new ChatError('Select an identifiable browser tab before sharing its contents with this conversation.')
        if (chatRoute && project && target.tab && scopes.some(scope=>scope!=='control') &&
            requestedProjectOrigins.size && (!target.url || !URL.canParse(target.url) || !requestedProjectOrigins.has(new URL(target.url).origin)))
          throw new ChatError('The selected tab does not match the requested project server. Open the verified project URL with athena_open_project_preview before inspection.')
        if (chatRoute && binding && target.app in APPLICATIONS)
          await authorizeCua(binding, APPLICATIONS[target.app as AppIdentifier].bundleId, target.url)
        mark?.('authorizationStartedMs')
        if (chatRoute && scopes.includes('structured') && !scopes.includes('control') && /\b(?:click|press|play|pause|type|enter|scroll|select|open|navigate|test|interact|calculate)\b/i.test(objective))
          scopes = ['control', ...scopes]
        const chatConsent = async (request:VoiceComputerConsent, consentSignal:AbortSignal) => {
          const app = target.applicationName ?? APPLICATIONS[target.app as AppIdentifier]?.name
          const place = target.url && URL.canParse(target.url) ? ' at '+new URL(target.url).origin : ''
          const labels = {control:'Use routine controls in this window', structured:'Share its accessible text and controls', snapshot:'Share images of this window'}
          const detail = request.requested.map(scope => '• '+labels[scope]).join('\n')+
            '\n\nFor this conversation with '+(chatRoute!.provider==='subscription'?'Codex':chatRoute!.provider)+' ('+context.model+'). '+
            (approvalMode==='always-ask'?'This operation only.':'Expires in '+request.timeoutMinutes+' minutes.')
          const yes = await confirm('Authorize '+app+place+' for this chat?', detail, consentSignal, () => showApproval(consentSignal, async () => {
            toolDialogs.getStore()?.push('chat authorization')
            const title = 'Authorize '+app+place+' for this chat?'
            const result = await dialog.showMessageBox(controller!.windows.control, {title, message:title, detail, type:'question', buttons:['Deny',approvalMode==='always-ask'?'Allow this operation':'Allow for this chat'], defaultId:0, cancelId:0, noLink:true, signal:consentSignal})
            return result.response===1 && !consentSignal.aborted
          }))
          if (!yes && !consentSignal.aborted) taskAbort.abort(new ComputerScopeNotGranted('Permission denied for this chat’s requested window scope.'))
          return yes ? new Set(request.requested) : undefined
        }
        await scopedConsent.run(chatRoute?chatConsent:voiceConsent,()=>authority.require(context,target,scopes,signal,async()=>{
          await check(signal)
          if(revalidate)return revalidate()
          const id=appIdentifierSchema.safeParse(target.app)
          if(!id.success)return false
          const state=await listWindows(id.data,signal,{...target,app:id.data})
          const window=state.windows.find(w=>w.id===target.window && !w.hidden && !w.minimized)
          if(!window)return false
          const current={app:id.data,pid:state.pid,window:window.id,tab:target.tab?window.tabs?.find(t=>t.selected)?.id:undefined,url:target.tab?window.address:undefined}
          return (!target.tab || !!current.tab) && voiceComputerTargetKey(current)===voiceComputerTargetKey(target)
        }))
        if (chatRoute) {
          const session = chat!.getSession(chatRoute.id)
          const recipient = chatRoute.identity()
          const user = session?.messages.findLast(message=>message.role==='user')
          if (session && user && recipient) session.computerLocation = {
            ...recipient,userMessageId:user.id,app:target.app,pid:target.pid,window:target.window,tab:target.tab,
            origin:target.url && URL.canParse(target.url) ? new URL(target.url).origin : undefined,
          }
        }
        if (chatPreview) {
          await check(signal)
          const valid = () => !taskAbort.signal.aborted && originalEpoch===deviceEpoch && scopes.every(scope=>hasScope(target,scope,youtube))
          chatPreview.bind(target, valid, youtube)
          if (!revalidate) {
            const id = appIdentifierSchema.safeParse(target.app)
            if (id.success) {
              const state = await listWindows(id.data,signal,{...target,app:id.data})
              const window = state.windows.find(w=>w.id===target.window && !w.hidden && !w.minimized)
              if (state.pid===target.pid && window?.captureId && valid())
                taskPreview.target({pid:target.pid, captureId:window.captureId, application:APPLICATIONS[id.data].name, bounds:window.bounds, background:!state.focused},'Using '+APPLICATIONS[id.data].name,stopPreviewTask)
            }
          }
        }
        mark?.('authorizationReadyMs')
      }:undefined
      if(requireScope)turnScope.authorizedControl=target=>hasScope(target,'control')
      let unavailableCua: string | undefined
      let localProjectTab: string | undefined
      let authorizedTab:import('./desktop/codexComputerTools').CodexBrowserTarget|undefined
      if (chatRoute?.visual) {
        const requested = new Set(explicitPageUrls(objective))
        turnScope.requestedCorporatePage = async (value, selected) => {
          if (!URL.canParse(value)) return false
          const url = new URL(value)
          url.hash = ''
          // Without a literal link, read only the browser document the user
          // actually shared with this provider. Navigation needs its own target.
          const shared = !requested.size && selected?.url === value && selected.tab && authorizedTab &&
            voiceComputerTargetKey(selected) === voiceComputerTargetKey(authorizedTab) && hasScope(selected,'structured')
          return !!(requested.has(url.href) || shared) && corporateBrowserPage(value, turnSignal)
        }
      }
      if(chatRoute && project)turnScope.approvedProjectPage=target=>
        !!authorizedTab && !!target.tab && !!target.url && URL.canParse(target.url) &&
        isProjectPreviewAddress(new URL(target.url)) && voiceComputerTargetKey(target)===voiceComputerTargetKey(authorizedTab) &&
        hasScope(target,'structured')
      const isProjectPage=(target:import('./desktop/codexComputerTools').CodexBrowserTarget)=>
        !!target.url && URL.canParse(target.url) && isProjectPreviewAddress(new URL(target.url)) &&
        (new URL(target.url).origin===turnScope.previewOrigin || turnScope.approvedProjectPage?.(target)===true)
      const controls=new CodexCuaControls()
      let selectedMethod:string|undefined, fallbackReason:string|undefined
      const preferredComputer:NonNullable<import('./ai/nativeActionRegistry').NativeActionOptions['preferredComputer']>=async(name,args,signal,allowed,diagnostics)=>{
        const projectBrowser=chatRoute && project && controller!.settings.applicationAutomation.localProjectBrowser &&
          name==='athena_browser_action' && authorizedTab?.app==='chrome' && isProjectPage(authorizedTab)
        if(chatBackgroundOnly && name==='athena_browser_action' && !projectBrowser)
          throw new ChatError('Background page inspection requires the authorized project tab. Select its window using target_window.')
        const operation=cuaOperation(name,args) ?? (projectBrowser && ['click-observed','choose','upload','download'].includes(String(args.action)) ? String(args.action) : undefined)
        const local=(reason:string)=>{diagnostics.executionMethod=selectedMethod='Athena local driver';fallbackReason=reason;diagnostics.fallbackReason=reason;return undefined}
        if(cuaDenied)throw new ChatError('The Codex computer-use plugin is disabled for this thread.')
        if(!operation){
          const id=appIdentifierSchema.safeParse(args.app??args.browser??authorizedTab?.app)
          if(binding && id.success)await authorizeCua(binding,APPLICATIONS[id.data].bundleId,typeof args.url==='string'?args.url:authorizedTab?.url)
          return local('Window setup or this operation uses the registered local driver.')
        }
        if(!binding || process.platform!=='darwin')return local(unavailableCua ?? 'The scoped native CUA application interface is unavailable on this platform or turn.')
        if(operation==='navigate' && authorizedTab && (!authorizedTab.url || /^(?:about:blank|chrome:\/\/newtab\/?|edge:\/\/newtab\/?|about:newtab)$/.test(authorizedTab.url))){
          const destination=String(args.url)
          await authorizeCua(binding,APPLICATIONS[authorizedTab.app].bundleId,destination)
          return local('The selected empty tab has no web document for CUA to identify. The local window driver will open the requested address.')
        }
        const browser=name==='athena_browser_action'
        const input=!['inspect','read','athena_desktop_inspect_accessible_ui'].includes(operation)
        const current=async()=>{
          await check(signal);await allowed()
          if(requireScope && authorizedTab && !hasScope(authorizedTab,input?'control':'structured'))
            throw new ChatError('Computer-use authorization ended before the operation.')
          const cfg=controller!.settings, p=cfg.automationPermissions
          if(!canObserveForeground() || !permissions.isCapabilityAllowed('accessibilityControl') || !p.desktopUIInteraction ||
             !p.screenObservation || input && !cfg.computerUse.input || browser && (!p.browserAccess || !p.browserInteraction || !cfg.webAccess.webSearchEnabled))
            throw new ChatError('Enable the required application, observation and input permissions for Codex computer use.')
          const app=browser?authorizedTab?.app:args.app
          if(!appIdentifierSchema.safeParse(app).success || app==='terminal' || cfg.computerUse.blockedApps.includes(app as AppIdentifier))throw new ChatError('The intended application is unavailable or outside the allowed scope.')
          const id=app as AppIdentifier, pin=browser || chatRoute && authorizedTab?.app===id ? authorizedTab : undefined
          const state=await listWindows(id,signal,pin), w=selectWindow(state,pin)
          if(!w || w.minimized || w.hidden || !(chatRoute && pin) && !state.focused && state.windows.filter(x=>!x.hidden && !x.minimized).length!==1)return
          if(!browser && (!authorizedTab || authorizedTab.app!==id || authorizedTab.pid!==state.pid || authorizedTab.window!==w.id))
            throw new ChatError('The authorized desktop window changed. Inspect the current window before acting.')
          const selected=w.tabs?.find(t=>t.selected),tab=selected?.id
          const uniqueTitle=selected?.title && state.windows.flatMap(win=>(win.tabs??[]).filter(t=>t.selected)).filter(t=>t.title===selected.title).length===1 ? w.documentTitle || selected.title : undefined
          if(browserApps.includes(id as BrowserApp)){
            if(!browser || !tab || !w.address)throw new ChatError('Use the scoped browser control for an identifiable, selected web tab.')
            if(!authorizedTab || authorizedTab.pid!==state.pid || authorizedTab.window!==w.id || authorizedTab.tab!==tab)throw new ChatError('The selected tab is no longer the authorized tab.')
            if(!isProjectPage({...authorizedTab,url:w.address}) && !await isPublicBrowserURL(w.address) && !await turnScope.requestedCorporatePage?.(w.address,{...authorizedTab,url:w.address}))throw new ChatError('This tab is outside the authorized browser scope. Supply the internal HTTPS address or select and authorize its tab.')
          }
          return {app:id,pid:state.pid,window:w.id,tab:browser?tab:undefined,url:browser?w.address:undefined,uniqueTitle:browser?uniqueTitle:undefined,uniqueWindowTitle:browser?w.uniqueWindowTitle:undefined}
        }
        const target=await current()
        if(!target)throw new ChatError('Select the intended application window so Codex can verify it.')
        mark?.('targetReadyMs')
        let call
        const winState=await listWindows(target.app,signal,target)
        const observedWindow=winState.windows.find(w=>w.id===target.window && w.captureId && !w.hidden && !w.minimized)
        if(observedWindow?.captureId && winState.pid===target.pid)taskPreview.target({pid:target.pid,captureId:observedWindow.captureId,application:APPLICATIONS[target.app].name,
          title:observedWindow.uniqueWindowTitle,bounds:observedWindow.bounds,background:!winState.focused},name.replaceAll('_',' '),stopPreviewTask)
        const bundle=APPLICATIONS[target.app].bundleId
        if(browser && target.url!==authorizedTab?.url)throw new ChatError('The page changed since authorization. Inspect the selected tab again.')
        const projectTab = chatRoute && project && browser && target.tab && isProjectPage(target)
          ? JSON.stringify([target.pid,target.window,target.tab,target.url]) : undefined
        if(projectBrowser && projectTab && target.tab && target.url && authorizedTab){
          const grant=authorizedTab
          await authorizeCua(binding,bundle,target.url)
          diagnostics.executionMethod=selectedMethod='Athena local driver'
          diagnostics.observationMethod='Athena browser controls on the selected project tab'
          const historyURL=operation==='back' || operation==='forward' ? computerTools.historyDestination(owner,target,operation) : undefined
          const destination=operation==='navigate' && typeof args.url==='string' ? args.url : historyURL
          if(destination){
            if(!URL.canParse(destination) || new URL(destination).origin!==new URL(target.url).origin)
              throw new ChatError('Choose a URL on the authorized project origin.')
            await authorizeCua(binding,bundle,destination)
          }
          return voiceBrowser!.run(args,signal,objective,{app:'chrome',pid:target.pid,window:target.window,tab:target.tab,url:target.url,capture:observedWindow?.captureId,
            historyURL,
            allowed:()=>!taskAbort.signal.aborted && !turnSignal.aborted && controller!.settings.applicationAutomation.localProjectBrowser &&
              hasScope(grant,input?'control':'structured')})
        }
        if (projectTab && controller!.settings.applicationAutomation.fallback) {
          const duplicate = localProjectTab!==projectTab && (await desktopPlatform.runningApplications?.(signal))?.filter(app=>app.app===bundle).length
          if (localProjectTab===projectTab || duplicate && duplicate>1) {
            await authorizeCua(binding,bundle,target.url)
            localProjectTab = projectTab
            return local('Using the exact project window and tab through the window-bound driver.')
          }
        }
        if(unavailableCua){
          await authorizeCua(binding,bundle,target.url)
          return local(unavailableCua)
        }
        try{call=await nativeCua.application(owner,binding,bundle,signal,target.url,detail=>confirm('Codex computer-use approval',detail,signal),chatRoute ? reason=>budget?.stopForProvider(reason) : undefined)}
        catch(error){
          if(error instanceof CuaSessionStopped)stoppedCua=error
          if(error instanceof CuaUnavailable && (!voiceOnly || controller!.settings.applicationAutomation.fallback))return local(error.userMessage)
          throw error
        }
        diagnostics.executionMethod=selectedMethod='Codex cua_repl.js'
        diagnostics.observationMethod='Codex native application accessibility'
        diagnostics.cursor='Codex native feedback; visibility not reported by the protocol'
        const parent=binding
        const controlContext:CuaControlContext={target,current,call,signal,
          historyDestination:direction=>computerTools.historyDestination(owner,target,direction),
          resolveLink:async label=>{
            if(!target.tab || !target.url)return
            const active=await current()
            if(!active || active.url!==target.url)throw new ChatError('The selected page changed before the link could be verified.')
            const observed=workspaceStateSchema.parse(await desktopPlatform.workspace(target.app,{operation:'observe',tabs:true,details:true,
              pid:target.pid,window:target.window,tab:target.tab,url:target.url,linkLabel:label},signal))
            const win=observed.windows.find(w=>w.id===target.window && w.address===target.url && w.tabs?.some(t=>t.id===target.tab && t.selected))
            if(observed.pid===target.pid && win && !win.minimized && !win.hidden)return win.linkDestination
          },
          allowDestination:async url=>{
            if(!isProjectPage({...target,url}) && !await isPublicBrowserURL(url) && !await turnScope.requestedCorporatePage?.(url))throw new ChatError('This destination is outside the authorized scope.')
            await authorizeCua(parent,bundle,url)
            if(requireScope && target.url && new URL(target.url).origin!==new URL(url).origin &&
              !await confirm('Open a different site?', 'Open '+new URL(url).origin+' in the selected tab? The current grant covers the existing site.',signal))
              throw new ChatError('The new site was declined.')
          },
          handsFreeControl:approvalMode==='full-access' && hasScope(target,'control'),
          routineControl:requireScope && hasScope(target,'control'),
          dispatchInput:()=>mark?.('firstInputDispatchMs'),
          confirm:detail=>confirm('Allow this computer action?',detail,signal)}
        try{return await controls.run({name,args},controlContext)}catch(error){
          if(error instanceof CuaSessionStopped)stoppedCua=error
          // The native app interface can resolve a different Chrome profile.
          // Retry only an observation on the independently verified project tab.
          if (projectTab && !input && controller!.settings.applicationAutomation.fallback && error instanceof ChatError &&
              error.userMessage.includes('document seen by Codex differs from the authorized tab')) {
            const verified = await current()
            if (verified?.pid===target.pid && verified.window===target.window && verified.tab===target.tab && verified.url===target.url) {
              await authorizeCua(binding,bundle,target.url)
              localProjectTab = projectTab
              return local('The native document differed. Using the verified project tab through the window-bound driver.')
            }
          }
          if(error instanceof StaleCuaTarget && operation==='media' && controlContext.routineControl)
            return controls.run({name,args},controlContext)
          if(error instanceof UnsupportedCuaControl)return local(error.userMessage)
          throw error
        }
      }
      const registry=nativeActions.createTools({localChat,userText:objective,requestId:owner+':'+requestId,voiceOnly,providerBound:!!chatRoute,chatOperationBudget:!!chatRoute,preferredComputer,
        authorizedRoutineComputerStep:(action,input)=>!!requireScope && !!authorizedTab && hasScope(authorizedTab,'control') && (
          approvalMode==='full-access' && hasScope(authorizedTab,'structured') && !sensitiveComputerControl.test(String(input.label??'')) && (
            action==='athena.browser.action' && ['click','type','scroll','choose','upload'].includes(String(input.action)) ||
            action==='athena.desktop.clickAccessibleElement' && input.app===authorizedTab.app) ||
          action==='athena.desktop.selectWindow' && input.selection==='current' && String(input.name).toLowerCase()===APPLICATIONS[authorizedTab.app].name.toLowerCase() ||
          action==='athena.desktop.clickAccessibleElement' && input.app==='calculator' && authorizedTab.app===input.app && hasScope(authorizedTab,'structured') &&
            routineCalculatorKey(objective,controls.observedCalculatorKey(authorizedTab,input.label)??String(input.label),true) ||
          action==='athena.browser.action' && (input.action==='click' && /^(?:play|pause)(?:$|\s*(?:\(k\)|keyboard shortcut k)$)/i.test(String(input.label)) ||
          input.action==='media' && ['play','pause'].includes(String(input.operation)) ||
          ['type','submit-search'].includes(String(input.action)) && hasScope(authorizedTab,'structured') &&
            controls.isObservedSearchField(authorizedTab,input.label) && containsSpokenSearchText(objective,input.text))),
        reviewComputerStep:(description,signal)=>confirm('Allow this Codex computer action?',description,signal)})
      const tools=computerTools.forTurn({
        approveEachCapture: !!chatRoute && approvalMode==='always-ask',
        owner:accessOwner,chatSession:voiceOnly?undefined:owner,hasUnverifiedInput:()=>controls.hasUnverifiedInput,objective,registry,check,browserTarget,listWindows,bindTarget:target=>{authorizedTab=target;if(chatRoute && target?.tab)lastSelected=target},
        authorizeScope:requireScope,
        authorizeBrowserObservation:async(target,signal)=>{
          await check(signal)
          const cfg=controller!.settings
          if(!canObserveForeground() || !cfg.automationPermissions.browserAccess || !cfg.automationPermissions.browserInteraction || cfg.computerUse.blockedApps.includes(target.app))
            throw new ChatError('Browser observation is unavailable for the selected application.')
          if(cuaDenied)throw new ChatError('The Codex computer-use plugin is disabled for this thread.')
          if(binding)await authorizeCua(binding,APPLICATIONS[target.app].bundleId,target.url)
          signal.throwIfAborted()
        },
        withTabSelection:(selection,run)=>browserScope.run({...turnScope,selection},run),
        handsFreeSearch:()=>chatRoute ? approvalMode!=='always-ask' : !(voiceOnly && approvalMode==='always-ask') && controller!.settings.computerUse.handsFreeBrowserSearches,
        confirm,
        openWindow:async(target,text,gate,signal,grants)=>{
          const selected=chatRoute && controller!.settings.computerUse.backgroundControl && browserApps.includes(target as BrowserApp)
            ? await browserTarget(signal) : undefined
          const pin=selected?.app===target && selected.tab && selected.url && selected.capture ? selected : undefined
          if(chatBackgroundOnly && !pin)throw new ChatError('The requested background snapshot needs a verified browser window, selected tab and page.')
          const state=await listWindows(target,signal,pin)
          const window=pin ? selectWindow(state,pin) : state.focused && state.windows.find(w=>w.focused && !w.hidden && !w.minimized)
          if(!window)throw new ChatError('Focus the window you want to share with Codex.')
          return openWindow(target,text,gate,signal,{
            application:APPLICATIONS[target].name, pid:state.pid, window:window.id,
            capture:window.captureId, tab:window.tabs?.find(item=>item.selected)?.id
          },'codex',grants,requireScope?{authorize:requireScope,check:hasScope,snapshotTarget:pin,handsFreeChat:!!chatRoute && approvalMode==='full-access'}:undefined)
        },
        canReopenProjectPreview:(target,url)=>approvalMode==='full-access' && !!target.tab && !!target.url && URL.canParse(target.url) &&
          new URL(target.url).origin===new URL(url).origin && hasScope(target,'control'),
        openProjectPreview:project?async(url,signal,selected)=>{
          const preview=new URL(url)
          if(!isProjectPreviewAddress(preview) || preview.search || preview.hash)
            throw new ChatError('Choose an unprivileged loopback port for this development server.')
          turnScope.previewOrigin=preview.origin
          try {
            let projectTab:import('./desktop/existingBrowser').ProjectBrowserTab|undefined
            let previewBrowser:BrowserApp|undefined
            if (chatRoute && binding) {
              const target = selected ?? await browserTarget(signal)
              const browser = target?.app ?? browserApps.find(id=>app.getApplicationNameForProtocol(preview.protocol.slice(0,-1)).toLowerCase().includes(id))
              if (!browser) throw new ChatError('Choose the browser to open this project preview.')
              if (!browserApps.includes(browser as BrowserApp)) throw new ChatError('The selected application is not a supported browser.')
              previewBrowser=browser as BrowserApp
              await authorizeCua(binding,APPLICATIONS[browser].bundleId,url)
              if(process.platform==='darwin' && controller!.settings.applicationAutomation.localProjectBrowser &&
                 target?.app==='chrome' && target.tab && target.url && URL.canParse(target.url) && new URL(target.url).origin===preview.origin){
                projectTab={app:'chrome',pid:target.pid,window:target.window,tab:target.tab,url:target.url,capture:target.capture,
                  allowed:()=>!signal.aborted && !!scopedBinding() && originalEpoch===deviceEpoch && controller!.settings.applicationAutomation.localProjectBrowser}
              }
            }
            const result=await voiceBrowser!.run({action:'window',operation:'navigate',url,browser:previewBrowser},signal,projectTab?objective:'Use the existing browser',projectTab)
            if(!result.ok)turnScope.previewOrigin=undefined
            if (chatRoute && chatPreview && result.ok && result.verified===true) {
              const pin = await browserTarget(signal)
              if (pin?.url!==preview.href || !pin.tab || previewBrowser && pin.app!==previewBrowser)
                throw new ChatError('The project URL was opened but its browser tab could not be verified. Inspect the intended tab before retrying.')
              if (pin.capture) {
                chatPreview.bind(pin, () => !taskAbort.signal.aborted && !turnSignal.aborted && !!chatRoute.identity() && turnScope.previewOrigin===preview.origin)
                taskPreview.target({pid:pin.pid,captureId:pin.capture,application:APPLICATIONS[pin.app].name,background:!pin.focused},'Project preview',stopPreviewTask)
              }
            }
            return result
          } catch(error){turnScope.previewOrigin=undefined;throw error}
        }:undefined,
      })
      const budget = chatRoute && new ChatComputerBudget(chatRoute.maximum, chatRoute.resume)
      let verifyFirstAction = !!chatRoute?.resume
      let lastEngine = 'Athena computer-use adapter'
      if (budget) {
        if (chatRoute?.resume) tools.validateCompletion = () => {
          if (!budget.resumedOperationVerified || budget.blocker()) throw new ChatError('The resumed turn did not verify the pending browser work. Inspect the saved checks and continue on the original tab.')
        }
        tools.chatOperationBudget = true
        tools.maxCalls = budget.maximum
        tools.verifyContinuationTarget = async signal => {
          const target = await browserTarget(signal)
          if (!chatRoute?.resume?.pin || browserTargetKey(target)!==chatRoute.resume.pin)
            throw new ChatError('The authorized tab, window or URL changed. Restore the original page and continue the unfinished verification.')
          await check(signal)
        }
      }
      tools.prepareComputerTurn=async(turn,signal)=>{
        await check(signal)
        try {
          if(process.platform!=='darwin')throw new CuaUnavailable('The scoped cua_repl application adapter is currently available on macOS.')
          await nativeCua.check(owner,turn,signal)
          return 'The native cua_repl.js registration is verified for these scoped controls.'
        } catch(error) {
          signal.throwIfAborted()
          if(!(error instanceof CuaUnavailable) || !controller!.settings.applicationAutomation.fallback)throw error
          unavailableCua=error.userMessage
          return 'Native cua_repl is unavailable. Use the same registered controls through Athena’s authorized local driver. '+unavailableCua
        }
      }
      tools.canRunLocalPlayback=thread=>{
        const target=computerTools.previousBrowser(owner)
        return process.platform==='darwin' && !!requireScope && !!target && !!voiceAccount && !!voiceModel &&
          voiceAuthorization.has({owner,thread,account:voiceAccount,model:voiceModel},target,'control')
      }
      // The voice planner deliberately hides the raw plugin. The verified,
      // separate tool registration still enforces the effective Codex policy.
      tools.bindComputerTurn=(turn,denied)=>{binding=turn;cuaDenied=denied && !voiceOnly}
      const dispose=tools.dispose
      let disposed = false
      tools.dispose=()=>{
        if (chatRoute && disposed) return
        disposed = true
        activeChatComputers.delete(revokeChat)
        covered?.forget(requestId)
        if (chatPreview) chatPreview.finish(!latestFailure && !taskAbort.signal.aborted && !turnSignal.aborted)
        else if (!chatRoute) preview.finishFor(requestId,!latestFailure && !taskAbort.signal.aborted)
        taskAbort.abort()
        turnScope.clearGrant?.()
        if(!voiceOnly && !chatRoute)voiceBrowser?.forgetBackground(accessOwner)
        const result=dispose?.()
        return result
      }
      const execute=tools.execute
      // The stdio listener was created outside the background chat's async
      // context. Restore the originating conversation before any registry call.
      const runInOrigin=AsyncLocalStorage.snapshot()
      let calculationReceipt:string|undefined
      let lastYouTubeSearch:{key:string;receipt:Promise<string>}|undefined
      const windowResults:string[]=[],windowActions:string[]=[]
      const existingResults=tools.verifiedResults,existingActions=tools.verifiedActions,existingObservations=tools.hasObservation,existingSearch=tools.verifiedSearchSubmission
      let windowSearch=false
      tools.verifiedResults=()=>[...existingResults(),...windowResults]
      tools.verifiedActions=()=>[...existingActions(),...windowActions]
      tools.hasObservation=()=>!!windowResults.length || existingObservations()
      tools.verifiedSearchSubmission=()=>windowSearch || existingSearch?.()===true
      let coveredImage:{raw:string;url:string}|undefined
      const formatOutput=tools.formatOutput
      tools.formatOutput=raw=>{
        if(!coveredImage || coveredImage.raw!==raw)return formatOutput?.(raw)
        const url=coveredImage.url;coveredImage=undefined
        return [{type:'input_text',text:raw},{type:'input_image',image_url:url,detail:'high'}]
      }
      if(covered && controller!.settings.computerUse.backgroundControl){
        for(const name of ['target_window','youtube_window','calculate_in_window'] as const)tools.definitions.push({name,description:realtimeTools[name].description,parameters:functionParameters(realtimeTools[name].schema)})
        tools.policy='For a YouTube request in Chrome, prefer youtube_window. For Calculator arithmetic use calculate_in_window. For other supported background apps use target_window. Follow up on the verified state and complete each requested step. '+(tools.policy??'')
        if(requestsBackgroundOnly(objective))tools.policy='Keep the current foreground application and pointer undisturbed. Use target_window for native controls or youtube_window for the existing Chrome session. Use the verified window evidence when answering.'
        const voiceCommand=voiceOnly && voiceBrowser && youtubeVoiceCommand(objective,voiceBrowser.hasYouTube(owner))
        if(voiceCommand)tools.policy='Use youtube_window with '+JSON.stringify(voiceCommand)+' for the requested YouTube step. It locates the Chrome tab, observes its controls, and verifies the result. Preserve any requested background focus and complete any remaining steps using current observations.'
      }
      const stopPreviewTask=()=>{taskAbort.abort();if(voiceOnly)codexVoice.cancel();else if(chatRoute)chat?.stopSession(chatRoute.id,'Stopped from the computer-use preview.')}
      let latestFailure:string|undefined
      tools.lastFailure=()=>latestFailure
      tools.execute=(name,input,signal)=>runInOrigin(()=>browserScope.run(turnScope,async()=>{
        signal=AbortSignal.any([signal,turnSignal,taskAbort.signal])
        const started=Date.now()
        selectedMethod=undefined;fallbackReason=undefined
        const painted=new Set<string>()
        const dialogs:string[]=[]
        let status:'completed'|'cancelled'|'failed'|'denied'='failed'
        let reason:string|undefined
        let errorCode:string|undefined
        let counted:ReturnType<ChatComputerBudget['begin']>|undefined
        let outcome:string|undefined
        try {
          const perform=()=>taskPreview.run(requestId,()=>toolDialogs.run(dialogs,async()=>{
            if (chatRoute) {
              await check(signal)
              if (cuaDenied && name !== 'athena_stop_automation') throw new ChatError('Computer use is disabled for this thread.')
              chatCallId = randomUUID()
              if (name!=='athena_stop_automation' && !chatRoute.visual) throw new ChatError('The controls are registered, but this instruction did not request a desktop target. Ask which application or browser tab to inspect.')
              if (budget && name!=='athena_stop_automation') {
                if (verifyFirstAction) {
                  await tools.verifyContinuationTarget!(signal)
                  verifyFirstAction=false
                }
                counted=budget.begin(name,input,computerTools.previousBrowser(owner),objective,lastEngine)
              }
              if (name==='athena_stop_automation') {
                const receipt = await execute(name,input,signal)
                chatPreview?.close()
                taskAbort.abort()
                return receipt
              }
            }
            if(covered && (!chatRoute || !calculationReceipt) && controller!.settings.computerUse.backgroundControl && calculatorRequest(objective) &&
              /^(?:athena_desktop_(?:open_application|inspect_accessible_ui|click_accessible_element|select_window)|target_window)$/.test(name)){
              name='calculate_in_window';input={}
            }
            if (chatRoute && covered && controller!.settings.computerUse.backgroundControl && name==='athena_desktop_open_application' &&
                (input as {app?:unknown} | null)?.app==='chrome' && /\b(?:search|play|open|visit|navigate to)\s+(?:on\s+)?youtube\b/i.test(objective) &&
                !/\b(?:do not|don't|without|instead of|safari|firefox|edge)\b/i.test(objective)) {
              name='youtube_window';input={action:'open'}
            }
            const youtubeCommand=!chatRoute && name==='athena_browser_action' && covered && controller!.settings.computerUse.backgroundControl && voiceBrowser
              ?youtubeBrowserStep(objective,voiceBrowser.hasYouTube(owner),input):undefined
            if(youtubeCommand){name='youtube_window';input=youtubeCommand}
            const chatBackgroundRead=chatBackgroundOnly && controller!.settings.computerUse.backgroundControl &&
              (name==='athena_capture_window' || name==='athena_browser_action' && project && !!binding &&
                controller!.settings.applicationAutomation.localProjectBrowser && ['inspect','read'].includes(String((input as {action?:unknown})?.action)))
            if(requestsBackgroundOnly(objective) && !chatBackgroundRead && !['target_window','youtube_window','calculate_in_window','athena_stop_automation','athena_list_windows','athena_desktop_running_apps'].includes(name) && tools.definitions.some(t=>t.name===name))
              throw new ChatError('The user wants foreground focus preserved. Use target_window for supported native controls or the scoped background browser function.')
            if(!['target_window','youtube_window','calculate_in_window'].includes(name) || !covered)return execute(name,input,signal)
            await check(signal)
            if(cuaDenied)throw new ChatError('Computer use is disabled for this thread.')
            if(!controller!.settings.computerUse.backgroundControl)throw new ChatError('Background control is disabled.')
            const app=name==='youtube_window'?'chrome':name==='calculate_in_window'?'calculator':await covered.resolve(realtimeTools.target_window.schema.parse(input).app,signal)
            if(binding)await authorizeCua(binding,typeof app==='string'?APPLICATIONS[app].bundleId:app.bundleId!,name==='youtube_window'?'https://www.youtube.com/':undefined)
            const authorize:import('./desktop/coveredWindow').CoveredAuthorize=async(target,scopes,revalidate)=>{
              if(requireScope)return requireScope(target,scopes,signal,revalidate,name==='youtube_window')
              const account=voiceAccount??chatGPT.selectedAccountId(),model=voiceModel??localChat.current().config.model
              const thread=approvalMode==='always-ask' || !account || !model?requestId:binding?.threadId??requestId
              const context={owner,thread,account:account??requestId,model:model??'Codex'}
              const consent=(req:VoiceComputerConsent,scopeSignal:AbortSignal)=>showApproval(scopeSignal,()=>{
                toolDialogs.getStore()?.push('scoped authorization')
                return showVoiceComputerConsent(approvalParent(),req,scopeSignal)
              })
              await scopedConsent.run(consent,()=>voiceAuthorization.require(context,target,scopes,signal,revalidate))
              await check(signal)
              if(!await revalidate())throw new ChatError('The authorized window changed.')
            }
            if(name==='calculate_in_window'){
              if(calculationReceipt)return calculationReceipt
              // A malformed model argument has not dispatched a key. When the
              // user's exact arithmetic is known, the shared keypad parser owns it.
              const expression=chatRoute && !calculatorRequest(objective) ? realtimeTools.calculate_in_window.schema.parse(input).expression : undefined
              calculationReceipt=JSON.stringify({ok:false,message:'A Calculator operation was already started. Inspect its result before repeating it.'})
              const result=await covered.calculate(requestId,objective,signal,authorize,stopPreviewTask,chatRoute ? expression : realtimeTools.calculate_in_window.schema.parse(input).expression)
              windowResults.push(result.message);windowActions.push(result.message)
              selectedMethod='Window-targeted Calculator keypad';calculationReceipt=JSON.stringify(result);return calculationReceipt
            }
            if(name==='youtube_window'){
              const command=realtimeTools.youtube_window.schema.parse(input)
              const runYouTube=async(step=command,expectedQuery?:string)=>{
                const result=await voiceBrowser!.operateYouTube(owner,step,objective,signal,authorize,taskPreview,stopPreviewTask)
                selectedMethod='Window-targeted Chrome'
                if(expectedQuery && (!result.verified || !('query' in result) || result.query!==expectedQuery))
                  return JSON.stringify({ok:false,verified:false,message:'The selected tab does not show the previous search. Inspect it before continuing.'})
                if(result.verified){windowResults.push(result.message);if(!['inspect','suggestions'].includes(step.action))windowActions.push(result.message)
                  if(['search','play-topic','back'].includes(step.action))windowSearch=true}
                return JSON.stringify(result)
              }
              if(command.action==='search'){
                const key=JSON.stringify([command.topic,command.genre,command.newTab??false])
                if(lastYouTubeSearch?.key===key){
                  await lastYouTubeSearch.receipt
                  return runYouTube({action:'inspect'},command.topic)
                }
                const receipt=runYouTube()
                lastYouTubeSearch={key,receipt}
                return receipt
              }
              if(command.action!=='inspect' && command.action!=='suggestions')lastYouTubeSearch=undefined
              return runYouTube()
            }
            const result=await covered.run(requestId,input,objective,signal,authorize,stopPreviewTask)
            selectedMethod='Window-targeted native Accessibility'
            const {image,...receipt}=result,raw=JSON.stringify(receipt)
            if(result.verified){
              const display=result.controls?.filter(c=>c.role==='AXStaticText' && c.value).map(c=>c.value).join(' ').slice(-160)
              const evidence=[result.message??'Observed the selected window.',display].filter(Boolean).join(' ')
              windowResults.push(evidence);if(result.inputIssued)windowActions.push(evidence)
            }
            if(image)coveredImage={raw,url:image}
            return raw
          }))
          const run = () => chatPreview ? chatPreviews.scope.run(chatPreview, perform) : perform()
          const result=interactionOverlay ? await interactionOverlay.reportTo(value=>painted.add(value),run,requestId) : await run()
          outcome=result
          const receipt=JSON.parse(result)
          if(receipt.ok===true)status='completed'
          else {
            reason=safeAutomationDiagnostic(String(receipt.error??receipt.message??'Unverified computer action'))
            if(typeof receipt.code==='string' && /^[a-z0-9-]{1,64}$/.test(receipt.code))errorCode=receipt.code
          }
          return result
        }catch(error){
          reason=safeAutomationDiagnostic(error instanceof Error?error.message:'Computer action failed.')
          if(error instanceof Error && 'automationCode' in error && typeof error.automationCode==='string'
              && /^[a-z0-9-]{1,64}$/.test(error.automationCode))errorCode=error.automationCode
          throw error
        }finally{
          if (budget && counted) budget.finish(counted,outcome)
          if (selectedMethod) lastEngine=selectedMethod
          if (budget && (budget.pending || budget.blocker())) localChat.recordBrowserLimit(budget.pending,budget.blocker() &&
            `${budget.blocker()} Athena recorded ${budget.used}/${budget.maximum} operations. Last attempted: ${name} on ${computerTools.previousBrowser(owner)?.app ?? 'the selected window'}.`)
          if (chatRoute && taskAbort.signal.reason instanceof ComputerScopeNotGranted) {
            status='denied'; reason=taskAbort.signal.reason.userMessage
          } else if(signal.aborted || turnSignal.aborted)status='cancelled'
          if((status==='failed' || status==='denied') && reason)latestFailure=reason
          // Only tool identifiers and renderer acknowledgments are recorded.
          // Page text, captured images, arguments and successful receipts stay out of the audit.
          void automationAudit.record({actionId:'athena.codex.computerTool',permission:'computerUse',status,durationMs:Date.now()-started,
            diagnostics:{taskId:requestId,sessionId:owner,provider:chatRoute?.provider??'Codex App Server',model:voiceModel??localChat.current().config.model??'Codex',
              ...(chatRoute && binding ? {threadId:binding.threadId,turnId:binding.turnId,toolAvailability:'Registered for this turn',authorization:cuaDenied?'Denied by thread policy':status==='denied'?'Permission denied':status==='completed'?'Passed action checks':'See action outcome'} : {}),
              ...(budget ? {operationsConsumed:String(budget.used),operationMaximum:String(budget.maximum)} : {}),requestedAction:name,executionMethod:selectedMethod??'Local computer tool',...(fallbackReason?{fallbackReason:String(fallbackReason)}:{} as Record<string,string>),approvalDialogs:dialogs.length?dialogs.join(', '):'None',cursor:selectedMethod==='Codex cua_repl.js'?'Native Codex cursor; visibility unreported':[...painted].join(' · ') || 'No target feedback painted',
              verification:status==='completed'?'Local tool returned success':'Unverified',...(reason?{failureReason:reason}:{}),...(errorCode?{errorCode}:{})}
          }).catch(()=>log('automation.audit_write_failed'))
        }
      }))
      if (chatRoute) {
        activeChatComputers.add(revokeChat)
        if(chatBackgroundOnly)tools.policy='Read the selected local project tab with the scoped browser or capture the authorized window without activating it. '+(tools.policy ?? '')
        tools.policy = (tools.policy ?? '')+' For a screenshot via the Codex JavaScript tool, extract the complete image URL even when it is embedded in receipt text: const r=await tools.athena_capture_window({app:"chrome"}); const url=JSON.stringify(r).match(/data:image\\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+/)?.[0]; if(url)image(url); else text("No new image returned"). Use the authorized app identifier. Never print encoded pixels.'
        if(project && controller!.settings.applicationAutomation.localProjectBrowser)
          tools.policy='For a local project in Chrome, use the registered browser control for inspection, clicks, form entry and verification. A successful background inspection can be followed by a browser action on the same tab. Athena displays the live preview automatically when enabled. '+(tools.policy ?? '')
        tools.policy = 'For visual work use Athena’s registered computer tools. Prefer youtube_window for Chrome YouTube playback and search, calculate_in_window for Calculator and target_window for other supported background windows. Reuse the bound tab and the verified receipt after each step. Refresh observations after a change or when evidence is missing. Capture another image only for new visual evidence. For a visual web check, verify the project server and URL using project tools first. Inspect an existing project tab through the registered scoped control, or open the verified local URL with athena_open_project_preview. Preserve form state. If the target is ambiguous, ask which window to use. Retry only after the target or permission has changed. '+(tools.policy ?? '')
        turnSignal.addEventListener('abort', () => { void tools.dispose?.() }, {once:true})
      }
      return tools
    }
    let voiceTask:AutomationEngineStatus['task']
    let codexConnection:AutomationEngineStatus['codex']
    const codexVoice=new CodexVoiceAutomation({
      service:codexCLI,cwd:codexVoiceCwd,
      selection:async()=>{
        if(!unifiedAccounts.isEnabled({provider:'subscription',accountId:'codex-local'}))throw new ChatError('Enable the Codex subscription account in AI settings.')
        const status=await codexCLI.status(),model=controller!.settings.applicationAutomation.model
        if(!status.authenticated || !status.identity || status.modelCatalog !== 'verified')throw new ChatError(status.message)
        if(!status.models.some(item=>item.id===model))throw new ChatError('The selected automation model is unavailable in your Codex account.')
        return {model,identity:status.identity}
      },
      tools:ctx=>makeComputerTurn(ctx.owner,ctx.objective,ctx.requestId,true,ctx.signal,false,ctx.check,ctx.model,ctx.identity,ctx.mark),
      timing:(requestId,diagnostics)=>{
        void automationAudit.record({actionId:'athena.voice.latency',permission:'computerUse',status:'completed',
          diagnostics:{taskId:requestId,...diagnostics}}).catch(()=>log('automation.audit_write_failed'))
      },
      forget:owner=>{voiceAuthorization.revoke(owner);nativeCua.forget(owner);computerTools.forget(owner);voiceBrowser?.forgetBackground(owner)},
      onControl:(id,action)=>{
        if(voiceTask?.id!==id)return
        voiceTask.paused=action==='pause'
        if(action==='resume')interactionOverlay?.setTaskStatus(id,'Continuing voice automation')
        else interactionOverlay?.endTask(id,true)
      },
      announce:event=>{
        const running=event.phase==='running'
        controller?.setComputerUseActive(event.id,running)
        const paused=voiceTask?.id===event.id && voiceTask.paused
        voiceTask=running?{id:event.id,action:event.message,engine:'Codex',model:event.model,started:event.started,paused:!!paused,steps:event.verifiedSteps}:undefined
        if(running && !paused)interactionOverlay?.setTaskStatus(event.id,'Working on your voice request')
        else if(!running)interactionOverlay?.endTask(event.id,event.phase!=='complete')
        companion!.setAutomationProgress({id:event.id,task:'Voice computer use',engine:'Codex',cancelTarget:'voice',phase:event.phase,
          startedAt:event.started,updatedAt:Date.now(),steps:[],verifiedSteps:event.verifiedSteps,message:event.message})
      },
    })
    const mediaSettings = () => controller!.settings.mediaGeneration
    const mediaRegistry = new MediaRegistry(ai, thirdPartyInference, mediaSettings, ctx=>cursorMedia(ctx,cursorACP,cursorGeneralWorkspace,artifacts),(provider,accountId)=>unifiedAccounts.isEnabled({provider,accountId}))
    for (const [host, files, local] of [[chat, attachments, false], [athenaChat, athenaChatAttachments, true], [companion, companionAttachments, true]] as const) {
      host.attachMedia(new MediaService(mediaRegistry, mediaSettings, session => {
        const route = session.config.accountRoute
        const mode = route?.provider ?? controller!.settings.aiMode
        const legacyPrivate = controller!.settings.reviewLegacyLocalHistory && session.messages.some(m=>m.role==='assistant'&&m.ownership?.origin!=='online-chat')
        return { selected: mode === 'third-party' ? route?.accountId ?? controller!.settings.thirdPartyConnectionId ?? '' : mode,
          model: session.config.model, offline: local || mode === 'local' || legacyPrivate || controller!.settings.strictOffline }
      }, artifacts, async (session, attachment) => {
        if (attachment.kind === 'video') return { mime: attachment.mime, bytes: await files.original(session.id, attachment) }
        const file = await files.prepare(session.id, attachment)
        if (!file.data.startsWith('data:image/png;base64,')) throw new Error('Unsupported reference format.')
        return { mime:'image/png',bytes:Buffer.from(file.data.slice('data:image/png;base64,'.length),'base64') }
      },join(app.getPath('userData'),'media-spending','reservations.json')))
    }
    companionContext.setVoiceVisualInputAllowed(app => {
      const settings = controller!.settings
      return !voiceDesktopLocked && settings.computerUse.input && app!=='terminal' && !settings.computerUse.blockedApps.includes(app) &&
        settings.automationPermissions.desktopApplicationControl && settings.automationPermissions.desktopUIInteraction &&
        permissions.isCapabilityAllowed('desktopAutomation') && permissions.isCapabilityAllowed('accessibilityControl')
    })
    companionContext.setVoiceProjectSource(signal => context.voiceProjectTools(signal, companion!, () => controller!.settings.automationPermissions))
    companionContext.setNativeActions((_session, userText, requestId, voiceOnly) => nativeActions.createTools({ localChat: companion!, userText, requestId, voiceOnly }))
    context.setChatComputerTools({matches:wantsChatTools, create:makeChatComputerTurn})
    context.setNativeActions((_session,userText,requestId,voiceOnly)=>nativeActions.createTools({localChat:chat!,userText,requestId,voiceOnly,providerBound:!voiceOnly}))
    athenaChatContext.setNativeActions((_session, userText, requestId, voiceOnly) => nativeActions.createTools({ localChat: athenaChat!, userText, requestId, voiceOnly, providerBound:!voiceOnly }))
    const localTranscription = new LocalWhisperTranscription(() => controller!.settings)
    meetings = new MeetingService({ windows: controller.windows, root: join(app.getPath('userData'), 'meetings'), transcriber: localTranscription, artifacts,
      floatingOwner:()=>'floating:'+companion!.current().id,
      presentationAllowed:bundle=>permissions.isCapabilityAllowed('screenCapture') && controller!.settings.automationPermissions.screenObservation && !controller!.settings.computerUse.blockedApps.includes(bundle),
      showPrivateReply:()=>{
        if(!controller||controller.windows.panel.isDestroyed())return
        controller.panelMode='meeting-reply'
        controller.broadcast()
        controller.windows.positionPanel()
        controller.windows.panel.showInactive()
      },
      defaultLocalModel:()=>controller!.settings.localAI.model,microphoneAllowed:()=>permissions.isCapabilityAllowed('microphone'),
      credential:()=>ai.mediaCredential(), historyCipher:process.platform==='darwin'?voiceHistoryCipher(credentialEntry('com.athena.companion.meeting-history',createHash('sha256').update(app.getPath('userData')).digest('hex')),{open:()=>{throw new Error('Invalid encrypted meeting record.')}}):undefined,
      offline: () => controller!.settings.strictOffline, filesAllowed: () => permissions.isCapabilityAllowed('personalFiles'),
      models: async () => {
        const list: Array<{ id: string; provider: 'local' | 'subscription' | 'cloud' | 'claude-api'; vision: boolean }> = []
        const results = await Promise.allSettled([ollama.status(), ai.getStatus(), claudeAPI.getStatus(), chatGPT.status()])
        const local = results[0]; if (local.status === 'fulfilled') for (const m of local.value.models) list.push({ id:m.name, provider:'local', vision:m.capabilities.includes('vision') })
        const api = results[1]; if (api.status === 'fulfilled' && api.value.status.active) for (const id of api.value.status.models) list.push({id,provider:'cloud',vision:supportsImageInput(id,'openai-responses')})
        const claude = results[2]; if (claude.status === 'fulfilled' && claude.value.status.active) for (const id of claude.value.status.models) list.push({id,provider:'claude-api',vision:supportsImageInput(id,'openai-responses')})
        const subscription = results[3]; if (subscription.status === 'fulfilled') for (const m of subscription.value.models) list.push({id:m.slug,provider:'subscription',vision:supportsImageInput(m.slug,'openai-responses')})
        return list
      },
      provider: async p => {
        if (p.provider === 'local') { const model = (await ollama.status()).models.find(m => m.name === p.model); if (!model) throw new Error('Select an installed model in Settings → AI → Local AI.'); return {provider:model.provider==='llama.cpp'?managed.provider(p.model):new MeetingOllamaProvider(ollama,p.model,controller!.settings.localAI,model),vision:model.capabilities.includes('vision')} }
        if (controller!.settings.strictOffline || !p.cloudConsent) throw new Error('Online meeting context is not authorized.')
        if (p.provider === 'subscription') { const { accessToken, model, accountId, requestIdentity, contextWindow } = await chatGPT.activeModel(p.model); return {provider:new OpenAIProvider(accessToken,model,undefined,controller!.settings.aiGeneration,true,rejected => chatGPT.accessTokenForRound(accountId,rejected),requestIdentity,usageLedger.forAccount('chatgpt-subscription',accountId),contextWindow),vision:supportsImageInput(model,'openai-responses')} }
        if (p.provider === 'claude-api') { const { apiKey,model,capacity } = await claudeAPI.getActiveConfiguration(p.model); if(model !== p.model) throw new Error('Selected model unavailable; no fallback used'); return {provider:new ClaudeAPIProvider(apiKey,model,undefined,capacity),vision:supportsImageInput(model,'openai-responses')} }
        const status = await ai.getStatus(); if(!status.status.models.includes(p.model)) throw new Error('Selected API model unavailable; no fallback used'); const {apiKey,model} = await ai.getActiveConfiguration(p.model); return {provider:new OpenAIProvider(apiKey,model,undefined,controller!.settings.aiGeneration,false,undefined,{},usageLedger.forAccount('openai-api',apiUsageAccount(apiKey))),vision:supportsImageInput(model,'openai-responses')}
      },
    })
    await meetings.initialize()
    if (quitting) return
    controller.windows.control.webContents.on('render-process-gone',()=>{void meetings?.interrupt('Meeting Awareness paused because its control window closed.')})

    voice = new VoiceController(new RoutedTranscription(() => onlineContextSettings(controller!.settings),
      new OpenAITranscriptionService(async () => (await ai.getActiveConfiguration(chat!.current().config.model)).apiKey), localTranscription), {
      context: () => {
        const current = chat!.current()
        return { sessionId: current.id, idle: chat!.snapshot().phase === 'idle',
          fingerprint: JSON.stringify({ config: current.config, workspaces: current.workspaces, messages: current.messages.map((entry) => entry.id) }) }
      },
      allowed: () => permissions.isCapabilityAllowed('microphone'),
      allowBusyInterrupt: () => true,
      authorize: async () => {
        requireOnlineProvider(controller!.settings)
        if (!controller?.windows.control.isVisible() && !controller?.windows.panel.isVisible() && !controller?.windows.floating.isVisible()) throw new ChatError('Show Athena before recording.')
        const permission = permissions.getPermissionStatus('microphone')
        if (!permission.enabled) throw new ChatError('Enable Microphone Access in Settings → Privacy before using push-to-talk.')
        if (controller!.settings.aiMode === 'subscription') {
          if (!controller!.settings.localAI.speechModelPath) throw new ChatError('Configure a local speech recognition model in Settings → AI → Local AI → Local voice.')
        } else {
          await ai.getActiveConfiguration(chat!.current().config.model)
        }
        if (permission.canRequest) await permissions.requestPermission({ permission: 'microphone' })
      },
      changed: (state) => {
        speech?.reconcile()
        controller?.windows.control.webContents.send(IPC.voiceChanged, state)
      },
    })
    const nativeAudio = new NativeAudioEndpoints(voiceRoot)
    audioDevices = new AudioDeviceService(() => controller!.settings.audioDevices, state => {
      for (const window of controller!.windows.all()) if (!window.isDestroyed()) window.webContents.send(IPC.audioDevicesChanged, state)
    }, () => {
      speech?.stop()
      for (const window of controller!.windows.all()) if (!window.isDestroyed()) window.webContents.send(IPC.localVoicePlaybackStopped)
    }, preferences => controller!.updateSettings({ audioDevices: preferences }), () => permissions.isCapabilityAllowed('microphone'))
    audioDevices.enrich = async devices => enrichAudioEndpoints(devices, await nativeAudio.read())
    controller.windows.floating.webContents.setBackgroundThrottling(!controller.settings.voiceInteraction.handsFreeEnabled)
    controller.windows.control.on('hide', () => audioDevices?.stopTest())
    handsFree = new HandsFreeController(localTranscription, () => controller!.settings, () => permissions.isCapabilityAllowed('microphone'))
    const mediaAllowed = (contents: Electron.WebContents | null, permission: string, details: { isMainFrame: boolean; requestingUrl?: string }, mediaTypes: string[], permissionCheck = false) => {
      if (meetings?.allowsMedia(contents, permission, details.isMainFrame, mediaTypes)) return true
      const window = controller!.windows.all().find((candidate) => candidate.webContents.id === contents?.id && (candidate === controller!.windows.control || candidate === controller!.windows.panel || candidate === controller!.windows.floating))
      if (!window) return false
      const trustedFrame = Boolean(contents && details.requestingUrl
        && controller!.windows.isTrustedURL(contents, details.requestingUrl)
        && controller!.windows.isTrustedURL(contents, contents.mainFrame.url)
        && contents.mainFrame.url === contents.getURL())
      if (permission === 'fullscreen') return window === controller!.windows.control && !window.isDestroyed() && window.isVisible() && trustedFrame && details.isMainFrame
      if (permission === 'speaker-selection') return !window.isDestroyed() && trustedFrame && details.isMainFrame
      // Chromium checks audio permission to enumerate named input endpoints.
      // Opening a stream goes through the separate request handler and its capture lease.
      if (permissionCheck && permission === 'media' && mediaTypes.length === 1 && mediaTypes[0] === 'audio'
        && trustedFrame && details.isMainFrame && window !== controller!.windows.panel
        && !window.isDestroyed() && window.isVisible() && permissions.isCapabilityAllowed('microphone')) return true
      return !window.isDestroyed() && allowsVoiceMedia({ senderId: contents?.id, controlId: window.webContents.id, permission, ...details,
        controlUrl: window.webContents.getURL(), mediaTypes, captureAllowed: trustedFrame && window.isVisible() && (Boolean(window === controller!.windows.control && voice?.canCapture()) || Boolean(handsFree?.canCapture(window.webContents.id)) || Boolean(audioDevices?.canTest(window.webContents.id) && !controller!.settings.voiceInteraction.handsFreeEnabled && permissions.isCapabilityAllowed('microphone'))) })
    }
    session.defaultSession.setPermissionCheckHandler((contents, permission, _origin, details) => mediaAllowed(contents, permission, details, [details.mediaType ?? 'unknown'], true))
    session.defaultSession.setPermissionRequestHandler((contents, permission, callback, details) => {
      if (permission === 'fullscreen') {
        callback(mediaAllowed(contents, permission, details, []))
        return
      }
      // Electron's MediaAccessPermissionRequest exposes securityOrigin/mediaTypes;
      // unlike permission-check details, it has no requestingUrl/isMainFrame.
      // Derive those from the bound WebContents' current main frame instead of
      // passing undefined into the strict lease check (which rejected every mic request).
      const context = mainFrameMediaRequestContext({ currentUrl: contents?.getURL(), mainFrameUrl: contents?.mainFrame.url,
        securityOrigin: 'securityOrigin' in details ? details.securityOrigin : undefined })
      callback(mediaAllowed(contents, permission, context, 'mediaTypes' in details ? details.mediaTypes ?? [] : []))
    })
    const realtimeDesktop=createRealtimeDesktop({
      recordFunction:(request,call,durationMs,{status,receipt,error})=>{
        if(call.name==='refresh_window')return
        const diagnostics:Record<string,string>={sessionId:request,turnId:call.turn,callId:call.callId,tool:call.name,
          model:'gpt-realtime-2.1',executionMethod:'Realtime native function',verification:receipt?.verification??'unverified'}
        const operation=call.arguments.operation??call.arguments.action
        if(typeof operation==='string' && ['inspect','observe','press','select','text','read','navigate','new-tab','submit-search','first-video','video-result','back','forward','play','pause','click','scroll-up','scroll-down','scroll'].includes(operation))
          diagnostics.operation=operation
        if(receipt?.desktopGoal)diagnostics.executor=receipt.desktopGoal
        if(receipt?.goalAction)diagnostics.executedOperation=receipt.goalAction
        if(receipt?.desktopGoal && receipt.verification==='failed'){
          try{
            const outcome=JSON.parse(receipt.output)
            if(typeof outcome.message==='string')diagnostics.result=safeAutomationDiagnostic(outcome.message)
          }catch{/* A non-JSON receipt carries no user-facing diagnostic. */}
        }
        if(error)diagnostics.result=error instanceof ChatError?safeAutomationDiagnostic(error.userMessage):error.name==='ZodError'?'Invalid tool arguments': 'Desktop tool failed'
        for(const [key,time] of Object.entries(receipt?.timing??{}))diagnostics[key]=String(time)
        if(receipt?.cursor)diagnostics.cursor=receipt.cursor
        void automationAudit.record({actionId:'athena.voice.realtimeFunction',permission:'computerUse',status,durationMs,diagnostics}).catch(()=>log('automation.audit_write_failed'))
      },
      visualOperation:(id,status)=>{
        controller?.setComputerUseActive(id,status==='running')
        controller?.coreActivity.update(id,1,true,status==='running'?undefined:status==='verified'?'complete':status==='failed'?'failed':'cancelled')
      },
      recordUsage:(account,request,id,u)=>{
        const now=Date.now(),cached=u.input_token_details.cached_tokens_details
        usageLedger.forAccount('openai-api',account)({id:request+id,responseId:id,conversationId:request,executionId:request,
          model:u.transcription?'gpt-4o-mini-transcribe':'gpt-realtime-2.1',timestamp:now,updatedAt:now,status:'completed',source:'openai-response',requestCount:1,
          inputTokens:u.input_tokens??null,outputTokens:u.output_tokens??null,cachedInputTokens:cached?(cached.text_tokens??0)+(cached.audio_tokens??0)+(cached.image_tokens??0):0,
          realtimeUsage:u,estimatedUSD:realtimeCost(u),
          reasoningTokens:null,totalTokens:u.input_tokens!==undefined && u.output_tokens!==undefined?u.input_tokens+u.output_tokens:null})
      },
      preview:(target,activity)=>preview.target(target,activity,()=>{realtimeDesktop.cancel();controller?.windows.floating.webContents.send(IPC.voiceAutomationStopped)}),
      previewControl:action=>{if(action==='show')preview.show();return preview.status},
      continuesCalculator:owner=>covered?.continuesCalculation(owner)===true,
      continuesYouTube:owner=>voiceBrowser?.hasYouTube(owner)===true,
      calculate:covered?(owner,speech,signal,authorize,expression)=>covered.calculate(owner,speech,signal,authorize,()=>{realtimeDesktop.cancel();controller?.windows.floating.webContents.send(IPC.voiceAutomationStopped)},expression):undefined,
      youtube:process.platform==='darwin'?(owner,args,speech,signal,authorize,checkpoint)=>voiceBrowser!.operateYouTube(owner,args,speech,signal,authorize,preview,()=>{realtimeDesktop.cancel();controller?.windows.floating.webContents.send(IPC.voiceAutomationStopped)},checkpoint):undefined,
      covered:covered?(owner,args,speech,signal,authorize)=>covered.run(owner,args,speech,signal,authorize,()=>{realtimeDesktop.cancel();controller?.windows.floating.webContents.send(IPC.voiceAutomationStopped)}):undefined,
      settings:()=>controller!.settings,registry:nativeActions,chat:companion!,desktop:desktopActions!,overlay:interactionOverlay!,
      available:()=>!voiceDesktopLocked && !controller!.settings.strictOffline && controller!.settings.computerUse.voice &&
        controller!.settings.computerUse.enabled,
      canDetectApp:canObserveForeground,
      canInspect:()=>canObserveForeground() && controller!.settings.automationPermissions.desktopUIInteraction && permissions.isCapabilityAllowed('accessibilityControl'),
      canCapture:()=>controller!.settings.computerUse.vision && controller!.settings.automationPermissions.screenObservation && permissions.isCapabilityAllowed('screenCapture'),
      foreground:async signal=>(await foreground(signal))?.id,workspace:(id,req,s)=>desktopPlatform.workspace(id,req,s),
      inspectPage:(id,signal)=>desktopPlatform.browserPage(id,{action:'inspect'},signal),
      capture:capturePlatform, authorization:voiceAuthorization,
      browser:(owner,selection,objective,args,signal,authorizedControl,resolvedSearch)=>browserScope.run({owner,selection,objective,voice:true,requireExactPage:true,authorizedControl,resolvedSearch},
        ()=>voiceBrowser!.run(args,signal,objective)),
      backgroundSearch:async(owner,intent,account,signal,check)=>{
        const binding={owner,thread:owner,account,model:'gpt-realtime-2.1'}
        const active=()=>{
          check()
          const cfg=controller!.settings
          if(process.platform!=='darwin' || !canObserveForeground() || !permissions.isCapabilityAllowed('accessibilityControl') ||
            !cfg.automationPermissions.browserInteraction || !cfg.automationPermissions.browserAccess ||
            !cfg.webAccess.webSearchEnabled || !cfg.computerUse.input || !cfg.computerUse.handsFreeBrowserSearches ||
            cfg.computerUse.approvalMode!=='full-access')throw new ChatError('Background browser search permission is unavailable.')
        }
        const scope:BrowserTurnScope={owner,objective:intent.requestText,voice:true,requireExactPage:true,requireBackground:true}
        return browserScope.run(scope,async()=>{
          active()
          try{
            const pin=await voiceBrowser!.initialSearchTarget(intent.browser,intent.search.destination,signal)
            if(!pin)throw new ChatError('Open one visible window for the requested browser and site, then try from another non-browser app.')
            scope.selection=pin
            scope.authorizedControl=fresh=>{
              active()
              return fresh.app===pin.app && fresh.pid===pin.pid && fresh.window===pin.window && fresh.tab===pin.tab && fresh.url===pin.url &&
                voiceAuthorization.has(binding,pin,'control')
            }
            const same=async()=>{
              active()
              const verified=workspaceStateSchema.parse(await desktopPlatform.workspace(pin.app,{operation:'observe',pid:pin.pid,details:true,tabs:true},signal))
              const win=verified.windows.find(w=>w.id===pin.window && w.captureId===pin.capture && !w.hidden && !w.minimized)
              active()
              return verified.running && !verified.focused && verified.pid===pin.pid && !!win &&
                win.tabs?.filter(t=>t.selected).length===1 && win.tabs.some(t=>t.selected && t.id===pin.tab)
            }
            await voiceAuthorization.require(binding,pin,['control'],signal,same)
            const recheck=async()=>{
              if(!await same() || !await voiceBrowser!.backgroundTarget(signal) || !voiceAuthorization.has(binding,pin,'control'))
                throw new ChatError('The background browser or its permission changed. No additional action was sent.')
            }
            return await submitRealtimeSearch(args=>voiceBrowser!.run(args,signal,intent.requestText),{action:'submit-search',text:intent.search.query},recheck)
          }finally{
            voiceBrowser!.forgetBackground(owner)
            voiceAuthorization.revoke(owner)
          }
        })
      },
      consent:(run,choice)=>scopedConsent.run((req,s)=>choice && !s.aborted && req.model==='gpt-realtime-2.1' && voiceComputerTargetKey(req.target)===choice.key
        ? Promise.resolve(choice.scopes) : showApproval(s,()=>showVoiceComputerConsent(approvalParent(),req,s)),run),
      confirm:(description,s)=>confirmVoiceOperation({title:'Authorize this control',description},s),
      selectWindow:(labels,requested,signal)=>showApproval(signal,()=>showWindowConsent(approvalParent(),{
        model:'gpt-realtime-2.1',requested,timeoutMinutes:controller!.settings.computerUse.authorizationMinutes,
      },signal,labels,true)),
    })
    const realtimeExecute=realtimeDesktop.execute
    realtimeDesktop.execute=(request,account,call,signal,valid)=>preview.run(request,async()=>{
      try{const result=await realtimeExecute(request,account,call,signal,valid)
        preview.finishFor(request,result.verification!=='failed');return result
      }catch(error){preview.finishFor(request,false);throw error}
    })
    const endRealtime=realtimeDesktop.end
    realtimeDesktop.end=request=>{covered?.forget(request);voiceBrowser?.forgetYouTube(request);preview.finishFor(request,false);endRealtime(request)}
    closeLiveVoice = registerIPC(controller, ai, chat, permissions, context, voice, speech, applications, ollama, localVoice, chatGPT, handsFree, desktopActions, claudeAPI, cursorACP, slashCommands, webSearch, codexCLI, { chat: companion, context: companionContext, hasMeetingIntent:text=>!!meetings?.voiceIntent(text,'floating:'+companion!.current().id) }, {
      chat: athenaChat, context: athenaChatContext, commands: athenaChatCommands,
      focus: (active, sessionId) => {
        if (sessionId !== athenaChat!.current().id) return false
        if (active || athenaChatVisible) {
          athenaChatVisible = active
          // The active session can change while this page stays visible. Revoke
          // the previous animation lease even though visibility did not change.
          reconcileLocalActivity()
        }
        return true
      },
    }, academy, academyIntegrations, academyStudio, localTranscription, academyTraining, copilot, antigravityACP, antigravityGeneralWorkspace, thirdPartyInference, unifiedAccounts, providerUsage, audioDevices, async action=>{
      if(action==='show-preview')preview.show()
      if(action==='revoke-authorization'||action==='revoke-device'||action==='restart-service'){
        resetChatAuthorization()
        deviceEpoch++;voiceBrowser?.forgetYouTube();realtimeDesktop.cancel();voiceAuthorization.revoke();computerTools.clearChatGrants();codexVoice.cancel();applicationAutomation.stop();covered?.forget();preview.dispose();interactionOverlay?.hide()
        if(action==='revoke-device')controller!.updateSettings({computerUse:{...controller!.settings.computerUse,enabled:false}})
      }
      if(typeof action==='object'){
        if(!codexVoice.control(action.taskId,action.action))applicationAutomation.control(action)
      }
      const automationStatus=async()=>{
        const stored=await applicationAutomation.status(controller!.settings.applicationAutomation.engine==='openai' && (action==='status'||action==='prepare-environment'),action==='prepare-environment')
        const cfg=controller!.settings.applicationAutomation
        if(cfg.engine==='codex' && action==='status'){
          const subscription=await codexCLI.status(true)
          const connected=subscription.authenticated, available=subscription.models.some(m=>m.id===cfg.model)
          codexConnection={connected,model:cfg.model,available,version:subscription.version,cua:'unverified'}
          if(connected && available){
            const owner='settings-cua-check'
            try {
              if(process.platform!=='darwin')throw new CuaUnavailable('The native application adapter is available on macOS.')
              const {rpc}=await codexCLI.connection()
              await mkdir(codexVoiceCwd,{recursive:true,mode:0o700})
              const cwd=await realpath(codexVoiceCwd)
              await nativeCua.check(owner,{rpc,threadId:owner,turnId:'',cwd},AbortSignal.timeout(12_000))
              codexConnection.cua='ready'
            } catch(error) {
              codexConnection.cua=error instanceof CuaPolicyDenied?'blocked':'unavailable'
              codexConnection.detail=error instanceof CuaPolicyDenied || error instanceof CuaUnavailable ? error.userMessage : 'Could not verify cua_repl registration on the local Codex App Server.'
            } finally { nativeCua.forget(owner) }
          }
        }
        return {...stored,device:{name:hostname(),connected:controller!.settings.computerUse.enabled,background:!!covered && controller!.settings.computerUse.backgroundControl,accessibility:permissions.getPermissionStatus('accessibilityControl').osStatus==='allowed',screen:permissions.getPermissionStatus('screenCapture').osStatus==='allowed',chromeAutomation:desktopPlatform instanceof MacOSDesktopPlatform?await desktopPlatform.chromeAutomationStatus():undefined,locked:voiceDesktopLocked,activity:preview.status.activity},task:voiceTask??stored.task,codex:cfg.engine==='codex' && codexConnection?.model===cfg.model?codexConnection:undefined,authorization:voiceAuthorization.status()}
      }
      if(action==='activity' || action==='revoke-authorization' || action==='revoke-device' || action==='restart-service' || action==='show-preview' || typeof action==='object')return {browser:voiceBrowser?.status() ?? 'Browser unavailable',locked:voiceDesktopLocked,recent:[],automation:await automationStatus()}
      let test
      const checks:NonNullable<import('../../shared/automation').ComputerUseStatus['checks']>=[]
      await voiceBrowser?.refresh(AbortSignal.timeout(8000)).catch(error=>checks.push({name:'Existing browser',status:'failed',message:error instanceof ChatError?error.userMessage:'Browser inspection failed.'}))
      if(action==='test'){
        const text='What is my current task status?'
        const result=await companionContext.resolveNativeVoiceCommand(companion!.current(),text,randomUUID(),AbortSignal.timeout(10000))
        test={ok:result.handled && result.success!==false,message:result.text ?? 'The voice action was unavailable.'}
        checks.push({name:'Internal action registry',status:test.ok?'passed':'failed',message:test.message})
        for(const [name,key] of [['Screen capture permission','screenCapture'],['Accessibility permission','accessibilityControl'],['Application detection permission','applicationDetection']] as const)
          checks.push({name,status:permissions.isCapabilityAllowed(key)?'passed':'failed',message:permissions.isCapabilityAllowed(key)?'Production process permission gate allows this capability.':'Application or OS permission gate is closed.'})
        try{
          if(!canObserveForeground())throw new ChatError('Application observation is not authorized.')
          const active=await foreground(AbortSignal.timeout(8000))
          checks.push({name:'Foreground application',status:active?'passed':'not-tested',message:active?'Observed '+active.name:'The foreground app is Athena or is not authorized.'})
          if(active?.id){
            const view=await desktopActions!.inspectAccessibleUI(active.id,AbortSignal.timeout(8000))
            checks.push({name:'Native accessibility helper',status:'passed',message:'Production helper returned '+view.elements.length+' accessible controls.'})
          }else checks.push({name:'Native accessibility helper',status:'not-tested',message:'Focus an authorized external application for the interactive test.'})
        }catch(error){checks.push({name:'Native accessibility helper',status:'failed',message:error instanceof ChatError?error.userMessage:'Native observation failed.'})}
        checks.push({name:'Existing browser',status:'not-tested',message:voiceBrowser?.status()??'Browser unavailable'})
        for(const name of ['GPT-Live delegation','Browser page inspection','Window capture','Vision inference','Mouse and keyboard input','Cursor overlay','End-to-end result verification'])
          checks.push({name,status:'not-tested',message:'Requires the interactive floating-voice test on an approved target window. No input, screenshot or paid request was issued by this check.'})
        test={ok:false,message:'Individual checks completed. Continuous GPT-Live computer use is not verified by this diagnostic check.'}
      }
      const installed=permissions.isCapabilityAllowed('applicationDetection') && !voiceDesktopLocked
        ? (await installedApps.list(AbortSignal.timeout(6500)).catch(()=>[])).map(({key,name})=>({key,name})) : []
      return {installed,browser:voiceBrowser?.status() ?? 'Browser unavailable',locked:voiceDesktopLocked,recent:await automationAudit.recent(),automation:await automationStatus(),test,checks}
    },codexVoice, command => authorizedApplications.run(command),realtimeDesktop)
    let publishedCodexState = ''
    codexCLI.onStatus(status => {
      if (status.phase !== 'checking') {
        const signature = JSON.stringify([status.phase, status.version, status.identity, status.plan, status.models, status.failureCode])
        if (signature !== publishedCodexState) { publishedCodexState = signature; unifiedAccounts.invalidate() }
      }
      const window = controller?.windows.control
      if (window && !window.isDestroyed()) window.webContents.send(IPC.codexCLIStatusChanged, status)
    })
    if (!controller.settings.strictOffline && chatProvider(chat.current()) === 'subscription') void codexCLI.status()
    controller.windows.panel.on('hide', () => voice?.cancel('Voice input cancelled because the floating panel was hidden.'))
    controller.windows.panel.webContents.on('render-process-gone', () => { voice?.cancel(); speech?.stop() })
    controller.windows.control.webContents.on('render-process-gone', () => { voice?.cancel(); if (athenaChatVisible) { athenaChatVisible = false; reconcileLocalActivity() } })
    controller.windows.control.webContents.on('did-start-navigation', () => { voice?.cancel(); if (athenaChatVisible) { athenaChatVisible = false; reconcileLocalActivity() } })
    tray = createTray(controller)
    const displaysChanged = () => { controller?.motion.pause(); controller?.windows.applySettings(); controller?.motion.clamp(); controller?.broadcast() }
    screen.on('display-added', displaysChanged)
    screen.on('display-removed', displaysChanged)
    screen.on('display-metrics-changed', displaysChanged)
    nativeTheme.on('updated', () => controller?.broadcast())
    powerMonitor.on('on-battery', () => controller?.broadcast())
    powerMonitor.on('on-ac', () => controller?.broadcast())
    voiceDesktopLocked=powerMonitor.getSystemIdleState(1)==='locked'
    const pauseDesktop = () => { resetChatAuthorization();void meetings?.interrupt('Meeting Awareness paused when the Mac locked or slept.');deviceEpoch++;voiceBrowser?.forgetYouTube();covered?.forget();preview.dispose();realtimeDesktop.cancel();voiceAuthorization.revoke(); computerTools.clearChatGrants(); codexVoice.end(); interactionOverlay?.hide(); voiceDesktopLocked = true; controller?.windows.floating.webContents.send(IPC.voiceAutomationStopped); companion?.cancelHandsFreeReply(); athenaChat?.cancelHandsFreeReply(); voiceBrowser?.reconcile() }
    powerMonitor.on('lock-screen',pauseDesktop)
    powerMonitor.on('unlock-screen',()=>{voiceDesktopLocked=false})
    powerMonitor.on('suspend', () => { pauseDesktop(); speech?.stop(); voice?.cancel('Voice input cancelled while the computer sleeps.'); controller?.motion.stop() })
    powerMonitor.on('resume', () => { voiceDesktopLocked=powerMonitor.getSystemIdleState(1)==='locked'; if (controller?.windows.floating.isVisible()) controller.motion.start() })
    log('application.started', { version: app.getVersion(), platform: process.platform })
    startup.servicesReady()
  }).catch(() => {
    if (quitting) return
    startup?.dispose()
    log('application.start_failed')
    dialog.showErrorBox('Athena could not start', 'Athena could not initialize its workspace. Please restart the app.')
    app.quit()
  })
  app.on('activate', () => controller?.windows.showControl())
  app.on('window-all-closed', () => {
    // macOS can finish closing startup windows outside the original quit request.
    if (cleanupFinished) setImmediate(() => app.quit())
  })
  app.on('before-quit', (event) => {
    if (cleanupFinished) return
    event.preventDefault()
    if (quitting) return
    quitting = true
    if (controller) controller.windows.quitting = true
    const cleanup = [
      disposeProjectGit, () => automationFocus.dispose(), () => interactionOverlay?.dispose(), () => voiceBrowser?.dispose(),
      () => startup?.dispose(), closeLocal, () => chat?.dispose(), () => companion?.dispose(), () => athenaChat?.dispose(),
      () => screenCapture?.dispose(), () => companionCapture?.dispose(), () => athenaChatCapture?.dispose(), () => desktopActions?.dispose(),
      () => speech?.dispose(), () => localVoice?.dispose(), () => handsFree?.dispose(), () => audioDevices?.dispose(), () => voice?.dispose(),
      () => controller?.dispose(), () => tray?.destroy(), closeCursor, closeAntigravity, closeCodex, closeLiveVoice,
      () => localSearch?.dispose(), () => meetings?.dispose(), () => agentTools?.dispose(), () => companionAgentTools?.dispose(), () => athenaChatAgentTools?.dispose(),
    ]
    void Promise.allSettled(cleanup.map(async close => close?.())).then(results => {
      const failures = results.filter(result => result.status === 'rejected').length
      if (failures) log('application.cleanup_failed', { failures })
      cleanupFinished = true
      app.quit()
    })
  })
}
}
