# Dependencies and environment

The following versions are from the source manifests and lockfiles. They are reproducibility evidence for this checkout. Before upgrading a runtime, record the proposed change and repeat affected phase gates. Keep vendor CLIs independently installed and use only capabilities advertised by the signed-in CLI/API.

## Local build and installation

1. In the independent repository initialize a TypeScript strict Electron project with main/preload/renderer outputs, a private package, new identity and lockfile. Recreate the listed dependency set, omitting the entries in 19. Run `npm ci` once the new lockfile is committed. The audit host used Node 22.23.2 and npm 10.9.8.
2. Install platform build tooling. On macOS use Xcode command-line tools/Swift and a signing identity suitable for the new bundle and native helpers. On Windows use a Windows x64 build host, native module tooling where needed, PowerShell and NSIS packaging. Keep CLI auth and signing secrets outside version control.
3. Recreate scripts with the source responsibilities below. `npm run dev` prepares dev-only outputs/native resources and starts electron-vite. `npm run typecheck` is tsc --noEmit. `npm test` runs Vitest/jsdom. `npm run build` prepares OCR/AX and VAD assets, typechecks, then bundles main/preload/renderer. `npm run test:desktop` builds and runs Playwright Electron. Verify output isolation separately.
4. For the managed search worker, prepare per-target pinned Python 3.12.16, SearXNG revision c6ee3e9fd and the dependency lock. Verify source/binary hashes and notices, use a loopback-only authenticated launcher and validate its packaged health. Supported artifact targets in the lock are darwin-arm64, darwin-x64 and win32-x64.
5. Add the native OCR/AX binaries, limited voice-service resources, platform audio enumeration, worklet/ONNX VAD assets and bundled search runtime to the new app. Copilot native packages need unpacking outside ASAR. Optional Whisper CLI and Chatterbox are speech components. Respect voice-reference licensing and obtain independent authorization for any production voice asset.
6. Provide `npm run package`, `npm run dist:mac` (DMG/ZIP), `npm run dist:win` (NSIS x64) and a separate website build. Reproduce the original split of development and production outputs, with the new app’s paths. Do not run source signing, preparation or package scripts against the old checkout. Test packaged binaries on the target host.

## Environment templates

These names are examples for the **new project**. Provide matching configuration code and clear defaults. The original variables and their source locations appear below. Obtain runtime user credentials through the supported connection UI/native CLI.

```dotenv
ATHENA_REBUILD_DEV_PORT=43171
ATHENA_REBUILD_WEB_PORT=43172
ATHENA_REBUILD_PROFILE=development
ATHENA_REBUILD_SPLASH_DURATION_SECONDS=6
ATHENA_REBUILD_TEST_DATA=
ATHENA_REBUILD_MACOS_SIGN_IDENTITY=
NEXT_PUBLIC_ATHENA_REBUILD_MACOS_DOWNLOAD_URL=
NEXT_PUBLIC_ATHENA_REBUILD_WINDOWS_DOWNLOAD_URL=
```

Use empty release URLs for unavailable installers. Publish only nonsecret product/version/size/architecture/minimum-OS metadata to the website. Inject signing/notarization material from a protected release environment. Key-based and cloud-identity credentials belong to their respective secure runtimes; never make them NEXT_PUBLIC variables.

## Source dependencies and pinned versions

### Desktop

| Package | Declared | Locked | Manifest group |
| --- | --- | --- | --- |
| @aws-sdk/client-bedrock | ^3.1172.0 | 3.1172.0 | dependencies |
| @aws-sdk/client-bedrock-runtime | ^3.1172.0 | 3.1172.0 | dependencies |
| @azure/ai-projects | ^2.11.0 | 2.11.0 | dependencies |
| @azure/identity | ^4.14.1 | 4.14.1 | dependencies |
| @github/copilot-sdk | 1.0.28 | 1.0.28 | dependencies |
| @google/genai | ^3.6.1 | 3.6.1 | dependencies |
| @napi-rs/canvas | ^1.0.10 | 1.0.10 | dependencies |
| @napi-rs/keyring | ^2.1.0 | 2.1.0 | dependencies |
| @react-three/drei | ^10.7.6 | 10.7.9 | dependencies |
| @react-three/fiber | ^9.3.0 | 9.8.1 | dependencies |
| @ricky0123/vad-web | ^0.0.30 | 0.0.30 | dependencies |
| framer-motion | ^12.23.24 | 12.43.0 | dependencies |
| ignore | ^7.0.12 | 7.0.12 | dependencies |
| jszip | ^3.10.2 | 3.10.2 | dependencies |
| lucide-react | ^0.468.0 | 0.468.0 | dependencies |
| mammoth | ^1.13.0 | 1.13.0 | dependencies |
| mermaid | ^12.1.0 | 12.1.0 | dependencies |
| onnxruntime-web | ^1.22.0 | 1.22.0 | dependencies |
| openai | ^7.30.0 | 7.30.0 | dependencies |
| pdfjs-dist | ^6.4.299 | 6.4.299 | dependencies |
| playwright-core | 1.63.0 | 1.63.0 | dependencies |
| react | ^19.2.0 | 19.3.0 | dependencies |
| react-dom | ^19.2.0 | 19.3.0 | dependencies |
| react-markdown | ^10.1.0 | 10.1.0 | dependencies |
| rehype-highlight | ^7.0.2 | 7.0.2 | dependencies |
| remark-gfm | ^4.0.1 | 4.0.1 | dependencies |
| three | ^0.180.0 | 0.180.0 | dependencies |
| typescript | ^5.9.3 | 5.9.3 | dependencies |
| undici | ^6.29.1 | 6.29.1 | dependencies |
| zod | ^4.1.12 | 4.6.5 | dependencies |
| zustand | ^5.0.8 | 5.0.15 | dependencies |
| @electron/osx-sign | ^1.3.3 | 1.3.3 | devDependencies |
| @playwright/test | ^1.56.0 | 1.63.0 | devDependencies |
| @tailwindcss/vite | ^4.1.14 | 4.3.3 | devDependencies |
| @testing-library/jest-dom | ^6.9.1 | 6.9.1 | devDependencies |
| @testing-library/react | ^16.3.0 | 16.3.3 | devDependencies |
| @types/node | ^22.18.10 | 22.20.5 | devDependencies |
| @types/react | ^19.2.2 | 19.3.0 | devDependencies |
| @types/react-dom | ^19.2.2 | 19.3.0 | devDependencies |
| @types/three | ^0.180.0 | 0.180.0 | devDependencies |
| @vitejs/plugin-react | ^5.0.4 | 5.2.0 | devDependencies |
| electron | ^44.6.0 | 44.6.0 | devDependencies |
| electron-builder | ^26.15.3 | 26.15.3 | devDependencies |
| electron-vite | ^4.0.1 | 4.0.1 | devDependencies |
| jsdom | ^27.0.1 | 27.4.0 | devDependencies |
| tailwindcss | ^4.1.14 | 4.3.3 | devDependencies |
| vite | ^7.1.10 | 7.3.7 | devDependencies |
| vitest | ^5.0.3 | 5.0.3 | devDependencies |

### Public website

| Package | Declared | Locked | Manifest group |
| --- | --- | --- | --- |
| next | ^16.0.0 | 16.4.5 | dependencies |
| react | 19.3.0 | 19.3.0 | dependencies |
| react-dom | 19.3.0 | 19.3.0 | dependencies |
| three | 0.180.0 | 0.180.0 | dependencies |
| @react-three/fiber | 9.8.1 | 9.8.1 | dependencies |
| @react-three/drei | 10.7.9 | 10.7.9 | dependencies |
| gsap | ^3.14.2 | 3.15.1 | dependencies |
| lenis | ^1.3.27 | 1.3.27 | dependencies |
| lucide-react | 0.468.0 | 0.468.0 | dependencies |
| typescript | ^5.9.3 | 5.9.3 | devDependencies |
| @types/node | ^22.18.10 | 22.20.5 | devDependencies |
| @types/react | ^19.2.2 | 19.3.0 | devDependencies |
| @types/react-dom | ^19.2.2 | 19.3.0 | devDependencies |
| @types/three | 0.180.0 | 0.180.0 | devDependencies |
| tailwindcss | 4.3.3 | 4.3.3 | devDependencies |
| @tailwindcss/postcss | 4.3.3 | 4.3.3 | devDependencies |
| @playwright/test | 1.63.0 | 1.63.0 | devDependencies |

## Source environment inventory

Names only. Public site variables are compile-time display metadata. Platform/home/temp variables are host discovery inputs and must not be reassigned in the user environment. Signing entries are optional until release. Test-data and browser/development overrides apply only to isolated development or test builds.

| Variable | Reader(s), selected |
| --- | --- |
| APPLE_API_ISSUER | `scripts/sign-local-mac.mjs` |
| APPLE_API_KEY | `scripts/sign-local-mac.mjs` |
| APPLE_API_KEY_ID | `scripts/sign-local-mac.mjs` |
| APPLE_APP_SPECIFIC_PASSWORD | `scripts/sign-local-mac.mjs` |
| APPLE_ID | `scripts/sign-local-mac.mjs` |
| APPLE_KEYCHAIN | `scripts/sign-local-mac.mjs` |
| APPLE_KEYCHAIN_PROFILE | `scripts/sign-local-mac.mjs` |
| APPLE_TEAM_ID | `scripts/sign-local-mac.mjs` |
| ATHENA_BROWSER_PROFILE | `electron/main/ai/browserWorker.ts` |
| ATHENA_MACOS_SIGN_IDENTITY | `scripts/sign-local-mac.mjs` |
| ATHENA_SPLASH_DURATION_SECONDS | `electron/main/main.ts` |
| ATHENA_TEST_DATA | `electron/main/main.ts` |
| CODEX_HOME | `electron/main/ai/codexCLIService.ts` |
| ELECTRON_RENDERER_URL | `electron/main/startupSplash.ts`, `electron/main/windowManager.ts` |
| HOME | `electron/main/ai/copilotService.ts` |
| JAVA_HOME | `electron/main/ai/agentCommands.ts` |
| LANG | `electron/main/ai/cursorACP.ts` |
| LOCALAPPDATA | `electron/main/ai/cursorACP.ts` |
| NEXT_PUBLIC_ATHENA_MACOS_ARCHITECTURE | `web/src/features/downloads/config.ts` |
| NEXT_PUBLIC_ATHENA_MACOS_DOWNLOAD_URL | `web/src/features/downloads/config.ts` |
| NEXT_PUBLIC_ATHENA_MACOS_FILE_SIZE | `web/src/features/downloads/config.ts` |
| NEXT_PUBLIC_ATHENA_MACOS_MINIMUM_OS | `web/src/features/downloads/config.ts` |
| NEXT_PUBLIC_ATHENA_MACOS_VERSION | `web/src/features/downloads/config.ts` |
| NEXT_PUBLIC_ATHENA_REPOSITORY_URL | `web/src/features/downloads/config.ts` |
| NEXT_PUBLIC_ATHENA_WINDOWS_ARCHITECTURE | `web/src/features/downloads/config.ts` |
| NEXT_PUBLIC_ATHENA_WINDOWS_DOWNLOAD_URL | `web/src/features/downloads/config.ts` |
| NEXT_PUBLIC_ATHENA_WINDOWS_FILE_SIZE | `web/src/features/downloads/config.ts` |
| NEXT_PUBLIC_ATHENA_WINDOWS_MINIMUM_OS | `web/src/features/downloads/config.ts` |
| NEXT_PUBLIC_ATHENA_WINDOWS_VERSION | `web/src/features/downloads/config.ts` |
| NODE_ENV | `electron/main/ai/realtimeTools.ts`, `electron/main/ipcHandlers.ts` |
| PATH | `electron/main/ai/agentCommands.ts`, `electron/main/ai/codexCLIService.ts`, `electron/main/ai/cursorACP.ts`, `electron/main/ai/projectGitService.ts` |
| PLAYWRIGHT_BASE_URL | `web/playwright.config.ts` |
| SYSTEMROOT | `electron/main/ai/searxngRuntime.ts` |
| TEMP | `electron/main/ai/projectGitService.ts` |
| TMP | `electron/main/ai/projectGitService.ts` |
| USERPROFILE | `electron/main/ai/copilotService.ts` |
| WINDIR | `electron/main/ai/projectGitService.ts`, `electron/main/ai/searxngRuntime.ts` |

### Search service pin

```json
{
  "revision": "searxng-c6ee3e9fd-python3.12.16-v1",
  "searxngCommit": "c6ee3e9fd0235004a694e63720efc869bb1e3594",
  "sourceSha256": "2b53c65c9337cbc2902bb359c4d27f2a2badb5974aeac72eef77d9ccad9606b3",
  "pythonRelease": "20261110",
  "pythonVersion": "3.12.16",
  "targets": {
    "darwin-arm64": { "triple": "aarch64-apple-darwin", "sha256": "2f11b8aa3726bdbd87dd9eb76568412faddf4f47e26913fa45d6a2e424972acd" },
    "darwin-x64": { "triple": "x86_64-apple-darwin", "sha256": "b78a4c479f1964ec484880bee567568266f68da102269fb93a05fe8716b45f91" },
    "win32-x64": { "triple": "x86_64-pc-windows-msvc", "sha256": "355ee61b8207b91574491b1c6dc9b0ebb4408fc56bfafe498f3ef439314b52dc" }
  }
}
```

Pinned Python dependencies for this service:

```text
annotated-doc==0.0.7
annotated-types==0.8.0
babel==2.18.0
blinker==1.9.0
certifi==2026.10.23
cffi==2.1.1
click==8.5.1
curl_cffi==0.17.0
Flask==3.1.3
flask-babel==4.0.0
isodate==0.7.2
itsdangerous==2.2.0
Jinja2==3.1.6
lxml==6.1.3
markdown-it-py==4.3.0
MarkupSafe==3.0.4
mdurl==0.1.2
msgspec==0.22.0
pycparser==3.12
pydantic==2.14.4
pydantic_core==2.50.5
Pygments==2.21.0
python-dateutil==3.0.0
pytz==2026.6
PyYAML==6.0.3
rich==15.0.0
shellingham==1.5.4
six==1.17.0
typer==0.29.1
typing-inspection==0.4.5
typing_extensions==4.16.0
tzdata==2026.6
valkey==6.1.1
waitress==3.0.2
Werkzeug==3.1.9
whitenoise==6.12.0
```

## Additional test switches and service inputs

The following identifier inventory is derived from first-party test source. These names cover test fixtures, switches and service inputs, including cases for excluded features in the original suite. Consult the owning test before treating a name as a shell environment variable. Carry forward only those required by a retained test. Keep any live flag unset in the deterministic suite.

`ATHENA_ANTIGRAVITY_LIVE_TEST`, `ATHENA_ANTIGRAVITY_TEST_BINARY`, `ATHENA_AUDIO_APP`, `ATHENA_AUDIO_HEADSET`, `ATHENA_AUDIO_HOTPLUG`, `ATHENA_AUDIO_LIVE`, `ATHENA_AUDIO_WAKE`, `ATHENA_AUTHORIZED_APPS_BINARY`, `ATHENA_AUTOMATION_LOCAL_DEV`, `ATHENA_BACKGROUND_SEARCH_E2E`, `ATHENA_CAPTURE_PERMISSION_REQUEST`, `ATHENA_CHATTERBOX_LIVE_TEST`, `ATHENA_CODEGEN_PROJECT`, `ATHENA_CODEGEN_VERIFY_ONLY`, `ATHENA_CODEX_ACCESS_LIVE`, `ATHENA_CODEX_ATTACHMENTS_LIVE`, `ATHENA_CODEX_COMPUTER_CHAT_E2E`, `ATHENA_CODEX_COMPUTER_LIVE`, `ATHENA_CODEX_HISTORY_CHAT_THREAD`, `ATHENA_CODEX_HISTORY_VOICE_CWD`, `ATHENA_CODEX_LIVE_TEST`, `ATHENA_CODEX_MODEL_RESUME_E2E`, `ATHENA_CODEX_MODEL_RESUME_LIVE`, `ATHENA_CODEX_STARTUP_BINARY`, `ATHENA_CODEX_STARTUP_LIVE`, `ATHENA_CODEX_STARTUP_LOCAL_MODEL`, `ATHENA_CODEX_VISIBLE_CHAT_E2E`, `ATHENA_CODEX_VOICE_LIVE`, `ATHENA_CODING_LEGACY_BASELINE`, `ATHENA_CODING_SUBSCRIPTION_TEST`, `ATHENA_COMMAND_VERIFIED`, `ATHENA_COPILOT_LOGIN_TEST`, `ATHENA_CUA_CHAT_LIVE`, `ATHENA_CUA_CHAT_STEPS`, `ATHENA_CURSOR_ACCEPTANCE_DIR`, `ATHENA_CURSOR_ACCEPTANCE_MODEL`, `ATHENA_CURSOR_ACTIVITY_LIVE_TEST`, `ATHENA_CURSOR_CHAT_LIVE_TEST`, `ATHENA_CURSOR_COMMAND_LIVE_TEST`, `ATHENA_CURSOR_DIFF_LIVE_TEST`, `ATHENA_CURSOR_IMAGE_LIVE_TEST`, `ATHENA_CURSOR_MODEL_LIVE_TEST`, `ATHENA_CURSOR_RESTORE_FIXTURE`, `ATHENA_CURSOR_STATUS_LIVE_TEST`, `ATHENA_CURSOR_TEST_BINARY`, `ATHENA_DESKTOP_LIVE`, `ATHENA_EVAL_JSON`, `ATHENA_FORMAT_CHECK_ROOT`, `ATHENA_GIT_REVIEW_ROOT`, `ATHENA_GUIDE_ROLE_ONLY`, `ATHENA_INFERENCE_ACCOUNT`, `ATHENA_INFERENCE_BINARY`, `ATHENA_INFERENCE_MODEL`, `ATHENA_INFERENCE_PROFILE_FILE`, `ATHENA_LIVE_GIT_IDENTITY`, `ATHENA_LIVE_PLAYWRIGHT_YOUTUBE`, `ATHENA_LIVE_SLASH_MODE`, `ATHENA_LIVE_SLASH_PROBE`, `ATHENA_MBM_ROOT`, `ATHENA_MEMORY_BINARY`, `ATHENA_MEMORY_PROFILE`, `ATHENA_MICROPHONE_LIVE`, `ATHENA_MIC_DISCOVERY_LIVE`, `ATHENA_MODEL_OK`, `ATHENA_NATIVE_CODEX_DEV`, `ATHENA_NATIVE_CODEX_E2E`, `ATHENA_NATIVE_SEARCH_E2E`, `ATHENA_OPENAI_COMPUTER_TEST`, `ATHENA_OPENAI_ENV_TEST`, `ATHENA_PACKAGED_TEST`, `ATHENA_PAID_CHAT_CREATION`, `ATHENA_PAID_GPT_LIVE_CUA`, `ATHENA_PAID_SCREEN_GUIDANCE`, `ATHENA_PAID_VOICE_INTERRUPT_TEST`, `ATHENA_PAID_VOICE_MEMORY_TEST`, `ATHENA_PAID_VOICE_STATUS_TEST`, `ATHENA_PIP_INDEX_TEST`, `ATHENA_PROJECT_EXPECT_FAILURE`, `ATHENA_PROJECT_ROOT`, `ATHENA_PROJECT_TEST_PATH`, `ATHENA_PUBLIC_YOUTUBE_CODEX_E2E`, `ATHENA_PUBLIC_YOUTUBE_SEARCH_E2E`, `ATHENA_RELIABILITY_PROJECT`, `ATHENA_REPLAY_SANDBOX_TEST`, `ATHENA_SANDBOX_TEST`, `ATHENA_SANDBOX_VERIFIED`, `ATHENA_SEARCH_TEST_BUNDLE`, `ATHENA_SEARXNG_LIVE`, `ATHENA_SPLASH_DURATION_SECONDS`, `ATHENA_SYSTEM_VOICE_LIVE_TEST`, `ATHENA_TEST_DATA`, `ATHENA_VOICE_BROWSER_LIVE`, `ATHENA_VOICE_EDITOR_LIVE`, `ATHENA_VOICE_PLANNER_LIVE`, `ATHENA_VOICE_TEST_BINARY`, `ATHENA_VOICE_WORKFLOW_WARM`, `ATHENA_VSCODE_LIVE`, `ATHENA_WHISPER_MODEL`, `ATHENA_WINDOW_HELPER`, `ATHENA_WINDOW_HIT_TEST`, `ATHENA_WINDOW_LIVE`, `CODEX_HOME`

## Build baseline

An isolated macOS production build of the final frozen working tree completed, including Swift helpers, typecheck, main, preload and renderer. Rollup flagged chunks over 500 kB; the main renderer index was approximately 1.72 MB and the Three.js chunk 1.11 MB before transfer compression. Benchmark cold paint and retained dependencies after the VRM omission. Signing, notarization and Windows packaging were not executed in this audit.
