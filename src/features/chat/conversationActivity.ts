import type { AgentActivity, AgentExecution, ChangePreview } from '../../../shared/agent'
import type { ChatMessage, GeneratedArtifact } from '../../../shared/chat'
import {
  activityFamily, activityTarget, commandPreview, normalizeActivityFileIdentity, operationLabel, timelineBlocks,
} from './agentTimelinePresentation'

type Category = 'files' | 'search' | 'terminal' | 'git' | 'computer' | 'agent' | 'media' | 'context' | 'other'

const actions = {
  read: ['files', 'Read', 'file'],
  list: ['files', 'Listed'],
  listDirectory: ['files', 'Listed'],
  create: ['files', 'Created', 'file'],
  write: ['files', 'Wrote', 'file'],
  createDirectory: ['files', 'Created', 'directory'],
  update: ['files', 'Updated', 'file'],
  delete: ['files', 'Deleted', 'file'],
  deleteDirectory: ['files', 'Deleted', 'directory'],
  rename: ['files', 'Renamed', 'file'],
  move: ['files', 'Moved', 'file'],
  copy: ['files', 'Copied', 'file'],
  inspect: ['files', 'Inspected', 'file'],
  patch: ['files', 'Applied patch'],
  restore: ['files', 'Restored', 'file'],
  searchCode: ['search', 'Searched code'],
  searchFiles: ['search', 'Searched files'],
  searchProject: ['search', 'Searched project'],
  searchWeb: ['search', 'Searched web'],
  command: ['terminal', 'Ran command'],
  test: ['terminal', 'Ran tests'],
  build: ['terminal', 'Built application'],
  dev: ['terminal', 'Started development server'],
  stopDev: ['terminal', 'Stopped development server'],
  install: ['terminal', 'Installed dependencies'],
  lint: ['terminal', 'Ran lint checks'],
  typecheck: ['terminal', 'Ran type checks'],
  gitStatus: ['git', 'Checked Git status'],
  gitDiff: ['git', 'Viewed Git changes'],
  gitSwitch: ['git', 'Switched branch'],
  gitCreate: ['git', 'Created branch'],
  gitList: ['git', 'Listed branches'],
  gitLog: ['git', 'Viewed Git history'],
  gitStage: ['git', 'Staged files'],
  gitCommit: ['git', 'Created commit'],
  gitFetch: ['git', 'Fetched branch'],
  git: ['git', 'Used Git'],
  browser: ['computer', 'Used the browser'],
  desktop: ['computer', 'Used desktop automation'],
  screen: ['computer', 'Observed the screen'],
  appTest: ['computer', 'Tested application'],
  agentStart: ['agent', 'Started sub-agent'],
  agentComplete: ['agent', 'Completed sub-agent'],
  agent: ['agent', 'Sub-agent activity'],
  image: ['media', 'Viewed an image'],
  generateImage: ['media', 'Generated an image'],
  generateVideo: ['media', 'Generated a video'],
  generateGif: ['media', 'Generated a GIF'],
  attachVideo: ['media', 'Attached a video'],
  screenshot: ['media', 'Captured a screenshot'],
  media: ['media', 'Generated media'],
  context: ['context', 'Compacted context'],
  plan: ['other', 'Updated the plan'],
  tool: ['other', 'Used tools'],
} as const satisfies Record<string, readonly [Category, string, string?]>

type Action = keyof typeof actions

interface OperationPart { action: Action; target?: string; change?: ChangePreview }

export interface ConversationOperation extends OperationPart {
  id: string
  category: Category
  label: string
  activity: AgentActivity
  successful: boolean
}

const fileTools: Record<string, Action | undefined> = {
  read: 'read', read_file: 'read', open_file: 'read', list_files: 'list', list_directory: 'listDirectory',
  get_project_structure: 'list', analyze_project: 'list',
  create: 'create', create_file: 'create', create_directory: 'createDirectory', mkdir: 'createDirectory',
  create_artifact: 'create',
  edit: 'update', edit_file: 'update', write: 'write', write_file: 'update', modify: 'update', update: 'update', update_file: 'update',
  delete: 'delete', delete_file: 'delete', remove: 'delete', delete_directory: 'deleteDirectory',
  rename: 'rename', rename_file: 'rename', rename_directory: 'rename',
  move: 'move', move_file: 'move', move_directory: 'move', copy: 'copy', copy_file: 'copy', copy_directory: 'copy',
  inspect_file: 'inspect', get_file_metadata: 'inspect', inspect_imports: 'inspect', inspect_dependencies: 'inspect',
  patch: 'patch', apply_patch: 'patch', 'codex.fileChange': 'patch', revert_change: 'restore',
}

const toolActions: Record<string, Action | undefined> = {
  search: 'searchProject', search_files: 'searchFiles', search_code: 'searchCode',
  find_symbol: 'searchCode', find_references: 'searchCode', retrieve_relevant_context: 'searchProject',
  web_search: 'searchWeb', search_web: 'searchWeb', 'codex.webSearch': 'searchWeb', fetch: 'searchWeb',
  run_tests: 'test', run_build: 'build', start_dev_server: 'dev', stop_dev_server: 'stopDev',
  install_dependencies: 'install', run_linter: 'lint', run_typecheck: 'typecheck',
  git_status: 'gitStatus', git_diff: 'gitDiff', git_staged_diff: 'gitDiff',
  git_log: 'gitLog', git_reflog: 'gitLog', git_add: 'gitStage', git_commit: 'gitCommit', git_fetch_branch: 'gitFetch',
  verify_local_app: 'appTest', 'codex.plan': 'plan',
  'codex.imageView': 'image', view_image: 'image', 'codex.imageGeneration': 'generateImage', 'codex.videoArtifact': 'attachVideo',
  generate_image: 'generateImage', edit_image: 'generateImage', generate_media: 'media', capture_screenshot: 'screenshot',
  generate_video: 'generateVideo', generate_gif: 'generateGif',
  'codex.contextCompaction': 'context', compact_context: 'context', context_compaction: 'context',
}

const attemptLabels: Partial<Record<Action, string>> = {
  browser: 'Browser interaction', desktop: 'Desktop interaction', screen: 'Screen observation',
  build: 'Build', dev: 'Development server startup', stopDev: 'Development server stop', install: 'Dependency installation',
  gitSwitch: 'Branch switch', gitCreate: 'Branch creation', gitStage: 'Staging files', gitCommit: 'Commit', gitFetch: 'Git fetch',
  image: 'Image viewing', generateImage: 'Image generation', generateVideo: 'Video generation', generateGif: 'GIF generation',
  attachVideo: 'Video attachment', screenshot: 'Screenshot', media: 'Media generation', context: 'Context compaction',
  read: 'File read', list: 'File listing', listDirectory: 'Directory listing', create: 'File creation', createDirectory: 'Directory creation',
  update: 'File update', write: 'File write', delete: 'File deletion', deleteDirectory: 'Directory deletion',
  rename: 'File rename', move: 'File move', copy: 'File copy', inspect: 'File inspection', patch: 'Patch activity', restore: 'File restoration',
}

function displayTarget(value: string | undefined, workspaceRoot?: string): string | undefined {
  const target = value?.trim().replace(/^\x60([^\x60]+)\x60$/, '$1')
  if (!target || /[\r\n\0]/.test(target) || /^(?:files?|project files|directory|not available|\[sensitive target\])$/i.test(target)) return undefined
  const root = workspaceRoot?.replace(/[\\/]+$/, '')
  return root && target.startsWith(root + '/') ? target.slice(root.length + 1) : target
}

function fileTargets(activity: AgentActivity): string[] {
  if (activity.targetPaths?.length) return [...new Set(activity.targetPaths)]
  if (activity.tool === 'inspect_dependencies') return ['package.json']
  if (/^(?:get_project_structure|analyze_project|list_directory)$/.test(activity.tool) && !activity.label.includes(' · ')) return ['.']
  const detail = activityTarget(activity)
  const target = /\x60([^\x60]+)\x60/.exec(detail)?.[1] ?? detail
  // A provider's generic title is not a filename. An explicit label target may be extensionless.
  return target && (activity.label.includes(' · ') || /[./\\]|^\x60/.test(detail)) ? [target] : []
}

/** Recognizes literal arguments only. Compound scripts are classified from provider receipts. */
function simpleCommand(command: string): string[] | undefined {
  const parts: string[] = []
  const token = /(?:[^\s'"`$|&;<>()\\*?\[\]{}#]+|'[^'\r\n]*'|"[^"`$\\\r\n]*")+/y
  let index = 0
  while (index < command.length) {
    if (command[index] === ' ' || command[index] === '\t') { index++; continue }
    token.lastIndex = index
    const match = token.exec(command)
    if (!match) return undefined
    parts.push(match[0].replace(/'([^']*)'|"([^"]*)"/g, (_, single, double) => single ?? double))
    index = token.lastIndex
  }
  return parts.length ? parts : undefined
}

function commandOperation(activity: AgentActivity): OperationPart | undefined {
  const tokens = simpleCommand(activity.tool === 'git_branch' ? activity.label : commandPreview(activity))
  if (!tokens) return undefined
  const executable = tokens[0].split(/[\\/]/).at(-1)
  const args = tokens.slice(1)
  const operands = args[0] === '--' ? args.slice(1) : args
  const plain = operands.length > 0 && operands.every((argument) => argument && !argument.startsWith('-'))
  let exitCode = activity.exitCode
  if (exitCode === undefined && activity.fullOutput?.startsWith('{')) {
    try { exitCode = JSON.parse(activity.fullOutput)?.exitCode } catch { /* Older output may be truncated. */ }
  }
  const verifiedExit = activity.status === 'complete' && (exitCode === 0 || exitCode === undefined && /^Exit 0(?:\s|$)/.test(activity.summary ?? ''))
  switch (executable) {
    case 'cat':
      if (plain && operands.length === 1) return { action: 'read', target: operands[0] }
      break
    case 'head': case 'tail': {
      const positionals = args[0] === '-n' && /^\d+$/.test(args[1]) ? args.slice(2) : operands
      if (positionals.length === 1 && positionals[0] && !positionals[0].startsWith('-')) return { action: 'read', target: positionals[0] }
      break
    }
    case 'sed':
      if (args[0] === '-n' && /^\d+(?:,\d+)?p$/.test(args[1]) && args.length === 3 && !args[2].startsWith('-')) return { action: 'read', target: args[2] }
      break
    case 'ls': {
      const paths = args.filter((argument) => !/^-[aAlh1]+$|^--$/.test(argument))
      if (paths.length < 2 && !paths[0]?.startsWith('-')) return { action: 'list', target: paths[0] ?? '.' }
      break
    }
    case 'rg': case 'grep':
      if (executable === 'rg' && args[0] === '--files' && args.length <= 2 && !args[1]?.startsWith('-')) return { action: 'list', target: args[1] ?? '.' }
      if (plain && operands[0]) return { action: 'searchCode', target: operands[0] }
      break
    case 'mkdir': case 'rm':
      if (verifiedExit && plain && operands.length === 1) return { action: executable === 'mkdir' ? 'createDirectory' : 'delete', target: operands[0] }
      break
    case 'mv': case 'cp':
      if (verifiedExit && plain && operands.length === 2) return { action: executable === 'mv' ? 'move' : 'copy', target: operands.join(' → ') }
      break
    case 'git': {
      let position = 0
      while (args[position] === '--no-pager' || args[position] === '-c') position += args[position] === '-c' ? 2 : 1
      const [subcommand, option, branch] = args.slice(position)
      const action = ({ status: 'gitStatus', diff: 'gitDiff', show: 'gitDiff', log: 'gitLog', reflog: 'gitLog', add: 'gitStage', commit: 'gitCommit', fetch: 'gitFetch' } as Record<string, Action | undefined>)[subcommand]
      if (action) return { action }
      if (subcommand === 'switch' && option && !option.startsWith('-') && !branch) return { action: 'gitSwitch', target: option }
      if ((subcommand === 'switch' || subcommand === 'checkout') && (option === '-c' || option === '-b') && branch) return { action: 'gitCreate', target: branch }
      if (subcommand === 'branch') {
        if (!option || /^(?:-a|-r|--list)$/.test(option)) return { action: 'gitList' }
        if (option === '--' && branch) return { action: 'gitCreate', target: branch }
        if (!option.startsWith('-')) return { action: 'gitCreate', target: option }
      }
      return { action: 'git' }
    }
    case 'npm': case 'pnpm': case 'yarn': case 'bun': {
      const script = args[0] === 'run' ? args[1] : args[0]
      const scriptAction = ({ test: 'test', build: 'build', lint: 'lint', typecheck: 'typecheck', dev: 'dev', start: 'dev', serve: 'dev' } as Record<string, Action | undefined>)[script]
      if (scriptAction) return { action: scriptAction }
      if (args[0] !== 'run' && /^(?:install|ci|add)$/.test(script)) return { action: 'install' }
      break
    }
    case 'pytest': return { action: 'test' }
    case 'go': case 'cargo': if (args[0] === 'test') return { action: 'test' }
  }
  return undefined
}

function changedOperation(activity: AgentActivity, change: ChangePreview): Action {
  if (change.operation === 'move' || change.operation === 'rename') return change.operation
  if (change.operation === 'create' || change.diff.startsWith('--- /dev/null')) return 'create'
  if (change.operation === 'delete' || /^\+\+\+ \/dev\/null(?:\r?$)/m.test(change.diff.slice(0, 400))) return 'delete'
  const fallback = Object.hasOwn(fileTools, activity.tool) ? fileTools[activity.tool] : undefined
  return fallback === 'restore' || fallback === 'copy' || fallback === 'move' || fallback === 'rename' ? fallback : 'update'
}

function fileChanges(activity: AgentActivity): OperationPart[] {
  const changes = activity.changes ?? []
  if (!changes.length) return []
  const paths = fileTargets(activity)
  const operation = Object.hasOwn(fileTools, activity.tool) ? fileTools[activity.tool] : undefined
  if ((operation === 'move' || operation === 'rename') && !changes.some((change) => change.previousPath)) {
    const source = changes.find((change) => /^\+\+\+ \/dev\/null(?:\r?$)/m.test(change.diff.slice(0, 400)))
    const destination = changes.find((change) => change.diff.startsWith('--- /dev/null'))
    const target = source && destination ? `${source.path} → ${destination.path}` : paths.join(' → ') || changes[0].path
    return [{ action: operation, target, change: destination ?? changes[0] }]
  }
  return changes.map((change) => ({
    action: changedOperation(activity, change),
    target: change.previousPath ? `${change.previousPath} → ${change.path}` : change.path,
    change,
  }))
}

function classify(activity: AgentActivity): OperationPart[] {
  const tool = activity.tool
  const namedTool = tool === 'codex.dynamicToolCall' && /^[a-z_]+$/.test(activity.label) ? activity.label : tool
  const typedAction = Object.hasOwn(toolActions, namedTool) ? toolActions[namedTool] : undefined
  const fileAction = Object.hasOwn(fileTools, namedTool) ? fileTools[namedTool] : undefined
  const gitTool = tool.startsWith('git_')
  const rawCommand = !typedAction && !gitTool && activityFamily(activity) === 'terminal'
  const changes = fileChanges(activity)
  if (changes.length && (fileAction || rawCommand)) return changes
  if (fileAction) {
    const paths = fileTargets(activity)
    if (fileAction === 'move' || fileAction === 'rename' || fileAction === 'copy') return [{ action: fileAction, target: paths.join(' → ') || undefined }]
    return (paths.length ? paths : [undefined]).map((target) => ({ action: fileAction, target }))
  }

  if (activity.subagent || /sub.?agent|collabAgent|spawn_agent|delegate/i.test(tool)) {
    return [{ action: activity.subagent?.status === 'completed' ? 'agentComplete' : /spawn|delegate/i.test(tool) ? 'agentStart' : 'agent', target: operationLabel(activity) }]
  }
  if (typedAction) return [{ action: typedAction, target: activity.targetPaths?.[0] ?? (/^(?:git_|run_|context_)/.test(tool) ? undefined : activityTarget(activity) || undefined) }]
  if (gitTool) {
    return [tool === 'git_branch' ? commandOperation(activity) ?? { action: 'git' } : { action: 'git' }]
  }
  if (rawCommand) {
    const parts = activity.commandParts ?? []
    const classified = parts.map((part): OperationPart | undefined => {
      if (part.kind === 'read' && part.path && part.path !== '-') return { action: 'read', target: part.path }
      if (part.kind === 'listFiles') return { action: 'list', target: part.path }
      if (part.kind === 'search') return { action: 'searchCode', target: part.query ?? part.path }
    })
    if (classified.some(Boolean)) {
      let opaque = false
      return classified.flatMap((part): OperationPart[] => {
        if (part) return [part]
        if (opaque) return []
        opaque = true
        return [{ action: 'command', target: commandPreview(activity) }]
      })
    }
    return [commandOperation(activity) ?? { action: 'command', target: commandPreview(activity) }]
  }
  if (/screenshot/.test(tool) || /^codex\.cua_repl\./.test(tool) && activity.label === 'Inspecting the screen') return [{ action: 'screenshot', target: activity.targetPaths?.[0] }]
  if (/browser|open_url|navigate/i.test(tool)) return [{ action: 'browser', target: operationLabel(activity) }]
  if (/observe_screen|inspect_screen/i.test(tool)) return [{ action: 'screen', target: operationLabel(activity) }]
  if (/computer_use|desktop|mouse|keyboard|cua_repl/i.test(tool + ' ' + activity.label)) return [{ action: 'desktop', target: operationLabel(activity) }]
  if (activityFamily(activity) === 'search') return [{ action: 'searchProject', target: operationLabel(activity) }]
  return [{ action: 'tool', target: operationLabel(activity) }]
}

export function conversationOperations(activity: AgentActivity, workspaceRoot?: string): ConversationOperation[] {
  if (/^(?:codex\.)?(?:think|thinking|reason|reasoning)$/i.test(activity.tool)) return []
  return classify(activity).map((part, index) => {
    const [category, label] = actions[part.action]
    const description = part.action === 'command' && activity.rawCommand?.trim() && activity.label?.trim() &&
      !activity.rawCommand.trim().startsWith(activity.label.trim()) && !/^(?:command running|ran (?:a )?command|execute_command|running a command[. …]*)$/i.test(activity.label.trim())
      ? activity.label : undefined
    const target = part.action === 'command' ? (description ?? part.target)?.replace(/\s+/g, ' ').trim() || undefined : part.target?.includes(' → ')
      ? part.target.split(' → ').map((path) => displayTarget(path, workspaceRoot)).filter(Boolean).join(' → ')
      : displayTarget(part.target, category === 'files' || category === 'media' ? workspaceRoot : undefined)
    const successful = activity.status === 'complete' && (!part.change || part.change.status === 'applied' || part.action === 'restore' && part.change.status === 'reverted')
    const browserInspection = part.action === 'browser' && /^(?:Computer use · )?(?:inspect|read|current)$/i.test(activity.label.trim())
    const inspectionLabel = browserInspection ? (activity.status === 'complete' ? 'Inspected browser' : activity.status === 'running' ? 'Inspecting browser...' : 'Browser inspection') : undefined
    const commandLabel = part.action === 'command' && !target ? (activity.status === 'running' ? 'Running a command...' : 'Ran a command') : undefined
    return { ...part, id: `${activity.id}:${index}`, target: browserInspection ? undefined : target, activity, category, label: inspectionLabel ?? commandLabel ?? (successful || category === 'files' ? label : attemptLabels[part.action] ?? label), successful }
  })
}

const pluralTitles: Partial<Record<Action, string>> = {
  command: 'Ran commands', listDirectory: 'Listed directories',
  generateImage: 'Generated images', generateVideo: 'Generated videos', generateGif: 'Generated GIFs',
  screenshot: 'Captured screenshots', patch: 'Applied patches',
  agentStart: 'Started sub-agents', agentComplete: 'Completed sub-agents',
}

const activeTitles: Record<Action, string> = {
  read: 'Reading', list: 'Listing files', listDirectory: 'Listing', create: 'Creating', write: 'Writing',
  createDirectory: 'Creating', update: 'Updating', delete: 'Deleting', deleteDirectory: 'Deleting', rename: 'Renaming',
  move: 'Moving', copy: 'Copying', inspect: 'Inspecting', patch: 'Applying a patch', restore: 'Restoring',
  searchCode: 'Searching code', searchFiles: 'Searching files', searchProject: 'Searching the project', searchWeb: 'Searching the web',
  command: 'Running a command', test: 'Running tests', build: 'Building the application', dev: 'Starting the development server',
  stopDev: 'Stopping the development server', install: 'Installing dependencies', lint: 'Running lint checks', typecheck: 'Running type checks',
  gitStatus: 'Checking Git status', gitDiff: 'Viewing Git changes', gitSwitch: 'Switching branches', gitCreate: 'Creating a branch',
  gitList: 'Listing branches', gitLog: 'Viewing Git history', gitStage: 'Staging files', gitCommit: 'Creating a commit',
  gitFetch: 'Fetching a branch', git: 'Using Git', browser: 'Using the browser', desktop: 'Executing desktop automation',
  screen: 'Observing the screen', appTest: 'Testing the application', agentStart: 'Starting a sub-agent',
  agentComplete: 'Working with a sub-agent', agent: 'Working with a sub-agent',
  image: 'Viewing an image', generateImage: 'Generating an image', generateVideo: 'Generating a video', generateGif: 'Generating a GIF',
  attachVideo: 'Attaching a video', screenshot: 'Capturing a screenshot', media: 'Generating media', context: 'Compacting context',
  plan: 'Updating the plan', tool: 'Using a tool',
}

export function activeActivityHeader(rows: ConversationOperation[]) {
  const latest = rows.at(-1)
  if (!latest) return undefined
  const { activity } = latest
  const running = activity.status === 'running'
  const currentRows = rows.filter(row => row.activity.id === activity.id)
  const mixed = currentRows.some(row => row.action !== latest.action)
  // A compound command provides its parts, but does not identify the live part.
  const useWholeCommand = running && mixed && activityFamily(activity) === 'terminal'
  const action = useWholeCommand ? 'command' : latest.action
  const [category, , defaultNoun] = actions[action] as readonly [Category, string, string?]
  const noun = action === 'listDirectory' ? 'directory' : defaultNoun
  const title = latest.label === 'Inspecting browser...' ? 'Inspecting browser' : activeTitles[action]
  const plural = currentRows.length > 1
  const subject = noun ? plural ? (noun === 'directory' ? ' directories' : ` ${noun}s`) : ` a ${noun}` : ''
  const hasCommand = activity.rawCommand || activity.tool === 'codex.commandExecution' && activity.label !== 'Command running'
  const command = hasCommand ? commandPreview(activity).replace(/\s+/g, ' ').trim() : undefined
  const rowTarget = action === 'image' || latest.target === 'Command running' ||
    latest.target === 'Image generation' || activity.tool === 'codex.dynamicToolCall' && latest.target === activity.label
    ? undefined : latest.target
  const target = useWholeCommand ? command : rowTarget ?? (category === 'terminal' ? command : undefined)
  let label = `${title}${subject}...`
  if (!running) label = target ? `${latest.label} ${target}` : latest.label
  else if (target) {
    if (action === 'command') label = `Running ${target}`
    else if (noun) label = `${title} ${target}`
    else if (action === 'tool' && target !== 'Project operation') label = target
    else if (action !== 'tool') label = `${title} · ${target}`
  }
  return { action, category, label, activityId: activity.id }
}

export function activityGroupTitle(rows: ConversationOperation[], workspaceRoot?: string): string {
  const byAction = new Map<Action, ConversationOperation[]>()
  for (const row of rows) {
    const matching = byAction.get(row.action) ?? []
    matching.push(row)
    byAction.set(row.action, matching)
  }
  return [...byAction].map(([action, matching]) => {
    const [category, completedTitle, noun] = actions[action] as readonly [Category, string, string?]
    if (action === 'image') return matching.length > 1 ? 'Viewed images' : completedTitle
    const successful = matching.filter((row) => row.successful)
    if (!successful.length && action === 'browser' && matching.every(row=>row.label === 'Browser inspection')) return 'Browser inspection'
    if (!successful.length) return attemptLabels[action] ?? (action === 'command' ? 'Ran a command' : completedTitle)
    const counted = category === 'files' ? successful : matching
    const distinct = new Set(counted.map((row) => {
      const target = row.change?.path ?? row.target?.split(' → ').at(-1)
      if (category === 'files' && target) return normalizeActivityFileIdentity(target, workspaceRoot) ?? row.id
      return category === 'terminal' ? row.activity.id : row.id
    }))
    if (noun) return `${completedTitle} ${distinct.size === 1 ? noun : noun === 'directory' ? 'directories' : noun + 's'}`
    if (action === 'browser' && matching.every(row=>row.label === 'Inspected browser')) return 'Inspected browser'
    if (action === 'command' && distinct.size === 1) return 'Ran a command'
    if (action === 'listDirectory') return distinct.size === 1 ? 'Listed directory' : pluralTitles.listDirectory!
    if (action === 'list') return 'Listed files'
    return distinct.size > 1 ? pluralTitles[action] ?? completedTitle : completedTitle
  }).join(' · ')
}

type RawBlock = ReturnType<typeof timelineBlocks>[number]
type OperationGroup = {

  kind: 'activity-group'
  id: string
  progressId?: string
  rows: ConversationOperation[]
  legacy?: boolean
}

export type ConversationActivityBlock = Exclude<RawBlock, { kind: 'activity-group' }> | OperationGroup |
  { kind: 'compaction'; id: string; row: ConversationOperation }

const MAX_ACTIVITY_TYPES_PER_GROUP = 6

export function conversationActivityBlocks(execution: AgentExecution, executionId?: string, workspaceRoot?: string, artifacts?: GeneratedArtifact[], mediaMessages?: ChatMessage[]): ConversationActivityBlock[] {
  const receipts = new Set<string>()
  return timelineBlocks(execution, executionId, artifacts, mediaMessages).flatMap((block): ConversationActivityBlock[] => {
    if (block.kind !== 'activity-group') return [block]
    const groups: ConversationActivityBlock[] = []
    let previous: OperationGroup | undefined
    const types = new Set<Action>()
    for (const activity of block.activities) {
      if (activity.parentActivityId) continue
      for (const row of conversationOperations(activity, workspaceRoot)) {
        if (row.change) {
          if (receipts.has(row.change.id)) continue
          receipts.add(row.change.id)
        }
        if (row.action === 'context') {
          groups.push({ kind: 'compaction', id: `compaction-${row.id}`, row })
          previous = undefined
          types.clear()
          continue
        }
        if (previous && (types.has(row.action) || types.size < MAX_ACTIVITY_TYPES_PER_GROUP)) {
          previous.rows.push(row)
        } else {
          previous = { kind: 'activity-group', id: groups.length ? `${block.id}-${row.id}` : block.id, progressId: block.progressId, rows: [row], legacy: block.legacy }
          groups.push(previous)
          types.clear()
        }
        types.add(row.action)
      }
    }
    return groups
  })
}
