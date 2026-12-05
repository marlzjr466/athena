import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ChatMessage } from '../src/features/chat/ChatMessage'
import type { ChatMessage as Message } from '../shared/chat'
vi.mock('../src/services/desktop', () => ({ desktop: { copyChatText: vi.fn(async () => ({ ok: true })) } }))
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
    expect(screen.getByRole('status')).toHaveTextContent('Thinking')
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
    expect(screen.getByText('File read · Searched code')).toHaveClass('agent-status-shimmer')
    view.rerender(<ChatMessage message={{ ...reply, execution: { ...execution, streamPhase: 'waiting-approval' } }} canRetry retryDisabled onRetry={() => {}} />)
    expect(screen.getByText('Waiting for approval')).not.toHaveClass('agent-status-shimmer')
    expect(screen.getByText('File read · Searched code')).not.toHaveClass('agent-status-shimmer')
    const returned = { ...execution, activities: execution.activities.map(activity => ({ ...activity, status: 'complete' as const })) }
    view.rerender(<ChatMessage message={{ ...reply, execution: returned }} canRetry retryDisabled onRetry={() => {}} />)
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
    execution.timeline![0].question = { request, status: 'answered', resolvedAt: 3 }
    view.rerender(<ChatMessage message={{ ...reply, nativeCodexQuestion: undefined, execution }} sessionId="thread" canRetry retryDisabled onRetry={() => {}} />)
    expect(screen.getAllByText('Thinking...')).toHaveLength(1)

    const choice = 'Which option should I use?\n\n1. Current version\n2. New version'
    view.rerender(<ChatMessage message={{ ...reply, nativeCodexQuestion: undefined, content: choice,
      execution: { ...execution, timeline: [{ id: 'choice', kind: 'text', createdAt: 4, text: choice }] } }}
      sessionId="thread" canRetry retryDisabled onRetry={() => {}} />)
    expect(screen.getByRole('button', { name: 'Submit answer' })).toBeVisible()
    expect(screen.getAllByText('Waiting for your answer')).toHaveLength(1)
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
