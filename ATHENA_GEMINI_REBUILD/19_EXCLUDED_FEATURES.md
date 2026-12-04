# Exclusions and shared dependencies

Apply this boundary to code, navigation, preloads, defaults, stored fields, prompts, assets, website demos, setup instructions, process launches and packaging. Each exclusive family below remains out of scope throughout the rebuild.


| ID | Excluded family | Existing evidence | Omission to verify |
| --- | --- | --- | --- |
| EX-01 | My Athena navigation and dedicated local chat | `src/features/athena-ai/MyAthenaPage.tsx`, `src/features/athena-ai/AthenaChat.tsx`, `src/features/athena-ai/AthenaChatSidebar.tsx` | Omit its routes, navigation and local-chat IPC. Preserve shared main chat and rehome Meetings. |
| EX-02 | Athena Academy and local model training | `src/features/athena-ai/AthenaAcademy.tsx`, `electron/main/ai/academyService.ts`, `electron/main/ai/academyTraining.ts` | Exclude Academy artifacts, dedicated course/evaluation UI, training and local embeddings. Keep ordinary project tools and agent verification. |
| EX-03 | Local model catalog, install and lifecycle | `src/features/settings/LocalAISettings.tsx`, `electron/main/ai/ollamaService.ts`, `shared/localAI.ts` | No local chat-model install, download or management UI, IPC, startup checks or services in the new project. |
| EX-04 | llama.cpp and GGUF serving | `electron/main/ai/llamaServer.ts`, `electron/main/ai/LlamaCppProvider.ts`, `electron/main/ai/ggufTokenCount.ts` | Exclude all local GGUF model serving, memory tuning and inference integration. |
| EX-05 | MLX inference and local acceleration | `electron/main/ai/MLXProvider.ts`, `electron/main/ai/mlxInference.ts`, `electron/main/ai/mlxWorker.ts` | Omit MLX worker, acceleration and dedicated GPU/Metal/quantization settings. |
| EX-06 | Ollama and local planner execution | `electron/main/ai/OllamaProvider.ts`, `electron/main/ai/localCompanion.ts`, `electron/main/ai/mlxProjectTools.ts` | Remove the local inference provider and route shared voice/companion actions through authorized retained executors. |
| EX-07 | VRM assets, loading and avatar import | `src/three/VroidAvatar.tsx`, `src/three/importAvatar.ts`, `electron/main/avatarModelRepository.ts` | Exclude models, registry, loader, importer, thumbnails and import page from both desktop and website. |
| EX-08 | VRMA skeletal animation and customization | `src/three/vroidAnimation.ts`, `src/three/useVroidController.ts`, `electron/main/vroidActionScheduler.ts` | Remove VRMA assets, settings and dependencies. Keep procedural hand poses, wandering, rings and voice amplitude. |

## Dependency boundary

| Remove | Preserve or extract |
| --- | --- |
| MyAthenaPage, local-only chats/stores/channels, dedicated Academy components, course/dataset/training and local embedding indexes | Main Conversation, project browsing, diff/approval UI, SDD developer workflow, speech state, independent Meetings service/window and shared settings controls |
| Ollama, llama.cpp/GGUF chat serving, MLX workers, model pull/delete/probe management, long-context/YaRN, quantization, KV cache, GPU/Metal tuning and local-only planner | Athena project sandbox and permission enforcement, local browser verification, local file parsing, SearXNG runtime, native input and supported external inference profiles |
| VRM loader/registry, bundled or imported .vrm, .vrma skeleton clips, VRoid thumbnails and model import/customization | Three.js, React Three Fiber, Drei, procedural classic/enhanced meshes, ring effects, camera/visibility, idle flight, working gestures and audio amplitude |
| @pixiv/three-vrm and @pixiv/three-vrm-animation, exclusive stored avatar/action fields, web model-import route, Academy/VRM screenshot assets | Generic scene render clock, avatar transitions and fallback, public product showcase and release metadata for retained features |
| Local *chat model* fallback and model selection in hands-free/meeting defaults | Local VAD/ONNX, whisper.cpp speech recognition, speech-only Chatterbox fallback/reference controls, audio endpoints and privacy gates. Rehome required speech-specific paths in Voice. |
| Local inference device setup, provisioning and management | Optional client to an already supplied media workflow service. Expose supported media capabilities; no local model installation, GPU controls or LLM runtime. |
| Original app’s vault, origin scheme, profile, ports, login-at-launch entries, stored models and user data | Fresh identities, private stores, ports, processes and separately authorized provider accounts. |

The nested Meetings entry and local dependencies of floating chat are examples where an import graph alone would wrongly remove a requested user feature. Replace only the execution dependency. Conversely, a provider capability named “local” can still mean speech synthesis, loopback media or a workspace grant. Judge by function. Do a release-bundle inventory and a first-start network/process trace. There must be zero excluded model downloads, services, assets, routes or settings in the new app.

The original registry also declares dedicated tool names for excluded features: `athena_academy_get_progress`, `athena_local_chat_create_session`, `athena_local_chat_list_sessions`, `athena_local_chat_open_session`, `athena_local_chat_select_model`, `athena_local_chat_send_message`, `athena_local_chat_set_composer_text`, `index_project`, `search_project_knowledge`. Do not register these tools. General command inspection and user-selected project files remain available through retained services.
