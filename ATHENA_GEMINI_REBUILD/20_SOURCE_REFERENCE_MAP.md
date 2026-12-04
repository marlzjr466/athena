# Source reference map and audit ledger

**Evidence cutoff: 2026-11-30 00:23:28 Asia/Manila.** Base commit `4e5403e`, branch `main`, plus 112 modified tracked files and 34 untracked files. The frozen source inventory contains **1,183 files**. SHA-256 of the sorted UTF-8 relative path, NUL and 32-byte content hash for each file is `0872a5a67a3997eb349ece878b7c00ed7e17c470eab09a298912044c5b7f6c48`. This identifies the evidence even if the original working tree changes again.

The audit enumerated Git-tracked files plus nonignored untracked files, read local source and configuration, extracted typed contracts, declarations, native helpers, routes, tests and dependency relationships, and traced selected features through UI → preload → main → host/transport. Main control flow and historical evidence were reviewed separately. Isolated test, typecheck and build results appear in 15. Markdown plans, browser demos, generated protocol definitions and sample screenshots are not proof that a live integration works.

## Directory coverage and limits


| Root | Files | Role |
| --- | --- | --- |
| electron | 349 | Main process, native helpers, services, preload and generated Codex protocol |
| tests | 341 | Unit, component, integration, opt-in live, desktop tests and fixtures |
| src | 182 | Renderer, scene, CSS and assets |
| web | 80 | Independent Next.js showcase, tests, lockfile, references and assets |
| shared | 75 | Types, schemas, protocol names, state policies and settings |
| docs | 73 | Historical specifications, audits, reports and older design PDF |
| artifacts | 22 | Historical verification and archived illustrations; evidence only |
| scripts | 17 | Build, signing, isolation, search packaging and model-specific diagnostics |
| public | 14 | Icons, visual design references, speech worklet and VAD runtime assets |
| (root) | 11 | Root manifest, configuration or entry point |
| athena-ai-agent | 6 | Portable developer skill, references and report template |
| search-runtime | 5 | Pinned managed search worker and license/version metadata |
| voice-service | 4 | Speech runtime, authorized reference declaration and device enumeration |
| build | 2 | Entitlements and source icon |
| .github | 1 | Managed search runtime CI |
| release-meetings | 1 | Legacy icon artifact |

Ignored paths were inspected by role. node_modules and web/node_modules are installed dependency trees. out, out-dev, release, prepared build/search-runtime, .next, old release checkpoints, pyc caches and test-results are generated, historical or transient. Their bundled code was not counted as another product implementation or exhaustively reverse-engineered. The existing failed guidance report was inspected before a separate process replaced test-results. The private .athena area, external application data, vaults, account/voice histories and credentials were not inspected. The nested athena directory held Git metadata with no checked-out source or resolvable HEAD. Vendor contained no checked-out runtime; .gitmodules names a historical speech submodule. The older 24-page PDF was inspected as historical context. Artwork, models, audio, compiled runtime binaries and archives were inventoried; media content and third-party binary internals were not individually audited. No private material was carried into this package.

## Recent working-tree changes

The previous commit already added floating voice and automation. The working tree adds Realtime calls/events, scoped authorization and chooser, next-target guidance, account/model and execution routing, ACP interactions, project tools and attachments, approved applications, collapsible user messages and related regressions. During the audit another process changed Realtime guidance, permissions and tests; the timestamp above freezes the later version. Changes below are all present in that capture.


| Status | File | Specification |
| --- | --- | --- |
| Modified | `docs/CONVERSATION_SYSTEM.md` | 15 |
| Untracked | `docs/REALTIME_COMPANION.md` | 15 |
| Untracked | `docs/antigravity-acp-verification.json` | 05 |
| Untracked | `docs/claude-acp-verification.json` | 05 |
| Untracked | `docs/cursor-acp-verification.json` | 05 |
| Modified | `docs/cursor-model-configuration.md` | 05 |
| Modified | `docs/cursor-shell-verification.md` | 05 |
| Untracked | `docs/voice-authorization-verification.md` | 08 |
| Modified | `docs/voice-computer-use-verification.md` | 08 |
| Modified | `electron/main/ai/AIProvider.ts` | 06 |
| Modified | `electron/main/ai/AntigravityProvider.ts` | 05 |
| Modified | `electron/main/ai/CodexAppServerProvider.ts` | 05 |
| Untracked | `electron/main/ai/acpPrompt.ts` | 06 |
| Modified | `electron/main/ai/antigravityACP.ts` | 05 |
| Modified | `electron/main/ai/approvedFileTools.ts` | 06 |
| Modified | `electron/main/ai/attachmentService.ts` | 04 |
| Modified | `electron/main/ai/chatContextService.ts` | 06, 10 |
| Modified | `electron/main/ai/chatController.ts` | 04, 05, 06 |
| Modified | `electron/main/ai/codexCLIService.ts` | 05, 06 |
| Modified | `electron/main/ai/codexCua.ts` | 08 |
| Modified | `electron/main/ai/codexVoiceAutomation.ts` | 07 |
| Modified | `electron/main/ai/conversationRepository.ts` | 04, 13 |
| Modified | `electron/main/ai/cursorACP.ts` | 05 |
| Modified | `electron/main/ai/cursorGeneralWorkspace.ts` | 05 |
| Untracked | `electron/main/ai/cursorInteractions.ts` | 05 |
| Modified | `electron/main/ai/nativeActionRegistry.ts` | 07 |
| Modified | `electron/main/ai/protocolContext.ts` | 06 |
| Modified | `electron/main/ai/thirdPartyInference.ts` | 05 |
| Modified | `electron/main/ai/unifiedAccounts.ts` | 05 |
| Modified | `electron/main/ai/voiceActionPlan.ts` | 07 |
| Modified | `electron/main/ai/voiceDesktopActions.ts` | 08 |
| Modified | `electron/main/desktop/approvedWindowDriver.ts` | 08 |
| Untracked | `electron/main/desktop/authorizedApplications.ts` | 08 |
| Modified | `electron/main/desktop/codexComputerTools.ts` | 08 |
| Modified | `electron/main/desktop/codexCuaControls.ts` | 08 |
| Modified | `electron/main/desktop/desktopAccessibility.swift` | 08 |
| Modified | `electron/main/desktop/desktopPlatform.ts` | 08 |
| Modified | `electron/main/desktop/desktopTools.ts` | 08 |
| Modified | `electron/main/desktop/installedApplications.ts` | 08 |
| Modified | `electron/main/desktop/interactionOverlay.html` | 08 |
| Modified | `electron/main/desktop/interactionOverlay.ts` | 08 |
| Modified | `electron/main/desktop/macOSDesktopPlatform.ts` | 08 |
| Untracked | `electron/main/desktop/voiceComputerAuthorization.ts` | 08 |
| Untracked | `electron/main/desktop/voiceComputerConsentWindow.ts` | 08 |
| Modified | `electron/main/desktop/windowsDesktopPlatform.ts` | 08 |
| Modified | `electron/main/desktop/windowsVisualInput.ts` | 08 |
| Modified | `electron/main/ipcHandlers.ts` | 13 |
| Modified | `electron/main/main.ts` | 14 |
| Modified | `electron/main/meetings/meetingService.ts` | 10 |
| Modified | `electron/main/screenCapture/macOSScreenCapture.ts` | 08 |
| Modified | `electron/main/screenCapture/screenCapturePlatform.ts` | 08 |
| Modified | `electron/main/voice/liveVoice.ts` | 07 |
| Untracked | `electron/main/voice/realtimeDesktop.ts` | 08 |
| Untracked | `electron/main/voice/realtimeGuidance.ts` | 08 |
| Untracked | `electron/main/voice/realtimeSession.ts` | 07 |
| Modified | `electron/main/voice/voiceMemory.ts` | 07 |
| Modified | `electron/preload/preload.ts` | 12 |
| Modified | `shared/agent.ts` | 06 |
| Modified | `shared/ai.ts` | 03 |
| Modified | `shared/antigravity.ts` | 05 |
| Modified | `shared/applicationAutomation.ts` | 08 |
| Modified | `shared/automation.ts` | 08 |
| Modified | `shared/codex.ts` | 05 |
| Modified | `shared/contracts.ts` | 12 |
| Modified | `shared/conversations.ts` | 04 |
| Modified | `shared/cursor.ts` | 05 |
| Modified | `shared/handsFree.ts` | 07 |
| Modified | `shared/ipcChannels.ts` | 12 |
| Modified | `shared/liveVoice.ts` | 07 |
| Modified | `shared/providerUsage.ts` | 05 |
| Untracked | `shared/realtimeVoice.ts` | 07 |
| Modified | `shared/settings.ts` | 11 |
| Modified | `shared/thirdPartyInference.ts` | 05 |
| Modified | `shared/unifiedAccounts.ts` | 05 |
| Modified | `src/components/ApprovalActions.tsx` | 04 |
| Modified | `src/components/ui/Controls.tsx` | 04 |
| Modified | `src/features/athena-ai/AthenaChat.tsx` | 19 |
| Modified | `src/features/chat/AgentActivity.tsx` | 04 |
| Modified | `src/features/chat/ChatMessage.tsx` | 04 |
| Modified | `src/features/chat/ChatView.tsx` | 04 |
| Modified | `src/features/chat/CodexQuestions.tsx` | 04, 06 |
| Untracked | `src/features/chat/CollapsibleUserMessage.tsx` | 04 |
| Modified | `src/features/chat/ConversationControls.tsx` | 05 |
| Modified | `src/features/chat/UnifiedModelSelect.tsx` | 05 |
| Modified | `src/features/settings/AISettings.tsx` | 04 |
| Modified | `src/features/settings/AntigravitySettings.tsx` | 05 |
| Modified | `src/features/settings/ApplicationAutomationSettings.tsx` | 08 |
| Untracked | `src/features/settings/AuthorizedApplicationsSettings.tsx` | 08 |
| Modified | `src/features/settings/AutomationPermissionsSettings.tsx` | 13 |
| Modified | `src/features/settings/ChatGPTSettings.tsx` | 05 |
| Modified | `src/features/settings/ClaudeAPISettings.tsx` | 05 |
| Modified | `src/features/settings/CursorSettings.tsx` | 05 |
| Modified | `src/features/settings/LiveVoiceSettings.tsx` | 07 |
| Modified | `src/features/settings/ThirdPartyInferenceSettings.tsx` | 05 |
| Modified | `src/features/settings/VoiceSettings.tsx` | 07 |
| Modified | `src/features/voice/HandsFreeAssistant.tsx` | 07 |
| Modified | `src/services/desktop.ts` | 04 |
| Modified | `src/services/speech/livePeer.ts` | 07 |
| Untracked | `src/services/speech/realtimeEvents.ts` | 07 |
| Modified | `src/styles/chat.css` | 04 |
| Modified | `src/styles/ui-overrides.css` | 04 |
| Modified | `tests/aiIPC.test.ts` | 15 |
| Modified | `tests/aiSettings.test.tsx` | 15 |
| Modified | `tests/antigravityACP.test.ts` | 05, 15 |
| Modified | `tests/antigravityConversationControls.test.tsx` | 05, 15 |
| Modified | `tests/approvedFileTools.test.ts` | 15 |
| Modified | `tests/approvedWindowDriver.test.ts` | 08, 15 |
| Modified | `tests/attachments.test.ts` | 04, 06, 15 |
| Untracked | `tests/authorizedApplications.test.ts` | 08, 15 |
| Modified | `tests/claudeSubscriptionPolicy.test.tsx` | 05, 15 |
| Modified | `tests/codexAppServerProvider.test.ts` | 05, 15 |
| Untracked | `tests/codexAttachments.live.test.ts` | 15 |
| Modified | `tests/codexCLIService.test.ts` | 05, 15 |
| Modified | `tests/codexComputerTools.test.ts` | 08, 15 |
| Modified | `tests/codexCua.test.ts` | 08, 15 |
| Modified | `tests/codexVoiceAutomation.test.ts` | 07, 15 |
| Untracked | `tests/collapsibleUserMessage.test.tsx` | 04, 15 |
| Modified | `tests/cursorConversationControls.test.tsx` | 15 |
| Untracked | `tests/cursorNativeIntegration.test.ts` | 05, 15 |
| Modified | `tests/cursorRememberedPermissions.test.ts` | 15 |
| Untracked | `tests/desktop/antigravityACP.spec.ts` | 15 |
| Untracked | `tests/desktop/authorizedApplications.spec.ts` | 15 |
| Modified | `tests/desktop/codexComputerChat.spec.ts` | 15 |
| Untracked | `tests/desktop/codexStartup.spec.ts` | 15 |
| Untracked | `tests/desktop/collapsibleUserMessage.spec.ts` | 15 |
| Untracked | `tests/desktop/cursorNativeACP.spec.ts` | 15 |
| Untracked | `tests/desktop/fixtures/spokenVoice.ts` | 15 |
| Modified | `tests/desktop/interactionOverlay.spec.ts` | 15 |
| Untracked | `tests/desktop/liveVoiceComputerUse.spec.ts` | 15 |
| Untracked | `tests/desktop/realtimeGuidance.spec.ts` | 08, 15 |
| Untracked | `tests/desktop/thirdPartyProjectTools.spec.ts` | 15 |
| Modified | `tests/desktop/voiceDelegationLive.spec.ts` | 15 |
| Modified | `tests/desktop/voiceMemoryLive.spec.ts` | 15 |
| Modified | `tests/livePeer.test.ts` | 07, 15 |
| Modified | `tests/liveVoice.test.ts` | 07, 15 |
| Modified | `tests/nativeCodexController.test.ts` | 06, 15 |
| Untracked | `tests/providerExecutionRouting.test.ts` | 05, 06, 15 |
| Untracked | `tests/realtimeCompanion.test.ts` | 07, 15 |
| Untracked | `tests/realtimeWindowSelection.test.ts` | 08, 15 |
| Modified | `tests/subagentCoordinator.test.ts` | 06, 15 |
| Modified | `tests/thirdPartyBedrockReasoning.test.ts` | 05, 15 |
| Modified | `tests/thirdPartyGeminiReasoning.test.ts` | 05, 15 |
| Modified | `tests/thirdPartyInference.test.ts` | 05, 15 |
| Modified | `tests/unifiedAccounts.test.ts` | 05, 15 |
| Modified | `tests/voiceAutomation.test.ts` | 07, 08, 15 |
| Untracked | `tests/voiceComputerAuthorization.test.ts` | 08, 15 |

## Files, declarations and landmarks

Each relative path refers to the frozen original, offered for provenance. Numbers after @ are one-based declaration lines. Class methods are listed by owner. Primary specifications are numeric references to the index. Files with no exported declaration can still define assets, tests, styles, scripts or internal behavior. Test fixtures and generated DTOs are reference material; implementation behavior is specified in 03–15.

### (root)

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `.gitignore` | 06 | Supporting reference | Asset or manifest |
| `.gitmodules` | 06 | Supporting reference | Asset or manifest |
| `README.md` | 06 | ADD-09 | Module, document or configuration |
| `electron.vite.config.ts` | 14 | REL-01 | Module, document or configuration |
| `index.html` | 03 | Supporting reference | Module, document or configuration |
| `package-lock.json` | 14 | Supporting reference | Module, document or configuration |
| `package.json` | 14 | REL-01, REL-04 | Module, document or configuration |
| `playwright.config.ts` | 14 | Supporting reference | Module, document or configuration |
| `splash.html` | 03 | Supporting reference | Module, document or configuration |
| `tsconfig.json` | 14 | Supporting reference | Module, document or configuration |
| `vitest.config.ts` | 14 | Supporting reference | Module, document or configuration |

### .github

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `.github/workflows/search-runtime.yml` | 10 | Supporting reference | Module, document or configuration |

### artifacts

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `artifacts/keychain-verification/authorized.json` | 13 | Supporting reference | Module, document or configuration |
| `artifacts/keychain-verification/before.json` | 13 | Supporting reference | Module, document or configuration |
| `artifacts/keychain-verification/build-1.json` | 13 | Supporting reference | Module, document or configuration |
| `artifacts/keychain-verification/build-2.json` | 13 | Supporting reference | Module, document or configuration |
| `artifacts/project-academy/guided-fix-persistence.json` | 19 | Supporting reference | Module, document or configuration |
| `artifacts/project-academy/live-exploration-1.json` | 19 | Supporting reference | Module, document or configuration |
| `artifacts/project-academy/live-exploration-2.json` | 19 | Supporting reference | Module, document or configuration |
| `artifacts/project-academy/live-exploration-3.json` | 19 | Supporting reference | Module, document or configuration |
| `artifacts/project-academy/live-exploration.json` | 19 | Supporting reference | Module, document or configuration |
| `artifacts/project-academy/persistence-after.json` | 19 | Supporting reference | Module, document or configuration |
| `artifacts/project-academy/persistence-before.json` | 19 | Supporting reference | Module, document or configuration |
| `artifacts/project-academy/practical-live.json` | 19 | Supporting reference | Module, document or configuration |
| `artifacts/project-academy/repeat-fix-after.json` | 19 | Supporting reference | Module, document or configuration |
| `artifacts/project-academy/repeat-fix-before.json` | 19 | Supporting reference | Module, document or configuration |
| `artifacts/project-academy/saved-guided-success.json` | 19 | Supporting reference | Module, document or configuration |
| `artifacts/sandbox-codegen/REPORT.md` | 15 | Supporting reference | Module, document or configuration |
| `artifacts/sandbox-codegen/real-project.json` | 06 | Supporting reference | Module, document or configuration |
| `artifacts/sandbox-codegen/verification.json` | 15 | Supporting reference | Module, document or configuration |
| `artifacts/startup-splash/identity.png` | 15 | Supporting reference | Asset or manifest |
| `artifacts/startup-splash/workspace.png` | 06 | Supporting reference | Asset or manifest |
| `artifacts/verify-mlx-activation.mjs` | 19 | Supporting reference | Module, document or configuration |
| `artifacts/verify-mlx-chat.mjs` | 19 | Supporting reference | Module, document or configuration |

### athena-ai-agent

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `athena-ai-agent/README.md` | 06 | ADD-01 | Module, document or configuration |
| `athena-ai-agent/SKILL.md` | 06 | ADD-01 | Module, document or configuration |
| `athena-ai-agent/references/capability-boundaries.md` | 06 | Supporting reference | Module, document or configuration |
| `athena-ai-agent/references/engineering-checklists.md` | 06 | Supporting reference | Module, document or configuration |
| `athena-ai-agent/references/voice-tool-workflow.md` | 07 | Supporting reference | Module, document or configuration |
| `athena-ai-agent/templates/engineering-report.md` | 06 | Supporting reference | Module, document or configuration |

### build

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `build/entitlements.mac.plist` | 14 | Supporting reference | Module, document or configuration |
| `build/icon.png` | 14 | Supporting reference | Asset or manifest |

### docs

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `docs/AI_ALL_PHASE.md` | 15 | Supporting reference | Module, document or configuration |
| `docs/AI_PHASE_1.md` | 15 | Supporting reference | Module, document or configuration |
| `docs/AI_PHASE_2.md` | 15 | Supporting reference | Module, document or configuration |
| `docs/AI_PHASE_3.md` | 15 | Supporting reference | Module, document or configuration |
| `docs/Athena_AI_Desktop_Assistant_Documentation.pdf` | 15 | Supporting reference | Asset or manifest |
| `docs/CHAT_UI_UPDATE.md` | 15 | Supporting reference | Module, document or configuration |
| `docs/CODING_AGENT.md` | 06 | Supporting reference | Module, document or configuration |
| `docs/CONVERSATION_SYSTEM.md` | 15 | Supporting reference | Module, document or configuration |
| `docs/FLIGHT_UPDATE.md` | 09 | Supporting reference | Module, document or configuration |
| `docs/GPT_LIVE_VOICE.md` | 07 | Supporting reference | Module, document or configuration |
| `docs/IDLE_ACTIONS.md` | 15 | Supporting reference | Module, document or configuration |
| `docs/IMPLEMENTATION_PLAN.md` | 15 | Supporting reference | Module, document or configuration |
| `docs/NATURAL_ACTION_VOICE.md` | 07 | Supporting reference | Module, document or configuration |
| `docs/OUTPUT_CONTINUATION.md` | 06 | Supporting reference | Module, document or configuration |
| `docs/PHASE_10_PERSONAL_FILES.md` | 15 | Supporting reference | Module, document or configuration |
| `docs/PHASE_11_INTEGRATION.md` | 15 | Supporting reference | Module, document or configuration |
| `docs/PHASE_12_HARDENING.md` | 15 | Supporting reference | Module, document or configuration |
| `docs/PHASE_4_VOICE.md` | 07 | Supporting reference | Module, document or configuration |
| `docs/PHASE_7_DESKTOP_ACTIONS.md` | 15 | Supporting reference | Module, document or configuration |
| `docs/PHASE_8_TOOL_CALLING.md` | 06 | Supporting reference | Module, document or configuration |
| `docs/PHASE_9_SCREEN_AWARENESS.md` | 15 | Supporting reference | Module, document or configuration |
| `docs/PROJECT_CODING_FIX.md` | 06 | Supporting reference | Module, document or configuration |
| `docs/PROJECT_EDITOR.md` | 06 | Supporting reference | Module, document or configuration |
| `docs/PROJECT_RESTORE.md` | 11 | Supporting reference | Module, document or configuration |
| `docs/PROJECT_TOOLS.md` | 06 | Supporting reference | Module, document or configuration |
| `docs/REALTIME_COMPANION.md` | 15 | Supporting reference | Module, document or configuration |
| `docs/REQUEST_RELIABILITY.md` | 15 | Supporting reference | Module, document or configuration |
| `docs/SLASH_EXECUTION_FIX.md` | 06 | Supporting reference | Module, document or configuration |
| `docs/SUBAGENT_CONTEXT_FIX.md` | 06 | Supporting reference | Module, document or configuration |
| `docs/WANDERING_UPDATE.md` | 09 | Supporting reference | Module, document or configuration |
| `docs/academy-finetuning-datasets.md` | 19 | Supporting reference | Module, document or configuration |
| `docs/academy-practical-evaluation.md` | 19 | Supporting reference | Module, document or configuration |
| `docs/academy-redesign-progress.md` | 19 | Supporting reference | Module, document or configuration |
| `docs/always-allow-permissions.md` | 13 | Supporting reference | Module, document or configuration |
| `docs/antigravity-acp-verification.json` | 05 | Supporting reference | Module, document or configuration |
| `docs/athena-local-isolation-progress.md` | 19 | Supporting reference | Module, document or configuration |
| `docs/athena-phase9-verification.md` | 15 | Supporting reference | Module, document or configuration |
| `docs/athena-training-setup.md` | 15 | Supporting reference | Module, document or configuration |
| `docs/audio-device-validation.json` | 07 | Supporting reference | Module, document or configuration |
| `docs/avatar-import.md` | 09 | Supporting reference | Module, document or configuration |
| `docs/chatgpt-subscription-limit-investigation.md` | 05 | Supporting reference | Module, document or configuration |
| `docs/cinematic-working-mode.md` | 09 | Supporting reference | Module, document or configuration |
| `docs/claude-acp-verification.json` | 05 | Supporting reference | Module, document or configuration |
| `docs/coding-execution-reliability.md` | 06 | Supporting reference | Module, document or configuration |
| `docs/command-certificate-validation.json` | 06 | Supporting reference | Module, document or configuration |
| `docs/copilot-subscription.md` | 05 | Supporting reference | Module, document or configuration |
| `docs/cursor-acp-verification.json` | 05 | Supporting reference | Module, document or configuration |
| `docs/cursor-model-configuration.md` | 05 | Supporting reference | Module, document or configuration |
| `docs/cursor-shell-verification.md` | 05 | Supporting reference | Module, document or configuration |
| `docs/filesystem-authorization-verification.md` | 15 | Supporting reference | Module, document or configuration |
| `docs/floating-voice-memory.md` | 07 | Supporting reference | Module, document or configuration |
| `docs/macos-keychain-signing.md` | 13 | Supporting reference | Module, document or configuration |
| `docs/media-composer-validation.json` | 15 | Supporting reference | Module, document or configuration |
| `docs/meeting-intelligence.md` | 10 | Supporting reference | Module, document or configuration |
| `docs/mlx-project-intelligence.md` | 19 | Supporting reference | Module, document or configuration |
| `docs/native-codex-access-verification.json` | 05 | Supporting reference | Module, document or configuration |
| `docs/native-codex-audit.json` | 05 | Supporting reference | Module, document or configuration |
| `docs/native-codex-execution.md` | 05 | Supporting reference | Module, document or configuration |
| `docs/native-codex-protocol-audit.json` | 05 | Supporting reference | Module, document or configuration |
| `docs/native-codex-resume-verification.json` | 05 | Supporting reference | Module, document or configuration |
| `docs/native-codex-ui-verification.json` | 05 | Supporting reference | Module, document or configuration |
| `docs/native-mlx-inference.md` | 19 | Supporting reference | Module, document or configuration |
| `docs/openai-application-automation.md` | 08 | Supporting reference | Module, document or configuration |
| `docs/project-intelligence-academy.md` | 19 | Supporting reference | Module, document or configuration |
| `docs/startup-splash.md` | 15 | Supporting reference | Module, document or configuration |
| `docs/subagent-budget-fix.md` | 06 | Supporting reference | Module, document or configuration |
| `docs/subagent-result-contract-fix.md` | 06 | Supporting reference | Module, document or configuration |
| `docs/subagent-tool-budget-fix.md` | 06 | Supporting reference | Module, document or configuration |
| `docs/subagents.md` | 06 | Supporting reference | Module, document or configuration |
| `docs/voice-authorization-verification.md` | 08 | Supporting reference | Module, document or configuration |
| `docs/voice-automation-audit.json` | 08 | Supporting reference | Module, document or configuration |
| `docs/voice-computer-use-verification.md` | 08 | Supporting reference | Module, document or configuration |
| `docs/voice-rollback.md` | 07 | Supporting reference | Module, document or configuration |

### electron / generated Codex wire types

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `electron/main/ai/codexProtocol/AbsolutePathBuf.ts` | 12 | Supporting reference | AbsolutePathBuf@14 |
| `electron/main/ai/codexProtocol/AgentPath.ts` | 12 | Supporting reference | AgentPath@5 |
| `electron/main/ai/codexProtocol/CollaborationMode.ts` | 12 | Supporting reference | CollaborationMode@10 |
| `electron/main/ai/codexProtocol/FunctionCallOutputBody.ts` | 12 | Supporting reference | FunctionCallOutputBody@6 |
| `electron/main/ai/codexProtocol/FunctionCallOutputContentItem.ts` | 12 | Supporting reference | FunctionCallOutputContentItem@10 |
| `electron/main/ai/codexProtocol/ImageDetail.ts` | 12 | Supporting reference | ImageDetail@5 |
| `electron/main/ai/codexProtocol/ImageGenerationFailure.ts` | 12 | Supporting reference | ImageGenerationFailure@5 |
| `electron/main/ai/codexProtocol/ImageGenerationInputImage.ts` | 12 | Supporting reference | ImageGenerationInputImage@9 |
| `electron/main/ai/codexProtocol/ImageGenerationItem.ts` | 12 | Supporting reference | ImageGenerationItem@8 |
| `electron/main/ai/codexProtocol/LegacyAppPathString.ts` | 12 | Supporting reference | LegacyAppPathString@27 |
| `electron/main/ai/codexProtocol/MessagePhase.ts` | 12 | Supporting reference | MessagePhase@11 |
| `electron/main/ai/codexProtocol/ModeKind.ts` | 12 | Supporting reference | ModeKind@8 |
| `electron/main/ai/codexProtocol/Personality.ts` | 12 | Supporting reference | Personality@8 |
| `electron/main/ai/codexProtocol/PlanType.ts` | 12 | Supporting reference | PlanType@5 |
| `electron/main/ai/codexProtocol/README.md` | 12 | Supporting reference | Module, document or configuration |
| `electron/main/ai/codexProtocol/ReasoningEffort.ts` | 12 | Supporting reference | ReasoningEffort@8 |
| `electron/main/ai/codexProtocol/ReasoningSummary.ts` | 12 | Supporting reference | ReasoningSummary@10 |
| `electron/main/ai/codexProtocol/Settings.ts` | 12 | Supporting reference | Settings@9 |
| `electron/main/ai/codexProtocol/SleepItem.ts` | 12 | Supporting reference | SleepItem@8 |
| `electron/main/ai/codexProtocol/SubAgentSource.ts` | 12 | Supporting reference | SubAgentSource@7 |
| `electron/main/ai/codexProtocol/ThreadId.ts` | 12 | Supporting reference | ThreadId@10 |
| `electron/main/ai/codexProtocol/WebSearchItem.ts` | 12 | Supporting reference | WebSearchItem@7 |
| `electron/main/ai/codexProtocol/serde_json/JsonValue.ts` | 12 | Supporting reference | JsonValue@5 |
| `electron/main/ai/codexProtocol/v2/Account.ts` | 12 | Supporting reference | Account@6 |
| `electron/main/ai/codexProtocol/v2/AdditionalFileSystemPermissions.ts` | 12 | Supporting reference | AdditionalFileSystemPermissions@7 |
| `electron/main/ai/codexProtocol/v2/AdditionalNetworkPermissions.ts` | 12 | Supporting reference | AdditionalNetworkPermissions@5 |
| `electron/main/ai/codexProtocol/v2/AgentMessageDelivery.ts` | 12 | Supporting reference | AgentMessageDelivery@5 |
| `electron/main/ai/codexProtocol/v2/AgentMessageDisplay.ts` | 12 | Supporting reference | AgentMessageDisplay@12 |
| `electron/main/ai/codexProtocol/v2/AgentMessageModeration.ts` | 12 | Supporting reference | AgentMessageModeration@6 |
| `electron/main/ai/codexProtocol/v2/AnswerAnnotation.ts` | 12 | Supporting reference | AnswerAnnotation@6 |
| `electron/main/ai/codexProtocol/v2/AnswerReplacement.ts` | 12 | Supporting reference | AnswerReplacement@5 |
| `electron/main/ai/codexProtocol/v2/ApprovalsReviewer.ts` | 12 | Supporting reference | ApprovalsReviewer@12 |
| `electron/main/ai/codexProtocol/v2/AskForApproval.ts` | 12 | Supporting reference | AskForApproval@5 |
| `electron/main/ai/codexProtocol/v2/AsyncUserInputQuestion.ts` | 12 | Supporting reference | AsyncUserInputQuestion@5 |
| `electron/main/ai/codexProtocol/v2/BlockReason.ts` | 12 | Supporting reference | BlockReason@5 |
| `electron/main/ai/codexProtocol/v2/ByteRange.ts` | 12 | Supporting reference | ByteRange@5 |
| `electron/main/ai/codexProtocol/v2/CodexErrorInfo.ts` | 12 | Supporting reference | CodexErrorInfo@12 |
| `electron/main/ai/codexProtocol/v2/CollabAgentState.ts` | 12 | Supporting reference | CollabAgentState@6 |
| `electron/main/ai/codexProtocol/v2/CollabAgentStatus.ts` | 12 | Supporting reference | CollabAgentStatus@5 |
| `electron/main/ai/codexProtocol/v2/CollabAgentTool.ts` | 12 | Supporting reference | CollabAgentTool@5 |
| `electron/main/ai/codexProtocol/v2/CollabAgentToolCallStatus.ts` | 12 | Supporting reference | CollabAgentToolCallStatus@5 |
| `electron/main/ai/codexProtocol/v2/CommandAction.ts` | 12 | Supporting reference | CommandAction@6 |
| `electron/main/ai/codexProtocol/v2/CommandExecutionApprovalKind.ts` | 12 | Supporting reference | CommandExecutionApprovalKind@8 |
| `electron/main/ai/codexProtocol/v2/CommandExecutionRequestApprovalParams.ts` | 12 | Supporting reference | CommandExecutionRequestApprovalParams@11 |
| `electron/main/ai/codexProtocol/v2/CommandExecutionSource.ts` | 12 | Supporting reference | CommandExecutionSource@5 |
| `electron/main/ai/codexProtocol/v2/CommandExecutionStatus.ts` | 12 | Supporting reference | CommandExecutionStatus@5 |
| `electron/main/ai/codexProtocol/v2/DynamicToolCallOutputContentItem.ts` | 12 | Supporting reference | DynamicToolCallOutputContentItem@5 |
| `electron/main/ai/codexProtocol/v2/DynamicToolCallParams.ts` | 12 | Supporting reference | DynamicToolCallParams@6 |
| `electron/main/ai/codexProtocol/v2/DynamicToolCallResponse.ts` | 12 | Supporting reference | DynamicToolCallResponse@6 |
| `electron/main/ai/codexProtocol/v2/DynamicToolCallStatus.ts` | 12 | Supporting reference | DynamicToolCallStatus@5 |
| `electron/main/ai/codexProtocol/v2/DynamicToolFunctionSpec.ts` | 12 | Supporting reference | DynamicToolFunctionSpec@6 |
| `electron/main/ai/codexProtocol/v2/ExecPolicyAmendment.ts` | 12 | Supporting reference | ExecPolicyAmendment@5 |
| `electron/main/ai/codexProtocol/v2/FileChangeRequestApprovalParams.ts` | 12 | Supporting reference | FileChangeRequestApprovalParams@5 |
| `electron/main/ai/codexProtocol/v2/FileSystemAccessMode.ts` | 12 | Supporting reference | FileSystemAccessMode@5 |
| `electron/main/ai/codexProtocol/v2/FileSystemPath.ts` | 12 | Supporting reference | FileSystemPath@7 |
| `electron/main/ai/codexProtocol/v2/FileSystemSandboxEntry.ts` | 12 | Supporting reference | FileSystemSandboxEntry@7 |
| `electron/main/ai/codexProtocol/v2/FileSystemSpecialPath.ts` | 12 | Supporting reference | FileSystemSpecialPath@6 |
| `electron/main/ai/codexProtocol/v2/FileUpdateChange.ts` | 12 | Supporting reference | FileUpdateChange@6 |
| `electron/main/ai/codexProtocol/v2/GetAccountResponse.ts` | 12 | Supporting reference | GetAccountResponse@6 |
| `electron/main/ai/codexProtocol/v2/GitInfo.ts` | 12 | Supporting reference | GitInfo@5 |
| `electron/main/ai/codexProtocol/v2/GrantedPermissionProfile.ts` | 12 | Supporting reference | GrantedPermissionProfile@7 |
| `electron/main/ai/codexProtocol/v2/HelplineSubject.ts` | 12 | Supporting reference | HelplineSubject@5 |
| `electron/main/ai/codexProtocol/v2/HookPromptFragment.ts` | 12 | Supporting reference | HookPromptFragment@5 |
| `electron/main/ai/codexProtocol/v2/LoginAccountResponse.ts` | 12 | Supporting reference | LoginAccountResponse@5 |
| `electron/main/ai/codexProtocol/v2/McpAppDisplayMode.ts` | 12 | Supporting reference | McpAppDisplayMode@5 |
| `electron/main/ai/codexProtocol/v2/McpAppUi.ts` | 12 | Supporting reference | McpAppUi@9 |
| `electron/main/ai/codexProtocol/v2/McpToolCallAppContext.ts` | 12 | Supporting reference | McpToolCallAppContext@5 |
| `electron/main/ai/codexProtocol/v2/McpToolCallError.ts` | 12 | Supporting reference | McpToolCallError@5 |
| `electron/main/ai/codexProtocol/v2/McpToolCallResult.ts` | 12 | Supporting reference | McpToolCallResult@6 |
| `electron/main/ai/codexProtocol/v2/McpToolCallStatus.ts` | 12 | Supporting reference | McpToolCallStatus@5 |
| `electron/main/ai/codexProtocol/v2/MemoryCitation.ts` | 12 | Supporting reference | MemoryCitation@6 |
| `electron/main/ai/codexProtocol/v2/MemoryCitationEntry.ts` | 12 | Supporting reference | MemoryCitationEntry@5 |
| `electron/main/ai/codexProtocol/v2/MisalignmentErrorDetails.ts` | 12 | Supporting reference | MisalignmentErrorDetails@6 |
| `electron/main/ai/codexProtocol/v2/MisalignmentSteer.ts` | 12 | Supporting reference | MisalignmentSteer@5 |
| `electron/main/ai/codexProtocol/v2/NetworkAccess.ts` | 12 | Supporting reference | NetworkAccess@5 |
| `electron/main/ai/codexProtocol/v2/NetworkApprovalContext.ts` | 12 | Supporting reference | NetworkApprovalContext@6 |
| `electron/main/ai/codexProtocol/v2/NetworkApprovalProtocol.ts` | 12 | Supporting reference | NetworkApprovalProtocol@5 |
| `electron/main/ai/codexProtocol/v2/NetworkPolicyAmendment.ts` | 12 | Supporting reference | NetworkPolicyAmendment@6 |
| `electron/main/ai/codexProtocol/v2/NetworkPolicyRuleAction.ts` | 12 | Supporting reference | NetworkPolicyRuleAction@5 |
| `electron/main/ai/codexProtocol/v2/NonSteerableTurnKind.ts` | 12 | Supporting reference | NonSteerableTurnKind@5 |
| `electron/main/ai/codexProtocol/v2/PatchApplyStatus.ts` | 12 | Supporting reference | PatchApplyStatus@5 |
| `electron/main/ai/codexProtocol/v2/PatchChangeKind.ts` | 12 | Supporting reference | PatchChangeKind@5 |
| `electron/main/ai/codexProtocol/v2/PermissionGrantScope.ts` | 12 | Supporting reference | PermissionGrantScope@5 |
| `electron/main/ai/codexProtocol/v2/PermissionsRequestApprovalParams.ts` | 12 | Supporting reference | PermissionsRequestApprovalParams@7 |
| `electron/main/ai/codexProtocol/v2/PermissionsRequestApprovalResponse.ts` | 12 | Supporting reference | PermissionsRequestApprovalResponse@7 |
| `electron/main/ai/codexProtocol/v2/RequestPermissionProfile.ts` | 12 | Supporting reference | RequestPermissionProfile@7 |
| `electron/main/ai/codexProtocol/v2/SandboxMode.ts` | 12 | Supporting reference | SandboxMode@5 |
| `electron/main/ai/codexProtocol/v2/SandboxPolicy.ts` | 12 | Supporting reference | SandboxPolicy@7 |
| `electron/main/ai/codexProtocol/v2/SessionSource.ts` | 12 | Supporting reference | SessionSource@6 |
| `electron/main/ai/codexProtocol/v2/SubAgentActivityKind.ts` | 12 | Supporting reference | SubAgentActivityKind@5 |
| `electron/main/ai/codexProtocol/v2/TextElement.ts` | 12 | Supporting reference | TextElement@6 |
| `electron/main/ai/codexProtocol/v2/Thread.ts` | 12 | Supporting reference | Thread@14 |
| `electron/main/ai/codexProtocol/v2/ThreadActiveFlag.ts` | 12 | Supporting reference | ThreadActiveFlag@5 |
| `electron/main/ai/codexProtocol/v2/ThreadHistoryMode.ts` | 12 | Supporting reference | ThreadHistoryMode@5 |
| `electron/main/ai/codexProtocol/v2/ThreadItem.ts` | 12 | Supporting reference | ThreadItem@38 |
| `electron/main/ai/codexProtocol/v2/ThreadItemEntry.ts` | 12 | Supporting reference | ThreadItemEntry@6 |
| `electron/main/ai/codexProtocol/v2/ThreadItemsListResponse.ts` | 12 | Supporting reference | ThreadItemsListResponse@6 |
| `electron/main/ai/codexProtocol/v2/ThreadListResponse.ts` | 12 | Supporting reference | ThreadListResponse@7 |
| `electron/main/ai/codexProtocol/v2/ThreadReadResponse.ts` | 12 | Supporting reference | ThreadReadResponse@6 |
| `electron/main/ai/codexProtocol/v2/ThreadReadState.ts` | 12 | Supporting reference | ThreadReadState@10 |
| `electron/main/ai/codexProtocol/v2/ThreadResumeResponse.ts` | 12 | Supporting reference | ThreadResumeResponse@13 |
| `electron/main/ai/codexProtocol/v2/ThreadSection.ts` | 12 | Supporting reference | ThreadSection@9 |
| `electron/main/ai/codexProtocol/v2/ThreadSectionAppearance.ts` | 12 | Supporting reference | ThreadSectionAppearance@8 |
| `electron/main/ai/codexProtocol/v2/ThreadSource.ts` | 12 | Supporting reference | ThreadSource@5 |
| `electron/main/ai/codexProtocol/v2/ThreadStartParams.ts` | 12 | Supporting reference | ThreadStartParams@12 |
| `electron/main/ai/codexProtocol/v2/ThreadStartResponse.ts` | 12 | Supporting reference | ThreadStartResponse@12 |
| `electron/main/ai/codexProtocol/v2/ThreadStartSource.ts` | 12 | Supporting reference | ThreadStartSource@5 |
| `electron/main/ai/codexProtocol/v2/ThreadStatus.ts` | 12 | Supporting reference | ThreadStatus@6 |
| `electron/main/ai/codexProtocol/v2/ThreadTurnsListResponse.ts` | 12 | Supporting reference | ThreadTurnsListResponse@6 |
| `electron/main/ai/codexProtocol/v2/ThreadUnreadPosition.ts` | 12 | Supporting reference | ThreadUnreadPosition@5 |
| `electron/main/ai/codexProtocol/v2/ToolRequestUserInputAnswer.ts` | 12 | Supporting reference | ToolRequestUserInputAnswer@8 |
| `electron/main/ai/codexProtocol/v2/ToolRequestUserInputOption.ts` | 12 | Supporting reference | ToolRequestUserInputOption@8 |
| `electron/main/ai/codexProtocol/v2/ToolRequestUserInputParams.ts` | 12 | Supporting reference | ToolRequestUserInputParams@9 |
| `electron/main/ai/codexProtocol/v2/ToolRequestUserInputQuestion.ts` | 12 | Supporting reference | ToolRequestUserInputQuestion@9 |
| `electron/main/ai/codexProtocol/v2/ToolRequestUserInputResponse.ts` | 12 | Supporting reference | ToolRequestUserInputResponse@9 |
| `electron/main/ai/codexProtocol/v2/TrustedContacts.ts` | 12 | Supporting reference | TrustedContacts@5 |
| `electron/main/ai/codexProtocol/v2/Turn.ts` | 12 | Supporting reference | Turn@9 |
| `electron/main/ai/codexProtocol/v2/TurnError.ts` | 12 | Supporting reference | TurnError@7 |
| `electron/main/ai/codexProtocol/v2/TurnItemsView.ts` | 12 | Supporting reference | TurnItemsView@5 |
| `electron/main/ai/codexProtocol/v2/TurnStartParams.ts` | 12 | Supporting reference | TurnStartParams@14 |
| `electron/main/ai/codexProtocol/v2/TurnStatus.ts` | 12 | Supporting reference | TurnStatus@5 |
| `electron/main/ai/codexProtocol/v2/TurnSteerParams.ts` | 12 | Supporting reference | TurnSteerParams@6 |
| `electron/main/ai/codexProtocol/v2/TurnToolOutput.ts` | 12 | Supporting reference | TurnToolOutput@6 |
| `electron/main/ai/codexProtocol/v2/UserInput.ts` | 12 | Supporting reference | UserInput@7 |
| `electron/main/ai/codexProtocol/v2/WebSearchAction.ts` | 12 | Supporting reference | WebSearchAction@5 |

### electron / process and preload

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `electron/main/athenaController.ts` | 03 | DOM-02, DOM-04 | isWindowVisible@27, AthenaController@32, AthenaController.snapshot@121, AthenaController.broadcast@135, AthenaController.behavior@146, AthenaController.setConversationState@156, AthenaController.clearTaskOwner@174, AthenaController.setVoiceState@184, AthenaController.setSpeechState@194, AthenaController.setTaskActivity@204, AthenaController.setAutomationActivity@216, AthenaController.setVoiceMedia@230, AthenaController.setVoiceAutomationProgress@239, AthenaController.setTaskOutcome@243, AthenaController.beginTaskVisual@278, AthenaController.updateTaskWindow@293, AthenaController.taskVisualSnapshot@309, AthenaController.isFloatingVoiceActive@321, AthenaController.activeFloatingVoicePhase@324, AthenaController.refreshVoiceAnimation@336, AthenaController.setHandsFreeState@337, AthenaController.clearHandsFreeActivity@349, AthenaController.updateSettings@365, AthenaController.command@406, AthenaController.registerShortcuts@433, AthenaController.canPerformIdleAction@446, AthenaController.persistSoon@454, AthenaController.flush@458, AthenaController.dispose@463 |
| `electron/main/avatarModelRepository.ts` | 19 | EX-07 | MAX_VRM_BYTES@8, validateVrmBytes@11, AvatarModelRepository@33, AvatarModelRepository.list@59, AvatarModelRepository.get@60, AvatarModelRepository.save@61, AvatarModelRepository.pick@69, AvatarModelRepository.import@79, AvatarModelRepository.update@106, AvatarModelRepository.rename@111, AvatarModelRepository.delete@112, AvatarModelRepository.interrupt@132, AvatarModelRepository.replaceFailedSource@135, AvatarModelRepository.read@150, AvatarModelRepository.saveThumbnail@161, AvatarModelRepository.finish@172 |
| `electron/main/developmentPaths.ts` | 03 | Supporting reference | developmentUserDataPath@4 |
| `electron/main/idleActionController.ts` | 09 | AV-03 | ActionHooks@4, IdleActionController@9, IdleActionController.canAct@15, IdleActionController.reconcile@19, IdleActionController.cancel@38, IdleActionController.restart@43, IdleActionController.dispose@44 |
| `electron/main/ipcHandlers.ts` | 13 | SYS-01 | AthenaChatRuntime@83, CachedLocalVoice@84, registerIPC@88 |
| `electron/main/logger.ts` | 13 | SYS-05 | log@1 |
| `electron/main/main.ts` | 14 | REL-04 | Module, document or configuration |
| `electron/main/motionController.ts` | 06, 09 | ADD-09, AV-03 | MotionHooks@11, MotionController@25, MotionController.start@46, MotionController.stop@52, MotionController.restart@63, MotionController.pause@69, MotionController.setFrameInterval@70, MotionController.reason@74, MotionController.reconcile@88, MotionController.clearWanderTimer@99, MotionController.scheduleNext@103, MotionController.cancelMovement@141, MotionController.clamp@149, MotionController.beginDrag@158, MotionController.endDrag@169, MotionController.setIgnoring@178, MotionController.tick@183, MotionController.debug@226 |
| `electron/main/rendererProtocol.ts` | 13 | SYS-01 | ArtifactResolver@14, setAthenaArtifactResolver@22, registerAthenaRendererScheme@27, installAthenaRendererHandler@34 |
| `electron/main/rendererSecurity.ts` | 13 | SYS-01 | matchesRendererURL@1 |
| `electron/main/screenManager.ts` | 03, 09 | AV-04, DOM-03 | getDisplays@5, currentArea@9, movementArea@13 |
| `electron/main/settingsRepository.ts` | 13 | SYS-04 | SettingsRepository@6, SettingsRepository.load@9, SettingsRepository.save@16 |
| `electron/main/startupGate.ts` | 03 | DOM-01 | StartupGate@4, StartupGate.present@21, StartupGate.mainReady@31, StartupGate.skipUnavailableSplash@33, StartupGate.reconcile@40, StartupGate.dispose@49 |
| `electron/main/startupSplash.ts` | 03 | DOM-01 | StartupSplash@10, StartupSplash.create@34, StartupSplash.bindControl@68, StartupSplash.servicesReady@93, StartupSplash.reconcile@94, StartupSplash.focus@95, StartupSplash.stage@96, StartupSplash.transition@100, StartupSplash.unavailable@117, StartupSplash.fatal@123, StartupSplash.dispose@127 |
| `electron/main/tray.ts` | 03 | DOM-02 | createTray@4 |
| `electron/main/vroidActionScheduler.ts` | 19 | EX-08 | Context@3, VroidActionScheduler@12, VroidActionScheduler.register@25, VroidActionScheduler.reset@33, VroidActionScheduler.snapshot@34, VroidActionScheduler.setVoicePhase@38, VroidActionScheduler.start@59, VroidActionScheduler.idle@68, VroidActionScheduler.schedule@69, VroidActionScheduler.readContext@72, VroidActionScheduler.reconcile@73, VroidActionScheduler.trigger@112, VroidActionScheduler.dispose@124 |
| `electron/main/windowManager.ts` | 03, 09 | AV-04, DOM-02 | WindowManager@15, WindowManager.create@32, WindowManager.make@70, WindowManager.all@99, WindowManager.owns@100, WindowManager.isTrustedURL@101, WindowManager.showControl@102, WindowManager.navigateVoice@117, WindowManager.setFloatingVisible@149, WindowManager.setTaskVisualMode@154, WindowManager.getTaskAnchor@194, WindowManager.applySettings@195, WindowManager.showPanel@208, WindowManager.closeChat@214, WindowManager.positionPanel@218, WindowManager.nextMonitor@224 |

### electron/main/ai

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `electron/main/ai/AIProvider.ts` | 06 | AG-02 | PreparedAttachment@13, ProjectToolDefinition@14, ProjectTools@15, DeterministicActionResult@49, PreparedContext@50, ModelRequestBudget@52, ModelResponseUsage@54, StreamOptions@56, AIProvider@123, ATHENA_PERSONALITY@142, ATHENA_VOICE_PERSONALITY@157, ChatError@159, NOT_CONFIGURED@162 |
| `electron/main/ai/AntigravityProvider.ts` | 05 | AI-07 | PermissionOption@11, permissionDescription@14, AntigravityProvider@28, AntigravityProvider.testConnection@36, AntigravityProvider.streamMessage@38 |
| `electron/main/ai/CodexAppServerProvider.ts` | 05 | AI-03 | nativeCodexPolicy@23, policyMatches@31, codexDisplay@44, nativeItemActivity@49, latestInput@96, preflightCodexTurn@111, CodexAppServerProvider@131, CodexAppServerProvider.testConnection@135, CodexAppServerProvider.streamMessage@137, CodexAppServerProvider.answer@478 |
| `electron/main/ai/CopilotProvider.ts` | 05 | AI-09 | CopilotProvider@6, CopilotProvider.testConnection@10, CopilotProvider.streamMessage@11 |
| `electron/main/ai/LlamaCppProvider.ts` | 19 | EX-04 | LlamaCppProvider@11, LlamaCppProvider.testConnection@19, LlamaCppProvider.streamMessage@21 |
| `electron/main/ai/MLXProvider.ts` | 19 | EX-05 | MLXProvider@12, MLXProvider.systemInstructions@15, MLXProvider.requiresProjectAction@18, MLXProvider.bufferProjectText@19, MLXProvider.supportsToolDispatch@20, MLXProvider.trackToolProgress@21, MLXProvider.draftFile@22, MLXProvider.streamMessage@42 |
| `electron/main/ai/OllamaProvider.ts` | 19 | EX-06 | OllamaToolCall@26, OllamaMessage@27, OllamaEvent@28, validateIsolatedLocalEffort@31, OllamaProvider@37, OllamaProvider.testConnection@42, OllamaProvider.systemInstructions@44, OllamaProvider.requiresProjectAction@48, OllamaProvider.bufferProjectText@53, OllamaProvider.supportsToolDispatch@54, OllamaProvider.trackToolProgress@55, OllamaProvider.draftFile@57, OllamaProvider.recordPromptSplit@78, OllamaProvider.streamMessage@90, redactedToolArguments@256, classifyToolResult@270 |
| `electron/main/ai/OpenAIProvider.ts` | 05 | AI-04 | SubscriptionRequestIdentity@31, continuationItems@33, providerError@38, subscriptionError@70, supportsStrictSchema@81, OpenAIProvider@97, OpenAIProvider.testConnection@106, OpenAIProvider.streamMessage@107 |
| `electron/main/ai/academyBenchmarks.ts` | 19 | Supporting reference | evaluationTracks@3, noRecommendationWarning@4, normalizeReference@5, scoreReference@7, interval@20, effectiveStatus@28, refreshComparison@32 |
| `electron/main/ai/academyCourseChecks.ts` | 19 | Supporting reference | Check@4, courseAssessments@6, coursePractice@46, CourseExercise@57, courseExercises@61, normalizeCourseAnswer@86, scoreCourseReference@103, courseExerciseMetadata@118, enrichLegacyCourseResult@123 |
| `electron/main/ai/academyDatasets.ts` | 19 | Supporting reference | datasetHash@4, DatasetRow@5, parseDataset@9, checkDatasetOverlap@50 |
| `electron/main/ai/academyIntegrations.ts` | 19 | Supporting reference | IntegrationSecretStore@6, KeychainIntegrationSecretStore@13, KeychainIntegrationSecretStore.entry@14, KeychainIntegrationSecretStore.read@19, KeychainIntegrationSecretStore.write@20, KeychainIntegrationSecretStore.remove@21, AcademyIntegrations@33, AcademyIntegrations.get@36, AcademyIntegrations.statuses@53, AcademyIntegrations.connect@70, AcademyIntegrations.disconnect@82, AcademyIntegrations.inspectReview@87 |
| `electron/main/ai/academyKnowledge.ts` | 19 | Supporting reference | Index@14, KnowledgeHit@15, KnowledgeIndexScope@16, chunkKnowledge@18, validVector@44, similarity@49, AcademyKnowledge@57, AcademyKnowledge.path@59, AcademyKnowledge.save@63, AcademyKnowledge.load@71, AcademyKnowledge.embed@76, AcademyKnowledge.build@84, AcademyKnowledge.search@148 |
| `electron/main/ai/academyService.ts` | 19 | EX-02 | extractRunnableSolution@19, Store@49, AcademyService@77, AcademyService.migrateSourceAssignments@106, AcademyService.snapshot@137, AcademyService.restartCourse@138, AcademyService.deleteCourseResult@155, AcademyService.courseStage@166, AcademyService.scoreCourseResult@239, AcademyService.projectScope@244, AcademyService.runCourseExercise@247, AcademyService.retryCourseExercise@295, AcademyService.assertWritable@322, AcademyService.instructionsFor@323, AcademyService.matchesCorrection@334, AcademyService.save@339, AcademyService.profile@347, AcademyService.edit@361, AcademyService.setInstructions@369, AcademyService.setLearning@370, AcademyService.saveCorrection@371, AcademyService.updateCorrection@380, AcademyService.removeCorrection@388, AcademyService.exportCorrections@393, AcademyService.setModule@397, AcademyService.sourceIds@400, AcademyService.assignedSourceIds@411, AcademyService.sourceFingerprint@414, AcademyService.migrateCourseSourceFingerprints@418, AcademyService.courseSourcesChanged@433, AcademyService.effectiveSourceIds@437, AcademyService.indexMatches@442, AcademyService.assignment@449, AcademyService.linkSource@457, AcademyService.setEmbeddingModel@470, AcademyService.addSource@474, AcademyService.removeSource@499, AcademyService.cancelEvaluation@531, AcademyService.cancelIndex@532, AcademyService.setIndexStatus@533, AcademyService.indexSource@541, AcademyService.liveDigest@581, AcademyService.courseForRequest@586, AcademyService.retrieve@597, AcademyService.evaluate@621 |
| `electron/main/ai/academyStudio.ts` | 19 | Supporting reference | AcademyStudio@25, AcademyStudio.snapshot@33, AcademyStudio.writable@34, AcademyStudio.save@35, AcademyStudio.generate@42, AcademyStudio.run@51, AcademyStudio.cancel@58, AcademyStudio.prepareMeeting@59, AcademyStudio.startInterview@78, AcademyStudio.answerInterview@92, AcademyStudio.runCodingPractice@112, AcademyStudio.transcribeMeetingAudio@121, AcademyStudio.remove@142, AcademyStudio.meetingMarkdown@150 |
| `electron/main/ai/academyTraining.ts` | 19 | EX-02 | Store@21, AcademyTraining@61, AcademyTraining.save@82, AcademyTraining.inspectRuntime@89, AcademyTraining.installRuntime@101, AcademyTraining.snapshot@114, AcademyTraining.profile@118, AcademyTraining.ensureIdle@124, AcademyTraining.configure@125, AcademyTraining.activationSource@126, AcademyTraining.exportAdapter@134, AcademyTraining.validateCheckpoint@146, AcademyTraining.registerCheckpoint@169, AcademyTraining.downloadCheckpoint@175, AcademyTraining.importDataset@189, AcademyTraining.importDatasetText@196, AcademyTraining.datasetName@216, AcademyTraining.activateDataset@221, AcademyTraining.commitDataset@230, AcademyTraining.setDatasetMode@235, AcademyTraining.importSplitText@245, AcademyTraining.datasetProvenance@269, AcademyTraining.verifyJobDataset@284, AcademyTraining.importEvaluationText@294, AcademyTraining.runProcess@342, AcademyTraining.cancel@384, AcademyTraining.ready@390, AcademyTraining.runtimeDataset@403, AcademyTraining.adapterFiles@409, AcademyTraining.train@413, AcademyTraining.evaluate@439, AcademyTraining.compare@459, AcademyTraining.reviewExample@570, AcademyTraining.selectAdapter@584 |
| `electron/main/ai/acpFileChanges.ts` | 06 | ADD-03 | ACPFileOperation@7, acpFileOperation@9, FileState@20, ReportedDiff@21, Capture@22, reportedDiffs@25, explicitPaths@35, ACPFileChangeTracker@61, ACPFileChangeTracker.begin@75, ACPFileChangeTracker.finish@93, ACPFileChangeTracker.finishOperation@99, ACPFileChangeTracker.capture@153, ACPFileChangeTracker.relativeTarget@165, ACPFileChangeTracker.readTarget@183 |
| `electron/main/ai/acpPrompt.ts` | 06 | PRJ-07 | ACP_FRAME_BYTES@4, acpPromptBlocks@6 |
| `electron/main/ai/agentBudget.ts` | 06 | Supporting reference | agentBudgetNotice@2 |
| `electron/main/ai/agentCommands.ts` | 06 | AG-07 | projectCredentialName@16, CredentialEnvironment@17, CommandRequest@37, CommandResult@38, ManagedCommand@39, developmentEnvironment@40, redactOutput@45, localNetworkFailure@53, isGitStatus@72, commandProfile@82, AgentCommands@150, AgentCommands.probe@154, AgentCommands.supported@170, AgentCommands.certificateRuntime@171, AgentCommands.executable@174, AgentCommands.packageManager@188, AgentCommands.environmentDetails@192, AgentCommands.spawnManaged@204, AgentCommands.execute@228 |
| `electron/main/ai/agentEdits.ts` | 06 | PRJ-03 | versionOf@11, EditProposal@12, Record@14, PreparedEdit@15, AgentEdits@17, AgentEdits.verify@20, AgentEdits.snapshot@31, AgentEdits.save@48, AgentEdits.prepare@53, AgentEdits.contents@67, AgentEdits.directoryContents@72, AgentEdits.prepareDirectory@78, AgentEdits.treeSnapshot@84, AgentEdits.authorizeTree@107, AgentEdits.prepareTree@112, AgentEdits.replaceTree@134, AgentEdits.replaceItem@151, AgentEdits.replace@159, AgentEdits.apply@172, AgentEdits.history@211, AgentEdits.review@218, AgentEdits.revert@225, AgentEdits.modifyDirectory@236 |
| `electron/main/ai/agentEfficiency.ts` | 06 | AG-04 | AgentPhase@4, AgentEfficiencySummary@5, agentPhase@21, AgentEfficiencyTracker@27, AgentEfficiencyTracker.contextReset@44, AgentEfficiencyTracker.observe@45, AgentEfficiencyTracker.round@66, AgentEfficiencyTracker.toolDuration@72, AgentEfficiencyTracker.finish@73 |
| `electron/main/ai/agentTools.ts` | 06 | PRJ-03, PRJ-05 | AgentTools@71, AgentTools.dispose@83, AgentTools.create@84 |
| `electron/main/ai/aiConfiguration.ts` | 05 | AI-04 | AIConfiguration@9, AIConfiguration.status@15, AIConfiguration.result@25, AIConfiguration.run@26, AIConfiguration.load@31, AIConfiguration.getStatus@36, AIConfiguration.mediaCredential@39, AIConfiguration.usageAccountId@44, AIConfiguration.getActiveConfiguration@49, AIConfiguration.test@59, AIConfiguration.activate@86, AIConfiguration.selectModel@105, AIConfiguration.remove@117 |
| `electron/main/ai/antigravityACP.ts` | 05 | AI-07 | RpcId@19, RpcMessage@20, RpcPending@21, JsonObject@24, antigravityClientModel@26, personalPlan@31, sessionFeature@38, safeACPMessage@42, antigravityMeaningfulACPUpdate@56, antigravityToolProgressKey@64, antigravityEnvironment@69, parseAntigravityModels@74, parseAntigravityUsageData@92, effortTier@124, optionValues@133, AntigravityEffortSetting@142, effortOption@143, parseAntigravityModelEfforts@171, parseAntigravityModelEffortDefaults@181, antigravityEffortSetting@188, AntigravityACPClient@192, AntigravityACPClient.receive@236, AntigravityACPClient.fail@271, AntigravityACPClient.request@276, AntigravityACPClient.respond@289, AntigravityACPClient.notify@293, AntigravityACPClient.detachAbort@296, AntigravityACPClient.close@297, ACPConnection@320, WarmSession@324, AntigravityACPService@325, AntigravityACPService.findCommand@356, AntigravityACPService.discover@367, AntigravityACPService.loadCache@380, AntigravityACPService.persistCache@403, AntigravityACPService.status@414, AntigravityACPService.currentStatus@432, AntigravityACPService.refreshUsage@441, AntigravityACPService.aiStatus@446, AntigravityACPService.start@461, AntigravityACPService.login@479, AntigravityACPService.logout@506, AntigravityACPService.commandAction@527, AntigravityACPService.refreshCatalog@550, AntigravityACPService.catalog@566, AntigravityACPService.observeModes@575, AntigravityACPService.loadCatalog@579, AntigravityACPService.connect@637, AntigravityACPService.listSessions@687, AntigravityACPService.keep@696, AntigravityACPService.releaseSession@703, AntigravityACPService.closeIdle@711, AntigravityACPService.shutdown@712, AntigravityACPService.acquireRequest@717, AntigravityACPService.supportsEffortCached@730, AntigravityACPService.effortSettingCached@734, AntigravityACPService.observeModelConfiguration@738, AntigravityACPService.observeRuntimeConfiguration@762, AntigravityACPService.mapError@775, AntigravityGeneralWorkspace@789, AntigravityGeneralWorkspace.authorize@792, appVersion@809 |
| `electron/main/ai/apiErrors.ts` | 05 | AI-19 | billingErrorMessage@2 |
| `electron/main/ai/applicationAutomation.ts` | 08 | DESK-08 | TaskStatus@10, Drivers@11, Services@12, AutomationCommand@21, relevantTools@33, canonical@43, explicitVisualTarget@49, ApplicationAutomation@56, ApplicationAutomation.client@62, ApplicationAutomation.control@70, ApplicationAutomation.stop@78, ApplicationAutomation.credential@79, ApplicationAutomation.status@87, ApplicationAutomation.run@98, ApplicationAutomation.execute@110 |
| `electron/main/ai/applicationTools.ts` | 08 | Supporting reference | createApplicationTools@13, policies@47, combineTools@52 |
| `electron/main/ai/approvedFileTools.ts` | 06 | PRJ-02 | readableAttachmentLines@14, createApprovedFileTools@21 |
| `electron/main/ai/artifactService.ts` | 04 | CHAT-06 | ArtifactService@10, ArtifactService.ready@13, ArtifactService.path@14, ArtifactService.prepareProviderOutput@26, ArtifactService.location@37, ArtifactService.imageInfo@39, ArtifactService.store@58, ArtifactService.remove@68, ArtifactService.read@73, ArtifactService.createAssetToken@81, ArtifactService.readAssetToken@91, ArtifactService.preview@98, GeneratedArtifactManager@107 |
| `electron/main/ai/artifactTools.ts` | 10 | TOOL-05 | pdf@18, structuredPackage@27, createArtifactTools@46 |
| `electron/main/ai/attachmentService.ts` | 04 | CHAT-05 | ImageDecoder@11, DocumentParser@12, WorkerResult@13, parseInWorker@14, parseDocument@23, decodeAttachmentImage@27, AttachmentService@32, AttachmentService.gate@34, AttachmentService.path@35, AttachmentService.checkStorage@39, AttachmentService.sanitizeName@48, AttachmentService.validateName@53, AttachmentService.import@54, AttachmentService.importPastedText@94, AttachmentService.replaceText@110, AttachmentService.preview@129, AttachmentService.original@134, AttachmentService.readStored@137, AttachmentService.prepare@161, AttachmentService.prepareForCodex@167 |
| `electron/main/ai/automationAudit.ts` | 08 | Supporting reference | safeAutomationDiagnostic@7, AutomationAuditEntry@25, AutomationAuditLog@28, AutomationAuditLog.recent@32, AutomationAuditLog.record@43, automationAuditPath@64 |
| `electron/main/ai/automationJournal.ts` | 08 | DESK-10 | AutomationRecord@23, fingerprint@24, AutomationBudgetReached@27, AutomationJournal@30, AutomationJournal.state@35, AutomationJournal.write@42, AutomationJournal.usage@48, AutomationJournal.budgetReason@52, AutomationJournal.reserve@58, AutomationJournal.setEnvironment@76, AutomationJournal.releaseEnvironment@79, AutomationJournal.pending@82, AutomationJournal.claimed@85, AutomationJournal.checkpoint@88, AutomationJournal.recover@92, AutomationJournal.begin@95, AutomationJournal.save@116 |
| `electron/main/ai/browserInspector.ts` | 03 | Supporting reference | BrowserViewport@5, LocalBrowserReport@6, resolveLocalBrowserURL@14, BrowserInspector@23, BrowserInspector.inspect@26 |
| `electron/main/ai/browserWorker.ts` | 03 | Supporting reference | runBrowserWorker@5 |
| `electron/main/ai/chatContextService.ts` | 06, 10 | PRJ-01, PRJ-07, TOOL-04 | selectRequestAttachments@38, Pickers@55, localToolPermissions@57, gateLocalTools@95, ChatContextService@116, ChatContextService.setVoiceProjectSource@118, ChatContextService.voiceProjectTools@120, ChatContextService.dispose@148, ChatContextService.setNativeActions@151, ChatContextService.voiceRegistryTools@152, ChatContextService.setVoiceVisualInputAllowed@156, ChatContextService.voiceVisualTools@157, ChatContextService.resolveNativeVoiceCommand@174, ChatContextService.setProjectIntelligence@181, ChatContextService.run@184, ChatContextService.execute@189, ChatContextService.prepare@337, relevantText@644 |
| `electron/main/ai/chatController.ts` | 04, 05, 06 | ADD-07, AG-01, AG-02, AI-17, CHAT-02, CHAT-04, TXT-01 | thirdPartyEffortKey@33, rememberThirdPartyEffort@37, contextFingerprint@42, ChatHooks@52, Generation@95, ChatController@96, ChatController.contextPolicy@97, ChatController.setVoicePaused@127, ChatController.beforeVoiceStep@136, ChatController.focusMedia@150, ChatController.executionProvider@164, ChatController.interactiveAntigravity@167, ChatController.isCodexSession@168, ChatController.childModel@172, ChatController.childProvider@173, ChatController.activeExecution@199, ChatController.recordSearchAttempts@200, ChatController.subagentRecords@207, ChatController.registerChildCancellation@210, ChatController.updateSubagent@214, ChatController.beforeAction@224, ChatController.checkpointTask@241, ChatController.timeline@276, ChatController.activity@285, ChatController.updateActivityOutput@307, ChatController.updateActivityLabel@316, ChatController.finishActivity@322, ChatController.stageChanges@338, ChatController.fullAccessApprovalAllowed@343, ChatController.approveVoiceOperation@347, ChatController.approve@354, ChatController.changeReverted@409, ChatController.current@423, ChatController.attachMedia@441, ChatController.mediaIntent@445, ChatController.importMedia@446, ChatController.mediaCommand@452, ChatController.createMediaMessage@477, ChatController.mediaTools@487, ChatController.selectedSessionId@506, ChatController.hasActiveExecutions@507, ChatController.workspaceExecuting@508, ChatController.invalidateWorkspaceContext@512, ChatController.interruptWorkspace@516, ChatController.getSession@526, ChatController.pendingApprovals@527, ChatController.workspaceReferences@530, ChatController.search@535, ChatController.initializeModel@539, ChatController.selectCursorModel@540, ChatController.setCursorModelNotice@549, ChatController.queueCursorModel@550, ChatController.setAutomationProgress@554, ChatController.proposeComputerAction@558, ChatController.applyPendingCursorModel@573, ChatController.snapshot@577, ChatController.answerHandsFree@587, ChatController.cancelHandsFreeReply@736, ChatController.clearHandsFreeContext@743, ChatController.save@744, ChatController.sessionChanged@751, ChatController.addAttachments@752, ChatController.addWorkspace@758, ChatController.consolidateWorkspace@765, ChatController.openWorkspace@773, ChatController.renameProject@802, ChatController.removeProject@806, ChatController.command@824, ChatController.switchTo@1002, ChatController.discardSessionState@1011, ChatController.publish@1017, ChatController.unreadCount@1024, ChatController.unreadCompletions@1025, ChatController.markViewed@1026, ChatController.phase@1033, ChatController.send@1038, ChatController.retry@1066, ChatController.start@1100, ChatController.maxConcurrent@1170, ChatController.drain@1171, ChatController.updateConcurrency@1172, ChatController.refreshNativeHistory@1174, ChatController.steerNative@1196, ChatController.generateNative@1205, ChatController.nativeQuestion@1264, ChatController.generateCursor@1279, ChatController.renderNativeTurn@1336, ChatController.generateAntigravity@1364, ChatController.generate@1416, ChatController.stop@1913, ChatController.stopSession@1951, ChatController.stopAll@1952, ChatController.clear@1957, ChatController.dispose@1975, resumeEvidence@1987, taskLineage@1995 |
| `electron/main/ai/chatGPTAuth.ts` | 05 | AI-02 | Session@24, Registration@26, StoredAccount@32, AccountIndex@34, ChatGPTOAuthCallbackListener@35, ChatGPTOAuthCallbackFactory@36, createLoopbackCallbackListener@38, ChatGPTVault@60, ChatGPTKeychainVault@72, ChatGPTKeychainVault.entry@73, ChatGPTKeychainVault.read@77, ChatGPTKeychainVault.write@86, ChatGPTKeychainVault.readIndex@89, ChatGPTKeychainVault.writeIndex@90, ChatGPTKeychainVault.readAccount@91, ChatGPTKeychainVault.writeAccount@92, ChatGPTKeychainVault.removeAccount@93, ChatGPTKeychainVault.readLegacySession@94, ChatGPTKeychainVault.readLegacyRegistration@95, ChatGPTKeychainVault.removeLegacy@96, ChatGPTAuth@107, ChatGPTAuth.selectedAccountId@111, ChatGPTAuth.load@120, ChatGPTAuth.loadAccounts@128, ChatGPTAuth.persistIndex@161, ChatGPTAuth.persistAccount@165, ChatGPTAuth.uniqueLabel@169, ChatGPTAuth.summary@179, ChatGPTAuth.status@187, ChatGPTAuth.beginAddAccount@207, ChatGPTAuth.retryAddAccount@217, ChatGPTAuth.cancelPendingAccount@224, ChatGPTAuth.confirmPendingAccount@230, ChatGPTAuth.reconnectAccount@248, ChatGPTAuth.authorize@258, ChatGPTAuth.verifyIDToken@315, ChatGPTAuth.verifyTokenClaims@318, ChatGPTAuth.verifyAccessBinding@336, ChatGPTAuth.fetchModels@351, ChatGPTAuth.requireAccount@365, ChatGPTAuth.refreshModels@376, ChatGPTAuth.selectModel@386, ChatGPTAuth.selectAccount@395, ChatGPTAuth.setAccountEnabled@405, ChatGPTAuth.renameAccount@414, ChatGPTAuth.removeAccount@424, ChatGPTAuth.accessToken@443, ChatGPTAuth.accessTokenForRound@457, ChatGPTAuth.refresh@468, ChatGPTAuth.activeModel@490, ChatGPTAuth.signOut@503 |
| `electron/main/ai/chatGPTErrors.ts` | 05 | AI-19 | ChatGPTErrorDetails@5, safeIdentifier@17, objectValue@32, withChatGPTErrorContext@39, safeResponseMetadata@43, chatGPTErrorDetails@49, logChatGPTError@76, chatGPTErrorMessage@88, chatGPTProviderError@123, chatGPTResponseError@133 |
| `electron/main/ai/claudeAPI.ts` | 05 | AI-06, AI-12 | ClaudeCapacities@23, ClaudeCredential@25, ClaudeCredentialStore@28, ClaudeCredentialStore.entry@29, ClaudeCredentialStore.read@34, ClaudeCredentialStore.write@40, ClaudeCredentialStore.remove@41, listClaudeModels@44, ClaudeAPIConfiguration@64, ClaudeAPIConfiguration.load@69, ClaudeAPIConfiguration.status@70, ClaudeAPIConfiguration.result@78, ClaudeAPIConfiguration.getStatus@79, ClaudeAPIConfiguration.getActiveConfiguration@80, ClaudeAPIConfiguration.test@87, ClaudeAPIConfiguration.activate@101, ClaudeAPIConfiguration.selectModel@112, ClaudeAPIConfiguration.remove@119, AnthropicBlock@125, AnthropicTool@126, imageBlock@127, anthropicJsonAsSse@132, ClaudeAPIProvider@143, ClaudeAPIProvider.testConnection@148, ClaudeAPIProvider.streamMessage@149 |
| `electron/main/ai/codexCLIService.ts` | 05, 06 | ADD-02, AI-03 | RpcId@15, RpcReply@16, Pending@17, safeRpcDetail@19, ThreadContext@29, canonicalDirectory@31, withinDirectory@43, CodexAppServerError@48, codexAppServerCapabilities@53, CODEX_FRAME_BYTES@57, codexRequest@58, CodexAppServerProcess@63, CodexAppServerProcess.onNotification@88, CodexAppServerProcess.onServerRequest@89, CodexAppServerProcess.request@91, CodexAppServerProcess.notify@107, CodexAppServerProcess.respond@109, CodexAppServerProcess.rejectRequest@117, CodexAppServerProcess.close@119, CodexAppServerProcess.write@130, CodexAppServerProcess.writeLine@134, CodexAppServerProcess.consume@139, CodexAppServerProcess.oversized@177, CodexAppServerProcess.failAll@194, CodexAppServerSession@200, mapEffort@212, normalizeCodexModel@219, codexPathDirectories@236, environmentForCodex@241, codexLoginUsesChatGPT@251, candidatePaths@255, codexVersion@264, codexProbeError@273, CodexCLIService@284, CodexCLIService.claimThread@297, CodexCLIService.connection@302, CodexCLIService.shutdown@327, CodexCLIService.login@335, CodexCLIService.account@344, CodexCLIService.listThreads@350, CodexCLIService.readThread@368, CodexCLIService.isVoiceThread@373, CodexCLIService.assertChatScope@380, CodexCLIService.assertChatThread@383, CodexCLIService.turns@390, CodexCLIService.items@394, CodexCLIService.onStatus@421, CodexCLIService.invalidate@426, CodexCLIService.status@431, CodexCLIService.verifyRuntime@454, CodexCLIService.loadModels@502, CodexCLIService.openSession@520, CodexCLIService.supportsEffort@529, CodexCLIService.supportsEffortCached@534, CodexCLIService.launchSession@539, CodexCLIService.findExecutable@565, CodexCLIService.publish@572, CodexCLIService.cache@578 |
| `electron/main/ai/codexComputerTools.ts` | 05 | Supporting reference | cuaTools@10, cuaToolNames@17, nativeComputerDefinitions@18, NativeComputerCalls@28, NativeComputerCalls.accept@35, NativeComputerCalls.stop@36, NativeComputerCalls.dispatch@38, NativeComputerCalls.execute@58, voiceProfile@81, verifyVoiceProfile@89 |
| `electron/main/ai/codexCua.ts` | 08 | Supporting reference | CUA_PLUGIN@5, CuaBinding@6, CuaUnavailable@7, CuaPolicyDenied@8, CuaCall@9, ToolContext@11, ContextEntry@12, Access@13, Origins@14, Config@15, Requirements@21, deniedOrigin@25, cuaConfig@37, authorizeCua@46, CodexCua@64, CodexCua.forget@67, CodexCua.open@75, CodexCua.context@93, CodexCua.check@111, CodexCua.application@124, CodexCua.registration@175 |
| `electron/main/ai/codexVoiceAutomation.ts` | 07 | VO-08 | Selection@12, PendingSearch@13, VoiceSession@20, CodexVoiceProgress@28, CodexVoiceOptions@38, ActiveTask@48, finalReport@56, observationOnly@69, searchFollowup@77, CodexVoiceAutomation@94, CodexVoiceAutomation.run@99, CodexVoiceAutomation.execute@128, CodexVoiceAutomation.control@253, CodexVoiceAutomation.steer@265, CodexVoiceAutomation.cancel@268, CodexVoiceAutomation.disconnect@274, CodexVoiceAutomation.end@277 |
| `electron/main/ai/codingPractice.ts` | 19 | Supporting reference | Case@9, codingChallenges@10, CodingPracticeRunner@17, CodingPracticeRunner.run@19, CodingPracticeRunner.runCases@23 |
| `electron/main/ai/commandCertificates.ts` | 06 | AG-07 | installedCertificatePath@11, publicCertificateBundle@21, pythonBundles@29, commandCertificatePaths@52, commandCertificateFailure@84 |
| `electron/main/ai/commandFileAccess.ts` | 13 | Supporting reference | validateCommandReadPaths@8, validateCommandWritePaths@27, CommandFilesystemDenial@50, commandFilesystemDenial@60 |
| `electron/main/ai/companionRouting.ts` | 03 | Supporting reference | CompanionConversation@7, companionChannels@8, routeCompanionRequest@13 |
| `electron/main/ai/contextBudget.ts` | 06 | AG-01 | FittedHistory@5, promptContent@13, historyEntrySize@18, compactRecentMessage@23, summarizeOlderMessages@35, fitConversationHistory@73, compactConversationHistoryText@110, recentContext@119 |
| `electron/main/ai/contextEngineRuntime.ts` | 19 | Supporting reference | ContextConfirmation@7, rememberPromptUsage@12, latestPromptUsage@16, contextConfirmations@20, confirmedTokensFor@24, rememberContextConfirmation@28, contextDecisionFor@32, probeLocalContext@47 |
| `electron/main/ai/contextManager.ts` | 06 | AG-01 | estimateTokens@23, isContextError@29, ContextManager@39, ContextManager.configurePrompt@71, ContextManager.publish@81, ContextManager.requestBudget@82, ContextManager.releaseReservation@88, ContextManager.estimate@89, ContextManager.updateWindow@93, ContextManager.attempt@99, ContextManager.reserve@105, ContextManager.record@123, ContextManager.failedCall@147, ContextManager.checkpoint@153, ContextManager.fit@162, ContextManager.pinnedEntries@240, ContextManager.summarize@248 |
| `electron/main/ai/continuationController.ts` | 06 | AG-03 | CONTINUE_TASK@8, stable@10, ContinuationController@20, ContinuationController.emit@36, ContinuationController.stop@37, ContinuationController.canContinue@42, ContinuationController.recoverTransport@43, ContinuationController.continue@47, ContinuationController.beginCompaction@55, ContinuationController.context@63, ContinuationController.batch@64, ContinuationController.operationKey@65, ContinuationController.isReplay@66, ContinuationController.previousAttempt@67, ContinuationController.operationStarted@71, ContinuationController.operationFinished@85, continuationFor@113 |
| `electron/main/ai/conversationRepository.ts` | 04, 13 | CHAT-01, CHAT-09, SYS-04 | sessionSchema@19, Conversation@20, librarySchema@21, ConversationLibrary@22, newConversation@23, ConversationStorage@28, ConversationRepository@29, ConversationRepository.load@32, ConversationRepository.save@76, ConversationRepository.archive@82 |
| `electron/main/ai/copilotCLIAuth.ts` | 05 | AI-09 | copilotCandidates@11, loginDeviceCode@14, CopilotCLIAuth@17, CopilotCLIAuth.discover@24, CopilotCLIAuth.start@38, CopilotCLIAuth.cancel@68 |
| `electron/main/ai/copilotService.ts` | 05, 06 | ADD-04, AI-09 | StoredQuota@15, parseCopilotUsage@16, copilotEnvironment@35, CopilotService@39, CopilotService.cliEnvironment@58, CopilotService.beginRequest@64, CopilotService.shutdown@70, CopilotService.cachePath@73, CopilotService.cachedAIStatus@77, CopilotService.persistAIStatus@94, CopilotService.cachedUsage@98, CopilotService.persistUsage@115, CopilotService.load@119, CopilotService.save@126, CopilotService.dispose@127, CopilotService.create@132, CopilotService.active@150, CopilotService.identity@166, CopilotService.aiStatus@167, CopilotService.command@193, CopilotService.runCommand@200, CopilotService.refreshUsage@269, CopilotService.connectCLI@291, CopilotService.add@301, CopilotService.github@307 |
| `electron/main/ai/credentialService.m` | 13 | SYS-02 | rlimit |
| `electron/main/ai/credentialStore.ts` | 13 | SYS-02 | credentialSchema@7, AICredential@11, CredentialStore@12, credentialServiceName@18, KeychainCredentialStore@23, KeychainCredentialStore.entry@24, KeychainCredentialStore.read@32, KeychainCredentialStore.write@39, KeychainCredentialStore.remove@42 |
| `electron/main/ai/cursorACP.ts` | 05 | AI-08 | CursorCommandResult@28, CursorCommandOptions@29, CursorCommandRunner@30, displayModelId@34, parseCursorModels@44, cursorACPArguments@109, JsonRpc@112, CursorACPClientConnection@113, CursorACPClientFactory@114, classifyACPMessage@115, cursorMeaningfulACPUpdate@123, cursorInvocation@136, executablePath@149, cursorEnvironment@161, ACPClient@170, ACPClient.setSignal@182, ACPClient.fail@216, ACPClient.receive@217, ACPClient.request@251, ACPClient.notify@265, ACPClient.permissionAnswered@269, ACPClient.respond@270, ACPClient.respondError@271, ACPClient.close@272, CursorConnection@284, CursorACPService@290, CursorACPService.takeSession@294, CursorACPService.track@301, CursorACPService.finish@302, CursorACPService.releaseSession@310, CursorACPService.shutdown@311, CursorACPService.readPersistedStatus@348, CursorACPService.persistStatus@368, CursorACPService.discoverConfigurations@379, CursorACPService.environment@396, CursorACPService.discoverModels@397, CursorACPService.cachedStatus@412, CursorACPService.rememberConfigurations@415, CursorACPService.status@422, CursorACPService.readStatus@441, CursorACPService.login@497, CursorACPService.logout@513, CursorACPService.getCommand@524, plainHistory@527, acpImage@543, CursorActivityChunk@548, cursorActivityChunk@551, cursorEffectiveModel@571, cursorModelConfig@584, configureCursorSessionModel@597, cursorVariantDiagnostic@653, CursorACPProvider@672, CursorACPProvider.testConnection@689, CursorACPProvider.streamMessage@690 |
| `electron/main/ai/cursorCommandServer.ts` | 06 | ADD-03 | CursorCommandServer@20, CursorCommandServer.ownsPermission@30, CursorCommandServer.start@37, CursorCommandServer.call@83, CursorCommandServer.close@107 |
| `electron/main/ai/cursorGeneralWorkspace.ts` | 05 | AI-08 | CursorGeneralWorkspace@14, CursorGeneralWorkspace.authorize@17, CursorGeneralWorkspace.assertGrant@67 |
| `electron/main/ai/cursorInteractions.ts` | 05 | AI-08 | Binding@11, CursorTodo@16, Result@17, cursorQuestion@19, cursorTodos@37, toolPaths@46, safeTarget@57, cursorPermission@69 |
| `electron/main/ai/cursorTerminal.ts` | 06 | ADD-03 | Terminal@15, TerminalApproval@16, CursorTerminalBridge@19, CursorTerminalBridge.execute@34, CursorTerminalBridge.supported@39, CursorTerminalBridge.dispose@40, CursorTerminalBridge.permission@42, CursorTerminalBridge.safePath@49, CursorTerminalBridge.normalizeCommand@62, CursorTerminalBridge.validateCwd@75, CursorTerminalBridge.create@82, CursorTerminalBridge.prepareGit@119, CursorTerminalBridge.get@167, CursorTerminalBridge.output@173, CursorTerminalBridge.waitForExit@177, CursorTerminalBridge.kill@182, CursorTerminalBridge.release@183 |
| `electron/main/ai/developmentServer.ts` | 06 | AG-08 | DevelopmentServerFailureKind@11, classifyDevelopmentServerFailure@12, developmentScriptArguments@21, loopbackURL@27, loopbackCandidates@33, advertisedLoopbackURL@38, advertisedLoopbackPort@42, reserveLoopbackPort@46, DevelopmentServerInfo@54, RunningServer@55, ServerOptions@59, DevelopmentServerService@61, DevelopmentServerService.start@67, DevelopmentServerService.launch@76, DevelopmentServerService.live@132, DevelopmentServerService.remove@133, DevelopmentServerService.probe@134, DevelopmentServerService.reachable@137, DevelopmentServerService.get@144, DevelopmentServerService.verifyReachable@154, DevelopmentServerService.stop@163, DevelopmentServerService.stopAll@173, DevelopmentServerService.stopOwned@178, DevelopmentServerService.info@181, DevelopmentServerService.diagnostic@182 |
| `electron/main/ai/documentWorker.ts` | 10 | TOOL-05 | checkArchive@5, xmlValue@14, inlineText@24, spreadsheet@28, extract@55, image@79 |
| `electron/main/ai/engineSupportRuntime.ts` | 19 | Supporting reference | commandOutput@14, localEngineReport@21 |
| `electron/main/ai/filesystemErrors.ts` | 03 | Supporting reference | FilesystemFailureReason@4, FilesystemAccessError@8, filesystemToolError@18 |
| `electron/main/ai/ggufTokenCount.ts` | 19 | EX-04 | parseTokenCount@6, countGgufTokens@14 |
| `electron/main/ai/gitCommitReview.ts` | 06 | PRJ-05 | GitRunner@12, StagedFileReview@13, StagedCommitReview@14, failure@16, git@24, gitStream@39, sha256@59, diffChunks@61, assertCompleteStagedReview@115, retryStagedReviewChunk@135, stagedPaths@153, stagedMetadata@163, inspectStagedCommit@184, assertStagedCommitUnchanged@218 |
| `electron/main/ai/gitIdentity.ts` | 06 | PRJ-05 | GitIdentityField@5, GitIdentity@7, GitConfigResult@8, GitConfigRunner@9, gitIdentityEnvironment@14, parseGitIdentityField@26, GitIdentityService@53, GitIdentityService.read@55 |
| `electron/main/ai/llamaServer.ts` | 19 | EX-04 | llamaServerEndpoint@16, llamaRequestStarted@20, llamaRequestFinished@21, ensureLlamaServer@23, stopLlamaServer@47 |
| `electron/main/ai/localActivityBridge.ts` | 03 | Supporting reference | AvatarActivityTarget@4, LocalActivityBridge@12, LocalActivityBridge.authorized@16, LocalActivityBridge.matches@19, LocalActivityBridge.retire@22, LocalActivityBridge.reset@27, LocalActivityBridge.phase@34, LocalActivityBridge.activity@47, LocalActivityBridge.ended@50 |
| `electron/main/ai/localBrowserVerification.ts` | 06 | AG-08 | LocalBrowserVerificationService@12, LocalBrowserVerificationService.dispose@15, LocalBrowserVerificationService.inspect@16 |
| `electron/main/ai/localCompanion.ts` | 19 | EX-06 | readLlamaValidation@13, localCompanionProvider@22, localChatProvider@49, localCompanionSettings@75 |
| `electron/main/ai/localInferenceSlots.ts` | 19 | Supporting reference | LocalInferenceSlots@4, LocalInferenceSlots.acquire@7, LocalInferenceSlots.release@20, localInferenceSlots@27 |
| `electron/main/ai/mlxDirectFiles.ts` | 19 | Supporting reference | DirectFileRequest@9, directFileRequest@17, createDraftSchema@50, editDraftSchema@51, FileDraft@52, DraftFile@53, literalEdit@54, executeDirectFile@67 |
| `electron/main/ai/mlxInference.ts` | 19 | EX-05 | MLXInference@10, MLXInference.list@19, MLXInference.status@20, MLXInference.diagnostic@21, MLXInference.metadata@22, MLXInference.hash@27, MLXInference.fingerprint@33, MLXInference.verifyIdentity@42, MLXInference.worker@46, MLXInference.activate@91, MLXInference.call@123, MLXInference.cancel@158 |
| `electron/main/ai/mlxProjectAnalysis.ts` | 19 | Supporting reference | MLX_PROJECT_READS@7, projectAnalysisRequest@8, mlxReadOnlyTools@15, ReadEvidence@44, analyzeMLXProject@47 |
| `electron/main/ai/mlxProjectTools.ts` | 19 | EX-06 | AdaptedProjectTools@9, guardProjectTools@13, projectToolsForLocalModel@62, localProjectTools@97, prepareLocalToolInput@106, guardMLXTools@127, mlxProjectTools@128 |
| `electron/main/ai/mlxWorker.ts` | 19 | EX-05 | mlxWorker@2 |
| `electron/main/ai/modelLimits.ts` | 03 | Supporting reference | Module, document or configuration |
| `electron/main/ai/nativeActionRegistry.ts` | 07 | VO-08 | nativeActionResultSchema@30, NativeActionMetadata@33, NativeActionOptions@50, ActionState@65, NativeActionRegistry@68, NativeActionRegistry.register@70, NativeActionRegistry.definitions@134, NativeActionRegistry.createTools@136, NativeActionRegistry.execute@242, requireOnlineSession@612, DeterministicPlanStep@616, DeterministicPlan@617, resolveDeterministicPlan@619, extractExactQuotedText@682, diagnosticArguments@688, classifyAutomationError@696, resolveRequestedModel@705, matchesExactQuotedText@717, hasExplicitSubmitIntent@722, hasExplicitLocalSendIntent@729 |
| `electron/main/ai/ollamaService.ts` | 19 | EX-03 | cardValue@12, cardNumber@15, readModelCard@19, installedMacVoices@33, ndjson@44, OllamaService@66, OllamaService.url@71, OllamaService.endpointFor@75, OllamaService.call@76, OllamaService.ggufPath@101, OllamaService.modelDetails@115, OllamaService.status@122, OllamaService.pullModel@138, OllamaService.cancelPull@150, OllamaService.deleteModel@151 |
| `electron/main/ai/ollamaTextTools.ts` | 19 | Supporting reference | TextToolCall@3, textToolCalls@11, taggedBlocks@24, untaggedBlock@34, wholeJsonBlock@42, readCall@49, isPlainObject@65, parseUniqueJson@69 |
| `electron/main/ai/onlineIsolation.ts` | 06 | ADD-06 | ONLINE_SELECTION_REQUIRED@5, requireOnlineProvider@7, requireOnlineHistory@11, onlineContextSettings@21 |
| `electron/main/ai/openAIAutomation.ts` | 08 | DESK-08 | decisionSchema@10, AutomationDecision@14, decisionFormat@15, plannerInstructions@18, Usage@19, AutomationUnavailable@20, providerFailure@22, VisualDriver@37, OpenAIAutomation@45, OpenAIAutomation.agent@51, OpenAIAutomation.dispose@54, OpenAIAutomation.monitorEnvironment@55, OpenAIAutomation.environment@70, OpenAIAutomation.next@90, OpenAIAutomation.visual@141 |
| `electron/main/ai/openAIConnection.ts` | 05 | AI-04 | ConnectionResult@7, ConnectionTester@8, OpenAIConnection@11, OpenAIConnection.test@13 |
| `electron/main/ai/operationRisk.ts` | 03 | Supporting reference | classifyOperation@7, classifyCommandOperation@17 |
| `electron/main/ai/outputRecovery.ts` | 06 | AG-03 | CONTINUATION_INSTRUCTIONS@3, visibleOutputText@5, recoverableOutput@10 |
| `electron/main/ai/ownedProcess.ts` | 06, 13 | AG-08, SYS-05 | ownsDetachedProcess@5, managedProcessLifecycle@13 |
| `electron/main/ai/progressDeadline.ts` | 03 | Supporting reference | ProgressDeadline@2, ProgressDeadline.touch@6, ProgressDeadline.clear@11, ProgressDeadline.pause@12, ProgressDeadline.resume@13 |
| `electron/main/ai/projectAcademy.ts` | 19 | Supporting reference | projectScenarioPrompt@21, createProjectAcademyFixture@24, ProjectAcademyRunner@58, ProjectAcademyRunner.ready@60, ProjectAcademyRunner.run@61 |
| `electron/main/ai/projectCommandLease.ts` | 06 | Supporting reference | ProjectCommandLease@4, ProjectCommandLease.acquire@8, ProjectCommandLease.release@28, projectCommandLease@36 |
| `electron/main/ai/projectEditorService.ts` | 06 | PRJ-06 | ProjectEditorService@11, ProjectEditorService.authorize@14, ProjectEditorService.run@23, ProjectEditorService.open@35 |
| `electron/main/ai/projectGitService.ts` | 06 | PRJ-04 | GitResult@22, Listener@23, RepositoryWatch@24, countGitChanges@27, ProjectGitService@40, ProjectGitService.executable@46, ProjectGitService.git@53, ProjectGitService.checked@67, ProjectGitService.metadata@71, ProjectGitService.snapshot@79, ProjectGitService.watchPaths@102, ProjectGitService.schedule@121, ProjectGitService.refresh@126, ProjectGitService.release@150, ProjectGitService.observe@155, ProjectGitService.authorize@161, ProjectGitService.releaseOwner@176, ProjectGitService.run@177, ProjectGitService.guard@258, ProjectGitService.dispose@290 |
| `electron/main/ai/projectGuidedLearning.ts` | 19 | Supporting reference | Probe@17, Lesson@19, runProjectGuidedLearning@23 |
| `electron/main/ai/projectIntelligence.ts` | 19 | Supporting reference | ProjectIndexScope@15, Manifest@20, ProjectIntelligence@24, ProjectIntelligence.dispose@27, ProjectIntelligence.observe@28, ProjectIntelligence.key@48, ProjectIntelligence.save@52, ProjectIntelligence.load@57, ProjectIntelligence.embed@70, ProjectIntelligence.index@79, ProjectIntelligence.refresh@85, ProjectIntelligence.search@165, ProjectIntelligence.instructions@189, ProjectIntelligence.configurations@214, ProjectIntelligence.createTools@239 |
| `electron/main/ai/projectSearch.ts` | 06 | Supporting reference | SearchMode@4, matchingLines@5, globMatcher@32 |
| `electron/main/ai/projectTools.ts` | 06 | PRJ-02 | withinDeadline@19, supportsProjectTools@28, createProjectTools@34 |
| `electron/main/ai/projectWorkflow.ts` | 06 | AG-04 | verifiedToolResult@10, projectWorkflowTools@23 |
| `electron/main/ai/protocolContext.ts` | 06 | PRJ-07 | ContextProtocol@4, protocolTokens@6, evidence@10, fitProtocolContext@31 |
| `electron/main/ai/providerTransport.ts` | 05 | AI-19 | requestPolicy@11, withRequestPolicy@12, providerAgentOptions@16, providerFetch@28 |
| `electron/main/ai/providerUsageService.ts` | 05 | AI-18 | SecretEntry@13, ProviderUsageService@21, ProviderUsageService.configure@29, ProviderUsageService.remove@32, ProviderUsageService.snapshot@33, ProviderUsageService.json@60, ProviderUsageService.retrieve@67, ProviderUsageService.safeError@153, ProviderUsageService.usageReport@158 |
| `electron/main/ai/realtimeTools.ts` | 10 | TOOL-01, TOOL-03 | makeDefinition@34, validateTimezone@39, dateFields@47, duration@55, isLocalSearchIntent@60, isExplicitWebSearch@67, requiresWebSearch@75, createRealtimeTools@82 |
| `electron/main/ai/requestRecovery.ts` | 06 | AG-03 | recoverProviderRequest@11 |
| `electron/main/ai/requestTools.ts` | 06 | Supporting reference | rank@9, requestTools@20 |
| `electron/main/ai/responseAccumulator.ts` | 03 | Supporting reference | ResponseAccumulator@7, ResponseAccumulator.accept@14, ResponseAccumulator.remainingText@58 |
| `electron/main/ai/responseBody.ts` | 03 | Supporting reference | readResponseBytes@3 |
| `electron/main/ai/responseStreamError.ts` | 06 | Supporting reference | responseStreamError@7 |
| `electron/main/ai/responseWatchdog.ts` | 13 | SYS-05 | ResponseWatchdog@4, ResponseWatchdog.arm@10, ResponseWatchdog.connecting@14, ResponseWatchdog.connected@15, ResponseWatchdog.event@16, ResponseWatchdog.metrics@17, ResponseWatchdog.dispose@18 |
| `electron/main/ai/searchRecovery.ts` | 10 | TOOL-04 | SearchOutcome@7, searchRecoveryGuidance@8, createSearchRecovery@11, SearchRecovery@51 |
| `electron/main/ai/searxngRuntime.ts` | 10 | TOOL-02 | searxngEngines@11, SearxngRuntime@13, SearxngRuntime.status@26, SearxngRuntime.initialize@27, SearxngRuntime.provision@31, SearxngRuntime.install@36, SearxngRuntime.start@57, SearxngRuntime.launch@71, SearxngRuntime.health@118, SearxngRuntime.monitor@122, SearxngRuntime.recover@131, SearxngRuntime.stop@138, SearxngRuntime.stopProcess@143, SearxngRuntime.restart@156, SearxngRuntime.dispose@157, SearxngRuntime.search@158 |
| `electron/main/ai/secureCredentialEntry.ts` | 13 | SYS-02 | Request@4, Transport@5, SecureCredentialEntries@34, SecureCredentialEntries.entry@37, credentialEntry@57 |
| `electron/main/ai/slashCommandService.ts` | 04, 06 | AG-04, CHAT-08 | SearchRoot@14, metadata@16, words@28, expandCommand@31, SlashCommandService@45, SlashCommandService.globalApproved@50, SlashCommandService.authorizeGlobals@57, SlashCommandService.revokeGlobals@63, SlashCommandService.roots@64, SlashCommandService.safeDirectory@86, SlashCommandService.readDefinition@95, SlashCommandService.scan@111, SlashCommandService.list@144, SlashCommandService.invocation@161, SlashCommandService.inspect@174, SlashCommandService.resolve@202 |
| `electron/main/ai/sourceSyntax.ts` | 03 | Supporting reference | SourceSyntax@4, checkSourceSyntax@7, requireValidSource@33 |
| `electron/main/ai/streamRecovery.ts` | 06 | Supporting reference | StreamFault@11, causes@15, causeCode@26, streamFaultTiming@33, transportFailureMessage@38, safeExceptionMetadata@48, reportTransportFailure@53, classifyStreamFailure@74, recoverableStreamFailure@103, streamRecoveryPause@109 |
| `electron/main/ai/subagentBudget.ts` | 06 | Supporting reference | SubagentBudgetLedger@6, SubagentBudgetLedger.configureContext@28, SubagentBudgetLedger.sync@35, SubagentBudgetLedger.stop@43, SubagentBudgetLedger.reserve@47, SubagentBudgetLedger.settle@64, SubagentBudgetLedger.interrupted@81 |
| `electron/main/ai/subagentCoordinator.ts` | 06 | AG-05 | Worker@37, abortable@38, boundedStream@46, SubagentCoordinator@54, SubagentCoordinator.path@76, SubagentCoordinator.within@80, SubagentCoordinator.allowedTool@84, SubagentCoordinator.publish@88, SubagentCoordinator.view@89, SubagentCoordinator.ensure@101, SubagentCoordinator.authorizeWrites@106, SubagentCoordinator.spawn@112, SubagentCoordinator.enqueue@164, SubagentCoordinator.pump@177, SubagentCoordinator.cancel@189, SubagentCoordinator.execute@195, SubagentCoordinator.charges@350, SubagentCoordinator.currentFiles@351, SubagentCoordinator.tools@358 |
| `electron/main/ai/subagentExecutionBudget.ts` | 06 | AG-05 | SubagentExecutionBudget@6, SubagentExecutionBudget.sync@30, SubagentExecutionBudget.finalize@34, SubagentExecutionBudget.prepareRequest@37, SubagentExecutionBudget.toolAttempt@45, SubagentExecutionBudget.batchLimited@51, SubagentExecutionBudget.digest@56, SubagentExecutionBudget.coverage@57, SubagentExecutionBudget.toolResult@75, SubagentExecutionBudget.coverageSummary@87 |
| `electron/main/ai/subagentResultParser.ts` | 06 | Supporting reference | UnknownRecord@3, ParsedSubagentResult@4, references@14, findings@29, jsonCandidates@41, normalized@61, parseSubagentResult@83 |
| `electron/main/ai/subagentWorkflow.ts` | 06 | AG-05 | workflowSubagentRequirements@6 |
| `electron/main/ai/taskNotifications.ts` | 04, 06 | ADD-07, UI-04 | ApprovalRoute@7, TaskNotice@8, PendingApproval@9, Ledger@10, TaskNotifications@13, TaskNotifications.badge@30, TaskNotifications.settingsChanged@31, TaskNotifications.renderBadge@32, TaskNotifications.renderMacDockBadge@56, TaskNotifications.persist@81, TaskNotifications.present@85, TaskNotifications.approval@96, TaskNotifications.reconcile@105, TaskNotifications.pendingCount@116, TaskNotifications.completed@117 |
| `electron/main/ai/thirdPartyInference.ts` | 05 | AI-10, AI-11, AI-12, AI-13, AI-14, AI-15, AI-17 | Secrets@40, capabilitiesFor@45, toolPreference@46, recordToolCheck@49, runtimeCapabilitiesFor@55, reasoningFor@71, toolsSupported@72, emptyProbeArguments@74, verifyAnthropicToolStream@81, privateAddress@115, cloudMetadataAddress@122, resolveSafeInferenceUrl@130, assertSafeInferenceUrl@147, ThirdPartyInferenceService@149, ThirdPartyInferenceService.entry@156, ThirdPartyInferenceService.readSecrets@160, ThirdPartyInferenceService.writeSecrets@165, ThirdPartyInferenceService.removeSecrets@166, ThirdPartyInferenceService.load@167, ThirdPartyInferenceService.persist@181, ThirdPartyInferenceService.safeConnections@187, ThirdPartyInferenceService.list@188, ThirdPartyInferenceService.active@189, ThirdPartyInferenceService.status@190, ThirdPartyInferenceService.get@203, ThirdPartyInferenceService.command@204, ThirdPartyInferenceService.run@277, ThirdPartyInferenceService.exportRedacted@278, ThirdPartyInferenceService.importRedacted@279, ThirdPartyInferenceService.secretFor@290, ThirdPartyInferenceService.headers@291, ThirdPartyInferenceService.secureFetch@301, ThirdPartyInferenceService.fetchForProvider@316, ThirdPartyInferenceService.endpoint@317, ThirdPartyInferenceService.anthropicEndpoint@318, ThirdPartyInferenceService.discover@319, ThirdPartyInferenceService.discoveryUnavailable@355, ThirdPartyInferenceService.test@356, ThirdPartyInferenceService.probe@404, ThirdPartyInferenceService.probeStreaming@431, ThirdPartyInferenceService.probeTools@463, ThirdPartyInferenceService.probeStreamingTools@497, ThirdPartyInferenceService.openAIClient@540, ThirdPartyInferenceService.awsConfig@569, ThirdPartyInferenceService.secretsForProvider@576, ThirdPartyInferenceService.endpointForProvider@577, ThirdPartyInferenceService.headersForProvider@578, ThirdPartyInferenceService.runtimeCapabilities@579, ThirdPartyInferenceService.verifyProjectTools@580, ThirdPartyInferenceService.openAIRequest@602, ThirdPartyInferenceService.streamOpenAI@603, ThirdPartyInferenceService.streamResponses@705, ThirdPartyInferenceService.streamBedrock@768, ThirdPartyInferenceService.streamGemini@841, ThirdPartyInferenceService.recordUsage@903, ThirdPartyInferenceService.recordReasoning@907, ProviderFailure@912, classify@913, responseFailure@929, defaultEndpoint@936, profileSystemPrompt@945, delegatedOutput@949, inferenceBudget@953, ThirdPartyAIProvider@960, ThirdPartyAIProvider.verifyProjectTools@970, ThirdPartyAIProvider.testConnection@971, ThirdPartyAIProvider.streamMessage@972 |
| `electron/main/ai/thirdPartyToolDiagnostics.ts` | 05 | AI-17 | CompletionStatus@8, ThirdPartyToolDiagnostics@15, ThirdPartyToolDiagnostics.request@36, ThirdPartyToolDiagnostics.response@45, ThirdPartyToolDiagnostics.executeBatch@55, ThirdPartyToolDiagnostics.complete@71 |
| `electron/main/ai/toolCallSession.ts` | 06 | AG-02 | ToolCallSession@19, ToolCallSession.guardRecovery@29, ToolCallSession.endRecoveryGuard@30, ToolCallSession.validateBatch@32, ToolCallSession.executeBatch@52, ToolCallSession.checkAccess@69, ToolCallSession.execute@79 |
| `electron/main/ai/toolOutcome.ts` | 06 | Supporting reference | Receipt@4, operationOutcome@6 |
| `electron/main/ai/toolOutput.ts` | 06 | Supporting reference | summarizeLog@5, limitToolOutput@11 |
| `electron/main/ai/unifiedAccounts.ts` | 05 | AI-01 | ProviderStatusTimeoutError@19, UnifiedAccounts@21, UnifiedAccounts.list@28, UnifiedAccounts.listForProvider@61, UnifiedAccounts.invalidate@67, UnifiedAccounts.isEnabled@68, UnifiedAccounts.bounded@74, UnifiedAccounts.model@80, UnifiedAccounts.collect@81 |
| `electron/main/ai/usageLedger.ts` | 05 | Supporting reference | apiUsageAccount@9, UsageLedger@10, UsageLedger.save@25, UsageLedger.forAccount@33, UsageLedger.record@34, UsageLedger.snapshot@43, UsageLedger.importHistory@44, UsageRecorder@72, UsageRecorder.publish@76, UsageRecorder.begin@77, UsageRecorder.metadata@84, UsageRecorder.finish@89, UsageRecorder.fail@106 |
| `electron/main/ai/voiceActionPlan.ts` | 07 | VO-08 | VoiceActionStep@4, VoiceActionPlan@5, dictatedConversation@14, resolveVoiceActionPlan@25, contextualControl@187, installedVoicePlan@197, matchesDictatedText@207, hasDictatedSubmitIntent@212 |
| `electron/main/ai/voiceDesktopActions.ts` | 08 | Supporting reference | installedReceipt@13, dictatedBrowserText@20, voiceDesktopActions@31 |
| `electron/main/ai/voiceProjectActions.ts` | 08 | Supporting reference | voiceProjectActions@19 |
| `electron/main/ai/webSearchService.ts` | 10 | TOOL-03 | SearchResult@24, hostDomain@33, privateIPv4@37, privateAddress@46, resolvePublicHost@59, decodeEntities@81, extractPublicLinks@92, pageText@108, ExtractedPage@118, OpenAIWebSearchEvidence@119, SearchCredentialStore@120, BraveSearchCredentialStore@122, BraveSearchCredentialStore.entry@123, BraveSearchCredentialStore.read@128, BraveSearchCredentialStore.write@135, BraveSearchCredentialStore.remove@136, WebSearchService@139, WebSearchService.configure@143, WebSearchService.localStatus@144, WebSearchService.assertInternet@145, WebSearchService.reconcile@149, WebSearchService.restartLocal@156, WebSearchService.rememberResults@160, WebSearchService.resultAt@167, WebSearchService.hasKey@171, WebSearchService.saveKey@172, WebSearchService.removeKey@173, WebSearchService.search@174, WebSearchService.fetchPage@236, WebSearchService.test@301, WebSearchService.testOpenAI@313, WebSearchService.searchOpenAI@381, WebSearchService.isOpenAIValidated@481, WebSearchService.clearOpenAIValidation@489, WebSearchService.markOpenAIValidated@491, WebSearchService.openAIValidationId@498, isPrivateWebAddress@503 |
| `electron/main/ai/workspaceGrants.ts` | 06 | AG-06 | WorkspaceGrant@16, WorkspaceGrants@20, WorkspaceGrants.list@32, WorkspaceGrants.save@33, WorkspaceGrants.remember@40, WorkspaceGrants.forget@43, WorkspaceGrants.clear@44 |
| `electron/main/ai/workspaceService.ts` | 06 | PRJ-01, PRJ-02 | SOURCE_EXTENSIONS@15, credentialNamedFile@26, sensitivePath@31, developerConfigurationPath@37, protectedMacPath@41, protectedMacRule@45, sensitiveContent@51, projectInstructionPath@53, supportedSource@57, FULL_MAC_WORKSPACE_ID@58, IndexedFile@59, Workspace@60, sameFolder@61, ProjectEntry@65, WorkspaceService@76, WorkspaceService.developerConfigurationPath@80, WorkspaceService.filesystemMode@81, WorkspaceService.approvedCredential@82, WorkspaceService.credentialApprovalTarget@91, WorkspaceService.withApprovedCredentialRead@99, WorkspaceService.gate@103, WorkspaceService.authorized@104, WorkspaceService.authorizedRoot@105, WorkspaceService.restore@106, WorkspaceService.connect@120, WorkspaceService.disconnect@140, WorkspaceService.rename@141, WorkspaceService.revoke@142, WorkspaceService.workspace@143, WorkspaceService.read@159, WorkspaceService.check@192, WorkspaceService.safePath@196, WorkspaceService.metadata@263, WorkspaceService.directory@270, WorkspaceService.structure@288, WorkspaceService.editTarget@309, WorkspaceService.commandRoot@316, WorkspaceService.commandDirectory@317, WorkspaceService.readRange@324, WorkspaceService.search@340, WorkspaceService.refresh@396, WorkspaceService.browse@429, WorkspaceService.source@439, WorkspaceService.retrieve@446 |

### electron/main/applicationDetection

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `electron/main/applicationDetection/applicationDetectionController.ts` | 08 | Supporting reference | ApplicationDetectionController@7, ApplicationDetectionController.isAllowed@10, ApplicationDetectionController.requireAccess@11, ApplicationDetectionController.guarded@15, ApplicationDetectionController.active@27, ApplicationDetectionController.running@28, ApplicationDetectionController.snapshot@29, ApplicationDetectionController.preview@30 |
| `electron/main/applicationDetection/macOSApplicationDetectionService.ts` | 08 | Supporting reference | ApplicationDetectionService@5, MacOSApplicationDetectionService@33, MacOSApplicationDetectionService.snapshot@42, MacOSApplicationDetectionService.getActiveApplication@49, MacOSApplicationDetectionService.getRunningApplications@50 |

### electron/main/desktop

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `electron/main/desktop/approvedWindowDriver.ts` | 08 | DESK-06 | WindowDriverServices@13, selectedTab@32, approvedWindowDriver@37 |
| `electron/main/desktop/authorizedApplications.ts` | 08 | DESK-02 | Preferences@6, isInstalledAuthorized@8, AuthorizedApplications@13, AuthorizedApplications.run@22 |
| `electron/main/desktop/backgroundBrowserDOM.ts` | 08 | DESK-07 | backgroundSearch@2, searchForm@27, observeBackgroundSearchScript@45, backgroundSearchScript@48 |
| `electron/main/desktop/codexComputerTools.ts` | 08 | DESK-08 | CodexBrowserTarget@13, SearchRetryScope@24, CodexComputerTurnOptions@26, CodexComputerTurn@44, definition@81, sameWindow@86, samePage@89, BrowserSetup@93, destinationURL@94, routineDestination@100, browserSetupRequest@108, SetupAction@134, requestedBrowserAction@135, verifiedTabDestination@152, routineBrowserAction@157, matchesRoutineAction@166, containsSpokenSearchText@175, browserGrant@184, localPreview@191, hasActionPostcondition@202, CodexComputerTools@214, CodexComputerTools.previousBrowser@223, CodexComputerTools.historyDestination@225, CodexComputerTools.rememberBrowser@230, CodexComputerTools.clearChatGrants@243, CodexComputerTools.allowsVoiceBrowser@245, CodexComputerTools.forget@254, CodexComputerTools.forTurn@263 |
| `electron/main/desktop/codexCuaControls.ts` | 08 | DESK-10 | Target@8, Row@9, HistoryDirection@10, Frame@11, Action@12, CuaControlContext@13, accessibleName@77, verifyFieldFocus@86, address@114, sameAddress@123, documentIdentity@127, sameDocument@135, PageChanging@160, parseFrame@161, find@180, playback@185, sameWindow@189, UnsupportedCuaControl@190, StaleCuaTarget@191, resultLink@192, cuaOperation@214, CodexCuaControls@221, CodexCuaControls.isObservedSearchField@226, CodexCuaControls.run@233 |
| `electron/main/desktop/desktopAccessibility.swift` | 08 | DESK-03 | Failure, WindowTargetFailure, attribute, text, label, secure, pageTextRole, pageFieldLabel, searchForm, isSearchField, searchValueStamp, within, searchButton, controls, json, VisualPoint, SearchScope, GestureFrame, WindowGesture, mouseHitPoint, verifyMouseHit, visualInput, visibleWindows, frame, position, verify, window, post, axElement, elementFrame, rectData, pageDocument, documentURL, warmChromiumDocument, linkDestination, sameWebDestination, port, displaysCommittedAddress, unchangedAddressEditor, passiveSearchContainer, conflictingPageFocus, selectedTab, until, browserChrome, WorkspaceRequest, containsSubmittedQuery, BackgroundWindowScope, backgroundBrowser, pinnedDocument, reply, workspaceAction, front, windows, focused, key, isFront, matchesRequestedTab, keyboard, sameTab, focusedAddress, monitorForeground, report, subscribe, result, inForeground, window, token, response, minimized, currentDocument, focusedField, postKey, writeFocusedText, fieldReceipt, withheld, retainedPageFocus, focusConflict, liveTarget, postEditConflict, editResponse |
| `electron/main/desktop/desktopContext.ts` | 08 | Supporting reference | windowStateSchema@5, workspaceStateSchema@9, WorkspaceState@12, WorkspaceWindow@13, BrowserApp@14, BrowserFocusRequired@15, WorkspaceRequest@16, WorkspaceInvoke@21, workspaceResultSchema@22, chooseWindow@23, windowRequest@30, otherWindow@33, browserApps@38, knownApplication@40, browserIdentifier@44, DesktopContext@49, DesktopContext.foregroundBrowser@52, DesktopContext.uniqueBackgroundBrowser@57, DesktopContext.browser@70, DesktopContext.observe@81, DesktopContext.remember@84, DesktopContext.clear@85 |
| `electron/main/desktop/desktopPlatform.ts` | 08 | Supporting reference | NativePageRequest@4, NativePageResult@10, DesktopPlatform@19 |
| `electron/main/desktop/desktopTools.ts` | 08 | Supporting reference | AthenaTool@11, DesktopTools@19, DesktopTools.revokeInstalledApplication@22, DesktopTools.installedSignal@28, DesktopTools.interactionBounds@33, DesktopTools.installedAction@60, DesktopTools.isAllowed@95, DesktopTools.inspectAccessibleUI@96, DesktopTools.clickAccessibleElement@105, DesktopTools.setAccessibleText@112, DesktopTools.pressShortcut@119, DesktopTools.scrollAccessible@126, DesktopTools.manageWindow@133, DesktopTools.runningApplications@138, DesktopTools.openApplicationByVoice@142, DesktopTools.focusApplicationByVoice@151, DesktopTools.openURLByVoice@159, DesktopTools.openURLWithBrowserAccess@168, DesktopTools.create@174, DesktopTools.dispose@271 |
| `electron/main/desktop/existingBrowser.ts` | 08 | DESK-03 | Settings@13, BackgroundScope@14, BackgroundPin@15, BrowserServices@16, sameAddress@38, PageControl@43, pageControlBounds@46, ExistingBrowser@55, ExistingBrowser.forgetBackground@70, ExistingBrowser.armIdleDisconnect@71, ExistingBrowser.savePin@78, ExistingBrowser.pinnedWindow@87, ExistingBrowser.initialSearchTarget@101, ExistingBrowser.backgroundTarget@136, ExistingBrowser.check@150, ExistingBrowser.restoreAfterApproval@154, ExistingBrowser.run@169, ExistingBrowser.nativePageAction@308, ExistingBrowser.connect@504, ExistingBrowser.protocolTarget@519, ExistingBrowser.pinnedPageAction@525, ExistingBrowser.pageAction@597, ExistingBrowser.disconnect@701, ExistingBrowser.reconcile@702, ExistingBrowser.status@703, ExistingBrowser.refresh@704, ExistingBrowser.dispose@711 |
| `electron/main/desktop/foregroundWatch.ts` | 08 | DESK-10 | FocusStamp@6, ForegroundWatch@13, ForegroundWatch.subscribe@16, ForegroundWatch.dispose@32 |
| `electron/main/desktop/installedApplications.ts` | 08 | DESK-01 | InstalledOperation@13, InstalledApplication@14, RunningApplication@15, InstalledApplications@19, InstalledApplications.list@21, InstalledApplications.identify@52, InstalledApplications.verify@79, InstalledApplications.resolve@85, InstalledApplications.foreground@93 |
| `electron/main/desktop/interactionOverlay.html` | 08 | Supporting reference | Module, document or configuration |
| `electron/main/desktop/interactionOverlay.ts` | 08 | DESK-05, DESK-06 | Options@8, Shape@9, Mark@10, InteractionTarget@13, InteractionHandle@14, screenRect@15, InteractionOverlay@20, InteractionOverlay.reportTo@31, InteractionOverlay.create@34, InteractionOverlay.drop@54, InteractionOverlay.update@58, InteractionOverlay.setTaskStatus@84, InteractionOverlay.endTask@90, InteractionOverlay.begin@98, InteractionOverlay.nativeWindowId@150, InteractionOverlay.status@155, InteractionOverlay.hide@156, InteractionOverlay.dispose@157, draw@159, ripple@181 |
| `electron/main/desktop/internalInteraction.ts` | 08 | Supporting reference | internalTarget@3, internalBounds@15, visibleRect@22 |
| `electron/main/desktop/macOSDesktopPlatform.ts` | 08 | DESK-01, DESK-11 | CommandRunner@15, accessibilityResult@33, MacOSDesktopPlatform@39, MacOSDesktopPlatform.signal@46, MacOSDesktopPlatform.inspect@52, MacOSDesktopPlatform.helperPath@58, MacOSDesktopPlatform.nativeWorkspace@61, MacOSDesktopPlatform.workspace@70, MacOSDesktopPlatform.activate@73, MacOSDesktopPlatform.openApplication@87, MacOSDesktopPlatform.focusApplication@91, MacOSDesktopPlatform.openWorkspace@95, MacOSDesktopPlatform.installedBundle@104, MacOSDesktopPlatform.workspaceInstalled@110, MacOSDesktopPlatform.forgetInstalledObservation@114, MacOSDesktopPlatform.installedAction@115, MacOSDesktopPlatform.accessibility@124, MacOSDesktopPlatform.browserPage@128, MacOSDesktopPlatform.accessibleTarget@132, MacOSDesktopPlatform.inspectAccessibility@148, MacOSDesktopPlatform.clickAccessibleElement@152, MacOSDesktopPlatform.setAccessibleText@156, MacOSDesktopPlatform.pressShortcut@160, MacOSDesktopPlatform.manageWindow@164, MacOSDesktopPlatform.scrollAccessible@168, MacOSDesktopPlatform.runningApplications@172, MacOSDesktopPlatform.openURL@176, MacOSDesktopPlatform.showNotification@183, MacOSDesktopPlatform.dispose@214 |
| `electron/main/desktop/observationRequired.ts` | 08 | Supporting reference | ObservationRequired@5 |
| `electron/main/desktop/playwrightVoiceBrowser.ts` | 08 | Supporting reference | BrowserFilePicker@9, PlaywrightVoiceBrowser@12, PlaywrightVoiceBrowser.status@21, PlaywrightVoiceBrowser.check@22, PlaywrightVoiceBrowser.connect@26, PlaywrightVoiceBrowser.dom@52, PlaywrightVoiceBrowser.transfer@64, PlaywrightVoiceBrowser.run@110, PlaywrightVoiceBrowser.dispose@207 |
| `electron/main/desktop/targetImage.ts` | 08 | Supporting reference | sameTargetImage@6 |
| `electron/main/desktop/voiceBrowser.ts` | 08 | DESK-07 | isPublicBrowserURL@14, VoiceBrowser@25, VoiceBrowser.check@36, VoiceBrowser.target@40, VoiceBrowser.create@45, VoiceBrowser.bounded@73, VoiceBrowser.run@82, VoiceBrowser.status@166, VoiceBrowser.refresh@167, VoiceBrowser.backgroundTarget@168, VoiceBrowser.initialSearchTarget@169, VoiceBrowser.forgetBackground@172, VoiceBrowser.reconcile@173, VoiceBrowser.dispose@177 |
| `electron/main/desktop/voiceBrowserDOM.ts` | 08 | DESK-07 | uniqueObservedButton@3, BrowserFeedback@8, decorate@9, browserActionScript@38, browserDOMAction@41 |
| `electron/main/desktop/voiceComputerAuthorization.ts` | 08 | DESK-09, GUIDE-02 | VoiceComputerScope@5, VoiceComputerApprovalMode@6, VoiceComputerBinding@7, Grant@8, Preferences@9, VoiceComputerConsent@10, voiceComputerTargetKey@17, VoiceComputerAuthorization@25, VoiceComputerAuthorization.key@35, VoiceComputerAuthorization.standingScopes@40, VoiceComputerAuthorization.get@45, VoiceComputerAuthorization.has@55, VoiceComputerAuthorization.require@60, VoiceComputerAuthorization.revoke@96, VoiceComputerAuthorization.status@101 |
| `electron/main/desktop/voiceComputerConsentWindow.ts` | 08 | DESK-09 | showVoiceComputerConsent@8, showWindowConsent@13 |
| `electron/main/desktop/vscodeApplication.ts` | 08 | Supporting reference | ApplicationCommandRunner@10, Installation@16, VSCODE_DETECTION_TTL@17, openMacApplicationFolder@37, VSCodeApplication@42, VSCodeApplication.valid@48, VSCodeApplication.discover@59, VSCodeApplication.resolve@97, VSCodeApplication.available@103, VSCodeApplication.openFolder@104 |
| `electron/main/desktop/windowsDesktopPlatform.ts` | 08 | DESK-01, DESK-11 | Runner@17, WindowsDesktopPlatform@130, WindowsDesktopPlatform.invoke@134, WindowsDesktopPlatform.workspace@151, WindowsDesktopPlatform.activateExisting@156, WindowsDesktopPlatform.runningApplications@164, WindowsDesktopPlatform.workspaceInstalled@168, WindowsDesktopPlatform.forgetInstalledObservation@171, WindowsDesktopPlatform.installedAction@172, WindowsDesktopPlatform.browserPage@193, WindowsDesktopPlatform.parseInspection@201, WindowsDesktopPlatform.inspectAccessibility@204, WindowsDesktopPlatform.action@210, WindowsDesktopPlatform.manageWindow@214, WindowsDesktopPlatform.clickAccessibleElement@215, WindowsDesktopPlatform.setAccessibleText@216, WindowsDesktopPlatform.pressShortcut@217, WindowsDesktopPlatform.scrollAccessible@218, WindowsDesktopPlatform.focusApplication@219, WindowsDesktopPlatform.openApplication@222, WindowsDesktopPlatform.openWorkspace@248, WindowsDesktopPlatform.openURL@256, WindowsDesktopPlatform.showNotification@257, WindowsDesktopPlatform.dispose@258 |
| `electron/main/desktop/windowsVisualInput.ts` | 08 | DESK-06, DESK-11 | pointAtWindowsWindow@81 |
| `electron/main/desktop/windowsWindowContext.ts` | 08 | DESK-03 | windowsWindowContext@2 |

### electron/main/media

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `electron/main/media/comfy.ts` | 10 | TOOL-08 | discoverComfy@35 |
| `electron/main/media/cursorMedia.ts` | 10 | TOOL-06 | cursorMedia@10 |
| `electron/main/media/imageStream.ts` | 10 | TOOL-06 | imageUsage@10, consumeImageStream@11 |
| `electron/main/media/mediaService.ts` | 10 | TOOL-07, TOOL-08, TOOL-09 | MediaHost@22, MediaCreate@26, Parent@27, parents@28, MediaService@41, MediaService.importSource@52, MediaService.videoMetadata@72, MediaService.removeAsset@96, MediaService.reservations@110, MediaService.month@118, MediaService.paidCount@121, MediaService.reserve@124, MediaService.catalog@142, MediaService.intent@164, MediaService.create@201, MediaService.clearPreview@263, MediaService.update@268, MediaService.recover@277, MediaService.cancelProvider@295, MediaService.control@318, MediaService.launch@345, MediaService.run@367, MediaService.release@571, MediaService.dispose@574 |
| `electron/main/media/protocols.ts` | 10 | TOOL-06, TOOL-07 | MediaFile@6, MediaResult@11, MediaAdapter@17, MediaFailure@30, MediaFetch@38, jsonPost@40, readJson@47, decoded@91, mediaMime@96, safeJobId@110, openAIImageModels@111, geminiImageModels@120, imageAdapter@127, xaiVideo@295, googleInteraction@336 |
| `electron/main/media/registry.ts` | 10 | TOOL-06, TOOL-07 | RouteContext@44, Discovery@50, MediaRegistry@70, MediaRegistry.discover@78 |

### electron/main/meetings

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `electron/main/meetings/meetingRepository.ts` | 10 | MTG-02 | MeetingRepository@5, MeetingRepository.path@8, MeetingRepository.create@9, MeetingRepository.save@13, MeetingRepository.segment@19, MeetingRepository.load@20, MeetingRepository.list@38, MeetingRepository.delete@39 |
| `electron/main/meetings/meetingScreenCapture.ts` | 10 | Supporting reference | MeetingScreenContext@8, captureActiveScreen@17 |
| `electron/main/meetings/meetingScreenPermission.ts` | 10 | Supporting reference | screenPermissionHelp@5, meetingScreenAccess@7, requestMeetingScreenAccess@15, ensureMeetingScreenAccess@25, openMeetingScreenSettings@34, revealMeetingApp@39 |
| `electron/main/meetings/meetingService.ts` | 10 | MTG-01, MTG-03 | Dependencies@22, MeetingService@23, MeetingService.initialize@48, MeetingService.allowsMedia@74, MeetingService.snapshot@77, MeetingService.publish@78, MeetingService.save@79, MeetingService.show@80, MeetingService.applyPanel@92, MeetingService.requireSession@93, MeetingService.assertIdle@94, MeetingService.command@95, MeetingService.attachments@204, MeetingService.stopLiveScreen@205, MeetingService.startDrain@206, MeetingService.drain@207, MeetingService.analyze@230, MeetingService.export@283, MeetingService.dispose@299 |

### electron/main/permissions

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `electron/main/permissions/macOSPermissionAdapter.ts` | 13 | Supporting reference | OSAccess@5, PermissionPlatform@6, mediaPermissionStatus@17, MacOSPermissionAdapter@26, MacOSPermissionAdapter.getStatus@28, MacOSPermissionAdapter.request@52, MacOSPermissionAdapter.openSettings@58, MacOSPermissionAdapter.revealApplication@62 |
| `electron/main/permissions/permissionRepository.ts` | 06, 13 | AG-06, SYS-03, SYS-04 | PermissionPreferencesStore@6, restoreFilesystemAccess@7, restorePermissionPreferences@17, PermissionRepository@25, PermissionRepository.loadRemembered@28, PermissionRepository.saveRemembered@36, PermissionRepository.load@42, PermissionRepository.save@46, PermissionRepository.loadFilesystemAccess@51, PermissionRepository.saveFilesystemAccess@55 |
| `electron/main/permissions/permissionService.ts` | 13 | Supporting reference | PermissionService@7, PermissionService.filesystemMode@13, PermissionService.filesystemModeFor@15, PermissionService.filesystemStatus@16, PermissionService.setFilesystemMode@17, PermissionService.getPermissionStatus@30, PermissionService.snapshot@40, PermissionService.updateRemembered@41, PermissionService.isCapabilityAllowed@47, PermissionService.result@48, PermissionService.setPreference@49, PermissionService.requestPermission@60, PermissionService.request@70, PermissionService.openPermissionSettings@81 |
| `electron/main/permissions/rememberedPermissions.ts` | 13 | SYS-03 | canonical@13, ordinary@26, normalizeRememberedScope@29, RememberedPermissions@66, RememberedPermissions.snapshot@72, RememberedPermissions.eligible@73, RememberedPermissions.allows@76, RememberedPermissions.grant@84, RememberedPermissions.command@93, RememberedPermissions.save@100 |
| `electron/main/permissions/runningApplication.ts` | 13 | Supporting reference | runningApplicationPath@7, revealRunningApplication@15 |
| `electron/main/permissions/sandboxCommandPermission.ts` | 06, 13 | AG-07, SYS-03 | checkCommandArgs@9, packageFingerprint@20, executableFingerprint@25, sandboxCommandScope@31, commandNeedsProjectWrites@45 |

### electron/main/screenCapture

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `electron/main/screenCapture/localScreenOCR.ts` | 08 | DESK-04 | recognizeScreenText@3 |
| `electron/main/screenCapture/macOSScreenCapture.ts` | 08 | DESK-04 | MacOSScreenCapture@15, MacOSScreenCapture.displays@19, MacOSScreenCapture.capture@23, MacOSScreenCapture.dispose@58, MacOSScreenCapture.windows@59, MacOSScreenCapture.point@66, MacOSScreenCapture.captureWindow@115 |
| `electron/main/screenCapture/screenCapturePlatform.ts` | 08 | Supporting reference | CaptureDisplay@1, ScreenImage@2, WindowInput@3, ScreenCapturePlatform@9, MAX_CAPTURE_DISPLAYS@17, MAX_SCREEN_IMAGE_BYTES@18, SCREEN_CAPTURE_SIZE@19 |
| `electron/main/screenCapture/screenCaptureTools.ts` | 08 | DESK-04 | ScreenCaptureTools@11, ScreenCaptureTools.isEnabled@13, ScreenCaptureTools.create@14, ScreenCaptureTools.dispose@126 |
| `electron/main/screenCapture/screenOCR.swift` | 08 | Supporting reference | Module, document or configuration |
| `electron/main/screenCapture/windowCapture.html` | 08 | Supporting reference | Module, document or configuration |

### electron/main/voice

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `electron/main/voice/actionNarrator.ts` | 07 | SPK-01 | ActionSpeechEvent@6, Announcement@7, AnnouncementResult@8, actionDescription@12, ActionNarrator@30, ActionNarrator.beforeAction@34 |
| `electron/main/voice/audioDeviceService.ts` | 07 | VO-06 | AudioDeviceService@4, AudioDeviceService.discover@8, AudioDeviceService.snapshot@27, AudioDeviceService.inventory@28, AudioDeviceService.reconcile@55, AudioDeviceService.confirmOutput@77, AudioDeviceService.startTest@81, AudioDeviceService.canTest@87, AudioDeviceService.stopTest@88, AudioDeviceService.level@93, AudioDeviceService.publish@94, AudioDeviceService.dispose@95 |
| `electron/main/voice/chatterboxSpeech.ts` | 07 | VO-05 | Pending@12, ChatterboxSpeech@15, ChatterboxSpeech.start@23, ChatterboxSpeech.generate@53, ChatterboxSpeech.stop@75, ChatterboxSpeech.dispose@82 |
| `electron/main/voice/handsFreeController.ts` | 07 | Supporting reference | HANDS_FREE_TRANSCRIPTION_TIMEOUT_MS@8, HandsFreeController@11, HandsFreeController.activate@18, HandsFreeController.canCapture@28, HandsFreeController.transcribe@32, HandsFreeController.cancel@64, HandsFreeController.deactivate@70, HandsFreeController.reconcile@76, HandsFreeController.dispose@80, HandsFreeController.cancelAll@82 |
| `electron/main/voice/liveVoice.ts` | 07 | VO-02, VO-10 | Row@12, Start@13, Lease@14, errorMessage@18, LiveVoiceService@25, LiveVoiceService.load@37, LiveVoiceService.persist@45, LiveVoiceService.billed@49, LiveVoiceService.snapshot@54, LiveVoiceService.key@70, LiveVoiceService.api@71, LiveVoiceService.check@90, LiveVoiceService.generate@98, LiveVoiceService.start@117, LiveVoiceService.floating@222, LiveVoiceService.floatingRequest@223, LiveVoiceService.conversation@224, LiveVoiceService.checkpoint@225, LiveVoiceService.manage@254, LiveVoiceService.refreshRetention@262, LiveVoiceService.usage@263, LiveVoiceService.functionCall@269, LiveVoiceService.tokens@284, LiveVoiceService.cancelFunctions@293, LiveVoiceService.release@297, LiveVoiceService.hangup@298, LiveVoiceService.close@303, LiveVoiceService.reconcile@320, LiveVoiceService.dispose@324 |
| `electron/main/voice/localVoiceOwnership.ts` | 07 | Supporting reference | LocalVoiceOwnership@5, LocalVoiceOwnership.acquire@9, LocalVoiceOwnership.accepts@16, LocalVoiceOwnership.release@24, LocalVoiceOwnership.clear@32 |
| `electron/main/voice/localVoiceServices.ts` | 06, 07, 10 | ADD-08, MTG-02, VO-05 | whisperBinary@16, LocalWhisperTranscription@22, LocalWhisperTranscription.transcribe@24, LocalMacSpeech@54, LocalMacSpeech.generate@57, RoutedTranscription@76, RoutedTranscription.transcribe@78 |
| `electron/main/voice/mediaPolicy.ts` | 06 | ADD-06 | mainFrameMediaRequestContext@1, allowsVoiceMedia@20 |
| `electron/main/voice/nativeAudioEndpoints.ts` | 07 | VO-07 | NativeEndpoint@7, macAudioEndpoints@9, enrichAudioEndpoints@33, NativeAudioEndpoints@41, NativeAudioEndpoints.read@44 |
| `electron/main/voice/realtimeDesktop.ts` | 08 | DESK-05, GUIDE-01 | Services@19, compressedImage@32, createRealtimeDesktop@40 |
| `electron/main/voice/realtimeGuidance.ts` | 08 | GUIDE-01 | Guide@6, GuidedTarget@7, GuidanceHistory@8, requestsAnotherTarget@9, sameGuidedRegion@12, chooseGuidanceTarget@24 |
| `electron/main/voice/realtimeSession.ts` | 07 | VO-01 | RealtimeActions@6, negotiateRealtime@13 |
| `electron/main/voice/selectedLocalSpeech.ts` | 07 | SPK-01, VO-05 | Engine@8, SelectedLocalSpeech@10, SelectedLocalSpeech.selectionKey@18, SelectedLocalSpeech.engine@27, SelectedLocalSpeech.select@30, SelectedLocalSpeech.generate@40, SelectedLocalSpeech.validWav@53, SelectedLocalSpeech.cachePath@58, SelectedLocalSpeech.generateCached@62, SelectedLocalSpeech.dispose@98 |
| `electron/main/voice/speechController.ts` | 07 | VO-04 | localMessage@10, SpeechContext@14, Hooks@15, Playback@16, PendingAnnouncement@17, SpeechController@19, SpeechController.publish@26, SpeechController.permitted@27, SpeechController.valid@31, SpeechController.validAnnouncement@42, SpeechController.isBusy@50, SpeechController.announce@51, SpeechController.generate@78, SpeechController.begin@125, SpeechController.next@152, SpeechController.playing@159, SpeechController.reconcile@172, SpeechController.stop@173, SpeechController.stopRequest@185, SpeechController.dispose@191 |
| `electron/main/voice/speechService.ts` | 07 | Supporting reference | SpeechService@3 |
| `electron/main/voice/transcriptionService.ts` | 07 | VO-04 | TRANSCRIPTION_MODEL@7, TranscriptionService@8, OpenAITranscriptionService@10, OpenAITranscriptionService.transcribe@12 |
| `electron/main/voice/voiceController.ts` | 07 | Supporting reference | VoiceContext@6, Hooks@7, Capture@14, VoiceController@16, VoiceController.snapshot@21, VoiceController.publish@22, VoiceController.timeout@26, VoiceController.valid@30, VoiceController.begin@34, VoiceController.canCapture@60, VoiceController.recording@61, VoiceController.reconcile@68, VoiceController.transcribe@71, VoiceController.cancel@94, VoiceController.cancelRequest@101, VoiceController.dispose@106 |
| `electron/main/voice/voiceMemory.ts` | 07 | VO-09 | DB@12, newVoiceChat@15, Cipher@17, VoiceMemory@19, VoiceMemory.persist@25, VoiceMemory.open@32, VoiceMemory.view@57, VoiceMemory.manage@61, VoiceMemory.append@81, VoiceMemory.recall@105, VoiceMemory.seed@120, VoiceMemory.privateTurn@139, VoiceMemory.requestsForget@140, VoiceMemory.rememberExplicit@143, VoiceMemory.forgetLast@147 |
| `electron/main/voice/wakeAcknowledgement.ts` | 07 | SPK-01 | wakeAcknowledgementCacheKey@3 |

### electron/preload/preload.ts

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `electron/preload/preload.ts` | 12 | Supporting reference | Module, document or configuration |

### electron/preload/splash.ts

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `electron/preload/splash.ts` | 12 | Supporting reference | Module, document or configuration |

### public

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `public/athena.svg` | 03 | Supporting reference | Asset or manifest |
| `public/images/Athena Cybernetic Character Design Sheet-2.png` | 04 | Supporting reference | Asset or manifest |
| `public/images/Athena Cybernetic Character Showcase-5.png` | 04 | Supporting reference | Asset or manifest |
| `public/images/Athena Cyberpunk AI Triptych-4.png` | 04 | Supporting reference | Asset or manifest |
| `public/images/Athena Cyberpunk Avatar and Logo-3.png` | 09 | Supporting reference | Asset or manifest |
| `public/images/Athena_ Neon AI Guardian-6.png` | 04 | Supporting reference | Asset or manifest |
| `public/images/Athena_ Neon Cybernetic Guardian-1.png` | 04 | Supporting reference | Asset or manifest |
| `public/images/athena_full_body_avatar.png` | 09 | Supporting reference | Asset or manifest |
| `public/images/athena_logo_clean.png` | 04 | Supporting reference | Asset or manifest |
| `public/meeting-audio-worklet.js` | 10 | Supporting reference | MeetingPCM@2, MeetingPCM.flush@4, MeetingPCM.process@5 |
| `public/vad-assets/ort-wasm-simd-threaded.mjs` | 07 | Supporting reference | Module, document or configuration |
| `public/vad-assets/ort-wasm-simd-threaded.wasm` | 07 | Supporting reference | Asset or manifest |
| `public/vad-assets/silero_vad_v5.onnx` | 07 | Supporting reference | Asset or manifest |
| `public/vad-assets/vad.worklet.bundle.min.js` | 07 | Supporting reference | Module, document or configuration |

### release-meetings

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `release-meetings/.icon-icns/icon.icns` | 10 | Supporting reference | Asset or manifest |

### scripts

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `scripts/audit-macos-keychain.mjs` | 13 | Supporting reference | command@7 |
| `scripts/build-screen-ocr.mjs` | 14 | REL-01 | Module, document or configuration |
| `scripts/check-search-bundle.mjs` | 14 | Supporting reference | checkSearchBundle@3 |
| `scripts/copy-vad-assets.mjs` | 07 | Supporting reference | Module, document or configuration |
| `scripts/generate-icon.cjs` | 14 | Supporting reference | Module, document or configuration |
| `scripts/llama-long-benchmark.mjs` | 19 | Supporting reference | metal@25, neededMiB@31, countTokens@36, buildPrompt@42, startServer@62, waitHealth@69, chat@81, rss@104, alive@110, stop@114, exists@132 |
| `scripts/prepare-credential-service.mjs` | 13 | Supporting reference | run@6, credentialServiceConfiguration@14, prepareCredentialService@22 |
| `scripts/prepare-dev.mjs` | 14 | Supporting reference | Module, document or configuration |
| `scripts/prepare-local-dev-electron.mjs` | 14 | Supporting reference | run@13, isReadable@19, prepareLocalDevElectron@21 |
| `scripts/prepare-search-runtime.mjs` | 10 | Supporting reference | download@28 |
| `scripts/setup-local-signing.mjs` | 14 | Supporting reference | run@17 |
| `scripts/sign-local-mac.mjs` | 14 | Supporting reference | searchDataResource@16, run@24, metadata@31, notarizationRequested@37, findDeveloperIdIdentity@43, localSigningIdentity@55, findHelperApps@70, signatureInfo@87, verifySigner@97, signApp@120, sign@161 |
| `scripts/start-dev.mjs` | 14 | Supporting reference | runNode@7 |
| `scripts/test-packaged-search.mjs` | 14 | Supporting reference | Module, document or configuration |
| `scripts/verify-build-isolation.mjs` | 14 | Supporting reference | Module, document or configuration |
| `scripts/verify-mlx-activation.ts` | 19 | Supporting reference | Module, document or configuration |
| `scripts/verify-mlx-chat.ts` | 19 | Supporting reference | Module, document or configuration |

### search-runtime

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `search-runtime/NOTICE.txt` | 10 | Supporting reference | Module, document or configuration |
| `search-runtime/launcher.py` | 10 | TOOL-02 | parent_lifetime, private_app |
| `search-runtime/requirements-lock.txt` | 10 | Supporting reference | Module, document or configuration |
| `search-runtime/runtime-lock.json` | 10 | Supporting reference | Module, document or configuration |
| `search-runtime/version_frozen.py` | 10 | Supporting reference | Module, document or configuration |

### shared

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `shared/academy.ts` | 19 | Supporting reference | academyModuleIdSchema@6, academyModelSchema@8, academyInstructionsSchema@9, academyProfileSchema@10, AcademyProfileParsed@30, AcademyProfile@33, academyCorrectionKindSchema@38, academyCorrectionSchema@39, AcademyCorrection@44, academyKnowledgeScopeSchema@45, AcademyKnowledgeScope@46, academyIndexSchema@47, academySourceSchema@59, AcademySource@60, academyEvaluationTrackSchema@61, AcademyEvaluationTrack@62, academyEvaluationSchema@63, AcademyEvaluation@64, AcademySnapshot@65, academyComparison@67, AcademyIndexProgress@73, AcademyResult@74, academyCommandSchema@75, AcademyCommand@97, AcademyProjectProgress@99 |
| `shared/academyCourses.ts` | 19 | Supporting reference | courseStages@4, courseStageLabels@5, academyCourses@6, courseIdSchema@16, CourseId@17, courseCheckSchema@18, courseResultSchema@32, courseRecordSchema@38, CourseRecord@39, CourseResult@40, CourseCheck@41, CourseSourceIdentity@42, currentCourseResults@43, courseStagePassed@47, courseSourceFingerprint@55, formatCourseScore@59, scoreCourseChecks@60, CourseStatus@69, courseProgress@70 |
| `shared/academyIntegrations.ts` | 19 | Supporting reference | academyCodeHostSchema@3, AcademyCodeHost@4, academyRepositorySchema@5, academyIntegrationCommandSchema@6, AcademyIntegrationCommand@11, AcademyIntegrationStatus@12, AcademyReviewEvidence@13, AcademyIntegrationResult@14 |
| `shared/academyModules.ts` | 19 | Supporting reference | academyModules@2, AcademyModuleId@38, AcademyModuleCategory@39, relevantAcademyModules@42 |
| `shared/academyStudio.ts` | 19 | Supporting reference | interviewModeSchema@4, InterviewMode@5, citedPointSchema@6, meetingNoteSchema@7, MeetingNote@12, interviewPracticeSchema@13, InterviewPractice@18, codingChallengeIds@19, codingChallengeIdSchema@20, CodingChallengeId@21, codingChallengeDescriptions@22, codingAttemptSchema@27, CodingAttempt@32, AcademyStudioSnapshot@33, AcademyStudioResult@34, academyStudioCommandSchema@35, AcademyStudioCommand@47 |
| `shared/academyTraining.ts` | 19 | Supporting reference | trainingSettingsSchema@3, TrainingSettings@4, defaultTrainingSettings@5, trainingCommandSchema@7, TrainingCommand@28, TrainingStage@29, DatasetMode@30, DatasetSplit@31, DatasetFile@32, DatasetSelection@33, DatasetProvenance@34, TrainingJob@35, TrainingProfile@41, EvaluationTrack@49, EvaluationCodeCase@50, EvaluationJudgement@51, EvaluationReview@52, EvaluationExample@53, EvaluationVariant@57, EvaluationComparison@58, TrainingRuntime@64, TrainingSnapshot@65, TrainingResult@66, TrainingProgress@67, mlxFamilyCandidate@70, suggestedCheckpoint@76 |
| `shared/agent.ts` | 06 | AG-06 | agentModeSchema@9, AgentMode@10, agentModes@11, reviewChunkSchema@12, changePreviewSchema@13, ChangePreview@21, activitySchema@22, AgentActivity@23, timelineEventSchema@24, TimelineEvent@25, approvalSchema@26, AgentApproval@27, providerUsageSchema@28, ProviderUsage@29, budgetPhaseSchema@30, agentBudgetSummarySchema@31, executionAccountIdSchema@33, permissionDecisionSchema@34, executionRoutingSchema@35, executionSchema@50, AgentExecution@51, elapsedLabel@52, fileDiff@56 |
| `shared/ai.ts` | 03 | Supporting reference | apiKeySchema@6, modelIdSchema@7, aiKeyInputSchema@8, aiModelInputSchema@9, AIConnectionState@10, AIStatus@11, AIResult@35, emptyAIStatus@36 |
| `shared/aiOwnership.ts` | 03 | Supporting reference | aiOwnershipSchema@3, AIOwnership@8, ConversationOrigin@9, isLocalOwnership@11 |
| `shared/antigravity.ts` | 05 | Supporting reference | AntigravityAuthState@5, AntigravityModel@6, AntigravityUsageBucket@8, AntigravityUsageGroup@16, AntigravityUsageSnapshot@17, AntigravityStatus@25, AntigravityCommand@48, antigravitySessionSchema@49, AntigravitySession@53, antigravityModes@56, antigravityModeUnavailable@57, antigravityCommandSchema@58 |
| `shared/applicationAutomation.ts` | 08 | Supporting reference | applicationAutomationSchema@3, applicationAutomationDefaults@13, ApplicationAutomationConfig@14, automationControlSchema@15, AutomationControl@19, AutomationEngineStatus@20, BrowserSearchRequest@31, spokenWebsite@42, browserCommandText@59, browserName@67, splitBrowserActivationPrefix@73, BrowserTabRequest@80, parseBrowserTabRequest@88, parseBrowserSearchRequest@117, isPageSearchRequest@163, chatComputerInstruction@167, computerInstruction@175 |
| `shared/applicationDetection.ts` | 08 | Supporting reference | appInfoSchema@3, AppInfo@8, applicationSnapshotSchema@10, ApplicationSnapshot@14, ApplicationDetectionResult@16 |
| `shared/audioDevices.ts` | 07 | VO-06 | audioDeviceSettingsSchema@3, AudioDeviceSettings@8, audioDeviceDefaults@9, audioDeviceSchema@10, AudioDevice@11, EndpointType@12, AudioEndpoint@13, AudioRoute@14, AudioDeviceState@15, emptyAudioDeviceState@19, audioDeviceCommandSchema@20, AudioDeviceCommand@28, supportedAudioDevice@30, resolveAudioRoute@36 |
| `shared/automation.ts` | 08 | Supporting reference | automationPermissionsSchema@3, AutomationPermissions@20, automationPermissionDefaults@21, AutomationPermission@22, installedApplicationKey@24, authorizedApplicationSchema@25, AuthorizedApplication@30, authorizedApplicationsCommand@31, AuthorizedApplicationsCommand@37, AuthorizedApplicationsView@38, ComputerUseStatus@44, AutomationProgressStep@54, AutomationProgress@63 |
| `shared/avatarModels.ts` | 19 | Supporting reference | importedAvatarId@4, avatarIdSchema@5, isVrmAvatar@6, MODEL_NAME_LIMIT@7, modelNameSchema@8, IMPORT_STAGES@9, clipReportSchema@10, avatarRecordSchema@11, ImportedAvatar@21, ModelPick@22, ModelCommand@23, ModelResult@34, BUNDLED_NAMES@35, avatarName@36, validateModelName@37 |
| `shared/behavior.ts` | 03 | Supporting reference | BehaviorEvent@3, transition@4, LocalIntent@14, parseLocalIntent@15 |
| `shared/chat.ts` | 03 | Supporting reference | MAX_MESSAGE_LENGTH@10, MAX_RESPONSE_LENGTH@11, MAX_CONVERSATION_LENGTH@12, MAX_CHAT_MESSAGES@13, stripTrailingSourcesSection@16, chatInputSchema@21, chatCopySchema@22, ChatMessage@23, GeneratedArtifact@43, ChatPhase@61, ChatSnapshot@62, ChatResult@63, AIChunk@64, emptyChatSnapshot@70 |
| `shared/chatInteraction.ts` | 04 | TXT-01 | choiceInteractionSchema@3, ChoiceInteraction@18, ParsedChoiceInteraction@20, optionText@31, parseChoiceInteraction@46 |
| `shared/chatgpt.ts` | 05 | Supporting reference | chatGPTModelSchema@4, ChatGPTModel@5, ChatGPTStatus@6, ChatGPTAccountStatus@17, ChatGPTPendingAccount@29, ChatGPTPendingAccountInput@38, ChatGPTPendingIdInput@39, ChatGPTAccountInput@40, ChatGPTAccountEnabledInput@41, ChatGPTAccountLabelInput@42, ChatGPTAccountModelInput@43, emptyChatGPTStatus@44, isChatGPTUsageLimitMessage@45 |
| `shared/codex.ts` | 05 | Supporting reference | codexAccessStatusSchema@5, CodexAccessStatus@10, nativeCodexThreadSchema@13, NativeCodexThread@22, nativeCodexQuestionSchema@23, NativeCodexQuestion@24, CodexThreadSummary@25, CodexCLIModel@28, CodexCLIStatus@36, emptyCodexCLIStatus@52 |
| `shared/context.ts` | 06 | ADD-05 | contextSettingsSchema@3, ContextSettings@33, contextDefaults@34, contextModelKey@35, promptBudgetSchema@36, PromptBudget@42, contextUsageSchema@44, ContextUsage@54, contextCheckpointSchema@57, ContextCheckpoint@61 |
| `shared/contextEngine.ts` | 19 | Supporting reference | contextProfiles@3, ContextProfileId@11, ContextAllocationState@12, ContextArchitecture@14, ContextRopeScaling@20, ContextRequest@26, ContextDecision@44, AllocationNotice@70, allocationNotice@81, allocationStatusLabel@115, contextProfileFor@124, estimateKvCacheBytes@128, documentedYarnFactor@133, resolveLocalContext@138, explain@195, ContextNeedle@238, buildContextNeedle@241, recallNeedles@255 |
| `shared/contracts.ts` | 12 | Supporting reference | athenaStates@29, AthenaState@30, TaskVisualMode@31, TaskVisualSnapshot@32, Surface@33, commandSchema@34, DesktopCommand@35, Snapshot@36, AthenaAPI@57 |
| `shared/conversations.ts` | 04 | CHAT-01 | effortSchema@9, ReasoningEffort@10, conversationModelIdSchema@11, conversationConfigSchema@12, ConversationConfig@13, defaultConversationConfig@14, attachmentSchema@15, Attachment@16, workspaceSchema@17, WorkspaceReference@18, ConversationSummary@19, sessionCommandSchema@20, SessionCommand@40, invalidSessionCommandMessage@48, contextCommandSchema@52, ContextCommand@74, SourceReference@75, ProjectFile@76, ContextResult@77, modelCapabilities@81, MAX_ATTACHMENT_BYTES@90, MAX_TEXT_ATTACHMENT_CHARACTERS@92, MAX_DRAFT_LENGTH@94, LONG_TEXT_PASTE_THRESHOLD@96, MAX_ATTACHMENTS@97 |
| `shared/copilot.ts` | 06 | ADD-04 | copilotCommandSchema@2, CopilotCommand@17, CopilotStatus@18, CopilotUsageQuota@33, CopilotUsageSnapshot@45, CopilotCLIStatus@47 |
| `shared/cursor.ts` | 05 | Supporting reference | cursorModeSchema@3, CursorMode@4, cursorSessionSchema@5, CursorSession@9, CursorModel@11, CursorStatus@22, CursorConfigOption@36, CursorModelConfiguration@43, CursorSelection@44, parseCursorConfigurationCatalog@46, cursorConfigurationId@56, cursorSelection@61, cursorConfigurationLabel@88, cursorModelAvailable@94, CursorEffort@100, CursorModelVariant@101, cursorModelVariant@104, cursorReportedModelVariant@110, cursorCatalogModelFromEffective@139, cursorEffectiveSelectionMatches@157, cursorModelEffortOptions@162, cursorModelVariantId@171, cursorModelFastPairAvailable@180, cursorModelDisplayLabel@188, cursorSelectableModels@198, cursorModelFamily@203, groupCursorModels@210, defaultCursorModel@219, resolveCursorModel@232, cursorModelIdSchema@238 |
| `shared/desktopActions.ts` | 08 | Supporting reference | APPLICATIONS@3, appIdentifierSchema@21, AppIdentifier@22, webURLSchema@24, applicationActionSchema@35, urlActionSchema@36, notificationActionSchema@37, DesktopActionResult@41, accessibilityTargetSchema@47, accessibilityLabelSchema@48, accessibleTextSchema@49, accessibilityShortcutSchema@50, windowOperationSchema@51, WindowOperation@52, windowActionSchema@53, accessibilityScrollSchema@54, visualPointSchema@56, visualGestureSchema@57, VisualGesture@58, desktopRectSchema@59, DesktopRect@60, AccessibleElement@61, AccessibilityInspection@62, AccessibilityActionResult@63 |
| `shared/engineSupport.ts` | 19 | Supporting reference | EngineCheck@1, EngineFinding@13, describeLocalEngines@20, longContextModelNote@58 |
| `shared/flight.ts` | 09 | AV-03 | WANDER_POSITIONS@3, AthenaWanderPosition@4, AthenaMovementPhase@5, Flight@6, fixedPositions@21, nearestPosition@29, chooseDestination@32, MIN_MOVEMENT_DURATION_MS@41, MAX_MOVEMENT_DURATION_MS@42, flightDuration@43, easeOutCubic@46, easeInOutCubic@47, turnProgress@51, landingLift@53, createFlightCurve@59, flightProgress@87, flightPhase@88, flightPoint@96, flightDirection@109, flightPose@117 |
| `shared/generation.ts` | 03 | Supporting reference | generationSettingsSchema@4, GenerationSettings@8, generationDefaults@9, recoveryStateSchema@11, RecoveryState@17, verificationGateSchema@18, VerificationGates@23, operationRiskSchema@24, OperationRisk@25, taskControlStateSchema@26, TaskControlState@39, taskCheckpointSchema@40 |
| `shared/geometry.ts` | 03 | DOM-03 | Point@1, Area@2, DisplayArea@3, clamp@5, fitPosition@6, randomTarget@14, MIN_WANDER_DISTANCE@21, wanderTarget@22, easeInOutSine@37, panelPosition@38, isCharacterHit@45 |
| `shared/handsFree.ts` | 07 | VO-03 | isPlaybackEcho@4, WAKE_PHRASES@13, WAKE_ACKNOWLEDGEMENTS@14, HandsFreeTranscriptRoute@23, classifyHandsFreeTranscript@29, chooseWakeAcknowledgement@44, voiceInteractionSettingsSchema@51, VoiceInteractionSettings@68, voiceInteractionDefaults@69, handsFreeMicrophoneConstraints@72, shouldFallbackFromAudioWorklet@89, handsFreeAudioSchema@94, handsFreeReplySchema@99, localInferenceTraceSchema@100, LocalInferenceTrace@110, voiceTraceEventSchema@111, HandsFreeReplyProgress@112, handsFreeSpeechSchema@113, handsFreeSpeechPartSchema@114, voiceDiagnosticsSchema@115, handsFreeStateSchema@116, HandsFreeState@118, HandsFreeAudio@119, HandsFreeReplyResult@120, HandsFreeSpeechResult@121, extractWakePhrase@124, normalizeVoiceCommand@135, isVoiceInterruption@139, silenceEndpointMs@146, AdaptiveNoiseFloor@152, AdaptiveNoiseFloor.observe@155, AdaptiveNoiseFloor.current@162, AdaptiveNoiseFloor.reset@163, speechConfidenceThreshold@166, negativeSpeechConfidenceThreshold@174, isUsableSpeechSegment@179, encodeHandsFreeWav@197, isValidHandsFreeWav@212, CLARIFICATION_PHRASES@231, chooseClarification@237 |
| `shared/idleActions.ts` | 09 | Supporting reference | IDLE_ACTIONS@1, IdleActionId@2, ACTION_DEFINITIONS@3, IdleActionSession@17, chooseIdleAction@18 |
| `shared/inferenceReasoning.ts` | 05 | AI-16 | allowedPath@12, validateInferenceReasoning@24, inferenceReasoningPayload@42 |
| `shared/ipcChannels.ts` | 12 | Supporting reference | IPC@1 |
| `shared/liveVoice.ts` | 07 | Supporting reference | LIVE_MODEL@4, ACTIVE_USD_PER_MIN@5, BUILTIN_VOICES@6, YOUTHFUL_DESCRIPTION@7, sampleLines@8, acousticTraits@14, designSchema@16, VoiceDesign@21, initialDesign@22, designPrompt@23, savedVoiceSchema@27, liveVoiceSchema@28, liveVoiceDefaults@38, LiveVoiceSettings@39, voiceEntrySchema@41, VoiceEntry@45, VoiceMemoryView@46, voiceMetricsSchema@50, liveCommandSchema@54, LiveCommand@67, LiveReply@68 |
| `shared/llamaLongContext.ts` | 19 | Supporting reference | llamaLongModelId@3, llamaLongGguf@4, LlamaLevelResult@6, LlamaValidation@25, llamaLongMetadata@35, isLlamaValidation@39, resolveLlamaWindow@46 |
| `shared/localAI.ts` | 19 | EX-03 | localEndpointSchema@3, localModelIdSchema@8, localAIPresetSchema@9, LocalAIPreset@10, localContextCeiling@12, localOutputCeiling@13, localInferenceSettingsSchema@14, LocalInferenceSettings@22, localInferenceDefaults@23, localAIPresets@25, localAISettingsSchema@32, LocalAISettings@43, localAIDefaults@44, LocalModel@46, localChatCompatibility@65, LocalStatus@69, LocalPullProgress@89 |
| `shared/localResponse.ts` | 03 | Supporting reference | qwenCoderDocumentedOutputTokens@4, GenerationLimit@6, generationLimitFor@11, generationLimitLabel@18, reservedOutputTokens@26, applyResponsePreset@32 |
| `shared/localVoice.ts` | 07 | Supporting reference | voiceEngineSchema@2, VoiceEngine@3, voiceStyleSchema@4, VoiceStyle@5, localVoiceSettingsSchema@6, LocalVoiceSettings@19, defaultLocalVoiceSettings@20, voiceProfileSchema@22, VoiceProfile@30, voiceProfileCommandSchema@31, VoiceProfileCommand@36, localVoiceEngineStatusSchema@37, LocalVoiceEngineStatus@38, LocalVoiceStatus@39, voiceMetricsSchema@47, VoiceMetrics@48, voiceExampleSchema@49, voiceSampleSchema@50, VoiceSample@51, voiceStudioSchema@52, VoiceStudio@53, localVoiceCommandSchema@54, LocalVoiceCommand@67, LocalVoiceCommandResult@68, localVoicePreviewSchema@69, VoiceInstallProgress@70, VOICE_PREVIEW_TEXT@71, emptyVoiceEngines@72, deliveryStyle@76, prepareLocalSpeech@84, mayUseLaughterContext@95, selectVoiceExample@100 |
| `shared/mediaGeneration.ts` | 10 | Supporting reference | mediaOperations@3, MediaOperation@12, isVideoOperation@13, routingModes@15, mediaOptionsSchema@16, mediaSettingsSchema@37, MediaSettings@70, mediaDefaults@71, mediaJobSchema@72, MediaJob@100, MediaOptions@101, MediaCapability@102, MediaCatalog@114, mediaCommandSchema@123, MediaCommand@176, mediaIntent@178, mediaRoutes@223 |
| `shared/meetingIntegrations.ts` | 10 | MTG-04 | MeetingIntegrationProvider@2, MeetingIntegrationScope@3, MeetingEventReference@4, MeetingIntegrationAuthorization@5, MeetingIntegrationAdapter@6 |
| `shared/meetingNotes.ts` | 10 | MTG-03 | meetingNoteSchema@3, MeetingNote@8, groundedNotes@11, renderMeetingNotes@29 |
| `shared/meetings.ts` | 06 | ADD-08 | MEETING_COMMAND@4, MEETING_EVENT@5, sourceSchema@6, MeetingSource@7, meetingPreferencesSchema@8, meetingPreferencesPatchSchema@24, MeetingPreferences@49, MeetingSegment@50, MeetingAnswer@51, MeetingSession@52, MeetingSnapshot@53, meetingCommandSchema@54, MeetingCommand@81, MeetingScreenAccess@82, MeetingResult@83, MeetingAPI@84, transcriptText@86, meetingDocument@87, detectedQuestion@88 |
| `shared/mlxInference.ts` | 19 | Supporting reference | MLXActivationSource@1, MLXModelRegistration@2, MLXDiagnostic@6 |
| `shared/modelCapabilities.ts` | 05 | Supporting reference | CapabilityTransport@3, ModelCapability@4, knownReasoningEfforts@36, resolveReasoningEfforts@50, knownReasoningDefault@54, VerifiedModelCapabilities@62, verifiedModelCapabilities@78, supportsImageInput@103 |
| `shared/modelCatalog.ts` | 05 | Supporting reference | ParsedGPTModel@3, parseGPTModel@7, isSelectableOpenAIAPIGptModel@22, isAvailableOpenAIAPIGptModel@27, compareVariant@31, openAIAPIGptModels@44 |
| `shared/modelLimits.ts` | 03 | Supporting reference | ModelLimits@1, modelLimits@30, openAIContext@36, tokenCost@49 |
| `shared/openAIBilling.ts` | 05 | AI-18 | MonthlyCost@8, SpendLimit@9, SpendAlerts@10, BillingScope@11, OpenAIBillingSnapshot@15, openAIBillingUrl@17, chatGPTUsageUrl@18, subscriptionQuotaNotices@19, apiBalanceNotices@24, remainingAllowance@31, billingPresentation@40 |
| `shared/outputPolicy.ts` | 06 | Supporting reference | APIReasoningEffort@4, effectiveEffort@5, outputBudget@11 |
| `shared/permissions.ts` | 13 | Supporting reference | ATHENA_PERMISSIONS@3, permissionSchema@4, AthenaPermission@5, PermissionStatus@6, OSPermissionStatus@7, permissionInputSchema@8, permissionSettingsSchema@9, permissionPreferenceSchema@10, PermissionPreferences@11, filesystemAccessSchema@12, FilesystemAccessMode@13, FilesystemAccessStatus@14, emptyPermissionPreferences@15, PermissionInfo@17, rememberedSandboxCommandSchema@30, rememberedScopeSchema@39, RememberedScope@46, rememberedRuleSchema@47, RememberedRule@48, rememberedStateSchema@49, RememberedState@50, rememberedCommandSchema@51, RememberedCommand@56, PermissionSnapshot@57, PermissionResult@58, PERMISSION_LABELS@59, PERMISSION_DESCRIPTIONS@62, unavailablePermissions@71 |
| `shared/projectEditor.ts` | 06 | Supporting reference | projectEditorCommandSchema@3, ProjectEditorCommand@7, ProjectEditorResult@8 |
| `shared/projectGit.ts` | 06 | Supporting reference | projectGitCommandSchema@4, ProjectGitCommand@10, ProjectGitState@11, ProjectGitResult@22, ProjectGitEvent@23 |
| `shared/providerUsage.ts` | 05 | Supporting reference | usageProviderSchema@6, UsageProvider@7, usagePeriodSchema@8, UsagePeriod@9, usageRecordSchema@11, UsageRecord@20, RequestUsage@21, UsageSink@22, periodStart@23, usageQuerySchema@31, UsageQuery@32, usageCommandSchema@33, UsageCommand@38, OrganizationUsageSnapshot@39, ProviderUsageResult@40, UsageTotals@41, add@46, LocalUsageSnapshot@54, aggregateUsage@60, usageMetrics@78 |
| `shared/realtimeVoice.ts` | 07 | Supporting reference | REALTIME_MODEL@3, realtimeVoices@4, realtimePreferences@5, realtimeUsageSchema@18, RealtimeUsage@24, realtimeCost@25, realtimeTools@36, functionParameters@61, realtimeCallSchema@78, RealtimeCall@79, ToolReceipt@80 |
| `shared/searchOutcome.ts` | 10 | TOOL-04 | searchStatusSchema@3, SearchStatus@4, searchAttemptSchema@5, SearchAttempt@6, SearchError@8 |
| `shared/settings.ts` | 11 | Supporting reference | SIZE@19, DEFAULT_WANDER_INTERVAL_SECONDS@20, DEFAULT_ACTION_INTERVAL_SECONDS@21, MIN_WANDER_INTERVAL@22, MAX_WANDER_INTERVAL@23, MIN_MOVEMENT_SPEED@24, MAX_MOVEMENT_SPEED@25, pointSchema@26, settingsSchema@29, Settings@140, settingsPatchSchema@148, SettingsPatch@149, defaultSettings@150, restoreSettings@152, mergeSettings@227 |
| `shared/slashCommands.ts` | 04 | CHAT-08 | slashSourceSchema@3, SlashSource@4, slashCommandMetaSchema@5, SlashCommandMeta@9, SlashCommandDefinition@10, SlashCommandCatalog@26, slashCatalogRequestSchema@27, BUILTIN_SLASH_COMMANDS@29, slashQuery@41, commandAtStart@47, SlashResolution@51, resolveSlashCommand@53, filterSlashCommands@59 |
| `shared/speech.ts` | 07 | Supporting reference | SPEECH_VOICES@5, speechVoiceSchema@6, SpeechVoice@7, DEFAULT_SPEECH_VOICE@8, MIN_SPEECH_SPEED@9, MAX_SPEECH_SPEED@10, MAX_SPEECH_CHUNK_CHARACTERS@11, MAX_SPEECH_AUDIO_BYTES@12, speechIdentitySchema@13, speechStartSchema@14, speechStopSchema@15, speechPartSchema@16, SpeechIdentity@17, SpeechStart@18, SpeechStop@19, SpeechPart@20, SpeechAudioResult@21, SpeechStatus@22, speechText@25, speechChunks@38, nextStreamSpeechPart@57 |
| `shared/startup.ts` | 03 | Supporting reference | SPLASH_TRANSITION_MS@2, STARTUP_IPC@3, StartupStage@4, StartupPresentation@5, splashDurationMs@7 |
| `shared/streamDiagnostics.ts` | 06 | Supporting reference | streamFailureKindSchema@3, StreamFailureKind@9, streamPhaseSchema@11, StreamPhase@12, streamDiagnosticSchema@15, StreamDiagnostic@38 |
| `shared/subagentContext.ts` | 06 | Supporting reference | ModelContextLimits@2, subagentContextAllocation@9 |
| `shared/subagents.ts` | 06 | Supporting reference | subagentSettingsSchema@6, SubagentSettings@17, subagentDefaults@18, subagentScopeSchema@19, subagentRequestSchema@20, SubagentRequest@33, subagentResultSchema@34, SubagentResult@41, subagentResultDiagnosticsSchema@42, SubagentResultDiagnostics@48, subagentRequirementSchema@49, SubagentRequirement@57, subagentBudgetSchema@58, SubagentBudget@70, subagentExecutionBudgetSchema@71, SubagentExecutionBudget@79, subagentRunSchema@80, SubagentRun@98 |
| `shared/taskActivity.ts` | 03 | Supporting reference | currentTaskActivity@4, taskScreenTitle@14, taskVisualModeForActivity@25, taskVisualModeForStatus@43 |
| `shared/taskHologramLayout.ts` | 09 | Supporting reference | taskHologramLayout@2 |
| `shared/textAttachments.ts` | 03 | Supporting reference | inferPastedTextName@8 |
| `shared/thirdPartyInference.ts` | 05 | AI-11, AI-13, AI-16 | inferenceProviderSchema@5, inferenceProtocolSchema@6, inferenceAuthSchema@7, inferenceCapabilitiesSchema@8, inferenceModelSchema@9, inferenceHeaderSchema@10, inferenceConnectionSchema@11, InferenceConnection@18, inferenceCatalogSelectable@20, InferenceModel@21, InferenceProvider@22, InferenceProtocol@23, InferenceAuth@24, inferenceModelEfforts@25, inferenceSecretInputSchema@31, inferenceConnectionInputSchema@32, inferenceCommandSchema@33, InferenceCommand@47, InferenceResult@48 |
| `shared/unifiedAccounts.ts` | 05 | AI-01, AI-05 | claudeSubscriptionUnavailable@5, accountProviderSchema@7, AccountProvider@8, accountRouteSchema@9, AccountRoute@10, AccountModel@11, ConnectedAccount@12, UnifiedAccountCatalog@13, modelSelectionSchema@14, ModelSelection@15, accountKey@16, accountPreferenceKey@17, executionProviderSchema@19, ExecutionProvider@20, executionEngine@22, chatExecutionProvider@28 |
| `shared/usage.ts` | 03 | Supporting reference | UsageAvailability@1, UsageMetricKind@2, UsageMetric@4, UsageQuota@13, UsageQuotaGroup@23, UsageDashboardData@30 |
| `shared/voice.ts` | 07 | Supporting reference | MAX_RECORDING_MS@3, MAX_AUDIO_BYTES@4, TRANSCRIPTION_TIMEOUT_MS@5, voiceIdentitySchema@6, voiceClipSchema@7, VoiceIdentity@11, VoiceClip@12, VoicePhase@13, VoiceSnapshot@14, VoiceResult@15 |
| `shared/voiceBrowser.ts` | 08 | Supporting reference | voiceBrowserActionSchema@4, VoiceBrowserAction@18 |
| `shared/voiceIntent.ts` | 07 | Supporting reference | voiceControlIntent@3 |
| `shared/voiceResponse.ts` | 07 | Supporting reference | voiceReasoningEffort@4, VoiceSentenceBuffer@18, VoiceSentenceBuffer.push@24, VoiceSentenceBuffer.flush@44, VoiceSegmentQueue@53, VoiceSegmentQueue.push@57, VoiceSegmentQueue.take@63, VoiceSegmentQueue.finish@72, VoiceSegmentQueue.cancel@73 |
| `shared/vroidActions.ts` | 19 | Supporting reference | VROID_ACTIONS@2, VroidActionId@24, VROID_ACTION_IDS@25, VROID_RANDOM_IDS@26, VROID_IDLE_MS@27, VROID_FADE_MS@28, VroidPlayback@29, VroidActionSession@36, VroidVoicePhase@43, VroidVoicePlayback@44, VroidVoiceSession@45, VroidVoiceClips@52, VroidClipReport@59, VroidActionSnapshot@60, vroidPlaybackTime@66 |
| `shared/webAccess.ts` | 10 | TOOL-01 | webAccessSettingsSchema@4, WebAccessSettings@19, webAccessDefaults@20, WebSearchStatus@22, LocalSearchStatus@34, WebSearchTestResult@36, WebCitation@43 |

### src

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `src/app/App.tsx` | 04 | Supporting reference | App@8 |
| `src/app/ControlCenter.tsx` | 04 | UI-01 | ControlCenter@18 |
| `src/assets/avatars/vroid-athena/animations/Talking.vrma` | 19 | Supporting reference | Asset or manifest |
| `src/assets/avatars/vroid-athena/animations/Talking_Gestures_Only.vrma` | 19 | Supporting reference | Asset or manifest |
| `src/assets/avatars/vroid-athena/animations/VRMA_01(全身を見せる).vrma` | 19 | Supporting reference | Asset or manifest |
| `src/assets/avatars/vroid-athena/animations/VRMA_02(挨拶).vrma` | 19 | Supporting reference | Asset or manifest |
| `src/assets/avatars/vroid-athena/animations/VRMA_03(Vサイン).vrma` | 19 | Supporting reference | Asset or manifest |
| `src/assets/avatars/vroid-athena/animations/VRMA_04(撃つ).vrma` | 19 | Supporting reference | Asset or manifest |
| `src/assets/avatars/vroid-athena/animations/VRMA_05(回る).vrma` | 19 | Supporting reference | Asset or manifest |
| `src/assets/avatars/vroid-athena/animations/VRMA_06(モデルポーズ).vrma` | 19 | Supporting reference | Asset or manifest |
| `src/assets/avatars/vroid-athena/animations/VRMA_07(屈伸運動).vrma` | 19 | Supporting reference | Asset or manifest |
| `src/assets/avatars/vroid-athena/animations/angry.vrma` | 19 | Supporting reference | Asset or manifest |
| `src/assets/avatars/vroid-athena/animations/blush.vrma` | 19 | Supporting reference | Asset or manifest |
| `src/assets/avatars/vroid-athena/animations/bow.vrma` | 19 | Supporting reference | Asset or manifest |
| `src/assets/avatars/vroid-athena/animations/clapping.vrma` | 19 | Supporting reference | Asset or manifest |
| `src/assets/avatars/vroid-athena/animations/goodbye.vrma` | 19 | Supporting reference | Asset or manifest |
| `src/assets/avatars/vroid-athena/animations/idle.vrma` | 19 | Supporting reference | Asset or manifest |
| `src/assets/avatars/vroid-athena/animations/jump.vrma` | 19 | Supporting reference | Asset or manifest |
| `src/assets/avatars/vroid-athena/animations/look-around.vrma` | 19 | Supporting reference | Asset or manifest |
| `src/assets/avatars/vroid-athena/animations/relax.vrma` | 19 | Supporting reference | Asset or manifest |
| `src/assets/avatars/vroid-athena/animations/sad.vrma` | 19 | Supporting reference | Asset or manifest |
| `src/assets/avatars/vroid-athena/animations/sleepy.vrma` | 19 | Supporting reference | Asset or manifest |
| `src/assets/avatars/vroid-athena/animations/surprised.vrma` | 19 | Supporting reference | Asset or manifest |
| `src/assets/avatars/vroid-athena/animations/thinking.vrma` | 19 | Supporting reference | Asset or manifest |
| `src/assets/avatars/vroid-athena/model.vrm` | 19 | Supporting reference | Asset or manifest |
| `src/assets/avatars/vroid-athena/thumbnail-transparent.png` | 19 | Supporting reference | Asset or manifest |
| `src/assets/avatars/vroid-athena/thumbnail.png` | 19 | Supporting reference | Asset or manifest |
| `src/assets/companion-cityscape.png` | 04 | Supporting reference | Asset or manifest |
| `src/components/ApprovalActions.tsx` | 04 | UI-05 | ApprovalRememberScope@3, ApprovalActions@8 |
| `src/components/PermissionPrompt.tsx` | 13 | Supporting reference | ApprovalMessage@7, ApprovalRecord@8, latestApprovalRecord@10, latestPendingApproval@18, selectActiveApproval@25, ApprovalChange@46, ApprovalShell@53, PermissionPrompt@81, PromptState@93, PromptAction@100, createPromptState@106, promptReducer@110, HeldPermissionPrompt@132 |
| `src/components/shared/Logo.tsx` | 04 | Supporting reference | Logo@1 |
| `src/components/ui/Controls.tsx` | 04 | Supporting reference | Toggle@4, SettingRow@7, SettingsDisclosure@11, Slider@17, Section@32 |
| `src/components/ui/CustomSelect.tsx` | 04 | UI-02 | CustomSelectOption@6, CustomSelect@15 |
| `src/hooks/useVisibility.ts` | 09 | AV-07 | useVisibility@2 |
| `src/hooks/useWindowSize.ts` | 04 | Supporting reference | useWindowSize@3 |
| `src/main.tsx` | 04 | Supporting reference | Module, document or configuration |
| `src/services/desktop.ts` | 04 | Supporting reference | desktop@156, isDesktop@157 |
| `src/services/speech/audioDevices.ts` | 07 | Supporting reference | setAudioDiscoveryVisibility@14, currentAudioDevices@19, onAudioDevices@20, accept@21, refreshAudioDevices@25, connectAudioDevices@43, microphoneConstraints@53, routeSpeech@64, MicrophoneSource@111, MicrophoneSource.getStream@136, MicrophoneSource.open@143, MicrophoneSource.needsReconnect@169, MicrophoneSource.close@170 |
| `src/services/speech/handsFreeAudio.ts` | 07 | VO-03 | handsFreeAudio@6 |
| `src/services/speech/liveHistory.ts` | 07 | VO-09 | Fragment@3, LiveHistory@4, LiveHistory.sample@10, LiveHistory.interrupt@11, LiveHistory.resume@12, LiveHistory.delegated@13, LiveHistory.add@14, LiveHistory.drain@20 |
| `src/services/speech/livePeer.ts` | 07 | VO-01, VO-07, VO-10 | Phase@11, Options@12, isLiveGoodbye@27, LiveTranscript@30, LiveTranscript.append@36, LiveTranscript.retire@44, LiveTranscript.latest@50, LiveTranscript.collect@60, LiveTranscript.take@83, LivePeer@95, LivePeer.activity@153, LivePeer.send@154, LivePeer.start@155, LivePeer.refreshWindow@265, LivePeer.offset@281, LivePeer.interruptSpeech@282, LivePeer.resumeListening@288, LivePeer.checkpoint@291, LivePeer.play@304, LivePeer.receive@334, LivePeer.automationProgress@436, LivePeer.submittedTaskEnded@446, LivePeer.stopAutomation@453, LivePeer.setVolume@465, LivePeer.replaceMicrophone@467, LivePeer.silence@485, LivePeer.close@492, LivePeer.finish@499 |
| `src/services/speech/playbackAmplitude.ts` | 07 | Supporting reference | audioRms@2, speechLevel@12, PlaybackAmplitude@17, PlaybackAmplitude.setSinkId@25, PlaybackAmplitude.prepare@38, PlaybackAmplitude.start@59, PlaybackAmplitude.stop@69, PlaybackAmplitude.dispose@79 |
| `src/services/speech/realtimeEvents.ts` | 07 | VO-01 | State@3, Turn@12, turn@13, RealtimeEvents@19, RealtimeEvents.message@30, RealtimeEvents.receive@33, RealtimeEvents.dispose@107, RealtimeEvents.cancelPending@108 |
| `src/services/speech/speechPlayer.ts` | 07 | Supporting reference | SpeechAPI@6, SpeechPlayer@8, SpeechPlayer.clearAudio@22, SpeechPlayer.start@32, SpeechPlayer.same@41, SpeechPlayer.playPart@44, SpeechPlayer.advance@95, SpeechPlayer.onChatUpdate@106, SpeechPlayer.handleRemote@111, SpeechPlayer.setVolume@114, SpeechPlayer.setSpeed@115, SpeechPlayer.stop@116, SpeechPlayer.dispose@129 |
| `src/services/speech/voiceCapture.ts` | 07 | VO-04 | VoiceAPI@5, recordingToWav@7, Recording@27, CaptureHooks@33, VoiceCapture@35, VoiceCapture.phaseChanged@40, VoiceCapture.startLevelMeter@43, VoiceCapture.switchInput@71, VoiceCapture.begin@84, VoiceCapture.finish@145, VoiceCapture.upload@157, VoiceCapture.cancel@179 |
| `src/startup/splash.css` | 04 | Supporting reference | Module, document or configuration |
| `src/startup/splash.ts` | 04 | Supporting reference | stop@39 |
| `src/startup/splashScene.ts` | 04 | Supporting reference | createSplashScene@7 |
| `src/store/athenaChatStore.ts` | 19 | Supporting reference | AthenaChatStore@6, request@17, approvalRequest@29, useAthenaChat@40, connectAthenaChat@49 |
| `src/store/athenaStore.ts` | 04 | UI-01 | AthenaStore@7, useAthena@18, connectDesktop@34 |
| `src/store/chatStore.ts` | 04 | CHAT-02 | ChatStore@6, request@20, approvalRequest@30, useChat@37, connectChat@49 |
| `src/store/permissionStore.ts` | 13 | Supporting reference | PermissionStore@5, mutate@17, usePermissions@27 |
| `src/styles/academy.css` | 19 | Supporting reference | Module, document or configuration |
| `src/styles/ai.css` | 04 | Supporting reference | Module, document or configuration |
| `src/styles/athenaChat.css` | 19 | Supporting reference | Module, document or configuration |
| `src/styles/audioDevices.css` | 07 | Supporting reference | Module, document or configuration |
| `src/styles/automationProgress.css` | 08 | Supporting reference | Module, document or configuration |
| `src/styles/chat.css` | 04 | Supporting reference | Module, document or configuration |
| `src/styles/conversations.css` | 04 | Supporting reference | Module, document or configuration |
| `src/styles/floatingConversation.css` | 04 | Supporting reference | Module, document or configuration |
| `src/styles/global.css` | 04 | UI-03 | Module, document or configuration |
| `src/styles/handsFree.css` | 07 | Supporting reference | Module, document or configuration |
| `src/styles/mediaGeneration.css` | 10 | Supporting reference | Module, document or configuration |
| `src/styles/myAthena.css` | 19 | Supporting reference | Module, document or configuration |
| `src/styles/permissions.css` | 13 | Supporting reference | Module, document or configuration |
| `src/styles/taskHolograms.css` | 09 | Supporting reference | Module, document or configuration |
| `src/styles/ui-overrides.css` | 04 | UI-03 | Module, document or configuration |
| `src/styles/voice.css` | 07 | Supporting reference | Module, document or configuration |
| `src/three/AthenaAnimations.ts` | 09 | AV-06 | AnimationOptions@6, taskGesture@7, animateAthena@24 |
| `src/three/AthenaEffects.tsx` | 09 | AV-02 | AthenaEffects@6 |
| `src/three/AthenaIdleActions.ts` | 09 | Supporting reference | ActionPose@5, idleActionPose@22 |
| `src/three/AthenaModel.tsx` | 09 | AV-01, AV-06 | Joint@21, Eye@24, AthenaModel@29 |
| `src/three/AthenaScene.tsx` | 09 | AV-07 | RenderClock@21, ScenePlacement@32, SceneBoundary@48, SceneBoundary.getDerivedStateFromError@50, SceneBoundary.render@51, SceneFallbackAvatar@54, AthenaScene@81 |
| `src/three/AvatarSpawnEffect.tsx` | 09 | Supporting reference | AvatarSpawnEffect@79 |
| `src/three/CompanionShowcaseScene.tsx` | 09 | Supporting reference | SceneProps@22, PreviewClock@29, PreviewCamera@40, ThumbnailCamera@73, AvatarLights@87, ShowcaseBoundary@96, ShowcaseBoundary.getDerivedStateFromError@98, ShowcaseBoundary.render@99, CompanionShowcaseScene@102, VrmPortrait@124, CompanionAvatarThumbnail@142 |
| `src/three/EnhancedAthena.tsx` | 09 | AV-01, AV-02 | EnhancedSurface@12, Shell@29, Obsidian@33, Alloy@37, LightRing@44, CurvedVisor@47, LensEye@55, EnhancedHead@69, EnhancedTorso@99, JointHub@116, EnhancedUpperArm@124, MechanicalHand@138, EnhancedLowerArm@164, EnhancedLeg@175, EnhancedEnergy@192 |
| `src/three/FloatingAvatarTransition.tsx` | 09 | AV-07 | AVATAR_FADE_MS@6, avatarTransitionPose@7, FloatingAvatarTransition@17 |
| `src/three/ShowcaseParticles.tsx` | 09 | Supporting reference | ShowcaseParticles@6 |
| `src/three/TaskWorkScreen.tsx` | 09 | AV-05 | curvedScreenGeometry@9, TaskWorkScreen@25 |
| `src/three/TaskWorkingMode.tsx` | 09 | AV-05 | taskEnding@6, workingTransitionStart@7, workingEnvelope@13, WorkingFrame@20, useWorkingFrame@22, TaskWorkingMode@25 |
| `src/three/VroidAvatar.tsx` | 19 | EX-07 | Screen@13, VroidAvatar@15 |
| `src/three/enhancedHelmetGeometry.ts` | 09 | Supporting reference | HELMET@4, ENHANCED_EYE_SPACING@5, ENHANCED_EYE_HEIGHT@6, helmetSurfaceZ@8, createVisorGeometry@16 |
| `src/three/floatingProjection.ts` | 09 | Supporting reference | setFloatingProjection@5 |
| `src/three/importAvatar.ts` | 19 | EX-07 | modelCommand@7, renderModelPortrait@15, forgetModelPortrait@43, getModelPortrait@44, integrateImportedAvatar@66 |
| `src/three/showcaseMotion.ts` | 09 | Supporting reference | AvatarVariant@3, AVATAR_LABELS@4, showcasePreviewCameraPose@7, vroidPreviewCameraPose@13, showcaseRenderPolicy@21 |
| `src/three/taskScreenContent.ts` | 09 | Supporting reference | fit@4, isCodingScreen@10, taskScreenTexture@14 |
| `src/three/taskWorkingPose.ts` | 09 | Supporting reference | CONSOLE@4, ARM@5, ScreenPoint@6, workingGaze@13, workingInteraction@28, consolePoint@40, WorkingArmSolver@48, WorkingArmSolver.solve@58 |
| `src/three/useVroidController.ts` | 19 | EX-08 | useVroidController@7 |
| `src/three/useVroidInstance.ts` | 19 | Supporting reference | useVroidInstance@8 |
| `src/three/voiceAmplitude.ts` | 09 | AV-06 | setVoiceAmplitude@3, voiceAmplitude@7, mouthOpenForAmplitude@9 |
| `src/three/vroidAnimation.ts` | 19 | EX-08 | vroidActionFor@7, VroidAnimationController@24, VroidAnimationController.play@60, VroidAnimationController.update@86, VroidAnimationController.synchronize@99, VroidAnimationController.synchronizeVoice@147, VroidAnimationController.voicePhaseActions@181, VroidAnimationController.sampleLoop@190, VroidAnimationController.samplePlayback@201, VroidAnimationController.dispose@212 |
| `src/three/vroidAssets.ts` | 19 | Supporting reference | VROID_ANIMATIONS@11, VROID_VOICE_ANIMATIONS@17, VroidAnimationName@21, VROID_AVATAR@22, VroidInstance@27, createVroidVoiceClips@40, fitVroid@61, installEmbeddedVrmImageLoader@68, createVroidLoader@96, loadVroidInstance@104, disposeVroid@183 |
| `src/types/global.d.ts` | 12 | Supporting reference | Module, document or configuration |

### src/features/athena

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `src/features/athena/CompanionPage.tsx` | 04 | Supporting reference | CompanionPage@12 |
| `src/features/athena/CompanionShowcase.tsx` | 09 | AV-01 | CompanionShowcase@19 |
| `src/features/athena/ModelCardMenu.tsx` | 19 | Supporting reference | ModelCardMenu@5 |
| `src/features/athena/ModelDialog.tsx` | 19 | Supporting reference | ModelDialog@5 |
| `src/features/athena/companionShowcase.css` | 04 | Supporting reference | Module, document or configuration |

### src/features/athena-ai

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `src/features/athena-ai/AcademyAdvanced.tsx` | 19 | Supporting reference | CorrectionKind@8, AcademyAdvanced@15 |
| `src/features/athena-ai/AcademyCodeHosts.tsx` | 19 | Supporting reference | AcademyCodeHosts@9 |
| `src/features/athena-ai/AcademyCourseResults.tsx` | 19 | Supporting reference | AcademyCourseResults@5 |
| `src/features/athena-ai/AcademyCourseView.tsx` | 19 | Supporting reference | AcademyCourseView@12 |
| `src/features/athena-ai/AcademyDesign.tsx` | 19 | Supporting reference | AcademyHeader@6, AcademyProgress@10, AcademyStatus@13, AcademyModelPanel@17, FineStep@23 |
| `src/features/athena-ai/AcademyFineTuningView.tsx` | 19 | Supporting reference | downloadSample@14, AcademyFineTuningView@18 |
| `src/features/athena-ai/AcademyStudio.tsx` | 19 | Supporting reference | AcademyStudio@8 |
| `src/features/athena-ai/AcademyTrainingPanel.tsx` | 19 | Supporting reference | benchmarkFormat@6, ReviewControls@11, ComparisonResults@21 |
| `src/features/athena-ai/AthenaAcademy.tsx` | 19 | EX-02 | courseTone@16, AthenaAcademy@17 |
| `src/features/athena-ai/AthenaChat.tsx` | 19 | EX-01 | localActivitySummary@33, LocalMessage@40, AthenaChat@94 |
| `src/features/athena-ai/AthenaChatSidebar.tsx` | 19 | EX-01 | relativeTime@9, AthenaChatSidebar@18 |
| `src/features/athena-ai/MyAthenaPage.tsx` | 19 | EX-01 | MyAthenaTab@7, MyAthenaPage@9 |
| `src/features/athena-ai/localContextNotice.ts` | 19 | Supporting reference | localContextNotice@5 |

### src/features/chat

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `src/features/chat/AgentActivity.tsx` | 04 | UI-08 | StreamDiagnostics@14, isComputerActivity@24, operationKind@26, changeKind@43, changeCounts@48, StatusMark@57, terminalResult@65, OperationDetails@78, SubagentDetails@91, ActivityRow@135, PermissionDecisionRow@145, groupSummary@169, groupFailures@198, ActivityGroup@202, AgentTimeline@276, ChangeReview@340, FinalChangeSummary@361, AgentActivity@367, AgentDuration@408 |
| `src/features/chat/AnchoredPopover.tsx` | 04 | UI-02 | PopoverRect@4, PopoverPosition@5, PopoverBounds@8, computePopoverPosition@10, getPopoverBounds@28, anchorIsVisible@46, AnchoredPopover@59 |
| `src/features/chat/ApplicationAutomationProgress.tsx` | 08 | Supporting reference | ApplicationAutomationProgress@6 |
| `src/features/chat/ArtifactCards.tsx` | 04 | CHAT-06 | formatBytes@8, Pan@14, ArtifactCards@21 |
| `src/features/chat/AttachmentCards.tsx` | 04 | CHAT-05 | Preview@7, fitImageZoom@9, AttachmentCards@16 |
| `src/features/chat/ChatChoices.tsx` | 04 | UI-05 | ChoicePrompt@7, parseChoicePrompt@8, ChatChoices@13 |
| `src/features/chat/ChatMessage.tsx` | 04 | TXT-01, UI-07 | ChatMessage@16 |
| `src/features/chat/ChatTooltip.tsx` | 04 | Supporting reference | ChatTooltip@5 |
| `src/features/chat/ChatView.tsx` | 04 | CHAT-04 | ChatView@32 |
| `src/features/chat/CodexQuestions.tsx` | 04, 06 | ADD-02, UI-05 | CodexQuestions@5 |
| `src/features/chat/CollapsibleUserMessage.tsx` | 04 | UI-07 | USER_MESSAGE_COLLAPSED_HEIGHT@4, collapsedHeight@6, CollapsibleUserMessage@15 |
| `src/features/chat/ComposerActions.tsx` | 04 | Supporting reference | ComposerAction@6, ComposerActions@14 |
| `src/features/chat/ConversationControls.tsx` | 05 | AI-16 | ConversationControls@17 |
| `src/features/chat/ConversationSidebar.tsx` | 04 | CHAT-01, CHAT-03 | ConversationSidebar@9 |
| `src/features/chat/CursorConfiguredModelSelect.tsx` | 05 | Supporting reference | CursorConfiguredModelSelect@6 |
| `src/features/chat/CursorModelSelect.tsx` | 05 | Supporting reference | CursorChoice@4, CursorModelSelect@6 |
| `src/features/chat/GitBranchSelector.tsx` | 06 | PRJ-04 | GitBranchError@7, GitBranchSelector@23 |
| `src/features/chat/LocalChat.tsx` | 19 | Supporting reference | LocalChat@8 |
| `src/features/chat/MediaJobControls.tsx` | 10 | TOOL-09 | MediaJobControls@6, MediaRevision@98 |
| `src/features/chat/MessageMarkdown.tsx` | 04 | UI-06 | CopyText@10, plainText@16, MermaidDiagram@20, CodeBlock@46, MessageMarkdown@53 |
| `src/features/chat/OpenInVSCode.tsx` | 06 | PRJ-06 | OpenInVSCode@5 |
| `src/features/chat/SlashCommandPicker.tsx` | 04 | CHAT-08 | SlashCommandPicker@6 |
| `src/features/chat/UnifiedModelSelect.tsx` | 05 | AI-01 | Props@5, UnifiedModelSelect@12 |
| `src/features/chat/WorkspacePanel.tsx` | 06 | PRJ-01 | WorkspacePanel@8 |
| `src/features/chat/agentTimelinePresentation.ts` | 04 | UI-08 | ActivityFamily@3, TimelineBlock@4, activitySectionId@9, activityFamily@13, timelineBlocks@26, activityTarget@69, normalizeActivityFileIdentity@86, MutationFileSummary@133, reportedFileChanges@136, mutationFileSummary@156, readFileCount@206, activityFileSummaryLabels@217, groupLabel@234, operationLabel@252, activityState@276 |
| `src/features/chat/conversationScrollKey.ts` | 04 | CHAT-03 | textFingerprint@3, conversationScrollKey@15 |
| `src/features/chat/projectCollapse.ts` | 04 | CHAT-03 | ProjectCollapseState@1, readProjectCollapseState@5, writeProjectCollapseState@16 |
| `src/features/chat/richPaste.ts` | 04 | CHAT-05 | clipboardHtmlToMarkdown@2 |
| `src/features/chat/scrollTranscript.ts` | 04 | Supporting reference | scrollWithinTranscript@2 |

### src/features/floating

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `src/features/floating/FloatingAthena.tsx` | 09 | AV-04 | FloatingAthena@9 |
| `src/features/floating/FloatingConversation.tsx` | 04 | CHAT-07 | FloatingConversation@14 |
| `src/features/floating/MiniPanel.tsx` | 04 | CHAT-07 | MiniPanel@12 |
| `src/features/floating/TaskHolograms.tsx` | 09 | AV-05 | TaskHolograms@8 |

### src/features/meetings

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `src/features/meetings/MeetingScreenAccess.tsx` | 10 | MTG-03 | MeetingScreenAccess@4 |
| `src/features/meetings/MeetingSettings.tsx` | 10 | Supporting reference | meetingTemplates@4, MeetingModelSelect@8, MeetingSettings@13 |
| `src/features/meetings/MeetingView.tsx` | 10 | MTG-01 | MeetingView@12 |
| `src/features/meetings/meetingCapture.ts` | 06, 10 | ADD-08, MTG-01 | pcmWav@2, MeetingCapture@8, MeetingCapture.start@11, MeetingCapture.fail@40, MeetingCapture.finish@41, MeetingCapture.stop@42 |
| `src/features/meetings/meetings.css` | 10 | Supporting reference | Module, document or configuration |
| `src/features/meetings/useMeetingCapture.ts` | 10 | MTG-02 | useMeetingCapture@6 |

### src/features/settings

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `src/features/settings/AISettings.tsx` | 04 | Supporting reference | loadAccountCatalog@37, loadAccountCatalogOnce@47, AISettings@55 |
| `src/features/settings/AntigravitySettings.tsx` | 05 | Supporting reference | AntigravitySettings@11 |
| `src/features/settings/ApplicationAutomationSettings.tsx` | 08 | GUIDE-02 | ApplicationAutomationSettings@9 |
| `src/features/settings/AudioDeviceSettings.tsx` | 07 | Supporting reference | AudioDeviceSettings@10 |
| `src/features/settings/AuthorizedApplicationsSettings.tsx` | 08 | DESK-02 | ComputerSettings@10, AuthorizedApplicationsSettings@12 |
| `src/features/settings/AutomationPermissionsSettings.tsx` | 13 | Supporting reference | AutomationPermissionsSettings@28 |
| `src/features/settings/ChatGPTSettings.tsx` | 05 | AI-02 | ChatGPTSettings@15 |
| `src/features/settings/ClaudeAPISettings.tsx` | 05 | AI-05, AI-06 | ClaudeAPISettings@9 |
| `src/features/settings/CodexHistory.tsx` | 06 | ADD-02 | CodexHistory@5 |
| `src/features/settings/ContextSettings.tsx` | 06 | ADD-05 | ContextSettings@11 |
| `src/features/settings/CopilotSettings.tsx` | 05 | Supporting reference | CopilotSettings@13 |
| `src/features/settings/CursorSettings.tsx` | 05 | Supporting reference | CursorStatus@8, CursorSettings@11 |
| `src/features/settings/GenerationSettings.tsx` | 06 | ADD-05 | GenerationSettings@8 |
| `src/features/settings/LiveVoiceSettings.tsx` | 07 | VO-02 | LiveVoiceSettings@14 |
| `src/features/settings/LocalAISettings.tsx` | 19 | EX-03 | restoredLocalUsage@16, LocalAISettings@25 |
| `src/features/settings/MediaGenerationSettings.tsx` | 10 | TOOL-09 | NumberControl@44, MediaGenerationSettings@74 |
| `src/features/settings/PermissionSettings.tsx` | 13 | Supporting reference | PermissionSettings@11 |
| `src/features/settings/ProjectAccessSettings.tsx` | 04 | Supporting reference | ProjectAccessSettings@9 |
| `src/features/settings/ProviderUsageDashboard.tsx` | 05 | AI-18 | ProviderUsageDashboard@9 |
| `src/features/settings/SettingsPage.tsx` | 03, 04 | DOM-04, UI-03, UI-04 | SettingsPage@25 |
| `src/features/settings/SubagentSettings.tsx` | 04 | Supporting reference | SubagentSettings@22 |
| `src/features/settings/ThirdPartyInferenceSettings.tsx` | 05 | AI-10 | HeaderDraft@12, InferenceModel@13, Draft@14, fresh@20, connectionInput@24, fromProfile@28, saveFile@29, ThirdPartyInferenceSettings@31, ModelReasoningSettings@94, Editor@111 |
| `src/features/settings/UsageDashboard.tsx` | 05 | Supporting reference | UsageDashboardProps@5, displayValue@19, UsageDashboard@25 |
| `src/features/settings/VoiceInteractionSettings.tsx` | 07 | Supporting reference | VoiceInteractionSettings@19 |
| `src/features/settings/VoiceSettings.tsx` | 07 | Supporting reference | VoiceSettings@12 |
| `src/features/settings/VroidActionSettings.tsx` | 19 | Supporting reference | VroidActionSettings@9 |
| `src/features/settings/WebToolsSettings.tsx` | 06 | ADD-06 | WebToolsSettings@8 |
| `src/features/settings/observedUsage.ts` | 04 | Supporting reference | observedConversationUsage@4 |

### src/features/voice

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `src/features/voice/HandsFreeAssistant.tsx` | 07 | VO-03, VO-07 | Phase@17, CaptureRuntime@18, releaseCapture@31, frameRms@39, speechThresholds@45, microphoneConstraints@50, isPersistentSpeechServiceError@55, asBlobBytes@59, speakable@63, HandsFreeAssistant@67 |
| `src/features/voice/PushToTalk.tsx` | 07 | VO-04 | PushToTalk@9 |
| `src/features/voice/useSpeechOutput.ts` | 07 | Supporting reference | useSpeechOutput@9 |
| `src/features/voice/voiceWebCommand.ts` | 07 | Supporting reference | VoiceWebOpen@1, parseVoiceWebOpen@9 |

### tests

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `tests/academyBenchmarks.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/academyContextIsolation.test.ts` | 15 | Supporting reference | context@10 |
| `tests/academyCourseResults.test.tsx` | 15 | Supporting reference | Test definitions / fixture |
| `tests/academyCourses.test.ts` | 15 | Supporting reference | fixture@15 |
| `tests/academyIntegrations.test.ts` | 15 | Supporting reference | setup@8 |
| `tests/academyKnowledge.test.ts` | 15 | Supporting reference | localOllama@20 |
| `tests/academyModuleIsolation.test.ts` | 15 | Supporting reference | ollama@15 |
| `tests/academyPhase6.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/academyPhase7.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/academyPractical.test.ts` | 15 | Supporting reference | fixture@24 |
| `tests/academyService.test.ts` | 15, 19 | EX-02 | Test definitions / fixture |
| `tests/academyStudio.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/academyTraining.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/academyView.test.tsx` | 15 | Supporting reference | Test definitions / fixture |
| `tests/acpFileChanges.test.ts` | 06, 15 | ADD-03 | workspace@8 |
| `tests/actionNarrator.test.ts` | 07, 15 | SPK-01 | fixture@7 |
| `tests/actionVoiceIntegration.test.ts` | 07, 15 | SPK-01 | Test definitions / fixture |
| `tests/agentActivity.test.tsx` | 04, 15 | UI-08 | Test definitions / fixture |
| `tests/agentCommands.test.ts` | 06, 15 | AG-07 | Test definitions / fixture |
| `tests/agentEdits.test.ts` | 06, 15 | PRJ-03 | fixture@11 |
| `tests/agentEfficiency.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/agentTimelinePresentation.test.ts` | 04, 15 | UI-08 | Test definitions / fixture |
| `tests/agentTools.test.ts` | 15 | Supporting reference | fixture@19 |
| `tests/aiConfiguration.test.ts` | 15 | Supporting reference | fixture@8 |
| `tests/aiIPC.test.ts` | 15 | Supporting reference | event@21, registerLocal@26 |
| `tests/aiSettings.test.tsx` | 15 | Supporting reference | Test definitions / fixture |
| `tests/anchoredPopover.test.tsx` | 04, 15 | UI-02 | Test definitions / fixture |
| `tests/antigravityACP.test.ts` | 05, 15 | AI-07 | providerHarness@26 |
| `tests/antigravityConversationControls.test.tsx` | 05, 15 | AI-07 | Test definitions / fixture |
| `tests/applicationAutomation.test.ts` | 15 | Supporting reference | fixture@18 |
| `tests/applicationAutomationProgress.test.tsx` | 15 | Supporting reference | Test definitions / fixture |
| `tests/applicationDetection.test.ts` | 08, 15 | DESK-01 | fixture@17 |
| `tests/approvalActions.test.tsx` | 04, 15 | UI-05 | Test definitions / fixture |
| `tests/approvedFileTools.test.ts` | 15 | Supporting reference | fixture@16 |
| `tests/approvedWindowDriver.test.ts` | 08, 15 | DESK-06 | fixture@5 |
| `tests/artifactCards.test.tsx` | 04, 10, 15 | CHAT-06, TOOL-05 | Test definitions / fixture |
| `tests/athenaChatPhase3.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/athenaChatView.test.tsx` | 15 | Supporting reference | Test definitions / fixture |
| `tests/athenaVoiceAnimations.test.ts` | 09, 15 | AV-06 | settle@7 |
| `tests/attachmentViewer.test.tsx` | 04, 15 | CHAT-06 | Test definitions / fixture |
| `tests/attachments.test.ts` | 04, 06, 15 | CHAT-05, PRJ-07 | Test definitions / fixture |
| `tests/audioDeviceSettings.test.tsx` | 15 | Supporting reference | Test definitions / fixture |
| `tests/audioDeviceTransport.test.ts` | 07, 15 | VO-06, VO-07 | stream@21, changed@26 |
| `tests/audioDevices.test.ts` | 07, 15 | VO-06 | setup@11 |
| `tests/authorizedApplications.test.ts` | 08, 15 | DESK-02 | Test definitions / fixture |
| `tests/avatarModels.test.ts` | 15, 19 | EX-07 | repository@10 |
| `tests/backgroundBrowserDOM.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/behavior.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/buildIsolation.test.ts` | 14, 15 | REL-01, REL-04 | OutputConfig@8 |
| `tests/chatChoicesAndRichPaste.test.tsx` | 04, 15 | CHAT-05, UI-05 | Test definitions / fixture |
| `tests/chatContextOpenAISearch.test.ts` | 06, 10, 15 | ADD-06, TOOL-01, TOOL-03 | setup@12 |
| `tests/chatController.test.ts` | 04, 15 | CHAT-04 | fixture@10 |
| `tests/chatControllerVerificationGates.test.ts` | 06, 15 | ADD-01, AG-04 | Test definitions / fixture |
| `tests/chatGPTAuth.test.ts` | 05, 15 | AI-02 | Identity@11, idToken@13, signedToken@16, harness@21 |
| `tests/chatGPTErrors.test.ts` | 05, 15 | AI-19 | Test definitions / fixture |
| `tests/chatGPTSettings.test.tsx` | 05, 15 | AI-02 | Test definitions / fixture |
| `tests/chatMessage.test.tsx` | 04, 15 | CHAT-04, TXT-01 | Test definitions / fixture |
| `tests/chatPermissionPrompt.test.tsx` | 15 | Supporting reference | Test definitions / fixture |
| `tests/chatterboxSpeech.test.ts` | 07, 15 | VO-05 | worker@14, reply@19 |
| `tests/claudeAPI.test.ts` | 05, 15 | AI-06 | sse@8, vault@12 |
| `tests/claudeSubscriptionPolicy.test.tsx` | 05, 15 | AI-05 | Test definitions / fixture |
| `tests/codexAccess.live.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/codexAccessControls.test.tsx` | 06, 15 | ADD-02 | Test definitions / fixture |
| `tests/codexAppServer.live.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/codexAppServerProvider.test.ts` | 05, 15 | AI-03 | fixture@10 |
| `tests/codexAttachments.live.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/codexCLIService.test.ts` | 05, 15 | AI-03 | Test definitions / fixture |
| `tests/codexComputerTools.live.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/codexComputerTools.test.ts` | 08, 15 | DESK-08 | setup@9 |
| `tests/codexCua.test.ts` | 08, 15 | DESK-10 | transport@9 |
| `tests/codexModelResume.live.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/codexVoiceAutomation.live.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/codexVoiceAutomation.test.ts` | 07, 15 | VO-08 | Test definitions / fixture |
| `tests/codingBudgetIntegration.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/codingExecutionReliability.test.ts` | 06, 15 | AG-04 | Test definitions / fixture |
| `tests/codingPractice.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/collapsibleUserMessage.test.tsx` | 04, 15 | UI-07 | Test definitions / fixture |
| `tests/commandCertificates.test.ts` | 06, 15 | AG-07 | Test definitions / fixture |
| `tests/companionShowcase.test.tsx` | 09, 15 | AV-01 | Test definitions / fixture |
| `tests/concurrentChats.test.ts` | 04, 06, 15 | ADD-07, CHAT-02 | setup@16 |
| `tests/contextBudget.test.ts` | 06, 15 | ADD-05, AG-01 | message@5 |
| `tests/contextEngine.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/contextManager.test.ts` | 06, 15 | AG-01 | collect@23 |
| `tests/contextPersistence.test.ts` | 04, 15 | CHAT-09 | Test definitions / fixture |
| `tests/contextSettingsLocation.test.tsx` | 15 | Supporting reference | Test definitions / fixture |
| `tests/continuationController.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/controls.test.tsx` | 04, 15 | UI-01 | Test definitions / fixture |
| `tests/conversationScrollKey.test.ts` | 04, 15 | CHAT-03 | Test definitions / fixture |
| `tests/conversationSidebar.test.tsx` | 04, 15 | CHAT-01, CHAT-03 | Test definitions / fixture |
| `tests/conversations.test.ts` | 04, 13, 15 | CHAT-01, CHAT-09, SYS-04, TXT-01 | Test definitions / fixture |
| `tests/copilot.test.ts` | 05, 06, 15 | ADD-04, AI-09 | Test definitions / fixture |
| `tests/copilotCLIAuth.test.ts` | 05, 15 | AI-09 | Test definitions / fixture |
| `tests/copilotSettings.test.tsx` | 15 | Supporting reference | Test definitions / fixture |
| `tests/cursorACP.live.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/cursorACP.test.ts` | 05, 15 | AI-08 | Test definitions / fixture |
| `tests/cursorCommandServer.test.ts` | 15 | Supporting reference | fixture@9 |
| `tests/cursorConfiguration.test.ts` | 15 | Supporting reference | cursorConfigurations@5, fakeSession@18 |
| `tests/cursorConversationControls.test.tsx` | 15 | Supporting reference | Test definitions / fixture |
| `tests/cursorFileChanges.live.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/cursorGeneralWorkspace.test.ts` | 15 | Supporting reference | fixture@10 |
| `tests/cursorNativeIntegration.test.ts` | 05, 15 | AI-08 | Binding@12 |
| `tests/cursorProgressDeadline.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/cursorRememberedPermissions.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/cursorSettings.test.tsx` | 15 | Supporting reference | Test definitions / fixture |
| `tests/cursorTerminal.test.ts` | 06, 15 | ADD-03 | repository@19 |
| `tests/customSelect.test.tsx` | 04, 15 | UI-02 | Test definitions / fixture |
| `tests/desktopConversation.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktopTools.test.ts` | 15 | Supporting reference | fixture@11 |
| `tests/developmentServer.test.ts` | 06, 15 | AG-08 | Test definitions / fixture |
| `tests/engineSupport.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/enhancedHelmetGeometry.test.ts` | 09, 15 | AV-01, AV-02 | Test definitions / fixture |
| `tests/executionReliability.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/existingWindowInteraction.test.ts` | 08, 15 | DESK-03 | setup@13 |
| `tests/fixtures/academyManualMlxSmoke.py` | 15 | Supporting reference | Test definitions / fixture |
| `tests/fixtures/academyPracticalHarness.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/fixtures/academyPracticalPreload.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/fixtures/academyPracticalView.tsx` | 15 | Supporting reference | Fixture@11 |
| `tests/fixtures/codexIntegrationDiagnostics.ts` | 15 | Supporting reference | observeCodex@5 |
| `tests/fixtures/externalServerHarness.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/fixtures/provisioningWorkspace.ts` | 15 | Supporting reference | provisioningWorkspace@8 |
| `tests/flight.test.ts` | 09, 15 | AV-03 | journey@9 |
| `tests/floatingAvatarTransition.test.tsx` | 09, 15 | AV-07 | tick@17, rig@18 |
| `tests/floatingConversation.test.tsx` | 04, 15 | CHAT-07 | Test definitions / fixture |
| `tests/fullAccess.test.ts` | 15 | Supporting reference | controller@15 |
| `tests/generationSettings.test.tsx` | 15 | Supporting reference | Test definitions / fixture |
| `tests/geometry.test.ts` | 03, 15 | DOM-03 | Test definitions / fixture |
| `tests/gitBranchSelector.test.tsx` | 06, 15 | PRJ-04 | open@10 |
| `tests/gitCommitReview.test.ts` | 06, 15 | PRJ-05 | git@12, changedLines@13, fixture@14 |
| `tests/gitIdentity.test.ts` | 06, 15 | PRJ-05 | Test definitions / fixture |
| `tests/handsFree.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/handsFreeAssistantLifecycle.test.tsx` | 15 | Supporting reference | Test definitions / fixture |
| `tests/handsFreeAudio.test.ts` | 07, 15 | VO-03 | Test definitions / fixture |
| `tests/handsFreeController.test.ts` | 07, 15 | VO-03 | Test definitions / fixture |
| `tests/idleActions.test.ts` | 09, 15 | AV-03 | fixture@9 |
| `tests/inferenceReasoning.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/interactionOverlayLifecycle.test.ts` | 08, 15 | DESK-06 | Test definitions / fixture |
| `tests/livePeer.test.ts` | 07, 15 | VO-01, VO-02, VO-07, VO-10 | Test definitions / fixture |
| `tests/liveSlashProvider.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/liveVoice.test.ts` | 07, 15 | VO-02, VO-10 | Test definitions / fixture |
| `tests/llamaContinuation.test.ts` | 15 | Supporting reference | collect@15 |
| `tests/llamaLongContext.test.ts` | 15, 19 | EX-04 | Test definitions / fixture |
| `tests/localAI.integration.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/localAI.test.ts` | 15, 19 | EX-03, EX-06 | Test definitions / fixture |
| `tests/localAutomationPermissions.test.ts` | 15 | Supporting reference | fixture@6 |
| `tests/localBrowserVerification.test.ts` | 06, 15 | AG-08 | Test definitions / fixture |
| `tests/localIsolation.test.ts` | 06, 15 | ADD-06 | Test definitions / fixture |
| `tests/localResponse.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/localSearchSettings.test.tsx` | 15 | Supporting reference | Test definitions / fixture |
| `tests/localVoice.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/macOSDesktopPlatform.test.ts` | 08, 15 | DESK-03, DESK-11 | Test definitions / fixture |
| `tests/macOSPermissionAdapter.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/macOSScreenCapture.test.ts` | 08, 15 | DESK-04 | Test definitions / fixture |
| `tests/macOSWindowHit.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/mediaComposer.test.tsx` | 10, 15 | TOOL-06, TOOL-09 | Test definitions / fixture |
| `tests/mediaGeneration.test.ts` | 10, 15 | TOOL-06, TOOL-07, TOOL-08, TOOL-09 | setup@50 |
| `tests/mediaVertex.test.ts` | 10, 15 | TOOL-07 | Test definitions / fixture |
| `tests/meetingCaptureLifecycle.test.tsx` | 06, 10, 15 | ADD-08, MTG-01, MTG-02 | Test definitions / fixture |
| `tests/meetingScreenCapture.test.ts` | 10, 15 | MTG-03 | Test definitions / fixture |
| `tests/meetingService.test.ts` | 10, 15 | MTG-01 | fixture@16 |
| `tests/meetings.test.ts` | 06, 10, 15 | ADD-08, MTG-02, MTG-03, MTG-04 | Test definitions / fixture |
| `tests/messageMarkdown.test.tsx` | 04, 15 | UI-06 | Test definitions / fixture |
| `tests/mlxInference.test.ts` | 15, 19 | EX-05 | fixture@14 |
| `tests/mlxProjectAnalysis.test.ts` | 15 | Supporting reference | fixture@21, collect@56 |
| `tests/mlxProjectExecution.test.ts` | 15 | Supporting reference | fixture@28 |
| `tests/mlxToolParser.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/modelCapabilities.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/modelCardMenu.test.tsx` | 15 | Supporting reference | Test definitions / fixture |
| `tests/modelCatalog.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/modelDialog.test.tsx` | 15 | Supporting reference | Test definitions / fixture |
| `tests/motionController.test.ts` | 06, 09, 15 | ADD-09, AV-04 | fixture@13 |
| `tests/multimodalArtifacts.test.ts` | 10, 15 | TOOL-05 | Test definitions / fixture |
| `tests/myAthenaNavigation.test.tsx` | 15, 19 | EX-01 | Test definitions / fixture |
| `tests/nativeActionRegistry.test.ts` | 15 | Supporting reference | setup@12 |
| `tests/nativeCodexController.test.ts` | 06, 15 | ADD-02 | Test definitions / fixture |
| `tests/ollamaTextTools.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/openAIAutomationTransport.test.ts` | 08, 15 | DESK-08 | events@19, setup@32 |
| `tests/openAIBilling.test.ts` | 05, 15 | AI-18 | Test definitions / fixture |
| `tests/openAIConnection.test.ts` | 05, 15 | AI-04 | Test definitions / fixture |
| `tests/openAIModelCatalogControls.test.tsx` | 15 | Supporting reference | Test definitions / fixture |
| `tests/openAIProvider.test.ts` | 05, 15 | AI-04 | collect@13 |
| `tests/openAIToolLoop.test.ts` | 15 | Supporting reference | setup@12 |
| `tests/openInVSCode.test.tsx` | 06, 15 | PRJ-06 | Test definitions / fixture |
| `tests/operationReplay.test.ts` | 06, 15 | AG-03 | Test definitions / fixture |
| `tests/outputRecovery.test.ts` | 06, 15 | AG-03 | collect@22, project@27 |
| `tests/ownedProcess.test.ts` | 06, 13, 15 | AG-08, SYS-05 | Test definitions / fixture |
| `tests/permissionPrompt.test.tsx` | 15 | Supporting reference | Test definitions / fixture |
| `tests/permissionRepository.test.ts` | 13, 15 | SYS-03 | Test definitions / fixture |
| `tests/permissionService.test.ts` | 15 | Supporting reference | setup@6 |
| `tests/playbackAmplitude.test.ts` | 09, 15 | AV-06 | Test definitions / fixture |
| `tests/projectAccessSettings.test.tsx` | 06, 15 | PRJ-01 | Test definitions / fixture |
| `tests/projectCodegen.live.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/projectCommandLease.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/projectCommandWrites.test.ts` | 15 | Supporting reference | fixture@17 |
| `tests/projectConversation.test.ts` | 06, 15 | PRJ-01 | fixture@21 |
| `tests/projectEditor.test.ts` | 06, 15 | PRJ-06 | fixture@13 |
| `tests/projectGit.test.ts` | 06, 15 | PRJ-04 | fixture@17 |
| `tests/projectGuidedLearning.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/projectIntelligence.test.ts` | 15 | Supporting reference | fixture@26 |
| `tests/projectTools.test.ts` | 06, 15 | PRJ-02 | fixture@13 |
| `tests/providerExecutionRouting.test.ts` | 05, 06, 15 | AI-01, AI-17, PRJ-07 | setup@27 |
| `tests/providerTransport.test.ts` | 05, 15 | AI-19 | Test definitions / fixture |
| `tests/providerUsage.test.ts` | 05, 15 | AI-18 | directory@13 |
| `tests/providerUsageDashboard.test.tsx` | 05, 15 | AI-18 | data@7 |
| `tests/providerUsageService.test.ts` | 15 | Supporting reference | fixture@13 |
| `tests/realtimeCompanion.test.ts` | 07, 15 | VO-01 | Test definitions / fixture |
| `tests/realtimeTools.test.ts` | 10, 15 | TOOL-01, TOOL-03 | toolsFor@7 |
| `tests/realtimeWindowSelection.test.ts` | 08, 15 | DESK-05, GUIDE-01 | setup@9 |
| `tests/rememberedPermissions.test.ts` | 06, 13, 15 | AG-06, SYS-03 | fixture@14, conversation@109 |
| `tests/rendererSecurity.test.ts` | 13, 15 | SYS-01 | Test definitions / fixture |
| `tests/requestContextCapacity.test.ts` | 06, 15 | ADD-05, AG-01 | project@21, response@31 |
| `tests/requestRecovery.test.ts` | 06, 13, 15 | AG-03, SYS-05 | Test definitions / fixture |
| `tests/responseAccumulator.test.ts` | 06, 15 | AG-02 | Test definitions / fixture |
| `tests/responseBody.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/responseWatchdog.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/routineBrowserSearchSettings.test.tsx` | 15 | Supporting reference | Test definitions / fixture |
| `tests/sandboxCommandPermission.test.ts` | 15 | Supporting reference | fixture@12 |
| `tests/scopedVoiceBrowserSearch.test.ts` | 08, 15 | DESK-07 | Test definitions / fixture |
| `tests/screenCaptureTools.test.ts` | 08, 15 | DESK-04 | setup@7 |
| `tests/screenConversation.test.ts` | 15 | Supporting reference | setup@17 |
| `tests/searchRecovery.test.ts` | 10, 15 | TOOL-04 | Test definitions / fixture |
| `tests/searchTaskContinuation.test.ts` | 10, 15 | TOOL-04 | Test definitions / fixture |
| `tests/searxngRuntime.test.ts` | 10, 15 | TOOL-02 | Test definitions / fixture |
| `tests/secureCredentialEntry.test.ts` | 13, 15 | SYS-02 | Test definitions / fixture |
| `tests/selectedLocalSpeech.test.ts` | 07, 15 | VO-05 | engine@6 |
| `tests/settings.test.ts` | 04, 13, 15 | SYS-04, UI-03 | Test definitions / fixture |
| `tests/setup.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/sharedReasoningControls.test.tsx` | 15 | Supporting reference | Test definitions / fixture |
| `tests/slashCommandChat.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/slashCommandComposer.test.tsx` | 04, 15 | CHAT-08 | Test definitions / fixture |
| `tests/slashCommands.test.ts` | 04, 15 | CHAT-08 | fixture@13, add@24 |
| `tests/slashResponseRecovery.test.ts` | 15 | Supporting reference | collect@19 |
| `tests/speechController.test.ts` | 15 | Supporting reference | fixture@11 |
| `tests/speechOutputHook.test.tsx` | 15 | Supporting reference | Test definitions / fixture |
| `tests/speechPlayer.test.ts` | 07, 15 | VO-04 | Test definitions / fixture |
| `tests/spokenBrowserSearch.test.ts` | 08, 15 | DESK-07 | Test definitions / fixture |
| `tests/startupGate.test.ts` | 03, 15 | DOM-01 | Test definitions / fixture |
| `tests/startupScene.test.ts` | 03, 09, 15 | AV-07, DOM-01 | Test definitions / fixture |
| `tests/startupSplash.test.ts` | 03, 15 | DOM-02 | fixture@41 |
| `tests/streamRecovery.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/subagentBudget.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/subagentContext.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/subagentCoordinator.test.ts` | 06, 15 | AG-05 | Child@31, fixture@32 |
| `tests/subagentExecutionBudget.test.ts` | 06, 15 | AG-05 | Test definitions / fixture |
| `tests/subagentProviderBudget.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/subagentResultParser.test.ts` | 06, 15 | AG-05 | Test definitions / fixture |
| `tests/subagentSettings.test.tsx` | 15 | Supporting reference | choose@24, save@25 |
| `tests/systemVoiceRollback.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/taskActivityController.test.ts` | 15 | Supporting reference | startTask@57 |
| `tests/taskMigration.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/taskNotifications.test.ts` | 04, 06, 15 | ADD-07, UI-04 | Test definitions / fixture |
| `tests/taskVisuals.test.tsx` | 09, 15 | AV-02, AV-05 | Test definitions / fixture |
| `tests/taskWindowPosition.test.ts` | 09, 15 | AV-05 | Test definitions / fixture |
| `tests/taskWorkingMode.test.ts` | 09, 15 | AV-05 | Test definitions / fixture |
| `tests/textAttachments.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/thirdPartyBedrockReasoning.test.ts` | 05, 15 | AI-14, AI-16 | Test definitions / fixture |
| `tests/thirdPartyConversationControls.test.tsx` | 05, 15 | AI-16 | Test definitions / fixture |
| `tests/thirdPartyGeminiReasoning.test.ts` | 05, 15 | AI-13, AI-16 | Test definitions / fixture |
| `tests/thirdPartyInference.test.ts` | 05, 15 | AI-10, AI-11, AI-12, AI-13, AI-15, AI-17 | Test definitions / fixture |
| `tests/thirdPartyInferenceSettings.test.tsx` | 15 | Supporting reference | Test definitions / fixture |
| `tests/toolCallSession.test.ts` | 06, 15 | AG-02 | setup@8 |
| `tests/transcriptionService.test.ts` | 15 | Supporting reference | mockRequest@5 |
| `tests/unifiedAccounts.test.ts` | 05, 15 | AI-01 | fixture@6 |
| `tests/unifiedModelSelect.test.tsx` | 05, 15 | AI-01 | Test definitions / fixture |
| `tests/usageDashboard.test.tsx` | 15 | Supporting reference | Test definitions / fixture |
| `tests/useVroidController.test.tsx` | 15 | Supporting reference | Test definitions / fixture |
| `tests/useVroidInstance.test.tsx` | 15 | Supporting reference | Test definitions / fixture |
| `tests/voiceAutomation.test.ts` | 07, 08, 15 | DESK-10, VO-08 | fixture@30 |
| `tests/voiceBrowser.test.ts` | 15 | Supporting reference | page@10 |
| `tests/voiceCapture.test.ts` | 07, 15 | VO-04 | Recorder@7, Recorder.start@15, Recorder.stop@16, fixture@18 |
| `tests/voiceChat.test.tsx` | 15 | Supporting reference | Recorder@26, Recorder.start@31, Recorder.stop@32, startVoiceFromMenu@44, microphoneStream@55 |
| `tests/voiceComputerAuthorization.test.ts` | 08, 15 | DESK-09, GUIDE-02 | Test definitions / fixture |
| `tests/voiceController.test.ts` | 07, 15 | VO-04 | fixture@9 |
| `tests/voiceMemory.test.ts` | 07, 15 | VO-09 | Test definitions / fixture |
| `tests/voiceResponse.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/voiceToolIntegration.test.ts` | 15 | Supporting reference | exercise@28 |
| `tests/voiceWebCommand.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/vroidActionScheduler.test.ts` | 15 | Supporting reference | setup@7 |
| `tests/vroidActionSettings.test.tsx` | 15 | Supporting reference | Test definitions / fixture |
| `tests/vroidAnimation.test.ts` | 15, 19 | EX-08 | fixture@122 |
| `tests/vroidAssets.test.ts` | 15 | Supporting reference | gltfJson@19 |
| `tests/vscodeApplication.test.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/windowsDesktopPlatform.test.ts` | 08, 15 | DESK-01, DESK-11 | Test definitions / fixture |
| `tests/workspaceGrants.test.ts` | 06, 15 | AG-06, PRJ-02 | fixture@13 |
| `tests/workspaceService.test.ts` | 15 | Supporting reference | fixture@12 |

### tests / desktop

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `tests/desktop/academyPractical.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/accessibilityRecovery.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/aiConfiguration.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/antigravityACP.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/applicationAutomationSettings.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/attachmentViewer.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/audioDevicesLive.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/authorizedApplications.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/backgroundVoiceSearch.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/chat.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/codexComputerChat.spec.ts` | 15 | Supporting reference | attachChat@11, chatSender@22, FixtureReceipt@101, Paint@102 |
| `tests/desktop/codexModelResume.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/codexStartup.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/codingExecution.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/collapsibleUserMessage.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/companion.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/conversationLayout.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/conversations.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/copilot.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/cursorConnection.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/cursorNativeACP.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/development.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/externalServer.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/fixtures/applicationAutomationProbe.ts` | 15 | Supporting reference | retire@10, runProbe@19, checkEnvironment@63, nativePointer@88 |
| `tests/desktop/fixtures/spokenVoice.ts` | 15 | Supporting reference | Fixture@3, installSyntheticInput@16 |
| `tests/desktop/floatingAi.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/gitBranches.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/idleActions.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/interactionOverlay.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/liveVoiceComputerUse.spec.ts` | 15 | Supporting reference | VoiceFixture@8, installMicrophone@11 |
| `tests/desktop/liveVoicePeer.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/mediaGeneration.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/meetings.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/mermaid.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/nativeCodex.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/nativeSearchField.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/openAIAutomation.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/permissions.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/projectEditor.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/publicYouTubeVoiceSearch.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/realtimeGuidance.spec.ts` | 08, 15 | DESK-05 | Test definitions / fixture |
| `tests/desktop/rememberedPermissions.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/sessionPopover.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/showcase.spec.ts` | 15 | Supporting reference | inspectScene@7 |
| `tests/desktop/startup.spec.ts` | 03, 15 | DOM-04 | launch@6, nativeWindows@17 |
| `tests/desktop/structuredVoiceBrowser.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/subagentPreferences.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/subagents.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/taskVisuals.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/thirdPartyProjectTools.spec.ts` | 15 | Supporting reference | runProject@20, settled@130 |
| `tests/desktop/voiceAutomation.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/voiceDelegationLive.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/voiceDesktopLive.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/voiceMemoryLive.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/voiceMicrophoneLive.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/wandering.spec.ts` | 15 | Supporting reference | Test definitions / fixture |
| `tests/desktop/windowInteraction.spec.ts` | 03, 09, 15 | AV-04, DOM-02 | Test definitions / fixture |

### voice-service

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `voice-service/assets/VOICE_REFERENCE.md` | 07 | Supporting reference | Module, document or configuration |
| `voice-service/assets/athena-us-amy-reference.mp3` | 07 | Supporting reference | Asset or manifest |
| `voice-service/audio-endpoints.ps1` | 07 | Supporting reference | Module, document or configuration |
| `voice-service/chatterbox.py` | 07 | Supporting reference | synthesize, main |

### web

| Original file | Specs | Direct feature links | Declarations or role |
| --- | --- | --- | --- |
| `web/.env.example` | 04 | Supporting reference | Module, document or configuration |
| `web/.gitignore` | 04 | Supporting reference | Asset or manifest |
| `web/AGENTS.md` | 04 | Supporting reference | Module, document or configuration |
| `web/ASSETS.md` | 04 | Supporting reference | Module, document or configuration |
| `web/README.md` | 04 | Supporting reference | Module, document or configuration |
| `web/VALIDATION.md` | 14 | Supporting reference | Module, document or configuration |
| `web/artifacts/academy-desktop.png` | 19 | Supporting reference | Asset or manifest |
| `web/artifacts/academy-mobile.png` | 19 | Supporting reference | Asset or manifest |
| `web/artifacts/custom-select-desktop.png` | 04 | Supporting reference | Asset or manifest |
| `web/artifacts/downloads-tablet.png` | 14 | Supporting reference | Asset or manifest |
| `web/artifacts/hero-desktop.png` | 04 | Supporting reference | Asset or manifest |
| `web/artifacts/hero-mobile.png` | 04 | Supporting reference | Asset or manifest |
| `web/artifacts/meetings-desktop.png` | 04 | Supporting reference | Asset or manifest |
| `web/artifacts/model-import-desktop.png` | 19 | Supporting reference | Asset or manifest |
| `web/artifacts/model-import-mobile.png` | 19 | Supporting reference | Asset or manifest |
| `web/artifacts/personalization-mobile.png` | 04 | Supporting reference | Asset or manifest |
| `web/next-env.d.ts` | 04 | Supporting reference | Module, document or configuration |
| `web/next.config.ts` | 14 | Supporting reference | Module, document or configuration |
| `web/package-lock.json` | 14 | Supporting reference | Module, document or configuration |
| `web/package.json` | 14 | Supporting reference | Module, document or configuration |
| `web/playwright.config.ts` | 14 | Supporting reference | Module, document or configuration |
| `web/postcss.config.mjs` | 14 | Supporting reference | Module, document or configuration |
| `web/public/animations/Talking.vrma` | 19 | Supporting reference | Asset or manifest |
| `web/public/animations/Talking_Gestures_Only.vrma` | 19 | Supporting reference | Asset or manifest |
| `web/public/animations/VRMA_01(全身を見せる).vrma` | 19 | Supporting reference | Asset or manifest |
| `web/public/animations/VRMA_02(挨拶).vrma` | 19 | Supporting reference | Asset or manifest |
| `web/public/animations/VRMA_03(Vサイン).vrma` | 19 | Supporting reference | Asset or manifest |
| `web/public/animations/VRMA_04(撃つ).vrma` | 19 | Supporting reference | Asset or manifest |
| `web/public/animations/VRMA_05(回る).vrma` | 19 | Supporting reference | Asset or manifest |
| `web/public/animations/VRMA_07(屈伸運動).vrma` | 19 | Supporting reference | Asset or manifest |
| `web/public/animations/angry.vrma` | 19 | Supporting reference | Asset or manifest |
| `web/public/animations/blush.vrma` | 19 | Supporting reference | Asset or manifest |
| `web/public/animations/bow.vrma` | 19 | Supporting reference | Asset or manifest |
| `web/public/animations/clapping.vrma` | 19 | Supporting reference | Asset or manifest |
| `web/public/animations/goodbye.vrma` | 19 | Supporting reference | Asset or manifest |
| `web/public/animations/idle.vrma` | 19 | Supporting reference | Asset or manifest |
| `web/public/animations/jump.vrma` | 19 | Supporting reference | Asset or manifest |
| `web/public/animations/look-around.vrma` | 19 | Supporting reference | Asset or manifest |
| `web/public/animations/model-pose.vrma` | 19 | Supporting reference | Asset or manifest |
| `web/public/animations/relax.vrma` | 19 | Supporting reference | Asset or manifest |
| `web/public/animations/sad.vrma` | 19 | Supporting reference | Asset or manifest |
| `web/public/animations/sleepy.vrma` | 19 | Supporting reference | Asset or manifest |
| `web/public/animations/surprised.vrma` | 19 | Supporting reference | Asset or manifest |
| `web/public/animations/thinking.vrma` | 19 | Supporting reference | Asset or manifest |
| `web/public/assets/athena.svg` | 04 | Supporting reference | Asset or manifest |
| `web/public/audio/.gitkeep` | 04 | Supporting reference | Asset or manifest |
| `web/public/models/model.vrm` | 19 | Supporting reference | Asset or manifest |
| `web/public/textures/.gitkeep` | 04 | Supporting reference | Asset or manifest |
| `web/src/app/globals.css` | 04 | Supporting reference | Module, document or configuration |
| `web/src/app/layout.tsx` | 04 | Supporting reference | metadata@3, RootLayout@8 |
| `web/src/app/page.tsx` | 04 | Supporting reference | Page@2 |
| `web/src/components/layout/Experience.tsx` | 14 | REL-02 | ChapterLabel@21, Section@22, ChapterRail@23, Content@24, Experience@124 |
| `web/src/components/navigation/Navigation.tsx` | 14 | REL-02 | Navigation@6 |
| `web/src/components/three/AthenaAvatar.tsx` | 04 | Supporting reference | AthenaAvatar@10, AvatarRig@41 |
| `web/src/components/three/AthenaScene.tsx` | 04 | Supporting reference | SceneBoundary@11, SceneBoundary.getDerivedStateFromError@13, SceneBoundary.componentDidCatch@14, SceneBoundary.render@15, CameraController@17, Fallback@31, AthenaScene@32 |
| `web/src/components/three/Environment.tsx` | 04 | Supporting reference | HolographicPanel@8, Environment@16 |
| `web/src/components/ui/CustomSelect.tsx` | 04 | Supporting reference | CustomSelectOption@8, CustomSelect@9 |
| `web/src/features/avatar/AnimationController.ts` | 04 | Supporting reference | AnimationController@8, AnimationController.play@25, AnimationController.switch@42, AnimationController.update@54, AnimationController.dispose@61 |
| `web/src/features/avatar/AvatarControls.tsx` | 04 | Supporting reference | AvatarControls@7, Personalization@12 |
| `web/src/features/avatar/AvatarModelProvider.tsx` | 04 | Supporting reference | ModelRequest@4, Preview@5, ImportState@6, AvatarModels@7, AvatarModelProvider@15, useAvatarModels@26 |
| `web/src/features/avatar/ModelImport.tsx` | 19 | Supporting reference | ModelImport@7 |
| `web/src/features/avatar/catalog.ts` | 04 | Supporting reference | animations@2 |
| `web/src/features/avatar/importValidation.ts` | 19 | Supporting reference | MODEL_NAME_LIMIT@3, MAX_PREVIEW_BYTES@4, VROID_DOWNLOAD_URL@5, validateModelName@7, validateModelFile@16, VrmMetadata@21, validateVrmBytes@30 |
| `web/src/features/avatar/loader.ts` | 19 | Supporting reference | createLoader@10, loadClip@16, loadAthena@26, loadLocalAvatar@35, prepareAvatar@53, disposeAthena@71, disposeScene@74, AthenaInstance@86 |
| `web/src/features/downloads/Downloads.tsx` | 14 | REL-03 | PlatformIcon@4, DownloadButton@7, DownloadButtons@12, DownloadCards@13 |
| `web/src/features/downloads/config.ts` | 14 | REL-03 | PlatformDownload@1, safePublicUrl@5, downloads@10, repositoryUrl@28 |
| `web/src/features/feature-demos/AcademyDemo.tsx` | 19 | Supporting reference | AcademyDemo@34 |
| `web/src/features/feature-demos/CapabilitiesDemo.tsx` | 04 | Supporting reference | CapabilitiesDemo@10 |
| `web/src/features/feature-demos/ChatDemo.tsx` | 04 | Supporting reference | Message@5, ChatDemo@13 |
| `web/src/features/feature-demos/DevelopmentDemo.tsx` | 04 | Supporting reference | DevelopmentDemo@8 |
| `web/src/features/feature-demos/IntelligenceDemo.tsx` | 04 | Supporting reference | IntelligenceDemo@4 |
| `web/src/features/feature-demos/MeetingDemo.tsx` | 04 | Supporting reference | MeetingDemo@14 |
| `web/src/features/feature-demos/VoiceDemo.tsx` | 04 | Supporting reference | VoiceDemo@6 |
| `web/src/features/scroll-experience/ExperienceProvider.tsx` | 04 | Supporting reference | chapters@3, Chapter@4, Settings@5, defaults@6, Experience@7, ExperienceProvider@17, useExperience@28 |
| `web/src/features/scroll-experience/ScrollDirector.tsx` | 14 | REL-02 | ScrollDirector@8 |
| `web/tests/downloads.spec.tsx` | 14, 15 | REL-03 | Test definitions / fixture |
| `web/tests/expanded-features.spec.ts` | 14, 15 | REL-02 | choose@2 |
| `web/tests/experience.spec.ts` | 14, 15 | REL-02 | choose@4 |
| `web/tests/model-import.spec.ts` | 15 | Supporting reference | glb@7 |
| `web/tsconfig.json` | 14 | Supporting reference | Module, document or configuration |

## Later evidence intake

At 00:30:05 Manila on November 30, only the signed Realtime report and two desktop test files had changed since the frozen manifest. Specification 17 records the results and how the assertion changed. The fingerprints and fresh unit/build results above continue to identify the reproducible 00:23:28 snapshot.
