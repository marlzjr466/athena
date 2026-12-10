// @vitest-environment node
import { randomUUID } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ConversationRepository } from '../electron/main/ai/conversationRepository'
import { describe, expect, it, vi } from 'vitest'
import { ChatController } from '../electron/main/ai/chatController'
import { ChatError, type AIProvider, type StreamOptions } from '../electron/main/ai/AIProvider'
import { chatExecutionProvider, executionEngine, type AccountProvider, type AccountRoute } from '../shared/unifiedAccounts'
import type { ChatMessage } from '../shared/chat'

const model = 'shared-model-id'
const routes: AccountRoute[] = [
  { provider: 'subscription', accountId: 'codex-local' },
  { provider: 'subscription', accountId: 'existing-chatgpt-account' },
  { provider: 'cursor', accountId: 'cursor' },
  { provider: 'claude-api', accountId: 'claude-api' },
  { provider: 'antigravity', accountId: 'antigravity' },
  { provider: 'copilot', accountId: 'copilot-account' },
  { provider: 'cloud', accountId: 'openai-api' },
  { provider: 'third-party', accountId: 'first-connection' },
  { provider: 'third-party', accountId: 'second-connection' },
  { provider: 'local', accountId: 'athena-llama' },
]
const prepared = { attachments: [], repositoryText: '', sources: [] }

function setup(repository?: ConversationRepository) {
  const history = vi.fn(async () => [])
  const calls: { route?: AccountRoute; stream?: StreamOptions; messages?: ChatMessage[] }[] = []
  const release = new Map<string, () => void>()
  const disabled = new Set<string>()
  const chat = new ChatController({
    executionProvider: session => chatExecutionProvider(session.config.accountRoute, 'local'),
    nativeExecution: session => session.config.accountRoute?.provider === 'subscription',
    changed() {}, phase() {}, maxConcurrent: () => 2,
    nativeHistory: history,
    prepareACPAttachments: async () => [],
    prepareNative: async () => ({ cwd: '/test-codex', writableRoots: [], context: prepared }),
    provider: async (config, options): Promise<AIProvider> => {
      const route = config.accountRoute
      expect(options?.executionProvider).toBe(route?.provider ?? 'local')
      if (route && disabled.has(route.accountId)) throw new ChatError('This account is disabled.')
      const call = { route, stream: undefined as StreamOptions | undefined, messages: undefined as ChatMessage[] | undefined }
      calls.push(call)
      return {
        ...(route?.provider === 'third-party' ? { inferenceConfiguration:{name:route.accountId,toolCalling:'unverified' as const}, verifyProjectTools:async () => {} } : {}),
        nativeCursor:route?.provider === 'cursor', nativeAntigravity: route?.provider === 'antigravity', nativeCodex: route?.provider === 'subscription', modelId: model, testConnection: async () => true,
        async *streamMessage(messages, options) {
          call.messages = messages
          call.stream = options
          if (options?.cursor) options.cursor.persist({id:options.cursor.state?.id ?? randomUUID(),cwd:'/test-cursor',accountScope:'a'.repeat(64),lastMessageId:messages.at(-1)!.id})
          const acp = options?.antigravity
          if (acp) acp.persist({
            id: acp.state?.id ?? randomUUID(), accountScope: acp.state?.accountScope ?? randomUUID(),
            cwd: '/test-antigravity', lastMessageId: messages.at(-1)!.id,
          })
          const host = options?.nativeCodex
          if (host) host.persist({
            threadId: host.state?.threadId ?? randomUUID(), cwd: host.cwd, account: route!.accountId,
            turnId: randomUUID(), lastMessageId: messages.findLast(message => message.role === 'user')!.id,
          })
          if (messages.at(-1)?.content === 'Hold the turn.') await new Promise<void>(resolve => {
            release.set(options!.conversationId!, resolve)
            options!.signal!.addEventListener('abort', resolve as () => void, { once: true })
          })
          yield { type: 'text', text: 'Done.' }
          yield { type: 'done' }
        },
      }
    },
  }, repository)
  const select = (route: AccountRoute) => chat.command({ action: 'select-account-model', id: chat.current().id, route, model })
  const send = async (text = 'Run one fixture turn.') => {
    expect(chat.send({ text }, undefined, 'composer').ok).toBe(true)
    await vi.waitFor(() => expect(chat.current().messages.at(-1)?.status).toBe('complete'))
  }
  return { chat, history, calls, release, disabled, select, send }
}

describe('provider-owned chat execution', () => {
  it.each(routes)('uses the owning route for the same model ID with $provider / $accountId', async route => {
    const { chat, calls, select, send } = setup()
    try {
      expect(select(route).ok).toBe(true)
      await send()
      expect(calls).toHaveLength(1)
      expect(calls[0].route).toEqual(route)
      expect(Boolean(calls[0].stream?.cursor)).toBe(route.provider === 'cursor')
      expect(Boolean(calls[0].stream?.antigravity)).toBe(route.provider === 'antigravity')
      expect(Boolean(calls[0].stream?.nativeCodex)).toBe(route.provider === 'subscription')
      expect(chat.current().messages.at(-1)?.execution?.routing).toMatchObject({
        provider: route.provider, accountId: route.accountId, requestedModel: model, engine: executionEngine(route.provider), fallback: 'none',
      })
    } finally { chat.dispose() }
  })

  it('restores each ACP binding from disk and sends only the new human message', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'athena-serialized-acp-'))
    const repo = new ConversationRepository(dir)
    const first = setup(repo)
    try {
      const route = routes.find(entry => entry.provider === 'antigravity')!
      first.select(route)
      expect(first.chat.send({ text: 'Automated delegation' }).ok).toBe(false)
      expect(first.calls).toHaveLength(0)
      await first.send('First direct message')
      const id = first.chat.current().id
      const binding = first.chat.current().nativeAntigravity!
      const other = first.chat.command({ action: 'create' })
      expect(other.ok).toBe(true)
      await first.send('A different conversation')
      expect(first.chat.current().nativeAntigravity?.id).not.toBe(binding.id)
      first.chat.command({ action: 'switch', id })
      first.chat.dispose()

      const reopened = setup(new ConversationRepository(dir))
      try {
        expect(reopened.chat.current().id).toBe(id)
        expect(reopened.chat.current().nativeAntigravity).toEqual(binding)
        expect(reopened.chat.retry().ok).toBe(false)
        expect(reopened.calls).toHaveLength(0)
        await reopened.send('A direct follow-up')
        expect(reopened.calls[0].stream?.antigravity?.state?.id).toBe(binding.id)
        expect(reopened.calls[0].messages?.map(m => m.content)).toEqual(['A direct follow-up'])
        expect(reopened.chat.current().messages.map(m => m.content)).toEqual(['First direct message', 'Done.', 'A direct follow-up', 'Done.'])
        expect(reopened.history).not.toHaveBeenCalled()
      } finally { reopened.chat.dispose() }
    } finally { first.chat.dispose(); await rm(dir, { recursive: true, force: true }) }
  })

  it('keeps local inference local and refuses to start a disabled provider', async () => {
    const { chat, calls, disabled, select, send } = setup()
    try {
      await send()
      expect(calls[0].route).toBeUndefined()
      expect(calls[0].stream?.nativeCodex).toBeUndefined()
      expect(chat.current().messages.at(-1)?.execution?.routing?.engine).toBe('athena-sandbox')
      expect(select(routes[1]).ok).toBe(true)
      disabled.add(routes[1].accountId)
      chat.send({ text: 'Try the disabled account.' })
      await vi.waitFor(() => expect(chat.current().messages.at(-1)?.error).toContain('disabled'))
      expect(calls).toHaveLength(1)
    } finally { chat.dispose() }
  })

  it('isolates Full Access, retained threads, history refresh, and attachments during a switch', async () => {
    const { chat, calls, history, select, send } = setup()
    try {
      const id = chat.current().id
      expect(select(routes[0]).ok).toBe(true)
      expect(chat.command({ action: 'agent-mode', id, mode: 'full-access', confirmed: true }).ok).toBe(true)
      chat.addAttachments(id, [{ id: randomUUID(), kind: 'text', name: 'notes.txt', size: 4, characters: 4, mime: 'text/plain' }])
      await send()
      const original = chat.snapshot().nativeCodex!.threadId
      expect(calls[0].stream?.nativeCodex?.fullAccessConfirmed).toBe(true)

      expect(select(routes[6]).ok).toBe(true)
      expect(chat.snapshot().nativeCodex).toBeUndefined()
      expect(chat.current().config).toMatchObject({ agentMode: 'ask', codexFullAccessConfirmed: undefined })
      await chat.refreshNativeHistory()
      expect(history).not.toHaveBeenCalled()
      await send('Here is new text from the other account.')
      expect(calls[1].stream?.nativeCodex).toBeUndefined()
      expect(calls[1].messages?.[0].attachments?.[0].name).toBe('notes.txt')

      expect(select(routes[0]).ok).toBe(true)
      expect(chat.snapshot().nativeCodex?.threadId).toBe(original)
      expect(chat.current().config.codexFullAccessConfirmed).toBeUndefined()
      await send('Continue with that context.')
      expect(calls[2].stream?.nativeCodex?.state?.threadId).toBe(original)
      expect(calls[2].stream?.nativeCodex?.conversationHandoff?.some(entry => entry.text.includes('new text'))).toBe(true)
      expect(calls[2].stream?.permissionMode).toBe('ask')
    } finally { chat.dispose() }
  })

  it('keeps concurrent tasks bound and rejects cross-provider child execution', async () => {
    const { chat, calls, select, send, release } = setup()
    try {
      expect(select(routes[0]).ok).toBe(true)
      const first = chat.current().id
      chat.send({ text: 'Hold the turn.' })
      await vi.waitFor(() => expect(release.has(first)).toBe(true))
      chat.command({ action: 'create' })
      expect(select(routes[7]).ok).toBe(true)
      await send()
      expect(chat.getSession(first)?.messages.at(-1)?.status).toBe('streaming')
      await expect(chat.childProvider({ ...chat.current().config, accountRoute: routes[0] }, null)).rejects.toThrow('parent’s inference configuration')
      await expect(chat.childProvider({ ...chat.current().config, accountRoute: routes[8] }, null)).rejects.toThrow('parent’s inference configuration')
      release.get(first)!()
      await vi.waitFor(() => expect(chat.getSession(first)?.messages.at(-1)?.status).toBe('complete'))
      expect(calls.map(call => call.route?.provider)).toEqual(['subscription', 'third-party'])
    } finally { chat.dispose() }
  })

  it.each(['nativeCodex', 'nativeCursor', 'nativeAntigravity', 'nativeAgent', 'non-inference adapter'] as const)('rejects %s in a Third-Party Inference conversation', async flag => {
    const stream = vi.fn<AIProvider['streamMessage']>()
    const chat = new ChatController({
      provider: async () => ({
        ...(flag === 'non-inference adapter' ? {} : { [flag]: true, inferenceConfiguration:{name:'Fixture',toolCalling:'verified' as const}, verifyProjectTools:async () => {} }),
        testConnection: async () => true, streamMessage: stream,
      }),
      changed() {}, phase() {},
    })
    try {
      chat.command({ action: 'select-account-model', id: chat.current().id, route: routes[7], model: 'claude-codex-cursor' })
      chat.send({ text: 'Inspect the fixture.' })
      await vi.waitFor(() => expect(chat.current().messages.at(-1)?.error).toContain('wrong execution engine'))
      expect(stream).not.toHaveBeenCalled()
    } finally { chat.dispose() }
  })

  it.each(['subscription', 'cloud'] as AccountProvider[])('rejects an adapter that returns the wrong engine for %s', async provider => {
    const stream = vi.fn<AIProvider['streamMessage']>()
    const chat = new ChatController({
      provider: async () => ({ nativeCodex: provider !== 'subscription', testConnection: async () => true, streamMessage: stream }),
      changed() {}, phase() {},
    })
    try {
      chat.command({ action: 'select-account-model', id: chat.current().id, route: { provider, accountId: 'selected' }, model })
      chat.send({ text: 'Try the incorrectly wired adapter.' })
      await vi.waitFor(() => expect(chat.current().messages.at(-1)?.error).toContain('wrong execution engine'))
      expect(stream).not.toHaveBeenCalled()
    } finally { chat.dispose() }
  })
})
