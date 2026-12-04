import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChatMessage as Message } from '../shared/chat'
import { ChatMessage } from '../src/features/chat/ChatMessage'

const mocks = vi.hoisted(() => ({ copyChatText: vi.fn(async () => ({ ok: true })) }))
vi.mock('../src/services/desktop', () => ({ desktop: { copyChatText: mocks.copyChatText } }))

const base = (id: string, content: string): Message => ({ id, role: 'user', content, status: 'complete', createdAt: 1 })
const longText = Array.from({ length: 80 }, (_, index) => `Paragraph ${index + 1} keeps the complete original prompt available.`).join('\n\n')
let scrollHeightDescriptor: PropertyDescriptor | undefined

beforeEach(() => {
  mocks.copyChatText.mockClear()
  scrollHeightDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollHeight')
  Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
    configurable: true,
    get() { return this.classList.contains('chat-user-message-content') ? (this.textContent?.length ?? 0) : 0 },
  })
})

afterEach(() => {
  if (scrollHeightDescriptor) Object.defineProperty(HTMLElement.prototype, 'scrollHeight', scrollHeightDescriptor)
  else delete (HTMLElement.prototype as unknown as { scrollHeight?: number }).scrollHeight
})

describe('collapsible user messages', () => {
  it('leaves short messages unchanged and collapses only overflowing user text', () => {
    const { rerender } = render(<ChatMessage message={base('short', 'A short message.')} canRetry={false} retryDisabled={false} onRetry={() => {}} />)
    expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull()

    rerender(<ChatMessage message={base('long', longText)} canRetry={false} retryDisabled={false} onRetry={() => {}} />)
    const toggle = screen.getByRole('button', { name: 'Show more' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByText(/Paragraph 80 keeps/)).toBeInTheDocument()
    expect(toggle.closest('.chat-user-message-collapse')).toHaveClass('is-collapsed', 'is-overflowing')
  })

  it('expands and collapses complete Markdown content with accessible controls', () => {
    const markdown = `# Long prompt\n\n**Important**\n\n${longText}\n\n\`\`\`ts\nconst complete = true\n\`\`\``
    const { container } = render(<ChatMessage message={base('markdown', markdown)} canRetry={false} retryDisabled={false} onRetry={() => {}} />)
    expect(screen.getByText('Important').tagName).toBe('STRONG')
    expect(container.querySelector('code')).toHaveTextContent('const complete = true')
    fireEvent.click(screen.getByRole('button', { name: 'Show more' }))
    const collapse = screen.getByRole('button', { name: 'Show less' })
    expect(collapse).toHaveAttribute('aria-expanded', 'true')
    expect(collapse.closest('.chat-user-message-collapse')).toHaveClass('is-expanded')
    fireEvent.click(collapse)
    expect(screen.getByRole('button', { name: 'Show more' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('tracks multiple messages independently and does not affect assistant responses', () => {
    render(<>
      <ChatMessage message={base('first', longText)} canRetry={false} retryDisabled={false} onRetry={() => {}} />
      <ChatMessage message={base('second', `${longText} second`)} canRetry={false} retryDisabled={false} onRetry={() => {}} />
      <ChatMessage message={{ ...base('assistant', longText), role: 'assistant' }} canRetry={false} retryDisabled={false} onRetry={() => {}} />
    </>)
    const toggles = screen.getAllByRole('button', { name: 'Show more' })
    expect(toggles).toHaveLength(2)
    fireEvent.click(toggles[0])
    expect(screen.getByRole('button', { name: 'Show less' })).toHaveAttribute('aria-controls', 'user-message-content-first')
    expect(toggles[1]).toHaveAttribute('aria-expanded', 'false')
    expect(within(screen.getByRole('article', { name: 'Athena message' })).queryByText('Show more')).toBeNull()
  })

  it('copies and edits the complete source while collapsed', async () => {
    const edit = vi.fn(async () => true)
    render(<ChatMessage message={base('actions', longText)} canRetry={false} retryDisabled={false} onRetry={() => {}} onEdit={edit} />)
    expect(screen.getByRole('button', { name: 'Show more' })).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Copy message' }))
    expect(mocks.copyChatText).toHaveBeenCalledWith({ text: longText })
    fireEvent.click(screen.getByRole('button', { name: 'Edit message' }))
    expect(screen.getByRole('textbox', { name: 'Edit message' })).toHaveValue(longText)
  })

  it('keeps inline attachments outside the collapsible text bubble', () => {
    const message: Message = { ...base('attachment', longText), attachments: [{ id: '00000000-0000-4000-8000-000000000001', name: 'Pasted text.txt', mime: 'text/plain', size: 20, kind: 'text', characters: 20, origin: 'paste' }] }
    const { container } = render(<ChatMessage message={message} sessionId="00000000-0000-4000-8000-000000000002" canRetry={false} retryDisabled={false} onRetry={() => {}} />)
    const attachment = screen.getByRole('button', { name: 'Preview Pasted text.txt' }).closest('.chat-message-attachments')
    expect(attachment).toBeTruthy()
    expect(container.querySelector('.chat-user-message-collapse')?.contains(attachment)).toBe(false)
    expect(screen.getByRole('button', { name: 'Show more' })).toBeVisible()
  })
})
