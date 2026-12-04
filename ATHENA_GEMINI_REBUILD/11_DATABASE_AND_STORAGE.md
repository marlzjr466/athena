# Storage and migration

No SQL database, ORM or SQL migration chain is used for the primary desktop library. The source uses versioned JSON, append-only transcript records, filesystem blobs, OS credential storage and provider-owned session identities. Preserve logical schemas and restart behavior. A future storage change requires a migration design and intact fixture data in the new app’s own namespace.

| Store | Records and lifecycle |
| --- | --- |
| settings.json | Version 1, defaults + validated patch. Existing settings restore/migrate legacy fields. Main writes a temporary file then renames. A read failure currently logs a code and returns defaults. Preserve damaged bytes before saving defaults in the rebuild. |
| permissions.json | v1/v2 restore, v2 enabled capability map, filesystem access and remembered grants; 0700 directory, 0600 temporary file on POSIX. Invalid grant data yields no authorization. Serialize concurrent updates. |
| conversations.json | v1 library of 1–500 sessions, active UUID. Up to 10,000 stored messages/session, each with UUID, role, content ≤48,000, status, timestamp, optional execution, request/native IDs, pending interaction, artifacts, attachments and source references. |
| Session | UUID, title ≤120, created/updated, model/account/effort/access config, native Codex/ACP mappings, draft, attachments, up to eight workspace refs, checkpoint and unread outcome. Workspace refs carry ID, name and optional fingerprint. New chat resets full-access grant and media edit context. |
| Drafts and blobs | Draft limit up to 1,000,000 characters; ordinary sent text up to 12,000. Attachments store ID, MIME, kind, bytes, text length, origin, status and private storage key. Explicitly authorize file previews/downloads. Resolve artifact URLs by owner and opaque ID. |
| Native sessions | Separate Athena conversation IDs, provider account/model and native thread/session ID. Store continuation references, prior Codex threads and metadata. Never replay edits solely to rebuild a transcript. |
| Workspace and changes | workspace-grants.json plus private change records, content hashes/backups, project command grants, temporary browser state, per-conversation server handles and workflow plan records. Display project names can change independently from canonical roots. |
| Provider metadata | third-party-inference/connections.json, CLI status caches, organization-usage-cache.json and provider-usage.json. Store configuration and reported capabilities separately from vault secrets. Scope identity and timestamps on every usage sample. |
| Voice and automation | Account-hashed voice-history files encrypted when persistent, live-voice-usage.json, voice profiles/cache, audit.json and application-automation.json journal. Recover uncertain remote leases explicitly. Transcripts, screen pixels and raw prompts cannot go into general diagnostic logs. |
| Media | Private artifact bytes and previews, job metadata and media-spending/reservations.json. Verify parent ownership, remote route/account and authorization before resuming paid jobs. |
| Meetings | meetings/<uuid>/session.json excludes segments. transcript.jsonl appends by segment ID; load deduplicates then sorts by start. Audio/screens are optional. panel.json is separate state. Damaged journal tail can be archived and truncated; interior corruption is surfaced. |
| Credentials | Main-only macOS Keychain/Windows Credential Manager or supported CLI credential owner. API keys, refresh and access tokens, secret headers and admin credentials never enter settings, website builds or renderer snapshots. |

## Restart and migration contract

Start the new app with a clean profile. Migration fixtures model earlier **new-app** data. Do not enumerate, open, copy, migrate or delete original user data. On startup validate version and size, apply defaults for new fields and write only after successful parsing. Archive corrupted bytes privately before repair. A saved streaming response becomes stopped, pending approval cancels, unfinished child work becomes interrupted and an expired authorization can enter waiting-auth. A saved recording becomes interrupted and pending transcription becomes retryable. Remote media and voice receipts require a reconciliation step.

Use transactional or serialized writes per owner, atomic replace on the same filesystem and bounded journal recovery. Add tests for process loss before rename, truncated final records, damaged middle records, duplicate events, two concurrent writers and independent profiles. Use synthetic data only. See 12 for typed public records; credential slots accept values on write and expose only presence/status on read.

## Initial preference tree for the independent profile

The source settings were projected to the retained domains. The procedural default, shortcuts and executor choice incorporate the coexistence decisions. Keep account/vault references empty on first launch. The nested keys below are configuration, with no user data.

```json
{
  "applicationAutomation": {
    "engine": "codex",
    "fallback": true,
    "environment": "local",
    "model": "gpt-6.2-sol",
    "persist": true,
    "monthlyRequests": 60,
    "monthlyEstimateUSD": null,
    "maxSteps": 8
  },
  "computerUse": {
    "enabled": true,
    "voice": true,
    "handsFreeBrowserSearches": false,
    "approvalMode": "trusted-session",
    "realtimeAutoShare": [],
    "authorizationMinutes": 15,
    "trustedRoutineApps": [],
    "planner": "selected",
    "browser": "playwright",
    "applicationAwareness": true,
    "reuseBrowserWindows": true,
    "visibleCursor": true,
    "highlightTargets": true,
    "smoothCursor": true,
    "clickRipple": true,
    "pauseOnConflict": true,
    "animationSpeed": 1,
    "browserDebugPort": 0,
    "vision": false,
    "input": true,
    "clipboard": false,
    "trustedInstalled": [],
    "authorizedApplications": [],
    "blockedApps": []
  },
  "liveVoice": {
    "engine": "realtime",
    "realtime": {
      "voice": "marin",
      "effort": "low",
      "interactive": true,
      "screen": true,
      "annotations": true,
      "adaptive": true,
      "captureIntervalMs": 3000,
      "deduplicate": true,
      "fallbackEngine": "live"
    },
    "cloudAllowed": false,
    "fallback": true,
    "fullDuplex": true,
    "voice": "marin",
    "chosen": false,
    "voices": [],
    "design": {
      "name": "Athena Youthful",
      "description": "An original fictional young adult feminine voice, approximately 18–20 years old, with a naturally bright, soft, sweet, and youthful vocal tone. Use a medium-high pitch, smooth vocal texture, gentle resonance, and lively melodic intonation. Sound cheerful, energetic, playful, curious, and approachable. Speak naturally with expressive emotions, spontaneous laughter where appropriate, gentle breaths, and realistic conversational timing. Maintain clear pronunciation in English, Filipino, and Taglish. Avoid robotic delivery, exaggerated squeaking, artificial pitch shifting, and overly formal speech. Sound like a friendly, expressive young adult anime-inspired AI assistant while maintaining realistic human conversational qualities.",
      "profile": "Athena Youthful",
      "traits": [
        4,
        4,
        4,
        4,
        4,
        4,
        3
      ]
    },
    "personality": "You are Athena, a cheerful, warm adult assistant. Match the user’s English, Filipino, or Taglish. Speak briefly and naturally, leave space for interruptions, and use laughter or fillers sparingly.",
    "idleSeconds": 60,
    "maxSeconds": 600,
    "historyDays": 7,
    "monthlyUSD": 80
  },
  "mediaGeneration": {
    "image": {
      "enabled": true,
      "mode": "auto",
      "preferred": "",
      "defaults": {},
      "previews": true,
      "priority": []
    },
    "video": {
      "enabled": true,
      "mode": "auto",
      "preferred": "",
      "defaults": {},
      "previews": true,
      "priority": []
    },
    "fallback": true,
    "confirmPaid": true,
    "paidRoutes": [],
    "monthlyRequests": 30,
    "maxCostUSD": null,
    "monthlyCostUSD": null,
    "localEnabled": true,
    "comfyPort": 8188,
    "workflows": [],
    "custom": []
  },
  "version": 1,
  "aiGeneration": {
    "outputTokens": null,
    "maxOutputContinuations": 3
  },
  "aiContext": {
    "automaticContinuation": true,
    "automaticCompaction": true,
    "contextSafetyMargin": 0.15,
    "modelContextWindows": {},
    "stopOnRepeatedActions": true,
    "stopOnNoProgress": true,
    "taskCheckpoints": true,
    "safeTaskRecovery": true,
    "utilizationThreshold": 0.7,
    "maxToolOutputChars": 8000,
    "maxFileReadChars": 12000,
    "maxSearchResults": 30,
    "maxContinuations": 3,
    "maxAgentIterations": 64,
    "maxToolCalls": 160,
    "noProgressWindow": 10,
    "maxExecutionMinutes": 30,
    "acpInactivityMinutes": 30,
    "acpToolInactivityMinutes": 30,
    "socketConnectionSeconds": 30,
    "responseConnectionSeconds": 60,
    "responseFirstEventSeconds": 180,
    "streamInactivitySeconds": 120,
    "maxStreamRecoveries": 2,
    "allowProjectDeletion": true,
    "allowProjectCommands": true,
    "taskSpendLimitUsd": null,
    "showUsage": true
  },
  "subagents": {
    "enabled": true,
    "maxConcurrent": 2,
    "defaultModel": null,
    "defaultEffort": "inherit",
    "coldReadModel": null,
    "coldReadEffort": "inherit",
    "maxIterations": 24,
    "maxToolCalls": 40,
    "timeoutMinutes": 10,
    "contextTokens": 24000,
    "tokenBudget": 250000,
    "parallelReadOnly": true,
    "requireWriteApproval": true
  },
  "backgroundTasks": {
    "enabled": true,
    "maxConcurrent": 3,
    "notifyComplete": true,
    "notifyFailed": true,
    "badge": true,
    "nativeNotifications": true
  },
  "notificationPreferences": {
    "approvals": true,
    "approvalBadges": true,
    "sound": false,
    "preview": true,
    "suppressDuringDnd": true
  },
  "aiMode": "cloud",
  "thirdPartyConnectionId": null,
  "unifiedAccountEnabled": {},
  "strictOffline": false,
  "webAccess": {
    "systemInformationEnabled": true,
    "webSearchEnabled": false,
    "automaticSearch": true,
    "searchProvider": "searxng",
    "automaticStartup": true,
    "openAIModel": null,
    "maxResults": 5,
    "timeoutSeconds": 10,
    "openAIResponseTimeoutSeconds": 45,
    "timezone": "local",
    "timeFormat": "12h"
  },
  "automationPermissions": {
    "internalNavigation": false,
    "conversationManagement": false,
    "browserAccess": false,
    "desktopApplicationControl": false,
    "fileReading": false,
    "fileModification": false,
    "terminalExecution": false,
    "externalMessageSubmission": false,
    "destructiveOperations": false,
    "projectManagement": false,
    "gitOperations": false,
    "browserInteraction": false,
    "desktopUIInteraction": false,
    "screenObservation": false
  },
  "voiceEnabled": true,
  "localVoice": {
    "engine": "chatterbox-turbo",
    "profileId": "athena-youthful",
    "style": "conversational",
    "expressiveness": 0.65,
    "autoSpeak": true,
    "naturalAcknowledgments": true,
    "speakBeforeActions": true,
    "spokenProgress": true,
    "progressIntervalSeconds": 60,
    "completionAnnouncements": true,
    "allowSpeechInterruption": true
  },
  "voiceAutoSend": false,
  "voiceInteraction": {
    "handsFreeEnabled": false,
    "noiseSuppression": true,
    "noiseSuppressionLevel": "balanced",
    "automaticNoiseCalibration": true,
    "wakeSensitivity": "balanced",
    "wakePhrases": [
      "Athena",
      "Hey Athena",
      "Hi Athena",
      "Hey there Athena",
      "Hello Athena",
      "Okay Athena"
    ],
    "followUpEnabled": true,
    "followUpTimeoutSeconds": 15,
    "vadSensitivity": 0.018,
    "endOfSpeechDelayMs": 450,
    "adaptiveVoiceReasoning": true,
    "aiResponseTimeoutSeconds": 120,
    "allowSpeechInterruption": true,
    "autoVoiceResponse": true
  },
  "showFloatingBubble": true,
  "showFloatingTaskStatus": true,
  "showFloatingProject": true,
  "taskActivityEnabled": true,
  "taskHologramsEnabled": true,
  "taskDetailedHolograms": false,
  "taskAnimationIntensity": 0.65,
  "taskCompletionNotification": true,
  "pauseFloatingWhileWorking": true,
  "audioDevices": {
    "inputDeviceId": "default",
    "outputDeviceId": "default",
    "automaticSwitching": true
  },
  "voiceMuted": false,
  "voiceName": "coral",
  "voiceSpeed": 1,
  "voiceVolume": 0.8,
  "size": 180,
  "avatarVariant": "enhanced",
  "avatarEnergyFX": true,
  "floatingEnabled": true,
  "randomMovement": true,
  "enabledPositions": [
    "top-left",
    "top-right",
    "mid-left",
    "mid-right",
    "bottom-left",
    "bottom-right"
  ],
  "randomActions": true,
  "actionIntervalSeconds": 30,
  "enabledActions": [
    "sitting",
    "slight-jump",
    "wave",
    "turn-around",
    "front-flip",
    "back-flip",
    "small-spin",
    "look-around",
    "stretch",
    "hover-bounce",
    "bow",
    "happy-pose"
  ],
  "wanderIntervalSeconds": 30,
  "pinned": false,
  "alwaysOnTop": true,
  "hoverAnimation": true,
  "movementFrequency": "normal",
  "movementSpeed": 1,
  "resumeDelay": 30,
  "edgePadding": 24,
  "monitorMode": "current",
  "selectedDisplay": null,
  "crossMonitor": false,
  "position": null,
  "glowIntensity": 1,
  "particleIntensity": 0.5,
  "animationIntensity": 0.65,
  "renderQuality": "balanced",
  "uiScale": 1,
  "launchAtLogin": false,
  "startHidden": false,
  "minimizeToTray": true,
  "reduceOnBattery": true,
  "doNotDisturb": false,
  "reducedMotion": false,
  "shortcutOpen": "unbound until available",
  "shortcutToggle": "unbound until available"
}
```

## Data limits and ownership

Historical on-disk libraries support up to 500 sessions and 10,000 stored messages per session; bounded UI/history views can show fewer. A generated artifact is limited to 100 MiB in the source service. Attachment bytes are keyed by owning session and attachment ID. Private blobs, edit backups, native session pointers and recoverable job metadata have distinct lifetimes. Ensure grants are revoked when the last project reference disappears, and verify app-level project removal never deletes the underlying directory.
