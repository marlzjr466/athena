# Product requirements

A user can choose an authorized account and model, work across persistent chats and projects, ask Athena to change files with reviewable evidence, and continue by voice while the companion remains visible. A second workflow supports consented meeting transcription, screen context, notes and local export. A failed or interrupted action must leave a truthful record from which a person can recover.

## User journeys and required outcomes

| Journey | Trigger and state transitions | Observable completion |
| --- | --- | --- |
| First launch | Cold start → splash → painted workspace → select procedural companion → configure preferences | Both applications can launch independently. Declining all permissions still permits navigation and local settings. |
| Chat with an account | Connect and verify account → discover or explicitly add model → select route → attach material → stream → stop/resume explicitly | Model, actual executor and partial or complete answer stay attached to that conversation after restart. |
| Develop a project | Pick a real directory → authorize scope → inspect → preview diff → allow/deny → execute check → review receipt | Only intended paths change. Exact resulting versions, diagnostics and unresolved checks remain visible. |
| Converse hands-free | Enable mic and wake locally → resolve the current speech route → consent to cloud if needed → speak → hear response or interrupt | An idle listener keeps passive audio local. An interrupted answer stops and the new utterance has its own turn identity. |
| Operate an app | Ask by chat or voice → choose actual window → consent to allowed context and control → observe → act → re-observe | The result reports verified change, refusal, cancellation or uncertainty. User focus/target changes invalidate stale input. |
| Generate and save | Pick generation mode or explicitly request an artifact → discover route → review charge → submit → preview → save | File contents reopen in an independent reader, and an uncertain paid submission is never silently duplicated. |
| Assist a meeting | Create session → select sources and consent → record/pause → label transcript → ask/confirm notes → export | Audio and screen retention match independent settings. Remote writes and calendar access stay unavailable without implemented adapters. |

## Functional requirements

The IDs in 18 are normative acceptance units. Reproduce working behavior, demonstrate parity of unverified behavior against real entry points, and close gaps in the partial/broken rows with a recorded decision. Prospective-only rows specify an honest unavailable state. The application must operate through genuine desktop, account, filesystem and speech services. Preview data belongs in fixtures and the separately labeled public demos.

## Non-functional requirements

- Preserve partial results and operation identity through cancellation, account expiry and crashes. Repeating a request cannot duplicate a non-idempotent action.
- Keep passive voice capture, secrets and workspace content within the permitted boundary. A change of recipient, project, account or target triggers revalidation.
- Provide keyboard access to all visible actions, useful accessible names and a focus indication. Truncate the display independently of copy, edit and persistence.
- Measure voice start, first non-silent output, interruption and action verification separately. Record p50/p95 with sample count, engine and device. See 07 and 15 for test targets.
- Bound concurrent tasks, buffer size, retries and local worker lifetimes. Check actual visible screen state before declaring desktop work done.
- Native support is capability-based. Missing Windows facilities, provider entitlements, microphones or signatures produce actionable errors. Acceptance records name the platform and account class.
- Deliver an independent build with separate project, identifiers, data, ports, shortcuts, processes, credentials, IPC and installers. Test simultaneous operation using both identities.

## Source of truth and conflicts

Current behavior is recorded in 02. Target decisions are recorded in 18 and 19. Rehome shared Meetings, speech, local search, project sandbox, computer control and floating appearance as specified. Keep GPT Realtime, GPT-Live and the existing provider routes. Gemini is the engineer building the product. Published demos and historical plans describe intent only where the desktop source lacks a working path.

### Desktop shell and lifecycle

| Requirement | Target behavior | Specification |
| --- | --- | --- |
| DOM-01 | Hand off from a dedicated splash only when the control surface can paint. | [03 SYSTEM ARCHITECTURE](03_SYSTEM_ARCHITECTURE.md) |
| DOM-02 | Restore, hide and quit the correct app through native shell controls. | [03 SYSTEM ARCHITECTURE](03_SYSTEM_ARCHITECTURE.md) |
| DOM-03 | Keep the companion visible within an available work area. | [03 SYSTEM ARCHITECTURE](03_SYSTEM_ARCHITECTURE.md) |
| DOM-04 | Honor login, hidden startup and tray preferences. | [03 SYSTEM ARCHITECTURE](03_SYSTEM_ARCHITECTURE.md) |

### Control center

| Requirement | Target behavior | Specification |
| --- | --- | --- |
| UI-01 | Keep page history, active navigation and topbar state consistent. | [04 UI UX SPECIFICATION](04_UI_UX_SPECIFICATION.md) |
| UI-02 | Provide viewport-aware, keyboard-operable selection menus. | [04 UI UX SPECIFICATION](04_UI_UX_SPECIFICATION.md) |
| UI-03 | Persist theme controls and support usable reduced-motion and zoom settings. | [04 UI UX SPECIFICATION](04_UI_UX_SPECIFICATION.md) |
| UI-04 | Apply per-channel notification settings and DND. | [04 UI UX SPECIFICATION](04_UI_UX_SPECIFICATION.md) |
| UI-05 | Return validated choices to the originating pending approval or question. | [04 UI UX SPECIFICATION](04_UI_UX_SPECIFICATION.md) |
| UI-06 | Render rich answers and preserve copyable source text. | [04 UI UX SPECIFICATION](04_UI_UX_SPECIFICATION.md) |
| UI-07 | Collapse only overflowing user content and preserve its full data. | [04 UI UX SPECIFICATION](04_UI_UX_SPECIFICATION.md) |
| UI-08 | Show tool calls and verified results in expandable chronological groups. | [04 UI UX SPECIFICATION](04_UI_UX_SPECIFICATION.md) |

### Conversations and composition

| Requirement | Target behavior | Specification |
| --- | --- | --- |
| CHAT-01 | Persist and retrieve each conversation with its own title, configuration and draft. | [04 UI UX SPECIFICATION](04_UI_UX_SPECIFICATION.md) |
| CHAT-02 | Manage background runs independently across sessions. | [04 UI UX SPECIFICATION](04_UI_UX_SPECIFICATION.md) |
| CHAT-03 | Keep user-controlled group and transcript position during updates. | [04 UI UX SPECIFICATION](04_UI_UX_SPECIFICATION.md) |
| CHAT-04 | Allow explicit send, stop, copy, retry, edit and clear. | [04 UI UX SPECIFICATION](04_UI_UX_SPECIFICATION.md) |
| CHAT-05 | Accept supported user-supplied files and large pasted content as distinct items. | [04 UI UX SPECIFICATION](04_UI_UX_SPECIFICATION.md) |
| CHAT-06 | Preview or save owned artifacts from the originating conversation. | [04 UI UX SPECIFICATION](04_UI_UX_SPECIFICATION.md) |
| CHAT-07 | Preserve a separate floating history and composer on an authorized retained route. | [04 UI UX SPECIFICATION](04_UI_UX_SPECIFICATION.md) |
| CHAT-08 | Discover and resolve supported slash commands with explicit source and scope. | [04 UI UX SPECIFICATION](04_UI_UX_SPECIFICATION.md) |
| CHAT-09 | Restore interrupted work to an honest recoverable state. | [04 UI UX SPECIFICATION](04_UI_UX_SPECIFICATION.md) |

### Accounts and providers

| Requirement | Target behavior | Specification |
| --- | --- | --- |
| AI-01 | Pin every run to its exact provider, account, model and engine. | [05 AI PROVIDER INTEGRATIONS](05_AI_PROVIDER_INTEGRATIONS.md) |
| AI-02 | Preserve supported account registration, refresh, reconnect and revocation. | [05 AI PROVIDER INTEGRATIONS](05_AI_PROVIDER_INTEGRATIONS.md) |
| AI-03 | Use authenticated native Codex for main subscription chat and thread recovery. | [05 AI PROVIDER INTEGRATIONS](05_AI_PROVIDER_INTEGRATIONS.md) |
| AI-04 | Stream authorized OpenAI API requests with account-specific selection. | [05 AI PROVIDER INTEGRATIONS](05_AI_PROVIDER_INTEGRATIONS.md) |
| AI-05 | Present the personal Claude subscription integration as unavailable. | [05 AI PROVIDER INTEGRATIONS](05_AI_PROVIDER_INTEGRATIONS.md) |
| AI-06 | Preserve Anthropic API discovery and Messages-based chat and tools. | [05 AI PROVIDER INTEGRATIONS](05_AI_PROVIDER_INTEGRATIONS.md) |
| AI-07 | Preserve authenticated Antigravity ACP sessions and offered configuration. | [05 AI PROVIDER INTEGRATIONS](05_AI_PROVIDER_INTEGRATIONS.md) |
| AI-08 | Preserve Cursor-native sessions and explicitly handle vendor refusal to resume. | [05 AI PROVIDER INTEGRATIONS](05_AI_PROVIDER_INTEGRATIONS.md) |
| AI-09 | Support verified official Copilot CLI sign-in and SDK-backed turns. | [05 AI PROVIDER INTEGRATIONS](05_AI_PROVIDER_INTEGRATIONS.md) |
| AI-10 | Manage independent, portable profiles with vault-held credentials. | [05 AI PROVIDER INTEGRATIONS](05_AI_PROVIDER_INTEGRATIONS.md) |
| AI-11 | Support authorized custom Chat Completions and Responses profiles. | [05 AI PROVIDER INTEGRATIONS](05_AI_PROVIDER_INTEGRATIONS.md) |
| AI-12 | Support gateways implementing the Anthropic Messages contract. | [05 AI PROVIDER INTEGRATIONS](05_AI_PROVIDER_INTEGRATIONS.md) |
| AI-13 | Preserve native Gemini and Vertex account, capability and tool semantics. | [05 AI PROVIDER INTEGRATIONS](05_AI_PROVIDER_INTEGRATIONS.md) |
| AI-14 | Keep AWS region, credential chain, model and protocol bound per profile. | [05 AI PROVIDER INTEGRATIONS](05_AI_PROVIDER_INTEGRATIONS.md) |
| AI-15 | Route Azure requests to the selected authorized deployment. | [05 AI PROVIDER INTEGRATIONS](05_AI_PROVIDER_INTEGRATIONS.md) |
| AI-16 | Expose only valid model and protocol reasoning options. | [05 AI PROVIDER INTEGRATIONS](05_AI_PROVIDER_INTEGRATIONS.md) |
| AI-17 | Require evidence before advertising native project tool execution. | [05 AI PROVIDER INTEGRATIONS](05_AI_PROVIDER_INTEGRATIONS.md) |
| AI-18 | Attribute usage to the correct scope and identify unknown quotas. | [05 AI PROVIDER INTEGRATIONS](05_AI_PROVIDER_INTEGRATIONS.md) |
| AI-19 | Handle provider failures without implicit account or billing changes. | [05 AI PROVIDER INTEGRATIONS](05_AI_PROVIDER_INTEGRATIONS.md) |

### Agent execution

| Requirement | Target behavior | Specification |
| --- | --- | --- |
| AG-01 | Construct requests within the effective model window and execution budget. | [06 AGENT ENGINE SPECIFICATION](06_AGENT_ENGINE_SPECIFICATION.md) |
| AG-02 | Execute correlated tools exactly once and stream their observed progress. | [06 AGENT ENGINE SPECIFICATION](06_AGENT_ENGINE_SPECIFICATION.md) |
| AG-03 | Resume partial text and safe operations without repeating unsafe work. | [06 AGENT ENGINE SPECIFICATION](06_AGENT_ENGINE_SPECIFICATION.md) |
| AG-04 | Track plans, instructions and evidence for independent implementation checks. | [06 AGENT ENGINE SPECIFICATION](06_AGENT_ENGINE_SPECIFICATION.md) |
| AG-05 | Run scoped children under verified permissions, budget and evidence gates. | [06 AGENT ENGINE SPECIFICATION](06_AGENT_ENGINE_SPECIFICATION.md) |
| AG-06 | Enforce access mode and resource grants per conversation. | [06 AGENT ENGINE SPECIFICATION](06_AGENT_ENGINE_SPECIFICATION.md) |
| AG-07 | Confine approved commands to the effective filesystem and network policy. | [06 AGENT ENGINE SPECIFICATION](06_AGENT_ENGINE_SPECIFICATION.md) |
| AG-08 | Verify an owned dev server and release only its process tree. | [06 AGENT ENGINE SPECIFICATION](06_AGENT_ENGINE_SPECIFICATION.md) |

### Projects and coding

| Requirement | Target behavior | Specification |
| --- | --- | --- |
| PRJ-01 | Manage application project records independently from workspace contents. | [06 AGENT ENGINE SPECIFICATION](06_AGENT_ENGINE_SPECIFICATION.md) |
| PRJ-02 | Retrieve bounded, source-located context within granted paths. | [06 AGENT ENGINE SPECIFICATION](06_AGENT_ENGINE_SPECIFICATION.md) |
| PRJ-03 | Apply recoverable, version-checked single and multi-file edits. | [06 AGENT ENGINE SPECIFICATION](06_AGENT_ENGINE_SPECIFICATION.md) |
| PRJ-04 | Track real Git branches and guard switching against stale HEAD. | [06 AGENT ENGINE SPECIFICATION](06_AGENT_ENGINE_SPECIFICATION.md) |
| PRJ-05 | Expose scoped Git operations and require explicit staged commit review. | [06 AGENT ENGINE SPECIFICATION](06_AGENT_ENGINE_SPECIFICATION.md) |
| PRJ-06 | Launch VS Code with the independently revalidated workspace. | [06 AGENT ENGINE SPECIFICATION](06_AGENT_ENGINE_SPECIFICATION.md) |
| PRJ-07 | Prepare only the context permitted for the selected account and protocol. | [06 AGENT ENGINE SPECIFICATION](06_AGENT_ENGINE_SPECIFICATION.md) |

### Voice and speech

| Requirement | Target behavior | Specification |
| --- | --- | --- |
| VO-01 | Connect the original GPT Realtime voice route and support direct native functions. | [07 REALTIME VOICE SPECIFICATION](07_REALTIME_VOICE_SPECIFICATION.md) |
| VO-02 | Retain GPT-Live design/preview and explicit bounded engine fallback. | [07 REALTIME VOICE SPECIFICATION](07_REALTIME_VOICE_SPECIFICATION.md) |
| VO-03 | Detect wake and follow-up speech locally with acoustic gating. | [07 REALTIME VOICE SPECIFICATION](07_REALTIME_VOICE_SPECIFICATION.md) |
| VO-04 | Support user-controlled dictation and playback with cancel and mute. | [07 REALTIME VOICE SPECIFICATION](07_REALTIME_VOICE_SPECIFICATION.md) |
| VO-05 | Retain speech-only Whisper and optional authorized Chatterbox. | [07 REALTIME VOICE SPECIFICATION](07_REALTIME_VOICE_SPECIFICATION.md) |
| VO-06 | Resolve routable audio endpoints and explain unavailable selections. | [07 REALTIME VOICE SPECIFICATION](07_REALTIME_VOICE_SPECIFICATION.md) |
| VO-07 | Switch physical routes mid-session and interrupt stale playback. | [07 REALTIME VOICE SPECIFICATION](07_REALTIME_VOICE_SPECIFICATION.md) |
| VO-08 | Handle simple native commands directly and delegate complex work with its owner. | [07 REALTIME VOICE SPECIFICATION](07_REALTIME_VOICE_SPECIFICATION.md) |
| VO-09 | Scope retained voice memories and explicit recall to account and dates. | [07 REALTIME VOICE SPECIFICATION](07_REALTIME_VOICE_SPECIFICATION.md) |
| VO-10 | Meter a single active lease and clean up after interruption or connection loss. | [07 REALTIME VOICE SPECIFICATION](07_REALTIME_VOICE_SPECIFICATION.md) |

### System interaction

| Requirement | Target behavior | Specification |
| --- | --- | --- |
| DESK-01 | Launch, focus and manage verified applications and windows. | [08 DESKTOP AUTOMATION SPECIFICATION](08_DESKTOP_AUTOMATION_SPECIFICATION.md) |
| DESK-02 | Manage revocable trust in identified installed applications. | [08 DESKTOP AUTOMATION SPECIFICATION](08_DESKTOP_AUTOMATION_SPECIFICATION.md) |
| DESK-03 | Act on uniquely observed controls and revalidate accessible targets. | [08 DESKTOP AUTOMATION SPECIFICATION](08_DESKTOP_AUTOMATION_SPECIFICATION.md) |
| DESK-04 | Capture and share only explicitly authorized context. | [08 DESKTOP AUTOMATION SPECIFICATION](08_DESKTOP_AUTOMATION_SPECIFICATION.md) |
| DESK-05 | Show accurately aligned visible marks on the chosen window. | [08 DESKTOP AUTOMATION SPECIFICATION](08_DESKTOP_AUTOMATION_SPECIFICATION.md) |
| DESK-06 | Provide scoped pointer and keyboard input with visible feedback. | [08 DESKTOP AUTOMATION SPECIFICATION](08_DESKTOP_AUTOMATION_SPECIFICATION.md) |
| DESK-07 | Use the intended browser tab and verify search or playback outcomes. | [08 DESKTOP AUTOMATION SPECIFICATION](08_DESKTOP_AUTOMATION_SPECIFICATION.md) |
| DESK-08 | Offer the documented native and supported online computer-use modes. | [08 DESKTOP AUTOMATION SPECIFICATION](08_DESKTOP_AUTOMATION_SPECIFICATION.md) |
| DESK-09 | Bind grants to the recipient, window, tab, operation and live session. | [08 DESKTOP AUTOMATION SPECIFICATION](08_DESKTOP_AUTOMATION_SPECIFICATION.md) |
| DESK-10 | Allow immediate steering/interruption and reconcile incomplete effects. | [08 DESKTOP AUTOMATION SPECIFICATION](08_DESKTOP_AUTOMATION_SPECIFICATION.md) |
| DESK-11 | Advertise only verified host-specific native capabilities. | [08 DESKTOP AUTOMATION SPECIFICATION](08_DESKTOP_AUTOMATION_SPECIFICATION.md) |

### Non-VRM companion

| Requirement | Target behavior | Specification |
| --- | --- | --- |
| AV-01 | Expose the existing Classic and Enhanced variants without a VRM path. | [09 JARVIS AVATAR SPECIFICATION](09_JARVIS_AVATAR_SPECIFICATION.md) |
| AV-02 | Preserve holographic circular rings, glow and scalable particles. | [09 JARVIS AVATAR SPECIFICATION](09_JARVIS_AVATAR_SPECIFICATION.md) |
| AV-03 | Retain non-skeletal idle, wandering and flight behavior. | [09 JARVIS AVATAR SPECIFICATION](09_JARVIS_AVATAR_SPECIFICATION.md) |
| AV-04 | Support native drag, pin, visibility and monitor-aware placement. | [09 JARVIS AVATAR SPECIFICATION](09_JARVIS_AVATAR_SPECIFICATION.md) |
| AV-05 | Synchronize the procedural working pose and holographic task console. | [09 JARVIS AVATAR SPECIFICATION](09_JARVIS_AVATAR_SPECIFICATION.md) |
| AV-06 | Drive speaking and listening cues from actual voice activity. | [09 JARVIS AVATAR SPECIFICATION](09_JARVIS_AVATAR_SPECIFICATION.md) |
| AV-07 | Bound visible frame rate and provide a lightweight fallback. | [09 JARVIS AVATAR SPECIFICATION](09_JARVIS_AVATAR_SPECIFICATION.md) |

### Search, media and documents

| Requirement | Target behavior | Specification |
| --- | --- | --- |
| TOOL-01 | Return accurate configured local time and system metadata. | [10 WEB AND GENERATION TOOLS](10_WEB_AND_GENERATION_TOOLS.md) |
| TOOL-02 | Own and supervise a private local search process. | [10 WEB AND GENERATION TOOLS](10_WEB_AND_GENERATION_TOOLS.md) |
| TOOL-03 | Retrieve bounded public web evidence through a selected search route. | [10 WEB AND GENERATION TOOLS](10_WEB_AND_GENERATION_TOOLS.md) |
| TOOL-04 | Classify retrieval failures and present only supported citations. | [10 WEB AND GENERATION TOOLS](10_WEB_AND_GENERATION_TOOLS.md) |
| TOOL-05 | Generate readable, valid downloadable documents and archives. | [10 WEB AND GENERATION TOOLS](10_WEB_AND_GENERATION_TOOLS.md) |
| TOOL-06 | Expose only genuinely supported image operations and controls. | [10 WEB AND GENERATION TOOLS](10_WEB_AND_GENERATION_TOOLS.md) |
| TOOL-07 | Track supported remote video operations through completion. | [10 WEB AND GENERATION TOOLS](10_WEB_AND_GENERATION_TOOLS.md) |
| TOOL-08 | Integrate external media workflows without model provisioning. | [10 WEB AND GENERATION TOOLS](10_WEB_AND_GENERATION_TOOLS.md) |
| TOOL-09 | Preserve consent and cost limits during job selection and recovery. | [10 WEB AND GENERATION TOOLS](10_WEB_AND_GENERATION_TOOLS.md) |

### Meeting Intelligence

| Requirement | Target behavior | Specification |
| --- | --- | --- |
| MTG-01 | Manage consented recording sessions independently of My Athena. | [10 WEB AND GENERATION TOOLS](10_WEB_AND_GENERATION_TOOLS.md) |
| MTG-02 | Journal timestamped segments with source, retention and retry state. | [10 WEB AND GENERATION TOOLS](10_WEB_AND_GENERATION_TOOLS.md) |
| MTG-03 | Provide explicitly authorized analysis, note confirmation and working exports. | [10 WEB AND GENERATION TOOLS](10_WEB_AND_GENERATION_TOOLS.md) |
| MTG-04 | Keep undeployed calendar, mail and document integrations unavailable. | [10 WEB AND GENERATION TOOLS](10_WEB_AND_GENERATION_TOOLS.md) |

### Security and storage

| Requirement | Target behavior | Specification |
| --- | --- | --- |
| SYS-01 | Reject untrusted documents, surfaces and capability calls before dispatch. | [13 SECURITY AND PERMISSIONS](13_SECURITY_AND_PERMISSIONS.md) |
| SYS-02 | Keep every provider credential in a separately scoped native store. | [13 SECURITY AND PERMISSIONS](13_SECURITY_AND_PERMISSIONS.md) |
| SYS-03 | Persist and revoke only explicitly scoped permissions and grants. | [13 SECURITY AND PERMISSIONS](13_SECURITY_AND_PERMISSIONS.md) |
| SYS-04 | Maintain versioned independent state and crash-safe recovery. | [13 SECURITY AND PERMISSIONS](13_SECURITY_AND_PERMISSIONS.md) |
| SYS-05 | Expose actionable sanitized diagnostics and release owned resources. | [13 SECURITY AND PERMISSIONS](13_SECURITY_AND_PERMISSIONS.md) |

### Distribution and companion website

| Requirement | Target behavior | Specification |
| --- | --- | --- |
| REL-01 | Build and package installable binaries with unique product identity. | [14 DEPENDENCIES AND ENVIRONMENT](14_DEPENDENCIES_AND_ENVIRONMENT.md) |
| REL-02 | Publish a truthful, responsive showcase for retained features. | [14 DEPENDENCIES AND ENVIRONMENT](14_DEPENDENCIES_AND_ENVIRONMENT.md) |
| REL-03 | Enable only configured releases through safe public download links. | [14 DEPENDENCIES AND ENVIRONMENT](14_DEPENDENCIES_AND_ENVIRONMENT.md) |
| REL-04 | Expose manual release delivery until an updater is separately specified. | [14 DEPENDENCIES AND ENVIRONMENT](14_DEPENDENCIES_AND_ENVIRONMENT.md) |

### Configuration, skills and operational history

| Requirement | Target behavior | Specification |
| --- | --- | --- |
| ADD-01 | Supply an SDD development workflow for the new repository. | [06 AGENT ENGINE SPECIFICATION](06_AGENT_ENGINE_SPECIFICATION.md) |
| ADD-02 | Inspect and safely resume provider-native Codex history. | [05 AI PROVIDER INTEGRATIONS](05_AI_PROVIDER_INTEGRATIONS.md) |
| ADD-03 | Report native Cursor terminal state and only attributable file changes. | [06 AGENT ENGINE SPECIFICATION](06_AGENT_ENGINE_SPECIFICATION.md) |
| ADD-04 | Support the authorized Copilot OAuth device flow and explicit account changes. | [05 AI PROVIDER INTEGRATIONS](05_AI_PROVIDER_INTEGRATIONS.md) |
| ADD-05 | Honor per-model and per-session limits at the next valid execution point. | [06 AGENT ENGINE SPECIFICATION](06_AGENT_ENGINE_SPECIFICATION.md) |
| ADD-06 | Preserve explicit cloud consent and apply offline restrictions by execution domain. | [13 SECURITY AND PERMISSIONS](13_SECURITY_AND_PERMISSIONS.md) |
| ADD-07 | Route notifications to the correct owner and enforce queue capacity. | [04 UI UX SPECIFICATION](04_UI_UX_SPECIFICATION.md) |
| ADD-08 | Provide accurate source-level speaker labels and truthful transcription status. | [10 WEB AND GENERATION TOOLS](10_WEB_AND_GENERATION_TOOLS.md) |
| ADD-09 | Keep speculative fullscreen/percentage battery options out of supported settings. | [09 JARVIS AVATAR SPECIFICATION](09_JARVIS_AVATAR_SPECIFICATION.md) |

### Spoken task feedback

| Requirement | Target behavior | Specification |
| --- | --- | --- |
| SPK-01 | Narrate only current, owned task progress and verified outcomes. | [07 REALTIME VOICE SPECIFICATION](07_REALTIME_VOICE_SPECIFICATION.md) |

### Message history operations

| Requirement | Target behavior | Specification |
| --- | --- | --- |
| TXT-01 | Retain edited/resubmitted content and session-bound interactive choices. | [04 UI UX SPECIFICATION](04_UI_UX_SPECIFICATION.md) |

### Realtime guidance refinements

| Requirement | Target behavior | Specification |
| --- | --- | --- |
| GUIDE-01 | Select another distinct observed target within the same authorized document. | [08 DESKTOP AUTOMATION SPECIFICATION](08_DESKTOP_AUTOMATION_SPECIFICATION.md) |
| GUIDE-02 | Apply only the user-selected standing Realtime scopes to a revalidated target. | [08 DESKTOP AUTOMATION SPECIFICATION](08_DESKTOP_AUTOMATION_SPECIFICATION.md) |
