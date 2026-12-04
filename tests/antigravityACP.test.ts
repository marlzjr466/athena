import { beforeEach, describe, expect, it, vi } from 'vitest'
import { chmod, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

vi.mock('electron', () => ({ app: { getVersion: () => '0.1.0-test' }, shell: { openPath: vi.fn(async () => '') } }))

import { AntigravityProvider } from '../electron/main/ai/AntigravityProvider'
import { AntigravityACPClient, AntigravityACPService, antigravityEnvironment, antigravityMeaningfulACPUpdate, parseAntigravityModelEffortDefaults, parseAntigravityModelEfforts, parseAntigravityModels, parseAntigravityUsageData } from '../electron/main/ai/antigravityACP'
import type { ChatMessage } from '../shared/chat'

const messages: ChatMessage[] = [{ id: 'user-1', role: 'user', status: 'complete', createdAt: 1, content: 'Hello' }]
// Sanitized fixture of the models advertised by the current authenticated ACP catalog.
const accountModels = parseAntigravityModels([{ id: 'model', options: [
  { value: 'gemini-4-argon', name: 'Gemini 4 Argon' },
  { value: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash' },
  { value: 'claude-opus-5-5', name: 'Claude Opus 5.5' },
  { value: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5' },
  { value: 'gpt-oss-120b-medium', name: 'GPT-OSS 120B (Medium)' },
] }])
const modeOption = { id: 'mode', currentValue: 'default', options: ['default', 'accept-edits', 'auto', 'plan'].map(value => ({ value })) }
const fixtureCaps = { promptCapabilities: { image: true, embeddedContext: true }, sessionCapabilities: { resume: {}, list: {}, close: {} } }
const fixtureScope = '356ce275-ca46-4837-ac78-cb8381f9f622'
const tier = { antigravity: { tier: { id: 'g1-pro-tier', name: 'Google AI Pro' } } }

function providerHarness(model = 'gemini-3-pro', cwd = '/authorized/workspace') {
  const client = {
    onMessage: undefined as ((message: any) => void) | undefined,
    request: vi.fn(async (method: string, _params?: Record<string, unknown>): Promise<Record<string, unknown>> => {
      if (method === 'session/set_config_option') return { configOptions: [modeOption, { id: 'model', currentValue: model, options: [{ value: model, name: 'Gemini 3 Pro' }] }] }
      if (method === 'session/prompt') {
        queueMicrotask(() => {
          client.onMessage?.({ method: 'session/update', params: { sessionId: 'session-1', update: { sessionUpdate: 'agent_message_chunk', content: { text: 'Hello from Gemini.' } } } })
        })
        return { stopReason: 'end_turn' }
      }
      return {}
    }),
    respond: vi.fn(),
    notify: vi.fn(),
    close: vi.fn(async () => {}),
  }
  const service = {
    acquireRequest: vi.fn(() => vi.fn()),
    scheduleUsageRefreshAfterTurn: vi.fn(),
    connect: vi.fn(async () => ({ client: client as unknown as AntigravityACPClient, sessionId: 'session-1', capabilities: fixtureCaps, accountScope: fixtureScope, models: [{ id: model, name: 'Gemini 3 Pro' }], configOptions: [modeOption, { id: 'model', currentValue: model, options: [{ value: model, name: 'Gemini 3 Pro' }] }] })),
    observeModelConfiguration: vi.fn(),
    effortSettingCached: vi.fn(() => undefined),
    supportsEffortCached: vi.fn(() => false),
    status: vi.fn(async () => ({ authState: 'authenticated' })),
  } as unknown as AntigravityACPService
  return { provider: new AntigravityProvider(service, cwd, model), client, service }
}

describe('official Google Antigravity ACP integration', () => {
  beforeEach(() => vi.clearAllMocks())

  it.runIf(process.env.ATHENA_ANTIGRAVITY_LIVE_TEST === '1')('negotiates a real sandboxed ACP session, configures it, and reopens the same ID across processes without model prompts', async () => {
    const cwd = await realpath(await mkdtemp(join(tmpdir(), 'athena-acp-project-')))
    const profile = await mkdtemp(join(tmpdir(), 'athena-acp-profile-'))
    const service = new AntigravityACPService(profile)
    const signal = AbortSignal.timeout(120_000)
    try {
      const connection = await service.connect(cwd, signal)
      const state = { id: connection.sessionId, accountScope: connection.accountScope, cwd }
      try {
        expect(connection.capabilities).toMatchObject({ loadSession: true, promptCapabilities: { image: true, embeddedContext: true } })
        expect(connection.models.length).toBeGreaterThan(1)
        for (const model of connection.models.slice(0, 2)) {
          const configured = await connection.client.request('session/set_config_option', { sessionId: state.id, configId: 'model', value: model.id })
          const options = configured.configOptions as Array<{ id: string; currentValue: string; options: { value: string }[] }>
          expect(options.find(o => o.id === 'model')?.currentValue).toBe(model.id)
          const effort = options.find(o => o.id === 'thought_level')
          expect(effort).toBeDefined()
          const level = effort!.options.find(o => o.value !== effort!.currentValue)!.value
          const result = await connection.client.request('session/set_config_option', { sessionId: state.id, configId: effort!.id, value: level })
          expect(result.configOptions).toContainEqual(expect.objectContaining({ id: effort!.id, currentValue: level }))
        }
        const changed = await connection.client.request('session/set_config_option', { sessionId: state.id, configId: 'mode', value: 'accept-edits' })
        expect(changed.configOptions).toContainEqual(expect.objectContaining({ id: 'mode', currentValue: 'accept-edits' }))
        await connection.client.request('session/close', { sessionId: state.id })
      } finally { await connection.client.close() }
      const restored = new AntigravityACPService(profile)
      for (const recover of [undefined, vi.fn()]) {
        const reopened = await restored.connect(cwd, signal, undefined, state, recover)
        expect(reopened.sessionId).toBe(state.id)
        expect(reopened.accountScope).toBe(state.accountScope)
        try { await reopened.client.request('session/close', { sessionId: state.id }) } finally { await reopened.client.close() }
      }
      expect(await restored.listSessions(cwd)).toHaveProperty('sessions')
      const otherRoot = await realpath(await mkdtemp(join(cwd, 'other-project-')))
      const left = await restored.connect(cwd, signal, undefined, state)
      try {
        const right = await restored.connect(otherRoot, signal)
        try {
          expect(right.sessionId).not.toBe(left.sessionId)
          const setMode = (connection: typeof left, value: string) => connection.client.request('session/set_config_option', { sessionId: connection.sessionId, configId: 'mode', value })
          const options = await Promise.all([setMode(left, 'default'), setMode(right, 'accept-edits')])
          expect(options[0].configOptions).toContainEqual(expect.objectContaining({ id: 'mode', currentValue: 'default' }))
          expect(options[1].configOptions).toContainEqual(expect.objectContaining({ id: 'mode', currentValue: 'accept-edits' }))
          await left.client.request('session/close', { sessionId: left.sessionId })
          await left.client.close()
          const selected = await right.client.request('session/set_config_option', { sessionId: right.sessionId, configId: 'model', value: right.models[0].id })
          expect(selected.configOptions).toContainEqual(expect.objectContaining({ id: 'mode', currentValue: 'accept-edits' }))
          await right.client.request('session/close', { sessionId: right.sessionId })
        } finally { await right.client.close() }
      } finally { await left.client.close(); await restored.shutdown() }
    } finally { await service.closeIdle(); await rm(profile, { recursive: true, force: true }); await rm(cwd, { recursive: true, force: true }) }
  }, 160_000)

  it('round-trips a string permission request ID through ACP stdio', async () => {
    const cwd = await mkdtemp(join(tmpdir(), 'athena-acp-permission-'))
    const command = join(cwd, 'mock-acp')
    await writeFile(command, `#!/usr/bin/env node
const readline = require('node:readline')
const lines = readline.createInterface({ input: process.stdin })
let promptId
lines.on('line', line => {
  const message = JSON.parse(line)
  if (message.method === 'session/prompt') {
    promptId = message.id
    process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: 'permission-read-1', method: 'session/request_permission', params: { sessionId: 'session-1', options: [{ optionId: 'allow', kind: 'allow_once' }] } }) + '\\n')
  } else if (message.id === 'permission-read-1') {
    process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: promptId, result: { stopReason: 'end_turn', permitted: message.result.outcome.optionId === 'allow' } }) + '\\n')
  }
})
`)
    await chmod(command, 0o700)
    const client = new AntigravityACPClient(command, cwd)
    const seen: Array<string | number | undefined> = []
    client.onMessage = message => {
      if (message.method === 'session/request_permission') {
        seen.push(message.id)
        client.respond(message.id!, { outcome: { outcome: 'selected', optionId: 'allow' } })
      }
    }
    try {
      await expect(client.request('session/prompt', { sessionId: 'session-1', prompt: [] }, 2_000, true)).resolves.toMatchObject({ permitted: true })
      expect(seen).toEqual(['permission-read-1'])
    } finally {
      await client.close()
    }
  })

  it('uses only supported sandboxed ACP flags in every Athena permission mode', async () => {
    const cwd = await mkdtemp(join(tmpdir(), 'athena-acp-auto-mode-'))
    const command = join(cwd, 'mock-acp')
    await writeFile(command, `#!/usr/bin/env node
const readline = require('node:readline')
readline.createInterface({ input: process.stdin }).on('line', line => {
  const request = JSON.parse(line)
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: request.id, result: { args: process.argv.slice(2) } }) + '\\n')
})
`)
    await chmod(command, 0o700)
    const client = new AntigravityACPClient(command, cwd)
    try {
      expect((await client.request('initialize', {}, 2_000)).args).toEqual(['acp', '--disable-telemetry', '--sandbox'])
    } finally { await client.close() }
  })

  it('keeps Google API credentials out of the ACP child environment', () => {
    const env = antigravityEnvironment({ PATH: '/usr/bin', HOME: '/home/test', GEMINI_API_KEY: 'must-not-pass', GOOGLE_APPLICATION_CREDENTIALS: '/secret/key.json', HTTP_PROXY: 'http://proxy.test' })
    expect(env).toMatchObject({ PATH: '/usr/bin', HOME: '/home/test', HTTP_PROXY: 'http://proxy.test' })
    expect(env).not.toHaveProperty('GEMINI_API_KEY')
    expect(env).not.toHaveProperty('GOOGLE_APPLICATION_CREDENTIALS')
  })

  it('preserves every valid model family advertised by the authenticated ACP catalog', () => {
    expect(parseAntigravityModels([{ id: 'model', options: [
      { value: 'gemini-4-argon', name: 'Gemini 4 Argon' },
      { value: 'claude-sonnet-5.5-thinking', name: 'Claude Sonnet 5.5 (Thinking)' },
      { value: 'claude-opus-4.6-thinking', name: 'Claude Opus 4.6 (Thinking)' },
      { value: 'gemini-4-argon', name: 'Duplicate label' },
      { value: 'not a valid model id', name: 'Malformed' },
    ] }])).toEqual([
      { id: 'gemini-4-argon', name: 'Gemini 4 Argon' },
      { id: 'claude-sonnet-5.5-thinking', name: 'Claude Sonnet 5.5 (Thinking)' },
      { id: 'claude-opus-4.6-thinking', name: 'Claude Opus 4.6 (Thinking)' },
    ])
  })

  it('discovers only effort tiers backed by an ACP configuration option for the selected model', () => {
    const config = [
      { id: 'model', currentValue: 'claude-opus-5.5-thinking', options: [
        { value: 'gemini-4-argon', name: 'Gemini 4 Argon' },
        { value: 'claude-opus-5.5-thinking', name: 'Claude Opus 5.5 (Thinking)' },
      ] },
      { id: 'thinking_effort', name: 'Thinking effort', options: [
        { value: 'low', name: 'Low' }, { value: 'medium', name: 'Medium' },
        { value: 'high', name: 'High' }, { value: 'max', name: 'Max' },
      ] },
    ]
    expect(parseAntigravityModelEfforts(config)).toEqual({ 'claude-opus-5.5-thinking': ['auto', 'low', 'medium', 'high', 'max'] })
    expect(parseAntigravityModelEfforts(config, 'gemini-4-argon')).toEqual({ 'gemini-4-argon': ['auto', 'low', 'medium', 'high', 'max'] })
    expect(parseAntigravityModelEfforts([{ id: 'model', currentValue: 'claude-opus-5.5-thinking', options: config[0].options }])).toEqual({})
    expect(parseAntigravityModelEffortDefaults(config)).toEqual({})
  })

  it('does not treat an unsupported effort as available just because an unrelated option mentions reasoning', () => {
    expect(parseAntigravityModelEfforts([
      { id: 'model', currentValue: 'gemini-4-argon', options: [{ value: 'gemini-4-argon', name: 'Gemini 4 Argon', reasoningEfforts: ['low', 'high', 'max'] }] },
      { id: 'response_format', name: 'Reasoning format', options: [{ value: 'json', name: 'JSON' }] },
    ])).toEqual({})
  })

  it('refreshes model-specific capabilities from ACP after switching each advertised model', async () => {
    const service = new AntigravityACPService(await mkdtemp(join(tmpdir(), 'athena-antigravity-test-')))
    vi.spyOn(service as any, 'discover').mockResolvedValue('/opt/google/agy')
    const gemini = 'gemini-4-argon'
    const claude = 'claude-opus-5.5-thinking'
    const models = [{ value: gemini, name: 'Gemini 4 Argon' }, { value: claude, name: 'Claude Opus 5.5 (Thinking)' }]
    const configFor = (model: string) => [
      { id: 'model', currentValue: model, options: models },
      ...(model === gemini ? [{ id: 'thinking_effort', name: 'Reasoning effort', currentValue: 'medium', options: [{ value: 'low', name: 'Low' }, { value: 'medium', name: 'Medium' }] }] : [
        { id: 'thinking_effort', name: 'Thinking effort', currentValue: 'extra', options: [{ value: 'low', name: 'Low' }, { value: 'high', name: 'High' }, { value: 'extra', name: 'Extra' }, { value: 'max', name: 'Max' }] },
      ]),
    ]
    const client = {
      request: vi.fn(async (method: string, params?: Record<string, unknown>) => {
        if (method === 'session/new') return { sessionId: 'catalog-session', configOptions: configFor(gemini), _meta: tier }
        if (method === 'session/set_config_option') return { configOptions: configFor(String(params?.value)) }
        return {}
      }),
      close: vi.fn(async () => {}),
    }
    vi.spyOn(service as any, 'start').mockResolvedValue({ client, initialize: {} })
    const result = await service.catalog(process.cwd())
    expect(result.status.models.map(model => model.id)).toEqual([gemini, claude])
    expect(result.status.modelEfforts).toEqual({ [gemini]: ['auto', 'low', 'medium'], [claude]: ['auto', 'low', 'high', 'xhigh', 'max'] })
    expect(result.status.modelEffortDefaults).toEqual({ [gemini]: 'medium', [claude]: 'xhigh' })
    expect(client.request).toHaveBeenCalledWith('session/set_config_option', { sessionId: 'catalog-session', configId: 'model', value: claude }, 20_000)
  })

  it('reports a missing CLI as status instead of surfacing an IPC exception on refresh', async () => {
    const service = new AntigravityACPService(await mkdtemp(join(tmpdir(), 'athena-antigravity-test-')))
    vi.spyOn(service as any, 'discover').mockResolvedValue(null)
    const result = await service.commandAction({ action: 'refresh' }, '/private/tmp/antigravity-workspace')
    expect(result.installed).toBe(false)
    expect(result.message).toContain('was not found')
  })

  it('parses only returned quota pools, percentages, model-specific quotas, and reset times', () => {
    const snapshot = parseAntigravityUsageData({ groups: [
      { id: 'gemini', name: 'Gemini Models', buckets: [
        { id: 'gemini-weekly', name: 'Weekly Limit', window: 'weekly', remaining_fraction: 0.75, reset_time: '2026-11-18T14:07:38Z' },
        { id: 'gemini-five-hour', name: 'Five Hour Limit', window: 'five_hour', remaining_fraction: 0.5, reset_time: null },
      ] },
      { id: 'claude-gpt', name: 'Claude and GPT Models', buckets: [
        { id: 'partner-weekly', name: 'Weekly Limit', window: 'weekly', remaining_fraction: 0.25, reset_time: 'not-a-date' },
      ] },
      { id: 'gemini-4-argon', name: 'Gemini 4 Argon', buckets: [
        { id: 'argon-weekly', name: 'Weekly Limit', window: 'weekly', remaining_fraction: 1, reset_time: '2026-11-18T14:07:38Z' },
      ] },
    ] }, 1234)
    expect(snapshot.fetchedAt).toBe(1234)
    expect(snapshot.groups).toHaveLength(3)
    expect(snapshot.groups[0].buckets[0]).toMatchObject({ remainingFraction: 0.75, resetAt: '2026-11-18T14:07:38Z' })
    expect(snapshot.groups[0].buckets[1]).toMatchObject({ remainingFraction: 0.5, resetAt: null })
    expect(snapshot.groups[1].buckets[0]).toMatchObject({ remainingFraction: 0.25, resetAt: null })
    expect(snapshot.groups[2].name).toBe('Gemini 4 Argon')
    expect(snapshot.creditsRemaining).toBeNull()
    expect(snapshot.useG1Credits).toBeNull()
  })

  it('does not load a quota report without authenticated status', async () => {
    const profile = await mkdtemp(join(tmpdir(), 'athena-acp-test-'))
    try {
      const service = new AntigravityACPService(profile)
      const read = vi.spyOn(service as any, 'readUsage')
      vi.spyOn(service as any, 'findCommand').mockResolvedValue(null)
      expect((await service.commandAction({ action: 'usage' })).usage).toBeNull()
      expect(read).not.toHaveBeenCalled()
    } finally { await rm(profile, { recursive: true, force: true }) }
  })

  it.runIf(process.platform !== 'win32')('loads the CLI quota reports without an agent turn and retains the last snapshot on failure', async () => {
    const profile = await realpath(await mkdtemp(join(tmpdir(), 'athena-acp-usage-')))
    try {
      const command = join(profile, 'agy')
      const report = (name: string, data: unknown) => JSON.stringify({ status: 'SUCCESS', num_turns: 0, command: { name, data } })
      await writeFile(command, `#!/bin/sh
case "$1:$2" in
  --version:) printf '1.5.19\\n' ;;
  -p:/usage) printf '%s\\n' '${report('usage', { groups: [{ name: 'Gemini Models', buckets: [{ name: 'Weekly Limit', remaining_fraction: 0.8 }] }] })}' ;;
  -p:/credits) printf '%s\\n' '${report('credits', { remaining_credits: 0 })}' ;;
  -p:/config) printf '%s\\n' '${report('config', { config: { useG1Credits: false } })}' ;;
  *) exit 1 ;;
esac
`, { mode: 0o700 })
      const service = new AntigravityACPService(profile)
      Object.assign(service, { authState: 'authenticated', authMethod: 'oauth-personal' })
      vi.spyOn(service as any, 'findCommand').mockResolvedValue(command)

      const result = await service.commandAction({ action: 'usage' })
      expect(result.usage).toMatchObject({
        groups: [{ name: 'Gemini Models', buckets: [{ remainingFraction: 0.8 }] }],
        creditsRemaining: 0,
        useG1Credits: false,
      })
      expect(result.usageError).toBeNull()

      await writeFile(command, "#!/bin/sh\nprintf '%s\\n' '{\"status\":\"SUCCESS\",\"num_turns\":1}'\n")
      expect(await service.commandAction({ action: 'usage' })).toMatchObject({
        usage: result.usage,
        usageError: expect.stringContaining('Retry here'),
      })
    } finally { await rm(profile, { recursive: true, force: true }) }
  })

  it('does not send a Claude prompt when the current session no longer advertises the selected model', async () => {
    const { service, client } = providerHarness()
    const provider = new AntigravityProvider(service, '/authorized/workspace', 'claude-opus-5-5')
    await expect(async () => { for await (const chunk of provider.streamMessage(messages)) void chunk }).rejects.toThrow(/no longer advertised/)
    expect(client.request.mock.calls.some(([method]) => method === 'session/prompt')).toBe(false)
  })

  it('does not send a prompt if Antigravity switches the selected Claude model to another model', async () => {
    const { provider, client } = providerHarness('claude-opus-5-5')
    client.request.mockResolvedValueOnce({ configOptions: [modeOption, { id: 'model', currentValue: 'gemini-4-neon' }] })
    await expect(async () => { for await (const chunk of provider.streamMessage(messages)) void chunk }).rejects.toThrow(/did not confirm the selected model/)
    expect(client.request.mock.calls.some(([method]) => method === 'session/prompt')).toBe(false)
  })

  it('rejects a saved session for a different account or workspace before opening a process', async () => {
    const profile = await mkdtemp(join(tmpdir(), 'athena-acp-bindings-'))
    try {
      const service = new AntigravityACPService(profile)
      const start = vi.spyOn(service as any, 'start')
      await writeFile(join(profile, 'antigravity-status.json'), JSON.stringify({ version: 2, accountScope: fixtureScope }))
      const state = { id: 'existing-session', cwd: '/original', accountScope: fixtureScope }
      await expect(service.connect('/other', undefined, undefined, state)).rejects.toThrow(/different project or account/)
      await expect(service.connect('/original', undefined, undefined, { ...state, accountScope: 'b6677b8d-94ba-41eb-836f-400ed5fce3f8' })).rejects.toThrow(/different project or account/)
      expect(start).not.toHaveBeenCalled()
    } finally { await rm(profile, { recursive: true, force: true }) }
  })

  it('rejects a session with no confirmed personal billing tier and never creates a replacement for a failed resume', async () => {
    const profile = await mkdtemp(join(tmpdir(), 'athena-acp-resume-'))
    try {
      await writeFile(join(profile, 'antigravity-status.json'), JSON.stringify({ version: 2, accountScope: fixtureScope }))
      const service = new AntigravityACPService(profile)
      const client = { request: vi.fn(async () => ({ sessionId: 'existing-session', configOptions: [] })), close: vi.fn() }
      vi.spyOn(service as any, 'start').mockResolvedValue({ client, initialize: { agentCapabilities: fixtureCaps } })
      const saved = { id: 'existing-session', cwd: process.cwd(), accountScope: fixtureScope }
      await expect(service.connect(saved.cwd, undefined, undefined, saved)).rejects.toThrow(/did not verify a personal/)
      client.request.mockRejectedValueOnce(new Error('Session unavailable'))
      await expect(service.connect(saved.cwd, undefined, undefined, saved)).rejects.toThrow()
      expect(client.request.mock.calls.map(args => (args as unknown[])[0])).toEqual(['session/resume', 'session/resume'])
    } finally { await rm(profile, { recursive: true, force: true }) }
  })

  it('does not emit completion for a missing native stop reason', async () => {
    const { provider, client } = providerHarness()
    const nativeRequest = client.request.getMockImplementation()!
    client.request.mockImplementation((method, params) => method === 'session/prompt' ? Promise.resolve({}) : nativeRequest(method, params))
    const seen: string[] = []
    await expect(async () => { for await (const chunk of provider.streamMessage(messages)) seen.push(chunk.type) }).rejects.toThrow(/no confirmed stop reason/)
    expect(seen).not.toContain('done')
  })

  it('preserves attachment order and refuses unsupported image input before a prompt', async () => {
    const { provider, client, service } = providerHarness()
    const context = { attachments: [
      { id: 'picture', kind: 'image' as const, name: 'one.png', data: 'data:image/png;base64,aGVsbG8=' },
      { id: 'notes', kind: 'text' as const, name: 'two.txt', data: 'exact text' },
    ], repositoryText: '', sources: [] }
    for await (const chunk of provider.streamMessage(messages, { context })) { void chunk }
    const prompt = client.request.mock.calls.find(([method]) => method === 'session/prompt')?.[1]?.prompt
    expect(prompt).toEqual([{ type: 'text', text: 'Hello' }, { type: 'text', text: 'one.png' }, { type: 'image', mimeType: 'image/png', data: 'aGVsbG8=' }, { type: 'resource', resource: { uri: 'athena-attachment://local/notes/two.txt', mimeType: 'text/plain', text: 'exact text' } }])
    const session = await service.connect('/authorized/workspace')
    vi.mocked(service.connect).mockResolvedValueOnce({ ...session, capabilities: { promptCapabilities: { image: false } } })
    client.request.mockClear()
    await expect(async () => { for await (const chunk of provider.streamMessage(messages, { context })) void chunk }).rejects.toThrow(/did not advertise image input/)
    expect(client.request.mock.calls.some(([method]) => method === 'session/prompt')).toBe(false)
  })

  it('streams the official ACP response using the exact selected model', async () => {
    const { provider, client } = providerHarness()
    const chunks = []
    for await (const chunk of provider.streamMessage(messages)) chunks.push(chunk)
    expect(client.request).toHaveBeenCalledWith('session/set_config_option', expect.objectContaining({ configId: 'model', value: 'gemini-3-pro' }), 20_000)
    expect(client.request).toHaveBeenCalledWith('session/prompt', expect.objectContaining({ sessionId: 'session-1' }), 1_800_000, true)
    expect(chunks).toContainEqual({ type: 'text', text: 'Hello from Gemini.' })
    expect(chunks.at(-1)).toEqual({ type: 'done' })
  })

  it.each(accountModels)('routes $name through the common ACP lifecycle', async ({ id }) => {
    const { provider, client } = providerHarness(id)
    const phases: string[] = []
    const progress = vi.fn()
    const chunks = []
    for await (const chunk of provider.streamMessage(messages, { onStreamPhase: phase => phases.push(phase), onMeaningfulProgress: progress })) chunks.push(chunk)
    expect(client.request).toHaveBeenCalledWith('session/set_config_option', expect.objectContaining({ value: id }), 20_000)
    expect(client.request).toHaveBeenCalledWith('session/prompt', expect.anything(), 1_800_000, true)
    expect(phases).toEqual(expect.arrayContaining(['preparing', 'connecting', 'waiting-model', 'streaming']))
    expect(progress).toHaveBeenCalled()
    expect(chunks.at(-1)).toEqual({ type: 'done' })
  })

  it('ignores ACP heartbeats as progress and reports actual tool state', () => {
    expect(antigravityMeaningfulACPUpdate({ method: 'session/update', params: { update: { sessionUpdate: 'heartbeat' } } })).toBe(false)
    expect(antigravityMeaningfulACPUpdate({ method: 'session/update', params: { update: { sessionUpdate: 'agent_message_chunk', content: { text: '' } } } })).toBe(false)
    expect(antigravityMeaningfulACPUpdate({ method: 'session/update', params: { update: { sessionUpdate: 'tool_call_update', toolCallId: 'tool-1', status: 'completed' } } })).toBe(true)
  })

  it.each([
    ['weekly quota exhausted', /subscription or model limit/i],
    ['authentication required', /authentication needs attention/i],
    ['ACP session closed', /disconnected before finishing/i],
  ])('classifies an ACP failure without switching providers: %s', async (failure, expected) => {
    const { provider, client } = providerHarness('gemini-4-argon')
    client.request.mockImplementation(async (method: string) => {
      if (method === 'session/set_config_option') return { configOptions: [modeOption, { id: 'model', currentValue: 'gemini-4-argon' }] }
      if (method === 'session/prompt') throw new Error(failure)
      return {}
    })
    await expect(async () => {
      for await (const _chunk of provider.streamMessage(messages)) { /* consume */ }
    }).rejects.toThrow(expected)
  })

  it('wakes a pending ACP event wait and sends cancellation for only its session', async () => {
    const { provider, client, service } = providerHarness('gemini-4-argon')
    client.request.mockImplementation(async (method: string): Promise<Record<string, unknown>> => {
      if (method === 'session/set_config_option') return { configOptions: [modeOption, { id: 'model', currentValue: 'gemini-4-argon' }] }
      if (method === 'session/prompt') return new Promise(() => {})
      return {}
    })
    const controller = new AbortController()
    const phases: string[] = []
    const request = (async () => {
      for await (const _chunk of provider.streamMessage(messages, { signal: controller.signal, onStreamPhase: phase => phases.push(phase) })) { /* consume */ }
    })()
    await vi.waitFor(() => expect(client.request).toHaveBeenCalledWith('session/prompt', expect.anything(), 1_800_000, true))
    controller.abort()
    await expect(request).rejects.toThrow(/stopped by Athena or the user/i)
    expect(client.notify).toHaveBeenCalledWith('session/cancel', { sessionId: 'session-1' })
    expect(client.close).toHaveBeenCalled()
    expect(service.acquireRequest).toHaveBeenCalledOnce()
    expect(phases).toContain('cancelling')
  })

  it.each([44, 'permission-44'])('keeps a native tool visibly waiting for approval with RPC ID %s', async permissionId => {
    const { provider, client } = providerHarness('gemini-4-argon')
    let finishPrompt: ((value: Record<string, unknown>) => void) | undefined
    let decide: ((allow: boolean) => void) | undefined
    client.request.mockImplementation(async (method: string): Promise<Record<string, unknown>> => {
      if (method === 'session/set_config_option') return { configOptions: [modeOption, { id: 'model', currentValue: 'gemini-4-argon' }] }
      if (method === 'session/prompt') return new Promise(resolve => { finishPrompt = resolve })
      return {}
    })
    const phases: string[] = []
    const request = (async () => { for await (const _chunk of provider.streamMessage(messages, {
      onStreamPhase: phase => phases.push(phase),
      requestApproval: () => new Promise<boolean>(resolve => { decide = resolve }),
    })) { /* drain */ } })()
    await vi.waitFor(() => expect(finishPrompt).toBeDefined())
    client.onMessage?.({ method: 'session/update', params: { sessionId: 'session-1', update: { sessionUpdate: 'tool_call', toolCallId: 'tool-1', title: 'Read file', status: 'running' } } })
    client.onMessage?.({ id: permissionId, method: 'session/request_permission', params: { sessionId: 'session-1', options: [{ optionId: 'allow', kind: 'allow_once' }, { optionId: 'deny', kind: 'reject_once' }], toolCall: { title: 'Read file' } } })
    client.onMessage?.({ method: 'session/update', params: { sessionId: 'session-1', update: { sessionUpdate: 'tool_call_update', toolCallId: 'tool-1', title: 'Read file', status: 'running', content: [{ type: 'text', text: 'Waiting for access' }] } } })
    expect(phases.at(-1)).toBe('waiting-approval')
    expect(client.respond).not.toHaveBeenCalled()
    await vi.waitFor(() => expect(decide).toBeDefined())
    decide?.(true)
    await vi.waitFor(() => expect(client.respond).toHaveBeenCalledWith(permissionId, { outcome: { outcome: 'selected', optionId: 'allow' } }))
    expect(phases.at(-1)).toBe('running-tools')
    client.onMessage?.({ method: 'session/update', params: { sessionId: 'session-1', update: { sessionUpdate: 'tool_call_update', toolCallId: 'tool-1', title: 'Read file', status: 'completed' } } })
    client.onMessage?.({ method: 'session/update', params: { sessionId: 'session-1', update: { sessionUpdate: 'agent_message_chunk', content: { text: 'File reviewed.' } } } })
    finishPrompt?.({ stopReason: 'end_turn' })
    await request
  })

  it('passes a cancellation signal into ACP session startup', async () => {
    const { provider, service } = providerHarness('gemini-4-argon')
    const controller = new AbortController()
    for await (const _chunk of provider.streamMessage(messages, { signal: controller.signal })) { /* consume */ }
    expect(service.connect).toHaveBeenCalledWith('/authorized/workspace', controller.signal, undefined, undefined, undefined)
  })

  it.each(accountModels)('normalizes verified native ACP file edits for advertised model $id', async ({ id: model }) => {
    const cwd = await mkdtemp(join(tmpdir(), 'athena-antigravity-file-change-'))
    try {
      await writeFile(join(cwd, 'events.yaml'), 'phase: draft\n')
      const { provider, client } = providerHarness(model, cwd)
      client.request.mockImplementation(async (method: string): Promise<Record<string, unknown>> => {
        if (method === 'session/set_config_option') return { configOptions: [modeOption, { id: 'model', currentValue: model, options: [{ value: model, name: model }] }] }
        if (method === 'session/prompt') return new Promise(resolve => {
          void (async () => {
            const input = { toolCallId: 'edit-1', kind: 'edit', rawInput: { path: 'events.yaml' } }
            client.onMessage?.({ id: 'permission-edit-1', method: 'session/request_permission', params: { sessionId: 'session-1', options: [{ optionId: 'allow', kind: 'allow_once' }], toolCall: input } })
            await vi.waitFor(() => expect(client.respond).toHaveBeenCalledWith('permission-edit-1', { outcome: { outcome: 'selected', optionId: 'allow' } }))
            // The permission request carried the kind/path; later notifications
            // need not repeat either field for the tracker to reconcile the edit.
            client.onMessage?.({ method: 'session/update', params: { sessionId: 'session-1', update: { sessionUpdate: 'tool_call', toolCallId: 'edit-1', title: 'Edit events.yaml', status: 'running', rawInput: input.rawInput } } })
            await writeFile(join(cwd, 'events.yaml'), 'phase: reopened\n')
            // ACP completion notifications may omit `kind`; retain the operation
            // type learned from the earlier running event to reconcile the diff.
            client.onMessage?.({ method: 'session/update', params: { sessionId: 'session-1', update: { sessionUpdate: 'tool_call_update', toolCallId: 'edit-1', title: 'Edit events.yaml', status: 'completed' } } })
            client.onMessage?.({ method: 'session/update', params: { sessionId: 'session-1', update: { sessionUpdate: 'agent_message_chunk', content: { text: 'Updated the event.' } } } })
            resolve({ stopReason: 'end_turn' })
          })()
        })
        return {}
      })
      const chunks = []
      for await (const chunk of provider.streamMessage(messages, { requestApproval: async () => true })) chunks.push(chunk)
      const changeChunk = chunks.find(chunk => chunk.type === 'activity' && chunk.changes?.length)
      expect(changeChunk).toMatchObject({ type: 'activity', status: 'complete', changes: [{ path: 'events.yaml', status: 'applied', providerId: 'google-antigravity-subscription', verified: true }] })
    } finally { await rm(cwd, { recursive: true, force: true }) }
  })

  it('includes every text block of an explicitly selected review attachment', async () => {
    const { provider, client } = providerHarness('gemini-4-argon')
    const full = Array.from({ length: 41 }, (_, index) => `SECTION ${index + 1}: ${'review detail '.repeat(40)}`).join('\n')
    const attachment = { id: 'document-1', name: 'review.txt', kind: 'text' as const, data: full }
    for await (const _chunk of provider.streamMessage(messages, { context: { attachments: [attachment], repositoryText: '', sources: [] } })) { /* consume */ }
    const promptCall = client.request.mock.calls.find(([method]) => method === 'session/prompt')
    const prompt = (promptCall?.[1] as { prompt: Array<{ resource?: { text: string } }> }).prompt[1].resource?.text ?? ''
    expect(prompt).toContain(full)
    expect(prompt).toContain('SECTION 1:')
    expect(prompt).toContain('SECTION 41:')
  })

  it.each(accountModels.map(model => [model.id]))('sends the complete 131,193-byte paste with %s', async model => {
    const { provider, client } = providerHarness(model)
    const full = 'L'.repeat(131_193)
    const attachment = { id: 'pasted-log', name: 'Pasted code.log', kind: 'text' as const, data: full }
    for await (const _chunk of provider.streamMessage([{ ...messages[0], content: 'This is the response' }], {
      context: { attachments: [attachment], repositoryText: '', sources: [] },
    })) { /* consume */ }
    const promptCall = client.request.mock.calls.find(([method]) => method === 'session/prompt')
    const prompt = (promptCall?.[1] as { prompt: Array<{ resource?: { text: string } }> }).prompt[1].resource?.text ?? ''
    expect(prompt).toContain(full)
    expect(Buffer.byteLength(prompt)).toBeLessThanOrEqual(160_000)
  })

  it('sends only the user-authored current request when the conversation has history', async () => {
    const { provider, client } = providerHarness()
    const history: ChatMessage[] = Array.from({ length: 48 }, (_, index) => ({
      id: `history-${index}`, role: index % 2 ? 'assistant' : 'user', status: 'complete', createdAt: index,
      content: index === 0 ? 'MBM-11745: preserve the lifecycle behavior and authorization constraints.' : `Older conversation detail ${index}. ${'Implementation result and discussion. '.repeat(140)}`,
    } as ChatMessage))
    const current: ChatMessage = { id: 'current-request', role: 'user', status: 'complete', createdAt: 49, content: 'Review the current lifecycle behavior and report remaining risks.' }
    const chunks = []
    for await (const chunk of provider.streamMessage([...history, current], { conversationId: 'conversation-1', executionId: 'execution-1', context: { attachments: [], repositoryText: '', sources: [] } })) chunks.push(chunk)

    const promptCall = client.request.mock.calls.find(([method]) => method === 'session/prompt')
    const prompt = (promptCall?.[1] as { prompt: Array<{ text: string }> }).prompt[0].text
    expect(Buffer.byteLength(prompt)).toBeLessThanOrEqual(180_000)
    expect(prompt).toBe(current.content)
    expect(chunks.at(-1)).toEqual({ type: 'done' })
  })

  it('rejects attachments above the aggregate wire limit before sending any prompt', async () => {
    const { provider, client } = providerHarness()
    await expect(async () => {
      for await (const _chunk of provider.streamMessage(messages, { context: { attachments: [{ id: 'large', name: 'notes.txt', kind: 'text', data: 'x'.repeat(32 * 1024 * 1024) }], repositoryText: '', sources: [] } })) { /* consume */ }
    }).rejects.toThrow(/32 MiB ACP transport limit/i)
    expect(client.request).not.toHaveBeenCalledWith('session/prompt', expect.anything(), expect.anything())
  })

  it('sets the exact runtime-advertised reasoning option before sending the prompt', async () => {
    const model = 'gemini-fixture-with-thinking'
    const { client, service } = providerHarness(model)
    const options = [modeOption,
      { id: 'model', currentValue: model, options: [{ value: model, name: 'Gemini with thinking' }] },
      { id: 'thinking_budget', name: 'Thinking effort', currentValue: 'balanced', options: [
        { value: 'concise', name: 'Low' }, { value: 'balanced', name: 'Medium' }, { value: 'deep', name: 'High' },
      ] },
    ]
    client.request.mockImplementation(async (method: string, params?: Record<string, unknown>): Promise<Record<string, unknown>> => {
      if (method === 'session/set_config_option' && params?.configId === 'model') return { configOptions: options }
      if (method === 'session/set_config_option' && params?.configId === 'thinking_budget') return { configOptions: options.map(option => option.id === 'thinking_budget' ? { ...option, currentValue: params.value } : option) }
      if (method === 'session/prompt') {
        queueMicrotask(() => client.onMessage?.({ method: 'session/update', params: { sessionId: 'session-1', update: { sessionUpdate: 'agent_message_chunk', content: { text: 'Gemini response.' } } } }))
        return { stopReason: 'end_turn' }
      }
      return {}
    })
    const withEffort = new AntigravityProvider(service, '/authorized/workspace', model, async () => {}, 'high')
    for await (const _chunk of withEffort.streamMessage(messages)) { /* drain */ }
    expect(client.request).toHaveBeenCalledWith('session/set_config_option', { sessionId: 'session-1', configId: 'thinking_budget', value: 'deep' }, 20_000)
    const calls = client.request.mock.calls as unknown as Array<[string, Record<string, unknown>?]>
    expect(calls.findIndex(([method, params]) => method === 'session/set_config_option' && params?.configId === 'thinking_budget'))
      .toBeLessThan(calls.findIndex(([method]) => method === 'session/prompt'))
  })

  it('blocks an effort missing from the selected model runtime config without sending a prompt', async () => {
    const { service, client } = providerHarness('gemini-fixture-with-thinking')
    const withMax = new AntigravityProvider(service, '/authorized/workspace', 'gemini-fixture-with-thinking', async () => {}, 'max')
    await expect(async () => {
      for await (const _chunk of withMax.streamMessage(messages)) { /* no prompt expected */ }
    }).rejects.toThrow(/did not advertise max reasoning/i)
    expect(client.request).not.toHaveBeenCalledWith('session/prompt', expect.anything(), expect.anything())
  })

  it('does not send a project prompt when Athena is in Read Only mode', async () => {
    const { service } = providerHarness()
    const projectProvider = new AntigravityProvider(service, '/authorized/workspace', 'gemini-3-pro', async () => {})
    await expect(async () => {
      for await (const _chunk of projectProvider.streamMessage(messages, { permissionMode: 'read-only' })) { /* no output expected */ }
    }).rejects.toThrow(/cannot enforce.*Read Only/i)
    expect(service.connect).not.toHaveBeenCalled()
  })

  it('does not use an ACP default model when Athena has no selected catalog model', async () => {
    const { service } = providerHarness()
    const provider = new AntigravityProvider(service, '/authorized/workspace', null)
    await expect(async () => {
      for await (const _chunk of provider.streamMessage(messages)) { /* no output expected */ }
    }).rejects.toThrow(/choose a model.*no default or alternate model/i)
  })

  it('never grants ACP permission automatically when Athena approval UI is unavailable', async () => {
    const { provider, client } = providerHarness()
    client.request.mockImplementation(async (method: string) => {
      if (method === 'session/set_config_option') return { configOptions: [modeOption, { id: 'model', currentValue: 'gemini-3-pro', options: [{ value: 'gemini-3-pro', name: 'Gemini 3 Pro' }] }] }
      if (method === 'session/prompt') {
        client.onMessage?.({ jsonrpc: '2.0', id: 44, method: 'session/request_permission', params: {
          sessionId: 'session-1', options: [{ optionId: 'allow', kind: 'allow_once' }, { optionId: 'deny', kind: 'reject_once' }], toolCall: { title: 'Edit file', rawInput: { path: 'src/app.ts' } },
        } })
        await new Promise(resolve => setTimeout(resolve, 0))
        client.onMessage?.({ method: 'session/update', params: { sessionId: 'session-1', update: { sessionUpdate: 'agent_message_chunk', content: { text: 'The operation was denied.' } } } })
        return { stopReason: 'end_turn' }
      }
      return {}
    })
    for await (const _chunk of provider.streamMessage(messages)) { /* drain */ }
    expect(client.respond).toHaveBeenCalledWith(44, { outcome: { outcome: 'selected', optionId: 'deny' } })
  })
  it('rejects unrestricted Full Access before spawning ACP or asking for approval', async () => {
    const { provider, client, service } = providerHarness()
    await expect(async () => { for await (const _chunk of provider.streamMessage(messages, { permissionMode: 'full-access' })) { /* drain */ } }).rejects.toThrow(/Full Access/)
    expect(service.connect).not.toHaveBeenCalled()
    expect(client.respond).not.toHaveBeenCalled()
  })

  it('closes an open native approval when ACP disconnects', async () => {
    const { provider, client } = providerHarness()
    let approvalSignal: AbortSignal | undefined
    client.request.mockImplementation(async (method: string) => {
      if (method === 'session/set_config_option') return { configOptions: [modeOption, { id: 'model', currentValue: 'gemini-3-pro', options: [{ value: 'gemini-3-pro', name: 'Gemini 3 Pro' }] }] }
      if (method === 'session/prompt') {
        client.onMessage?.({ id: 'pending-approval', method: 'session/request_permission', params: { sessionId: 'session-1', options: [{ optionId: 'allow', kind: 'allow_once' }] } })
        await vi.waitFor(() => expect(approvalSignal).toBeDefined())
        throw new Error('Antigravity ACP connection closed.')
      }
      return {}
    })
    await expect(async () => {
      for await (const _chunk of provider.streamMessage(messages, { permissionMode: 'ask', requestApproval: async (_title, _description, signal) => {
        approvalSignal = signal
        return new Promise<boolean>(resolve => signal.addEventListener('abort', () => resolve(false), { once: true }))
      } })) { /* drain */ }
    }).rejects.toThrow(/disconnected/i)
    expect(approvalSignal?.aborted).toBe(true)
  })
})
