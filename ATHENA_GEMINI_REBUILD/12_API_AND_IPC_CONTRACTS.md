# API and IPC contracts

## Transport and ownership

Renderer invokes narrow preload methods with structured-clone payloads. Main derives the sender, surface, current window and permitted controller independently of the payload. Replies use a typed result or sanitized rejection. Most mutating commands return `ok` and an optional message/snapshot. Some query methods return a snapshot directly; the signatures below distinguish them. Publications carry authoritative snapshots, navigation requests, usage/status, voice, tool or progress events. Subscribe before initial fetch and ignore an older fetch arriving after a newer snapshot. Every subscription returns an unsubscribe function.

Source wire names use the athena prefix. The catalog below gives the **new wire namespace**. Translate both endpoints together; no compatibility bridge to the original app is required. A callback method receives a publication; request methods invoke main. Navigation uses an acknowledgment as well. Return structured bounded error classes for denied, cancelled, stale/changed, invalid input, not configured, model unavailable, timeout, provider/billing failure, unverified result and unsupported platform. Keep the user-facing reason separate from diagnostic metadata.

## Representative transactions

```text
chat-send({sessionId,requestId,text}) -> ChatResult; chat-changed(ChatSnapshot)*
chat-session({action:"agent-approval",id,approvalId,allow,remember?}) -> ChatResult
project-git({action:"watch",sessionId,workspaceId,subscriptionId}) -> ProjectGitResult
project-git-changed({subscriptionId,ok,state?,message?})
live-voice({action:"start",request,mode,sdp,language?,initial?,...}) -> LiveReply
meeting-command({action:"record",state:"start",consent:true}) -> MeetingResult
meeting-event(MeetingSnapshot)*
```

A voice function carries name, arguments, callId, utterance and turn under the active request. A receipt includes bounded output, optional authorized image and timing. Bind the actual account, call and target in main. A file tool takes path plus expected version for edits and returns observed entries/versions, diff and status. A completed tool transaction is distinct from a completed model response. Schema validation runs again before side effects. Raw IPC, spawn and arbitrary filesystem methods are never public renderer methods.

## External service interfaces

| Peer | Transport and framing | Completion/error correlation |
| --- | --- | --- |
| Codex app-server | Newline-delimited JSON-RPC over owned stdio. Initialize then negotiate account, catalog, thread start/read/list/resume, turn start/steer/interrupt. Respond to requests for approval/input and dynamic tool results. | Match request ID and account/native thread/turn. Pending requests reject on timeout/process exit. Validate workspace identity before resume. |
| Cursor / Antigravity ACP | JSON-RPC stdio initialize/authenticate, session/new, available load/resume, session/prompt and cancel. Process session/update deltas, native modes/options and permission requests. | Acknowledge effective model/mode, respond with advertised option IDs, distinguish unavailable native history from locally persisted messages. |
| Copilot | Official CLI for login, SDK client auth/models/session event stream. | Scope subscriptions and dispose by session. Report device expiry, entitlement and SDK mismatch. |
| API inference | HTTPS provider endpoints, SDK events, SSE or JSON, model and message formats in 05. | Assemble fragmented text/tool args, associate tool ID, usage, stop reason, error and any partial output. |
| Realtime / Live | Main exchanges SDP for the authenticated session; renderer negotiates peer and receives media/data channel events. | Match request/account/call/turn IDs. Completed function outputs can precede the next response only once. Hang up the correct remote session. |
| Search | Local authorized /healthz and /search; upstream Brave search or OpenAI search. Public page GET returns bounded parsed evidence. | Reject wrong local peer, missing auth, offline state, unsupported response, oversized body or unsafe destination. |
| Media | Capability discovery → submit → artifact or remote operation → poll/download. | Match provider, account/credential fingerprint and parent job. Preserve uncertainty across restart. |
| Native helpers | App-owned subprocess with bounded validated messages, target PID/window token, selected control/point and timeout. | Return observed result, inputIssued/verified where applicable, capture ID, timing and reason. Cancel on ownership change. |

The method and record appendices are derived from the working tree. Implementation-only helper functions and provider-specific generated protocol DTO symbols are indexed in 20. Retain the validated shapes, limits and discriminators for included fields. Remove retired branches from mixed records as specified in 19.

## Renderer bridge method catalog

Each row shows the corresponding new wire topic(s) and the input/result or callback signature. Event publications carry only the typed data argument. Callbacks on the bridge never receive Electron event handles.

| New IPC topic(s) | Preload method signature |
| --- | --- |
| `athena-rebuild:media-generation` | `mediaGeneration(input: MediaCommand): Promise<MediaCatalog \| {ok: boolean; message?:string}>` |
| `athena-rebuild:live-voice` | `liveVoice(input: LiveCommand): Promise<LiveReply>` |
| `athena-rebuild:audio-devices` | `audioDevices(input: AudioDeviceCommand): Promise<AudioDeviceState>` |
| `athena-rebuild:audio-devices-changed` | `onAudioDevices(callback: (state: AudioDeviceState) => void): () => void` |
| `athena-rebuild:speech-begin` | `beginSpeech(input: SpeechStart): Promise<SpeechAudioResult>` |
| `athena-rebuild:speech-next` | `nextSpeech(input: SpeechPart): Promise<SpeechAudioResult>` |
| `athena-rebuild:speech-playing` | `speechPlaying(input: SpeechPart): Promise<{ ok: boolean; reason?: string }>` |
| `athena-rebuild:speech-stop` | `stopSpeech(input: SpeechStop): Promise<{ ok: boolean }>` |
| `athena-rebuild:speech-changed` | `onSpeech(callback: (status: SpeechStatus) => void): () => void` |
| `athena-rebuild:speech-level` | `reportSpeechLevel(input: { level: number }): Promise<{ ok: boolean }>` |
| `athena-rebuild:speech-level-changed` | `onSpeechLevel(callback: (input: { level: number }) => void): () => void` |
| `athena-rebuild:local-voice-status` | `getLocalVoiceStatus(): Promise<LocalVoiceStatus>` |
| `athena-rebuild:local-voice-install` | `installLocalVoice(input: { engine: VoiceEngine }): Promise<{ ok: boolean; message: string }>` |
| `athena-rebuild:local-voice-cancel` | `cancelLocalVoiceInstall(): Promise<{ ok: boolean }>` |
| `athena-rebuild:local-voice-profile` | `manageVoiceProfile(input: VoiceProfileCommand): Promise<{ ok: boolean; message?: string }>` |
| `athena-rebuild:local-voice-preview` | `previewLocalVoice(input?: { text?: string; saveSample?: boolean }): Promise<SpeechAudioResult>` |
| `athena-rebuild:local-voice-manage` | `manageLocalVoice(input: LocalVoiceCommand): Promise<LocalVoiceCommandResult>` |
| `athena-rebuild:local-voice-stop` | `stopAllSpeech(): Promise<{ ok: boolean }>` |
| `athena-rebuild:local-voice-playback-stopped` | `onLocalVoicePlaybackStopped(callback: () => void): () => void` |
| `athena-rebuild:local-voice-progress` | `onLocalVoiceProgress(callback: (progress: VoiceInstallProgress) => void): () => void` |
| `athena-rebuild:voice-begin` | `beginVoice(input: VoiceIdentity): Promise<VoiceResult>` |
| `athena-rebuild:voice-recording` | `voiceRecording(input: VoiceIdentity): Promise<VoiceResult>` |
| `athena-rebuild:voice-transcribe` | `transcribeVoice(input: VoiceClip): Promise<VoiceResult>` |
| `athena-rebuild:voice-cancel` | `cancelVoice(input: VoiceIdentity): Promise<VoiceResult>` |
| `athena-rebuild:voice-changed` | `onVoice(callback: (snapshot: VoiceSnapshot) => void): () => void` |
| `athena-rebuild:handsfree-enable` | `enableHandsFree(sessionId?: string): Promise<{ ok: boolean; message?: string; ownership?: AIOwnership }>` |
| `athena-rebuild:handsfree-disable` | `disableHandsFree(ownership?: AIOwnership): Promise<{ ok: boolean }>` |
| `athena-rebuild:handsfree-transcribe` | `transcribeHandsFree(input: HandsFreeAudio): Promise<{ ok: boolean; transcript?: string; message?: string }>` |
| `athena-rebuild:handsfree-cancel-transcription` | `cancelHandsFreeTranscription(input: { id: string }): Promise<{ ok: boolean }>` |
| `athena-rebuild:handsfree-reply` | `answerHandsFree(input: import('zod').input<typeof handsFreeReplySchema>): Promise<HandsFreeReplyResult>` |
| `athena-rebuild:handsfree-reply-progress` | `onHandsFreeReplyProgress(callback: (progress: HandsFreeReplyProgress) => void): () => void` |
| `athena-rebuild:steer-voice-automation` | `steerVoiceAutomation(input:{paused:boolean;ownership:AIOwnership}):Promise<boolean>` |
| `athena-rebuild:voice-submission-ended` | `onVoiceSubmissionEnded(callback:(id:string,complete:boolean)=>void):()=>void` |
| `athena-rebuild:voice-automation-stopped` | `onVoiceAutomationStopped(callback:()=>void):()=>void` |
| `athena-rebuild:computer-use-check` | `computerUseCheck(action:AutomationControl):Promise<ComputerUseStatus>` |
| `athena-rebuild:authorized-applications` | `authorizedApplications(command: AuthorizedApplicationsCommand): Promise<AuthorizedApplicationsView>` |
| `athena-rebuild:handsfree-cancel-reply` | `cancelHandsFreeReply(emergency?:boolean): Promise<{ ok: boolean }>` |
| `athena-rebuild:handsfree-clear-context` | `clearHandsFreeContext(): Promise<{ ok: boolean }>` |
| `athena-rebuild:handsfree-speak` | `speakHandsFree(input: { id: string; text: string; ownership?: AIOwnership; cache?: boolean }): Promise<HandsFreeSpeechResult>` |
| `athena-rebuild:handsfree-speech-next` | `nextHandsFreeSpeech(input: { id: string; index: number; ownership: AIOwnership }): Promise<HandsFreeSpeechResult>` |
| `athena-rebuild:handsfree-stop-speech` | `stopHandsFreeSpeech(): Promise<{ ok: boolean }>` |
| `athena-rebuild:handsfree-playback` | `handsFreePlayback(input: { playing: boolean; ownership?: AIOwnership }): Promise<{ ok: boolean }>` |
| `athena-rebuild:handsfree-state` | `setHandsFreeState(input: HandsFreeState): Promise<{ ok: boolean }>` |
| `athena-rebuild:handsfree-open-app` | `openApplicationByVoice(input: { app: string; confirmed?: boolean }): Promise<DesktopActionResult>` |
| `athena-rebuild:handsfree-open-app` | `focusApplicationByVoice(input: { app: string; confirmed?: boolean }): Promise<DesktopActionResult>` |
| `athena-rebuild:handsfree-open-app` | `openURLByVoice(input: { url: string; confirmed?: boolean }): Promise<DesktopActionResult>` |
| `athena-rebuild:handsfree-search-result` | `getVoiceSearchResult(input: { index: number }): Promise<{ ok: boolean; url?: string; title?: string; message?: string }>` |
| `athena-rebuild:remembered-permissions-set` | `updateRememberedPermissions(input: RememberedCommand): Promise<PermissionResult>` |
| `athena-rebuild:permissions-get` | `getPermissions(): Promise<PermissionSnapshot>` |
| `athena-rebuild:permission-status` | `getPermissionStatus(input: { permission: AthenaPermission }): Promise<PermissionInfo>` |
| `athena-rebuild:permission-set` | `setPermissionEnabled(input: { permission: AthenaPermission; enabled: boolean }): Promise<PermissionResult>` |
| `athena-rebuild:filesystem-access-set` | `setFilesystemAccess(input: { mode: FilesystemAccessMode }): Promise<PermissionResult>` |
| `athena-rebuild:permission-request` | `requestPermission(input: { permission: AthenaPermission }): Promise<PermissionResult>` |
| `athena-rebuild:permission-settings` | `openPermissionSettings(input: { permission: AthenaPermission; operation?: 'settings' \| 'reveal-app' }): Promise<PermissionResult>` |
| `athena-rebuild:permission-allowed` | `isCapabilityAllowed(input: { permission: AthenaPermission }): Promise<boolean>` |
| `athena-rebuild:application-detection` | `getApplications(): Promise<ApplicationDetectionResult>` |
| `athena-rebuild:chat-get` | `getChat(): Promise<ChatSnapshot>` |
| `athena-rebuild:chat-session` | `chatSession(input: SessionCommand): Promise<ChatResult>` |
| `athena-rebuild:provider-usage` | `getProviderUsage(input: { provider: UsageProvider; accountId?: string; period?: UsagePeriod; conversationId?: string; refresh?: boolean }): Promise<ProviderUsageResult>` |
| `athena-rebuild:provider-usage` | `configureOpenAIUsage(input: { key: string; projectId?: string }): Promise<{ ok: boolean }>` |
| `athena-rebuild:provider-usage` | `removeOpenAIUsage(): Promise<{ ok: boolean }>` |
| `athena-rebuild:unified-accounts` | `getUnifiedAccounts(input?: { refresh?: boolean }): Promise<UnifiedAccountCatalog>` |
| `athena-rebuild:chat-context` | `chatContext(input: ContextCommand): Promise<ContextResult>` |
| `athena-rebuild:project-git` | `projectGit(input: ProjectGitCommand): Promise<ProjectGitResult>` |
| `athena-rebuild:project-editor` | `projectEditor(input: ProjectEditorCommand): Promise<ProjectEditorResult>` |
| `athena-rebuild:project-git-changed` | `onProjectGit(callback: (event: ProjectGitEvent) => void): () => void` |
| `athena-rebuild:chat-search` | `searchChats(input: { query: string }): Promise<string[]>` |
| `athena-rebuild:chat-send` | `sendChat(input: { text: string; sessionId?: string; requestId?: string; commandId?: string }): Promise<ChatResult>` |
| `athena-rebuild:chat-slash-commands` | `getSlashCommands(input: { action: 'list' \| 'authorize-global' \| 'revoke-global'; sessionId: string; surface?: 'conversation' \| 'local' }): Promise<SlashCommandCatalog>` |
| `athena-rebuild:chat-retry` | `retryChat(): Promise<ChatResult>` |
| `athena-rebuild:chat-stop` | `stopChat(): Promise<ChatResult>` |
| `athena-rebuild:chat-clear` | `clearChat(): Promise<ChatResult>` |
| `athena-rebuild:chat-copy` | `copyChatText(input: { text: string }): Promise<ChatResult>` |
| `athena-rebuild:chat-changed` | `onChat(callback: (snapshot: ChatSnapshot) => void): () => void` |
| `athena-rebuild:copilot` | `copilot(input: CopilotCommand): Promise<CopilotStatus>` |
| `athena-rebuild:inference-connections` | `inferenceConnections(input: InferenceCommand): Promise<InferenceResult>` |
| `athena-rebuild:ai-status` | `getAIStatus(): Promise<AIResult>` |
| `athena-rebuild:openai-account-status` | `getOpenAIAccountStatus(): Promise<AIResult>` |
| `athena-rebuild:ai-test` | `testAIConnection(input?: { apiKey: string }): Promise<AIResult>` |
| `athena-rebuild:ai-activate` | `activateAI(input: { apiKey: string }): Promise<AIResult>` |
| `athena-rebuild:ai-model` | `selectAIModel(input: { model: string }): Promise<AIResult>` |
| `athena-rebuild:ai-remove` | `removeAIKey(): Promise<AIResult>` |
| `athena-rebuild:web-search-status` | `getWebSearchStatus(): Promise<WebSearchStatus>` |
| `athena-rebuild:web-search-restart` | `restartWebSearch(): Promise<{ ok: boolean; message: string }>` |
| `athena-rebuild:web-search-test` | `testWebSearch(input?: { apiKey?: string; model?: string }): Promise<WebSearchTestResult>` |
| `athena-rebuild:web-search-save` | `saveWebSearchKey(input: { apiKey: string }): Promise<WebSearchTestResult>` |
| `athena-rebuild:web-search-remove` | `removeWebSearchKey(): Promise<{ ok: boolean; message: string }>` |
| `athena-rebuild:open-external-link` | `openExternalLink(input: { url: string }): Promise<{ ok: boolean; message?: string }>` |
| `athena-rebuild:claude-status` | `getClaudeStatus(): Promise<AIResult>` |
| `athena-rebuild:claude-test` | `testClaudeConnection(input?: { apiKey: string }): Promise<AIResult>` |
| `athena-rebuild:claude-activate` | `activateClaudeAPI(input: { apiKey: string }): Promise<AIResult>` |
| `athena-rebuild:claude-model` | `selectClaudeModel(input: { model: string }): Promise<AIResult>` |
| `athena-rebuild:claude-remove` | `removeClaudeAPIKey(): Promise<AIResult>` |
| `athena-rebuild:cursor-status` | `getCursorStatus(input?: { refreshModels?: boolean; cachedOnly?: boolean }): Promise<CursorStatus>` |
| `athena-rebuild:cursor-login` | `signInCursor(): Promise<CursorStatus>` |
| `athena-rebuild:cursor-logout` | `signOutCursor(): Promise<CursorStatus>` |
| `athena-rebuild:antigravity-command` | `antigravity(input: AntigravityCommand): Promise<AntigravityStatus>` |
| `athena-rebuild:chatgpt-status` | `getChatGPTStatus(): Promise<ChatGPTStatus>` |
| `athena-rebuild:codex-command` | `codexCommand(input: {action:'login'\|'threads'\|'read'\|'steer';threadId?:string;cursor?:string;sessionId?:string;text?:string}): Promise<{ok:boolean;message?:string;threads?:CodexThreadSummary[];nextCursor?:string\|null;text?:string}>` |
| `athena-rebuild:codex-cli-status` | `getCodexCLIStatus(input?: { refresh?: boolean }): Promise<CodexCLIStatus>` |
| `athena-rebuild:codex-cli-status-changed` | `onCodexStatus(callback: (status: CodexCLIStatus) => void): () => void` |
| `athena-rebuild:chatgpt-account-add` | `addChatGPTAccount(): Promise<ChatGPTStatus>` |
| `athena-rebuild:chatgpt-account-retry` | `retryAddChatGPTAccount(): Promise<ChatGPTStatus>` |
| `athena-rebuild:chatgpt-account-confirm` | `confirmChatGPTAccount(input: { pendingId: string; label?: string }): Promise<ChatGPTStatus>` |
| `athena-rebuild:chatgpt-account-cancel` | `cancelChatGPTAccount(input: { pendingId: string }): Promise<ChatGPTStatus>` |
| `athena-rebuild:chatgpt-account-reconnect` | `reconnectChatGPTAccount(input: { accountId: string }): Promise<ChatGPTStatus>` |
| `athena-rebuild:chatgpt-account-select` | `selectChatGPTAccount(input: { accountId: string }): Promise<ChatGPTStatus>` |
| `athena-rebuild:chatgpt-account-enabled` | `setChatGPTAccountEnabled(input: { accountId: string; enabled: boolean }): Promise<ChatGPTStatus>` |
| `athena-rebuild:chatgpt-account-rename` | `renameChatGPTAccount(input: { accountId: string; label: string }): Promise<ChatGPTStatus>` |
| `athena-rebuild:chatgpt-account-remove` | `removeChatGPTAccount(input: { accountId: string }): Promise<ChatGPTStatus>` |
| `athena-rebuild:chatgpt-sign-in` | `signInChatGPT(): Promise<ChatGPTStatus>` |
| `athena-rebuild:chatgpt-sign-out` | `signOutChatGPT(): Promise<ChatGPTStatus>` |
| `athena-rebuild:chatgpt-models` | `refreshChatGPTModels(input?: { accountId?: string }): Promise<ChatGPTStatus>` |
| `athena-rebuild:chatgpt-model` | `selectChatGPTModel(input: { model: string; accountId?: string }): Promise<ChatGPTStatus>` |
| `athena-rebuild:chatgpt-usage` | `openChatGPTUsage(): Promise<void>` |
| `athena-rebuild:snapshot` | `getSnapshot(): Promise<Snapshot>` |
| `athena-rebuild:settings` | `updateSettings(patch: SettingsPatch): Promise<Snapshot>` |
| `athena-rebuild:command` | `command(command: DesktopCommand): Promise<void>` |
| `athena-rebuild:drag-start` | `beginDrag(): Promise<void>` |
| `athena-rebuild:drag-end` | `endDrag(): Promise<boolean>` |
| `athena-rebuild:changed` | `onSnapshot(callback: (snapshot: Snapshot) => void): () => void` |
| `athena-rebuild:navigation-ack`, `athena-rebuild:navigate` | `onNavigate(callback: (page: string) => string \| void): () => void` |

### Additional wires

- `athena-rebuild:meeting-command` invokes MeetingCommand → MeetingResult. `athena-rebuild:meeting-event` publishes MeetingSnapshot to the owning control/meeting window.
- `athena-rebuild:startup-state` returns {stage, durationMs, startedAt}. Stage is intro, waiting or exiting. `athena-rebuild:startup-stage` publishes updates to the dedicated splash. `athena-rebuild:startup-ready` is a one-way control-renderer signal after a snapshot and two animation frames.
- The source also declares `athena:handsfree-changed`; do not assume a renderer consumer merely because a constant exists. Verify sender and subscriber before enabling a public wire.
- Request/response and event channels can share a domain without sharing privileges. Preserve the native navigation acknowledgment when the renderer changes page. Drag start/end and session stop use the originating surface as the owner.

### Stream event order

Handle session.created, response.created, speech start/stop, input transcription completion, assistant audio transcript deltas, usage and response.done independently. Bind response ID to the active user turn. Dispatch only completed function calls; create a function_call_output with the matching call_id, then request another response if the turn is still current. Drop late completions after cut-in. Provider text/SSE deltas require a streaming decoder capable of splitting JSON and UTF-8 across reads. The conversation UI consumes main-owned snapshots including validated interim text, activities and terminal state. Stop/cancel must yield one final settled event.

## Record dictionary

These compact descriptions express shape, optionality, defaults and numeric/string bounds. A question mark means optional. Union alternatives use a vertical bar. Named validators refer to entries below; strictness, ownership, custom refinements and call-specific consent are enforced in addition to the structural type. Raw secrets appear here only as field names for write-only requests. The proposed shared records omit exclusive branches. Further defaults for mixed domains are defined by 11 and 19.

### conversationRepository

**librarySchema**

```text
{ version: 1, activeId: string, sessions: Array<sessionSchema> }
```

**sessionSchema**

```text
{ nativeCursor: cursorSessionSchema?, nativeAntigravity: antigravitySessionSchema?, codexAccess: codexAccessStatusSchema?, nativeCodex: nativeCodexThreadSchema?, previousCodexThreads: Map<string, nativeCodexThreadSchema>?, id: string, title: string, createdAt: number, updatedAt: number, config: conversationConfigSchema, messages: Array<{ nativeCodexQuestion: nativeCodexQuestionSchema?, nativeTurnId: string?, mediaJob: mediaJobSchema?, mediaPreview: { duration: number?, parentId: string?, id: string, name: string, mimeType: string, size: integer, createdAt: number, storageKey: string, status: "generated" | "saving" | "ready" | "failed" | "cancelled"?, width: integer?, height: integer?, provider: string?, error: string?, thumbnail: { duration: number?, parentId: string?, id: string, name: string, mimeType: string, size: integer, createdAt: number, storageKey: string, status: "generated" | "saving" | "ready" | "failed" | "cancelled"?, width: integer?, height: integer?, provider: string?, error: string? }? }?, ownership: aiOwnershipSchema?, id: string, role: "user" | "assistant", content: string, status: "complete" | "streaming" | "stopped" | "error", createdAt: number, error: string?, requestId: string?, execution: executionSchema?, interaction: choiceInteractionSchema?, attachments: Array<attachmentSchema>?, artifacts: Array<{ duration: number?, parentId: string?, id: string, name: string, mimeType: string, size: integer, createdAt: number, storageKey: string, status: "generated" | "saving" | "ready" | "failed" | "cancelled"?, width: integer?, height: integer?, provider: string?, error: string?, thumbnail: { duration: number?, parentId: string?, id: string, name: string, mimeType: string, size: integer, createdAt: number, storageKey: string, status: "generated" | "saving" | "ready" | "failed" | "cancelled"?, width: integer?, height: integer?, provider: string?, error: string? }? }>?, sources: Array<{ workspace: string, path: string, start: number, end: number }>?, command: slashCommandMetaSchema? }>, draft: string = "", attachments: Array<attachmentSchema> (defaults per fields), workspaces: Array<workspaceSchema> (defaults per fields), contextCheckpoint: contextCheckpointSchema? (recoverable), unreadCompletion: "complete" | "failed"? }
```

### agent

**AgentMode**

```text
z.infer<typeof agentModeSchema>
```

**ChangePreview**

```text
z.infer<typeof changePreviewSchema>
```

**AgentActivity**

```text
z.infer<typeof activitySchema>
```

**TimelineEvent**

```text
z.infer<typeof timelineEventSchema>
```

**AgentApproval**

```text
z.infer<typeof approvalSchema>
```

**ProviderUsage**

```text
z.infer<typeof providerUsageSchema>
```

**AgentExecution**

```text
z.infer<typeof executionSchema>
```

**activitySchema**

```text
{ id: string, tool: string, label: string, startedAt: number, finishedAt: number?, status: "running" | "complete" | "error" | "cancelled", summary: string?, fullOutput: string?, changes: Array<changePreviewSchema>?, parentActivityId: string?, subagent: subagentRunSchema? }
```

**agentBudgetSummarySchema**

```text
{ iterations: integer, toolCalls: integer, phases: { exploration: { iterations: integer, toolCalls: integer, durationMs: number }, implementation: { iterations: integer, toolCalls: integer, durationMs: number }, verification: { iterations: integer, toolCalls: integer, durationMs: number }, other: { iterations: integer, toolCalls: integer, durationMs: number } }, repeatedReads: integer, repeatedSearches: integer, successfulModifications: integer, failedOperations: integer, compactionAttempts: integer, durationMs: number }
```

**agentModeSchema**

```text
"read-only" | "ask" | "workspace-auto" | "advanced" | "full-access"
```

**approvalSchema**

```text
{ id: string, title: string, description: string, changes: Array<changePreviewSchema>?, rememberScope: rememberedScopeSchema?, nativeRememberLabel: string?, fullAccessEligible: boolean? }
```

**changePreviewSchema**

```text
{ id: string, path: string, diff: string, status: "proposed" | "applied" | "reverted" | "conflict", operation: "create" | "edit" | "patch" | "delete" | "rename" | "move" | "terminal"?, operationId: string?, beforeHash: string?, afterHash: string?, conversationId: string?, executionId: string?, providerId: string?, fileIdentity: string?, completedAt: number?, verified: boolean?, revertible: boolean?, reviewChunk: reviewChunkSchema? }
```

**executionAccountIdSchema**

```text
string
```

**executionSchema**

```text
{ routing: { conversationId: string, provider: executionProviderSchema, accountId: string?, requestedModel: string or null, engine: "codex-app-server" | "antigravity-acp" | "cursor-acp" | "athena-sandbox", effort: "auto" | "none" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max", access: agentModeSchema, workingDirectory: string?, toolPath: "codex-native" | "antigravity-native" | "cursor-native" | "athena-tools", inferenceConfiguration: { name: string?, toolCalling: "unverified" | "checking" | "verified" | "disabled" | "failed" }?, nativeSessionId: string?, nativeMode: string?, cliVersion: string?, effectiveModel: string?, nativeEffort: string?, sessionOperation: "new" | "load" | "reuse"?, fallback: "none" }?, startedAt: number, updatedAt: number, finishedAt: number?, status: "working" | "waiting-auth" | "complete" | "error" | "cancelled", accountId: executionAccountIdSchema?, providerId: string?, modelId: string?, providerUsage: providerUsageSchema?, activities: Array<activitySchema>, permissionDecisions: Array<permissionDecisionSchema>?, timeline: Array<timelineEventSchema>?, budgetNotice: string?, budgetSummary: agentBudgetSummarySchema?, approval: approvalSchema?, contextUsage: contextUsageSchema?, promptBudget: promptBudgetSchema?, recovery: recoveryStateSchema?, streamPhase: streamPhaseSchema?, streamDiagnostics: Array<streamDiagnosticSchema>?, taskCheckpoint: taskCheckpointSchema?, subagentRequirements: Array<subagentRequirementSchema>? }
```

**permissionDecisionSchema**

```text
{ id: string, title: string, decision: "automatic" | "manual" | "rejected", at: number, workspaceId: string? }
```

**providerUsageSchema**

```text
{ inputTokens: number, cachedInputTokens: number?, cacheCreationInputTokens: number?, outputTokens: number, reasoningTokens: number?, requestCount: integer, incompleteRequests: integer?, estimated: boolean, updatedAt: number }
```

**reviewChunkSchema**

```text
{ fileHash: string, chunkHash: string, index: integer, total: integer, status: "complete" | "incomplete" }
```

**timelineEventSchema**

```text
{ id: string, kind: "started" | "text" | "activity" | "status", createdAt: number, text: string?, activityId: string? }
```

### ai

**AIConnectionState**

```text
'not-tested' | 'successful' | 'invalid-key' | 'failed'
```

**AIStatus**

```text
{ antigravityAccessModes?: AgentMode[]; provider: 'OpenAI' | 'ChatGPT Subscription' | 'Codex CLI' | 'Claude API' | 'Cursor Subscription' | 'GitHub Copilot Subscription' | 'Google Antigravity Subscription' | 'Third-Party Inference'; active: boolean; hasKey: boolean; model: string | null; models: string[]; modelContextLimits?: Record<string, { contextWindow: number; maxOutputTokens?: number }>; modelLabels?: Record<string, string>; modelFamilies?: Record<string, string>; modelEfforts?: Record<string, ReasoningEffort[]>; modelEffortDefaults?: Record<string, ReasoningEffort>; modelCatalogAvailable?: boolean; cursorModelConfigurations?: CursorModelConfiguration[]; modelCapabilities?: Record<string, ModelCapability[]>; inferenceProfile?: boolean; lastVerifiedAt: number | null; connection: AIConnectionState }
```

**AIResult**

```text
{ ok: boolean;; status: AIStatus;; message: string }
```

**aiKeyInputSchema**

```text
{ apiKey: apiKeySchema }
```

**aiModelInputSchema**

```text
{ model: modelIdSchema }
```

**apiKeySchema**

```text
string
```

**modelIdSchema**

```text
string
```

### aiOwnership

**AIOwnership**

```text
{ origin: online-chat or floating-companion, sessionId: UUID, correlationId: UUID }
```

**ConversationOrigin**

```text
online-chat or floating-companion
```

**aiOwnershipSchema**

```text
{ origin: online-chat or floating-companion, sessionId: UUID, correlationId: UUID }
```

### antigravity

**AntigravityAuthState**

```text
'authenticated' | 'unauthenticated' | 'unknown'
```

**AntigravityModel**

```text
{ id: string;; name: string }
```

**AntigravityUsageBucket**

```text
{ id: string; name: string; window: string; remainingFraction: number | null; resetAt: string | null; description?: string }
```

**AntigravityUsageGroup**

```text
{ id: string;; name: string;; description?: string;; buckets: AntigravityUsageBucket[] }
```

**AntigravityUsageSnapshot**

```text
{ fetchedAt: number; groups: AntigravityUsageGroup[]; creditsRemaining: number | null; useG1Credits: boolean | null }
```

**AntigravityStatus**

```text
{ installed: boolean; version: string | null; authState: AntigravityAuthState; authMethod?: 'oauth-personal' | null; identity: null; plan?: string; accessModes?: AgentMode[]; models: AntigravityModel[]; modelEfforts: Record<string, ReasoningEffort[]>; modelEffortDefaults: Record<string, ReasoningEffort>; modelCatalogAvailable: boolean; usage: AntigravityUsageSnapshot | null; usageError: string | null; message: string; lastCheckedAt?: number | null }
```

**AntigravityCommand**

```text
{ action: 'status' | 'refresh' | 'usage' | 'login' | 'logout' }
```

**AntigravitySession**

```text
z.infer<typeof antigravitySessionSchema>
```

**antigravityCommandSchema**

```text
{ action: "status" | "refresh" | "usage" | "login" | "logout" }
```

**antigravitySessionSchema**

```text
{ id: string, cwd: string, accountScope: string, lastMessageId: string?, effortDefaults: Map<string, string>? }
```

### applicationAutomation

**ApplicationAutomationConfig**

```text
z.infer<typeof applicationAutomationSchema>
```

**AutomationControl**

```text
z.infer<typeof automationControlSchema>
```

**AutomationEngineStatus**

```text
{ credential: boolean; requests: number; estimatedUSD: number; unreported: number; codex?: { connected: boolean; model: string; available: boolean; version: string | null; cua?: 'unverified'|'ready'|'unavailable'|'blocked'; detail?:string };
authorization?: { app:string; model:string; scopes:string[]; expires:number }[]; task?: { id: string; engine: 'OpenAI' | 'Athena Native' | 'Codex'; model?:string; action: string; application?: string; started: number; steps: number; paused: boolean; requests?:number };
environment?: { session: string; id: string; remote: string; connected: boolean } }
```

**BrowserSearchRequest**

```text
{ query:string; newTab:boolean; browser?:'chrome'|'edge'|'firefox'|'safari'; destination?:string }
```

**BrowserTabRequest**

```text
{ browser?:BrowserSearchRequest['browser']; query?:string; destination?:string }
```

**applicationAutomationSchema**

```text
{ engine: "openai" | "native" | "codex" = "codex", fallback: boolean = true, environment: "local" | "self_hosted" = "local", model: "gpt-6.2-sol" | "gpt-6-astra" = "gpt-6.2-sol", persist: boolean = true, monthlyRequests: integer = 60, monthlyEstimateUSD: number or null = null, maxSteps: integer = 8 }
```

**automationControlSchema**

```text
"status" | "activity" | "test" | "prepare-environment" | "revoke-authorization" | { action: "pause" | "resume" | "stop", taskId: string }
```

### applicationDetection

**AppInfo**

```text
z.infer<typeof appInfoSchema>
```

**ApplicationSnapshot**

```text
z.infer<typeof applicationSnapshotSchema>
```

**ApplicationDetectionResult**

```text
| { ok: true; active: AppInfo | null; running: AppInfo[] }
| { ok: false; message: string }
```

**appInfoSchema**

```text
{ name: string, bundleId: string or null, pid: integer }
```

**applicationSnapshotSchema**

```text
{ active: appInfoSchema or null, running: Array<appInfoSchema> }
```

### audioDevices

**AudioDeviceSettings**

```text
z.infer<typeof audioDeviceSettingsSchema>
```

**AudioDevice**

```text
z.infer<typeof audioDeviceSchema>
```

**EndpointType**

```text
'built-in' | 'external' | 'virtual' | 'unknown'
```

**AudioEndpoint**

```text
{ endpointType?: EndpointType;; connectedOrder?: number }
```

**AudioRoute**

```text
{ deviceId?: string;; label: string;; message?: string }
```

**AudioDeviceState**

```text
{ devices: AudioEndpoint[];; input: AudioRoute;; output: AudioRoute;; outputHeld: boolean;; revision: number; microphoneLevel: number;; testActive: boolean;; message?: string }
```

**AudioDeviceCommand**

```text
z.infer<typeof audioDeviceCommandSchema>
```

**audioDeviceCommandSchema**

```text
{ action: "get" }
| { action: "inventory", devices: Array<audioDeviceSchema> }
| { action: "confirm-output" }
| { action: "test-start" }
| { action: "test-stop" }
| { action: "level", level: number }
```

**audioDeviceSchema**

```text
{ deviceId: string, groupId: string, label: string, kind: "audioinput" | "audiooutput" }
```

**audioDeviceSettingsSchema**

```text
{ inputDeviceId: string = "default", outputDeviceId: string = "default", automaticSwitching: boolean = true }
```

### automation

**AutomationPermissions**

```text
z.infer<typeof automationPermissionsSchema>
```

**AutomationPermission**

```text
keyof AutomationPermissions
```

**AuthorizedApplication**

```text
z.infer<typeof authorizedApplicationSchema>
```

**AuthorizedApplicationsCommand**

```text
z.infer<typeof authorizedApplicationsCommand>
```

**AuthorizedApplicationsView**

```text
{ saved: Array<AuthorizedApplication & { available: boolean | null; icon?: string }>; installed: Array<{key: string; name: string}>; discoveryIssue?: string }
```

**ComputerUseStatus**

```text
{ automation?: AutomationEngineStatus; installed?: Array<{key:string;name:string}>; browser: string; locked: boolean; recent: Array<{actionId:string;createdAt:string;status:string;durationMs?:number;diagnostics?:Record<string,string>}>; test?: {ok:boolean;message:string}; checks?:Array<{name:string;status:'passed'|'failed'|'not-tested';message:string}> }
```

**AutomationProgressStep**

```text
{ id: string; label: string; status: 'running' | 'complete' | 'failed' | 'cancelled'; startedAt: number; finishedAt?: number; message?: string }
```

**AutomationProgress**

```text
{ engine?: 'OpenAI' | 'Athena Native' | 'Codex'; application?: string; paused?:boolean; verifiedSteps?:number; apiRequests?:number; id: string; task: string; phase: 'running' | 'complete' | 'failed' | 'cancelled'; cancelTarget?: 'voice' | 'chat'; startedAt: number; updatedAt: number; steps: AutomationProgressStep[]; message?: string }
```

**authorizedApplicationSchema**

```text
{ key: installedApplicationKey, name: string, enabled: boolean }
```

**authorizedApplicationsCommand**

```text
{ action: "list" }
| { action: "add", key: installedApplicationKey }
| { action: "enable", key: installedApplicationKey, enabled: boolean }
| { action: "remove", key: installedApplicationKey }
```

**automationPermissionsSchema**

```text
{ internalNavigation: boolean = false, conversationManagement: boolean = false, browserAccess: boolean = false, desktopApplicationControl: boolean = false, fileReading: boolean = false, fileModification: boolean = false, terminalExecution: boolean = false, externalMessageSubmission: boolean = false, destructiveOperations: boolean = false, projectManagement: boolean = false, gitOperations: boolean = false, browserInteraction: boolean = false, desktopUIInteraction: boolean = false, screenObservation: boolean = false }
```

**installedApplicationKey**

```text
string
```

### behavior

**BehaviorEvent**

```text
'MOVE' | 'DRAG' | 'REST' | 'ACKNOWLEDGE' | 'SLEEP' | 'FAIL'
```

**LocalIntent**

```text
'pin' | 'unpin' | 'hide' | 'show' | 'open-settings' | 'smaller' | 'bigger' | 'help' | 'unknown'
```

### chat

**ChatMessage**

```text
{ nativeTurnId?: string; nativeCodexQuestion?: NativeCodexQuestion; ownership?: AIOwnership; id: string; role: 'user' | 'assistant'; content: string; status: 'complete' | 'streaming' | 'stopped' | 'error'; createdAt: number; error?: string; attachments?: Attachment[]; mediaPreview?: GeneratedArtifact; mediaJob?: MediaJob; artifacts?: GeneratedArtifact[]; interaction?: ChoiceInteraction; sources?: SourceReference[]; requestId?: string; execution?: AgentExecution; command?: SlashCommandMeta }
```

**GeneratedArtifact**

```text
{ id: string; name: string; mimeType: string; size: number; createdAt: number; parentId?: string; thumbnail?: Omit<GeneratedArtifact,'thumbnail'>; duration?: number; storageKey: string; status?: 'generated' | 'saving' | 'ready' | 'failed' | 'cancelled'; width?: number; height?: number; provider?: string; error?: string }
```

**ChatPhase**

```text
'idle' | 'thinking' | 'speaking'
```

**ChatSnapshot**

```text
{ codexAccess?: CodexAccessStatus;; nativeCodex?: NativeCodexThread;; mediaFocus?: { messageId:string; requestedAt:number };; ownership?: AIOwnership;; revision: number;; messages: ChatMessage[];; phase: ChatPhase;; error: string | null;; sessionId?: string;; sessions?: ConversationSummary[];; config?: ConversationConfig;; draft?: string;; attachments?: Attachment[];; workspaces?: Array<WorkspaceReference & { authorized: boolean }>;; hasMore?: boolean;; contextNotice?: string;; cursorModelNotice?: string;; voiceSearchPreview?: ChatMessage;; automationProgress?: AutomationProgress }
```

**ChatResult**

```text
{ ok: boolean;; message?: string }
```

**AIChunk**

```text
| { type: 'text'; text: string }
| { type: 'activity'; id: string; tool: string; label: string; status: 'running' | 'complete' | 'error' | 'cancelled'; changes?: ChangePreview[]; summary?: string; fullOutput?: string }
| { type: 'interaction'; interaction: ChoiceInteraction }
| { type: 'artifact'; artifact: GeneratedArtifact }
| { type: 'done' }
```

**chatCopySchema**

```text
{ text: string }
```

**chatInputSchema**

```text
{ text: string, sessionId: string?, requestId: string?, commandId: string? }
```

### chatInteraction

**ChoiceInteraction**

```text
z.infer<typeof choiceInteractionSchema>
```

**ParsedChoiceInteraction**

```text
{ interaction: ChoiceInteraction; bodyContent: string }
```

**choiceInteractionSchema**

```text
{ id: string, conversationId: string, messageId: string, type: "choice", question: string, mode: "single" | "multiple", options: Array<string>, freeTextOptions: Array<string>, allowOther: boolean, status: "pending" | "answered" = "pending", answerMessageId: string?, answer: string? }
```

### chatgpt

**ChatGPTModel**

```text
z.infer<typeof chatGPTModelSchema>
```

**ChatGPTStatus**

```text
{ connected: boolean; planEnabled: boolean; email: string | null; model: string | null; models: ChatGPTModel[]; message: string; accounts: ChatGPTAccountStatus[]; activeAccountId: string | null; pendingAccount: ChatGPTPendingAccount | null }
```

**ChatGPTAccountStatus**

```text
{ id: string; label: string; email: string | null; connected: boolean; planEnabled: boolean; enabled: boolean; active: boolean; model: string | null; models: ChatGPTModel[]; message: string }
```

**ChatGPTPendingAccount**

```text
{ id: string; label: string; email: string | null; planEnabled: boolean; model: string | null; models: ChatGPTModel[]; sameIdentityAlreadyConnected: boolean }
```

**ChatGPTPendingAccountInput**

```text
{ pendingId: string;; label?: string }
```

**ChatGPTPendingIdInput**

```text
{ pendingId: string }
```

**ChatGPTAccountInput**

```text
{ accountId: string }
```

**ChatGPTAccountEnabledInput**

```text
{ enabled: boolean }
```

**ChatGPTAccountLabelInput**

```text
{ label: string }
```

**ChatGPTAccountModelInput**

```text
{ model: string }
```

**chatGPTModelSchema**

```text
{ slug: modelIdSchema, contextWindow: integer?, displayName: string }
```

### codex

**CodexAccessStatus**

```text
z.infer<typeof codexAccessStatusSchema>
```

**NativeCodexThread**

```text
z.infer<typeof nativeCodexThreadSchema>
```

**NativeCodexQuestion**

```text
z.infer<typeof nativeCodexQuestionSchema>
```

**CodexThreadSummary**

```text
{ id: string;; title: string;; cwd: string;; model: string | null;; updatedAt: number;; status: string }
```

**CodexCLIModel**

```text
{ id: string; displayName: string; efforts: ReasoningEffort[]; defaultEffort: ReasoningEffort | null; isDefault: boolean }
```

**CodexCLIStatus**

```text
{ installed: boolean; authenticated: boolean; version: string | null; identity: string | null; models: CodexCLIModel[]; defaultModel: string | null; checkedAt: number | null; message: string; plan?: string | null; phase?: 'checking' | 'ready' | 'runtime-unavailable' | 'sign-in-required' | 'account-unavailable' | 'models-unavailable'; modelCatalog?: 'verified' | 'stale' | 'unavailable'; failureCode?: string; revision?: number }
```

**codexAccessStatusSchema**

```text
{ mode: "read-only" | "ask" | "workspace-auto" | "advanced" | "full-access", status: "checking" | "verified" | "rejected", sandbox: string?, approvalPolicy: string?, error: string? }
```

**nativeCodexQuestionSchema**

```text
{ requestId: string, provider: "Cursor"?, questions: Array<{ id: string, question: string, isSecret: boolean, allowMultiple: boolean?, options: Array<{ value: string?, label: string, description: string }> or null }> }
```

**nativeCodexThreadSchema**

```text
{ threadId: string, account: string, cwd: string, lastMessageId: string?, turnId: string?, submission: "pending" | "accepted" | "completed" | "interrupted" | "failed"?, model: string?, effort: string or null?, sandbox: string?, approvalPolicy: string?, computerToolsRegistered: boolean?, cuaToolNames: boolean?, voiceAutomation: boolean?, instructionSources: Array<string>? }
```

### context

**ContextSettings**

```text
z.infer<typeof contextSettingsSchema>
```

**PromptBudget**

```text
z.infer<typeof promptBudgetSchema>
```

**ContextUsage**

```text
z.infer<typeof contextUsageSchema>
```

**ContextCheckpoint**

```text
z.infer<typeof contextCheckpointSchema>
```

**contextCheckpointSchema**

```text
{ fingerprint: string, coveredThrough: string, savedAt: number, input: Array<Map<string, unknown>> }
```

**contextSettingsSchema**

```text
{ automaticContinuation: boolean = true, automaticCompaction: boolean = true, contextSafetyMargin: number = 0.15, modelContextWindows: Map<string, integer> (defaults per fields), stopOnRepeatedActions: boolean = true, stopOnNoProgress: boolean = true, taskCheckpoints: boolean = true, safeTaskRecovery: boolean = true, utilizationThreshold: number = 0.7, maxToolOutputChars: integer = 8000, maxFileReadChars: integer = 12000, maxSearchResults: integer = 30, maxContinuations: integer = 3, maxAgentIterations: integer = 64, maxToolCalls: integer = 160, noProgressWindow: integer = 10, maxExecutionMinutes: integer = 30, acpInactivityMinutes: integer = 30, acpToolInactivityMinutes: integer = 30, socketConnectionSeconds: integer = 30, responseConnectionSeconds: integer = 60, responseFirstEventSeconds: integer = 180, streamInactivitySeconds: integer = 120, maxStreamRecoveries: integer = 2, allowProjectDeletion: boolean = true, allowProjectCommands: boolean = true, taskSpendLimitUsd: number or null = null, showUsage: boolean = true }
```

**contextUsageSchema**

```text
{ inputTokens: number, outputTokens: number, totalTokens: number, contextTokens: number, contextWindow: number, remainingTokens: number, toolTokens: number, estimated: boolean, contextEstimated: boolean, modelLimitsVerified: boolean, estimatedCostUsd: number or null, compactions: integer, reasoningTokens: number?, cachedInputTokens: number?, requestCount: integer?, lastResponse: { inputTokens: number, cachedInputTokens: number?, outputTokens: number, reasoningTokens: number or null, toolArgumentChars: number, outputBudget: number, estimated: boolean?, incompleteReason: string? }?, status: "ready" | "optimizing" | "compacted", show: boolean }
```

**promptBudgetSchema**

```text
{ routeKey: string?, configured: number?, effective: number, documented: number?, safeInput: number, prompt: number, output: number, system: number, developer: number, project: number, tools: number, history: number, registered: number?, loaded: number?, reason: string }
```

### contracts

**AthenaState**

```text
typeof athenaStates[number]
```

**TaskVisualMode**

```text
'idle' | 'thinking' | 'exploring' | 'reading' | 'searching' | 'typing' | 'terminal' | 'browser' | 'completed' | 'failed' | 'cancelled'
```

**TaskVisualSnapshot**

```text
{ mode: TaskVisualMode;; source?: 'companion' | 'background' | 'voice-automation';; label?: string;; activityType?: string;; startedAt?: number;; anchor: { x: number; y: number } }
```

**Surface**

```text
'control' | 'floating' | 'panel' | 'meeting'
```

**DesktopCommand**

```text
z.infer<typeof commandSchema>
```

**Snapshot**

```text
{ settings: Settings; displays: DisplayArea[]; state: AthenaState; flight: Flight | null; taskVisual?: TaskVisualSnapshot; idleAction: IdleActionSession | null; visible: boolean; panelMode: 'chat' | 'menu'; panelVisible: boolean; handsFreeState?: HandsFreeState; floatingVoiceActive?: boolean; onBattery: boolean; reducedMotion: boolean; platform: string; version: string; error: string | null }
```

**commandSchema**

```text
"show" | "hide" | "toggle" | "pin" | "unpin" | "open-control" | "open-chat" | "open-settings" | "open-panel" | "open-menu" | "close-panel" | "close-chat" | "next-monitor" | "quit"
```

### conversations

**ReasoningEffort**

```text
z.infer<typeof effortSchema>
```

**ConversationConfig**

```text
z.infer<typeof conversationConfigSchema>
```

**Attachment**

```text
z.infer<typeof attachmentSchema>
```

**WorkspaceReference**

```text
z.infer<typeof workspaceSchema>
```

**ConversationSummary**

```text
{ id: string;; title: string;; updatedAt: number;; createdAt: number;; config: ConversationConfig;; project?: WorkspaceReference;; executionStatus?: 'running' | 'queued' | 'recovering' | 'paused' | 'waiting-approval';; unreadCompletion?: 'complete' | 'failed';; pendingApprovalId?: string }
```

**SessionCommand**

```text
z.infer<typeof sessionCommandSchema>
```

**ContextCommand**

```text
z.infer<typeof contextCommandSchema>
```

**SourceReference**

```text
{ workspace: string;; path: string;; start: number;; end: number }
```

**ProjectFile**

```text
{ path: string;; line: number;; excerpt: string }
```

**ContextResult**

```text
{ ok: boolean;; message?: string;; root?: string;; preview?: string;; assetUrl?: string;; text?: string;; saved?: boolean;; files?: ProjectFile[];; total?: number;; truncated?: boolean }
```

**attachmentSchema**

```text
{ id: string, name: string, mime: string, size: integer, kind: "image" | "video" | "pdf" | "text", characters: integer = 0, origin: "file" | "paste"? }
```

**contextCommandSchema**

```text
{ action: "project-status", sessionId: string, id: string }
| { action: "revert-change", sessionId: string, id: string, confirmed: true }
| { action: "pick-files", sessionId: string }
| { action: "import", sessionId: string, name: string, bytes: validated native value }
| { action: "import-pasted", sessionId: string, name: string, text: string }
| { action: "remove", sessionId: string, id: string }
| { action: "rename", sessionId: string, id: string, name: string }
| { action: "update-text", sessionId: string, id: string, text: string }
| { action: "preview", sessionId: string, id: string }
| { action: "download", sessionId: string, id: string }
| { action: "preview-artifact", sessionId: string, id: string }
| { action: "artifact-url", sessionId: string, id: string }
| { action: "download-artifact", sessionId: string, id: string }
| { action: "open-artifact", sessionId: string, id: string }
| { action: "connect", sessionId: string }
| { action: "disconnect", sessionId: string, id: string }
| { action: "project-rename", sessionId: string, id: string, name: string }
| { action: "project-delete", sessionId: string, id: string, confirmed: true }
| { action: "browse", sessionId: string, id: string, query: string = "", offset: integer = 0 }
| { action: "attach-source", sessionId: string, id: string, path: string }
```

**conversationConfigSchema**

```text
{ mediaMode: "image" | "video" or null?, mediaParentId: string?, mediaOperation: "edit-image" | "animate" | "edit-video" | "extend-video" | "gif"?, provider: "OpenAI" = "OpenAI", model: modelIdSchema | cursorModelIdSchema or null = null, accountRoute: accountRouteSchema?, cursorModel: cursorModelIdSchema or null?, cursorPendingModel: cursorModelIdSchema?, cursorMode: cursorModeSchema?, effort: effortSchema = "auto", thirdPartyEfforts: Map<string, effortSchema>?, agentMode: agentModeSchema?, fullAccessWorkspaceId: string?, codexFullAccessConfirmed: true?, contextSettings: contextSettingsSchema? }
```

**effortSchema**

```text
"auto" | "none" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max"
```

**sessionCommandSchema**

```text
{ action: "cursor-mode", id: string, mode: cursorModeSchema }
| { action: "codex-answer", id: string, requestId: string, answers: Map<string, { answers: Array<string> }> }
| { action: "cancel-subagent", id: string, subagentId: string? }
| { action: "configure-context", id: string, settings: contextSettingsSchema }
| { action: "agent-mode", id: string, mode: agentModeSchema, confirmed: true? }
| { action: "project-permissions", id: string, mode: agentModeSchema, allowDeletion: boolean, allowCommands: boolean }
| { action: "agent-approval", id: string, approvalId: string, allow: boolean, remember: boolean? }
| { action: "create", workspaceId: string? }
| { action: "switch", id: string }
| { action: "rename", id: string, title: string }
| { action: "delete", id: string, confirmed: true? }
| { action: "configure", id: string, config: conversationConfigSchema }
| { action: "configure-model", id: string, model: modelIdSchema | cursorModelIdSchema }
| { action: "select-account-model", id: string, route: accountRouteSchema, model: modelIdSchema | cursorModelIdSchema }
| { action: "configure-effort", id: string, effort: effortSchema }
| { action: "edit", id: string, messageId: string, text: string, commandId: string? }
| { action: "draft", id: string, text: string }
| { action: "more", id: string }
```

**workspaceSchema**

```text
{ id: string, name: string, fingerprint: string? }
```

### copilot

**CopilotCommand**

```text
z.infer<typeof copilotCommandSchema>
```

**CopilotStatus**

```text
{ accounts: { id: string; login: string; enabled: boolean; kind: 'oauth' | 'cli' }[]; activeId: string | null; message: string; cli?: CopilotCLIStatus; managing?: boolean; requestsActive?: boolean; device?: { code: string; url: string; expiresAt: number; interval: number };
lastVerifiedAt?: number | null; modelCount?: number; models?: { id: string; name: string }[]; usage?: CopilotUsageSnapshot | null; usageError?: string | null }
```

**CopilotUsageQuota**

```text
{ id: string; name: string; isUnlimitedEntitlement: boolean | null; entitlementRequests: number | null; usedRequests: number | null; remainingPercentage: number | null; resetDate: string | null; usageAllowedWithExhaustedQuota: boolean | null; overage: number | null; overageAllowedWithExhaustedQuota: boolean | null }
```

**CopilotUsageSnapshot**

```text
{ accountId: string;; fetchedAt: number;; quotas: CopilotUsageQuota[] }
```

**CopilotCLIStatus**

```text
{ installed: boolean; version: string | null; phase: 'idle'|'starting'|'waiting'|'verifying'|'connected'|'failed'|'cancelled'|'expired'; message: string; code?: string; url?: string }
```

**copilotCommandSchema**

```text
{ action: "status" }
| { action: "verify" }
| { action: "usage" }
| { action: "cli-manage" }
| { action: "cli-check" }
| { action: "cli-login", flow: "browser" | "device" }
| { action: "connect-cli" }
| { action: "login", clientId: string }
| { action: "poll" }
| { action: "cancel" }
| { action: "select", id: string }
| { action: "remove", id: string }
| { action: "enable", id: string, enabled: boolean }
```

### cursor

**CursorMode**

```text
z.infer<typeof cursorModeSchema>
```

**CursorSession**

```text
z.infer<typeof cursorSessionSchema>
```

**CursorModel**

```text
{ id: string; label: string; family?: string; releasedAt?: string; recommended?: boolean; isDefault?: boolean }
```

**CursorStatus**

```text
{ installed: boolean; authenticated: boolean; authenticationStatus?: 'authenticated' | 'unauthenticated' | 'unknown'; identityUnverified?: boolean; identity: string | null; version: string | null; message: string; models: CursorModel[]; modelCatalogAvailable: boolean; modelConfigurations?: CursorModelConfiguration[] }
```

**CursorConfigOption**

```text
{ id: string; name: string; category?: string; currentValue: string; options: { value: string; name: string }[] }
```

**CursorModelConfiguration**

```text
{ id: string;; name: string;; options: CursorConfigOption[] }
```

**CursorSelection**

```text
{ model: CursorModelConfiguration;; values: Record<string, string> }
```

**CursorEffort**

```text
'none' | 'low' | 'medium' | 'high' | 'xhigh' | 'max'
```

**CursorModelVariant**

```text
{ baseId: string;; effort: CursorEffort | null;; fast: boolean | null }
```

**cursorModeSchema**

```text
"agent" | "plan" | "ask"
```

**cursorModelIdSchema**

```text
string
```

**cursorSessionSchema**

```text
{ id: string, cwd: string, accountScope: string, lastMessageId: string? }
```

### desktopActions

**AppIdentifier**

```text
z.infer<typeof appIdentifierSchema>
```

**DesktopActionResult**

```text
{ ok: boolean; status: 'completed' | 'submitted' | 'failed' | 'denied' | 'cancelled'; message: string }
```

**WindowOperation**

```text
z.infer<typeof windowOperationSchema>
```

**VisualGesture**

```text
z.infer<typeof visualGestureSchema>
```

**DesktopRect**

```text
z.infer<typeof desktopRectSchema>
```

**AccessibleElement**

```text
{ focused?:boolean;; searchField?:boolean;; bounds?: DesktopRect;; label: string;; role: string;; enabled: boolean;; value?: string }
```

**AccessibilityInspection**

```text
{ app: string;; window: string;; elements: AccessibleElement[];; windowToken?: string }
```

**AccessibilityActionResult**

```text
{ ok: boolean;; verified: boolean;; message: string }
```

**accessibilityLabelSchema**

```text
{ app: appIdentifierSchema, label: string }
```

**accessibilityScrollSchema**

```text
{ app: appIdentifierSchema, label: string, direction: "up" | "down" }
```

**accessibilityShortcutSchema**

```text
{ app: appIdentifierSchema, shortcut: "copy" | "paste" | "select-all" | "save" | "undo" | "redo" | "enter" | "escape" | "tab" }
```

**accessibilityTargetSchema**

```text
{ app: appIdentifierSchema }
```

**accessibleTextSchema**

```text
{ app: appIdentifierSchema, label: string, text: string }
```

**appIdentifierSchema**

```text
"vscode" | "chrome" | "safari" | "finder" | "terminal" | "slack" | "spotify" | "notes" | "cursor" | "edge" | "firefox" | "teams" | "word" | "excel" | "discord" | "calculator"
```

**applicationActionSchema**

```text
{ app: appIdentifierSchema }
```

**desktopRectSchema**

```text
{ x: number, y: number, width: number, height: number }
```

**notificationActionSchema**

```text
{ title: string, body: string }
```

**urlActionSchema**

```text
{ url: webURLSchema }
```

**visualGestureSchema**

```text
{ captureId: string, app: appIdentifierSchema, label: string, from: visualPointSchema, to: visualPointSchema? }
```

**visualPointSchema**

```text
{ x: integer, y: integer }
```

**webURLSchema**

```text
string (validated/normalized)
```

**windowActionSchema**

```text
{ app: appIdentifierSchema, operation: windowOperationSchema, x: integer?, y: integer? }
```

**windowOperationSchema**

```text
"minimize" | "maximize" | "restore" | "move" | "close"
```

### flight

**AthenaWanderPosition**

```text
typeof WANDER_POSITIONS[number]
```

**AthenaMovementPhase**

```text
'idle' | 'launch' | 'flying' | 'decelerating' | 'turning' | 'settling'
```

**Flight**

```text
{ startedAt: number; durationMs: number; settleDurationMs: number; from: Point; to: Point; direction: Point; destination: AthenaWanderPosition; speed: number; arcHeight: number; turnDirection: -1 | 1; controls: { first: Point; second: Point };
phase: AthenaMovementPhase }
```

### generation

**GenerationSettings**

```text
z.infer<typeof generationSettingsSchema>
```

**RecoveryState**

```text
z.infer<typeof recoveryStateSchema>
```

**VerificationGates**

```text
z.infer<typeof verificationGateSchema>
```

**OperationRisk**

```text
z.infer<typeof operationRiskSchema>
```

**TaskControlState**

```text
z.infer<typeof taskControlStateSchema>
```

**generationSettingsSchema**

```text
{ outputTokens: integer or null = null, maxOutputContinuations: integer = 3 }
```

**operationRiskSchema**

```text
"read-only" | "idempotent" | "non-idempotent" | "destructive" | "unknown"
```

**recoveryStateSchema**

```text
{ attempts: integer, continuing: boolean, reason: "max_output_tokens" | "stream_interrupted", outputBudget: integer, effort: "auto" | "none" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max", pendingTools: Array<string> }
```

**taskCheckpointSchema**

```text
{ searchAttempts: Array<searchAttemptSchema>?, taskId: string, model: string, originalRequest: string, conversationId: string?, provider: string?, effort: string?, accountRoute: string?, permissionMode: string?, workspaceRoots: Array<string>?, control: taskControlStateSchema?, recoveryAttempts: integer?, parentTaskId: string?, resumable: boolean?, migration: { fromTaskId: string, fromProvider: string?, fromModel: string, authorized: boolean }?, requestedModel: string?, repositoryRef: string?, responseModel: string?, nativeSessionId: string?, workspaceIds: Array<string>, instructionMessageIds: Array<string>, completedOperationIds: Array<string>, modifiedFiles: Array<string>, verificationOperationIds: Array<string>, pendingActions: Array<string>, verificationGates: verificationGateSchema (defaults per fields), lastKnownBranch: string?, requiredApprovalId: string?, updatedAt: number, continuationAttempts: integer }
```

**taskControlStateSchema**

```text
{ transportRecoveries: integer = 0, continuations: integer, compactions: integer, toolCalls: integer, toolRounds: integer, contextTokens: number?, contextWindow: number?, status: "running" | "compacting" | "waiting-tool" | "waiting-permission" | "waiting-user" | "responded" | "resumable" | "cancelled" | "blocked", stopReason: string?, operations: Array<{ key: string, tool: string, readOnly: boolean, risk: operationRiskSchema?, status: "started" | "complete" | "failed", at: number, id: string?, runId: string?, finishedAt: number?, outcome: "success" | "permission-denied" | "timeout" | "cancelled" | "missing-input" | "conflict" | "not-found" | "failed"?, credentialSource: { file: string, names: Array<string> }?, exitCode: integer or null? }> }
```

**verificationGateSchema**

```text
{ productionBuild: "not-run" | "running" | "passed" | "failed" | "blocked" = "not-run", developmentServer: "not-run" | "running" | "ready" | "failed" | "blocked" = "not-run", browserVerification: "not-run" | "running" | "passed" | "failed" | "blocked" = "not-run" }
```

### geometry

**Point**

```text
{ x: number;; y: number }
```

**Area**

```text
{ width: number;; height: number }
```

**DisplayArea**

```text
{ id: number;; label: string;; primary: boolean }
```

### handsFree

**HandsFreeTranscriptRoute**

```text
| { kind: 'ignore' }
| { kind: 'wake-only' }
| { kind: 'command'; text: string; includedWakePhrase: boolean }
```

**VoiceInteractionSettings**

```text
z.infer<typeof voiceInteractionSettingsSchema>
```

**HandsFreeReplyProgress**

```text
{ id: string;; type: 'model-start' | 'text' | 'trace';; text?: string;; ownership?: AIOwnership }
```

**HandsFreeState**

```text
z.infer<typeof handsFreeStateSchema>
```

**HandsFreeAudio**

```text
z.infer<typeof handsFreeAudioSchema>
```

**HandsFreeReplyResult**

```text
{ memoryOutcome?:'verified'|'observed'; ok: boolean; text?: string; message?: string }
```

**HandsFreeSpeechResult**

```text
{ ok: boolean; id?: string; bytes?: Uint8Array; mimeType?: 'audio/wav'; message?: string; streaming?: boolean; index?: number; done?: boolean; cached?: boolean }
```

**handsFreeAudioSchema**

```text
{ id: string, mimeType: "audio/wav", bytes: validated native value }
```

**handsFreeReplySchema**

```text
{ liveRequest: string?, id: string?, text: string, ownership: aiOwnershipSchema?, diagnosticDirect: boolean?, delegationTranscriptMs: integer? }
```

**handsFreeSpeechPartSchema**

```text
{ id: string, index: integer, ownership: aiOwnershipSchema }
```

**handsFreeSpeechSchema**

```text
{ id: string, text: string, ownership: aiOwnershipSchema?, cache: boolean? }
```

**handsFreeStateSchema**

```text
{ state: "standby" | "listening" | "processing" | "speaking" | "follow-up" | "paused" | "error", message: string?, diagnostics: voiceDiagnosticsSchema?, ownership: aiOwnershipSchema? }
```

**voiceDiagnosticsSchema**

```text
{ speechMs: integer?, endpointMs: integer?, wavMs: integer?, sttMs: integer?, wakeRecognitionMs: integer?, wakeAcknowledgementMs: integer?, wakeAckCached: boolean?, aiPreparationMs: integer?, aiFirstTokenMs: integer?, aiMs: integer?, speechEndToFirstTokenMs: integer?, firstTtsMs: integer?, ttsMs: integer?, firstPlaybackStartMs: integer?, playbackStartMs: integer?, firstAudioMs: integer?, speechEndToAudioMs: integer?, traceId: string?, traceMode: "normal" | "direct"?, traceEvents: Array<voiceTraceEventSchema>?, mainRssMb: integer? }
```

**voiceInteractionSettingsSchema**

```text
{ handsFreeEnabled: boolean = false, noiseSuppression: boolean = true, noiseSuppressionLevel: "low" | "balanced" | "high" = "balanced", automaticNoiseCalibration: boolean = true, wakeSensitivity: "low" | "balanced" | "high" = "balanced", wakePhrases: Array<string> (defaults per fields), followUpEnabled: boolean = true, followUpTimeoutSeconds: integer = 15, vadSensitivity: number = 0.018, endOfSpeechDelayMs: integer = 450, adaptiveVoiceReasoning: boolean = true, aiResponseTimeoutSeconds: integer = 120, allowSpeechInterruption: boolean = true, autoVoiceResponse: boolean = true }
```

**voiceTraceEventSchema**

```text
{ stage: string, timestamp: string, elapsedMs: integer, durationMs: integer?, detail: string? }
```

### idleActions

**IdleActionId**

```text
typeof IDLE_ACTIONS[number]
```

**IdleActionSession**

```text
{ id: IdleActionId;; startedAt: number;; durationMs: number }
```

### liveVoice

**VoiceDesign**

```text
z.infer<typeof designSchema>
```

**LiveVoiceSettings**

```text
z.infer<typeof liveVoiceSchema>
```

**VoiceEntry**

```text
z.infer<typeof voiceEntrySchema>
```

**VoiceMemoryView**

```text
{ id:string;; conversations:{id:string;updated:number}[];; recent:VoiceEntry[];; summary:string[];; notes:{id:string;text:string}[];; compacted:number;; persistent:boolean }
```

**LiveCommand**

```text
z.input<typeof liveCommandSchema>
```

**LiveReply**

```text
{ protocol?:'realtime'|'live';; receipt?:ToolReceipt;; seed?:Array<{role:'user'|'assistant';text:string}>;; conversationId?:string;; memory?:VoiceMemoryView;; endConversation?:boolean;; restoredItems?:number;; credential?:boolean;; message?:string;; sdp?:string;; sessionId?:string;; expiresAt?:number; saved?:z.infer<typeof savedVoiceSchema>;; uncertain?:number;; daily?:number;; monthly?:number;; seconds?:number;; reported?:number;; cost?:number;; threshold?:number;; active?:boolean }
```

**designSchema**

```text
{ name: string, description: string, profile: "Athena Youthful" | "Calm guide" | "Custom adult voice", traits: Array<integer> }
```

**liveCommandSchema**

```text
{ action: "checkpoint", request: string, entries: Array<voiceEntrySchema> }
| { action: "memory", operation: "inspect" | "new" | "select" | "clear" | "save-note" | "remove-note" | "edit-note", id: string?, text: string? }
| { action: "status" }
| { action: "check" }
| { action: "generate", design: designSchema, regenerate: boolean? }
| { action: "start", request: string, sdp: string, mode: "floating" | "preview" | "test", language: "English" | "Filipino" | "Taglish" = "English", initial: string?, voice: string? }
| { action: "function", request: string, call: realtimeCallSchema }
| { action: "cancel-functions", request: string }
| { action: "tokens", request: string, response: string, usage: realtimeUsageSchema }
| { action: "usage", request: string, seconds: number }
| { action: "stop", request: string, metrics: voiceMetricsSchema?, finalSeconds: number? }
| { action: "billing" }
```

**liveVoiceSchema**

```text
{ engine: "realtime" | "live" | "local" = "realtime", realtime: realtimePreferences (defaults per fields), cloudAllowed: boolean = false, fallback: boolean = true, fullDuplex: boolean = true, voice: "marin" | "alloy" | "ash" | "ballad" | "beacon" | "bossa" | "cedar" | "cinder" | "coral" | "delta" | "echo" | "gleam" | "meridian" | "quartz" | "ripple" | "sage" | "shimmer" | "stone" | "tempo" | "verse" | "vesper" | "willow" | string = "marin", chosen: boolean = false, voices: Array<savedVoiceSchema> (defaults per fields), design: designSchema (defaults per fields), personality: string = "You are Athena, a cheerful, warm adult assistant. Match the user’s English, Filipino, or Taglish. Speak briefly and naturally, leave space for interruptions, and use laughter or fillers sparingly.", idleSeconds: integer = 60, maxSeconds: integer = 600, historyDays: 0 | 1 | 7 | 30 = 7, monthlyUSD: number = 80 }
```

**savedVoiceSchema**

```text
{ id: string, name: string, prompt: string, account: string, createdAt: number, design: designSchema }
```

**voiceEntrySchema**

```text
{ id: string, role: "user" | "assistant" | "task", text: string, offset: number, partial: boolean? }
```

**voiceMetricsSchema**

```text
{ connectedMs: number, firstAudioMs: number, speechEndToAudioMs: number, speechEndToToolMs: number, toolMs: number, interruptionMs: number, delegations: number, captureMs: number?, functionToInputMs: number?, inputAndVerificationMs: number? }
```

### localVoice

**VoiceEngine**

```text
z.infer<typeof voiceEngineSchema>
```

**VoiceStyle**

```text
z.infer<typeof voiceStyleSchema>
```

**LocalVoiceSettings**

```text
z.infer<typeof localVoiceSettingsSchema>
```

**VoiceProfile**

```text
z.infer<typeof voiceProfileSchema>
```

**VoiceProfileCommand**

```text
z.infer<typeof voiceProfileCommandSchema>
```

**LocalVoiceEngineStatus**

```text
z.infer<typeof localVoiceEngineStatusSchema>
```

**LocalVoiceStatus**

```text
{ runtime: 'ready' | 'missing' | 'unavailable'; engines: Record<VoiceEngine, { status: LocalVoiceEngineStatus; detail?: string }>; profiles: VoiceProfile[]; activeDownload?: { engine: VoiceEngine; progress: number; detail: string };
metrics?: Partial<Record<VoiceEngine, VoiceMetrics>>; integrity?: Partial<Record<VoiceEngine, string>> }
```

**VoiceMetrics**

```text
z.infer<typeof voiceMetricsSchema>
```

**VoiceSample**

```text
z.infer<typeof voiceSampleSchema>
```

**VoiceStudio**

```text
z.infer<typeof voiceStudioSchema>
```

**LocalVoiceCommand**

```text
z.infer<typeof localVoiceCommandSchema>
```

**LocalVoiceCommandResult**

```text
{ ok: boolean;; message?: string;; studio?: VoiceStudio;; bytes?: Uint8Array }
```

**VoiceInstallProgress**

```text
{ engine: VoiceEngine;; progress: number;; detail: string;; done: boolean;; error?: string }
```

**localVoiceCommandSchema**

```text
{ action: "studio" }
| { action: "unload" }
| { action: "verify", engine: voiceEngineSchema }
| { action: "remove", engine: voiceEngineSchema }
| { action: "add-example", profileId: string, name: string, text: string, kind: "conversation" | "laughter", authorized: true }
| { action: "toggle-example", id: string, enabled: boolean }
| { action: "remove-example", id: string }
| { action: "rate", id: string, rating: integer, feedback: string, laughterHeard: boolean }
| { action: "sample", id: string }
| { action: "remove-sample", id: string }
| { action: "playback", id: string, milliseconds: number }
```

**localVoiceEngineStatusSchema**

```text
"not-installed" | "downloading" | "installed" | "loading" | "ready" | "failed" | "unavailable"
```

**localVoicePreviewSchema**

```text
{ text: string?, saveSample: boolean? }
```

**localVoiceSettingsSchema**

```text
{ engine: voiceEngineSchema = "chatterbox-turbo", profileId: string = "athena-youthful", style: voiceStyleSchema = "conversational", expressiveness: number = 0.65, autoSpeak: boolean = true, naturalAcknowledgments: boolean = true, speakBeforeActions: boolean = true, spokenProgress: boolean = true, progressIntervalSeconds: integer = 60, completionAnnouncements: boolean = true, allowSpeechInterruption: boolean = true }
```

**voiceEngineSchema**

```text
"chatterbox-turbo"
```

**voiceExampleSchema**

```text
{ id: string, profileId: string, name: string, text: string, kind: "conversation" | "laughter", authorized: true, enabled: boolean, createdAt: string }
```

**voiceMetricsSchema**

```text
{ loadMs: number, firstAudioMs: number, generationMs: number, audioSeconds: number, realtimeFactor: number, peakMetalBytes: number, peakProcessBytes: number, chunks: number, measuredAt: string, playbackStartupMs: number? }
```

**voiceProfileCommandSchema**

```text
{ action: "add", referenceText: string? }
| { action: "rename", id: string, name: string }
| { action: "delete", id: string }
```

**voiceProfileSchema**

```text
{ id: string, name: string, builtIn: boolean, referenceText: string?, accent: "en-US"?, referenceSource: string? }
```

**voiceSampleSchema**

```text
{ id: string, text: string, profileId: string, conditioningExampleId: string?, createdAt: string, metrics: voiceMetricsSchema, expressiveness: number, personality: string, rating: integer?, feedback: string?, laughterHeard: boolean? }
```

**voiceStudioSchema**

```text
{ examples: Array<voiceExampleSchema> (defaults per fields), samples: Array<voiceSampleSchema> (defaults per fields) }
```

**voiceStyleSchema**

```text
"conversational" | "neutral" | "warm" | "happy" | "calm" | "concerned" | "excited"
```

### mediaGeneration

**MediaOperation**

```text
(typeof mediaOperations)[number]
```

**MediaSettings**

```text
z.infer<typeof mediaSettingsSchema>
```

**MediaJob**

```text
z.infer<typeof mediaJobSchema>
```

**MediaOptions**

```text
MediaJob['options']
```

**MediaCapability**

```text
{ id: string; provider: string; model: string; billing: NonNullable<MediaJob['billing']>; operations: MediaOperation[]; values?: Partial<Record<keyof MediaOptions, (string | number | boolean)[]>>; connection: string; controls: (keyof MediaOptions)[]; native?: boolean; included?: boolean }
```

**MediaCatalog**

```text
{ selected?: string; offline?: boolean; routes: MediaCapability[]; notices: string[]; paidRequests: number; accounts?: { provider: string; state: string; details: string }[]; history?: { id: string; date: number; provider: string; status: string }[] }
```

**MediaCommand**

```text
z.infer<typeof mediaCommandSchema>
```

**mediaCommandSchema**

```text
{ action: "catalog", includedOnly: boolean?, sessionId: string? }
| { action: "compose", sessionId: string, mode: "image" | "video" or null, parentId: string?, operation: "image" | "edit-image" | "gif" | "video" | "animate" | "edit-video" | "extend-video"? }
| { action: "import", sessionId: string }
| { action: "video-metadata", sessionId: string, id: string, width: integer, height: integer, duration: number?, jpeg: validated native value? }
| { action: "frame", sessionId: string, parentId: string, bytes: validated native value }
| { action: "remove-asset", sessionId: string, id: string }
| { action: "approve" | "stop" | "track" | "cancel-provider", sessionId: string, messageId: string, route: string? }
| { action: "generate", sessionId: string, requestId: string, prompt: string, operation: "image" | "edit-image" | "gif" | "video" | "animate" | "edit-video" | "extend-video", parentId: string?, options: mediaOptionsSchema }
```

**mediaJobSchema**

```text
{ requestId: string, operation: "image" | "edit-image" | "gif" | "video" | "animate" | "edit-video" | "extend-video", prompt: string, parentId: string?, status: "routing" | "approval" | "submitting" | "processing" | "ready" | "failed" | "stopped", route: string?, model: string?, billing: "local" | "api" | "subscription" | "free"?, provider: string?, canCancel: boolean?, remoteId: string?, selected: string, attempted: Array<string> (defaults per fields), started: number, updated: number, options: mediaOptionsSchema, estimatedUSD: number?, usage: { input_tokens: number?, output_tokens: number?, total_tokens: number? }?, revisedPrompt: string?, actualCostUSD: number? }
```

**mediaOptionsSchema**

```text
{ quality: "auto" | "low" | "medium" | "high"?, size: "auto" | "1024x1024" | "1536x1024" | "1024x1536"?, transparent: boolean?, format: "png" | "jpeg" | "webp"?, duration: integer?, aspect: "16:9" | "9:16" | "1:1"?, resolution: "480p" | "720p" | "1080p"?, audio: boolean?, count: integer? } (defaults per fields)
```

**mediaSettingsSchema**

```text
{ image: { enabled: boolean = true, mode: "auto" | "selected" | "preferred" | "no-charges" | "local" | "manual" = "auto", preferred: string = "", defaults: mediaOptionsSchema, previews: boolean = true, priority: Array<string> (defaults per fields) } (defaults per fields), video: { enabled: boolean = true, mode: "auto" | "selected" | "preferred" | "no-charges" | "local" | "manual" = "auto", preferred: string = "", defaults: mediaOptionsSchema, previews: boolean = true, priority: Array<string> (defaults per fields) } (defaults per fields), fallback: boolean = true, confirmPaid: boolean = true, paidRoutes: Array<string> (defaults per fields), monthlyRequests: integer = 30, maxCostUSD: number or null = null, monthlyCostUSD: number or null = null, localEnabled: boolean = true, comfyPort: integer = 8188, workflows: Array<{ name: string, operation: "image" | "edit-image" | "gif" | "video" | "animate" | "edit-video" | "extend-video", graph: string, minimumMemoryGB: number }> (defaults per fields), custom: Array<{ connection: string, model: string, protocol: "images" | "xai-video" }> (defaults per fields) }
```

### meetingIntegrations

**MeetingIntegrationProvider**

```text
'google' | 'microsoft'
```

**MeetingIntegrationScope**

```text
'calendar-read' | 'mail-draft' | 'document-write'
```

**MeetingEventReference**

```text
{ provider: MeetingIntegrationProvider;; accountId: string;; eventId: string;; title: string;; start: string;; end: string;; joinURL?: string }
```

**MeetingIntegrationAuthorization**

```text
{ accountId: string;; scopes: MeetingIntegrationScope[];; expiresAt: number }
```

**MeetingIntegrationAdapter**

```text
{ provider: MeetingIntegrationProvider; status(): Promise<{ authenticated: boolean; accounts: Array<{ id: string; label: string; scopes: MeetingIntegrationScope[] }> }>; events(authorization: MeetingIntegrationAuthorization, start: string, end: string, signal: AbortSignal): Promise<MeetingEventReference[]>; prepareFollowup(event: MeetingEventReference, notes: string): Promise<{ recipients: string[]; subject: string; body: string }>; saveDocument(authorization: MeetingIntegrationAuthorization, proposal: { title: string; content: string; destinationId: string }, explicitApproval: { meetingId: string; approvedAt: number }, signal: AbortSignal): Promise<{ id: string; url: string }> }
```

### meetingNotes

**MeetingNote**

```text
z.infer<typeof meetingNoteSchema>&{segmentId:string;timestamp:number;confirmed:boolean}
```

**meetingNoteSchema**

```text
{ category: "purpose" | "topic" | "decision" | "proposal" | "action" | "question" | "risk" | "blocker" | "technical" | "dependency" | "follow-up", text: string, quote: string, owner: string or null = null, deadline: string or null = null }
```

### meetings

**MeetingSource**

```text
z.infer<typeof sourceSchema>
```

**MeetingPreferences**

```text
Meeting settings in 10/11. Capture-only until an explicitly selected supported online provider/model; consent flags default false.
```

**MeetingSegment**

```text
{ id: string;; source: MeetingSource;; start: number;; end: number;; text: string;; speaker: string;; speakerOverride?: string;; provisional?: boolean;; status: 'pending' | 'complete' | 'error';; error?: string;; audio?: string;; latencyMs?: number }
```

**MeetingAnswer**

```text
{ id: string;; question: string;; text: string;; model: string;; provider: string;; createdAt: number;; status: 'streaming' | 'complete' | 'error' | 'stopped';; kind: 'answer' | 'notes' | 'screen';; screenContext?: { name: string; method: 'vision' | 'local-text'; capturedAt: number } }
```

**MeetingSession**

```text
{ id: string;; title: string;; createdAt: number;; startedAt?: number;; endedAt?: number;; status: 'ready' | 'recording' | 'paused' | 'stopped' | 'interrupted';; preferences: MeetingPreferences;; speakers: Record<MeetingSource, string>;; draft: string;; attachments?: Attachment[];; notes: string;; noteItems?: MeetingNote[];; notedSegmentIds?: string[];; notesThrough?: string;; segments: MeetingSegment[];; answers: MeetingAnswer[];; screenReferences: string[];; externalLink?: string }
```

**MeetingSnapshot**

```text
{ session?: MeetingSession;; history: Array<{ id: string; title: string; createdAt: number; status: MeetingSession['status'] }>;; platform: string;; protection: string;; error?: string;; busy: boolean;; safeMode: boolean;; liveScreenActive?: boolean;; liveScreenUntil?: number;; screenCaptureAt?: number }
```

**MeetingCommand**

```text
z.input<typeof meetingCommandSchema>
```

**MeetingScreenAccess**

```text
{ status: 'not-determined' | 'granted' | 'denied' | 'restricted' | 'unknown' | 'not-required';; appPath: string }
```

**MeetingResult**

```text
{ ok: boolean;; message?: string;; snapshot?: MeetingSnapshot;; screenAccess?: MeetingScreenAccess;; sources?: Array<{ id: string; name: string }>;; models?: Array<{ id: string; provider: MeetingPreferences['provider']; vision: boolean }> }
```

**MeetingAPI**

```text
{ command(input: MeetingCommand): Promise<MeetingResult>;; subscribe(listener: (snapshot: MeetingSnapshot) => void): () => void }
```

**meetingCommandSchema**

```text
{ action: "get" }
| { action: "create", title: string, template: "general" | "technical" | "standup" | "interview" = "general" }
| { action: "open", id: string }
| { action: "delete", id: string }
| { action: "preferences", patch: meetingPreferencesPatchSchema }
| { action: "rename", title: string }
| { action: "draft", sessionId: string, text: string }
| { action: "speaker", source: sourceSchema, name: string }
| { action: "record", state: "start" | "pause" | "resume" | "stop", consent: boolean? }
| { action: "audio", partial: boolean = false, sessionId: string, id: string, source: sourceSchema, start: number, end: number, bytes: validated native value }
| { action: "capture-state", sessionId: string, captureId: string, source: sourceSchema, active: boolean }
| { action: "retry", id: string }
| { action: "ask", text: string, kind: "answer" | "notes" | "screen" = "answer", sourceId: string? }
| { action: "cancel" }
| { action: "confirm-note", index: integer, confirmed: boolean }
| { action: "panel", mode: "show" | "hide" | "minimize" | "safe" | "restore" | "expand" }
| { action: "sources" }
| { action: "models" }
| { action: "screen-access", operation: "check" | "request" | "settings" | "reveal" | "restart" }
| { action: "export", format: "md" | "txt" | "json" | "pdf" | "docx" | "audio" }
| { action: "delete-audio" }
| { action: "delete-screens" }
| { action: "attach-paste", sessionId: string, text: string }
| { action: "attach-source" }
| { action: "remove-attachment", id: string }
| { action: "segment-speaker", id: string, name: string }
| { action: "live-screen", sourceId: string?, minutes: integer? }
| { action: "source-error", sessionId: string, source: sourceSchema, message: string }
```

**meetingPreferencesPatchSchema**

```text
Partial retained MeetingPreferences; reject unknown fields.
```

**meetingPreferencesSchema**

```text
Meeting settings in 10/11. Capture-only until an explicitly selected supported online provider/model; consent flags default false.
```

**sourceSchema**

```text
"microphone" | "system"
```

### modelCapabilities

**ModelCapability**

```text
'text-input' | 'image-input' | 'file-input' | 'audio-input' | 'video-input' | 'image-generation' | 'video-generation' | 'tool-calling' | 'structured-output' | 'file-creation'
```

**VerifiedModelCapabilities**

```text
{ transport: CapabilityTransport; verified: boolean; capabilities: Set<ModelCapability>; efforts: ReasoningEffort[]; contextCharacters: number; reason?: string }
```

### modelLimits

**ModelLimits**

```text
{ context: number;; maxInput?: number;; toolSearch?: boolean;; output: number;; verified: boolean;; nativeCompaction: boolean;; inputPrice?: number;; outputPrice?: number;; longContext?: boolean }
```

### openAIBilling

**MonthlyCost**

```text
{ usd: number;; start: number;; end: number;; refreshedAt: number;; sampleId: string }
```

**SpendLimit**

```text
{ thresholdAmount: number;; currency: string;; interval: string;; enforcement: string;; refreshedAt: number;; sampleId: string }
```

**SpendAlerts**

```text
{ values: Array<{ id: string; thresholdAmount: number; currency: string; interval: string }>;; refreshedAt: number }
```

**BillingScope**

```text
{ id: string;; label: string;; cost?: MonthlyCost;; limit?: SpendLimit;; alerts?: SpendAlerts; errors: Partial<Record<'cost' | 'limit' | 'alerts', string>> }
```

**OpenAIBillingSnapshot**

```text
{ start: number;; end: number;; scopes: BillingScope[] }
```

### outputPolicy

**APIReasoningEffort**

```text
ReasoningEffort
```

### permissions

**AthenaPermission**

```text
z.infer<typeof permissionSchema>
```

**PermissionStatus**

```text
'not-requested' | 'allowed' | 'denied' | 'restricted' | 'unavailable'
```

**OSPermissionStatus**

```text
PermissionStatus | 'not-required'
```

**PermissionPreferences**

```text
Record<AthenaPermission, boolean>
```

**FilesystemAccessMode**

```text
z.infer<typeof filesystemAccessSchema>
```

**FilesystemAccessStatus**

```text
{ mode: FilesystemAccessMode;; active: boolean;; provider: string | null }
```

**PermissionInfo**

```text
{ permission: AthenaPermission; enabled: boolean; status: PermissionStatus; osStatus: OSPermissionStatus; capabilityAllowed: boolean; canRequest: boolean; canOpenSettings: boolean; detail: string; appPath?: string }
```

**RememberedScope**

```text
z.infer<typeof rememberedScopeSchema>
```

**RememberedRule**

```text
z.infer<typeof rememberedRuleSchema>
```

**RememberedState**

```text
z.infer<typeof rememberedStateSchema>
```

**RememberedCommand**

```text
z.infer<typeof rememberedCommandSchema>
```

**PermissionSnapshot**

```text
{ permissions: PermissionInfo[];; filesystemAccess?: FilesystemAccessStatus;; remembered?: RememberedState }
```

**PermissionResult**

```text
{ ok: boolean;; snapshot: PermissionSnapshot;; message: string }
```

**filesystemAccessSchema**

```text
"project-only" | "full-read-only" | "full-read-write"
```

**permissionInputSchema**

```text
{ permission: permissionSchema }
```

**permissionPreferenceSchema**

```text
{ permission: permissionSchema, enabled: boolean }
```

**permissionSchema**

```text
"microphone" | "screenCapture" | "applicationDetection" | "desktopAutomation" | "accessibilityControl" | "personalFiles" | "browserAutomation"
```

**permissionSettingsSchema**

```text
{ permission: permissionSchema, operation: "settings" | "reveal-app"? }
```

**rememberedCommandSchema**

```text
{ action: "enable", enabled: boolean }
| { action: "revoke", id: string }
| { action: "revoke-all" }
```

**rememberedRuleSchema**

```text
{ id: string, scope: rememberedScopeSchema, grantedAt: integer, revokedAt: integer? }
```

**rememberedSandboxCommandSchema**

```text
{ tool: "cursor-terminal" | "execute_command" | "run_tests" | "run_lint" | "run_typecheck" | "run_format_check", manager: "npm" | "pnpm" | "yarn", executable: string, executableIdentity: string, args: Array<string>, packageHash: string, sandbox: "project-offline-no-source-or-dependency-writes-v1" }
```

**rememberedScopeSchema**

```text
{ operation: "sandbox_check_command" | "create_file" | "write_file" | "edit_file" | "apply_patch" | "create_directory" | "cursor_read" | "open_application" | "focus_application" | "open_url", project: string, projectIdentity: string?, resources: Array<string>, command: rememberedSandboxCommandSchema? }
```

**rememberedStateSchema**

```text
{ enabled: boolean, rules: Array<rememberedRuleSchema> }
```

### projectEditor

**ProjectEditorCommand**

```text
z.infer<typeof projectEditorCommandSchema>
```

**ProjectEditorResult**

```text
{ ok: boolean;; available?: boolean;; message?: string }
```

**projectEditorCommandSchema**

```text
{ action: "status" }
| { action: "open", sessionId: string, workspaceId: string }
```

### projectGit

**ProjectGitCommand**

```text
z.infer<typeof projectGitCommandSchema>
```

**ProjectGitState**

```text
{ repository: boolean; root?: string; branch?: string; detached?: string; head: string; branches: string[]; changedFiles?: number; error?: string; mutationBlocked?: string }
```

**ProjectGitResult**

```text
{ ok: boolean;; state?: ProjectGitState;; message?: string }
```

**ProjectGitEvent**

```text
{ subscriptionId: string }
```

**projectGitCommandSchema**

```text
{ sessionId: string, workspaceId: string, action: "status" }
| { sessionId: string, workspaceId: string, action: "watch", subscriptionId: string }
| { sessionId: string, workspaceId: string, action: "unwatch", subscriptionId: string }
| { sessionId: string, workspaceId: string, action: "switch" | "create", branch: string, expectedHead: string }
```

### providerUsage

**UsageProvider**

```text
z.infer<typeof usageProviderSchema>
```

**UsagePeriod**

```text
z.infer<typeof usagePeriodSchema>
```

**UsageRecord**

```text
z.infer<typeof usageRecordSchema>
```

**RequestUsage**

```text
Omit<UsageRecord, 'provider' | 'accountId'>
```

**UsageSink**

```text
(record: RequestUsage) => void
```

**UsageQuery**

```text
z.infer<typeof usageQuerySchema>
```

**UsageCommand**

```text
z.input<typeof usageCommandSchema>
```

**OrganizationUsageSnapshot**

```text
{ metrics: UsageMetric[];; start: number;; end: number;; refreshedAt: number;; scope: string;; error?: string;; stale?: boolean;; billing?: OpenAIBillingSnapshot }
```

**ProviderUsageResult**

```text
{ local: LocalUsageSnapshot;; adminConfigured: boolean;; organization?: OrganizationUsageSnapshot;; organizationError?: string }
```

**UsageTotals**

```text
{ requests: number;; completed: number;; failed: number;; interrupted: number;; pending: number;; unknownStatus: number;; unknownUsage: number; receipts: number;; inputTokens: number;; cachedInputTokens: number;; outputTokens: number;; reasoningTokens: number;; totalTokens: number }
```

**LocalUsageSnapshot**

```text
{ provider: UsageProvider;; accountId: string;; period: UsagePeriod;; start: number;; end: number;; refreshedAt: number;; lastReceiptAt: number | null; totals: UsageTotals;; models: Array<{ model: string; totals: UsageTotals }>; days: Array<{ day: string; totals: UsageTotals }>;; conversations: Array<{ conversationId: string; totals: UsageTotals }>; accounts: string[];; error?: string }
```

**usageCommandSchema**

```text
{ action: "snapshot", query: usageQuerySchema }
| { action: "configure-admin", key: string, projectId: string = "" }
| { action: "remove-admin" }
```

**usagePeriodSchema**

```text
"day" | "week" | "month" | "all"
```

**usageProviderSchema**

```text
"chatgpt-subscription" | "openai-api"
```

**usageQuerySchema**

```text
{ provider: usageProviderSchema, accountId: string?, period: usagePeriodSchema = "month", conversationId: string?, refresh: boolean = false }
```

**usageRecordSchema**

```text
{ id: string, provider: usageProviderSchema, accountId: string, model: string, conversationId: string, executionId: string, responseId: string or null, timestamp: number, updatedAt: number, status: "pending" | "completed" | "failed" | "incomplete" | "cancelled" | "interrupted" | "unknown", source: "openai-response" | "legacy-conversation", requestCount: integer, inputTokens: number or null, cachedInputTokens: number or null, outputTokens: number or null, reasoningTokens: number or null, totalTokens: number or null, realtimeUsage: realtimeUsageSchema?, estimatedUSD: number? }
```

### realtimeVoice

**RealtimeUsage**

```text
z.infer<typeof realtimeUsageSchema>
```

**RealtimeCall**

```text
z.infer<typeof realtimeCallSchema>
```

**ToolReceipt**

```text
{output:string;image?:string;timing?:{captureMs?:number;functionToInputMs?:number;inputAndVerificationMs?:number}}
```

**realtimeCallSchema**

```text
{ name: string, arguments: Map<string, unknown>, callId: string, utterance: string, turn: string }
```

**realtimePreferences**

```text
{ voice: "marin" | "cedar" | "alloy" | "ash" | "ballad" | "coral" | "echo" | "sage" | "shimmer" | "verse" = "marin", effort: "minimal" | "low" | "medium" | "high" = "low", interactive: boolean = true, screen: boolean = true, annotations: boolean = true, adaptive: boolean = true, captureIntervalMs: integer = 3000, deduplicate: boolean = true, fallbackEngine: "live" | "local" = "live" }
```

**realtimeUsageSchema**

```text
{ transcription: boolean?, durationSeconds: number?, input_token_details: { text_tokens: integer?, audio_tokens: integer?, image_tokens: integer?, cached_tokens_details: { text_tokens: integer?, audio_tokens: integer?, image_tokens: integer? }? }, output_token_details: { text_tokens: integer?, audio_tokens: integer?, image_tokens: integer? }, input_tokens: integer?, output_tokens: integer? }
```

### searchOutcome

**SearchStatus**

```text
z.infer<typeof searchStatusSchema>
```

**SearchAttempt**

```text
z.infer<typeof searchAttemptSchema>
```

**searchAttemptSchema**

```text
{ queryId: string, provider: string, category: "general" | "news", status: searchStatusSchema, at: number }
```

**searchStatusSchema**

```text
"success" | "empty" | "engine-unavailable" | "upstream-failure" | "http-error" | "timeout" | "invalid-response" | "disconnected" | "json-disabled" | "unavailable" | "retry-limit" | "local-intent"
```

### settings

**Settings**

```text
Retained preference tree in 11; patch accepts only known, surface-authorized fields.
```

**SettingsPatch**

```text
Retained preference tree in 11; patch accepts only known, surface-authorized fields.
```

**pointSchema**

```text
{ x: number, y: number }
```

**settingsPatchSchema**

```text
Retained preference tree in 11; patch accepts only known, surface-authorized fields.
```

**settingsSchema**

```text
Retained preference tree in 11; patch accepts only known, surface-authorized fields.
```

### slashCommands

**SlashSource**

```text
z.infer<typeof slashSourceSchema>
```

**SlashCommandMeta**

```text
z.infer<typeof slashCommandMetaSchema>
```

**SlashCommandDefinition**

```text
{ id: string; name: string; description: string; source: SlashSource; sourceFile?: string; scope: 'built-in' | 'project' | 'global'; argumentHint?: string; skillPath?: string; execution: 'built-in' | 'prompt'; provider?: 'athena' | 'claude' | 'codex'; kind?: 'command' | 'skill'; contentHash?: string; compatibility?: 'athena-tools' | 'native-only'; limitation?: string }
```

**SlashCommandCatalog**

```text
{ commands: SlashCommandDefinition[];; globalEnabled: boolean;; message?: string }
```

**SlashResolution**

```text
{ parsed: { name: string; arguments: string };
matches: SlashCommandDefinition[]; status: 'resolved' | 'ambiguous' | 'unknown' }
```

**slashCatalogRequestSchema**

```text
{ action: "list" | "authorize-global" | "revoke-global", sessionId: string, surface: "conversation" | "companion"? }
```

**slashCommandMetaSchema**

```text
{ id: string, name: string, source: slashSourceSchema, arguments: string }
```

**slashSourceSchema**

```text
"Athena Built-in" | "Claude Project" | "Claude Global" | "Codex Project" | "Codex Global" | "Installed Skill"
```

### speech

**SpeechVoice**

```text
z.infer<typeof speechVoiceSchema>
```

**SpeechIdentity**

```text
z.infer<typeof speechIdentitySchema>
```

**SpeechStart**

```text
z.infer<typeof speechStartSchema>
```

**SpeechStop**

```text
z.infer<typeof speechStopSchema>
```

**SpeechPart**

```text
z.infer<typeof speechPartSchema>
```

**SpeechAudioResult**

```text
{ ok: boolean;; message?: string;; bytes?: Uint8Array;; mimeType?: 'audio/mpeg' | 'audio/wav';; index?: number;; count?: number;; waiting?: boolean;; done?: boolean;; sampleId?: string }
```

**SpeechStatus**

```text
{ ownership?: AIOwnership;; phase: 'idle' | 'generating' | 'playing';; sessionId?: string;; messageId?: string;; index?: number;; count?: number;; message?: string;; announcement?: boolean;; offered?: boolean }
```

**speechIdentitySchema**

```text
{ sessionId: string, messageId: string }
```

**speechPartSchema**

```text
{ sessionId: string, messageId: string, index: integer }
```

**speechStartSchema**

```text
{ sessionId: string, messageId: string, replay: boolean? }
```

**speechStopSchema**

```text
{ sessionId: string, messageId: string, playerOnly: boolean? }
```

**speechVoiceSchema**

```text
"alloy" | "ash" | "ballad" | "coral" | "echo" | "fable" | "nova" | "onyx" | "sage" | "shimmer" | "verse" | "marin" | "cedar"
```

### startup

**StartupStage**

```text
'intro' | 'waiting' | 'exiting'
```

**StartupPresentation**

```text
{ stage: StartupStage;; durationMs: number;; startedAt: number }
```

### streamDiagnostics

**StreamFailureKind**

```text
z.infer<typeof streamFailureKindSchema>
```

**StreamPhase**

```text
z.infer<typeof streamPhaseSchema>
```

**StreamDiagnostic**

```text
z.infer<typeof streamDiagnosticSchema>
```

**streamDiagnosticSchema**

```text
{ provider: string, model: string, executionId: string?, correlationId: string, requestId: string?, round: integer, stage: "request" | "response_stream" | "tool_execution" | "context_compaction", kind: streamFailureKindSchema, durationMs: number, timeToFirstEventMs: number?, sinceLastEventMs: number?, configuredTimeoutMs: number?, conversationId: string?, reasoningEffort: string?, agentMode: string?, exceptionName: string?, causeCode: string?, lastEventType: string?, lastEventAt: number?, httpStatus: integer?, providerCode: string?, providerParam: string?, responseId: string?, responseModel: string?, responseStatus: string?, failureEventType: "response.failed" | "error" | "sdk_stream_error"?, accountId: string?, registrationRef: string?, modelSource: "conversation" | "account-default"?, workspace: "registration-bound-not-disclosed"?, quota: "unknown"?, abortReason: "none" | "user" | "task_deadline" | "stream_inactivity" | "connection_timeout" | "request_initialization_timeout" | "first_event_timeout" = "none", contextTokens: number?, contextWindow: number?, completedTools: integer, fileChanges: integer, recoveryAttempt: integer, willRetry: boolean }
```

**streamFailureKindSchema**

```text
"connection_interrupted" | "connection_reset" | "unexpected_eof" | "malformed_stream" | "connection_timeout" | "request_initialization_timeout" | "first_event_timeout" | "request_timeout" | "stream_inactivity" | "task_deadline" | "authentication_expired" | "quota_exhausted" | "provider_unavailable" | "rate_limited" | "context_exceeded" | "user_cancelled" | "tool_failed" | "provider_failed" | "unknown"
```

**streamPhaseSchema**

```text
"preparing" | "connecting" | "waiting-model" | "streaming" | "running-tools" | "waiting-approval" | "waiting-subagents" | "recovering" | "cancelling" | "disconnected" | "paused"
```

### subagentContext

**ModelContextLimits**

```text
{ contextWindow?: number; maxOutputTokens?: number; runtimeContextWindow?: number; maxRequestBytes?: number; source: 'documented' | 'reported' | 'configured' | 'fallback' }
```

### subagents

**SubagentSettings**

```text
z.infer<typeof subagentSettingsSchema>
```

**SubagentRequest**

```text
z.infer<typeof subagentRequestSchema>
```

**SubagentResult**

```text
z.infer<typeof subagentResultSchema>
```

**SubagentResultDiagnostics**

```text
z.infer<typeof subagentResultDiagnosticsSchema>
```

**SubagentRequirement**

```text
z.infer<typeof subagentRequirementSchema>
```

**SubagentBudget**

```text
z.infer<typeof subagentBudgetSchema>
```

**SubagentExecutionBudget**

```text
z.infer<typeof subagentExecutionBudgetSchema>
```

**SubagentRun**

```text
z.infer<typeof subagentRunSchema>
```

**subagentBudgetSchema**

```text
{ version: 2, configuredTokens: number, requestedTokens: number or null, effectiveTokens: number, configuredContext: number, requestedContext: number or null, effectiveContext: number, modelContext: number or null, modelMaxOutput: number or null, modelLimitsVerified: boolean, outputLimitEnforced: boolean, contextSafetyMargin: number?, contextLimitReason: string?, measuredInput: number, measuredOutput: number, estimatedInput: number, estimatedOutput: number, reasoningTokens: number, legacyEstimate: boolean, reservedInput: number, reservedOutput: number, consumedTokens: number, remainingTokens: number, availableTokens: number, settledRequests: integer, unknownRequests: integer, lastRequest: { inputTokens: number, outputTokens: number, requiredTokens: number, remainingBefore: number, inputEstimated: boolean }?, termination: { code: "total_tokens" | "context" | "iterations" | "tools" | "timeout" | "cancelled" | "provider_or_tool" | "output_limit" | "incomplete_review", message: string }? }
```

**subagentExecutionBudgetSchema**

```text
{ configuredIterations: integer, requestedIterations: integer or null, effectiveIterations: integer, configuredToolCalls: integer, requestedToolCalls: integer or null, effectiveToolCalls: integer, remainingIterations: integer, remainingToolCalls: integer, deferredToolCalls: integer = 0, repeatedResults: integer = 0, noProgressCalls: integer = 0, finalization: { reason: "tools" | "iterations" | "batch_limit" | "no_progress", message: string }?, lastBatch: { requested: integer, executed: integer, deferred: integer }? }
```

**subagentRequestSchema**

```text
{ taskKey: string, role: string, task: string, criteria: string, mode: "cold_read" | "scoped" | "shared" = "cold_read", files: Array<string>, toolScopes: Array<subagentScopeSchema> (defaults per fields), model: string?, effort: "inherit" | "auto" | "none" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max"?, maxIterations: integer?, maxToolCalls: integer?, timeoutMinutes: number?, contextTokens: integer?, tokenBudget: integer?, spendLimitUsd: number?, contextSummary: string?, messageIds: Array<string>?, required: boolean = false, gateId: string?, parallelGroup: string? }
```

**subagentRequirementSchema**

```text
{ id: string, required: boolean = true, mode: "cold_read" | "scoped" | "shared" = "cold_read", role: string, task: string?, criteria: string?, files: Array<string>?, toolScopes: Array<subagentScopeSchema>?, model: string?, effort: "inherit" | "auto" | "none" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max"?, maxIterations: integer?, maxToolCalls: integer?, timeoutMinutes: number?, parallelGroup: string?, expectedResultSchema: "athena-review-v1" = "athena-review-v1" }
```

**subagentResultDiagnosticsSchema**

```text
{ validationErrors: Array<string> (defaults per fields), missingFields: Array<string> (defaults per fields), candidateCount: integer = 0, terminationReason: string }
```

**subagentResultSchema**

```text
{ status: "completed" | "blocked", assessment: "PASS" | "FAIL" | "INCOMPLETE"?, summary: string, findings: Array<{ severity: "info" | "warning" | "error", description: string, evidence: Array<string> }>, blockers: Array<string>, evidence: Array<string>, filesReviewed: Array<string>, checksPerformed: Array<string>, limitations: Array<string>, nextActions: Array<string> }
```

**subagentRunSchema**

```text
{ id: string, parentExecutionId: string, conversationId: string, projectId: string, taskId: string, request: subagentRequestSchema, status: "queued" | "running" | "completed" | "blocked" | "failed" | "cancelled" | "interrupted", model: string or null, effort: "auto" | "none" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max", accountId: string or null, accountRoute: accountRouteSchema?, settingsSnapshot: subagentSettingsSchema?, startedAt: number, finishedAt: number?, attempts: integer, elapsedMs: number = 0, iterations: integer, toolCalls: integer, inputTokens: number, outputTokens: number, estimatedCostUsd: number or null, budget: subagentBudgetSchema?, executionBudget: subagentExecutionBudgetSchema?, progress: string?, error: string?, result: subagentResultSchema?, streamPhase: streamPhaseSchema?, streamDiagnostics: Array<streamDiagnosticSchema>?, rawResponse: string?, resultDiagnostics: subagentResultDiagnosticsSchema?, observations: Array<{ tool: string, input: string, output: string }> (defaults per fields), fileVersions: Map<string, string> (defaults per fields), selectedContext: string = "", readCoverage: Map<string, { version: string, total: integer, ranges: Array<tuple> }> (defaults per fields), reviewAccepted: boolean = false, reconciliation: string? }
```

**subagentScopeSchema**

```text
"filesystem-read" | "search" | "filesystem-write" | "terminal" | "git-read" | "git-write" | "browser" | "local-network"
```

**subagentSettingsSchema**

```text
{ enabled: boolean = true, maxConcurrent: integer = 2, defaultModel: string or null = null, defaultEffort: "inherit" | "auto" | "none" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max" = "inherit", coldReadModel: string or null = null, coldReadEffort: "inherit" | "auto" | "none" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max" = "inherit", defaultSelection: modelSelectionSchema or null?, coldReadSelection: modelSelectionSchema or null?, contextSafetyMargin: number?, maxIterations: integer = 24, maxToolCalls: integer = 40, timeoutMinutes: number = 10, contextTokens: integer = 24000, tokenBudget: integer = 250000, parallelReadOnly: boolean = true, requireWriteApproval: boolean = true }
```

### thirdPartyInference

**InferenceConnection**

```text
z.infer<typeof inferenceConnectionSchema>
```

**InferenceModel**

```text
z.infer<typeof inferenceModelSchema>
```

**InferenceProvider**

```text
z.infer<typeof inferenceProviderSchema>
```

**InferenceProtocol**

```text
z.infer<typeof inferenceProtocolSchema>
```

**InferenceAuth**

```text
z.infer<typeof inferenceAuthSchema>
```

**InferenceCommand**

```text
z.infer<typeof inferenceCommandSchema>
```

**InferenceResult**

```text
{ ok:boolean;; message:string;; connections:InferenceConnection[];; activeConnectionId:string|null;; export?:unknown }
```

**inferenceAuthSchema**

```text
"api-key" | "bearer" | "x-api-key" | "aws-default" | "aws-static" | "google-adc" | "azure-key" | "azure-identity"
```

**inferenceCapabilitiesSchema**

```text
{ contextWindow: integer?, maxOutputTokens: integer?, inputTokens: boolean?, imageInput: boolean?, toolCalling: boolean?, streamingToolCalling: boolean?, parallelToolCalling: boolean?, streaming: boolean?, usageMetadata: boolean?, sampling: boolean?, reasoning: boolean?, reasoningEfforts: Array<effortSchema>?, reasoningDefault: effortSchema?, reasoningParameterPath: string?, reasoningValueMap: Map<effortSchema, string | integer>?, thinkingMode: "adaptive" | "enabled" | "disabled"?, thinkingBudget: integer?, reasoningRequired: boolean?, structuredOutput: boolean?, promptCaching: boolean?, functionCalling: boolean? }
```

**inferenceCommandSchema**

```text
{ action: "list" }
| { action: "save", connection: inferenceConnectionInputSchema }
| { action: "delete", id: string }
| { action: "duplicate", id: string }
| { action: "test", id: string, model: modelIdSchema? }
| { action: "discover", id: string }
| { action: "select-default", id: string }
| { action: "set-enabled", id: string, enabled: boolean }
| { action: "add-model", id: string, model: inferenceModelSchema }
| { action: "remove-credential", id: string }
| { action: "export" }
| { action: "import", config: unknown }
```

**inferenceConnectionInputSchema**

```text
{ id: string?, version: 1 = 1, name: string, provider: inferenceProviderSchema, protocol: inferenceProtocolSchema, enabled: boolean = true, isDefault: boolean = false, baseUrl: string?, resourceUrl: string?, deployment: string?, region: string?, projectId: string?, accountId: string?, apiVersion: string?, auth: inferenceAuthSchema, models: Array<inferenceModelSchema> (defaults per fields), defaultModel: modelIdSchema or null = null, allowPrivateNetwork: boolean = false, generation: { temperature: number?, topP: number?, maxOutputTokens: integer?, timeoutSeconds: integer = 120, streaming: boolean = true } (defaults per fields), credentials: inferenceSecretInputSchema?, customHeaders: Array<inferenceHeaderSchema>? }
```

**inferenceConnectionSchema**

```text
{ toolChecks: Array<{ model: modelIdSchema, streaming: boolean }>?, id: string, version: 1 = 1, name: string, provider: inferenceProviderSchema, protocol: inferenceProtocolSchema, enabled: boolean = true, isDefault: boolean = false, baseUrl: string?, resourceUrl: string?, deployment: string?, region: string?, projectId: string?, accountId: string?, apiVersion: string?, auth: inferenceAuthSchema, credentialConfigured: boolean = false, customHeaders: Array<{ name: string, hasValue: boolean }> (defaults per fields), models: Array<inferenceModelSchema> (defaults per fields), defaultModel: modelIdSchema or null = null, status: "not-tested" | "connected" | "payment-required" | "authentication-failed" | "endpoint-invalid" | "discovery-unavailable" | "model-unavailable" | "provider-error" | "network-error" | "timeout" = "not-tested", statusMessage: string = "Not tested.", lastTestedAt: number or null = null, lastSuccessfulTestAt: number or null = null, lastDiscoveryAt: number or null = null, lastReasoning: { model: modelIdSchema, requested: effortSchema, effective: effortSchema or null, observedAt: number }?, usage: { requests: integer = 0, inputTokens: number = 0, cachedInputTokens: number = 0, outputTokens: number = 0, reasoningTokens: number = 0, source: "provider-reported" | "unavailable" = "unavailable" } (defaults per fields), allowPrivateNetwork: boolean = false, generation: { temperature: number?, topP: number?, maxOutputTokens: integer?, timeoutSeconds: integer = 120, streaming: boolean = true } (defaults per fields), createdAt: number, updatedAt: number }
```

**inferenceHeaderSchema**

```text
{ name: string, value: string, sensitive: boolean = true }
```

**inferenceModelSchema**

```text
{ id: modelIdSchema, displayName: string?, enabled: boolean = true, source: "provider" | "manual" = "provider", reportedCapabilities: inferenceCapabilitiesSchema?, configuredCapabilities: inferenceCapabilitiesSchema? }
```

**inferenceProtocolSchema**

```text
"anthropic-messages" | "openai-chat-completions" | "openai-responses" | "gemini-native" | "bedrock-converse" | "azure-foundry-chat"
```

**inferenceProviderSchema**

```text
"anthropic-compatible" | "openai-compatible" | "custom" | "anthropic" | "openai" | "gemini" | "bedrock" | "bedrock-mantle" | "vertex" | "foundry"
```

**inferenceSecretInputSchema**

```text
{ apiKey: string?, bearerToken: string?, accessKeyId: string?, secretAccessKey: string?, sessionToken: string?, customHeaders: Array<inferenceHeaderSchema>? }
```

### unifiedAccounts

**AccountProvider**

```text
z.infer<typeof accountProviderSchema>
```

**AccountRoute**

```text
z.infer<typeof accountRouteSchema>
```

**AccountModel**

```text
{ contextLimits?: ModelContextLimits;; id: string;; label: string;; aliases?: string[];; efforts?: ReasoningEffort[];; effortDefault?: ReasoningEffort;; effortModelIds?: Partial<Record<ReasoningEffort, string>>;; fastModelIds?: Partial<Record<ReasoningEffort, { enabled: string; disabled: string }>>;; capabilities?: string[];; available: boolean }
```

**ConnectedAccount**

```text
{ antigravityAccessModes?: AgentMode[];; route: AccountRoute;; name: string;; plan?: string;; identity?: string;; enabled: boolean;; state: 'checking' | 'connected' | 'limited' | 'disconnected' | 'expired' | 'unavailable';; message?: string;; lastVerifiedAt?: number | null;; models: AccountModel[];; legacyCodexRoute?: boolean;; modelCatalog?: 'verified' | 'stale' | 'unavailable' }
```

**UnifiedAccountCatalog**

```text
{ accounts: ConnectedAccount[];; refreshedAt: number;; incomplete?: boolean }
```

**ModelSelection**

```text
z.infer<typeof modelSelectionSchema>
```

**ExecutionProvider**

```text
accountProviderSchema or "unconfigured"
```

**accountProviderSchema**

```text
"subscription" | "cursor" | "copilot" | "antigravity" | "cloud" | "claude-api" | "third-party"
```

**accountRouteSchema**

```text
{ provider: accountProviderSchema, accountId: string }
```

**executionProviderSchema**

```text
accountProviderSchema or "unconfigured"
```

**modelSelectionSchema**

```text
{ provider: accountProviderSchema, accountId: string, model: string }
```

### usage

**UsageAvailability**

```text
'available' | 'partial' | 'unavailable' | 'authentication-required' | 'permission-required' | 'no-usage' | 'local-available' | 'not-exposed'
```

**UsageMetricKind**

```text
'tokens' | 'requests' | 'credits' | 'currency' | 'duration' | 'count'
```

**UsageMetric**

```text
{ id: string; label: string; value: number; unit: UsageMetricKind | string; detail?: string; period?: string }
```

**UsageQuota**

```text
{ id: string; label: string; remainingPercentage: number | null; usedLabel?: string; resetAt?: string | null; detail?: string }
```

**UsageQuotaGroup**

```text
{ id: string; label: string; description?: string; quotas: UsageQuota[] }
```

**UsageDashboardData**

```text
{ provider: string; title?: string; account: string; usageType: string; availability: UsageAvailability; source: string; refreshedAt?: number | null; stale?: boolean; error?: string | null; explanation?: string; metrics?: UsageMetric[]; quotaGroups?: UsageQuotaGroup[]; officialUrl?: string; officialLabel?: string; notices?: Array<{ id: string; label: string; value: string }> }
```

### voice

**VoiceIdentity**

```text
z.infer<typeof voiceIdentitySchema>
```

**VoiceClip**

```text
z.infer<typeof voiceClipSchema>
```

**VoicePhase**

```text
'idle' | 'preparing' | 'listening' | 'transcribing'
```

**VoiceSnapshot**

```text
{ phase: VoicePhase;; id?: string;; sessionId?: string;; message?: string }
```

**VoiceResult**

```text
{ ok: boolean;; message?: string;; transcript?: string }
```

**voiceClipSchema**

```text
{ id: string, sessionId: string, mimeType: "audio/webm" | "audio/webm;codecs=opus" | "audio/mp4" | "audio/wav", bytes: validated native value }
```

**voiceIdentitySchema**

```text
{ id: string, sessionId: string }
```

### voiceBrowser

**VoiceBrowserAction**

```text
z.infer<typeof voiceBrowserActionSchema>
```

**voiceBrowserActionSchema**

```text
{ action: "window", operation: "new-tab" | "new-window" | "current" | "navigate" | "other-display", browser: "chrome" | "edge" | "safari" | "firefox"?, url: webURLSchema? }
| { action: "open", url: webURLSchema }
| { action: "tabs" | "inspect" | "read" | "back" | "forward" | "first-video" | "close-tab" | "other-tab" | "click-observed" }
| { action: "video-result", index: integer }
| { action: "select", query: string }
| { action: "media", operation: "play" | "pause" | "seek" | "volume" | "fullscreen" | "exit-fullscreen", value: number? }
| { action: "choose", label: string, option: string }
| { action: "upload" | "download", label: string }
| { action: "click", label: string }
| { action: "type", label: string, text: string }
| { action: "submit-search", label: string, text: string }
| { action: "scroll", direction: "up" | "down" }
```

### webAccess

**WebAccessSettings**

```text
z.infer<typeof webAccessSettingsSchema>
```

**WebSearchStatus**

```text
{ hasKey: boolean; provider: 'Brave Search API' | 'OpenAI built-in web search' | 'Local SearXNG'; local?: LocalSearchStatus; active: boolean; model: string | null; availableModels: string[]; validated: boolean; strictOffline: boolean; note: string }
```

**LocalSearchStatus**

```text
{ state: 'running' | 'starting' | 'stopped' | 'error';; message: string;; version?: string }
```

**WebSearchTestResult**

```text
{ ok: boolean; message: string; resultCount?: number; model?: string }
```

**WebCitation**

```text
{ title: string; url: string; source: string; publicationDate?: string; retrievedAt: string }
```

**webAccessSettingsSchema**

```text
{ systemInformationEnabled: boolean = true, webSearchEnabled: boolean = false, automaticSearch: boolean = true, searchProvider: "searxng" | "brave" | "openai-built-in" = "searxng", automaticStartup: boolean = true, openAIModel: modelIdSchema or null = null, maxResults: integer = 5, timeoutSeconds: integer = 10, openAIResponseTimeoutSeconds: integer = 45, timezone: string = "local", timeFormat: "12h" | "24h" = "12h" }
```
