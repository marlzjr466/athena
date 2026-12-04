# GPT-Live authorization and latency verification

## Production baseline

The November 29 voice run at 13:55–13:59 UTC used the existing Chrome window and the signed app. The user supplied screenshots of five Athena-owned prompts. The audit recorded 11 prompt appearances across 28 tool receipts. Nineteen receipts completed, eight failed and one was canceled. Completed receipts include observations and do not alone prove media playback.

| Prompt visible to the user | Originating policy and UI |
| --- | --- |
| Allow routine control of this browser tab? | `CodexComputerTools` authorized a tab through its own structured grant, then called the main-process native approval sheet. |
| Allow this computer action? | `CodexCuaControls` treated the Play button as a generic click and requested another approval through the same sheet. |
| Share this context with Codex? | `CodexComputerTools.allowSharing` used its application-context key after the planner changed from browser inspection to desktop inspection. |
| Share this window with Codex? | `approvedWindowDriver` looked up a separately stored visual grant after the planner switched to screenshots. |
| Allow this action in Google Chrome? | `approvedWindowDriver.run` requested confirmation for every visual input, including a pointer move. |

The sheets originated in Electron main after the floating renderer called `handsFreeReply` over the existing IPC bridge. The screenshots did not show a Codex MCP elicitation, browser approval, or macOS prompt. The trace contains eight action approvals, one tab approval, one structured-context approval, and one window-sharing approval. Three native browser attempts rejected a stale control before input.

| Baseline measurement | Samples | p50 | p95 |
| --- | ---: | ---: | ---: |
| Complete tool receipt interval with an Athena dialog | 11 | 7.071 s | 16.151 s |
| Complete tool receipt interval without a dialog | 17 | 0.522 s | 5.896 s |

The baseline lacked a shared speech-end marker, so these are tool intervals, including failed attempts, with p95 calculated by nearest rank. The first browser inspection took 12.699 s end to end inside the tool wrapper. The browser handler itself accounted for 2.405 s of that interval. The remaining 10.294 s include approval wait and setup and cannot be separately attributed. An earlier signed Chat comparison delivered a real YouTube search in the original tab, with five native CUA calls and zero Athena dialogs. Its Playwright case took about one minute including setup.

## New execution and authorization behavior

GPT-Live client delegation supplies an event offset and ID. Athena retains the supported transcript assembly and gives the natural spoken request to the existing Codex voice thread. It uses locally resolved playback only when it already has a matching live-session, native-thread, account, model, window, tab and origin grant. Complex or ambiguous commands still reach the existing planner. [GPT-Live client delegation](https://developers.openai.com/api/docs/guides/live-delegation)

Scoped Codex voice has one temporary grant with independent control, structured context, and screenshot scopes. Browser document changes on the same origin retain the grant. Visual actions recheck the window, capture identity, selected tab, and origin before sharing an image. Pointer moves and scrolling covered by the grant use existing target verification without an additional modal. A coordinate-only click and actions with unclear or sensitive effects still require individual review. Native Codex and MCP consent continue through their existing mechanisms. Non-Codex voice engines and Chat keep their established authorization paths.

Latency records include monotonic offsets for delegation transcript assembly, local dispatch, App Server readiness, the first native tool request, authorization, target resolution, first input dispatch, a verified receipt, and completion sent back to the voice client. A dispatch timestamp can precede a guard rejecting input, so it does not by itself prove physical movement or spoken playback. The records exclude prompts, credentials, paths, screen contents and URL query strings.

## Verification status

The full suite passed 2,584 tests with 62 skips, including scope isolation, expiration, revocation, passive pointer movement, and warm playback without a second model turn. The scope panel rendered in the signed Electron binary with a disposable profile. Clearing the structured context checkbox and leaving snapshots unchecked returned exactly the control scope. This was a UI check without GPT-Live or a browser action.

The initial signed update restarted Athena from PID 31241 to 51078. Another real GPT-Live session then submitted and verified a YouTube search. The tool trace recorded one combined consent, two prompts for an unnecessary new-tab setup before that grant, and two prompts for type and submit after it. The four playback follow-ups showed no Athena prompts. Two pauses verified their effects. Numbered result selection and resume produced unverified receipts, and Athena withheld repeats rather than treating them as successful.

| Post-update voice measurement | Samples | p50 | p95 |
| --- | ---: | ---: | ---: |
| Warm planner requests, backend dispatch to first input dispatch | 4 | 6.695 s | 7.616 s |
| Cold planner request, backend dispatch to first input dispatch | 1 | 36.892 s | 36.892 s |

The cold sample took 4.517 s to connect and 5.291 s in the consent interval. Warm connection reuse measured 4–7 ms, and the first tool arrived 2.260–6.325 s into the warm requests. Transcript assembly took 350–358 ms. The recorded session used 195 seconds of GPT-Live audio. None of the live requests exercised the direct native playback shortcut, so the timing objectives for that path are unverified. The measured warm planner path missed the two-second objective. The Chat timing and baseline tool intervals have different boundaries and cannot be used to claim an end-to-end speedup.

The follow-up build prevents a planner from creating a separate tab when the user has not asked for one. For compound requests, the typed and submitted query must come from the current utterance, target the verified search field, and have both control and structured consent. The follow-up suite passed 2,586 tests with 62 skips. The installed signature verified, and Athena restarted from PID 51078 to 65166. A spoken retest is required to confirm the remaining search prompts are gone. Negotiating snapshot denial in a real task, multilingual conversation, live revocation during input, and the full desktop and project workflows also need interactive verification.

In the next live retest, the first two delegations stopped before input because Chrome was in the background and Athena could not verify the selected document. The signed helper reproduced the difference with one visible Chrome window and one selected tab. An unpinned observation lacked a committed address, and observation pinned to the same process, window, and tab found it. The final change uses this pinned local metadata check before asking for consent. A later live attempt on the preceding build reached text input through Codex without an additional action modal. The runtime returned an error during input and Athena withheld further input because the outcome was uncertain.

The final locally signed bundle restarted Athena from PID 65166 to 79081, and the installed signature verified. The regression suite passed 2,587 tests with 62 skips. The second interactive retest used 156 reported seconds of GPT-Live audio. The complete spoken search and playback sequence is pending on the final bundle.
