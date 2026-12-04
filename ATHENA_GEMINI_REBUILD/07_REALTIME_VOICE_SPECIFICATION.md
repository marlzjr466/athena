# Realtime voice and audio

## Audio path

```mermaid
sequenceDiagram
  participant M as Microphone / local VAD
  participant F as Floating renderer
  participant H as Electron main
  participant O as OpenAI
  participant A as Authorized action executor
  M->>F: Qualified wake or active follow-up
  F->>H: Owner, mode, request ID, SDP offer
  H->>H: Verify cloud consent, account, budgets and single lease
  H->>O: Multipart SDP and Realtime session
  O-->>F: SDP answer via main; audio over peer
  O-->>F: Completed function call and transcript events
  F->>H: Turn, call ID, actual utterance and arguments
  H->>A: Validate scope and act or decline
  A-->>F: Receipt via main
  F->>O: Correlated function output then response request
```

The default in the working tree is `gpt-realtime-2.1`. Main POSTs SDP and a session JSON part to /v1/realtime/calls with the vault key, requests audio output, semantic VAD, optional interrupt_response, gpt-4o-mini-transcribe, one tool at a time and at most 1,024 output tokens. It requires a controllable call ID in Location before accepting the SDP answer. Timeout is 25 seconds. Browser peer owns capture, data channel, playback and interruption. Never return the long-lived key to the renderer. A voice preview opens a lease without the floating tools.

Realtime preferences default to Marin, low effort, interactive tools, screen awareness, annotations, adaptive refresh, 3 s capture interval and deduplication. These preferences do not grant permission to share a window. Other supported voice options in this source are Cedar, Alloy, Ash, Ballad, Coral, Echo, Sage, Shimmer and Verse. Keep separate the GPT-Live 1.1 voice-design catalog, account-owned designs and English/Filipino/Taglish sample previews. Its /v1/live/sessions transport uses client delegation and time-based receipts. The Realtime→Live fallback in main is restricted to a floating session, enabled fallback, configured Live fallback, HTTP 403/404, sufficient budget and continued authorization.

## Front end, devices and recovery

Standby is local: capture → echo cancellation/noise suppression → Silero VAD and adaptive energy/hysteresis checks → bounded PCM/WAV → local Whisper recognition → configured leading wake phrase. Handle wake-only greeting separately from wake plus command. During an active follow-up, ordinary speech is eligible. Track end-of-speech, current playback and partial user speech to prevent self-trigger and permit barge-in. Manual chat dictation has its own session UUID, 60-second/4 MiB clip limits, cancel and review. Speech-only Whisper and Chatterbox are retained local services. Move their configuration out of the excluded local-AI area. Choose explicitly authorized cloud transcription/synthesis when available.

Use enumerateDevices/devicechange, stable Chromium route IDs and native endpoint type metadata. Filter non-routable aliases/virtual endpoints. Prefer an explicitly selected connected device, otherwise recent eligible external devices, built-in or system candidates. Replace the active peer track for input, set the output sink when supported and surface held/unavailable output until confirmed. Provide a level meter and start/stop test. Physical Bluetooth profile switching and output audibility need a real headset and speaker.

Function calls are bound to the originating voice lease/account and the actual finalized user utterance and turn. Reject wrong-owner, duplicated or stale calls. On cut-in invalidate outstanding work, clear pending audio/functions and prevent a late completion from generating a new reply. On shutdown/permission loss stop mic and remote tracks, hang up the correct controllable call and settle billing. Retain an explicit uncertain state where remote termination cannot be confirmed. Reconnect using a fresh authorized peer and bounded retained memory. Saved voice memory is encrypted and namespaced by account; retention, compacted notes, edits, deletion and explicit date-bounded recall are user controls.

## Functions, measurements and evidence

Direct functions include inspect_window, observe_screen, guide_user, browser_control, interact_with_image, operate_control, type_in_control, navigate_by_key, recall_voice_memory, control_task and delegate_task. Selected native navigation/chat/project actions are exposed separately. Use explicit consent for sensitive context. Delegate a complex task using the actual spoken request. Emit listening, processing, executing, speaking, interrupted and error cues as appropriate; keep session ending and task completion separate.

Historical signed previews measured 2,952 ms connect / 3,722 ms first audio for Realtime and 5,276 / 6,197 ms for GPT-Live, one sample each. A failed Realtime guidance session recorded 972 ms speech-end to first audio, 1,876 ms to tool dispatch and 23 ms to silence after interruption. Those samples are baseline observations only. Proposed release targets on a declared network/device are p95 warm barge-in ≤250 ms, warm speech-end to first audio ≤2.5 s and cold connect to first audible sample ≤8 s across at least 20 trials per engine. Report errors and unanswered trials separately. Verify guidance visually under 08. Prices computed by the checkout are estimates and must be revalidated before release.

## Tool catalog

Exact names identify the existing source contract. Schema references use Zod notation. Bind these operations through the retained adapter and permission policy; some are available only on eligible routes.

| Operation | Behavior | Validated arguments / schema | Source landmark |
| --- | --- | --- | --- |
| `inspect_window` | Inspect the focused application, window, selected tab and accessible controls, with scoped permission. | `z.object({}).strict()` | `shared/realtimeVoice.ts:37` |
| `observe_screen` | Get a fresh image of the focused authorized window when visual detail is necessary. | `z.object({}).strict()` | `shared/realtimeVoice.ts:38` |
| `guide_user` | Find and visibly mark a control. Supply a label or role. For another example in the same window, set another to true and omit the label unless the user names a specific new target. | `z.object({label:z.string().min(1).max(160).optional(),role:z.enum(['button','link','textfield']).optional(),another:z.boolean().optional(),shape:z.enum(['arrow','circle','rectangle'])}).strict().refine(a=>Boolean(a.label\|\|a.role\|\|a.another))` | `shared/realtimeVoice.ts:39` |
| `browser_control` | Use the current existing browser tab for reading, playback, history, scrolling or submitting a dictated search in an observed search field. | `z.discriminatedUnion('action',[ z.object({action:z.enum(['read','inspect','back','forward','first-video'])}).strict(), z.object({action:z.literal('video-result'),index:z.number().int().min(1).max(50)}).strict(), z.object({action:z.literal('media'),operation:z.enum(['play','pause'])}).strict(), z.object({action:z.literal('scroll'),direction:z.enum(['up','down'])}).strict(), z.object({action:z.literal('submit-search'),label:z.string().min(1).max(160),text:z.string().min(1).max(500)}).strict(), z.object({action:z.literal('window'),operation:z.enum(['new-tab','navigate']),url:z.string().url().max(2048).optional()}).strict(), ])` | `shared/realtimeVoice.ts:40` |
| `interact_with_image` | Use the observation ID of the last shared window image. Coordinates are fractions from 0 to 1 of that image. Guide only draws the requested shape. Pointer input uses the checked native window. | `z.object({ observation:z.string().uuid(),operation:z.enum(['guide','move','click','double_click','right_click','drag']),x:z.number().min(0).max(1),y:z.number().min(0).max(1), endX:z.number().min(0).max(1).optional(),endY:z.number().min(0).max(1).optional(),shape:z.enum(['arrow','circle','rectangle']).optional(), }).strict()` | `shared/realtimeVoice.ts:48` |
| `operate_control` | Use one uniquely observed control in the current window. Report the verified outcome. Use delegate_task for longer workflows. | `z.object({operation:z.enum(['click','scroll-up','scroll-down']),label:z.string().min(1).max(160)}).strict()` | `shared/realtimeVoice.ts:52` |
| `type_in_control` | Enter the user’s exact dictated text into an observed, non-secure field. This does not submit the field. | `z.object({label:z.string().min(1).max(160),text:z.string().min(1).max(2000)}).strict()` | `shared/realtimeVoice.ts:53` |
| `navigate_by_key` | Move focus or dismiss a popup in the observed window using Tab or Escape. | `z.object({shortcut:z.enum(['tab','escape'])}).strict()` | `shared/realtimeVoice.ts:54` |
| `recall_voice_memory` | Retrieve a few matching retained voice memories on an explicit request to recall a prior discussion, preference, or project. Dates are local calendar dates. | `z.object({query:z.string().trim().max(160),from:z.string().date().optional(),through:z.string().date().optional()}).strict()` | `shared/realtimeVoice.ts:55` |
| `control_task` | Pause, resume or cancel pending automation when the user asks. | `z.object({operation:z.enum(['pause','resume','cancel'])}).strict()` | `shared/realtimeVoice.ts:56` |
| `delegate_task` | Run a requested project, coding or complex computer workflow through the configured Athena executor. Uses the original spoken instruction. | `z.object({}).strict()` | `shared/realtimeVoice.ts:57` |

### Repeated guidance requests

The final working tree adds a document-scoped history of previously marked regions and independent Full Access opt-ins for structured and pixel sharing with OpenAI Realtime. Preserve the explicit defaults, named recipient and invalidation checks in 08. The revised guide_user schema accepts an optional another flag.

The supplemental signed synthetic-speech run in 17 recorded 1,510 ms from detected speech end to follow-up tool dispatch and 789 ms from dispatch to verified arrow paint. These spans exclude speech before the end-of-speech event. They are one observation, not percentiles.
