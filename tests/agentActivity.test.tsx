import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AgentActivity, AgentDuration, AgentTimeline } from '../src/features/chat/AgentActivity'
import type { AgentExecution, TimelineEvent } from '../shared/agent'
import type { ChatMessage } from '../shared/chat'
import { subagentRunSchema } from '../shared/subagents'
import { SubagentBudgetLedger } from '../electron/main/ai/subagentBudget'
import { SubagentExecutionBudget } from '../electron/main/ai/subagentExecutionBudget'
import { subagentDefaults } from '../shared/subagents'
import { useChat } from '../src/store/chatStore'
import { normalizeActivityFileIdentity, timelineBlocks } from '../src/features/chat/agentTimelinePresentation'
import { activityGroupTitle, conversationActivityBlocks, conversationOperations } from '../src/features/chat/conversationActivity'
const fileTitle = (activities: AgentExecution['activities']) => activityGroupTitle(activities.flatMap((activity) => conversationOperations(activity, '/workspace')), '/workspace')

afterEach(() => vi.useRealTimers())

describe('inline live agent activity', () => {
  it('keeps a visible command title and its open details while metadata streams in', () => {
    const activity: AgentExecution['activities'][number] = {id:'shell',tool:'codex.commandExecution',label:'  ',startedAt:1,status:'running'}
    const view = () => <AgentTimeline execution={{startedAt:1,updatedAt:1,status:'working',activities:[activity]}} />
    const rendered = render(view())
    fireEvent.click(screen.getByText('Ran a command'))
    const row = screen.getByLabelText('Running a command... (running)')
    expect(row).toHaveTextContent('Running a command...')
    fireEvent.click(row)
    activity.rawCommand = "python3 - <<'PY'\nprint('done')\nPY"
    activity.status = 'complete'
    rendered.rerender(view())
    expect(row).toHaveTextContent("python3 - <<'PY' print('done') PY")
    expect(row).toHaveAttribute('aria-expanded','true')
    expect(document.querySelector('.agent-original-command pre')?.textContent).toBe(activity.rawCommand)
  })

  it('separates compaction from adjacent operation groups while preserving details', () => {
    const activities: AgentExecution['activities'] = [
      { id: 'read', tool: 'codex.commandExecution', label: "sed -n '1,50p' game/scripts/hud.gd", status: 'complete', startedAt: 1, exitCode: 0, durationMs: 250, fullOutput: 'file output' },
      { id: 'read-2', tool: 'read_file', label: 'Read file', targetPaths: ['/workspace/game/project.godot'], status: 'complete', startedAt: 2 },
      { id: 'list', tool: 'execute_command', label: 'ls game/scripts/', status: 'complete', startedAt: 3 },
      { id: 'search', tool: 'codex.commandExecution', label: 'rg status game | head -20', status: 'complete', startedAt: 4, commandParts: [
        { kind: 'search', path: 'game', query: 'status' }, { kind: 'read' }, { kind: 'unknown' }, { kind: 'unknown' },
      ] },
      { id: 'image', tool: 'codex.imageView', label: 'preview.png', status: 'complete', startedAt: 5 },
      { id: 'context', tool: 'codex.contextCompaction', label: 'Context compacted', status: 'complete', startedAt: 6 },
      { id: 'check', tool: 'execute_command', label: 'fixture-check', status: 'complete', startedAt: 7 },
      { id: 'image-2', tool: 'codex.imageView', label: 'after.png', status: 'complete', startedAt: 8 },
      { id: 'context-2', tool: 'context_compaction', label: 'Compacted context', status: 'complete', startedAt: 9 },
      { id: 'created', tool: 'create_file', label: 'Create · specs/define.md', status: 'complete', startedAt: 10 },
      { id: 'updated', tool: 'codex.fileChange', label: 'File change', status: 'complete', startedAt: 11, changes: [{ id: 'diff', path: 'game/record_io.gd', status: 'applied', operation: 'edit', diff: '--- a/game/record_io.gd\n+++ b/game/record_io.gd\n@@ -1 +1 @@\n-a\n+b' }] },
      { id: 'reasoning', tool: 'codex.reasoning', label: 'Reasoning', summary: 'Never count me as an operation', status: 'complete', startedAt: 12 },
    ]
    const execution: AgentExecution = { startedAt: 1, updatedAt: 12, status: 'complete', activities }
    const groups = conversationActivityBlocks(execution, undefined, '/workspace').filter((block) => block.kind === 'activity-group')
    const title = 'Read files · Listed files · Searched code · Ran a command · Viewed an image'
    expect(groups.map((group) => activityGroupTitle(group.rows))).toEqual([
      title, 'Ran a command · Viewed an image', 'Created file · Updated file',
    ])
    expect(groups[0].rows.map((row) => row.activity.id)).toEqual([
      'read', 'read-2', 'list', 'search', 'search', 'image',
    ])
    render(<AgentTimeline execution={execution} workspaceRoot="/workspace" />)
    fireEvent.click(screen.getByText(title))
    const read = screen.getByLabelText('Read: game/scripts/hud.gd (complete)')
    expect(read).toBeVisible()
    expect(screen.getByLabelText('Read: game/project.godot (complete)')).toBeVisible()
    expect(screen.getByLabelText('Listed: game/scripts/ (complete)')).toBeVisible()
    fireEvent.click(screen.getByText('Created file · Updated file'))
    expect(screen.getByLabelText('Created: specs/define.md (complete)')).toBeVisible()
    expect(screen.getByLabelText('Updated: game/record_io.gd (complete)')).toBeVisible()
    expect(screen.queryByText(activities[0].label)).toBeNull()
    fireEvent.click(read)
    expect(screen.getByText(activities[0].label)).toBeVisible()
    expect(screen.getByText(/0.3s · Exit 0/)).toBeVisible()
    fireEvent.click(screen.getAllByLabelText('Viewed an image')[0])
    expect(screen.queryByText('preview.png')).toBeNull()
    expect(screen.getByText('Image unavailable')).toBeVisible()
    const compactions = screen.getAllByLabelText(/^Compacted context.*\(complete\)$/)
    expect(compactions).toHaveLength(2)
    fireEvent.click(compactions[0])
    expect(screen.getByText('codex.contextCompaction', { selector: 'code' })).toBeVisible()
  })

  it('keeps repeated types in separate groups across progress messages', () => {
    const activities: AgentExecution['activities'] = [
      { id: 'compact', tool: 'codex.contextCompaction', status: 'complete', label: 'Compacted context', startedAt: 7 },
      { id: 'read', tool: 'read_file', status: 'complete', label: 'Read · src/a.ts', startedAt: 7 },
      { id: 'search', tool: 'search_code', status: 'complete', label: 'Search · fixture', startedAt: 7 },
      { id: 'check', tool: 'execute_command', status: 'complete', label: 'fixture-check', startedAt: 7 },
      { id: 'image1', tool: 'codex.imageView', status: 'complete', label: 'before.png', startedAt: 7 },
      { id: 'image2', tool: 'codex.imageView', status: 'complete', label: 'after.png', startedAt: 7 },
    ]
    const op = (activityId: string) => ({ id: 'item-' + activityId, kind: 'activity' as const, activityId, createdAt: 7 })
    const execution: AgentExecution = { startedAt: 1, updatedAt: 9, status: 'complete', activities, timeline: [
      { id: 'start', kind: 'text', createdAt: 1, text: 'Inspecting the project.' },
      op('compact'), op('read'), op('search'), op('check'), op('image1'),
      { id: 'progress', kind: 'text', createdAt: 8, text: 'Checking the previews.' },
      op('image2'),
      { id: 'final', kind: 'text', createdAt: 9, text: 'Verified both previews.' },
    ] }
    render(<AgentTimeline execution={execution} />)
    const timeline = screen.getByLabelText('Live agent progress')
    const sequence = [...timeline.children].map((element) => element.querySelector('.agent-inline-activity-summary, .agent-timeline-kind')?.textContent ?? element.textContent)
    const firstTitle = 'Read file · Searched code · Ran a command · Viewed an image'
    expect(sequence).toEqual(['Inspecting the project.', 'Compacted context', firstTitle, 'Checking the previews.', 'Viewed an image', 'Verified both previews.'])
    fireEvent.click(screen.getByText(firstTitle))
    expect(screen.getByLabelText('Viewed an image')).toBeVisible()
    expect(screen.queryByText('before.png')).toBeNull()
    expect(screen.queryByText('Image unavailable')).toBeNull()
    fireEvent.click(timeline.querySelectorAll('.agent-inline-activity-group > summary')[1])
    expect(screen.getByText('Image unavailable')).toBeVisible()
  })

  it('moves the active indicator to new operations without remounting finalized groups', () => {
    const start = (id: string, text: string, textItemId?: string): TimelineEvent =>
      ({ kind: 'text', id, createdAt: 1, text, textItemId })
    const op = (activityId: string): TimelineEvent => ({ kind: 'activity', id: activityId + '-event', createdAt: 1, activityId })
    const operations: AgentExecution['activities'] = [
      { id: 'read', tool: 'read_file', label: 'Read · src/main.ts', status: 'running', startedAt: 1 },
      { id: 'image', tool: 'codex.imageView', label: 'preview.png', status: 'running', startedAt: 1 },
    ]
    const renderTimeline = (timeline: TimelineEvent[], activities: AgentExecution['activities'], complete = false) => {
      const execution: AgentExecution = { startedAt: 1, updatedAt: 2, status: complete ? 'complete' : 'working', activities, timeline }
      const message: ChatMessage = { id: 'reply', content: '', role: 'assistant', status: complete ? 'complete' : 'streaming', createdAt: 1, execution }
      return <AgentTimeline execution={execution} message={message}/>
    }
    const opening = [start('opening', 'I’ll inspect the files.', 'native-opening'), op('read')]
    const view = render(renderTimeline(opening, operations.slice(0, 1)))
    const group = screen.getByText('Reading src/main.ts', { selector: '.agent-inline-activity-summary' }).closest('details')!
    fireEvent.click(group.querySelector('summary')!)
    expect(group).toHaveAttribute('open')
    expect(group.querySelector('.agent-status-shimmer')).toBeInTheDocument()

    const newerText = start('update', 'Now checking the image.', 'native-update')
    const progress = [...opening, newerText]
    view.rerender(renderTimeline(progress, operations.slice(0, 1)))
    expect(group).toHaveAttribute('open')
    expect(group.querySelector('.agent-status-shimmer')).toBeNull()
    expect(screen.getByRole('status')).toHaveTextContent('Running tools...')

    const withImage = [...progress, op('image'), start('late-opening-tail', '\n\n', 'native-opening')]
    view.rerender(renderTimeline(withImage, operations))
    const blocks = [...screen.getByLabelText('Live agent progress').children]
    expect(blocks.slice(0, 4).map(node => node.querySelector('.agent-inline-activity-summary')?.textContent ?? node.textContent))
      .toEqual(['I’ll inspect the files.', 'File read', 'Now checking the image.', 'Viewing an image...'])
    expect(blocks[1]).toBe(group)
    expect(group).toHaveAttribute('open')
    expect(group.querySelector('.agent-status-shimmer')).toBeNull()
    expect(blocks[3].querySelector('.agent-status-shimmer')).toBeInTheDocument()
    expect(group).not.toContainElement(screen.getByText('Viewing an image...'))
    const completed = operations.map(operation => ({ ...operation, status: 'complete' as const }))
    view.rerender(renderTimeline(JSON.parse(JSON.stringify(withImage)), completed, true))
    expect(group).toHaveAttribute('open')
    expect(screen.getByLabelText('Live agent progress').querySelectorAll('.agent-status-shimmer')).toHaveLength(0)
  })

  it('keeps expansion and starts a new active group after compaction', () => {
    const operations: AgentExecution['activities'] = [
      { id: 'query', tool: 'codex.webSearch', label: 'release notes', status: 'running', startedAt: 1 },
      { id: 'tests', tool: 'codex.commandExecution', label: 'npm test', status: 'running', startedAt: 2 },
      { id: 'image', tool: 'codex.imageGeneration', label: 'Image generation', status: 'running', startedAt: 3 },
      { id: 'context', tool: 'context_compaction', label: 'Context compaction', status: 'running', startedAt: 4 },
      { id: 'video', tool: 'codex.dynamicToolCall', label: 'generate_video', status: 'running', startedAt: 5 },
    ]
    const timeline: TimelineEvent[] = operations.map(operation =>
      ({ id: operation.id, activityId: operation.id, kind: 'activity', createdAt: operation.startedAt }))
    const renderActive = (count: number, running?: string, nextResponse = false) => {
      const events = timeline.slice(0, count)
      if (nextResponse) events.push({ id: 'progress', kind: 'text', text: 'The video is ready.', createdAt: 6 })
      const execution: AgentExecution = { startedAt: 1, updatedAt: 6, status: 'working', timeline: events,
        activities: operations.slice(0, count).map(operation => ({ ...operation, status: operation.id === running ? 'running' : 'complete' })) }
      return <AgentTimeline execution={execution} message={{ id: 'reply', role: 'assistant', status: 'streaming', content: '', createdAt: 1, execution }} />
    }
    const view = render(renderActive(1, 'query'))
    const group = screen.getByText('Searching the web · release notes', { selector: '.agent-inline-activity-summary' }).closest('details')!
    const summary = group.querySelector('summary')!
    fireEvent.click(summary)
    const label = () => summary.querySelector('.agent-inline-activity-summary')
    for (const [index, title, icon] of [
      [0, 'Searching the web · release notes', 'search'], [1, 'Running tests · npm test', 'square-terminal'],
      [2, 'Generating an image...', 'image'],
    ] as const) {
      view.rerender(renderActive(index + 1, operations[index].id))
      expect(view.container.querySelectorAll('.agent-inline-activity-group')).toHaveLength(1)
      expect(group).toHaveAttribute('open')
      expect(label()).toHaveTextContent(title)
      expect(label()).toHaveClass('agent-status-shimmer')
      expect(summary.querySelector('svg')).toHaveClass(`lucide-${icon}`)
      expect(group.querySelectorAll('.agent-inline-activity-operations > li')).toHaveLength(index + 1)
      expect(group.querySelectorAll('.agent-timeline-operation.running')).toHaveLength(1)
    }
    view.rerender(renderActive(4))
    expect(group).toHaveAttribute('open')
    expect(screen.getByText('Compacted context').closest('summary')?.querySelector('svg')).toHaveClass('lucide-layers')
    expect(screen.getByText('Thinking...')).toBeVisible()
    view.rerender(renderActive(5, 'video'))
    expect(screen.getByText('Generating a video...')).toHaveClass('agent-status-shimmer')
    expect(view.container.querySelectorAll('.agent-inline-activity-group')).toHaveLength(2)
    expect(group).toHaveAttribute('open')
    expect(label()).toHaveTextContent('Searched web · Ran tests · Generated an image')
    expect(label()).not.toHaveClass('agent-status-shimmer')
    view.rerender(renderActive(5, undefined, true))
    expect(screen.getByText('Generated a video')).not.toHaveClass('agent-status-shimmer')
    expect(screen.getByText('Thinking...')).toHaveClass('agent-status-shimmer')
  })

  it('follows the newest file or command receipt while an earlier command runs in the background', () => {
    const background: AgentExecution['activities'][number] = {
      id: 'background', tool: 'codex.commandExecution', label: 'docker compose up', status: 'running', startedAt: 1,
    }
    const edit: AgentExecution['activities'][number] = {
      id: 'edit', tool: 'codex.fileChange', label: 'file Change', status: 'running', startedAt: 2,
      changes: [
        { id: 'auth', path: '/workspace/apps/api/src/auth.ts', diff: '', operation: 'create', status: 'proposed' },
        { id: 'seed', path: '/workspace/packages/db/src/seed.ts', diff: '', operation: 'create', status: 'proposed' },
      ],
    }
    const seed: AgentExecution['activities'][number] = {
      id: 'command', tool: 'codex.commandExecution', label: 'pnpm db:seed && pnpm db:seed', status: 'complete', startedAt: 3,
    }
    const renderTimeline = (activities: AgentExecution['activities']) => {
      const execution: AgentExecution = { startedAt: 1, updatedAt: 4, status: 'working', activities,
        timeline: activities.map(activity => ({ id: activity.id, kind: 'activity', activityId: activity.id, createdAt: activity.startedAt })) }
      return <AgentTimeline execution={execution} workspaceRoot="/workspace"
        message={{ id: 'reply', role: 'assistant', status: 'streaming', content: '', createdAt: 1, execution }} />
    }
    const view = render(renderTimeline([background]))
    const group = screen.getByText('Running docker compose up').closest('details')!
    const summary = group.querySelector('summary')!
    expect(summary.querySelector('svg')).toHaveClass('lucide-square-terminal')
    fireEvent.click(summary)
    const command = screen.getByLabelText('Ran command: docker compose up (running)')
    expect(command).toHaveTextContent('docker compose up')
    expect(command).not.toHaveTextContent('Ran command')
    expect(command.querySelector('svg')).toHaveClass('lucide-square-terminal')
    view.rerender(renderTimeline([background, edit]))
    expect(summary).toHaveTextContent('Creating packages/db/src/seed.ts')
    expect(summary.querySelector('svg')).toHaveClass('lucide-file-plus')
    const applied = { ...edit, status: 'complete' as const, changes: edit.changes!.map(change => ({ ...change, status: 'applied' as const })) }
    view.rerender(renderTimeline([background, applied]))
    expect(summary).toHaveTextContent('Created packages/db/src/seed.ts')
    view.rerender(renderTimeline([background, applied, seed]))
    expect(summary).toHaveTextContent('Ran command pnpm db:seed && pnpm db:seed')
    expect(group).toHaveAttribute('open')
    view.rerender(renderTimeline([{ ...background, status: 'complete', finishedAt: 4 }, applied, seed]))
    expect(summary).toHaveTextContent('Ran command pnpm db:seed && pnpm db:seed')
    expect(summary.querySelector('.agent-inline-activity-summary')).toHaveClass('agent-status-shimmer')
    expect(screen.queryByText('Thinking...')).toBeNull()
  })

  it('requires concrete targets and successful receipts before claiming shell file operations', () => {
    const operations = (label: string, fields: Partial<AgentExecution['activities'][number]> = {}) => conversationOperations({
      id: 'shell', tool: 'codex.commandExecution', label, status: 'complete', startedAt: 1, ...fields,
    })
    expect(operations('cat # stdin only').map((row) => row.action)).toEqual(['command'])
    expect(operations('rg --files src/').map((row) => row.action)).toEqual(['list'])
    expect(operations('rg "function" src/').map((row) => row.action)).toEqual(['searchCode'])
    expect(operations('touch alpha.ts').map((row) => row.action)).toEqual(['command'])
    expect(operations('python3 <<EOF\nopen("alpha.ts", "w")\nEOF').map((row) => row.action)).toEqual(['command'])
    expect(operations('cat file.ts | head', { commandActions: ['read'] }).map((row) => row.action)).toEqual(['command'])
    expect(operations('rm file.ts', { status: 'error', exitCode: 1 }).map((row) => row.action)).toEqual(['command'])
    expect(operations('rm file.ts', { exitCode: 0 })).toMatchObject([{ action: 'delete', target: 'file.ts', successful: true }])
    expect(operations('mv file.ts other.ts', { exitCode: 0 })).toMatchObject([{ action: 'move', target: 'file.ts → other.ts' }])
    expect(operations('mkdir new', { exitCode: 0 })).toMatchObject([{ action: 'createDirectory', target: 'new' }])
    expect(operations('npm run build').map((row) => row.action)).toEqual(['build'])
  })

  it('shows the active run, provider-reported model, elapsed tool time, and exit status for an incomplete task', () => {
    const execution: AgentExecution = {startedAt:1,updatedAt:2001,finishedAt:2001,status:'error',activities:[{id:'command',tool:'execute_command',label:'npm test',startedAt:1,status:'error'}],providerId:'chatgpt-subscription',modelId:'fixture-model',
      taskCheckpoint:{taskId:'run-two',model:'fixture-model',requestedModel:'fixture-model',responseModel:'fixture-model',effort:'high',originalRequest:'fixture',workspaceIds:[],instructionMessageIds:[],completedOperationIds:[],modifiedFiles:[],verificationOperationIds:[],pendingActions:['verify'],updatedAt:2001,continuationAttempts:0,verificationGates:{productionBuild:'not-run',developmentServer:'not-run',browserVerification:'not-run'},control:{continuations:0,compactions:0,transportRecoveries:0,toolCalls:1,toolRounds:1,status:'blocked',operations:[
        {id:'prior-op',runId:'run-one',key:'0'.repeat(64),tool:'older_tool',status:'complete',readOnly:true,at:0},
        {id:'selected-op',runId:'run-two',key:'1'.repeat(64),tool:'execute_command',status:'failed',readOnly:false,at:1,finishedAt:2001,outcome:'missing-input',exitCode:2},
      ]}}}
    render(<><AgentTimeline execution={execution} /><AgentActivity execution={execution} /></>)
    expect(screen.queryByText('Execution diagnostics')).toBeNull()
    const operations = screen.getByText('Ran tests').closest('details')!
    fireEvent.click(operations.querySelector('summary')!)
    expect(operations).toContainElement(screen.getByText('Execution diagnostics'))
    fireEvent.click(screen.getByText('Execution diagnostics'))
    expect(screen.getByTitle('selected-op')).toHaveTextContent(/execute_command.*missing-input.*exit 2.*2.0s/)
    expect(screen.getByText(/Provider reported fixture-model/)).toHaveTextContent('high effort')
    expect(screen.queryByText('older_tool')).toBeNull()
    expect(screen.getByRole('status')).toHaveTextContent('unresolved operations')
  })
  it('shows automatic, manual, and rejected permission decisions without adding tool operations', () => {
    const execution: AgentExecution = { startedAt: 1, updatedAt: 4, status: 'complete', activities: [], permissionDecisions: [
      { id: '11111111-1111-4111-8111-111111111111', title: 'Edit file', decision: 'automatic', at: 1 },
      { id: '22222222-2222-4222-8222-222222222222', title: 'Read sensitive file', decision: 'manual', at: 2 },
      { id: '33333333-3333-4333-8333-333333333333', title: 'Capture screen', decision: 'rejected', at: 3 },
    ] }
    render(<AgentTimeline execution={execution} />)
    const history = screen.getByText('Permissions', { exact: true })
    fireEvent.click(history)
    expect(document.querySelector('.agent-inline-activity-group')).toBeNull()
    expect(screen.getByText(/Edit file · Automatically approved/)).toBeInTheDocument()
    expect(screen.getByText(/Read sensitive file · Manually approved/)).toBeInTheDocument()
    expect(screen.getByText(/Capture screen · Rejected/)).toBeInTheDocument()
    expect(document.querySelectorAll('.agent-inline-activity-operation')).toHaveLength(0)
  })
  it('shows unique edited files separately from the operation count for the reported 17-edit scenario', () => {
    const paths = ['docs/tickets/MBM-11761/tmp/define.md', 'docs/tickets/MBM-11761/tmp/tds-miniapp-register.md', 'docs/tickets/MBM-11761/events.yaml']
    const activities = Array.from({ length: 17 }, (_, index) => ({ id: `edit-${index}`, tool: 'edit_file', label: `Edit · /workspace/${paths[index < 6 ? 0 : index < 16 ? 1 : 2]}`, startedAt: index + 1, status: 'complete' as const }))
    const execution: AgentExecution = { startedAt: 1, updatedAt: 20, status: 'complete', activities }
    render(<AgentTimeline execution={execution} />)
    const group = document.querySelector('.agent-inline-activity-group')!
    expect(group.querySelector('.agent-inline-activity-summary')).toHaveTextContent('Updated files')
    expect(group.querySelector('.agent-inline-operation-count')).toHaveTextContent('17 operations')
  })

  it('counts repeated operations on one file once and keeps distinct directories separate', () => {
    const repeated = Array.from({ length: 10 }, (_, index) => ({ id: `repeat-${index}`, tool: 'edit_file', label: 'Edit · src/shared.ts', startedAt: index, status: 'complete' as const }))
    expect(fileTitle(repeated)).toBe('Updated file')
    const separate = [
      { id: 'one', tool: 'edit_file', label: 'Edit · src/one/index.ts', startedAt: 1, status: 'complete' as const },
      { id: 'two', tool: 'edit_file', label: 'Edit · src/two/index.ts', startedAt: 2, status: 'complete' as const },
    ]
    expect(fileTitle(separate)).toBe('Updated files')
    expect(normalizeActivityFileIdentity('src/one/index.ts', '/workspace')).not.toBe(normalizeActivityFileIdentity('src/two/index.ts', '/workspace'))
  })

  it('resolves relative and absolute references to the same workspace file', () => {
    expect(normalizeActivityFileIdentity('./docs/../src/app.ts', '/workspace/project')).toBe(normalizeActivityFileIdentity('/workspace/project/src/app.ts'))
  })

  it('keeps a reported patch distinct from an update to the same target', () => {
    const activities: AgentExecution['activities'] = [
      { id: 'parent-edit', tool: 'edit_file', label: 'Edit · src/app.ts', startedAt: 1, status: 'complete' },
      { id: 'child-edit', parentActivityId: 'worker', tool: 'apply_patch', label: 'Patch · ./src/app.ts', startedAt: 2, status: 'complete' },
    ]
    expect(fileTitle(activities)).toBe('Updated file · Applied patch')
  })

  it('counts child-agent operations without attributing their files to the parent header', () => {
    const execution: AgentExecution = { startedAt: 1, updatedAt: 4, status: 'complete', activities: [
      { id: 'delegate', tool: 'spawn_subagent', label: 'Sub-agent · reviewer', startedAt: 1, status: 'complete' },
      { id: 'child-a', parentActivityId: 'delegate', tool: 'edit_file', label: 'Edit · src/shared.ts', startedAt: 2, status: 'complete' },
      { id: 'child-b', parentActivityId: 'delegate', tool: 'edit_file', label: 'Edit · /workspace/src/shared.ts', startedAt: 3, status: 'complete' },
    ], timeline: [{ id: 'event', kind: 'activity', activityId: 'delegate', createdAt: 1 }] }
    render(<AgentTimeline execution={execution} workspaceRoot="/workspace" />)
    const group = document.querySelector('.agent-inline-activity-group')!
    expect(group.querySelector('.agent-inline-activity-summary')).toHaveTextContent('Started sub-agent')
    expect(group.querySelector('.agent-inline-operation-count')).toHaveTextContent('3 operations')
  })

  it('excludes failed edits from successful file counts', () => {
    const activities: AgentExecution['activities'] = [{ id: 'failed', tool: 'edit_file', label: 'Edit · src/failed.ts', startedAt: 1, status: 'error' }]
    expect(fileTitle(activities)).toBe('File update')
  })

  it('counts creating then editing a file as one unique changed file', () => {
    const activities: AgentExecution['activities'] = [
      { id: 'create', tool: 'create_file', label: 'Create · src/new.ts', startedAt: 1, status: 'complete' },
      { id: 'edit', tool: 'edit_file', label: 'Edit · /workspace/src/new.ts', startedAt: 2, status: 'complete' },
    ]
    expect(fileTitle(activities)).toBe('Created file · Updated file')
  })

  it('treats a successful file move source and destination as the same file identity', () => {
    const activities: AgentExecution['activities'] = [{ id: 'move', tool: 'move_file', label: 'Move · src/old.ts', startedAt: 1, status: 'complete', changes: [
      { id: 'source', path: 'src/old.ts', status: 'applied', diff: '--- src/old.ts\n+++ /dev/null\n@@ -1,1 +0,0 @@\n-old' },
      { id: 'destination', path: 'lib/new.ts', status: 'applied', diff: '--- /dev/null\n+++ lib/new.ts\n@@ -0,0 +1,1 @@\n+new' },
    ] }, { id: 'edit-after-move', tool: 'edit_file', label: 'Edit · /workspace/lib/new.ts', startedAt: 2, status: 'complete' }]
    expect(fileTitle(activities)).toBe('Moved file · Updated file')
  })

  it('keeps read and mutation file counts in separate categories', () => {
    const execution: AgentExecution = { startedAt: 1, updatedAt: 3, status: 'complete', activities: [
      { id: 'edit', tool: 'edit_file', label: 'Edit · src/app.ts', startedAt: 1, status: 'complete' },
      { id: 'read', tool: 'read_file', label: 'Read · src/app.ts', startedAt: 2, status: 'complete' },
    ] }
    render(<AgentTimeline execution={execution} workspaceRoot="/workspace" />)
    const group = document.querySelector('.agent-inline-activity-group')!
    expect(group.querySelector('.agent-inline-activity-summary')).toHaveTextContent('Updated file · Read file')
    expect(group.querySelector('.agent-inline-operation-count')).toHaveTextContent('2 operations')
  })

  it('preserves accurate counts when rendering restored activity data', () => {
    const restored = Array.from({ length: 17 }, (_, index) => ({ id: `restored-${index}`, tool: 'edit_file', label: `Edit · /workspace/${index < 6 ? 'a.ts' : index < 16 ? 'b.ts' : 'c.ts'}`, startedAt: index + 1, status: 'complete' as const }))
    expect(fileTitle(restored)).toBe('Updated files')
  })

  it('deduplicates repeated activity IDs in both file and operation counts', () => {
    const edit: AgentExecution['activities'][number] = { id: 'same', tool: 'edit_file', label: 'Edit · src/app.ts', startedAt: 1, status: 'complete' }
    const execution: AgentExecution = { startedAt: 1, updatedAt: 2, status: 'complete', activities: [edit, edit], timeline: [
      { id: 'event-a', kind: 'activity', activityId: 'same', createdAt: 1 }, { id: 'event-b', kind: 'activity', activityId: 'same', createdAt: 2 },
    ] }
    const group = timelineBlocks(execution).find((block) => block.kind === 'activity-group')
    expect(group?.kind === 'activity-group' ? group.activities : []).toHaveLength(1)
    render(<AgentTimeline execution={execution} />)
    const header = document.querySelector('.agent-inline-activity-group')!
    expect(header.querySelector('.agent-inline-activity-summary')).toHaveTextContent('Updated file')
    expect(header.querySelector('.agent-inline-operation-count')).toHaveTextContent('1 operation')
  })

  it('nests real child operations and exposes structured findings and individual cancellation', async () => {
    const child = subagentRunSchema.parse({ id: '11111111-1111-4111-8111-111111111111', parentExecutionId: '22222222-2222-4222-8222-222222222222', conversationId: '33333333-3333-4333-8333-333333333333', projectId: 'project', taskId: '44444444-4444-4444-8444-444444444444', request: { taskKey: 'review', role: 'Cold-read reviewer', task: 'Review the specification', criteria: 'Exit criteria', files: ['spec.md'] }, status: 'running', model: 'gpt-5-mini', effort: 'high', accountId: null, startedAt: 1, attempts: 1, iterations: 1, toolCalls: 1, inputTokens: 1000, outputTokens: 200, estimatedCostUsd: null })
    const command = vi.fn(async () => true), previous = useChat.getState().command
    useChat.setState({ command, pending: false })
    try {
      const execution: AgentExecution = { startedAt: 1, updatedAt: 3, status: 'working', activities: [
        { id: 'worker', tool: 'spawn_subagent', label: 'Sub-agent · Cold-read reviewer', startedAt: 1, status: 'running', subagent: child },
        { id: 'child-read', parentActivityId: 'worker', tool: 'read_file', label: 'Read · spec.md', startedAt: 2, status: 'complete', summary: 'Actual artifact read' },
      ] }
      const view = render(<AgentTimeline execution={execution} sessionId={child.conversationId} fallbackText="Sending the artifact for independent review." />)
      expect(screen.getByText('Sending the artifact for independent review.')).toBeVisible()
      const section = document.querySelector('.agent-inline-activity-group') as HTMLDetailsElement
      expect(section).toHaveTextContent('2 operations'); expect(section).toHaveTextContent('1 sub-agent'); expect(section.open).toBe(false)
      fireEvent.click(section.querySelector('summary')!)
      await waitFor(() => expect(section.querySelectorAll('.agent-inline-activity-operations > li')).toHaveLength(1))
      expect(screen.getByLabelText('Sub-agent: Cold-read reviewer (running)')).toBeVisible()
      fireEvent.click(screen.getByLabelText('Sub-agent: Cold-read reviewer (running)'))
      expect(await screen.findByText(/Legacy budgeted estimate: 1,200/)).toBeVisible()
      const budget = new SubagentBudgetLedger(child, subagentDefaults())
      budget.reserve(3000, 4096)
      child.request.maxToolCalls = 20; child.request.maxIterations = 12
      const limits = new SubagentExecutionBudget(child, { ...subagentDefaults(), maxToolCalls: 60, maxIterations: 20 })
      limits.batchLimited(3, 1)
      view.rerender(<AgentTimeline execution={{ ...execution }} sessionId={child.conversationId} fallbackText="Sending the artifact for independent review." />)
      expect(screen.getByLabelText('Sub-agent token budget')).toHaveTextContent('Configured 250,000')
      expect(screen.getByLabelText('Sub-agent token budget')).toHaveTextContent('Consumed 1,200 · Remaining 248,800 · Reserved for active request 5,096')
      expect(screen.getByLabelText('Sub-agent token budget')).toHaveTextContent('includes preserved legacy estimates')
      expect(screen.getByLabelText('Sub-agent execution limits')).toHaveTextContent('Tool calls: Settings 60 · Task / workflow cap 20 · Effective 20 · Consumed 1 · Remaining 19')
      expect(screen.getByLabelText('Sub-agent execution limits')).toHaveTextContent('Iterations: Settings 20 · Task / workflow cap 12 · Effective 12 · Consumed 1 · Remaining 11')
      expect(screen.getByLabelText('Sub-agent execution limits')).toHaveTextContent('Limited batch: 3 requested · 1 admitted · 2 not executed')
      fireEvent.click(await screen.findByRole('button', { name: 'Cancel this sub-agent' }))
      expect(command).toHaveBeenCalledWith({ action: 'cancel-subagent', id: child.conversationId, subagentId: child.id })
      fireEvent.click(screen.getByText('Child operations · 1'))
      expect(await screen.findByLabelText('Read: spec.md (complete)')).toBeVisible()
      view.rerender(<AgentTimeline execution={{ ...execution, status: 'complete', activities: [{ ...execution.activities[0], status: 'complete', subagent: { ...child, status: 'completed', result: { status: 'completed', assessment: 'FAIL', summary: 'One ambiguity found.', findings: [{ severity: 'warning', description: 'Missing empty-state wording', evidence: ['spec.md:2'] }], blockers: [], evidence: [], filesReviewed: ['spec.md'], checksPerformed: ['Read artifact'], limitations: ['No backend contract'], nextActions: ['Clarify the state'] }, rawResponse: '{"status":"blocked","assessment":"FAIL"}', resultDiagnostics: { candidateCount: 1, validationErrors: [], missingFields: [], terminationReason: 'parsed_incomplete' } } }, execution.activities[1]] }} sessionId={child.conversationId} />)
      expect(screen.getByText('One ambiguity found.')).toBeVisible()
      expect(screen.getAllByText(/Missing empty-state wording/).length).toBeGreaterThanOrEqual(1)
      expect(screen.getByText('Result diagnostics')).toBeVisible()
      expect(screen.getByText('Raw child response')).toBeVisible()
      expect(screen.queryByRole('button', { name: 'Cancel this sub-agent' })).toBeNull()
      expect(document.querySelectorAll('.agent-inline-activity-group')).toHaveLength(1)
    } finally { useChat.setState({ command: previous }) }
  })
  it('shows a reconnect state and opens the execution Activity section for review', async () => {
    const execution: AgentExecution = { startedAt: 1, updatedAt: 2, finishedAt: 2, status: 'waiting-auth', activities: [{ id: 'read', tool: 'read_file', label: 'Read · app.ts', startedAt: 1, status: 'complete' }], timeline: [{ id: 'event', kind: 'activity', activityId: 'read', createdAt: 1 }] }
    render(<><AgentTimeline execution={execution} /><AgentActivity execution={execution} /></>)
    expect(screen.getByText('Execution paused — ChatGPT connection expired')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Reconnect account' })).toBeVisible()
    const section = document.querySelector('.agent-inline-activity-group') as HTMLDetailsElement
    expect(section.open).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Review completed work' }))
    await waitFor(() => expect(section.open).toBe(true))
  })

  it('renders progress, its operation interval, and later progress in order with output collapsed', async () => {
    const execution: AgentExecution = { startedAt: 1, updatedAt: 3, status: 'working', activities: [{ id: 'command', tool: 'run_tests', label: 'npm test', startedAt: 2, status: 'running', fullOutput: 'PASS src/App.test.tsx\n' }], timeline: [
      { id: 'first', kind: 'text', createdAt: 1, text: 'I am checking the tests.' },
      { id: 'second', kind: 'activity', createdAt: 2, activityId: 'command' },
      { id: 'third', kind: 'text', createdAt: 3, text: 'I will review the result.' },
    ] }
    const view = render(<AgentTimeline execution={execution} />)
    const timeline = screen.getByLabelText('Live agent progress')
    expect(timeline.querySelectorAll('.agent-inline-activity-group')).toHaveLength(1)
    expect(timeline.textContent?.indexOf('I am checking')).toBeLessThan(timeline.textContent?.indexOf('Ran tests') ?? 0)
    expect(timeline.textContent?.indexOf('Ran tests')).toBeLessThan(timeline.textContent?.indexOf('I will review') ?? 0)
    const activityGroup = timeline.querySelector('.agent-inline-activity-group') as HTMLDetailsElement
    expect(activityGroup.open).toBe(false)
    fireEvent.click(activityGroup.querySelector(':scope > summary')!)
    await waitFor(() => expect(activityGroup.open).toBe(true))
    const operation = screen.getByLabelText('Ran tests (running)')
    expect(operation).toBeVisible()
    expect(operation.closest('details')?.open).toBe(false)
    fireEvent.click(operation)
    const outputSummary = screen.getByText(/Output ·/)
    expect(outputSummary.closest('details')?.open).toBe(false)
    fireEvent.click(outputSummary)
    await waitFor(() => expect(screen.getByText('PASS src/App.test.tsx')).toBeVisible())

    view.rerender(<AgentTimeline execution={{ ...execution, status: 'complete', activities: [{ ...execution.activities[0], status: 'complete', finishedAt: 4, summary: 'Exit 0' }] }} />)
    expect(timeline.querySelectorAll('.agent-inline-activity-group')).toHaveLength(1)
    expect(activityGroup.open).toBe(true)
    expect(timeline.querySelector('.agent-timeline-state.complete')).toBeNull()
  })

  it('updates the same inline group as events stream, preserves expansion, and keeps errors inside the collapsed activity details', async () => {
    const first: AgentExecution = { startedAt: 50, updatedAt: 60, status: 'working', activities: [
      { id: 'read', tool: 'read_file', label: 'Read · src/a.ts', startedAt: 51, status: 'complete' },
      { id: 'list', tool: 'list_directory', label: 'List · src/', startedAt: 52, status: 'complete' },
    ], timeline: [{ id: 'e1', kind: 'activity', activityId: 'read', createdAt: 51 }, { id: 'e2', kind: 'activity', activityId: 'list', createdAt: 52 }] }
    const view = render(<AgentTimeline execution={first} />)
    const section = document.querySelector('.agent-inline-activity-group') as HTMLDetailsElement
    expect(section.open).toBe(false)
    expect(section).toHaveTextContent('2 operations')
    expect(section).toHaveTextContent('Read file')
    expect(section).toHaveTextContent('Listed directory')

    const second: AgentExecution = { ...first, updatedAt: 70, activities: [...first.activities, { id: 'edit', tool: 'edit_file', label: 'Edit · src/a.ts', startedAt: 53, status: 'error', summary: 'Write was rejected' }], timeline: [...first.timeline!, { id: 'e3', kind: 'activity', activityId: 'edit', createdAt: 53 }] }
    view.rerender(<AgentTimeline execution={second} />)
    expect(document.querySelectorAll('.agent-inline-activity-group')).toHaveLength(1)
    expect(section).toHaveTextContent('3 operations')
    expect(section.querySelector('.agent-inline-activity-summary')).not.toHaveTextContent('1 failed')
    expect(section.querySelector('.agent-inline-operation-count')).toHaveTextContent('1 failed')
    expect(screen.queryByRole('alert')).toBeNull()

    fireEvent.click(section.querySelector(':scope > summary')!)
    await waitFor(() => expect(section.open).toBe(true))
    expect(section.querySelectorAll('.agent-inline-activity-operations > li')).toHaveLength(3)
    const failedOperation = screen.getByLabelText('Updated: src/a.ts (error)')
    expect(failedOperation).toBeVisible()
    expect(failedOperation).toHaveTextContent('Failed')
    expect(screen.queryByText('Write was rejected')).toBeNull()
    fireEvent.click(failedOperation)
    expect(screen.getByText('Write was rejected')).toBeVisible()
    const third: AgentExecution = { ...second, updatedAt: 80, activities: [...second.activities, { id: 'explore', tool: 'get_project_structure', label: 'Explore · project structure', startedAt: 54, status: 'complete' }], timeline: [...second.timeline!, { id: 'e4', kind: 'activity', activityId: 'explore', createdAt: 54 }] }
    view.rerender(<AgentTimeline execution={third} />)
    expect(section.open).toBe(true)
    expect(section).toHaveTextContent('4 operations')
    expect(section.querySelectorAll('.agent-inline-activity-operations > li')).toHaveLength(4)
    expect(screen.getByLabelText('Listed: project structure (complete)')).toBeVisible()
  })

  it('shows only successful file mutations in the inline change summary', async () => {
    const execution: AgentExecution = { startedAt: 1, updatedAt: 3, status: 'complete', activities: [{ id: 'edit', tool: 'create_file', label: 'src/App.tsx', startedAt: 2, status: 'complete', changes: [
      { id: 'applied', path: 'src/App.tsx', status: 'applied', diff: '--- /dev/null\n+++ src/App.tsx\n@@ -1,0 +1,1 @@\n+export {}' },
      { id: 'proposed', path: 'src/Other.tsx', status: 'proposed', diff: '--- /dev/null\n+++ src/Other.tsx\n@@ -1,0 +1,1 @@\n+proposed' },
    ] }], timeline: [{ id: 'event', kind: 'activity', createdAt: 2, activityId: 'edit' }] }
    render(<AgentTimeline execution={execution} />)
    expect(screen.getByText(/Final combined changes · 1 file/)).toBeVisible()
    expect(screen.getByText(/Final combined changes · 1 file/).closest('details')?.open).toBe(false)
    const section = document.querySelector('.agent-inline-activity-group') as HTMLDetailsElement
    expect(section).toHaveTextContent('Created file')
    expect(section.querySelector(':scope > summary')).not.toHaveTextContent('+1')
    expect(section.querySelector(':scope > summary')).not.toHaveTextContent('−0')
    fireEvent.click(section.querySelector(':scope > summary')!)
    await waitFor(() => expect(section.querySelectorAll('.agent-inline-activity-operations > li')).toHaveLength(2))
    expect(screen.getByLabelText('Created: src/Other.tsx (proposed)')).toHaveTextContent('Proposed')
    const operationSummary = section.querySelector('.agent-timeline-operation > summary')!
    expect(operationSummary.closest('details')?.open).toBe(false)
    fireEvent.click(operationSummary)
    expect(section).toHaveTextContent('src/App.tsx')
    expect(section).toHaveTextContent('src/Other.tsx')
    expect(section).toHaveTextContent('+1')
    expect(section).toHaveTextContent('−0')
    fireEvent.click(section.querySelector('.agent-change > summary')!)
    expect(await screen.findByLabelText('diff code')).toHaveTextContent('+export {}')
    expect(screen.getByRole('button', { name: 'Revert this file' })).toBeVisible()
  })

  it('shows reported file paths beside verified diffs without inventing missing line counts', () => {
    const execution: AgentExecution = { startedAt: 1, updatedAt: 4, finishedAt: 4, status: 'complete', activities: [
      { id: 'cursor-edit', tool: 'edit_file', label: 'Edit `/workspace/docs/events.yaml`', startedAt: 2, finishedAt: 3, status: 'complete' },
      { id: 'cursor-edit-2', tool: 'edit_file', label: 'Edit `/workspace/docs/tickets/status.json`', startedAt: 3, finishedAt: 3, status: 'complete' },
      { id: 'cursor-edit-3', tool: 'edit_file', label: 'Edit `/workspace/docs/tickets/SNAPSHOT.md`', startedAt: 3, finishedAt: 3, status: 'complete' },
      { id: 'cursor-edit-verified', tool: 'edit_file', label: 'Edit `/workspace/docs/tickets/workflow.yaml`', startedAt: 3, finishedAt: 3, status: 'complete', changes: [{ id: 'verified', path: 'docs/tickets/workflow.yaml', status: 'applied', operation: 'create', diff: '--- /dev/null\n+++ docs/tickets/workflow.yaml\n@@ -0,0 +1,1 @@\n+verified' }] },
    ], timeline: [
      { id: 'activity', kind: 'activity', activityId: 'cursor-edit', createdAt: 2 },
      { id: 'response', kind: 'text', text: 'The file was edited.', createdAt: 4 },
    ] }
    render(<AgentTimeline execution={execution} workspaceRoot="/workspace" />)
    fireEvent.click(screen.getByText('Final combined changes · 4 files'))
    const card = document.querySelector('.agent-timeline-change-summary')!
    expect([...card.querySelectorAll('.agent-timeline-change-row > span > code')].map((code) => code.textContent)).toEqual([
      'docs/tickets/workflow.yaml', 'docs/events.yaml', 'docs/tickets/status.json', 'docs/tickets/SNAPSHOT.md',
    ])
    expect(screen.getByText(/Line totals above include captured diffs only/)).toBeVisible()
    expect(screen.getByText('+1', { selector: '.agent-timeline-change-summary > summary .agent-change-add' })).toBeVisible()
  })

  it('keeps group file counts local and the combined changes execution-wide', () => {
    const files = ['.tmp/dump.py', '.tmp/define.md', '.tmp/detail.md', 'events.yaml']
    const activities: AgentExecution['activities'] = files.map((path, index) => ({
      id: `edit-${index}`, tool: 'edit_file', label: `Edit · /workspace/docs/tickets/${path}`, startedAt: index + 1, status: 'complete',
      ...(index === 0 ? { changes: [{ id: 'dump-change', path: `docs/tickets/${path}`, operation: 'create' as const, status: 'applied' as const, diff: `--- /dev/null\n+++ docs/tickets/${path}\n@@ -0,0 +1,1 @@\n+file` }] } : {}),
    }))
    const execution: AgentExecution = { startedAt: 1, updatedAt: 9, finishedAt: 9, status: 'complete', activities, timeline: [
      { id: 'preface', kind: 'text', text: 'First chunk.', createdAt: 1 },
      { id: 'event-0', kind: 'activity', activityId: 'edit-0', createdAt: 2 },
      { id: 'progress', kind: 'text', text: 'Second chunk.', createdAt: 3 },
      ...activities.slice(1).map((activity, index) => ({ id: `event-${index + 1}`, kind: 'activity' as const, activityId: activity.id, createdAt: index + 4 })),
      { id: 'response', kind: 'text', text: 'Done.', createdAt: 9 },
    ] }
    render(<AgentTimeline execution={execution} workspaceRoot="/workspace" />)
    const groups = [...document.querySelectorAll('.agent-inline-activity-group')]
    expect(groups).toHaveLength(2)
    expect(groups[0].querySelector('.agent-inline-activity-summary')).toHaveTextContent('Created file')
    expect(groups[1].querySelector('.agent-inline-activity-summary')).toHaveTextContent('Updated files')
    expect(screen.getByText('Final combined changes · 4 files')).toBeVisible()
  })

  it('groups Git and computer actions in receipt order and retains command output', () => {
    const execution: AgentExecution = { startedAt: 1, updatedAt: 5, status: 'complete', activities: [
      { id: 'status', tool: 'codex.commandExecution', label: 'git --no-pager status --short', startedAt: 1, status: 'complete', fullOutput: 'clean' },
      { id: 'reasoning', tool: 'codex.reasoning', label: 'reasoning', startedAt: 2, status: 'complete' },
      { id: 'computer-1', tool: 'codex.cua_repl.js', label: 'Inspecting the screen', startedAt: 3, status: 'complete' },
      { id: 'computer-2', tool: 'codex.cua_repl.js', label: 'Reading window controls', startedAt: 4, status: 'error' },
    ] }
    render(<><AgentTimeline execution={execution} /><AgentActivity execution={execution} /></>)
    fireEvent.click(screen.getByText('Checked Git status · Captured a screenshot · Desktop interaction'))
    expect(document.querySelectorAll('.agent-inline-activity-operations > li')).toHaveLength(3)
    expect(screen.getByText('Captured a screenshot')).toBeVisible()
    expect(screen.queryByText(/Saved Command Log/)).toBeNull()
    expect(screen.getByLabelText('Desktop interaction: Reading window controls (error)')).toHaveTextContent('Failed')
    fireEvent.click(screen.getByLabelText('Checked Git status (complete)'))
    fireEvent.click(screen.getByText(/Output ·/))
    expect(screen.getByText('clean')).toBeVisible()
  })

  it('omits the redundant execution phase label above the running duration', () => {
    render(<AgentActivity execution={{ startedAt: 1, updatedAt: 4, status: 'working', streamPhase: 'streaming', activities: [] }} />)
    expect(screen.queryByText('Execution: streaming')).not.toBeInTheDocument()
  })
  it('shows recovery state and an exportable sanitized connection report without response content', () => {
    const execution: AgentExecution = { startedAt: 1, updatedAt: 2, status: 'working', streamPhase: 'recovering', activities: [],
      streamDiagnostics: [{ provider: 'chatgpt-subscription', model: 'gpt-6-sol', executionId: 'task-1', correlationId: '11111111-1111-4111-8111-111111111111',
        round: 3, stage: 'response_stream', kind: 'unexpected_eof', durationMs: 1500, completedTools: 105, fileChanges: 20, recoveryAttempt: 1, willRetry: true, abortReason: 'none' }],
    }
    render(<AgentActivity execution={execution} />)
    expect(screen.getByText('Reconnecting to ChatGPT from the last checkpoint…')).toBeVisible()
    fireEvent.click(screen.getByText('Connection diagnostics · 1 event'))
    expect(screen.getByRole('button', { name: 'Copy sanitized report' })).toBeVisible()
    expect(document.querySelector('.agent-stream-diagnostics')).toHaveTextContent('"completedTools": 105')
    expect(document.querySelector('.agent-stream-diagnostics')).toHaveTextContent('"fileChanges": 20')
  })

  it('uses real elapsed timestamps, preserves timers across operations and freezes on completion', () => {
    vi.useFakeTimers(); vi.setSystemTime(100_000)
    const execution: AgentExecution = { startedAt: 100_000, updatedAt: 100_000, status: 'working', activities: [] }
    const view = render(<><AgentDuration execution={execution} /><AgentActivity execution={execution} /></>)
    act(() => vi.advanceTimersByTime(5000))
    expect(screen.getByRole('timer')).toHaveTextContent('Working for 5s')
    view.rerender(<><AgentDuration execution={execution} /><AgentActivity execution={{ ...execution, recovery: { attempts: 1, continuing: true, reason: 'max_output_tokens', outputBudget: 65536, effort: 'low', pendingTools: [] } }} /></>)
    expect(screen.getByText(/Continuing task/)).toBeInTheDocument()
    expect(screen.getByRole('timer')).toHaveTextContent('Working for 5s')
    expect(vi.getTimerCount()).toBe(1)
    view.rerender(<><AgentDuration execution={execution} /><AgentActivity execution={{ ...execution, activities: [{ id: 'read', tool: 'read_file', label: 'Read app.ts', startedAt: 105_000, status: 'complete' }] }} /></>)
    act(() => { vi.setSystemTime(3_698_000); vi.advanceTimersByTime(1000) })
    expect(screen.getByRole('timer')).toHaveTextContent('Working for 59min 59s...')
    act(() => vi.advanceTimersByTime(1000))
    expect(screen.getByRole('timer')).toHaveTextContent('Working for 1hr 0min 0s...')
    view.rerender(<><AgentDuration execution={{ ...execution, status: 'complete', finishedAt: 3_700_000 }} /><AgentActivity execution={{ ...execution, status: 'complete', finishedAt: 3_700_000 }} /></>)
    act(() => vi.advanceTimersByTime(10_000))
    expect(screen.getByRole('timer')).toHaveTextContent('Worked for 1hr 0min 0s')
    expect(vi.getTimerCount()).toBe(0)
  })
})
