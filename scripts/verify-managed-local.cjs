// Run against a signed app with disposable profiles. The download scenario explicitly
// requests the public 105 MB SmolLM2 fixture. Other scenarios use existing GGUF files.
const { _electron: electron } = require(require.resolve('@playwright/test', { paths: [process.cwd()] }))
const fs = require('node:fs/promises'),
  os = require('node:os'),
  path = require('node:path'),
  cp = require('node:child_process')
const assert = require('node:assert/strict')
const binary = path.resolve(process.env.ATHENA_LOCAL_BINARY || 'release/mac-arm64/Athena.app/Contents/MacOS/Athena')
const scenario = process.argv[2] || 'chat'
let output

const results = [],
  wait = (ms) => new Promise((r) => setTimeout(r, ms))
const record = (test, details) => {
  results.push({ test, details })
  console.log(JSON.stringify({ test, details }))
  return fs.writeFile(path.join(output, 'results.json'), JSON.stringify(results, null, 2))
}
let app, page, profile, project
async function finish() {
  if (!app) return
  const child = app.process(),
    pid = child.pid
  await Promise.race([app.close(), wait(8000)])
  if (child.exitCode === null && !child.signalCode) {
    console.log('slow test shutdown', pid)
    child.kill('SIGTERM')
    await wait(1200)
  }
  if (child.exitCode === null && !child.signalCode) child.kill('SIGKILL')
}
async function start() {
  app = await electron.launch({
    executablePath: binary,
    args: ['--user-data-dir=' + profile, '--mute-audio'],
    timeout: 50000,
    env: { ...process.env },
  })
  assert.equal(await fs.realpath(await app.evaluate(({ app }) => app.getPath('userData'))), profile)
  for (let i = 0; i < 180 && !app.windows().find((p) => p.url().includes('surface=control')); i++) await wait(200)
  page = app.windows().find((p) => p.url().includes('surface=control'))
  assert(page, 'control window')
  await app.evaluate(({ dialog }) => {
    dialog.showMessageBox = async (_w, m) => ({
      response: m.buttons.some((b) => /Accept license|^Remove$/.test(b)) ? 1 : 0,
      checkboxChecked: false,
    })
    const original = global.fetch
    global.fetch = async (input, init) => {
      const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url)
      if (global.athenaOfflineTest && !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname))
        throw new Error('Offline test blocks external network')
      if (
        url.hostname === '127.0.0.1' &&
        url.pathname.endsWith('/chat/completions') &&
        typeof init?.body === 'string' &&
        init.body.includes('Live search evidence from Local SearXNG')
      )
        global.athenaSawSearchEvidence = true
      if (
        url.hostname === '127.0.0.1' &&
        url.pathname.endsWith('/chat/completions') &&
        typeof init?.body === 'string'
      ) {
        const input = JSON.parse(init.body).messages
        const parts = input
          .flatMap((m) => (Array.isArray(m.content) ? m.content : []))
          .filter((p) => p.type === 'text')
          .map((p) => p.text)
        if (
          parts.some((s) => s.includes('fixture-note.txt') && s.includes('VIOLET-915')) &&
          parts.some((s) => s.includes('observations.txt') && s.includes('AMBER-620'))
        )
          global.athenaReceivedBothAttachments = true
      }
      if (
        url.pathname.endsWith('/chat/completions') ||
        url.pathname.endsWith('/responses') ||
        url.pathname.endsWith('/messages')
      ) {
        ;(global.athenaDestinations ??= []).push(url.hostname)
        if (url.hostname !== '127.0.0.1') throw new Error('Online inference blocked in local acceptance test')
      }
      return original(input, init)
    }
  })
  page.setDefaultTimeout(25000)
}
const local = () => page.evaluate(() => window.athena.getLocalStatus())
const cmd = (c) => page.evaluate((c) => window.athena.manageLocalModel(c), c)
const chat = () => page.evaluate(() => window.athena.getChat())
async function pick(file) {
  await app.evaluate(({ dialog }, file) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] })
  }, file)
}
async function waitFor(fn, seconds = 100) {
  let value
  for (let i = 0; i < seconds * 5; i++) {
    value = await fn()
    if (value) return value
    await wait(200)
  }
  throw Error('Timed out waiting for ' + fn.toString().slice(0, 200))
}
async function turn(prompt) {
  const before = await chat()
  await page.evaluate(() => {
    window.athenaTestDeltas = []
    window.athenaTestOff?.()
    window.athenaTestOff = window.athena.onChat((s) => {
      const m = s.messages.at(-1)
      if (m?.role === 'assistant' && m.status === 'streaming' && m.content.length)
        window.athenaTestDeltas.push(m.content.length)
    })
  })
  const sent = await page.evaluate(({ id, prompt }) => window.athena.sendChat({ sessionId: id, text: prompt }), {
    id: before.sessionId,
    prompt,
  })
  assert(sent.ok, sent.message)
  const result = await waitFor(async () => {
    const s = await chat(),
      m = s.messages.at(-1),
      a = m?.execution?.approval
    if (a) {
      const [command, cwd, policy] = a.description.split('\n')
      const gitStatus =
        'git --no-pager -c core.hooksPath=/dev/null -c core.fsmonitor=false -c diff.external= -c credential.helper= status --short --branch'
      const testCommand =
        ['npm test', 'npm run test', 'node verify.cjs', gitStatus].includes(command) &&
        cwd === 'Working directory: ' + project &&
        policy ===
          'Filesystem scope: project-only. Network: blocked. Dependency writes: blocked. Source-file writes are blocked.'
      const fixtureEdit =
        a.title === 'Review project changes' &&
        a.changes?.length &&
        a.changes.every((change) => change.path === 'result.txt')
      const allow = Boolean(testCommand || fixtureEdit)
      await page.evaluate(
        ({ id, approvalId, allow }) => window.athena.chatSession({ action: 'agent-approval', id, approvalId, allow }),
        { id: s.sessionId, approvalId: a.id, allow }
      )
    }
    return s.phase === 'idle' && m?.role === 'assistant' && m.id !== before.messages.at(-1)?.id && m
  }, 170)
  const deltas = await page.evaluate(() => window.athenaTestDeltas)
  const e = result.execution
  const observed = {
    status: result.status,
    error: result.error,
    text: result.content.slice(0, 550),
    updates: new Set(deltas).size,
    provider: e?.providerId,
    engine: e?.routing?.engine,
    tools: e?.activities?.map((a) => [a.tool, a.status, a.summary?.slice(0, 120)]),
    search: e?.taskCheckpoint?.searchAttempts?.map((a) => ({ provider: a.provider, status: a.status })),
    sources: e?.webSources?.length,
  }
  console.log('turn', JSON.stringify(observed))
  return observed
}
async function chatScenario() {
  profile = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'athena-local-signed-')))
  project = path.join(profile, 'project')
  await fs.mkdir(project)
  cp.execFileSync('git', ['-C', project, 'init', '--quiet', '--initial-branch=main'])
  console.log('profile', profile)
  await fs.writeFile(
    path.join(profile, 'settings.json'),
    JSON.stringify({
      aiMode: 'unconfigured',
      strictOffline: false,
      voiceEnabled: false,
      floatingEnabled: false,
      liveVoice: { engine: 'live', cloudAllowed: false, chosen: true },
      randomMovement: false,
      webAccess: { automaticStartup: false, webSearchEnabled: false },
      subagents: { enabled: false },
      localAI: { contextLength: 8192, maxOutputTokens: 512, temperature: 0, keepAliveMinutes: 2 },
    })
  )
  await start()
  await page.getByRole('button', { name: 'AI', exact: true }).click()
  await page.getByRole('button', { name: 'Local AI', exact: true }).click()
  await page.getByRole('heading', { name: 'Local Runtime' }).waitFor()
  const info = await local()
  assert(info.managed.available)
  await record('signed settings, hardware', {
    runtime: info.managed.version,
    gpu: info.managed.gpu,
    memory: info.totalMemoryBytes,
    arch: info.arch,
    installed: info.models.length,
  })
  // A clean Athena profile still sees machine-wide CLI accounts. Disable those
  // account bindings only inside this disposable profile.
  await page.evaluate(async () => {
    const api = window.athena,
      list = await api.getUnifiedAccounts()
    const disabled = {}
    for (const a of list.accounts)
      if (a.route.provider !== 'local') disabled[JSON.stringify([a.route.provider, a.route.accountId])] = false
    await api.updateSettings({ unifiedAccountEnabled: disabled })
  })
  const bad = path.join(project, 'invalid.gguf')
  await fs.writeFile(bad, 'not a model')
  await pick(bad)
  assert.equal((await cmd({ action: 'import' })).ok, false)
  const blob = process.env.ATHENA_TEST_GGUF
  assert(blob, 'Set ATHENA_TEST_GGUF to a tool-capable local model')
  const gguf = path.join(profile, 'fixture.gguf')
  await fs.copyFile(blob, gguf, require('node:fs').constants.COPYFILE_FICLONE)
  await pick(gguf)
  const imported = await cmd({ action: 'import' })
  await record('GGUF import', imported)
  assert(imported.ok, imported.message)
  let model = (await local()).models.find((m) => m.source === 'imported')
  assert(model?.usable)
  await record('GGUF capability probe', {
    model: model.label,
    capabilities: model.capabilities,
    context: model.contextLength,
    quant: model.quantization,
  })
  await page.evaluate(async (id) => {
    const api = window.athena,
      s = (await api.getSnapshot()).settings
    await api.updateSettings({ localAI: { ...s.localAI, defaultModel: id } })
  }, model.name)
  await page.getByRole('button', { name: 'Open Chat Conversation' }).click()
  const selected = await chat()
  assert.equal(selected.config.accountRoute?.provider, 'local')
  assert.equal(selected.config.model, model.name)
  await page.getByRole('button', { name: 'Conversation model', exact: true }).click()
  await page.getByRole('listbox').getByText('Local Models', { exact: true }).waitFor()
  await page.keyboard.press('Escape')
  const reply = await turn('Explain in two sentences what a rainbow is.')
  await record('A actual local streaming and default', reply)
  assert.equal(reply.status, 'complete')
  assert.equal(reply.engine, 'athena-sandbox')
  assert(reply.text.length > 10 && reply.updates > 0)
  const initialId = selected.sessionId
  // Exercise restart, history and repeated use of the same signed model.
  await finish()
  app = undefined
  await start()
  let state = await chat()
  assert.equal(state.sessionId, initialId)
  assert.equal(state.messages.at(-1).status, 'complete')
  assert.equal(state.config.model, model.name)
  await record('B restart restores library, route and history', { messages: state.messages.length })
  await page.evaluate(async () => {
    const api = window.athena,
      s = (await api.getSnapshot()).settings
    await api.updateSettings({
      strictOffline: true,
      automationPermissions: {
        ...s.automationPermissions,
        fileReading: true,
        fileModification: true,
        terminalExecution: true,
        projectManagement: true,
        gitOperations: true,
        browserAccess: true,
      },
    })
    await api.setPermissionEnabled({ permission: 'personalFiles', enabled: true })
  })
  await app.evaluate(() => {
    global.athenaOfflineTest = true
  })
  await page.context().setOffline(true)
  const offline = await turn('Reply with the words local chat works.')
  await record('E offline inference', offline)
  await page.evaluate(() => window.athena.chatSession({ action: 'create' }))
  const attachmentChat = (await chat()).sessionId
  const note = path.join(profile, 'fixture-note.txt')
  await fs.writeFile(note, 'Inventory marker VIOLET-915.')
  await pick(note)
  const picked = await page.evaluate(
    (id) => window.athena.chatContext({ action: 'pick-files', sessionId: id }),
    attachmentChat
  )
  assert(picked.ok, picked.message)
  const pasted = await page.evaluate(
    (id) =>
      window.athena.chatContext({
        action: 'import-pasted',
        sessionId: id,
        name: 'observations.txt',
        text: 'Survey marker AMBER-620.\n' + 'Observation recorded.\n'.repeat(200),
      }),
    attachmentChat
  )
  assert(pasted.ok, pasted.message)
  const withFiles = await turn('Copy the two hyphenated codes from the attached text. Return one code per line.')
  const receivedBoth = await app.evaluate(() => !!global.athenaReceivedBothAttachments)
  assert(receivedBoth, 'The loopback model request must contain both selected file contents')
  assert.equal(withFiles.status, 'complete')
  let recalled = withFiles.text
  if (!recalled.includes('VIOLET-915'))
    recalled +=
      ' ' + (await turn('Read the previously attached fixture-note.txt. What is its exact inventory marker?')).text
  if (!recalled.includes('AMBER-620'))
    recalled += ' ' + (await turn('Read the previously pasted observations.txt. What is its exact survey marker?')).text
  await record('E offline attachments and long pasted text', {
    receivedBoth,
    answeredBoth: recalled.includes('VIOLET-915') && recalled.includes('AMBER-620'),
    firstReply: withFiles.text,
  })
  await page.evaluate(() => window.athena.chatSession({ action: 'create' }))
  await fs.writeFile(path.join(project, 'source.txt'), 'LILAC-742\n')
  await fs.writeFile(
    path.join(project, 'package.json'),
    JSON.stringify({ name: 'local-test', scripts: { test: 'node verify.cjs' } })
  )
  await fs.writeFile(
    path.join(project, 'verify.cjs'),
    "require('node:assert/strict').equal(require('node:fs').readFileSync('result.txt','utf8').trim(),'READY LILAC-742'); console.log('SANDBOX_TEST_PASSED')"
  )
  await pick(project)
  const conn = await page.evaluate(async () =>
    window.athena.chatContext({ action: 'connect', sessionId: (await window.athena.getChat()).sessionId })
  )
  assert(conn.ok, conn.message)
  const tuned = await cmd({
    action: 'configure',
    model: model.name,
    config: {
      contextLength: 16384,
      maxOutputTokens: 1024,
      temperature: 0,
      keepAliveMinutes: 2,
      gpuLayers: -1,
      threads: 0,
      batch: 256,
      kvCache: 'f16',
    },
  })
  assert(tuned.ok, tuned.message)
  const cs = await chat()
  if (!cs.config.accountRoute)
    await page.evaluate(
      ({ id, model }) =>
        window.athena.chatSession({
          action: 'select-account-model',
          id,
          route: { provider: 'local', accountId: 'athena-llama' },
          model,
        }),
      { id: cs.sessionId, model: model.name }
    )
  await page.evaluate(
    (id) =>
      window.athena.chatSession({
        action: 'project-permissions',
        id,
        mode: 'workspace-auto',
        allowCommands: true,
        allowDeletion: false,
      }),
    cs.sessionId
  )
  for (const [label, prompt] of [
    ['read', 'Use read_file on source.txt. Report the exact value.'],
    ['create', 'Use create_file to create result.txt with exactly DRAFT LILAC-742 as its content.'],
    ['edit', 'Edit result.txt to replace "DRAFT" with "READY".'],
    [
      'command',
      'Run the project test using execute_command with executable npm and args ["test"]. Report the actual exit status.',
    ],
  ]) {
    try {
      const r = await turn(prompt)
      await record('C ' + label, r)
    } catch (err) {
      await record('C ' + label, { error: String(err) })
      await page.evaluate(() => window.athena.stopChat())
    }
  }
  const file = await fs.readFile(path.join(project, 'result.txt'), 'utf8').catch(() => null)
  const exit = cp.spawnSync(process.execPath, ['verify.cjs'], { cwd: project }).status
  await record('C actual file and test', { file, exit })
  const git = await turn('Use git_status to inspect the project. Report whether result.txt is untracked.')
  const activity = (await chat()).messages.at(-1).execution.activities.find((a) => a.tool === 'git_status')
  assert.equal(activity?.status, 'complete')
  assert.equal(activity.exitCode, 0)
  assert.match(activity.fullOutput, /\?\? result\.txt/)
  const independentlyObserved = cp
    .execFileSync('git', ['-C', project, 'status', '--short', '--', 'result.txt'], {
      encoding: 'utf8',
    })
    .trim()
  assert.equal(independentlyObserved, '?? result.txt')
  assert.equal(git.engine, 'athena-sandbox')
  await record('C sandbox Git status', {
    engine: git.engine,
    tool: activity.tool,
    exitCode: activity.exitCode,
    independentlyObserved,
  })
  const noSearch = await turn('Search the web for the current weather in Manila.')
  await record('E offline web search', noSearch)
  await page.context().setOffline(false)
  await app.evaluate(() => {
    global.athenaOfflineTest = false
  })
  await page.evaluate(async () => {
    const api = window.athena,
      s = (await api.getSnapshot()).settings
    await api.updateSettings({
      strictOffline: false,
      webAccess: {
        ...s.webAccess,
        webSearchEnabled: true,
        searchProvider: 'searxng',
        automaticSearch: false,
        automaticStartup: true,
      },
    })
    await api.chatSession({ action: 'create' })
  })
  const search = await turn(
    'Search the web for the official SearXNG documentation. Use the retrieved source URL in your answer.'
  )
  await record('D live SearXNG', {
    ...search,
    evidenceInModelRequest: await app.evaluate(() => !!global.athenaSawSearchEvidence),
  })
  const destinations = await app.evaluate(() => global.athenaDestinations ?? [])
  assert(destinations.every((v) => v === '127.0.0.1'))
  await record('F inference destinations', [...new Set(destinations)])
  const status = await local()
  await record('G state', status.managed.runtime)
  const panel = app.windows().find((win) => win.url().includes('surface=panel'))
  if (panel) {
    const previousPid = children()[0]?.pid
    const provider = await page.evaluate(async (id) => {
      const api = window.athena,
        s = (await api.getSnapshot()).settings
      await api.updateSettings({ localAI: { ...s.localAI, model: id } })
      if (s.liveVoice.engine !== 'live') throw new Error('Expected the separately configured GPT-Live voice engine')
      return JSON.stringify([s.liveVoice, s.localVoice])
    }, model.name)
    const mainPage = page
    page = panel
    try {
      const reply = await turn('Reply with the word lilac.')
      await record('H Floating local assistant', {
        ...reply,
        reusedRuntime: previousPid && children()[0]?.pid === previousPid,
        engine: 'live',
        voiceConfigurationPreserved: await mainPage.evaluate(async (p) => {
          const s = (await window.athena.getSnapshot()).settings
          return s.liveVoice.engine === 'live' && JSON.stringify([s.liveVoice, s.localVoice]) === p
        }, provider),
      })
    } finally {
      page = mainPage
    }
  }

  for (const theme of ['light', 'dark', 'starry']) {
    await page.evaluate((theme) => window.athena.updateSettings({ appearance: theme }), theme)
    await page.getByRole('button', { name: 'AI', exact: true }).click()
    await page.getByRole('button', { name: 'Local AI', exact: true }).click()
    await page.getByRole('heading', { name: 'Recommended Models' }).waitFor()
    await page.waitForFunction((t) => document.documentElement.dataset.appearance === t, theme)
    // The settings surface animates a palette change. Long-running decorations
    // share this document, so synchronize only with the theme transition.
    await page.waitForTimeout(400)
    await page.screenshot({ path: path.join(output, theme + '.png'), animations: 'disabled' })
  }
  await record('H themes', ['light', 'dark', 'starry'])
  await cmd({ action: 'unload', model: model.name })
  assert.equal((await local()).managed.runtime.state, 'idle')
  const removed = await cmd({ action: 'remove', model: model.name })
  assert(removed.ok, removed.message)
  await fs.access(gguf)
  await record('B removal preserves imported source', true)
  assert.match(results.find((t) => t.test === 'C create').details.text, /sandbox created result\.txt and verified/i)
  assert.equal(file.trim(), 'READY LILAC-742')
  assert.equal(exit, 0)
  for (const tool of ['read', 'create', 'edit', 'command']) {
    const r = results.find((t) => t.test === 'C ' + tool)?.details
    assert.equal(r.status, 'complete')
    assert(
      r.tools?.some((t) => t[1] === 'complete'),
      'Missing sandbox receipt for ' + tool
    )
  }
  assert.equal(search.status, 'complete')
  assert(search.search?.some((t) => t.provider === 'searxng' && t.status === 'success'))
  assert(await app.evaluate(() => !!global.athenaSawSearchEvidence))
  assert.equal(offline.status, 'complete')
  assert(/offline|unavailable|internet/iu.test(noSearch.text))
  assert(destinations.length > 0)
  assert(
    results.some(
      (t) =>
        t.test === 'H Floating local assistant' &&
        t.details.status === 'complete' &&
        t.details.voiceConfigurationPreserved &&
        t.details.reusedRuntime
    )
  )
}

async function downloadScenario() {
  profile = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'athena-local-download-')))
  await fs.writeFile(
    path.join(profile, 'settings.json'),
    JSON.stringify({
      aiMode: 'unconfigured',
      voiceEnabled: false,
      webAccess: { automaticStartup: false },
      strictOffline: true,
      localAI: { contextLength: 4096, maxOutputTokens: 256 },
    })
  )
  await start()
  const repo = 'bartowski/SmolLM2-135M-Instruct-GGUF'
  const list = await cmd({ action: 'lookup', repo })
  assert(list.ok, list.message)
  const m = list.files.find((x) => x.file === 'SmolLM2-135M-Instruct-Q4_K_M.gguf')
  assert(m)
  await record('B verified HF metadata', { repo, file: m.file, bytes: m.bytes, revision: m.revision })
  const download = { action: 'download', repo, file: m.file, revision: m.revision }
  for (const action of ['cancel', 'pause']) {
    let started = await cmd(download)
    assert(started.ok, started.message)
    await waitFor(async () => {
      const t = (await local()).managed.transfer
      if (t?.state === 'failed') throw Error(t.error)
      return t?.completed > 0
    }, 80)
    const r = await cmd({ action })
    assert(r.ok, r.message)
    const t = (await local()).managed.transfer
    if (action === 'cancel') assert.equal(t, null)
    else assert.equal(t.state, 'paused')
    await record('B ' + action + ' real Hugging Face transfer', t ? { bytes: t.completed } : true)
  }
  await finish()
  app = undefined
  await start()
  assert.equal((await local()).managed.transfer.state, 'paused')
  assert((await cmd({ action: 'resume' })).ok)
  await waitFor(async () => {
    const s = await local()
    if (s.managed.transfer?.state === 'failed') throw Error(s.managed.transfer.error)
    return s.models.some((x) => x.digest === m.sha256)
  }, 150)
  const model = (await local()).models.find((x) => x.digest === m.sha256)
  await record('B resumed and verified downloaded model', {
    digest: model.digest,
    bytes: model.size,
    capabilities: model.capabilities,
  })
  assert((await cmd({ action: 'load', model: model.name })).ok)
  assert.equal((await local()).managed.runtime.model, model.name)
  assert((await cmd({ action: 'unload', model: model.name })).ok)
  const file = path.join(profile, 'athena-local', 'gguf', m.sha256 + '.gguf')
  await app.evaluate(({ dialog }) => {
    dialog.showMessageBox = async () => ({ response: 0, checkboxChecked: false })
  })
  assert.equal((await cmd({ action: 'remove', model: model.name })).ok, false)
  await fs.access(file)
  await app.evaluate(({ dialog }) => {
    dialog.showMessageBox = async () => ({ response: 1, checkboxChecked: false })
  })
  assert((await cmd({ action: 'remove', model: model.name })).ok)
  await assert.rejects(fs.access(file))
  await record('B confirmed removal deletes downloaded file', true)
}

function children() {
  const root = app.process().pid,
    rows = cp
      .execFileSync('ps', ['-axo', 'pid=,ppid=,rss=,comm='], { encoding: 'utf8' })
      .split('\n')
      .map((l) => /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(.+)$/.exec(l))
      .filter(Boolean)
  const owned = new Set([root])
  for (let i = 0; i < 4; i++) for (const [, pid, parent] of rows) if (owned.has(+parent)) owned.add(+pid)
  return rows
    .filter((r) => owned.has(+r[1]) && r[4].endsWith('/llama-runtime/llama-server'))
    .map((r) => ({ pid: +r[1], residentMiB: Math.round(+r[3] / 1024) }))
}
async function lifecycleScenario() {
  profile = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'athena-local-lifecycle-')))
  await fs.writeFile(
    path.join(profile, 'settings.json'),
    JSON.stringify({
      aiMode: 'unconfigured',
      voiceEnabled: false,
      strictOffline: true,
      webAccess: { automaticStartup: false },
      localAI: { contextLength: 8192, maxOutputTokens: 256, temperature: 0, keepAliveMinutes: 2 },
    })
  )
  await start()
  const small = process.env.ATHENA_TEST_SMALL_GGUF,
    big = process.env.ATHENA_TEST_GGUF
  assert(small && big, 'Supply both model fixture paths')
  for (const [i, src] of [small, big].entries()) {
    const file = path.join(profile, 'fixture' + i + '.gguf')
    await fs.copyFile(src, file, require('node:fs').constants.COPYFILE_FICLONE)
    await pick(file)
    const result = await cmd({ action: 'import' })
    assert(result.ok, result.message)
  }
  const [sm, lg] = (await local()).models.sort((a, b) => a.size - b.size)
  const order = async (model) => {
    const s = await chat()
    const result = await page.evaluate(
      ({ id, model }) =>
        window.athena.chatSession({
          action: 'select-account-model',
          id,
          route: { provider: 'local', accountId: 'athena-llama' },
          model,
        }),
      { id: s.sessionId, model }
    )
    assert(result.ok, result.message)
  }
  await page.evaluate(async (preferred) => {
    const api = window.athena,
      catalog = await api.getUnifiedAccounts(),
      state = (await api.getSnapshot()).settings
    const disabled = Object.fromEntries(
      catalog.accounts
        .filter((a) => a.route.provider !== 'local')
        .map((a) => [JSON.stringify([a.route.provider, a.route.accountId]), false])
    )
    await api.updateSettings({
      unifiedAccountEnabled: disabled,
      localAI: { ...state.localAI, defaultModel: preferred },
    })
  }, sm.name)
  const first = (await chat()).sessionId
  await order(lg.name)
  assert((await cmd({ action: 'load', model: lg.name })).ok)
  const one = children()
  assert.equal(one.length, 1)
  assert((await cmd({ action: 'load', model: lg.name })).ok)
  assert.deepEqual(
    children().map((c) => c.pid),
    one.map((c) => c.pid)
  )
  await record('G single GPU instance', { state: (await local()).managed.runtime, processes: one })
  await page.evaluate(() => window.athena.chatSession({ action: 'create' }))
  assert.equal((await chat()).config.model, sm.name)
  await record('B new chat chooses configured default independently of previous chat', true)
  await order(sm.name)
  const second = (await chat()).sessionId
  assert.notEqual(second, first)
  const config = {
    contextLength: 4096,
    maxOutputTokens: 128,
    temperature: 0,
    keepAliveMinutes: 2,
    gpuLayers: 0,
    threads: 2,
    batch: 128,
    kvCache: 'f16',
  }
  assert((await cmd({ action: 'configure', model: sm.name, config })).ok)
  assert((await cmd({ action: 'load', model: sm.name })).ok)
  const cpu = await turn('Reply with a short greeting.')
  assert.equal(cpu.status, 'complete')
  assert(cpu.text.length)
  await record('G forced CPU and switch', { ...cpu, processes: children(), state: (await local()).managed.runtime })
  const active = children()
  assert.equal(active.length, 1)
  assert(!one.find((x) => x.pid === active[0].pid))
  process.kill(active[0].pid, 'SIGKILL')
  await waitFor(async () => (await local()).managed.runtime.state === 'error', 12)
  assert((await cmd({ action: 'load', model: sm.name })).ok)
  await record('G crash recovery', { differentPid: children()[0].pid !== active[0].pid })
  await page.evaluate((id) => window.athena.chatSession({ action: 'switch', id }), first)
  assert.equal((await chat()).config.model, lg.name)
  assert.equal((await chat()).messages.length, 0)
  await page.evaluate((id) => window.athena.chatSession({ action: 'switch', id }), second)
  assert.equal((await chat()).config.model, sm.name)
  assert.equal((await chat()).messages.at(-1).content, cpu.text)
  await record('G conversation isolation', true)
  await page.evaluate((id) => window.athena.chatSession({ action: 'switch', id }), first)
  const firstSend = await page.evaluate(
    (id) =>
      window.athena.sendChat({
        sessionId: id,
        text: 'Write a detailed, long history of astronomy in twelve sections.',
      }),
    first
  )
  assert(firstSend.ok, firstSend.message)
  await waitFor(async () => {
    const r = (await local()).managed.runtime
    return r.active > 0 && r.model === lg.name
  }, 30)
  const unloading = await cmd({ action: 'unload', model: lg.name })
  assert.equal(unloading.ok, false)
  await page.evaluate((id) => window.athena.chatSession({ action: 'switch', id }), second)
  const secondSend = await page.evaluate(
    (id) => window.athena.sendChat({ sessionId: id, text: 'Reply with a single greeting.' }),
    second
  )
  assert(secondSend.ok, secondSend.message)
  await page.evaluate((id) => window.athena.chatSession({ action: 'switch', id }), first)
  await page.evaluate(() => window.athena.stopChat())
  await page.evaluate((id) => window.athena.chatSession({ action: 'switch', id }), second)
  await waitFor(async () => {
    const state = await chat()
    return state.phase === 'idle' && state.messages.length >= 4 && state.messages.at(-1).status === 'complete'
  }, 60)
  assert.equal(children().length, 1)
  await record('G active unload refused, second conversation completes after cancellation', true)
  await cmd({ action: 'configure', model: sm.name, config: { ...config, keepAliveMinutes: 0 } })
  assert((await cmd({ action: 'load', model: sm.name })).ok)
  await waitFor(async () => (await local()).managed.runtime.state === 'idle', 12)
  await record('G idle release', true)
  await page.evaluate(async () => {
    const api = window.athena,
      s = (await api.getSnapshot()).settings
    await api.updateSettings({ localAI: { ...s.localAI, defaultModel: 'gguf:' + 'a'.repeat(64) } })
    await api.chatSession({ action: 'create' })
  })
  assert.equal((await chat()).config.model, sm.name)
  await record('B missing default selects smallest usable installed model', true)
  const sparse = path.join(profile, 'memory-limit.gguf'),
    src = await fs.open(small, 'r'),
    out = await fs.open(sparse, 'wx')
  try {
    const bytes = Buffer.alloc(1024 * 1024)
    await src.read(bytes, 0, bytes.length, 0)
    await out.write(bytes)
    await out.truncate(os.totalmem() + 1024)
  } finally {
    await src.close()
    await out.close()
  }
  await pick(sparse)
  const refused = await cmd({ action: 'import' })
  await fs.unlink(sparse)
  assert(!refused.ok && /memory/i.test(refused.message), refused.message)
  await record('G memory refusal', refused.message)
  assert((await cmd({ action: 'load', model: lg.name })).ok)
  const owned = children()
  assert.equal(owned.length, 1)
  await finish()
  app = undefined
  await waitFor(
    async () =>
      owned.every((c) => {
        try {
          process.kill(c.pid, 0)
          return false
        } catch {
          return true
        }
      }),
    12
  )
  await record('G clean shutdown', true)
}

async function routesScenario() {
  profile = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'athena-disabled-routes-')))
  const routes = [
    ['subscription', 'codex-local', 'codex-app-server'],
    ['antigravity', 'antigravity', 'antigravity-acp'],
    ['cursor', 'cursor', 'cursor-acp'],
    ['copilot', 'fixture-copilot', 'athena-sandbox'],
    ['claude-api', 'claude-api', 'athena-sandbox'],
    ['cloud', 'openai-api', 'athena-sandbox'],
    ['third-party', 'fixture-gateway', 'athena-sandbox'],
  ]
  const settings = {
    aiMode: 'unconfigured',
    voiceEnabled: false,
    webAccess: { automaticStartup: false },
    unifiedAccountEnabled: Object.fromEntries(
      routes.map(([provider, accountId]) => [JSON.stringify([provider, accountId]), false])
    ),
  }
  await fs.writeFile(path.join(profile, 'settings.json'), JSON.stringify(settings))
  await start()
  await page.evaluate(() => window.athena.chatSession({ action: 'create' }))
  await finish()
  app = undefined
  const file = path.join(profile, 'conversations.json'),
    library = JSON.parse(await fs.readFile(file, 'utf8')),
    sample = library.sessions[0]
  library.sessions = routes.map(([provider, accountId]) => ({
    ...sample,
    id: require('node:crypto').randomUUID(),
    config: { ...sample.config, accountRoute: { provider, accountId }, model: 'test-disabled-model' },
    messages: [],
  }))
  library.activeId = library.sessions[0].id
  await fs.writeFile(file, JSON.stringify(library))
  await start()
  for (const [i, [provider, , engine]] of routes.entries()) {
    const id = library.sessions[i].id
    const changed = await page.evaluate((id) => window.athena.chatSession({ action: 'switch', id }), id)
    assert(changed.ok, changed.message)
    const result = await turn('Verify that this disabled account stops before inference.')
    assert.equal(result.status, 'error')
    assert.equal(result.engine, engine)
    assert.match(result.error, /disabled|reconnect|not connected|authentication|account/i)
    await record('F disabled signed route ' + provider, { engine: result.engine, status: result.status })
  }
  assert.equal((await app.evaluate(() => global.athenaDestinations ?? [])).length, 0)
}
async function run() {
  if (process.platform !== 'darwin') throw Error('This signed application verification harness targets macOS.')
  cp.execFileSync('/usr/bin/codesign', ['--verify', '--deep', '--strict', path.resolve(path.dirname(binary), '../..')])
  output = await fs.mkdtemp(path.join(os.tmpdir(), 'athena-local-results-'))
  console.log('Verification artifacts', output)
  const scenarios = {
    chat: chatScenario,
    download: downloadScenario,
    lifecycle: lifecycleScenario,
    routes: routesScenario,
  }
  if (!Object.hasOwn(scenarios, scenario)) throw Error('Choose chat, download, lifecycle, or routes.')
  await scenarios[scenario]()
}
run()
  .catch(async (error) => {
    console.error(error)
    if (output) await record('Test stopped', String(error))
    process.exitCode = 1
  })
  .finally(async () => {
    await finish()
    // Every scenario creates its own profile with mkdtemp. Keep failed runs
    // for diagnosis and release successful runs' model copies and caches.
    if (!process.exitCode && profile) await fs.rm(profile, { recursive: true, force: true })
  })
