import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ChatMessage } from '../src/features/chat/ChatMessage'
import type { ChatMessage as Message, GeneratedArtifact } from '../shared/chat'
import type { TimelineEvent } from '../shared/agent'
vi.mock('../src/services/desktop', () => ({ desktop: {
  copyChatText: vi.fn(async () => ({ ok: true })),
  chatContext: vi.fn(async () => ({ ok: true, assetUrl: 'athena://artifact/fixture' })),
} }))
const message: Message = { id: 'one', role: 'user', content: 'Hello\nWorld', status: 'complete', createdAt: 1 }
describe('conversation message presentation', () => {
  it('keeps accessible role labels without visible author headings', () => {
    const { container } = render(<ChatMessage message={message} canRetry={false} retryDisabled={false} onRetry={() => {}} />)
    expect(screen.getByRole('article', { name: 'Your message' })).toHaveClass('user')
    expect(container.querySelector('header')).toBeNull()
    expect(screen.queryByText('YOU')).toBeNull()
    expect(screen.queryByText('ATHENA')).toBeNull()
    expect(screen.getByRole('button', { name: 'Copy message' })).toBeVisible()
    expect(screen.getByRole('article', { name: 'Your message' })).not.toContainElement(screen.getByRole('button', { name: 'Copy message' }))
    expect(container.querySelector('footer')).toBeNull()
  })
  it('highlights only persisted, resolved slash commands and leaves ordinary slash text plain', () => {
    const recognized: Message = { ...message, content: '/platform-spec MBM-11559', command: { id: 'project:one', name: '/platform-spec', source: 'Claude Project', arguments: 'MBM-11559' } }
    const { container, rerender } = render(<ChatMessage message={recognized} canRetry={false} retryDisabled={false} onRetry={() => {}} />)
    expect(container.querySelector('.chat-sent-command')).toHaveTextContent('/platform-spec')
    expect(screen.getByRole('article', { name: 'Your message' })).toHaveClass('user')
    expect(container.querySelector('.chat-sent-command svg')).toBeTruthy()
    expect(screen.getByText(/MBM-11559/)).toBeVisible()
    rerender(<ChatMessage message={{ ...recognized, command: undefined }} canRetry={false} retryDisabled={false} onRetry={() => {}} />)
    expect(container.querySelector('.chat-sent-command')).toBeNull()
  })
  it('places editing outside the user bubble and still resends', async () => {
    const edit = vi.fn(async () => true)
    render(<ChatMessage message={message} canRetry={false} retryDisabled={false} onRetry={() => {}} onEdit={edit} />)
    const button = screen.getByRole('button', { name: 'Edit message' })
    expect(screen.getByRole('article', { name: 'Your message' })).not.toContainElement(button)
    fireEvent.click(button)
    fireEvent.change(screen.getByRole('textbox', { name: 'Edit message' }), { target: { value: 'Updated' } })
    fireEvent.submit(screen.getByRole('button', { name: 'Save & resend' }).closest('form')!)
    expect(edit).toHaveBeenCalledWith('Updated')
    await screen.findByRole('button', { name: 'Edit message' })
  })
  it('renders assistant Markdown and preserves retry', () => {
    const retry = vi.fn()
    render(<ChatMessage message={{ ...message, role: 'assistant', content: '**Hello**' }} canRetry retryDisabled={false} onRetry={retry} />)
    expect(screen.getByRole('article', { name: 'Athena message' })).toHaveClass('assistant')
    expect(screen.getByText('Hello').tagName).toBe('STRONG')
    expect(screen.getByRole('button', { name: 'Copy message' })).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Retry response' }))
    expect(retry).toHaveBeenCalledOnce()
  })
  it('shows an early streaming indicator and no premature copy or retry', () => {
    render(<ChatMessage message={{ ...message, role: 'assistant', content: '', status: 'streaming' }} canRetry retryDisabled onRetry={() => {}} />)
    expect(screen.getByRole('status')).toHaveTextContent(/^Thinking\.\.\.$/)
    expect(screen.getByText('Thinking...')).toHaveClass('agent-status-shimmer')
    expect(screen.queryByRole('button')).toBeNull()
  })
  it('moves the shimmer to the latest activity after commentary and clears it on completion', () => {
    const reply: Message = { ...message, role: 'assistant', content: 'Checking the result.', status: 'streaming' }
    const execution: NonNullable<Message['execution']> = { startedAt: 1, updatedAt: 5, status: 'working', streamPhase: 'waiting-model', activities: [
      { id: 'terminal', tool: 'codex.commandExecution', label: 'npm test', startedAt: 2, status: 'complete' },
      { id: 'read', tool: 'codex.commandExecution', label: "sed -n '1,30p' src/app.ts && rg TODO src", commandParts: [{ kind: 'read', path: 'src/app.ts' }, { kind: 'search', query: 'TODO', path: 'src' }], startedAt: 4, status: 'running' },
    ], timeline: [
      { id: 'first', kind: 'activity', activityId: 'terminal', createdAt: 2 },
      { id: 'progress', kind: 'text', text: reply.content, createdAt: 3 },
      { id: 'latest', kind: 'activity', activityId: 'read', createdAt: 4 },
    ] }
    const view = render(<ChatMessage message={{ ...reply, execution }} canRetry retryDisabled onRetry={() => {}} />)
    expect(screen.queryByText('Thinking...')).toBeNull()
    expect(screen.getByText('Ran tests')).not.toHaveClass('agent-status-shimmer')
    expect(screen.getByText("Running sed -n '1,30p' src/app.ts && rg TODO src")).toHaveClass('agent-status-shimmer')
    view.rerender(<ChatMessage message={{ ...reply, execution: { ...execution, streamPhase: 'waiting-approval' } }} canRetry retryDisabled onRetry={() => {}} />)
    expect(screen.getByText('Waiting for approval')).not.toHaveClass('agent-status-shimmer')
    expect(screen.getByText('File read · Searched code')).not.toHaveClass('agent-status-shimmer')
    const returned = { ...execution, activities: execution.activities.map(activity => ({ ...activity, status: 'complete' as const })) }
    view.rerender(<ChatMessage message={{ ...reply, execution: returned }} canRetry retryDisabled onRetry={() => {}} />)
    expect(screen.queryByText('Thinking...')).toBeNull()
    expect(screen.getByText('Searched code TODO')).toHaveClass('agent-status-shimmer')
    const afterProgress = { ...returned, timeline: [
      ...returned.timeline!, { id: 'update', kind: 'text' as const, text: 'The check passed.', createdAt: 5 },
    ] }
    view.rerender(<ChatMessage message={{ ...reply, execution: afterProgress }} canRetry retryDisabled onRetry={() => {}} />)
    expect(screen.getByText('Read file · Searched code')).not.toHaveClass('agent-status-shimmer')
    expect(screen.getAllByText('Thinking...')).toHaveLength(1)
    expect(screen.getByText('Thinking...').compareDocumentPosition(screen.getByRole('timer')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    for (const [status, executionStatus] of [['error', 'error'], ['stopped', 'cancelled']] as const) {
      view.rerender(<ChatMessage message={{ ...reply, status, execution: { ...returned, status: executionStatus } }} canRetry retryDisabled onRetry={() => {}} />)
      expect(screen.queryByText('Thinking...')).toBeNull()
    }
    view.rerender(<ChatMessage message={{ ...reply, execution: { ...returned, streamPhase: 'disconnected' } }} canRetry retryDisabled onRetry={() => {}} />)
    expect(screen.queryByText('Thinking...')).toBeNull()
    view.rerender(<ChatMessage message={{ ...reply, status: 'complete', execution: { ...execution, status: 'complete' } }} canRetry retryDisabled onRetry={() => {}} />)
    expect(view.container.querySelector('.agent-live-status')).toBeNull()
    expect(view.container.querySelector('.agent-status-shimmer')).toBeNull()
  })
  it('uses the question status once and resumes Thinking after acknowledgment', () => {
    const request = { requestId: 'question', questions: [{ id: 'q', question: 'Which option should I use?', isSecret: false, options: null }] }
    const reply: Message = { ...message, role: 'assistant', content: '', status: 'streaming', nativeCodexQuestion: request }
    const execution: NonNullable<Message['execution']> = {
      startedAt: 1, updatedAt: 2, status: 'working', activities: [],
      timeline: [{ id: 'question-event', kind: 'question', createdAt: 2, question: { request, status: 'pending' } }],
    }
    const view = render(<ChatMessage message={{ ...reply, execution }} sessionId="thread" canRetry retryDisabled onRetry={() => {}} />)
    expect(screen.getAllByText('Waiting for your answer')).toHaveLength(1)
    expect(screen.queryByText('Thinking...')).toBeNull()
    execution.timeline![0].question = { request, status: 'submitted' }
    view.rerender(<ChatMessage message={{ ...reply, execution }} sessionId="thread" canRetry retryDisabled onRetry={() => {}} />)
    expect(screen.getAllByText('Awaiting acknowledgment')).toHaveLength(1)
    expect(screen.queryByText('Thinking...')).toBeNull()
    execution.timeline![0].question = { request, status: 'answered', resolvedAt: 3, answers: { q: { answers: ['Continue with desktop verification'] } } }
    view.rerender(<ChatMessage message={{ ...reply, nativeCodexQuestion: undefined, execution }} sessionId="thread" canRetry retryDisabled onRetry={() => {}} />)
    expect(screen.getAllByText('Thinking...')).toHaveLength(1)
    expect(screen.getByRole('article', { name: 'Your message' }).querySelector('.chat-message-content')).toHaveTextContent('Continue with desktop verification')

    const choice = 'Which option should I use?\n\n1. Current version\n2. New version'
    view.rerender(<ChatMessage message={{ ...reply, nativeCodexQuestion: undefined, content: choice,
      execution: { ...execution, timeline: [{ id: 'choice', kind: 'text', createdAt: 4, text: choice }] } }}
      sessionId="thread" canRetry retryDisabled onRetry={() => {}} />)
    expect(screen.getByRole('button', { name: 'Submit answer' })).toBeVisible()
    expect(screen.getAllByText('Waiting for your answer')).toHaveLength(1)
    expect(screen.queryByText('Thinking...')).toBeNull()
  })
  it('places generated images, videos, GIFs and documents between stable activity groups', async () => {
    const getArtifact = (id: string, name: string, mimeType: string): GeneratedArtifact =>
      ({ id, name, mimeType, createdAt: 99, size: 68, storageKey: id })
    const artifacts = [
      getArtifact('image-1', 'Storefront.png', 'image/png'),
      getArtifact('image-2', 'Interior.png', 'image/png'),
      getArtifact('video', 'Walkthrough.mp4', 'video/mp4'),
      getArtifact('pdf', 'Receipt.pdf', 'application/pdf'),
      getArtifact('gif', 'Preview.gif', 'image/gif'),
    ]
    const artifactEvent = (artifactId: string, createdAt: number): TimelineEvent =>
      ({ id: `received-${artifactId}`, kind: 'artifact', artifactId, createdAt })
    const operationEvent = (activityId: string, createdAt: number): TimelineEvent =>
      ({ id: `started-${activityId}`, kind: 'activity', activityId, createdAt })
    const events: TimelineEvent[] = [
      { id: 'intro', kind: 'text', text: 'Preparing previews.', createdAt: 1 },
      operationEvent('first', 2), artifactEvent('image-1', 3), artifactEvent('image-2', 4), operationEvent('second', 5),
      { id: 'progress', kind: 'text', text: 'The preview is ready.\n\n```txt\nOK\n```', createdAt: 6 },
      artifactEvent('video', 7), operationEvent('third', 8), artifactEvent('pdf', 9), operationEvent('fourth', 10),
      artifactEvent('gif', 11), operationEvent('last', 12),
    ]
    const operations: NonNullable<Message['execution']>['activities'] = [
      { id: 'first', tool: 'execute_command', label: 'render-previews', startedAt: 2, status: 'running' },
      { id: 'second', tool: 'read_file', label: 'Read · preview.txt', startedAt: 5, status: 'complete' },
      { id: 'third', tool: 'search_files', label: 'Find previews', startedAt: 8, status: 'complete' },
      { id: 'fourth', tool: 'execute_command', label: 'check-output', startedAt: 10, status: 'complete' },
      { id: 'last', tool: 'read_file', label: 'Read · final.txt', startedAt: 12, status: 'complete' },
    ]
    const reply = (count: number, settled = false, lateCompletion = false) => <ChatMessage sessionId="conversation"
      message={{ ...message, role: 'assistant', content: 'Preparing previews.', status: settled ? 'complete' : 'streaming',
        artifacts: artifacts.filter(artifact => events.slice(0, count).some(event => event.artifactId === artifact.id)),
        execution: { startedAt: 1, updatedAt: 15, status: settled ? 'complete' : 'working', finishedAt: settled ? 15 : undefined,
          timeline: JSON.parse(JSON.stringify(events.slice(0, count))),
          activities: operations.filter(operation => events.slice(0, count).some(event => event.activityId === operation.id))
            .map(operation => operation.id === 'first' && lateCompletion ? { ...operation, status: 'complete', finishedAt: 7 }
              : !settled && events[count - 1]?.activityId === operation.id ? { ...operation, status: 'running' } : operation),
        },
      }} canRetry={false} retryDisabled={false} onRetry={() => {}} />
    const view = render(reply(2))
    const groups = () => [...view.container.querySelectorAll('.agent-inline-activity-group')]
    const media = () => [...view.container.querySelectorAll('.chat-artifacts')]
    const headerShimmers = (group: Element) => !!group.querySelector('.agent-inline-activity-summary.agent-status-shimmer')
    const precedes = (first: Node, second: Node) => expect(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    const original = groups()[0]
    expect(headerShimmers(original)).toBe(true)
    fireEvent.click(original.querySelector('summary')!)
    view.rerender(reply(3))
    const firstOutput = media()[0]
    precedes(original, firstOutput)
    precedes(firstOutput, screen.getByText('Running tools...'))
    expect(headerShimmers(original)).toBe(false)
    view.rerender(reply(5))
    expect(media()[0]).toBe(firstOutput)
    expect(firstOutput.querySelectorAll('figure')).toHaveLength(2)
    precedes(firstOutput, groups()[1])
    expect(headerShimmers(groups()[1])).toBe(true)
    expect(screen.queryByText('Thinking...')).toBeNull()
    view.rerender(reply(7, false, true))
    expect(groups()[0]).toBe(original)
    expect(original).toHaveAttribute('open')
    const video = media()[1]
    await waitFor(() => expect(video.querySelector('video')).toBeInTheDocument())
    precedes(video, screen.getByText('Thinking...'))
    precedes(screen.getByText('Thinking...'), screen.getByRole('timer'))
    expect(groups().some(headerShimmers)).toBe(false)
    view.rerender(reply(12))
    for (const [index, output] of media().entries()) precedes(output, groups()[index + 1])
    expect(view.container.querySelectorAll('.chat-generated-image')).toHaveLength(4)
    expect(screen.getByRole('button', { name: 'Save Receipt.pdf' })).toBeVisible()
    view.rerender(reply(12, true, true))
    expect(groups()[0]).toBe(original)
    expect(groups().some(headerShimmers)).toBe(false)
    expect(screen.queryByText('Thinking...')).toBeNull()
  })
  it('places duration before the footer, omits source evidence and usage panels, and puts time beside AI actions', () => {
    const execution: NonNullable<Message['execution']> = {
      startedAt: 1_000, updatedAt: 9_000, finishedAt: 9_000, status: 'complete', activities: [],
      contextUsage: {
        inputTokens: 100, outputTokens: 20, totalTokens: 120, contextTokens: 120, contextWindow: 10_000,
        remainingTokens: 9_880, toolTokens: 0, estimated: true, contextEstimated: true,
        modelLimitsVerified: false, estimatedCostUsd: null, compactions: 0, status: 'ready', show: true,
        lastResponse: { inputTokens: 100, outputTokens: 20, reasoningTokens: null, toolArgumentChars: 0, outputBudget: 500 },
      },
    }
    const aiMessage: Message = {
      ...message, role: 'assistant', content: 'Answer text', execution,
      sources: [{ workspace: 'Project', path: 'src/main.ts', start: 3, end: 8 }],
    }
    const { container } = render(<ChatMessage message={aiMessage} canRetry={false} retryDisabled={false} onRetry={() => {}} />)
    const article = screen.getByRole('article', { name: 'Athena message' })
    expect(screen.queryByText('Source Evidence · 1 files')).toBeNull()
    expect(article.querySelector('.chat-sources')).toBeNull()
    const duration = article.querySelector('.agent-duration')!
    expect(duration.compareDocumentPosition(article.querySelector('footer')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.queryByText(/Latest response usage/i)).toBeNull()
    expect(screen.queryByText(/Context:/i)).toBeNull()
    const footer = article.querySelector('footer')!
    expect(footer).toContainElement(footer.querySelector('time'))
    expect(within(footer).getByRole('button', { name: 'Copy message' })).toBeVisible()
    expect(container.querySelectorAll('time')).toHaveLength(1)
  })
  it('shows a saved assistant warning without rendering source evidence', () => {
    const aiMessage: Message = {
      ...message, role: 'assistant', status: 'error', content: 'The task could not finish.',
      error: 'Review completed operations before resuming.',
      sources: [{ workspace: 'Project', path: 'src/main.ts', start: 3, end: 8 }],
    }
    const { container } = render(<ChatMessage message={aiMessage} canRetry retryDisabled={false} onRetry={() => {}} />)
    const warning = screen.getByRole('alert')
    expect(warning).toHaveTextContent(aiMessage.error!)
    expect(container.querySelector('.chat-sources')).toBeNull()
  })
  it('shows themed tooltips on pointer hover and keyboard focus, and omits user timestamps', async () => {
    render(<ChatMessage message={message} canRetry={false} retryDisabled={false} onRetry={() => {}} onEdit={vi.fn(async () => true)} />)
    const copy = screen.getByRole('button', { name: 'Copy message' })
    fireEvent.mouseEnter(copy.parentElement!)
    expect(await screen.findByRole('tooltip', { name: 'Copy message' })).toBeVisible()
    fireEvent.mouseLeave(copy.parentElement!)
    expect(screen.queryByRole('tooltip')).toBeNull()

    const edit = screen.getByRole('button', { name: 'Edit message' })
    fireEvent.focus(edit)
    expect(await screen.findByRole('tooltip', { name: 'Edit and resend' })).toBeVisible()
    expect(screen.queryByText(/\d{1,2}:\d{2}/)).toBeNull()
    expect(copy).toHaveClass('chat-icon-action')
    expect(edit).toHaveClass('chat-icon-action')
    expect(copy.querySelector('svg')).toHaveAttribute('width', '16')
    expect(edit.querySelector('svg')).toHaveAttribute('width', '16')
    expect(screen.getByLabelText('Message actions')).toHaveClass('chat-user-actions')
  })
})
