# System architecture

## Existing application

Electron main constructs services in a large composition root, registers validated IPC and owns windows, child processes, credentials, permissions, storage and provider transports. A sandboxed preload exposes named methods and unsubscribe functions. React renderers use Zustand snapshots and send commands to main. The same React entry selects control, floating, mini-panel or meeting from the surface query parameter. Splash uses a separate entry and narrow preload. An approved-window capture surface and a click-through overlay are privileged utility windows. Browser preview uses in-memory bridge implementations.

```mermaid
flowchart LR
  UI["Control center / floating / panel / meeting"] --> BR["Isolated preload"]
  BR --> IPC["Main: surface, schema and owner checks"]
  IPC --> Chat["Conversation, tools and approvals"]
  IPC --> Voice["Voice lease, memory and routing"]
  IPC --> Meeting["Meeting service"]
  Voice --> Native["App identity, AX/UIA, capture and overlay"]
  Chat --> Native
  Chat --> API["Authorized API / cloud SDK"]
  Chat --> CLI["Codex app-server / Cursor ACP / Antigravity ACP / Copilot SDK"]
  Chat --> Work["Granted files / sandbox / owned dev servers"]
  Chat --> Search["Managed SearXNG and web providers"]
  Chat --> Media["Jobs, artifacts and document worker"]
  IPC --> Repo["Private JSON stores and OS credential vault"]
  Voice --> API
  Meeting --> Repo
```

The main online chat, floating companion chat and dedicated My Athena chat currently instantiate distinct ChatControllers. Sender identity selects the service, even when channel names match. The last two currently use local-generation machinery. Preserve sender ownership and distinct floating drafts while binding the floating executor to an explicitly enabled retained account. WebRTC media moves between renderer and provider. Main negotiates, meters and authorizes tool calls. The website under `web/` is an independent Next.js project.

## Recommended rebuild

Use TypeScript end to end, React 19, Electron, Vite, Zustand, Zod and Three.js. Keep renderer stores as projections. Give each domain a constructor with explicit transport, persistence, clock, cancellation and permission dependencies. Main owns the authoritative state. Put account, model, session, project and turn identifiers in every side-effecting context. Use an event envelope with monotonically increasing per-stream revision for the new IPC protocol. Apply snapshots after reconnect before accepting stale commands.

| Boundary | Owns | Calls and constraints |
| --- | --- | --- |
| Shell and surfaces | Windows, tray, display geometry, readiness, hotkeys | Receives verified summaries. Only main opens external URLs or native dialogs. |
| Conversations | Library, draft, active run, route, checkpoint, stream | Uses provider registry and tool dispatcher. Stores display text separately from durable outcome. |
| Provider registry | Credential references, catalog, capability negotiation | Native session mapping and hosted API transports have separate adapters. |
| Tool and policy engine | Scope, receipts, authorization, budgets, replay protection | Passes typed operations to confined file/Git/terminal/browser workers. |
| Voice | Wake capture, peer, output route, lease and memory | Requests desktop operations through the same policy engine. |
| Desktop adapters | Target discovery, observation, verified input, overlay | Dedicated macOS and Windows drivers, restricted per-action contracts. |
| Meetings and media | Consented capture, transcription, generation jobs, artifacts | Worker outputs are private, bounded and accessed by opaque IDs. |
| Website | Marketing, interactive demos and release links | Has no desktop bridge, credentials or private data. |

## Coexistence contract

| Resource | Source baseline | Proposed independent value or allocation |
| --- | --- | --- |
| Checkout / product | Original Athena workspace / Athena | Sibling `Athena-Rebuild/`, product `Athena Rebuild`, package `athena-rebuild-desktop` |
| Bundle / app user model ID | `com.athena.companion` | `com.athena.rebuild.desktop`; use the same distinct base for signing, notifications, launch-at-login and Windows uninstall identity |
| Profile / stores | Electron userData, profile-specific development roots | Resolve `appData/Athena Rebuild/{production,development,test-ID}` before constructing any service. New keys, file stores, caches and logs beneath it. |
| Vault | Source service names under `com.athena.companion.*` | `com.athena.rebuild.desktop.<environment>.<provider>` plus account slot; separate native CLI profiles where supported |
| IPC, protocol, sessions | `athena:*`, `athena://`, owned windows | `athena-rebuild:*`, `athena-rebuild://`, own persistent browser partition, instance lock and overlay |
| Ports | Renderer dev URL, native auth callback, search and project servers | Proposed renderer 43171 with strict bind, website 43172. Callback, search and owned debug servers bind loopback port 0 when supported. Explicit URLs for fixed-port user projects. |
| Helpers | Search, OCR/AX, terminal/browser/document workers | Distinct binary names, temp prefixes, sockets, parent PID, session handles and shutdown tracking |
| Hotkeys | Cmd/Ctrl+Shift+Space and Cmd/Ctrl+Shift+H | Start with unbound or user-configured global shortcuts if occupied. Preserve focused push-to-talk. |
| Output | out, out-dev and release under original tree | Own out/dev, out/prod and release directory under sibling; distinct installer filenames, signing identity selection and install path |

Use new-app-specific provider login and native account binding. A provider CLI may expose a user-global signed-in identity. Discover it read-only. If it cannot isolate a mutating login/logout, present the limitation and use a supported independently scoped profile or explicit provider-side sign-in. Never rewrite another app’s shared CLI state. Verify distinct service handles before stopping or restarting any process.
