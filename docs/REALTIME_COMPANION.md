# Floating Athena Realtime integration

## Behavior specification

Reference revision [af7465f](https://github.com/EricTechPro/jarvis/tree/af7465f849d64f9bfffef4519e50ca0d4670e23e). The sidecar's live.mjs translates Gemini audio chunks, captions, tool calls, cancellation IDs and resumption handles into application events. livecall.mjs owns the call and clears playback on cut-in. Native livemic.swift converts the microphone to 16 kHz PCM. Playback consumes 24 kHz audio. tools.mjs requests a fresh native UI inspection or screenshot and rechecks window identity and bounds before input. draw.mjs resolves targets against observed controls and OCR, then validates the marks to paint. The sidecar watches for stale ink. The macOS helper uses native accessibility and the Windows capture helper uses window and display APIs with pixel conversion. secondbrain.mjs resolves a user-selected directory and limits the rules attached to a session.

The reference's AGPL-3.0 license and THIRD_PARTY_NOTICES identify separate terms for the agent framework, Tauri, the Node runtime, bundled fonts, and optional native speech dependencies. Athena uses its own implementations and existing dependencies. No Jarvis source, binaries, models, or artwork are included.

## Implementation and acceptance

1. Negotiate OpenAI WebRTC in Electron main using the existing Keychain credential and single voice lease. Use the multipart calls endpoint and its SDP answer. Keep local wake recognition, microphone replacement, output routing, and encrypted voice history. Confirm a real connection and audible response before declaring voice acceptance.
2. Configure Realtime semantic VAD and native functions. Use completed calls with validated arguments, preserve call IDs and return results before requesting more speech. Bind actions to the actual user turn. Verify interruption, cancellation, stale-call and duplicate-call behavior independently.
3. Reuse Athena's desktop observations, capability policy, scoped authorization, task executor and click-through overlay. Sharing structured UI data and sharing images require explicit recipient-specific permission. Bind visual guidance to a freshly observed target. Verify alignment and focus on the signed desktop app.
4. Use model-specific token receipts in the shared voice ledger. Keep GPT-Live voice designs and its time-based billing. Time real speech, function dispatch and playback independently. Production acceptance requires the existing Chrome window, a real authorized workspace, a consenting speaker and API access. Record actual observations separately from fixtures.

Protocol references: [model and pricing](https://developers.openai.com/api/docs/models/gpt-realtime-2.1), [WebRTC calls](https://developers.openai.com/api/docs/guides/realtime-webrtc), [conversation events](https://developers.openai.com/api/docs/guides/realtime-conversations).

## Production observations on this Mac

Both rows used the signed app's Voice page, the English preview, and the same selected USB output. Times start when the preview starts. The first-audio detector measures non-silent playout on the active audio track. One sample per engine cannot establish a general latency improvement.

| Engine | Connection | First audio | Estimated charge |
| --- | ---: | ---: | ---: |
| GPT-Realtime 2.1 | 2,952 ms | 3,722 ms | $0.005408 from the token receipt |
| GPT-Live 1.1 | 5,276 ms | 6,197 ms | $0.0125 for the ledger's 15 seconds |

A second test used the packaged floating renderer, a temporary conversation profile, local Whisper and recorded synthetic speech. Realtime called the navigation and conversation-creation functions and the selected conversation changed exactly once. The last native call took 102 ms, the session recorded zero delegations, and the token estimate was $0.0320864. The equivalent GPT-Live run connected and timed out waiting for a new conversation. No comparable end-to-end task time is available from that run.

The operator's screen-guidance attempt initially ended in a focus error. The Privacy page in the running production profile reported Screen Capture and Accessibility allowed. A separate Playwright-launched process reported screen capture unavailable. The local window chooser handles an unrecognized foreground application. Its decision is bound to the chosen process, window, selected tab, origin and sharing scopes. The macOS permission panel opens without activating the main window. Before returning any controls or pixels, the main process rechecks the chosen target.

The production session associated with the reported denial recorded 972 ms from speech end to first audio, 1,876 ms from speech end to tool dispatch and 23 ms to silence on interruption. These are the last observed values per metric in a multi-turn session. They describe a failed guidance session and cannot establish successful task latency.

On the next production run the operator confirmed that Chrome stayed in front and the first pointer appeared. Asking for another button highlighted the same one. The original selector used the first match on every call. The revised selector checks newly observed controls against previously painted regions in the same voice session, window, tab and document. A different-target request reports exhaustion once all matching visible controls have been shown.

The signed macOS app subsequently completed both turns over a single real GPT-Realtime connection, using synthetic microphone audio and two controls in Chrome. The first arrow landed at (321.5, 501.5) on “Harbor lantern.” After “Point to another button,” the second landed at (326, 592.5) on “Harbor beacon.” The click-through overlay was visible, Chrome retained focus, and zero Athena authorization dialogs appeared. On that follow-up the Realtime speech-end event preceded tool dispatch by 1,510 ms, and dispatch preceded the verified paint receipt by 789 ms. Neither measurement includes time before the provider detected speech end.

Full Access supports standing choices for structured controls and window images sent to OpenAI Realtime. Both are independently configurable under Automation settings. On a matching request the main process checks the live target and grants the chosen scopes without opening the authorization panel. Native permissions, blocked applications, capture settings and sensitive-action confirmation still apply. Users can continue using the interactive scoped authorization modes.

| Requested acceptance workflow | Evidence and limits |
| --- | --- |
| A. Screen awareness | The operator confirmed Chrome focus and a visible pointer. Signed tests verified controls on the foreground page. The Playwright-launched app lacked the OS screenshot capability in the image test. |
| B. Continuous YouTube control | The signed foreground native-search test searched the public YouTube site for relaxing piano music, found 42 visible video results and requested zero dialogs. This test used a recognized instruction and the browser service. The continuous spoken playback, pause, resume and navigation sequence remains unverified. |
| C. Editor and sample project | Project creation, authorized directory selection and opening the editor use existing project services. Initializing a project uses the configured executor. This complete spoken workflow has not been demonstrated. |
| D. Visual guidance | The signed two-turn Chrome test verified distinct painted arrow positions, the corresponding control labels, retained focus and zero consent dialogs. Regression tests cover exhaustion, cancellation and fresh sessions. Circle placement from a real provider-supplied image still needs visual acceptance. |
| E. Athena self-control | A spoken synthetic wake request created and selected a new chat in the signed renderer. Model selection, dictation and submission were not verified together in that run. |
| F. Interruption | The running app recorded interruption latency. Regression cases cover obsolete proposals, pending results and emergency stop. A live correction of an in-flight multi-step job remains unverified. |
| G. Permissions | Tests cover separate scopes, expiry, revocation, stale selections and consent taking focus. Granting access to a generated window exercised the real Electron consent UI. |
| H. Performance | Paid previews supplied a comparable startup measurement. A separate warm-session experiment timed out waiting for the conversational action with both providers. It produced no successful warm-task comparison. |

## Capability boundaries

Native actions cover supported application identities, accessible controls, authorized window images, and the existing Athena conversation and project services. Generic clicks whose consequences cannot be established locally still require explicit approval. Guidance supports arrows, circles and rectangles. Arbitrary freehand drawing, arbitrary key sequences, a universal desktop driver and a voice-only replacement for secure consent dialogs are outside the verified implementation. Codex delegation has a separate destination-specific data grant. Windows uses the existing UI Automation and pointer adapters and needs an interactive Windows acceptance run.
