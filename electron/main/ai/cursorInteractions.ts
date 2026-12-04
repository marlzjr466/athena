import { lstat, realpath } from 'node:fs/promises'
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import type { AIChunk } from '../../../shared/chat'
import type { StreamOptions } from './AIProvider'
import { acpFileOperation, type ACPFileChangeTracker } from './acpFileChanges'
import { redactOutput } from './agentCommands'
import { sensitivePath } from './workspaceService'

type Binding = NonNullable<StreamOptions['cursor']>
const option = z.object({ id: z.string().min(1).max(200), label: z.string().min(1).max(2000) })
const question = z.object({ id: z.string().min(1).max(200), prompt: z.string().min(1).max(12000), options: z.array(option).min(1).max(100), allowMultiple: z.boolean().optional() })
const permissionOption = z.object({ optionId: z.string().min(1).max(300), kind: z.string(), name: z.string().optional() })
const todo = z.object({ id: z.string().min(1), content: z.string(), status: z.enum(['pending', 'in_progress', 'completed', 'cancelled']) })
export type CursorTodo = z.infer<typeof todo>
type Result = { outcome: 'cancelled' } | { outcome: 'selected'; optionId: string }

export async function cursorQuestion(params: Record<string, unknown>, id: string | number, binding: Binding, signal: AbortSignal) {
  const parsed = z.array(question).min(1).max(24).safeParse(params.questions)
  if (!parsed.success || signal.aborted) return { outcome: { outcome: 'cancelled' } }
  const questions = parsed.data
  const response = await binding.requestUserInput({ requestId: String(id), provider: 'Cursor', questions: questions.map(q => ({
    id: q.id, question: q.prompt, isSecret: false, allowMultiple: q.allowMultiple, options: q.options.map(o => ({ value: o.id, label: o.label, description: '' })),
  })) }, signal)
  if (signal.aborted) return { outcome: { outcome: 'cancelled' } }
  if (!Object.keys(response).length) return { outcome: { outcome: 'skipped' } }
  const answers = []
  for (const q of questions) {
    const ids = [...new Set(response[q.id]?.answers)]
    if (!ids.length || !q.allowMultiple && ids.length !== 1 || ids.some(id => !q.options.some(o => o.id === id))) return { outcome: { outcome: 'cancelled' } }
    answers.push({ questionId: q.id, selectedOptionIds: ids })
  }
  return { outcome: { outcome: 'answered', answers } }
}

export function cursorTodos(params: Record<string, unknown>, items: Map<string, CursorTodo>): Extract<AIChunk, {type: 'activity'}> | undefined {
  const parsed = z.array(todo).max(500).safeParse(params.todos)
  if (!parsed.success) return
  if (params.merge !== true) items.clear()
  for (const item of parsed.data) items.set(item.id, item)
  return { type: 'activity', id: 'cursor:todos', tool: 'todos', label: 'Cursor task list', status: [...items.values()].some(t => t.status === 'pending' || t.status === 'in_progress') ? 'running' : 'complete',
    summary: [...items.values()].map(t => t.status.replace('_', ' ') + ' · ' + t.content).join('\n').slice(0,8000) }
}

function toolPaths(value: unknown): string[] {
  const paths = new Set<string>()
  const visit = (v: unknown, key: string): void => {
    if (Array.isArray(v)) { for (const item of v) visit(item, key); return }
    if (v && typeof v === 'object') { for (const [k, part] of Object.entries(v)) visit(part, k); return }
    if (typeof v === 'string' && /^(?:path|filePath|file_path|target_file|uri|target|source|destination|old_path|new_path|cwd|workingDirectory)$/i.test(key)) paths.add(v)
  }
  visit(value, '')
  return [...paths]
}

async function safeTarget(root: string, candidate: string): Promise<boolean> {
  const path = resolve(root, candidate.startsWith('file:') ? fileURLToPath(candidate) : candidate)
  const inside = (p: string) => { const rel = relative(root, p); return rel !== '..' && !rel.startsWith('..' + sep) && !isAbsolute(rel) && (!rel || !sensitivePath(rel)) }
  if (!inside(path)) return false
  // Verify the nearest existing ancestor for newly created nested paths. A dangling symlink is never an absent file.
  let ancestor = path
  for (;;) {
    try { const info = await lstat(ancestor); return !info.isSymbolicLink() && inside(await realpath(ancestor)) }
    catch (err) { if ((err as NodeJS.ErrnoException).code !== 'ENOENT' || ancestor === root) return false; ancestor = dirname(ancestor) }
  }
}

export async function cursorPermission(params: Record<string, unknown>, sessionId: string, cwd: string, binding: Binding, options: StreamOptions,
  signal: AbortSignal, assertWorkspace: () => Promise<void>, changes: ACPFileChangeTracker): Promise<Result> {
  const parsed = z.array(permissionOption).safeParse(params.options)
  if (!parsed.success || params.sessionId !== sessionId || signal.aborted) return { outcome: 'cancelled' }
  const choice = (kind: string): Result => {
    const option = parsed.data.find(o => o.kind === kind)
    return option ? { outcome: 'selected', optionId: option.optionId } : { outcome: 'cancelled' }
  }
  const tool = (params.toolCall ?? {}) as Record<string, unknown>
  const kind = String(tool.kind ?? '')
  const op = acpFileOperation(kind)
  const paths = toolPaths([tool.rawInput, tool.locations, tool.content])
  const readonly = binding.mode !== 'agent'
  const refused = (readonly && !['read','search','think'].includes(kind))
    || options.contextSettings?.allowProjectCommands === false && kind === 'execute'
    || options.contextSettings?.allowProjectDeletion === false && (kind === 'execute' || op === 'delete' || op === 'move' || op === 'rename')
  await assertWorkspace()
  const validTargets = async () => (!op && kind !== 'read' || paths.length > 0) && (await Promise.all(paths.map(p => safeTarget(cwd, p)))).every(Boolean)
  if (refused) {
    binding.status('The requested Cursor tool is restricted by this conversation’s access mode or project permissions.')
    return choice('reject_once')
  }
  if (!await validTargets()) {
    binding.status('Cursor did not supply a permitted target inside the authorized project.')
    return choice('reject_once')
  }
  const remember = parsed.data.find(o => o.kind === 'allow_always')?.name
  // Only offer a native persistent grant when Cursor identifies its file scope in the option itself.
  const scopedRemember = kind === 'read' && paths.length === 1 && remember?.includes(paths[0]) ? remember : undefined
  const title = redactOutput(String(tool.title ?? 'Cursor requests permission')).slice(0,240)
  const detail = redactOutput(JSON.stringify(tool.rawInput ?? tool.locations ?? {}))
  if (detail.length > 100_000) { binding.status('Cursor provided an operation too large for full permission review.'); return choice('reject_once') }
  const decision = await binding.permission(title, detail, signal, scopedRemember)
  await assertWorkspace()
  if (signal.aborted || !await validTargets()) return choice('reject_once')
  if (decision === 'allow_always' && !scopedRemember) return choice('reject_once')
  const selected = choice(decision)
  if (selected.outcome === 'selected' && decision !== 'reject_once' && op && typeof tool.toolCallId === 'string') await changes.begin(tool.toolCallId, op, tool)
  return selected
}
