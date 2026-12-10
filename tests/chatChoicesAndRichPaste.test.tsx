import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ChatChoices, parseChoiceInteraction, parseChoicePrompt } from '../src/features/chat/ChatChoices'
import { clipboardHtmlToMarkdown } from '../src/features/chat/richPaste'
import { ChatMessage } from '../src/features/chat/ChatMessage'
import type { ChatMessage as Message } from '../shared/chat'

vi.mock('../src/services/desktop', () => ({ desktop: { copyChatText: vi.fn(async () => ({ ok: true })) } }))
const assistant: Message = { id: 'answer', role: 'assistant', status: 'complete', content: 'Choose one:\n- Use React\n- Use Vue', createdAt: 1 }

describe('assistant choice prompts', () => {
  it('recognizes single and multiple choices but leaves ordinary lists alone', () => {
    expect(parseChoicePrompt('Choose one:\n1. React\n2. Vue')).toEqual({ mode: 'single', options: ['React', 'Vue'] })
    expect(parseChoicePrompt('Which features? Select all that apply:\n- Search\n- Export')).toEqual({ mode: 'multiple', options: ['Search', 'Export'] })
    expect(parseChoicePrompt('Implementation steps:\n- Inspect\n- Test')).toBeNull()
    expect(parseChoicePrompt('Choose one:\n- React\n- Other')).toEqual({ mode: 'single', options: ['React'] })
  })
  it('recognizes the Figma clarification despite an example in the question and preserves option order', () => {
    const result = parseChoiceInteraction('Trace: verified.\n\nIs there a Figma screen or BA mockup (for example an HTML file) for this Checker view?\n\nChoose one:\n\n- Yes — I’ll point to the file or link\n\n- No — design the UI from the written spec (`ui_source: generated`)', { conversationId: 'session-1', messageId: 'answer-1' })
    expect(result?.interaction.question).toContain('Is there a Figma screen')
    expect(result?.interaction.options).toEqual(['Yes — I’ll point to the file or link', 'No — design the UI from the written spec (ui_source: generated)'])
    expect(result?.bodyContent).toBe('Trace: verified.')
  })
  it('recognizes explicit status choices but leaves rhetorical questions and prose lists alone', () => {
    expect(parseChoiceInteraction('Which status should I follow?\n\nChoose one:\n- Treat `events.yaml` as current\n- Treat `workflow.yaml` as current\n- Something else (say what)', { conversationId: 's', messageId: 'm' })?.interaction.options).toEqual(['Treat events.yaml as current', 'Treat workflow.yaml as current', 'Something else (say what)'])
    expect(parseChoiceInteraction('Have you considered this?\n- First step\n- Second step', { conversationId: 's', messageId: 'm' })).toBeNull()
    expect(parseChoiceInteraction('Implementation steps:\n- Inspect\n- Test', { conversationId: 's', messageId: 'm' })).toBeNull()
  })
  it('recognizes the reported question after a lead-in and keeps later prose outside the card', () => {
    const result = parseChoiceInteraction(
      'Your phone currently uses Supabase Cloud. Where should the 20 products go? I’m counting 10 flash deals.\n- Local development database\n- Live Supabase catalog\n\nUse your approved listings.',
      { conversationId: 's', messageId: 'm' },
    )
    expect(result?.interaction).toMatchObject({ question: 'Where should the 20 products go?', options: ['Local development database', 'Live Supabase catalog'], allowOther: true })
    expect(result?.bodyContent).toContain('Supabase Cloud.')
    expect(result?.followingContent).toBe('Use your approved listings.')
    expect(parseChoicePrompt('```markdown\nWhere should the products go?\n- Local\n- Live\n```')).toBeNull()
    expect(parseChoicePrompt('Which files should I inspect?\n\n- [ ] First file\n- [ ] Second file')).toBeNull()
    expect(parseChoicePrompt('What changed?\n- The main view\n- The tests')).toBeNull()
  })
  it('renders a permission question and restores its explicitly chosen option from chat history', () => {
    const lead = 'The checks passed. The plan also requires browser captures at both widths.'
    const question = 'May I close Slice 11 with the live results and automated coverage, documenting the missing captures and anonymous revisit?'
    const text = `${lead} ${question}\n- Close with this evidence\n- Keep the original requirements\n\n`
    const notice = 'Browser verification paused after repeated failures or identical observations.'
    const execution: NonNullable<Message['execution']> = {
      startedAt: 1, updatedAt: 6, status: 'error', activities: [], browserBlocked: true, budgetNotice: notice,
      timeline: [
        {id:'prompt',kind:'text',createdAt:2,text},
        {id:'input',kind:'user-input',createdAt:4,delivery:'accepted',text:'- Close with this evidence'},
        {id:'final',kind:'text',createdAt:5,text:'Recorded the missing captures.'},
      ],
    }
    render(<ChatMessage message={{...assistant,execution,status:'error',content:text,error:notice+' Automatic continuation is unavailable.'}}
      sessionId="s" canRetry={false} retryDisabled={false} onRetry={() => {}} />)
    expect(screen.getByRole('group', {name:question})).toBeVisible()
    expect(screen.getByRole('radio', {name:'Close with this evidence'})).toBeChecked()
    expect(screen.getByRole('button', {name:'Choice sent'})).toBeDisabled()
    expect(within(screen.getByRole('article', {name:'Your message'})).queryByRole('list')).toBeNull()
    expect(screen.getAllByText(/Browser verification paused/)).toHaveLength(1)
    expect(screen.getByRole('alert')).toHaveTextContent(notice)
    expect(screen.queryByText(/automatic continuation/i)).toBeNull()
    expect(screen.getByText(lead)).toBeVisible()
  })
  it('shows radio choices and sends the selected answer', async () => {
    const send = vi.fn(async () => true)
    render(<ChatMessage message={assistant} canRetry={false} retryDisabled={false} onRetry={() => {}} onAnswerChoice={send} />)
    const article = screen.getByRole('article', { name: 'Athena message' })
    expect(within(article).getAllByRole('radio')).toHaveLength(3)
    fireEvent.click(screen.getByRole('radio', { name: 'Use Vue' }))
    fireEvent.click(screen.getByRole('button', { name: 'Submit answer' }))
    await waitFor(() => expect(send).toHaveBeenCalledWith('Use Vue'))
  })
  it('renders one answer card for the reported Figma question without duplicating the markdown options', () => {
    const message: Message = { ...assistant, id: 'figma-question', content: 'Is there a Figma screen or BA mockup (for example an HTML file) for this Checker view?\n\nChoose one:\n- Yes — I’ll point to the file or link\n- No — design the UI from the written spec (`ui_source: generated`)' }
    render(<ChatMessage message={message} canRetry={false} retryDisabled={false} onRetry={() => {}} onAnswerChoice={vi.fn(async () => true)} />)
    expect(screen.getByRole('group', { name: /Is there a Figma screen/ })).toBeVisible()
    expect(screen.getAllByText(/Yes — I’ll point to the file or link/)).toHaveLength(1)
    expect(screen.getAllByText(/No — design the UI from the written spec/)).toHaveLength(1)
  })
  it('supports multiple selections and requires an explanation for Other', async () => {
    const send = vi.fn(async () => true)
    render(<ChatChoices interaction={{ id: 'choice', conversationId: 's', messageId: 'm', type: 'choice', question: 'Select all that apply', mode: 'multiple', options: ['Search', 'Export'], freeTextOptions: [], allowOther: true, status: 'pending' }} disabled={false} onAnswer={send} />)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Search' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Other' }))
    expect(screen.getByRole('button', { name: 'Submit answer' })).toBeDisabled()
    fireEvent.change(screen.getByRole('textbox', { name: 'Explain your choice' }), { target: { value: 'Add filters' } })
    fireEvent.click(screen.getByRole('button', { name: 'Submit answer' }))
    await waitFor(() => expect(send).toHaveBeenCalledWith('Search\n\nOther: Add filters'))
  })
  it('renders the stored interaction as answered after restoration', () => {
    render(<ChatChoices interaction={{ id: 'choice', conversationId: 's', messageId: 'm', type: 'choice', question: 'Which?', mode: 'single', options: ['A', 'B'], freeTextOptions: [], allowOther: false, status: 'answered', answerMessageId: 'answer', answer: 'B' }} disabled onAnswer={vi.fn(async () => true)} />)
    expect(screen.getByRole('radio', { name: 'B' })).toBeChecked()
    expect(screen.getByRole('button', { name: 'Choice sent' })).toBeDisabled()
    expect(screen.getByText('Answer sent: B')).toBeVisible()
  })
})

it('keeps the options disabled until the streaming list ends', () => {
  const partial = 'Which color should I use?\n- Amber\n- In'
  function view(text: string) {
    const message: Message = { ...assistant, content: text, status: 'streaming', execution: {
      startedAt: 1, updatedAt: 2, status: 'working', activities: [],
      timeline: [{ id: 'question', kind: 'text', createdAt: 2, text }],
    } }
    return <ChatMessage message={message} sessionId="chat-a" canRetry={false} retryDisabled onRetry={() => {}} />
  }
  const { rerender } = render(view(partial))
  expect(screen.getByRole('radio', { name: 'Amber' })).toBeDisabled()
  rerender(view(partial + 'digo\n\n'))
  expect(screen.getByRole('radio', { name: 'Indigo' })).toBeEnabled()
})

describe('safe rich clipboard content', () => {
  it('preserves paragraphs, line breaks, nested lists, emphasis, and links as Markdown', () => {
    const markdown = clipboardHtmlToMarkdown('<p>Hello<br>world <strong>bold</strong></p><ol><li>First</li><li>Second<ul><li>Nested</li></ul></li></ol><p><a href="https://example.com/docs">Docs</a></p>')
    expect(markdown).toContain('Hello  \nworld **bold**')
    expect(markdown).toContain('1. First\n2. Second\n  - Nested')
    expect(markdown).toContain('[Docs](https://example.com/docs)')
  })
  it('drops executable and unsafe HTML while preserving text', () => {
    const markdown = clipboardHtmlToMarkdown('<p>Safe <a href="javascript:alert(1)">label</a></p><script>alert(1)</script><img src="https://example.com/tracker">')
    expect(markdown).toContain('Safe label')
    expect(markdown).not.toMatch(/javascript:|script|tracker|alert/)
  })
  it('renders formatted user messages without executing HTML', () => {
    const { container } = render(<ChatMessage message={{ ...assistant, role: 'user', content: 'Intro\n\n- First\n- **Second**\n\n<script>alert(1)</script>' }} canRetry={false} retryDisabled={false} onRetry={() => {}} />)
    expect(container.querySelectorAll('.chat-message.user li')).toHaveLength(2)
    expect(screen.getByText('Second').tagName).toBe('STRONG')
    expect(container.querySelector('script')).toBeNull()
  })
  it('converts rich clipboard content while editing a user message', () => {
    render(<ChatMessage message={{ ...assistant, role: 'user', content: 'Before after' }} canRetry={false} retryDisabled={false} onRetry={() => {}} onEdit={vi.fn(async () => true)} />)
    fireEvent.click(screen.getByRole('button', { name: 'Edit message' }))
    const input = screen.getByRole('textbox', { name: 'Edit message' }) as HTMLTextAreaElement
    input.setSelectionRange(7, 7)
    fireEvent.paste(input, { clipboardData: { getData: (type: string) => type === 'text/html' ? '<p><em>formatted</em><br>next line</p>' : 'formatted next line' } })
    expect(input.value).toContain('Before *formatted*  \nnext lineafter')
  })
})

it('keeps a streaming choice separate from an ordinary list and submits through the active turn', async () => {
  const text = 'Which label should I use? The exact wording will help me verify it.\n- Amber\n- Indigo'
  expect(parseChoicePrompt('Which label should I use?\nHere are the completed steps:\n- Build\n- Test')).toBeNull()
  const { desktop } = await import('../src/services/desktop')
  const route = vi.fn(async () => ({ok:true}))
  Object.assign(desktop,{chatSession:route})
  const execution: NonNullable<Message['execution']> = {
    startedAt:1,updatedAt:3,status:'working',
    activities:[{id:'read',tool:'read_file',label:'Read file',startedAt:3,status:'running'}],
    timeline:[{id:'progress',kind:'text',createdAt:2,text}, {id:'read-event',kind:'activity',createdAt:3,activityId:'read'}],
  }
  const message: Message = {...assistant,status:'streaming',content:text,execution}
  const normalSend = vi.fn(async () => true)
  const renderMessage = (updated = message) => <ChatMessage message={updated} sessionId="chat-a" canRetry={false} retryDisabled onRetry={() => {}} onAnswerChoice={normalSend}/>
  const view = render(renderMessage())
  expect(screen.getByText('The exact wording will help me verify it.')).toBeVisible()
  expect(screen.getByText('Waiting for your answer')).toBeVisible()
  expect(screen.queryByText('Thinking...')).toBeNull()
  const submit = screen.getByRole('button',{name:'Submit answer'})
  expect(submit).toBeDisabled()
  fireEvent.click(screen.getByRole('radio',{name:'Indigo'}))
  const newerProgress = { ...execution, timeline: [...execution.timeline!, { id:'progress-2',kind:'text' as const,text:'I can check the labels in the meantime.',createdAt:4 }] }
  view.rerender(renderMessage({...message, execution: newerProgress}))
  expect(screen.getByRole('radio',{name:'Indigo'})).toBeChecked()
  expect(screen.getAllByText('Indigo')).toHaveLength(1)
  fireEvent.click(submit)
  fireEvent.click(submit)
  await waitFor(() => expect(route).toHaveBeenCalledWith(expect.objectContaining({action:'turn-input',id:'chat-a',executionId:message.id,text:'Indigo'})))
  expect(normalSend).not.toHaveBeenCalled()
  expect(route).toHaveBeenCalledOnce()
  expect(screen.queryByText('Answered')).toBeNull()
  for (const delivery of ['queued', 'accepted'] as const) {
    view.rerender(renderMessage({...message, execution:{...execution, timeline:[...execution.timeline!, {
      id:'receipt',kind:'user-input',createdAt:4,text:'Indigo',choicePrompt:text,delivery,
    }]}}))
    expect(screen.getByRole('radio',{name:'Indigo'})).toBeDisabled()
    const receipt = screen.getByRole('article',{name:'Your message'})
    expect(receipt).toHaveClass('chat-message','user')
    expect(receipt.querySelector('.chat-message-content')).toHaveTextContent('Indigo')
    if (delivery === 'queued') expect(screen.queryByText('Answered')).toBeNull()
    else expect(screen.getByText('Answered')).toBeVisible()
  }
})
