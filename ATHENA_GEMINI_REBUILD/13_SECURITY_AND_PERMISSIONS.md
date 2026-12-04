# Security and permission requirements

## Decision order

1. Admit an owned main frame on the exact expected document and surface. Use contextIsolation, sandboxed preloads, disabled Node integration and restrictive CSP. Keep startup and overlay bridges minimal. Validate structured payloads with strict schemas and size bounds.
2. Bind account, session, active turn and workspace or native target. File grants use canonical real paths, root identity and allowed operations. Media/attachments use session ownership. Native callbacks must not let a stale model turn or substituted renderer select a different executor.
3. Combine app enablement with OS capability. Preferences start off independently for microphone, screen capture, application detection, desktop automation, accessibility control, personal files and browser automation. Show app preference, actual OS state, availability, settings link and actionable failure. Revocation cancels affected work.
4. Apply per-domain policy. Filesystem modes are project-only, full-read-only and full-read-write; per-chat modes are read-only, ask, workspace-auto, advanced and full-access. A confirmed wider grant belongs to its workspace/session. Keep command execution disabled if confinement cannot be proved.
5. Ask for eligible approval using native UI and default denial. Remember only host-constructed scopes with a verified resource identity. Restrict remembered check commands by normalized executable/arguments and manifest digest. Native provider approvals still use their own advertised options. Keep external submission, credentials, destructive operations and unverified targets explicit.
6. Revalidate immediately before input or write, then verify the result. Record bounded metadata, elapsed time and status. Clear tokens in UI, redact logs, terminate owned temporary resources and surface recoverable errors.

## Data boundaries

Store credentials in distinct native vault slots scoped to product/environment/provider/account. macOS credential helper checks its parent signing requirement and accepts a bounded service namespace. Change both the namespace and designated requirement for the rebuild. Windows uses the appropriate native credential store where supported. For legacy/provider-specific adapters verify the actual Windows code path rather than extrapolating from the OpenAI store. Renderer may transiently submit a user-entered secret to a dedicated method; saved secrets must never return through IPC. Avoid production secrets in test processes.

OAuth flows verify origin, callback/state/nonce, issuer/audience/signature/subject and account continuity as applicable. Restrict bearer forwarding and validate public/private-network policy over redirects and DNS resolution. External organization billing uses a separate credential. Respect account removal and profile disablement on active requests.

Computer use has separate control, readable context and snapshot scopes, with recipient, process/window/tab/origin, expiry and cancellation. Trusted-app configuration is independent of OS permission. Sharing a screenshot is a separate disclosure from moving the pointer. Preserve native consent, manual focus and the user’s ability to stop.

On macOS distinguish Microphone, Screen Recording and Accessibility system grants from Athena switches. Use supported platform prompts/settings and report whether a signed relaunch is needed. On Windows separately verify native input, app inventory, capture exclusion and credential storage. Diagnostic fixtures contain synthetic files, windows and speech; exported logs contain no raw credential, recording, transcript, screenshot, path to a private project or token-bearing URL.

## Required adversarial and recovery fixtures

Reject an unowned renderer, wrong frame, mismatched session, disabled account, expired observation, duplicate paid submission, old file hash, cross-root symlink and ambiguous element. Revoke permission while a modal is open; the previously allowed action must not run. Tear down only the new app’s owned test processes after a failed operation. Validate the original profile and vault identifiers never participate in these tests.
