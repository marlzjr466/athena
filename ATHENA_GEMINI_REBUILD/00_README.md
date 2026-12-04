# Athena rebuild handover

**Start with the [Gemini implementation prompt](MASTER_PROMPT.md).** Give Gemini a copy of this entire directory inside a new, empty project. The numbered documents define the product and the acceptance gates. File and line references identify the audit evidence. The new implementation can be built using this package alone.

The baseline is the local working tree on branch `main` at `4e5403e`, including tracked edits and untracked source present during the November 29–30, 2026 Manila audit. Athena is a desktop companion, conversation and coding workbench with provider-native agents, speech, scoped computer control, media creation and meetings. The separate public showcase is a release surface.

**Audit result.** 126 capability families, 118 included and 8 explicitly excluded. 39 verified within the stated evidence scope, 68 implemented but unverified, 7 partial, 1 requiring improvement and 3 planned or requested without an implementation. There are 23 Markdown documents. A family is one independently testable user or system outcome. Subcommands, controls, protocol messages and individual test assertions are catalogued under their owning family. Historical wider suite results are explicitly identified. A passing component fixture does not qualify an external account or a physical device.

## Reading order

| Order | What to establish |
| --- | --- |
| 1 | Read 01, 02, 18 and 19 together. Agree on the scope, baseline status and what constitutes evidence. |
| 2 | Read 03 and 11–14. Reserve the new identity and profile before booting Electron. |
| 3 | Read 04–10 with the included screenshots. Trace one normal path and one failure path in each subsystem. |
| 4 | Read 15–17, 20 and 21. Run the phase 0 isolation gate. Then follow MASTER_PROMPT in the separate project. |

## Prerequisites and first launch

Use a clean sibling directory, a supported Node 22 toolchain, npm, Git and a native build host for each release platform. A genuine voice acceptance run requires a supported OpenAI API project, cloud voice consent, microphone and speaker. A real provider test requires the corresponding user-authorized account. Prepare a disposable project and an application window owned by the test operator for automation. Development can start without credentials.

Copy these documents into the new project's `specs/` directory. Create its own Git repository and a new product identity following 03. Implement the first desktop slice and run it in its own test profile. Use 21 as the persistent checkpoint. Run the coexistence test before enrolling any account. Keep this audit package as the frozen baseline.

## Index

- [01 PRODUCT REQUIREMENTS](01_PRODUCT_REQUIREMENTS.md)
- [02 FEATURE INVENTORY](02_FEATURE_INVENTORY.md)
- [03 SYSTEM ARCHITECTURE](03_SYSTEM_ARCHITECTURE.md)
- [04 UI UX SPECIFICATION](04_UI_UX_SPECIFICATION.md)
- [05 AI PROVIDER INTEGRATIONS](05_AI_PROVIDER_INTEGRATIONS.md)
- [06 AGENT ENGINE SPECIFICATION](06_AGENT_ENGINE_SPECIFICATION.md)
- [07 REALTIME VOICE SPECIFICATION](07_REALTIME_VOICE_SPECIFICATION.md)
- [08 DESKTOP AUTOMATION SPECIFICATION](08_DESKTOP_AUTOMATION_SPECIFICATION.md)
- [09 JARVIS AVATAR SPECIFICATION](09_JARVIS_AVATAR_SPECIFICATION.md)
- [10 WEB AND GENERATION TOOLS](10_WEB_AND_GENERATION_TOOLS.md)
- [11 DATABASE AND STORAGE](11_DATABASE_AND_STORAGE.md)
- [12 API AND IPC CONTRACTS](12_API_AND_IPC_CONTRACTS.md)
- [13 SECURITY AND PERMISSIONS](13_SECURITY_AND_PERMISSIONS.md)
- [14 DEPENDENCIES AND ENVIRONMENT](14_DEPENDENCIES_AND_ENVIRONMENT.md)
- [15 TESTING AND ACCEPTANCE CRITERIA](15_TESTING_AND_ACCEPTANCE_CRITERIA.md)
- [16 IMPLEMENTATION ROADMAP](16_IMPLEMENTATION_ROADMAP.md)
- [17 KNOWN ISSUES AND IMPROVEMENTS](17_KNOWN_ISSUES_AND_IMPROVEMENTS.md)
- [18 FEATURE PARITY MATRIX](18_FEATURE_PARITY_MATRIX.md)
- [19 EXCLUDED FEATURES](19_EXCLUDED_FEATURES.md)
- [20 SOURCE REFERENCE MAP](20_SOURCE_REFERENCE_MAP.md)
- [21 PROJECT STATUS](21_PROJECT_STATUS.md)
- [MASTER PROMPT](MASTER_PROMPT.md)

## Evidence scope

Final source capture: **2026-11-30 00:23:28 Asia/Manila**, 1183 nonignored source/evidence/assets and 146 changed/new files relative to HEAD. See 20 for the manifest, fingerprint and excluded inspection areas. Both the scoped tests and production build ran in a disposable copy. Visual evidence is from the working-tree React preview. We did not launch the original desktop app, access its vault or run paid accounts/OS automation.

## Gemini development configuration

Choose Gemini Neon or Carbon from the authorized development tool’s live catalog. Prefer high reasoning for architecture, policy, concurrency and difficult test failures when the selected model advertises that setting. Use normal effort for routine UI changes. Give the developer agent a single new working directory, repo-scoped file/terminal access, Git, Node 22, native toolchains and a disposable test profile. Use ask-before-changes for privileges outside that root, account sign-in, screen sharing or paid integration tests. Start with phase 0 and use small verifiable checkpoints. Add genuine test accounts and physical device access only for the specific gated tests. This configuration applies to Gemini as developer; it does not choose the product’s runtime model.
