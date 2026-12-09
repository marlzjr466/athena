import { isReasoningActivity } from '../../../shared/agent'
import { coalesceTimelineText, type AgentActivity, type AgentExecution, type TimelineEvent } from '../../../shared/agent'

export type ActivityFamily = 'explore' | 'search' | 'terminal' | 'edit' | 'other'
export type TimelineBlock =
  | { kind: 'text'; id: string; text: string }
  | { kind: 'interaction'; id: string; event: TimelineEvent }
  | { kind: 'note'; id: string; text: string }
  | { kind: 'activity-group'; id: string; progressId?: string; activities: AgentActivity[]; legacy?: boolean }

export function activitySectionId(execution: AgentExecution, executionId?: string): string {
  return `agent-activity-${executionId ?? execution.startedAt}`
}

export function activityFamily(activity: AgentActivity): ActivityFamily {
  if (/^(?:run_|git_|execute(?:_command)?$|codex\.commandExecution$|start_dev_server$|stop_dev_server$|install_dependencies$)/.test(activity.tool)) return 'terminal'
  if (/^(?:create_|write_|edit(?:_|$)|apply_patch|delete(?:_|$)|rename_|move(?:_|$)|revert_|codex\.fileChange$)/.test(activity.tool)) return 'edit'
  if (/^(?:search(?:_|$)|find_|retrieve_|fetch$|web_search|codex\.webSearch$)/.test(activity.tool)) return 'search'
  if (/^(?:read(?:_|$)|list_|get_project_structure|get_file_metadata|analyze_project|inspect_dependencies|inspect_imports)/.test(activity.tool)) return 'explore'
  return 'other'
}

export function isVisibleActivity(activity: AgentActivity): boolean {
  return !isReasoningActivity(activity)
}

export function commandPreview(activity: AgentActivity): string {
  return (activity.rawCommand ?? operationLabel(activity)).trim().replace(/^(?:(?:\/[\w.-]+)+\/)?(?:bash|sh|zsh)\s+-l?c\s+(['"])([\s\S]*)\1$/, '$2')
}

/**
 * A presentation view over the persisted event stream. Consecutive operations remain grouped
 * in event order immediately after the progress update that preceded them. Activities without
 * a persisted event link are kept in a separate legacy group rather than guessed from time.
 */
export function timelineBlocks(execution: AgentExecution, executionId?: string): TimelineBlock[] {
  const activities = new Map(execution.activities.filter(isVisibleActivity).map((activity) => [activity.id, activity]))
  const blocks: TimelineBlock[] = []
  const seenIds = new Set<string>()
  let currentProgressId: string | undefined
  let currentActivityGroup: Extract<TimelineBlock, { kind: 'activity-group' }> | undefined
  const flushActivityGroup = () => {
    if (currentActivityGroup) blocks.push(currentActivityGroup)
    currentActivityGroup = undefined
  }
  for (const event of coalesceTimelineText(execution.timeline ?? [])) {
    if (event.kind === 'question' || event.kind === 'user-input') {
      flushActivityGroup()
      blocks.push({kind:'interaction',id:event.id,event})
      continue
    }
    if (event.kind !== 'activity') {
      if (!event.text?.trim()) {
        const previous = blocks.at(-1)
        if (event.kind === 'text' && event.text && !currentActivityGroup && previous?.kind === 'text') previous.text += event.text
        continue
      }
      flushActivityGroup()
      const kind = event.kind === 'text' ? 'text' : 'note'
      const previous = blocks.at(-1)
      if (kind === 'text' && previous?.kind === 'text') {
        previous.text += event.text
        currentProgressId = previous.id
      } else {
        blocks.push({ kind, id: event.id, text: event.text })
        currentProgressId = event.id
      }
      continue
    }
    const activity = activities.get(event.activityId ?? '')
    if (!activity || seenIds.has(activity.id)) continue
    seenIds.add(activity.id)
    if (!currentActivityGroup) currentActivityGroup = { kind: 'activity-group', id: event.id, progressId: currentProgressId, activities: [] }
    currentActivityGroup.activities.push(activity)
  }
  flushActivityGroup()
  const legacyIds = new Set<string>()
  const legacyActivities = execution.activities.filter((activity) => {
    if (!activities.has(activity.id) || activity.parentActivityId || seenIds.has(activity.id) || legacyIds.has(activity.id)) return false
    legacyIds.add(activity.id); return true
  }).sort((left, right) => left.startedAt - right.startedAt)
  if (legacyActivities.length) blocks.push({ kind: 'activity-group', id: activitySectionId(execution, executionId), activities: legacyActivities, legacy: true })
  return blocks
}

export function activityTarget(activity: AgentActivity): string {
  const separator = activity.label.indexOf(' · ')
  if (separator >= 0) return activity.label.slice(separator + 3).trim()
  if (activity.tool === 'get_project_structure' || activity.tool === 'analyze_project') return 'Project structure'
  if (activity.tool === 'inspect_dependencies') return 'Dependencies'
  if (activity.tool === 'inspect_imports') return 'Imports'
  if (activity.tool === 'list_directory') return 'Project root'
  if (activity.tool === 'search_files') return 'Files'
  if (activity.tool === 'search_code') return 'Code'
  if (activity.tool === 'retrieve_relevant_context') return 'Relevant project context'
  const toolLabel = activity.tool.replaceAll('_', ' ')
  let cleaned = activity.label.trim().replace(/^(?:explore|read(?:ing)?|search(?:ing)?|edit(?:ing)?|create(?:d|ing)?|delete(?:d|ing)?|terminal|sub-?agent|operation)(?:\s+file)?\s*(?::|·|—|-)?\s*/i, '')
  if (cleaned.toLowerCase().startsWith(`${toolLabel.toLowerCase()} `)) cleaned = cleaned.slice(toolLabel.length).trim()
  return cleaned && cleaned !== activity.tool && cleaned.toLowerCase() !== toolLabel.toLowerCase() ? cleaned : ''
}

/** Lexically normalizes activity paths for display aggregation only. Execution paths are untouched. */
export function normalizeActivityFileIdentity(value: string, workspaceRoot?: string): string | null {
  let path = value.trim().replace(/^[`'\"]+|[`'\"]+$/g, '').replaceAll('\\', '/')
  if (!path || path.includes('\0') || /^(?:project files|project structure|files|code)$/i.test(path)) return null

  const normalize = (input: string): { prefix: string; segments: string[]; absolute: boolean; windows: boolean } => {
    const windowsDrive = /^([a-z]):(?:\/|$)/i.exec(input)
    const unc = input.startsWith('//')
    const absolute = input.startsWith('/') || Boolean(windowsDrive) || input === '~' || input.startsWith('~/')
    const windows = Boolean(windowsDrive) || unc
    let prefix = '', remainder = input
    if (windowsDrive) { prefix = `win:${windowsDrive[1].toLowerCase()}:/`; remainder = input.slice(windowsDrive[0].length) }
    else if (unc) {
      const [server = '', share = '', ...rest] = input.slice(2).split('/').filter(Boolean)
      if (!server || !share) return { prefix: 'unc:/', segments: [], absolute: true, windows: true }
      prefix = `unc:/${server.toLowerCase()}/${share.toLowerCase()}/`; remainder = rest.join('/')
    } else if (input.startsWith('/')) { prefix = '/'; remainder = input.replace(/^\/+/, '') }
    else if (input === '~' || input.startsWith('~/')) { prefix = 'home:/'; remainder = input.slice(1).replace(/^\/+/, '') }
    const segments: string[] = []
    for (const segment of remainder.split('/')) {
      if (!segment || segment === '.') continue
      if (segment === '..') {
        if (segments.length && segments.at(-1) !== '..') segments.pop()
        else if (!absolute) segments.push('..')
      } else segments.push(segment)
    }
    return { prefix, segments, absolute, windows }
  }

  let parsed = normalize(path)
  if (!parsed.absolute && workspaceRoot) {
    const root = normalize(workspaceRoot.trim().replaceAll('\\', '/'))
    if (root.absolute) {
      // Resolve dot segments against the workspace without touching the filesystem.
      const joined = [...root.segments]
      for (const segment of path.split('/')) {
        if (!segment || segment === '.') continue
        if (segment === '..') { if (joined.length) joined.pop() }
        else joined.push(segment)
      }
      parsed = { ...root, segments: joined }
    }
  }
  if (!parsed.prefix && !parsed.segments.length) return null
  const segments = parsed.windows ? parsed.segments.map((segment) => segment.toLowerCase()) : parsed.segments
  return `${parsed.prefix || 'relative:'}${segments.join('/')}`
}

/** Legacy activity can identify a reported target without proving its diff. */
export function reportedFileChanges(activities: AgentActivity[], workspaceRoot?: string): Array<{ path: string; operation: string }> {
  const files = new Map<string, { path: string; operation: string }>()
  for (const activity of activities) {
    if (activity.status !== 'complete' || activity.changes?.length || !/^(?:create_file|write_file|edit_file|apply_patch|delete_file|rename_file|move_file)$/.test(activity.tool)) continue
    const target = activityTarget(activity)
    const quoted = /^`([^`\r\n]+)`$/.exec(target)
    const path = quoted?.[1] ?? target
    // Generic titles ("Edited file") are not file identities.
    if (!path || (!quoted && !/[/.\\]/.test(path))) continue
    const identity = normalizeActivityFileIdentity(path, workspaceRoot)
    if (!identity) continue
    const operation = activity.tool === 'create_file' ? 'Created' : activity.tool === 'delete_file' ? 'Deleted'
      : /^(rename|move)_file$/.test(activity.tool) ? 'Moved' : 'Modified'
    const displayPath = workspaceRoot && path.startsWith(`${workspaceRoot}/`) ? path.slice(workspaceRoot.length + 1) : path
    files.set(identity, { path: displayPath, operation })
  }
  return [...files.values()]
}

export function operationLabel(activity: AgentActivity): string {
  if(activity.tool==='codex.mcpToolCall' && /^cua_repl · /.test(activity.label))return 'Native computer interaction'
  if (activity.subagent) return activity.subagent.request.role
  if (activity.tool === 'codex.reasoning') return 'Reasoning summary'
  if (activity.tool === 'codex.plan') return 'Plan update'
  if (activity.tool === 'codex.commandExecution') return activity.label
  if (activity.tool === 'codex.fileChange') {
    const paths = [...new Set(activity.changes?.map((change) => change.path))]
    return paths.length > 1 ? `${paths.length} files` : paths[0] ?? 'File changes'
  }
  const family = activityFamily(activity)
  if (family === 'terminal') {
    const gitLabels: Record<string, string> = { git_status: 'git status', git_diff: 'git diff', git_log: 'git log', git_branch: 'git branch', git_add: 'git add', git_commit: 'git commit' }
    if (gitLabels[activity.tool]) return gitLabels[activity.tool]
    const label = activity.label.replace(/^(?:terminal|command|run)(?:\s*[·:—-]\s*|\s+)/i, '').trim()
    const toolLabel = activity.tool.replaceAll('_', ' ')
    if (![activity.tool, toolLabel].includes(label) && activity.label !== activity.tool && activity.label !== toolLabel) {
      const parts = label.split(' ')
      const executable = parts[0]?.split('/').at(-1) ?? ''
      return [executable, ...parts.slice(1)].join(' ')
    }
    return ({ run_tests: 'Tests', run_linter: 'Lint', run_typecheck: 'Typecheck', run_build: 'Build' } as Record<string, string>)[activity.tool] ?? 'Preparing command'
  }
  if (family === 'edit') {
    const paths = [...new Set(activity.changes?.filter((change) => change.status === 'applied').map((change) => change.path) ?? [])]
    return paths.length > 1 ? `${paths.length} files` : paths[0] || activityTarget(activity) || 'Project files'
  }
  if (family === 'explore' || family === 'search') return activityTarget(activity) || 'Project files'
  return activity.label && activity.label !== activity.tool.replaceAll('_', ' ') ? activity.label : 'Project operation'
}
