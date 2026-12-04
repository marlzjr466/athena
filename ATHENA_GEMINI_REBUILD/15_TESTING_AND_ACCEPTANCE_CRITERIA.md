# Testing and acceptance

## Source evidence

An isolated working-tree copy ran 108 selected Vitest files on macOS with an empty synthetic home, no inherited account environment and the locally installed dependencies. Result: **986 passed, 14 skipped, 0 failed**. These tests include data, policy, renderer DOM, fixture services, filesystem and Git coverage. They do not establish end-to-end paid, physical audio or signed OS operation. The original tree contains other unit, live, opt-in and desktop tests. No live credential, personal profile or native user session was used for this audit.

The first isolated source copy returned TS18048 at tests/realtimeWindowSelection.test.ts:25 and passed 981 selected assertions. Concurrent working-tree edits narrowed the optional selection. The final frozen copy passed strict type checking and npm run build, including the native Swift helpers and all three Electron bundles. The earlier saved Playwright result for realtimeGuidance expected one overlay mark and observed zero after 78 seconds; the later published signed two-arrow result and fixture coverage are in 17. The rebuild has zero executed tests and zero completed features at handover. Archived signed runs in 17 are historical only.

## Verification protocol

| Layer | Fixture and instrument | Pass condition |
| --- | --- | --- |
| Contract / storage | Schema-generated valid/invalid inputs, two session IDs, interrupted writes, prior-version synthetic records | Invalid action rejected before dispatch; restart preserves isolation and no duplicated action or lost acknowledged state. |
| Renderer | Component fixtures plus actual Electron and accessibility tree at minimum and standard window sizes, 85–120% scale | Keyboard reaches all actions, visual state and accessible names agree, no clipped approval controls, copy preserves full content. |
| Provider | Offline contract fixtures then separately opted-in live account per advertised route | Observe catalog, selected model/effort, successful text, tool result if supported, cancellation and appropriate auth/billing errors. Record effective executor. |
| Agent | Real temporary repository with two files, symlink boundary, branch and executable tests | Scoped change and Git state verified externally, denied action has zero side effects, build and actual browser check contribute separate receipts. |
| Realtime | Consented microphone or labeled synthetic input, speaker loopback/level monitor and event timestamps | Actual remote audio heard; original utterance bound to function results; p95 targets in 07, with sample size and failed trials recorded. |
| Native automation | Signed app, consented test window, two monitors/scales and an independently observed input log | Intended control receives one input, stale target receives none, overlay appears once at target and disappears. Repeat after changed focus. |
| End to end | Two independent app identities, clean profiles, main/floating/meeting windows, active/inactive routes | Exercise cold start, model selection, project edit/test, voice interruption, scoped desktop action, generation and relaunch, with evidence IDs. |
| Performance | Capture p50/p95 by provider, warm/cold state, device and OS. Track queue delay, first token/audio, action/verification separately. | Proposed gate: zero orphaned helper processes, no active mic after stop, no repeated charged submit; hidden floating canvas stops scheduled renders. |
| Release | macOS arm64/x64 and Windows x64 install, launch, permissions and uninstall smoke on disposable machines | Correct identity, paths, signing and resources. Removing new app leaves the original independently launchable and its records intact. |

Create tests for **each acceptance row in 18**. Use test doubles for deterministic faults and require real evidence for vendor, hardware or OS claims. A blocked test records why, required setup, command/fixture ID, last observation and expected next assertion. Differentiate unsupported-by-policy, unavailable capability, skipped test and product regression. Sanitize logs before attaching them. A phase can be reported as partly verified while independent work proceeds; only close it after its required gates pass.

### Desktop shell and lifecycle

| ID | Acceptance scenario | Test layer and source regression references |
| --- | --- | --- |
| DOM-01 | Delay the first snapshot and verify splash dismissal occurs once after readiness or the deadline. | Native Electron and display fixture. `tests/startupGate.test.ts`, `tests/startupScene.test.ts` |
| DOM-02 | Close the control window with tray enabled, restore via tray and accelerator, then quit and verify owned windows close. | Native Electron and display fixture. `tests/startupSplash.test.ts`, `tests/desktop/windowInteraction.spec.ts` |
| DOM-03 | Remove the selected monitor and verify the entire companion fits the surviving work area. | Native Electron and display fixture. `tests/geometry.test.ts` |
| DOM-04 | Toggle each in a disposable packaged install and verify its next launch and close behavior. | Native Electron and display fixture. `tests/desktop/startup.spec.ts` |

### Control center

| ID | Acceptance scenario | Test layer and source regression references |
| --- | --- | --- |
| UI-01 | Visit General, Conversation and Notifications and use back twice. Restore the correct active page and breadcrumb. | Renderer DOM and keyboard/screenshot. `tests/controls.test.tsx` |
| UI-02 | Open near the bottom edge, select via keyboard and dismiss with Escape. Focus returns to the trigger. | Renderer DOM and keyboard/screenshot. `tests/customSelect.test.tsx`, `tests/anchoredPopover.test.tsx` |
| UI-03 | Save 85% and 120% zoom. Tab through the main screens with a visible focus indicator, including at the minimum window size. | Renderer DOM and keyboard/screenshot. `tests/settings.test.ts` |
| UI-04 | Background a pending approval under DND. Verify badge, OS notification and sound follow their individual switches and reopen the correct chat. | Renderer DOM and keyboard/screenshot. `tests/taskNotifications.test.ts` |
| UI-05 | Answer one multi-part question and deny one operation. Emit the chosen IDs once and leave the other session unchanged. | Renderer DOM and keyboard/screenshot. `tests/approvalActions.test.tsx`, `tests/chatChoicesAndRichPaste.test.tsx` |
| UI-06 | Render a fenced program, table, diagram and malformed diagram. Copy the program and compare its full text. | Renderer DOM and keyboard/screenshot. `tests/messageMarkdown.test.tsx` |
| UI-07 | Resize until overflowing. Expand, copy, edit and collapse. Check original text, cards and accessible expanded state. | Renderer DOM and keyboard/screenshot. `tests/collapsibleUserMessage.test.tsx` |
| UI-08 | Interleave two tool calls with streamed prose. Expand one group and verify chronological events and independent final states. | Renderer DOM and keyboard/screenshot. `tests/agentActivity.test.tsx`, `tests/agentTimelinePresentation.test.ts` |

### Conversations and composition

| ID | Acceptance scenario | Test layer and source regression references |
| --- | --- | --- |
| CHAT-01 | Rename two sessions, leave distinct drafts, relaunch, search and switch. Recover each original draft. | Repository + two-session Electron. `tests/conversations.test.ts`, `tests/conversationSidebar.test.tsx` |
| CHAT-02 | Run two independent delayed responses, switch tabs and cancel one. Only the surviving answer completes. | Repository + two-session Electron. `tests/concurrentChats.test.ts` |
| CHAT-03 | Collapse a project, switch sessions mid-stream and verify no duplicate entries or unwanted jumps between chats. | Repository + two-session Electron. `tests/conversationScrollKey.test.ts`, `tests/conversationSidebar.test.tsx` |
| CHAT-04 | Interrupt a long response, copy the partial text, retry explicitly and clear only after confirmation. | Repository + two-session Electron. `tests/chatController.test.ts`, `tests/chatMessage.test.tsx` |
| CHAT-05 | Paste multiline text and attach a supported image and document. Remove one and verify only remaining inputs reach preparation. | Repository + two-session Electron. `tests/chatChoicesAndRichPaste.test.tsx`, `tests/attachments.test.ts` |
| CHAT-06 | Show text and image previews, save using an explicit destination and reject an ID belonging to another chat. | Repository + two-session Electron. `tests/artifactCards.test.tsx`, `tests/attachmentViewer.test.tsx` |
| CHAT-07 | Switch sessions while editing a floating draft. Reopen the panel and verify its own draft, owner and text through a retained online executor. | Repository + two-session Electron. `tests/floatingConversation.test.tsx` |
| CHAT-08 | Type a leading slash, filter, select and invoke one command. Embedded path slashes must leave the picker closed. | Repository + two-session Electron. `tests/slashCommands.test.ts`, `tests/slashCommandComposer.test.tsx` |
| CHAT-09 | Simulate termination mid-write and mid-approval. Keep any completed edits, surface the recovery state and require a fresh decision. | Repository + two-session Electron. `tests/contextPersistence.test.ts`, `tests/conversations.test.ts` |

### Accounts and providers

| ID | Acceptance scenario | Test layer and source regression references |
| --- | --- | --- |
| AI-01 | Choose the same model label on two accounts. Verify the exact account and engine on each receipt, including a failed request. | Adapter contract + authorized account or policy refusal. `tests/providerExecutionRouting.test.ts`, `tests/unifiedModelSelect.test.tsx`, `tests/unifiedAccounts.test.ts` |
| AI-02 | With two approved registrations refresh in parallel, reject a changed subject, and reconnect the same account without replaying its last action. | Adapter contract + authorized account or policy refusal. `tests/chatGPTAuth.test.ts`, `tests/chatGPTSettings.test.tsx` |
| AI-03 | Start a signed-in project thread, interrupt and relaunch. Resume the correct native thread and confirm no duplicated tools. | Adapter contract + authorized account or policy refusal. `tests/codexCLIService.test.ts`, `tests/codexAppServerProvider.test.ts` |
| AI-04 | Verify a permitted model, stream text and a tool round, then surface separate billing, auth and rate-limit outcomes. | Adapter contract + authorized account or policy refusal. `tests/openAIProvider.test.ts`, `tests/openAIConnection.test.ts` |
| AI-05 | Verify no personal-plan login, token import or execution route appears. Offer the configured API route and the supported standalone CLI explanation. | Adapter contract + authorized account or policy refusal. `tests/claudeSubscriptionPolicy.test.tsx` |
| AI-06 | Select an authorized model and run a streamed tool call. On invalid key, retain the conversation and indicate reconnect. | Adapter contract + authorized account or policy refusal. `tests/claudeAPI.test.ts` |
| AI-07 | In two workspaces edit a fixture, reject a second change, change effort and restore the same session after relaunch. | Adapter contract + authorized account or policy refusal. `tests/antigravityACP.test.ts`, `tests/antigravityConversationControls.test.tsx` |
| AI-08 | Submit two allowed native turns, verify progressive output and a real diff, then restart and either restore the session or accurately explain provider refusal. | Adapter contract + authorized account or policy refusal. `tests/cursorACP.test.ts`, `tests/cursorNativeIntegration.test.ts` |
| AI-09 | Sign in with each supported flow, cancel a device flow, and stream one authenticated response under the selected account. | Adapter contract + authorized account or policy refusal. `tests/copilot.test.ts`, `tests/copilotCLIAuth.test.ts` |
| AI-10 | Round-trip two profiles. Verify secret values stay in native storage and imports require separate credential entry. | Adapter contract + authorized account or policy refusal. `tests/thirdPartyInference.test.ts` |
| AI-11 | For each authorized endpoint confirm list or manual model, text, streamed tool arguments and unsupported-capability handling. | Adapter contract + authorized account or policy refusal. `tests/thirdPartyInference.test.ts` |
| AI-12 | Verify a start, tool block, stop and continuation under the same approved gateway identity. | Adapter contract + authorized account or policy refusal. `tests/thirdPartyInference.test.ts` |
| AI-13 | Run a discovered model with its advertised thinking option. Verify native function response and effective effort, including a rejected value. | Adapter contract + authorized account or policy refusal. `tests/thirdPartyGeminiReasoning.test.ts`, `tests/thirdPartyInference.test.ts` |
| AI-14 | Probe a regional model, complete a tool round and distinguish an IAM denial from unavailable model capability. | Adapter contract + authorized account or policy refusal. `tests/thirdPartyBedrockReasoning.test.ts` |
| AI-15 | Test one allowed deployment and one invalid deployment, keeping each result attached to the configured profile. | Adapter contract + authorized account or policy refusal. `tests/thirdPartyInference.test.ts` |
| AI-16 | Toggle between a reasoning model and a model without support. Only the former sends its valid parameter. | Adapter contract + authorized account or policy refusal. `tests/thirdPartyConversationControls.test.tsx`, `tests/thirdPartyGeminiReasoning.test.ts`, `tests/thirdPartyBedrockReasoning.test.ts` |
| AI-17 | With a provider returning prose instead of a tool call, show unverified or failed. Repeat with a genuine tool call and allow only the proven mode. | Adapter contract + authorized account or policy refusal. `tests/thirdPartyInference.test.ts`, `tests/providerExecutionRouting.test.ts` |
| AI-18 | Render unavailable and zero independently. Reject comparisons across currencies, months, accounts or incompatible samples. | Adapter contract + authorized account or policy refusal. `tests/providerUsage.test.ts`, `tests/providerUsageDashboard.test.tsx`, `tests/openAIBilling.test.ts` |
| AI-19 | Inject each failure, verify the displayed remedy, and ensure recovery never charges or switches accounts silently. | Adapter contract + authorized account or policy refusal. `tests/chatGPTErrors.test.ts`, `tests/providerTransport.test.ts` |

### Agent execution

| ID | Acceptance scenario | Test layer and source regression references |
| --- | --- | --- |
| AG-01 | Use an overlong fixture. Preserve the last user goal and verified work, and demonstrate the outgoing request fits the configured limit. | Engine, real sandbox fixture and interruption. `tests/contextBudget.test.ts`, `tests/contextManager.test.ts`, `tests/requestContextCapacity.test.ts` |
| AG-02 | Feed split JSON tool arguments followed by duplicate terminal events. Execute once and preserve one ordered final answer. | Engine, real sandbox fixture and interruption. `tests/toolCallSession.test.ts`, `tests/responseAccumulator.test.ts` |
| AG-03 | Interrupt after a confirmed write. Continue with its receipt and verify the target changes once. | Engine, real sandbox fixture and interruption. `tests/outputRecovery.test.ts`, `tests/requestRecovery.test.ts`, `tests/operationReplay.test.ts` |
| AG-04 | Implement a two-file fixture from a spec. Record checks, build and UI evidence separately and leave an unrun gate open. | Engine, real sandbox fixture and interruption. `tests/chatControllerVerificationGates.test.ts`, `tests/codingExecutionReliability.test.ts` |
| AG-05 | Run two read-only children then cancel one. Reject a PASS lacking required evidence and prevent a child from increasing parent permissions. | Engine, real sandbox fixture and interruption. `tests/subagentCoordinator.test.ts`, `tests/subagentExecutionBudget.test.ts`, `tests/subagentResultParser.test.ts` |
| AG-06 | Switch workspaces after approval and deny stale operations. Confirm a new chat cannot inherit high privilege. | Engine, real sandbox fixture and interruption. `tests/workspaceGrants.test.ts`, `tests/rememberedPermissions.test.ts` |
| AG-07 | Run an approved package script inside a disposable project. Deny out-of-scope writes and report unsupported enforcement on Windows. | Engine, real sandbox fixture and interruption. `tests/agentCommands.test.ts`, `tests/commandCertificates.test.ts` |
| AG-08 | Start two servers, target one viewport and stop its owner. Verify the other server and original desktop app remain running. | Engine, real sandbox fixture and interruption. `tests/developmentServer.test.ts`, `tests/localBrowserVerification.test.ts`, `tests/ownedProcess.test.ts` |

### Projects and coding

| ID | Acceptance scenario | Test layer and source regression references |
| --- | --- | --- |
| PRJ-01 | Connect two directories with the same basename and rename one. Verify distinct roots and a confirmed delete with the documented disk effect. | Temporary worktree + Electron. `tests/projectConversation.test.ts`, `tests/projectAccessSettings.test.tsx` |
| PRJ-02 | Read two line ranges and search an ignored folder and a symlink outside the grant. Return only allowed source and accurate locations. | Temporary worktree + Electron. `tests/projectTools.test.ts`, `tests/workspaceGrants.test.ts` |
| PRJ-03 | Mutate a file after reading it. Refuse the stale edit, then apply a two-file change and verify collision-aware revert. | Temporary worktree + Electron. `tests/agentEdits.test.ts` |
| PRJ-04 | Open the selector in two sessions, change HEAD outside one, and verify stale actions are rejected with refreshed status. | Temporary worktree + Electron. `tests/projectGit.test.ts`, `tests/gitBranchSelector.test.tsx` |
| PRJ-05 | Stage a fixture, review its full diff, change the index during approval and reject the stale commit. Never auto-push. | Temporary worktree + Electron. `tests/gitCommitReview.test.ts`, `tests/gitIdentity.test.ts` |
| PRJ-06 | Cancel the grant and reject stale IDs. Verify the launcher receives only the selected authorized directory. | Temporary worktree + Electron. `tests/projectEditor.test.ts`, `tests/openInVSCode.test.tsx` |
| PRJ-07 | Switch API, ACP and Codex routes. Inspect fixture payloads for correct source ranges, permitted images and absence of unrelated history. | Temporary worktree + Electron. `tests/providerExecutionRouting.test.ts`, `tests/attachments.test.ts` |

### Voice and speech

| ID | Acceptance scenario | Test layer and source regression references |
| --- | --- | --- |
| VO-01 | On a consented mic, hear an answer and complete a direct navigation action. Correlate its call ID, function output, final speech and billing record. | Voice transport fixtures + consented hardware. `tests/realtimeCompanion.test.ts`, `tests/livePeer.test.ts` |
| VO-02 | Preview each engine separately and simulate denied model access. Record exactly one eligible fallback and the engine actually billed. | Voice transport fixtures + consented hardware. `tests/liveVoice.test.ts`, `tests/livePeer.test.ts` |
| VO-03 | With cloud voice disabled, record outbound traffic while idle. Test ten wake commands and ten household-noise clips with a consented speaker. | Voice transport fixtures + consented hardware. `tests/handsFreeAudio.test.ts`, `tests/handsFreeController.test.ts` |
| VO-04 | Record and cancel, then record and release, edit the transcript and send. Mute must stop audible playback. | Voice transport fixtures + consented hardware. `tests/voiceCapture.test.ts`, `tests/voiceController.test.ts`, `tests/speechPlayer.test.ts` |
| VO-05 | With chat inference offline, transcribe a fixture and play the selected voice. Missing binaries produce a setup message in Voice. | Voice transport fixtures + consented hardware. `tests/selectedLocalSpeech.test.ts`, `tests/chatterboxSpeech.test.ts` |
| VO-06 | Simulate external USB, Bluetooth, virtual device and removal. Select the correct route and require confirmation when output is held. | Voice transport fixtures + consented hardware. `tests/audioDevices.test.ts`, `tests/audioDeviceTransport.test.ts` |
| VO-07 | Switch between built-in, wired and Bluetooth mid-call, barge in, then disconnect. Confirm no duplicate audio or leaked mic track. | Voice transport fixtures + consented hardware. `tests/audioDeviceTransport.test.ts`, `tests/livePeer.test.ts` |
| VO-08 | Speak one navigation, one new conversation and a project request. Verify each observed effect and a spoken summary of the verified outcome. | Voice transport fixtures + consented hardware. `tests/voiceAutomation.test.ts`, `tests/codexVoiceAutomation.test.ts` |
| VO-09 | Create two synthetic accounts and dates. Recall only matching retained entries and confirm deletion survives restart. | Voice transport fixtures + consented hardware. `tests/voiceMemory.test.ts` |
| VO-10 | Remove the network during speech, close the owning window, and check bounded recovery, remote hang-up and no double billing. | Voice transport fixtures + consented hardware. `tests/liveVoice.test.ts`, `tests/livePeer.test.ts` |

### System interaction

| ID | Acceptance scenario | Test layer and source regression references |
| --- | --- | --- |
| DESK-01 | Choose two fixture windows, focus and move the intended window, then reject an ambiguous title. | Native signed test window on each supported OS. `tests/applicationDetection.test.ts`, `tests/windowsDesktopPlatform.test.ts` |
| DESK-02 | Disable discovery, revoke a saved entry and verify the next operation fails even with the same display name. | Native signed test window on each supported OS. `tests/authorizedApplications.test.ts` |
| DESK-03 | Inspect a consented form, type the dictated text and verify readback. Move focus or replace the window and observe refusal. | Native signed test window on each supported OS. `tests/existingWindowInteraction.test.ts`, `tests/macOSDesktopPlatform.test.ts` |
| DESK-04 | Capture only the test window, locate a visible label and revoke screen permission before a second capture. | Native signed test window on each supported OS. `tests/screenCaptureTools.test.ts`, `tests/macOSScreenCapture.test.ts` |
| DESK-05 | Draw each shape over a chosen consenting window. Independently verify one visible, correctly aligned mark and its removal after invalidation. | Native signed test window on each supported OS. `tests/realtimeWindowSelection.test.ts`, `tests/desktop/realtimeGuidance.spec.ts` |
| DESK-06 | On two display scales verify paint before input, correct target coordinates and no input after target identity changes. | Native signed test window on each supported OS. `tests/approvedWindowDriver.test.ts`, `tests/interactionOverlayLifecycle.test.ts` |
| DESK-07 | Use a fresh profile, then a consenting existing tab. Independently check submitted query, result transition, play/pause and preserved foreground focus. | Native signed test window on each supported OS. `tests/scopedVoiceBrowserSearch.test.ts`, `tests/spokenBrowserSearch.test.ts` |
| DESK-08 | Run a reversible three-step task under each available mode. Record individual receipts, bounded step count and explicit fallback decisions. | Native signed test window on each supported OS. `tests/openAIAutomationTransport.test.ts`, `tests/codexComputerTools.test.ts` |
| DESK-09 | Grant structured context alone, deny pixels, then switch origin. Neither previous scope may authorize the new target. | Native signed test window on each supported OS. `tests/voiceComputerAuthorization.test.ts` |
| DESK-10 | Steer during execution and revoke access between observe and click. Report interrupted state and verify zero unexpected inputs. | Native signed test window on each supported OS. `tests/codexCua.test.ts`, `tests/voiceAutomation.test.ts` |
| DESK-11 | Run signed fixtures on macOS and installed x64 Windows with separate grants. Record unsupported capabilities per platform. | Native signed test window on each supported OS. `tests/windowsDesktopPlatform.test.ts`, `tests/macOSDesktopPlatform.test.ts` |

### Non-VRM companion

| ID | Acceptance scenario | Test layer and source regression references |
| --- | --- | --- |
| AV-01 | Make both procedural variants selectable, choose Enhanced by default, restart and verify the same variant across floating and control surfaces. | Animation unit + displayed native window. `tests/enhancedHelmetGeometry.test.ts`, `tests/companionShowcase.test.tsx` |
| AV-02 | Render both concentric rings, reduce particle intensity to zero and confirm no particles while the selected character remains visible. | Animation unit + displayed native window. `tests/taskVisuals.test.tsx`, `tests/enhancedHelmetGeometry.test.ts` |
| AV-03 | Use two enabled actions, then one valid destination. Verify non-repeating choice where possible and safe behavior when pinned. | Animation unit + displayed native window. `tests/idleActions.test.ts`, `tests/flight.test.ts` |
| AV-04 | Drag across two displays with unequal scale, pin and change screen configuration. Keep the companion reachable. | Animation unit + displayed native window. `tests/desktop/windowInteraction.spec.ts`, `tests/motionController.test.ts` |
| AV-05 | Switch from tool work through each terminal state and verify the pose and terminal label settle once. | Animation unit + displayed native window. `tests/taskVisuals.test.tsx`, `tests/taskWorkingMode.test.ts`, `tests/taskWindowPosition.test.ts` |
| AV-06 | Play silence followed by measured speech, interrupt, then start a tool task. Verify the mouth settles, indicators update and motion reduction is respected. | Animation unit + displayed native window. `tests/athenaVoiceAnimations.test.ts`, `tests/playbackAmplitude.test.ts` |
| AV-07 | Hide/show and force WebGL loss. Observe stopped/renewed rendering and an accessible fallback without a restart. | Animation unit + displayed native window. `tests/floatingAvatarTransition.test.tsx`, `tests/startupScene.test.ts` |

### Search, media and documents

| ID | Acceptance scenario | Test layer and source regression references |
| --- | --- | --- |
| TOOL-01 | Set a non-default timezone and compare date/time near midnight. Disable system information and verify the tools disappear. | Tool fixtures + real local/service or exported bytes. `tests/chatContextOpenAISearch.test.ts`, `tests/realtimeTools.test.ts` |
| TOOL-02 | Provision the pinned runtime, probe health, request one query, terminate only the fixture worker and verify bounded recovery. | Tool fixtures + real local/service or exported bytes. `tests/searxngRuntime.test.ts` |
| TOOL-03 | Run one query per enabled route, verify URL/title/retrieval metadata, and block private redirects and every online route in strict offline. | Tool fixtures + real local/service or exported bytes. `tests/realtimeTools.test.ts`, `tests/chatContextOpenAISearch.test.ts` |
| TOOL-04 | Return empty, timed-out and successful results in sequence and verify bounded attempts and no fabricated sources. | Tool fixtures + real local/service or exported bytes. `tests/searchRecovery.test.ts`, `tests/searchTaskContinuation.test.ts` |
| TOOL-05 | Reopen DOCX/XLSX/ZIP in independent readers. A long Unicode multipage PDF must render fully or report the supported limit. | Tool fixtures + real local/service or exported bytes. `tests/multimodalArtifacts.test.ts`, `tests/artifactCards.test.tsx` |
| TOOL-06 | Generate, preview, save and edit an image via each authorized route. Validate returned bytes, model, cost category and parent relation. | Tool fixtures + real local/service or exported bytes. `tests/mediaGeneration.test.ts`, `tests/mediaComposer.test.tsx` |
| TOOL-07 | Submit a short authorized job, restart polling and verify only one charge, correct parent, bytes and terminal status. | Tool fixtures + real local/service or exported bytes. `tests/mediaGeneration.test.ts`, `tests/mediaVertex.test.ts` |
| TOOL-08 | Connect to an existing consented endpoint, run a matching media workflow, and disable the adapter if unavailable. No model provisioning in Athena. | Tool fixtures + real local/service or exported bytes. `tests/mediaGeneration.test.ts` |
| TOOL-09 | Simulate concurrent requests and an uncertain submission. Prevent cap overflow and duplicate paid retries, and present recoverable status. | Tool fixtures + real local/service or exported bytes. `tests/mediaGeneration.test.ts`, `tests/mediaComposer.test.tsx` |

### Meeting Intelligence

| ID | Acceptance scenario | Test layer and source regression references |
| --- | --- | --- |
| MTG-01 | Run a consented two-source meeting, pause it, reopen its panel and verify both tracks stop when requested. | Synthetic audio + desktop meeting lifecycle. `tests/meetingService.test.ts`, `tests/meetingCaptureLifecycle.test.tsx` |
| MTG-02 | Retry a failed segment, finalize the partial once and rename a speaker. Delete retained audio while preserving approved transcript. | Synthetic audio + desktop meeting lifecycle. `tests/meetings.test.ts`, `tests/meetingCaptureLifecycle.test.tsx` |
| MTG-03 | Attach a source, ask a timestamped question, revoke screen sharing, confirm an action item and inspect each allowed export. | Synthetic audio + desktop meeting lifecycle. `tests/meetings.test.ts`, `tests/meetingScreenCapture.test.ts` |
| MTG-04 | Keep connectors visibly unavailable. A future connector requires scoped auth and a separately approved remote write. | Synthetic audio + desktop meeting lifecycle. `tests/meetings.test.ts` |

### Security and storage

| ID | Acceptance scenario | Test layer and source regression references |
| --- | --- | --- |
| SYS-01 | An unowned window, subframe, wrong document or wrong surface must not read privileged state or invoke native operations. | Policy fault injection + native host. `tests/rendererSecurity.test.ts` |
| SYS-02 | Save a dummy credential in the new app, deny native access, and verify typed failure plus no plaintext leakage or old vault access. | Policy fault injection + native host. `tests/secureCredentialEntry.test.ts` |
| SYS-03 | Revoke a remembered rule with discovery unavailable, replace the root or script and confirm a fresh authorization is required. | Policy fault injection + native host. `tests/permissionRepository.test.ts`, `tests/rememberedPermissions.test.ts` |
| SYS-04 | Open two independently identified apps side by side and compare hashes of the original profile before and after a complete run in the new app. | Policy fault injection + native host. `tests/settings.test.ts`, `tests/conversations.test.ts` |
| SYS-05 | Insert canary secrets into simulated errors. Scan logs/exports, then quit twice and check owned processes and leases return to baseline. | Policy fault injection + native host. `tests/ownedProcess.test.ts`, `tests/requestRecovery.test.ts` |

### Distribution and companion website

| ID | Acceptance scenario | Test layer and source regression references |
| --- | --- | --- |
| REL-01 | With typecheck green build both architectures targeted on macOS and Windows x64, install alongside original and verify a cold start. | Packaged installation or public website. `tests/buildIsolation.test.ts` |
| REL-02 | Publish only retained chapters with a procedural or static retained avatar. Verify keyboard navigation, mobile layout and clear demo labeling. | Packaged installation or public website. `web/tests/experience.spec.ts`, `web/tests/expanded-features.spec.ts` |
| REL-03 | Supply one valid HTTPS link and one absent or unsafe link. Only the valid platform enables download and exposes its matching metadata. | Packaged installation or public website. `web/tests/downloads.spec.tsx` |
| REL-04 | Ship working independent installers. Leave automatic updates unavailable unless separately specified and verified. | Packaged installation or public website. `tests/buildIsolation.test.ts` |

### Configuration, skills and operational history

| ID | Acceptance scenario | Test layer and source regression references |
| --- | --- | --- |
| ADD-01 | For a fixture change produce a requirement, design, implementation, verification and handoff record. Link all evidence to the same feature ID. | Domain regression + originating desktop entry point. `tests/chatControllerVerificationGates.test.ts` |
| ADD-02 | Open a native thread, request additional history, match its account/root and verify an unanswered question expires on restart. | Domain regression + originating desktop entry point. `tests/nativeCodexController.test.ts`, `tests/codexAccessControls.test.tsx` |
| ADD-03 | Test an approved package command, cancel a second and verify no background child or diff is assigned to the wrong turn. | Domain regression + originating desktop entry point. `tests/cursorTerminal.test.ts`, `tests/acpFileChanges.test.ts` |
| ADD-04 | With an authorized registration, handle pending, slow-down, expiry and success. Block account changes during an active request. | Domain regression + originating desktop entry point. `tests/copilot.test.ts` |
| ADD-05 | Lower an output limit and reserve a safety margin for a known model. Inspect effective limits and restore provider defaults on reset. | Domain regression + originating desktop entry point. `tests/requestContextCapacity.test.ts`, `tests/contextBudget.test.ts` |
| ADD-06 | Exercise online chat and restricted voice/meeting/media separately. Block cloud calls in the restricted lane and preserve permitted local speech, files and sandbox operations. | Domain regression + originating desktop entry point. `tests/localIsolation.test.ts`, `tests/chatContextOpenAISearch.test.ts` |
| ADD-07 | Fill all slots, submit one more, resolve an approval from a notification, then verify the queued run starts exactly once. | Domain regression + originating desktop entry point. `tests/taskNotifications.test.ts`, `tests/concurrentChats.test.ts` |
| ADD-08 | Identify source-level speakers accurately and mark provisional versus final segments. Gate any stronger attribution or latency claim on measured evidence. | Domain regression + originating desktop entry point. `tests/meetings.test.ts`, `tests/meetingCaptureLifecycle.test.tsx` |
| ADD-09 | Preserve existing battery behavior. Keep these prospective controls out of parity completion claims until independently authorized. | Domain regression + originating desktop entry point. `tests/motionController.test.ts` |

### Spoken task feedback

| ID | Acceptance scenario | Test layer and source regression references |
| --- | --- | --- |
| SPK-01 | Interrupt spoken progress while two tasks are active. Speak the verified result only for the current owner and suppress stale announcements. | Synthetic speech and actual playback. `tests/actionNarrator.test.ts`, `tests/actionVoiceIntegration.test.ts` |

### Message history operations

| ID | Acceptance scenario | Test layer and source regression references |
| --- | --- | --- |
| TXT-01 | Edit a prior user request and re-send it. Confirm visible history and chosen option belong to the intended session after reload. | Component + persisted history. `tests/chatMessage.test.tsx`, `tests/conversations.test.ts` |

### Realtime guidance refinements

| ID | Acceptance scenario | Test layer and source regression references |
| --- | --- | --- |
| GUIDE-01 | Show two different observed buttons, reject a third request after exhaustion, and permit the first button again in a new session. | Policy/selector fixtures and signed overlay/device. `tests/realtimeWindowSelection.test.ts` |
| GUIDE-02 | Allow structured data only, reject image disclosure, change the setting while authorization is pending and prove the old choice cannot authorize the request. | Policy/selector fixtures and signed overlay/device. `tests/voiceComputerAuthorization.test.ts` |

## Fresh source test ledger

Counts are individual assertions in the Vitest JSON reporter. Skipped, pending and todo cases do not establish verification. Each file below ran against the isolated baseline.

| Suite | Passed | Skipped / pending | Failed |
| --- | --- | --- | --- |
| tests/agentActivity.test.tsx | 24 | 0 | 0 |
| tests/agentCommands.test.ts | 8 | 7 | 0 |
| tests/agentEdits.test.ts | 9 | 0 | 0 |
| tests/agentEfficiency.test.ts | 3 | 0 | 0 |
| tests/agentTimelinePresentation.test.ts | 6 | 0 | 0 |
| tests/anchoredPopover.test.tsx | 8 | 0 | 0 |
| tests/antigravityConversationControls.test.tsx | 2 | 0 | 0 |
| tests/approvalActions.test.tsx | 4 | 0 | 0 |
| tests/approvedWindowDriver.test.ts | 11 | 0 | 0 |
| tests/artifactCards.test.tsx | 2 | 0 | 0 |
| tests/attachmentViewer.test.tsx | 2 | 0 | 0 |
| tests/attachments.test.ts | 13 | 0 | 0 |
| tests/audioDeviceTransport.test.ts | 11 | 0 | 0 |
| tests/audioDevices.test.ts | 13 | 0 | 0 |
| tests/authorizedApplications.test.ts | 2 | 0 | 0 |
| tests/behavior.test.ts | 9 | 0 | 0 |
| tests/chatChoicesAndRichPaste.test.tsx | 11 | 0 | 0 |
| tests/chatContextOpenAISearch.test.ts | 27 | 0 | 0 |
| tests/chatGPTErrors.test.ts | 13 | 0 | 0 |
| tests/chatGPTSettings.test.tsx | 4 | 0 | 0 |
| tests/chatMessage.test.tsx | 8 | 0 | 0 |
| tests/claudeSubscriptionPolicy.test.tsx | 1 | 0 | 0 |
| tests/codexCua.test.ts | 14 | 0 | 0 |
| tests/collapsibleUserMessage.test.tsx | 5 | 0 | 0 |
| tests/commandCertificates.test.ts | 4 | 4 | 0 |
| tests/contextBudget.test.ts | 3 | 0 | 0 |
| tests/contextManager.test.ts | 18 | 0 | 0 |
| tests/contextPersistence.test.ts | 3 | 0 | 0 |
| tests/controls.test.tsx | 2 | 0 | 0 |
| tests/conversationScrollKey.test.ts | 2 | 0 | 0 |
| tests/conversationSidebar.test.tsx | 9 | 0 | 0 |
| tests/conversations.test.ts | 17 | 0 | 0 |
| tests/copilotCLIAuth.test.ts | 9 | 0 | 0 |
| tests/cursorConversationControls.test.tsx | 7 | 0 | 0 |
| tests/customSelect.test.tsx | 5 | 0 | 0 |
| tests/enhancedHelmetGeometry.test.ts | 3 | 0 | 0 |
| tests/flight.test.ts | 31 | 0 | 0 |
| tests/floatingConversation.test.tsx | 2 | 0 | 0 |
| tests/geometry.test.ts | 8 | 0 | 0 |
| tests/gitBranchSelector.test.tsx | 7 | 0 | 0 |
| tests/gitCommitReview.test.ts | 13 | 2 | 0 |
| tests/handsFreeAudio.test.ts | 3 | 0 | 0 |
| tests/handsFreeController.test.ts | 3 | 0 | 0 |
| tests/idleActions.test.ts | 18 | 0 | 0 |
| tests/livePeer.test.ts | 10 | 0 | 0 |
| tests/mediaComposer.test.tsx | 3 | 0 | 0 |
| tests/mediaGeneration.test.ts | 34 | 0 | 0 |
| tests/mediaVertex.test.ts | 1 | 0 | 0 |
| tests/meetingCaptureLifecycle.test.tsx | 2 | 0 | 0 |
| tests/meetingScreenCapture.test.ts | 9 | 0 | 0 |
| tests/meetings.test.ts | 10 | 0 | 0 |
| tests/messageMarkdown.test.tsx | 6 | 0 | 0 |
| tests/openAIBilling.test.ts | 6 | 0 | 0 |
| tests/openInVSCode.test.tsx | 4 | 0 | 0 |
| tests/operationReplay.test.ts | 35 | 0 | 0 |
| tests/outputRecovery.test.ts | 15 | 0 | 0 |
| tests/permissionPrompt.test.tsx | 21 | 0 | 0 |
| tests/permissionRepository.test.ts | 2 | 0 | 0 |
| tests/playbackAmplitude.test.ts | 2 | 0 | 0 |
| tests/projectEditor.test.ts | 7 | 0 | 0 |
| tests/projectGit.test.ts | 15 | 0 | 0 |
| tests/projectTools.test.ts | 20 | 0 | 0 |
| tests/providerExecutionRouting.test.ts | 20 | 0 | 0 |
| tests/providerTransport.test.ts | 5 | 0 | 0 |
| tests/providerUsage.test.ts | 14 | 0 | 0 |
| tests/providerUsageDashboard.test.tsx | 7 | 0 | 0 |
| tests/realtimeCompanion.test.ts | 7 | 0 | 0 |
| tests/realtimeWindowSelection.test.ts | 6 | 0 | 0 |
| tests/rememberedPermissions.test.ts | 14 | 0 | 0 |
| tests/rendererSecurity.test.ts | 3 | 0 | 0 |
| tests/requestContextCapacity.test.ts | 6 | 0 | 0 |
| tests/requestRecovery.test.ts | 10 | 0 | 0 |
| tests/responseAccumulator.test.ts | 2 | 0 | 0 |
| tests/screenCaptureTools.test.ts | 14 | 0 | 0 |
| tests/secureCredentialEntry.test.ts | 4 | 0 | 0 |
| tests/settings.test.ts | 35 | 0 | 0 |
| tests/slashCommandComposer.test.tsx | 13 | 0 | 0 |
| tests/slashCommands.test.ts | 8 | 0 | 0 |
| tests/speechPlayer.test.ts | 2 | 0 | 0 |
| tests/startupGate.test.ts | 16 | 0 | 0 |
| tests/startupScene.test.ts | 3 | 0 | 0 |
| tests/subagentBudget.test.ts | 9 | 0 | 0 |
| tests/subagentContext.test.ts | 16 | 0 | 0 |
| tests/subagentExecutionBudget.test.ts | 5 | 0 | 0 |
| tests/subagentResultParser.test.ts | 4 | 1 | 0 |
| tests/taskActivityController.test.ts | 16 | 0 | 0 |
| tests/taskMigration.test.ts | 6 | 0 | 0 |
| tests/taskNotifications.test.ts | 6 | 0 | 0 |
| tests/taskVisuals.test.tsx | 16 | 0 | 0 |
| tests/taskWindowPosition.test.ts | 3 | 0 | 0 |
| tests/taskWorkingMode.test.ts | 11 | 0 | 0 |
| tests/thirdPartyBedrockReasoning.test.ts | 3 | 0 | 0 |
| tests/thirdPartyConversationControls.test.tsx | 1 | 0 | 0 |
| tests/thirdPartyGeminiReasoning.test.ts | 3 | 0 | 0 |
| tests/thirdPartyInference.test.ts | 30 | 0 | 0 |
| tests/thirdPartyInferenceSettings.test.tsx | 1 | 0 | 0 |
| tests/unifiedAccounts.test.ts | 14 | 0 | 0 |
| tests/unifiedModelSelect.test.tsx | 4 | 0 | 0 |
| tests/usageDashboard.test.tsx | 4 | 0 | 0 |
| tests/voiceBrowser.test.ts | 8 | 0 | 0 |
| tests/voiceCapture.test.ts | 8 | 0 | 0 |
| tests/voiceComputerAuthorization.test.ts | 6 | 0 | 0 |
| tests/voiceController.test.ts | 17 | 0 | 0 |
| tests/voiceMemory.test.ts | 6 | 0 | 0 |
| tests/voiceResponse.test.ts | 4 | 0 | 0 |
| tests/voiceWebCommand.test.ts | 2 | 0 | 0 |
| tests/windowsDesktopPlatform.test.ts | 2 | 0 | 0 |
| tests/workspaceGrants.test.ts | 13 | 0 | 0 |

## Exact scope of the isolated baseline run

These are the explicit Vitest file inputs for the reproducible baseline on macOS. To reproduce against a disposable copy of that original revision, use its locked dependencies, a fresh temporary user and application profile, no inherited provider credentials, no live test flags and its repository configuration. Run the local Vitest binary in run mode with the following paths, then the local TypeScript compiler with --noEmit and npm run build. Port the relevant expectations to the new app and record its results separately.

| Test file | Passed | Skipped |
| --- | --- | --- |
| `tests/agentActivity.test.tsx` | 24 | 0 |
| `tests/agentCommands.test.ts` | 8 | 7 |
| `tests/agentEdits.test.ts` | 9 | 0 |
| `tests/agentEfficiency.test.ts` | 3 | 0 |
| `tests/agentTimelinePresentation.test.ts` | 6 | 0 |
| `tests/anchoredPopover.test.tsx` | 8 | 0 |
| `tests/antigravityConversationControls.test.tsx` | 2 | 0 |
| `tests/approvalActions.test.tsx` | 4 | 0 |
| `tests/approvedWindowDriver.test.ts` | 11 | 0 |
| `tests/artifactCards.test.tsx` | 2 | 0 |
| `tests/attachmentViewer.test.tsx` | 2 | 0 |
| `tests/attachments.test.ts` | 13 | 0 |
| `tests/audioDeviceTransport.test.ts` | 11 | 0 |
| `tests/audioDevices.test.ts` | 13 | 0 |
| `tests/authorizedApplications.test.ts` | 2 | 0 |
| `tests/behavior.test.ts` | 9 | 0 |
| `tests/chatChoicesAndRichPaste.test.tsx` | 11 | 0 |
| `tests/chatContextOpenAISearch.test.ts` | 27 | 0 |
| `tests/chatGPTErrors.test.ts` | 13 | 0 |
| `tests/chatGPTSettings.test.tsx` | 4 | 0 |
| `tests/chatMessage.test.tsx` | 8 | 0 |
| `tests/claudeSubscriptionPolicy.test.tsx` | 1 | 0 |
| `tests/codexCua.test.ts` | 14 | 0 |
| `tests/collapsibleUserMessage.test.tsx` | 5 | 0 |
| `tests/commandCertificates.test.ts` | 4 | 4 |
| `tests/contextBudget.test.ts` | 3 | 0 |
| `tests/contextManager.test.ts` | 18 | 0 |
| `tests/contextPersistence.test.ts` | 3 | 0 |
| `tests/controls.test.tsx` | 2 | 0 |
| `tests/conversationScrollKey.test.ts` | 2 | 0 |
| `tests/conversationSidebar.test.tsx` | 9 | 0 |
| `tests/conversations.test.ts` | 17 | 0 |
| `tests/copilotCLIAuth.test.ts` | 9 | 0 |
| `tests/cursorConversationControls.test.tsx` | 7 | 0 |
| `tests/customSelect.test.tsx` | 5 | 0 |
| `tests/enhancedHelmetGeometry.test.ts` | 3 | 0 |
| `tests/flight.test.ts` | 31 | 0 |
| `tests/floatingConversation.test.tsx` | 2 | 0 |
| `tests/geometry.test.ts` | 8 | 0 |
| `tests/gitBranchSelector.test.tsx` | 7 | 0 |
| `tests/gitCommitReview.test.ts` | 13 | 2 |
| `tests/handsFreeAudio.test.ts` | 3 | 0 |
| `tests/handsFreeController.test.ts` | 3 | 0 |
| `tests/idleActions.test.ts` | 18 | 0 |
| `tests/livePeer.test.ts` | 10 | 0 |
| `tests/mediaComposer.test.tsx` | 3 | 0 |
| `tests/mediaGeneration.test.ts` | 34 | 0 |
| `tests/mediaVertex.test.ts` | 1 | 0 |
| `tests/meetingCaptureLifecycle.test.tsx` | 2 | 0 |
| `tests/meetingScreenCapture.test.ts` | 9 | 0 |
| `tests/meetings.test.ts` | 10 | 0 |
| `tests/messageMarkdown.test.tsx` | 6 | 0 |
| `tests/openAIBilling.test.ts` | 6 | 0 |
| `tests/openInVSCode.test.tsx` | 4 | 0 |
| `tests/operationReplay.test.ts` | 35 | 0 |
| `tests/outputRecovery.test.ts` | 15 | 0 |
| `tests/permissionPrompt.test.tsx` | 21 | 0 |
| `tests/permissionRepository.test.ts` | 2 | 0 |
| `tests/playbackAmplitude.test.ts` | 2 | 0 |
| `tests/projectEditor.test.ts` | 7 | 0 |
| `tests/projectGit.test.ts` | 15 | 0 |
| `tests/projectTools.test.ts` | 20 | 0 |
| `tests/providerExecutionRouting.test.ts` | 20 | 0 |
| `tests/providerTransport.test.ts` | 5 | 0 |
| `tests/providerUsage.test.ts` | 14 | 0 |
| `tests/providerUsageDashboard.test.tsx` | 7 | 0 |
| `tests/realtimeCompanion.test.ts` | 7 | 0 |
| `tests/realtimeWindowSelection.test.ts` | 6 | 0 |
| `tests/rememberedPermissions.test.ts` | 14 | 0 |
| `tests/rendererSecurity.test.ts` | 3 | 0 |
| `tests/requestContextCapacity.test.ts` | 6 | 0 |
| `tests/requestRecovery.test.ts` | 10 | 0 |
| `tests/responseAccumulator.test.ts` | 2 | 0 |
| `tests/screenCaptureTools.test.ts` | 14 | 0 |
| `tests/secureCredentialEntry.test.ts` | 4 | 0 |
| `tests/settings.test.ts` | 35 | 0 |
| `tests/slashCommandComposer.test.tsx` | 13 | 0 |
| `tests/slashCommands.test.ts` | 8 | 0 |
| `tests/speechPlayer.test.ts` | 2 | 0 |
| `tests/startupGate.test.ts` | 16 | 0 |
| `tests/startupScene.test.ts` | 3 | 0 |
| `tests/subagentBudget.test.ts` | 9 | 0 |
| `tests/subagentContext.test.ts` | 16 | 0 |
| `tests/subagentExecutionBudget.test.ts` | 5 | 0 |
| `tests/subagentResultParser.test.ts` | 4 | 1 |
| `tests/taskActivityController.test.ts` | 16 | 0 |
| `tests/taskMigration.test.ts` | 6 | 0 |
| `tests/taskNotifications.test.ts` | 6 | 0 |
| `tests/taskVisuals.test.tsx` | 16 | 0 |
| `tests/taskWindowPosition.test.ts` | 3 | 0 |
| `tests/taskWorkingMode.test.ts` | 11 | 0 |
| `tests/thirdPartyBedrockReasoning.test.ts` | 3 | 0 |
| `tests/thirdPartyConversationControls.test.tsx` | 1 | 0 |
| `tests/thirdPartyGeminiReasoning.test.ts` | 3 | 0 |
| `tests/thirdPartyInference.test.ts` | 30 | 0 |
| `tests/thirdPartyInferenceSettings.test.tsx` | 1 | 0 |
| `tests/unifiedAccounts.test.ts` | 14 | 0 |
| `tests/unifiedModelSelect.test.tsx` | 4 | 0 |
| `tests/usageDashboard.test.tsx` | 4 | 0 |
| `tests/voiceBrowser.test.ts` | 8 | 0 |
| `tests/voiceCapture.test.ts` | 8 | 0 |
| `tests/voiceComputerAuthorization.test.ts` | 6 | 0 |
| `tests/voiceController.test.ts` | 17 | 0 |
| `tests/voiceMemory.test.ts` | 6 | 0 |
| `tests/voiceResponse.test.ts` | 4 | 0 |
| `tests/voiceWebCommand.test.ts` | 2 | 0 |
| `tests/windowsDesktopPlatform.test.ts` | 2 | 0 |
| `tests/workspaceGrants.test.ts` | 13 | 0 |
