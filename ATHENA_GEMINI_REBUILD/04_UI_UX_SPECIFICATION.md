# UI and interaction specification

## Reference screens

These crops come from the actual working-tree React renderer in a disposable headless browser with the in-memory preview bridge, no user profile and no external requests. Native controls and paid-provider behavior require separate desktop tests. The Enhanced preview used its existing in-memory variant setting because the shipped picker hides it. The crops omit the excluded navigation.

![Empty Conversation browser preview](visuals/conversation.png)

![General preference rows](visuals/general.png)

![Notification preferences](visuals/notifications.png)

The companion image is in 09. Use these dimensions, colors and semantic states for baseline comparison. The outer desktop control window defaults to 1240 × 860 with a minimum of 960 × 680. The transparent mini panel is 330 × 390. Floating size is 80–400 px, initially 180.

## Information architecture and interactions

| Surface | Layout and actions |
| --- | --- |
| Control center | Full-height shell, 220 px rail, 48 px drag area, wordmark, nav groups, footer profile, workspace breadcrumb, readiness light, mute and DND. Page swap fades in approximately 120 ms. Scroll rail separately from page. |
| My companion | Heading and Customize action, cityscape showcase with live avatar, Say hello and visible state, adjacent floating/wander/pin switches, size slider/presets, cards for Floating, Appearance and Privacy. Expose both retained procedural variants. |
| Conversation | Project/conversation sidebar and searchable history, transcript, per-session controls and anchored composer. Keep rich paste, attach, mic, slash commands, selectable model/account/effort/mode, generation mode and stop accessible. Persist drafts across switching. |
| Transcript | Distinguish user/assistant, streamed partial, error/stopped and completed. Group tool timeline, operations and diffs. Long user messages collapse at measured overflow. Show more/less affects presentation only. File, image, source and artifact cards open bounded viewers. |
| Project context | Native directory picker, grouped conversations, queryable bounded source list with line ranges, attach source, disconnect, rename and verified removal from Athena. Branch selector watches Git state. Editor action opens the authorized workspace in VS Code. |
| General | Launch at login, start quietly, keep in tray, DND, reduced motion and battery economy. Auto-save changes and show failure feedback. |
| Appearance | Size, glow, particles, animation, render quality and UI scale. Follow OS reduced motion. The source defines a dark theme. |
| Floating & movement | Visibility, always-on-top, pin, destination positions, periodic wander/speed, monitors, retry delay, padding, idle actions, focus while working, intensity and completion animations. |
| AI | Connected accounts by provider, verify/configure/remove, model and capability catalogs, account-specific usage, media routing, search, automation permissions, background tasks, context and subagents. Show credential presence only after saving. |
| Voice | Engine and cloud consent, realtime voice/effort, GPT-Live design and previews, device selection/test, local speech configuration, hands-free activation, sensitivity, interruption, memory and budget. |
| Notifications / shortcuts | Separate approval badge, sound, DND and background outcomes. Save accelerators, report collisions and retain tray access. Focused Conversation supports hold Cmd/Ctrl+Shift+A, release to transcribe, Escape to cancel. |
| Privacy / About | Application and OS permission status, grant/revoke/settings, filesystem and app-specific grants. About reports version and platform. Browser preview identifies itself visibly. |
| Meetings | Top-level retained route with session/history, transcript, manual draft, questions, attached sources, note confirmation and export. Dedicated floating panel supports compact/safe/minimize/restore. Present mic, system audio, cloud AI and screen consent independently. |
| Floating and overlay | Hit area supports dragging and contextual actions. Mini chat shares the companion session, with its own consent scope. Status bubble, project label, working holograms and spoken reply preview obey individual switches. The automation overlay is non-interactive. |
| Public site | Separate responsive chapters with navigation rail, keyboard skip link, reduced-motion control, demos and per-platform downloads. Omit local model, Academy and imported avatar chapters; keep demos clearly illustrative. |

## Visual tokens and behavior

Use the system stack `-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif`. Base background #080c13, rail #0b1018, surface #0c121c, raised #101824, accent #77d7ed, cyan #00eaff, text #f5faff, muted #8ea6c0. Hairline borders use rgba(159,194,222,.105). Brand name uses 18 px/650 with 4 px tracking. Rail entries use 12 px text, 7 px corners and 12 × 14 px padding. Main content max width is 1540 px. Buttons use 8 px corners, 150 ms transitions. Settings controls default to 36 px height, 11 px type, 8 × 11 px padding. Settings sections use 32 px separation. Reflow rows and wrap control actions at small widths. Test at minimum size, 1440 px and both UI scale limits.

Popovers must stay reachable within the viewport, reposition on scroll and support keyboard selection, dismissal and focus return. Render notification and error states with accessible names and live status. Preserve the quiet visual system while giving keyboard focus a visible cue. The original global control override removes several focus outlines.

## Control labels by originating component

**CompanionPage** — Free to wander, Random movement, Stay here, Energy FX.

**CompanionShowcase** — Athena avatar preview, Choose your Avatar, Select active avatar, Companion settings.

**AgentActivity** — Sub-agent execution limits, Sub-agent token budget, Review findings, Result schema validation errors, Execution in progress, Operations in chronological order, Live agent progress, Line totals count only captured, verified diffs., Agent activity.

**ApplicationAutomationProgress** — Application automation.

**ArtifactCards** — Generated files, Open full size, Download, Copy image, Share or copy, Open in default app, Open, Save As, Close image viewer, Zoom out, Zoom in.

**AttachmentCards** — Edit, Rename, Copy, Zoom out, Zoom in, Download attachment, Download, Close preview, Attachments.

**ChatChoices** — Explain your choice.

**ChatMessage** — Edit message, Preparing response, Message actions, Edit and resend.

**ChatView** — Athena conversation, Toggle conversation sidebar, Dismiss VS Code notice, Conversation history, Jump to latest message, Slash command suggestions, Refresh commands, Remove generation mode, Dismiss file notice, Message Athena, Stop speaking, Stop generation, Send message.

**ComposerActions** — Composer actions, Attachments and tools.

**ConversationControls** — Coding agent permissions, Conversation model, Reasoning effort, Cursor Fast mode.

**ConversationSidebar** — Waiting for approval, Running, Queued, Task failed, Completed task unread, Paused; review before continuing, Conversation title, Saved conversations, Search conversations.

**CursorConfiguredModelSelect** — Conversation model, Cursor model settings, Search Cursor models, Cursor Auto model, Conversation model options, Cursor Fast mode.

**CursorModelSelect** — Conversation model, Search Cursor models, Conversation model options.

**GitBranchSelector** — Git error details, Search branches, Refresh branches, Local branches.

**MessageMarkdown** — Copy diagram source, Mermaid diagram, Mermaid source (diagram unavailable), Copy code, Scrollable table.

**OpenInVSCode** — Open in VS Code, Open project folder in Visual Studio Code.

**SlashCommandPicker** — Local slash command suggestions, Refresh local commands.

**UnifiedModelSelect** — Conversation model, Models from connected accounts, Search models, Clear model search.

**WorkspacePanel** — Project source browser, Close project browser, Active project, Disconnect project, Search project files and code.

**FloatingAthena** — Stop Automation.

**FloatingConversation** — Floating Athena conversation, Athena automation progress, Stop Automation, Approval required, Message Athena, Select an authorized project folder, Connect project folder, Stop speaking, Stop current task, Send message.

**MiniPanel** — Close panel.

**MeetingSettings** — Meeting AI model, Meeting settings, Microphone device, Question assistance, Response style, Session template.

**MeetingView** — Meeting window controls, Close meeting panel, Minimize meeting panel, Maximize meeting panel, New meeting title, Meeting template, Search meetings, Meeting views, Ask about this meeting, Attach source file, Cancel response, Send question.

**AISettings** — Connected Accounts, Add AI account, OpenAI connection, Status, Saved API key, masked, Confirm API key removal, Background tasks, Maximum concurrent conversation tasks.

**AntigravitySettings** — Google Antigravity Subscription · Official ACP, Antigravity CLI, Google account, Current conversation model.

**ApplicationAutomationSettings** — Automation engine, Codex connection, Voice approval mode, Allow routine control across applications?, Voice authorization timeout, Voice authorization minutes, Trusted applications for routine control, Add trusted application, Trusted application, Clear trusted applications, Active voice authorization, Computer-use runtime, Automatic local fallback, Automatic automation fallback, Automation model, Execution environment, Connect an isolated executor, Self-hosted executor, Executor status, Environment ID, Remote URL, Automatic fallback, Persist task sessions, Persist automation sessions, Automation limits and usage, Maximum steps per task, Maximum automation steps, Monthly OpenAI request budget, Monthly OpenAI automation requests, Monthly estimated-cost threshold, Monthly automation cost threshold, This month, OpenAI connection.

**AudioDeviceSettings** — Audio Devices, Microphone, Microphone device, Speaker, Speaker device, Automatic device switching, Current connection, Speech paused, Live microphone input level, Microphone input level, Test audio.

**AuthorizedApplicationsSettings** — Authorized applications, Additional application.

**AutomationPermissionsSettings** — Automation permissions, Computer use, Enable computer use, Voice-controlled automation, Allow routine browser searches, Native planning model, Dedicated browser, Browser session, Window awareness and interaction feedback, Automation animation speed, Authorized Chromium connection, Authorized Chromium port, Vision-based automation, Keyboard and mouse control, Clipboard shortcuts, Automation timeout, Floating activity indicator, Automation status, Test automation, Recent automation history, History diagnostics.

**ChatGPTSettings** — ChatGPT Subscription, Saved active account, Execution engine, Codex CLI status, Connected ChatGPT accounts, Confirm ChatGPT account, Reasoning effort, ChatGPT Subscription reasoning effort.

**ClaudeAPISettings** — Claude API, Connection status, Saved Anthropic API key, masked.

**CodexHistory** — Native Codex history.

**ContextSettings** — Automatic Continuation & Context Management.

**CopilotSettings** — GitHub Copilot Subscription, Copilot CLI status, Signed-in identity, Capabilities, Workspace and safety, GitHub OAuth Client ID.

**CursorSettings** — Cursor Subscription · Cursor CLI, Cursor CLI status, Signed-in identity, Capabilities, Workspace and safety.

**GenerationSettings** — Output & automatic continuation, Output budget per request, Maximum output continuations.

**LiveVoiceSettings** — Allow cloud voice after wake, OpenAI API connection, Speaking voice, Realtime speaking voice, Reasoning effort, Voice reasoning effort, Minimum screenshot interval, Fallback when Realtime is unavailable, Realtime fallback engine, GPT-Live speaking voice, Preview language, Full-duplex conversation, Automatic voice fallback, Conversation instructions, Voice conversation memory, Conversation retention, Voice conversation retention, Conversation history, Saved conversation, Saved voice conversation, Clear this conversation, Explicitly saved memories, Saved voice memory, Memory text, Custom Voice Designer, Adult voice profile, Voice name, Acoustic description, Create a custom voice, Saved custom voices, Library name, Usage and budget, Estimated voice usage, Athena voice budget remaining, Unconfirmed session allowance held, Current session, OpenAI account credits.

**MediaGenerationSettings** — Media generation, Provider availability, Connected account interfaces, Unavailable capabilities and setup, Routing mode, Preferred provider, Progressive previews, Progressive image previews, Default output format, Configured defaults, Fallback provider priority, Usage and billing, Automatic provider fallback, Require confirmation before paid generation, Maximum paid requests per month, Maximum cost per request, Monthly spending limit, Usage history, Local generation, Enable local generation fallback, Local runtime provider, Endpoint configuration, ComfyUI port, Connection validation, Add image or video workflow, Workflow name, Workflow operation, Required device memory (GiB), Required device memory, Workflow JSON, Custom generation endpoints, Connection, Custom media connection, Model identifier, Custom media model, Protocol, Custom media protocol.

**PermissionSettings** — Permissions, Filesystem Access, Filesystem access scope.

**ProjectAccessSettings** — Project access, Project access level.

**ProviderUsageDashboard** — OpenAI usage Admin API credential, OpenAI organization usage project.

**SettingsPage** — A familiar start, A little peace and quiet, Attention and updates, Glow intensity, Particles, Animation intensity, Comfort & performance, Render quality, Interface scale, Life on your desktop, Movement interval, Movement speed, Floating task visuals, Task animation intensity, Wander positions, Random actions, Action interval, A place to call home, Floating monitor, Selected display, Move to another display, A quick hello, Open Athena, Open Athena shortcut, Show / hide Athena, Show or hide shortcut, What Athena remembers, Your preferences, Conversation history, Push to talk, Hold ⌘ / Ctrl + Shift + A.

**SubagentSettings** — Agent execution · Sub-agents, Context safety margin (%).

**ThirdPartyInferenceSettings** — Third-Party Inference, Third-party inference profile, Default model, Third-party default model, Model capabilities, Capability model, Advanced generation, Streaming responses, Stream inference responses, Inference profile file, Default effort, Default inference effort, API parameter location, Reasoning parameter path, Value mapping, Reasoning value mapping, Thinking mode, Anthropic thinking mode, Thinking token budget, Anthropic thinking budget, Effort required, General, Inference provider, Inference protocol, Connection enabled, Enable connection, Connection, Authentication, Inference authentication, Models and generation, Security and validation.

**VoiceInteractionSettings** — Hands-free voice interaction, Hands-Free Athena, Hands-free status, Voice diagnostics, Microphone status, Input device, Voice detection sensitivity, Background noise suppression, Noise suppression level, Automatic noise calibration, Local speech recognition, Wake phrases, Conversational follow-up, Follow-up timeout, End-of-speech delay, Adaptive voice reasoning, Voice AI response timeout, Allow speech interruption, Spoken responses, Automatic spoken replies, Floating indicators, Show floating reply preview, Show active project.

**VoiceSettings** — Voice engine, Voice Engine, Voice output, Fallback engine, Enable Voice Output, Auto Speak Responses, Mute, Natural voice, Expressiveness, Speech Speed, Volume, Preview and playback, Compare generated previews, Auto-send chat dictation, Natural action responses, Enable Natural Acknowledgments, Speak Before Actions, Spoken Progress Updates, Progress Update Frequency, Completion Announcements, Allow Speech Interruption.

**WebToolsSettings** — Tools & Web Access, Local system information, Enable local system information tools, Local timezone, System information timezone, Time format, Clock display format, Internet access, Enable internet access, Search provider, Web search provider, SearXNG status, Automatic startup, Automatic search startup, Automatic current-information search, Search automatically for current information, Maximum search results, Maximum web search results, External request timeout, External search timeout, OpenAI search timeout, OpenAI API connection, OpenAI search model, Brave connection.

**HandsFreeAssistant** — Switching modes clears temporary voice history so both runs start with the same short prompt. Whisper and spoken playback stay enabled., Stop hands-free listening, Stop listening.

**PushToTalk** — Cancel voice input, Live microphone waveform, Dismiss voice notice.

## Site and desktop preview distinction

The desktop browser-preview bridge shows unavailable platform services. The public Next.js site instead contains scripted product demonstrations and optional release links. Neither surface can prove native functionality. Main chat and the independent floating panel may render similar composer controls while targeting different controllers.
