import { applyChatUpdate, type ChatUpdate } from '../../shared/chatUpdates'
import { MEETING_COMMAND, MEETING_EVENT, MEETING_ACTIVITY, MEETING_NOTES_CHANGED, type MeetingActivity, type MeetingAPI, type MeetingSnapshot } from '../../shared/meetings'
import { contextBridge, ipcRenderer } from 'electron'
import { STARTUP_IPC } from '../../shared/startup'
import type { AthenaAPI, Snapshot } from '../../shared/contracts'
import { IPC } from '../../shared/ipcChannels'
import type { ChatSnapshot } from '../../shared/chat'
import type { VoiceSnapshot } from '../../shared/voice'
import type { SpeechStatus } from '../../shared/speech'
import type { LocalPullProgress } from '../../shared/localAI'
import type { AcademyIndexProgress, AcademyProjectProgress } from '../../shared/academy'
import type { TrainingProgress } from '../../shared/academyTraining'
import type { VoiceInstallProgress } from '../../shared/localVoice'
import type { HandsFreeAudio, HandsFreeReplyProgress, HandsFreeState } from '../../shared/handsFree'

contextBridge.exposeInMainWorld('athenaStartup', { ready: () => ipcRenderer.send(STARTUP_IPC.ready) })

function subscribeToChat(channel: string, stateChannel: string, receive: (snapshot: ChatSnapshot) => void) {
  let current: ChatSnapshot | undefined
  let latest = -1
  let live = true
  let loading = false
  const accept = (snapshot: ChatSnapshot | undefined) => {
    if (!live || !snapshot || (current && snapshot.revision <= current.revision)) return
    current = snapshot
    receive(snapshot)
  }
  const resync = () => {
    if (!live || loading) return
    loading = true
    void ipcRenderer.invoke(stateChannel).then(snapshot => {
      loading = false
      accept(snapshot)
      // A patch may arrive while the IPC snapshot is in flight.
      if (current && current.revision < latest) resync()
    }).catch(() => { loading = false })
  }
  const listener = (_event: Electron.IpcRendererEvent, update: ChatUpdate) => {
    latest = Math.max(latest, 'snapshot' in update ? update.snapshot.revision : update.revision)
    const next = applyChatUpdate(current, update)
    if (next) accept(next)
    else resync()
  }
  ipcRenderer.on(channel, listener)
  resync()
  return () => { live = false; ipcRenderer.removeListener(channel, listener) }
}

const api: AthenaAPI = {
  onChatPreview: (id, callback) => {
    const listener = (_event: Electron.IpcRendererEvent, update: import('../../shared/chatAutomation').ChatPreviewUpdate) => {
      if (update.conversationId === id) callback(update)
    }
    ipcRenderer.on(IPC.chatPreviewFrame, listener)
    ipcRenderer.send(IPC.chatPreviewCommand, id, 'attach')
    return () => {
      ipcRenderer.removeListener(IPC.chatPreviewFrame, listener)
      ipcRenderer.send(IPC.chatPreviewCommand, id, 'detach')
    }
  },
  setChatPreview: (id, taskId, action) => ipcRenderer.send(IPC.chatPreviewCommand, id, action, taskId),
  onAutomationPreview: callback=>{
    const listener=(_event: Electron.IpcRendererEvent,frame:import('../../shared/automationPreview').PreviewFrame|null)=>callback(frame)
    ipcRenderer.on(IPC.previewFrame,listener)
    ipcRenderer.send(IPC.previewReady)
    return ()=>ipcRenderer.removeListener(IPC.previewFrame,listener)
  },
  mediaGeneration: input => ipcRenderer.invoke(IPC.mediaGeneration,input),
  liveVoice: input => ipcRenderer.invoke(IPC.liveVoice, input),
  audioDevices: input => ipcRenderer.invoke(IPC.audioDevices, input),
  onAudioDevices: callback => {
    const listener = (_event: Electron.IpcRendererEvent, state: import('../../shared/audioDevices').AudioDeviceState) => callback(state)
    ipcRenderer.on(IPC.audioDevicesChanged, listener)
    return () => ipcRenderer.removeListener(IPC.audioDevicesChanged, listener)
  },
  beginSpeech: (input) => ipcRenderer.invoke(IPC.speechBegin, input),
  nextSpeech: (input) => ipcRenderer.invoke(IPC.speechNext, input),
  speechPlaying: (input) => ipcRenderer.invoke(IPC.speechPlaying, input),
  stopSpeech: (input) => ipcRenderer.invoke(IPC.speechStop, input),
  onSpeech: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, status: SpeechStatus) => callback(status)
    ipcRenderer.on(IPC.speechChanged, listener)
    return () => ipcRenderer.removeListener(IPC.speechChanged, listener)
  },
  reportSpeechLevel: (input) => ipcRenderer.invoke(IPC.speechLevel, input),
  onSpeechLevel: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, input: import('../../shared/speech').AvatarMeter) => callback(input)
    ipcRenderer.on(IPC.speechLevelChanged, listener)
    return () => ipcRenderer.removeListener(IPC.speechLevelChanged, listener)
  },
  getLocalVoiceStatus: () => ipcRenderer.invoke(IPC.localVoiceStatus),
  installLocalVoice: (input) => ipcRenderer.invoke(IPC.localVoiceInstall, input),
  cancelLocalVoiceInstall: () => ipcRenderer.invoke(IPC.localVoiceCancel),
  manageVoiceProfile: (input) => ipcRenderer.invoke(IPC.localVoiceProfile, input),
  previewLocalVoice: (input) => ipcRenderer.invoke(IPC.localVoicePreview, input),
  manageLocalVoice: (input) => ipcRenderer.invoke(IPC.localVoiceManage, input),
  stopAllSpeech: () => ipcRenderer.invoke(IPC.localVoiceStop),
  onLocalVoicePlaybackStopped: (callback) => { const listener = () => callback(); ipcRenderer.on(IPC.localVoicePlaybackStopped, listener); return () => ipcRenderer.removeListener(IPC.localVoicePlaybackStopped, listener) },
  onLocalVoiceProgress: (callback) => { const listener = (_event: Electron.IpcRendererEvent, event: VoiceInstallProgress) => callback(event); ipcRenderer.on(IPC.localVoiceProgress, listener); return () => ipcRenderer.removeListener(IPC.localVoiceProgress, listener) },
  beginVoice: (input) => ipcRenderer.invoke(IPC.voiceBegin, input),
  voiceRecording: (input) => ipcRenderer.invoke(IPC.voiceRecording, input),
  transcribeVoice: (input) => ipcRenderer.invoke(IPC.voiceTranscribe, input),
  cancelVoice: (input) => ipcRenderer.invoke(IPC.voiceCancel, input),
  onVoice: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, snapshot: VoiceSnapshot) => callback(snapshot)
    ipcRenderer.on(IPC.voiceChanged, listener)
    return () => { ipcRenderer.removeListener(IPC.voiceChanged, listener) }
  },
  enableHandsFree: (sessionId) => ipcRenderer.invoke(IPC.handsFreeEnable, sessionId),
  disableHandsFree: (ownership) => ipcRenderer.invoke(IPC.handsFreeDisable, ownership),
  transcribeHandsFree: (input: HandsFreeAudio) => ipcRenderer.invoke(IPC.handsFreeTranscribe, input),
  cancelHandsFreeTranscription: (input: { id: string }) => ipcRenderer.invoke(IPC.handsFreeCancelTranscription, input),
  answerHandsFree: (input) => ipcRenderer.invoke(IPC.handsFreeReply, input),
  onHandsFreeReplyProgress: (callback) => { const listener = (_event: Electron.IpcRendererEvent, progress: HandsFreeReplyProgress) => callback(progress); ipcRenderer.on(IPC.handsFreeReplyProgress, listener); return () => ipcRenderer.removeListener(IPC.handsFreeReplyProgress, listener) },
  steerVoiceAutomation:input=>ipcRenderer.invoke(IPC.steerVoiceAutomation,input),
  onVoiceSubmissionEnded:callback=>{
    const listener=(_event:Electron.IpcRendererEvent,id:string,complete:boolean)=>callback(id,complete)
    ipcRenderer.on(IPC.voiceSubmissionEnded,listener)
    return ()=>{ipcRenderer.removeListener(IPC.voiceSubmissionEnded,listener)}
  },
  onVoiceAutomationStopped: callback => {
    const listener=()=>callback()
    ipcRenderer.on(IPC.voiceAutomationStopped,listener)
    return ()=>{ipcRenderer.removeListener(IPC.voiceAutomationStopped,listener)}
  },
  computerUseCheck: action=>ipcRenderer.invoke(IPC.computerUseCheck,action),
  authorizedApplications: command => ipcRenderer.invoke(IPC.authorizedApplications, command),
  cancelHandsFreeReply: emergency => ipcRenderer.invoke(IPC.handsFreeCancelReply,emergency),
  clearHandsFreeContext: () => ipcRenderer.invoke(IPC.handsFreeClearContext),
  speakHandsFree: (input) => ipcRenderer.invoke(IPC.handsFreeSpeak, input),
  nextHandsFreeSpeech: (input) => ipcRenderer.invoke(IPC.handsFreeSpeechNext, input),
  stopHandsFreeSpeech: options => ipcRenderer.invoke(IPC.handsFreeStopSpeech,options),
  handsFreePlayback: (input) => ipcRenderer.invoke(IPC.handsFreePlayback, input),
  setHandsFreeState: (input: HandsFreeState) => ipcRenderer.invoke(IPC.handsFreeState, input),
  openApplicationByVoice: (input) => ipcRenderer.invoke(IPC.handsFreeOpenApp, { action: 'open-app', ...input }),
  focusApplicationByVoice: (input) => ipcRenderer.invoke(IPC.handsFreeOpenApp, { action: 'focus-app', ...input }),
  openURLByVoice: (input) => ipcRenderer.invoke(IPC.handsFreeOpenApp, { action: 'open-url', ...input }),
  getVoiceSearchResult: (input) => ipcRenderer.invoke(IPC.handsFreeSearchResult, input),
  updateRememberedPermissions: (input) => ipcRenderer.invoke(IPC.rememberedPermissionsSet, input),
  getPermissions: () => ipcRenderer.invoke(IPC.permissionsGet),
  getPermissionStatus: (input) => ipcRenderer.invoke(IPC.permissionStatus, input),
  setPermissionEnabled: (input) => ipcRenderer.invoke(IPC.permissionSet, input),
  setFilesystemAccess: (input) => ipcRenderer.invoke(IPC.filesystemAccessSet, input),
  requestPermission: (input) => ipcRenderer.invoke(IPC.permissionRequest, input),
  openPermissionSettings: (input) => ipcRenderer.invoke(IPC.permissionSettings, input),
  isCapabilityAllowed: (input) => ipcRenderer.invoke(IPC.permissionAllowed, input),
  getApplications: () => ipcRenderer.invoke(IPC.applicationDetection),
  getChat: () => ipcRenderer.invoke(IPC.chatGet),
  chatSession: (input) => ipcRenderer.invoke(IPC.chatSession, input),
  getProviderUsage: (query) => ipcRenderer.invoke(IPC.providerUsage, { action: 'snapshot', query }),
  configureOpenAIUsage: (input) => ipcRenderer.invoke(IPC.providerUsage, { action: 'configure-admin', ...input }),
  removeOpenAIUsage: () => ipcRenderer.invoke(IPC.providerUsage, { action: 'remove-admin' }),
  getUnifiedAccounts: (input) => ipcRenderer.invoke(IPC.unifiedAccounts, input),
  chatContext: (input) => ipcRenderer.invoke(IPC.chatContext, input),
  projectGit: input => ipcRenderer.invoke(IPC.projectGit, input),
  projectEditor: input => ipcRenderer.invoke(IPC.projectEditor, input),
  onProjectGit: callback => {
    const listener = (_event: Electron.IpcRendererEvent, value: import('../../shared/projectGit').ProjectGitEvent) => callback(value)
    ipcRenderer.on(IPC.projectGitChanged, listener)
    return () => ipcRenderer.removeListener(IPC.projectGitChanged, listener)
  },
  searchChats: (input) => ipcRenderer.invoke(IPC.chatSearch, input),
  sendChat: (input) => ipcRenderer.invoke(IPC.chatSend, input),
  getSlashCommands: (input) => ipcRenderer.invoke(IPC.chatSlashCommands, input),
  retryChat: () => ipcRenderer.invoke(IPC.chatRetry),
  stopChat: () => ipcRenderer.invoke(IPC.chatStop),
  clearChat: () => ipcRenderer.invoke(IPC.chatClear),
  copyChatText: (input) => ipcRenderer.invoke(IPC.chatCopy, input),
  chatActivityHistory: input => ipcRenderer.invoke(IPC.chatActivityHistory, input),
  athenaChatActivityHistory: input => ipcRenderer.invoke(IPC.athenaChatActivityHistory, input),
  onChat: (callback) => subscribeToChat(IPC.chatChanged, IPC.chatStreamState, callback),
  getAthenaChat: () => ipcRenderer.invoke(IPC.athenaChatGet),
  sendAthenaChat: (input) => ipcRenderer.invoke(IPC.athenaChatSend, input),
  athenaChatSession: (input) => ipcRenderer.invoke(IPC.athenaChatSession, input),
  athenaChatContext: (input) => ipcRenderer.invoke(IPC.athenaChatContext, input),
  searchAthenaChats: (input) => ipcRenderer.invoke(IPC.athenaChatSearch, input),
  retryAthenaChat: () => ipcRenderer.invoke(IPC.athenaChatRetry),
  stopAthenaChat: () => ipcRenderer.invoke(IPC.athenaChatStop),
  clearAthenaChat: () => ipcRenderer.invoke(IPC.athenaChatClear),
  focusAthenaChat: (input) => ipcRenderer.invoke(IPC.athenaChatFocus, input),
  onAthenaChat: (callback) => subscribeToChat(IPC.athenaChatChanged, IPC.athenaChatStreamState, callback),
  copilot: input => ipcRenderer.invoke(IPC.copilot, input),
  inferenceConnections: input => ipcRenderer.invoke(IPC.inferenceConnections, input),
  getAIStatus: () => ipcRenderer.invoke(IPC.aiStatus),
  getOpenAIAccountStatus: () => ipcRenderer.invoke(IPC.openAIAccountStatus),
  testAIConnection: (input) => ipcRenderer.invoke(IPC.aiTest, input),
  activateAI: (input) => ipcRenderer.invoke(IPC.aiActivate, input),
  selectAIModel: (input) => ipcRenderer.invoke(IPC.aiModel, input),
  removeAIKey: () => ipcRenderer.invoke(IPC.aiRemove),
  getWebSearchStatus: () => ipcRenderer.invoke(IPC.webSearchStatus),
  restartWebSearch: () => ipcRenderer.invoke(IPC.webSearchRestart),
  testWebSearch: (input) => ipcRenderer.invoke(IPC.webSearchTest, input),
  saveWebSearchKey: (input) => ipcRenderer.invoke(IPC.webSearchSave, input),
  removeWebSearchKey: () => ipcRenderer.invoke(IPC.webSearchRemove),
  openExternalLink: (input) => ipcRenderer.invoke(IPC.openExternalLink, input),
  getClaudeStatus: () => ipcRenderer.invoke(IPC.claudeStatus),
  testClaudeConnection: (input) => ipcRenderer.invoke(IPC.claudeTest, input),
  activateClaudeAPI: (input) => ipcRenderer.invoke(IPC.claudeActivate, input),
  selectClaudeModel: (input) => ipcRenderer.invoke(IPC.claudeModel, input),
  removeClaudeAPIKey: () => ipcRenderer.invoke(IPC.claudeRemove),
  getCursorStatus: (input) => ipcRenderer.invoke(IPC.cursorStatus, input),
  signInCursor: () => ipcRenderer.invoke(IPC.cursorLogin),
  signOutCursor: () => ipcRenderer.invoke(IPC.cursorLogout),
  antigravity: (input) => ipcRenderer.invoke(IPC.antigravityCommand, input),
  getChatGPTStatus: () => ipcRenderer.invoke(IPC.chatGPTStatus),
  codexCommand: input => ipcRenderer.invoke(IPC.codexCommand, input),
  getCodexCLIStatus: (input) => ipcRenderer.invoke(IPC.codexCLIStatus, input),
  onCodexStatus: callback => {
    const listener = (_event: Electron.IpcRendererEvent, status: import('../../shared/codex').CodexCLIStatus) => callback(status)
    ipcRenderer.on(IPC.codexCLIStatusChanged, listener)
    return () => ipcRenderer.removeListener(IPC.codexCLIStatusChanged, listener)
  },
  addChatGPTAccount: () => ipcRenderer.invoke(IPC.chatGPTAccountAdd),
  retryAddChatGPTAccount: () => ipcRenderer.invoke(IPC.chatGPTAccountRetry),
  confirmChatGPTAccount: (input) => ipcRenderer.invoke(IPC.chatGPTAccountConfirm, input),
  cancelChatGPTAccount: (input) => ipcRenderer.invoke(IPC.chatGPTAccountCancel, input),
  reconnectChatGPTAccount: (input) => ipcRenderer.invoke(IPC.chatGPTAccountReconnect, input),
  selectChatGPTAccount: (input) => ipcRenderer.invoke(IPC.chatGPTAccountSelect, input),
  setChatGPTAccountEnabled: (input) => ipcRenderer.invoke(IPC.chatGPTAccountEnabled, input),
  renameChatGPTAccount: (input) => ipcRenderer.invoke(IPC.chatGPTAccountRename, input),
  removeChatGPTAccount: (input) => ipcRenderer.invoke(IPC.chatGPTAccountRemove, input),
  signInChatGPT: () => ipcRenderer.invoke(IPC.chatGPTSignIn),
  signOutChatGPT: () => ipcRenderer.invoke(IPC.chatGPTSignOut),
  refreshChatGPTModels: (input) => ipcRenderer.invoke(IPC.chatGPTModels, input),
  selectChatGPTModel: (input) => ipcRenderer.invoke(IPC.chatGPTModel, input),
  openChatGPTUsage: () => ipcRenderer.invoke(IPC.chatGPTUsage),
  getLocalStatus: () => ipcRenderer.invoke(IPC.localStatus),
  probeLocalContext: (input) => ipcRenderer.invoke(IPC.localContextProbe, input),
  pullLocalModel: (input) => ipcRenderer.invoke(IPC.localPull, input),
  cancelLocalPull: () => ipcRenderer.invoke(IPC.localCancelPull),
  deleteLocalModel: (input) => ipcRenderer.invoke(IPC.localDelete, input),
  onLocalProgress: (callback) => { const listener = (_event: Electron.IpcRendererEvent, progress: LocalPullProgress) => callback(progress); ipcRenderer.on(IPC.localProgress, listener); return () => ipcRenderer.removeListener(IPC.localProgress, listener) },
  getAcademy: () => ipcRenderer.invoke(IPC.academyGet),
  academyCommand: (input) => ipcRenderer.invoke(IPC.academyCommand, input),
  getAcademyTraining: () => ipcRenderer.invoke(IPC.academyTrainingGet),
  academyTrainingCommand: (input) => ipcRenderer.invoke(IPC.academyTrainingCommand, input),
  onAcademyTrainingProgress: (callback) => { const listener = (_event: Electron.IpcRendererEvent, progress: TrainingProgress) => callback(progress); ipcRenderer.on(IPC.academyTrainingProgress, listener); return () => ipcRenderer.removeListener(IPC.academyTrainingProgress, listener) },
  getAcademyIntegrations: () => ipcRenderer.invoke(IPC.academyIntegrationsGet),
  academyIntegrationCommand: (input) => ipcRenderer.invoke(IPC.academyIntegrationsCommand, input),
  getAcademyStudio: () => ipcRenderer.invoke(IPC.academyStudioGet),
  academyStudioCommand: (input) => ipcRenderer.invoke(IPC.academyStudioCommand, input),
  onAcademyProjectProgress: (callback) => { const listener = (_event: Electron.IpcRendererEvent, progress: AcademyProjectProgress) => callback(progress); ipcRenderer.on(IPC.academyProjectProgress, listener); return () => ipcRenderer.removeListener(IPC.academyProjectProgress, listener) },
  onAcademyProgress: (callback) => { const listener = (_event: Electron.IpcRendererEvent, progress: AcademyIndexProgress) => callback(progress); ipcRenderer.on(IPC.academyProgress, listener); return () => ipcRenderer.removeListener(IPC.academyProgress, listener) },
  getSnapshot: () => ipcRenderer.invoke(IPC.snapshot),
  avatarModel: input => ipcRenderer.invoke(IPC.avatarModel, input),
  readAvatarModel: id => ipcRenderer.invoke(IPC.avatarRead, id),
  registerVroidAnimations: (clips, modelId = 'vroid-athena') => ipcRenderer.invoke(IPC.vroidCatalog, { clips, modelId }),
  playVroidAction: (id) => ipcRenderer.invoke(IPC.vroidPlay, id),
  updateSettings: (patch) => ipcRenderer.invoke(IPC.settings, patch),
  command: (command) => ipcRenderer.invoke(IPC.command, command),
  beginDrag: () => ipcRenderer.invoke(IPC.dragStart),
  endDrag: () => ipcRenderer.invoke(IPC.dragEnd),
  onSnapshot: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, snapshot: Snapshot) => callback(snapshot)
    ipcRenderer.on(IPC.changed, listener)
    return () => { ipcRenderer.removeListener(IPC.changed, listener) }
  },
  onNavigate: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, page: string, request?: string) => {
      const current = callback(page)
      if (request) ipcRenderer.send(IPC.navigationAck, request, current)
    }
    ipcRenderer.on(IPC.navigate, listener)
    return () => { ipcRenderer.removeListener(IPC.navigate, listener) }
  },
}
contextBridge.exposeInMainWorld('athena', api)

const meetings: MeetingAPI = { onNotesChanged: callback=>{const listener=()=>callback();ipcRenderer.on(MEETING_NOTES_CHANGED,listener);return ()=>ipcRenderer.removeListener(MEETING_NOTES_CHANGED,listener)}, onActivity: callback=>{const listener=(_e:Electron.IpcRendererEvent,value:MeetingActivity)=>callback(value);ipcRenderer.on(MEETING_ACTIVITY,listener);return ()=>ipcRenderer.removeListener(MEETING_ACTIVITY,listener)}, command: input => ipcRenderer.invoke(MEETING_COMMAND, input), subscribe: callback => { const listener = (_event: Electron.IpcRendererEvent, value: MeetingSnapshot) => callback(value); ipcRenderer.on(MEETING_EVENT,listener); return () => ipcRenderer.removeListener(MEETING_EVENT,listener) } }; contextBridge.exposeInMainWorld('meetings', meetings)
