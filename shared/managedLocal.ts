import { z } from 'zod'
import catalog from './localModelCatalog.json'

export const localRoute = { provider: 'local', accountId: 'athena-llama' } as const
export const repoSchema = z
  .string()
  .max(180)
  .regex(/^[\w-]+\/[\w.-]+$/)
  .refine((s) => !s.includes('..'))
export const modelFileSchema = z
  .string()
  .max(400)
  .regex(/^[\w./ -]+\.gguf$/i)
  .refine(
    (s) => s.split('/').every((part) => part && part !== '.' && part !== '..') && !/-\d{5}-of-\d{5}\.gguf$/i.test(s),
    'Choose a single-file GGUF.'
  )
export const localDownloadSchema = z
  .object({
    repo: repoSchema,
    revision: z.string().regex(/^[a-f0-9]{40}$/),
    file: modelFileSchema,
    sha256: z.string().regex(/^[a-f0-9]{64}$/),
    bytes: z.number().int().positive().safe(),
    license: z.string().min(1).max(240),
    label: z.string().min(1).max(200),
    quantization: z.string().max(60),
    parameters: z.number().nonnegative(),
    context: z.number().int().nonnegative(),
    reasoning: z.boolean(),
    projector: z.boolean(),
  })
  .strict()
export type DownloadModel = z.infer<typeof localDownloadSchema>
export const recommendedModels = catalog.map((entry) => localDownloadSchema.parse(entry))
export const estimatedModelBytes = (bytes: number) => Math.ceil(bytes * 1.2 + 512 * 1024 ** 2)
export const runtimeTuningSchema = z.object({
  gpuLayers: z.number().int().min(-1).max(512).default(-1),
  threads: z.number().int().min(0).max(256).default(0),
  batch: z.number().int().min(32).max(2048).default(256),
  kvCache: z.enum(['f16', 'q8_0', 'q4_0']).default('f16'),
})
export const localModelConfiguration = runtimeTuningSchema
  .extend({
    contextLength: z.number().int().min(512).max(262144),
    maxOutputTokens: z.number().int().min(32).max(131072),
    temperature: z.number().min(0).max(2),
    keepAliveMinutes: z.number().int().min(0).max(120),
  })
  .strict()
export type ModelConfiguration = z.infer<typeof localModelConfiguration>
export const localCommandSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('model-card'), repo: repoSchema, revision: z.string().regex(/^[a-f0-9]{40}$/) }),
  z.object({ action: z.literal('lookup'), repo: repoSchema }),
  z.object({
    action: z.literal('download'),
    repo: repoSchema,
    file: modelFileSchema,
    revision: z.string().regex(/^[a-f0-9]{40}$/),
  }),
  z.object({ action: z.enum(['pause', 'resume', 'cancel', 'import', 'credential-remove']) }),
  z.object({
    action: z.literal('credential'),
    token: z
      .string()
      .trim()
      .regex(/^hf_[A-Za-z0-9]{12,250}$/),
  }),
  z.object({
    action: z.enum(['load', 'unload', 'test', 'reveal', 'remove', 'projector', 'migrate']),
    model: z.string().min(1).max(150),
  }),
  z.object({
    action: z.literal('configure'),
    model: z.string().min(1).max(150),
    config: localModelConfiguration.nullable(),
  }),
])
export type LocalCommand = z.infer<typeof localCommandSchema>
export interface LocalCommandResult {
  ok: boolean
  message: string
  files?: DownloadModel[]
}
export interface LocalTransfer {
  model: DownloadModel
  state: 'downloading' | 'paused' | 'verifying' | 'failed'
  completed: number
  speed: number
  error?: string
}
export interface ManagedStatus {
  version: string
  available: boolean
  platform: string
  cpus: number
  freeDisk: number
  gpu: string[]
  gpuMemory?: number
  unifiedMemory: boolean
  runtime: {
    state: 'idle' | 'loading' | 'ready' | 'error'
    model?: string
    progress?: number
    gpuLayers?: number
    message?: string
    active: number
  }
  transfer: LocalTransfer | null
  credential: boolean
  legacy: string[]
}
