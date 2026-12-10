import { useEffect, useRef, useState } from 'react'
import { Cpu, Download, HardDrive, FolderOpen } from 'lucide-react'
import { Section, SettingRow, SettingsDisclosure, Toggle } from '../../components/ui/Controls'
import { CustomSelect } from '../../components/ui/CustomSelect'
import { desktop } from '../../services/desktop'
import { useAthena } from '../../store/athenaStore'
import type { LocalAISettings as LocalSettings, LocalModel, LocalStatus } from '../../../shared/localAI'
import {
  estimatedModelBytes,
  recommendedModels,
  runtimeTuningSchema,
  type DownloadModel,
  type LocalCommand,
  type ModelConfiguration,
} from '../../../shared/managedLocal'

const size = (bytes: number) =>
  bytes >= 1024 ** 3 ? (bytes / 1024 ** 3).toFixed(1) + ' GiB' : Math.round(bytes / 1024 ** 2) + ' MiB'
const name = (model: LocalModel) => model.label || model.name
const capabilities = (model: LocalModel) =>
  [
    model.capabilities.includes('tools') ? 'Verified tool calls' : 'Chat only',
    model.capabilities.includes('vision') ? 'Vision' : 'Text input',
    ...(model.capabilities.includes('thinking') ? ['Reasoning'] : []),
  ].join(' · ')

function RuntimeConfiguration({
  model,
  local,
  save,
}: {
  model: LocalModel
  local: LocalSettings
  save: (config: ModelConfiguration | null) => void
}) {
  const automatic = {
    ...runtimeTuningSchema.parse({}),
    contextLength: Math.min(8192, local.contextLength),
    temperature: local.temperature,
    maxOutputTokens: local.maxOutputTokens,
    keepAliveMinutes: local.keepAliveMinutes,
  }
  const [draft, setDraft] = useState(model.config ?? automatic)
  const fields: Array<[keyof Omit<ModelConfiguration, 'kvCache'>, string, number, number, number]> = [
    ['contextLength', 'Context window', 512, 262144, 1],
    ['gpuLayers', 'GPU layers (−1 automatic, 0 CPU)', -1, 512, 1],
    ['threads', 'CPU threads (0 automatic)', 0, 256, 1],
    ['batch', 'Batch size', 32, 2048, 1],
    ['maxOutputTokens', 'Maximum output tokens', 32, 131072, 1],
    ['temperature', 'Temperature', 0, 2, 0.05],
    ['keepAliveMinutes', 'Keep loaded after use (minutes)', 0, 120, 1],
  ]
  return (
    <form
      className="ai-context-settings"
      onSubmit={(e) => {
        e.preventDefault()
        save(draft)
      }}
    >
      <p className="card-description">
        Athena limits the allocated context to available memory and the model’s trained window.
      </p>
      {fields.map(([key, label, min, max, step]) => (
        <label key={key}>
          <span>{label}</span>
          <input
            type="number"
            required
            min={min}
            max={max}
            step={step}
            value={draft[key]}
            onChange={(e) => setDraft({ ...draft, [key]: e.target.valueAsNumber })}
          />
        </label>
      ))}
      <SettingRow title="KV cache">
        <CustomSelect
          ariaLabel="KV cache"
          value={draft.kvCache}
          options={['f16', 'q8_0', 'q4_0'].map((value) => ({ value, label: value.toUpperCase() }))}
          onChange={(v) => setDraft({ ...draft, kvCache: v as ModelConfiguration['kvCache'] })}
        />
      </SettingRow>
      <div className="ai-actions">
        <button className="button primary" type="submit">
          Save configuration
        </button>
        <button
          type="button"
          className="button secondary"
          onClick={() => {
            setDraft(automatic)
            save(null)
          }}
        >
          Use automatic settings
        </button>
      </div>
    </form>
  )
}

export function LocalAISettings() {
  const { snapshot, update, setPage } = useAthena()
  const [status, setStatus] = useState<LocalStatus | null>(null),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState('')
  const [repo, setRepo] = useState(''),
    [files, setFiles] = useState<DownloadModel[]>([]),
    [file, setFile] = useState(''),
    [token, setToken] = useState('')
  const [selected, setSelected] = useState(''),
    [speechPath, setSpeechPath] = useState(snapshot?.settings.localAI.speechModelPath ?? '')
  const request = useRef(0)
  const refresh = async () => {
    const id = ++request.current
    try {
      const state = await desktop.getLocalStatus()
      if (id === request.current) setStatus(state)
    } catch {
      if (id === request.current) setNotice('Could not read the local runtime status.')
    }
  }
  useEffect(() => {
    void refresh()
    const off = desktop.onLocalProgress?.(() => void refresh())
    return () => {
      request.current++
      off?.()
    }
  }, [])
  const local = snapshot?.settings.localAI
  if (!local) return null
  const change = (values: Partial<LocalSettings>) => void update({ localAI: { ...local, ...values } })
  const run = async (command: LocalCommand) => {
    setBusy(true)
    setNotice('')
    try {
      const result = await desktop.manageLocalModel(command)
      setNotice(result.message)
      if (result.files) {
        setFiles(result.files)
        setFile(result.files[0]?.file ?? '')
        if (!result.files.length) setNotice('This repository has no supported single-file GGUF downloads.')
      }
      await refresh()
    } catch {
      setNotice('Could not complete the local model operation.')
    } finally {
      setBusy(false)
    }
  }
  const managed = status?.managed,
    rt = managed?.runtime,
    transfer = managed?.transfer
  const installed = status?.models.filter((m) => m.provider === 'llama.cpp') ?? [],
    usable = installed.filter((m) => m.usable)
  const model =
    installed.find((m) => m.name === selected) ?? installed.find((m) => m.name === local.defaultModel) ?? installed[0]
  const pull = (m: DownloadModel) => void run({ action: 'download', repo: m.repo, revision: m.revision, file: m.file })
  const ready = !!managed?.available
  const totalMemory = status?.totalMemoryBytes ?? 0
  const targetMemory = Math.min(totalMemory * 0.5, (status?.freeMemoryBytes ?? 0) + totalMemory * 0.25)
  const preferred = [...recommendedModels]
    .filter((m) => estimatedModelBytes(m.bytes) <= targetMemory)
    .sort((a, b) => b.parameters - a.parameters || a.bytes - b.bytes)[0]
  const catalog = [...recommendedModels].sort(
    (a, b) => Number(b === preferred) - Number(a === preferred) || a.bytes - b.bytes
  )
  const voiceModels = (status?.models ?? []).filter((m) => m.usable !== false && m.capabilities.includes('completion'))
  const voiceChoices = (status?.macVoices ?? [])
    .filter((v) => v.locale.startsWith('en'))
    .map((v) => ({ value: v.name, label: v.name + ' · ' + v.locale }))
  if (local.speechVoice && !voiceChoices.some((v) => v.value === local.speechVoice))
    voiceChoices.unshift({ value: local.speechVoice, label: local.speechVoice })
  return (
    <div className="local-model-settings">
      <Section
        title="Local Runtime"
        description="Run conversations on this computer with Athena’s bundled llama.cpp engine."
      >
        <SettingRow
          icon={<Cpu size={18} />}
          title={ready ? 'llama.cpp ' + managed.version : 'llama.cpp'}
          description={
            rt?.message ||
            (rt?.model
              ? (installed.find((m) => m.name === rt.model)?.label ?? 'Model') + ' · ' + rt.state
              : (status?.message ?? 'Checking runtime…'))
          }
        >
          <span role="status" className={'ai-status ' + (ready ? 'ai-active' : '')}>
            {rt?.state === 'loading'
              ? 'Loading ' + (rt.progress ? rt.progress + '%' : 'model…')
              : rt?.state === 'ready'
                ? 'Loaded'
                : ready
                  ? 'Ready'
                  : status
                    ? 'Unavailable'
                    : 'Checking'}
          </span>
        </SettingRow>
        {notice && (
          <p className="connected-account-notice" role="status">
            {notice}
          </p>
        )}
      </Section>
      <Section
        title="Recommended Models"
        description="Choose a single-file quantization. Memory estimates include room for a modest context."
      >
        {catalog.map((m) => {
          const present = installed.some((i) => i.digest === m.sha256 && i.usable),
            fits = estimatedModelBytes(m.bytes) < totalMemory * 0.75
          return (
            <div className="local-model-row" key={m.sha256}>
              <div>
                <strong>{m.label}</strong>
                <p>
                  {(m.parameters / 1e9).toFixed(1)}B parameters · {m.quantization} · {size(m.bytes)} download · about{' '}
                  {size(estimatedModelBytes(m.bytes))} memory
                </p>
                <small>
                  {m.context.toLocaleString()} trained context ·{' '}
                  {m.projector ? 'Optional vision projector' : 'Text input'} · {m.reasoning ? 'Reasoning · ' : ''}Tools
                  tested on installation
                </small>
                <small>
                  {!status
                    ? 'Checking hardware'
                    : m === preferred
                      ? 'Recommended for this computer'
                      : fits
                        ? 'Fits this computer'
                        : estimatedModelBytes(m.bytes) > totalMemory * 0.9
                          ? 'Exceeds memory budget'
                          : 'High memory use'}{' '}
                  · {m.license} ·{' '}
                  <button
                    className="chat-action"
                    onClick={() => void run({ action: 'model-card', repo: m.repo, revision: m.revision })}
                  >
                    Model files and terms
                  </button>
                </small>
              </div>
              <button
                className="button secondary"
                aria-label={'Download ' + m.label}
                disabled={busy || !ready || !!transfer || present || estimatedModelBytes(m.bytes) > totalMemory * 0.9}
                onClick={() => pull(m)}
              >
                {present ? 'Installed' : transfer?.model.sha256 === m.sha256 ? transfer.state : 'Download'}
              </button>
            </div>
          )
        })}
      </Section>
      <Section title="Installed Models">
        {installed.length ? (
          <>
            <SettingRow title="Model">
              <CustomSelect
                ariaLabel="Installed model"
                value={model?.name ?? ''}
                options={installed.map((m) => ({ value: m.name, label: name(m) + (m.usable ? '' : ' · unavailable') }))}
                onChange={setSelected}
              />
            </SettingRow>
            {model && (
              <>
                <p className="card-description">
                  {name(model)} · {model.quantization ?? 'Unreported quantization'} · {size(model.size)} ·{' '}
                  {capabilities(model)}
                </p>
                <div className="ai-actions">
                  {(['load', 'unload', 'test', 'reveal', 'projector', 'remove'] as const).map((action, i) => (
                    <button
                      className="button secondary"
                      key={action}
                      disabled={busy || (!model.usable && action !== 'remove')}
                      onClick={() => void run({ action, model: model.name })}
                    >
                      {
                        ['Load', 'Unload', 'Test model', 'Reveal location', 'Attach vision projector', 'Remove model'][
                          i
                        ]
                      }
                    </button>
                  ))}
                </div>
                <SettingsDisclosure title="Model information">
                  <p>
                    {model.family} · {model.parameters ?? 'Parameter count unreported'} ·{' '}
                    {model.contextLength?.toLocaleString() ?? 'Unreported'} trained context · {model.source}
                  </p>
                  <p className="local-digest">SHA-256 {model.digest}</p>
                </SettingsDisclosure>
                <SettingsDisclosure title="Runtime Configuration">
                  <RuntimeConfiguration
                    key={model.name}
                    local={local}
                    model={model}
                    save={(config) => void run({ action: 'configure', model: model.name, config })}
                  />
                </SettingsDisclosure>
              </>
            )}
          </>
        ) : (
          <p className="card-description">
            Download a recommended model or import a GGUF file to start chatting locally.
          </p>
        )}
      </Section>
      <Section
        title="Import Model"
        description="Link a GGUF from this computer. Athena checks its weights and tests generation before adding it."
      >
        <div className="ai-actions">
          <button className="button secondary" disabled={busy || !ready} onClick={() => void run({ action: 'import' })}>
            <FolderOpen size={15} />
            Choose GGUF file
          </button>
        </div>
        {!!managed?.legacy.length && (
          <SettingsDisclosure title="Previously downloaded models">
            {managed.legacy.map((m) => (
              <SettingRow key={m} title={m}>
                <button
                  className="button secondary"
                  disabled={busy}
                  onClick={() => void run({ action: 'migrate', model: m })}
                >
                  Import existing GGUF
                </button>
              </SettingRow>
            ))}
          </SettingsDisclosure>
        )}
      </Section>
      <Section
        title="Download Model"
        description="Find other single-file GGUF quantizations in a Hugging Face repository."
      >
        <form
          className="ai-actions"
          onSubmit={(e) => {
            e.preventDefault()
            void run({ action: 'lookup', repo: repo.trim() })
          }}
        >
          <input
            aria-label="Hugging Face repository"
            placeholder="owner/repository"
            value={repo}
            onChange={(e) => {
              setRepo(e.target.value)
              setFiles([])
            }}
          />
          <button className="button secondary" disabled={busy || !repo}>
            Find files
          </button>
        </form>
        {!!files.length && (
          <SettingRow title="GGUF file">
            <CustomSelect
              ariaLabel="GGUF file"
              value={file}
              options={files.map((m) => ({ value: m.file, label: m.file + ' · ' + size(m.bytes) }))}
              onChange={setFile}
            />
            <button
              className="button primary"
              disabled={busy || !!transfer}
              onClick={() => pull(files.find((m) => m.file === file)!)}
            >
              <Download size={15} />
              Download
            </button>
          </SettingRow>
        )}
        {transfer && (
          <div className="local-transfer" role="status">
            <strong>
              {transfer.model.label} · {transfer.state}
            </strong>
            <progress value={transfer.completed} max={transfer.model.bytes} />
            <p>
              {size(transfer.completed)} of {size(transfer.model.bytes)} ·{' '}
              {size(Math.max(0, transfer.model.bytes - transfer.completed))} remaining · {size(transfer.speed)}/s
            </p>
            {transfer.error && <p>{transfer.error}</p>}
            <div className="ai-actions">
              <button
                className="button secondary"
                disabled={busy || transfer.state === 'verifying'}
                onClick={() => void run({ action: transfer.state === 'downloading' ? 'pause' : 'resume' })}
              >
                {transfer.state === 'downloading' ? 'Pause' : 'Resume'}
              </button>
              <button className="button secondary" disabled={busy} onClick={() => void run({ action: 'cancel' })}>
                Cancel transfer
              </button>
            </div>
          </div>
        )}
        <SettingsDisclosure title="Gated repository access">
          <p className="card-description">
            Accept the publisher’s terms on Hugging Face and enter an authorized read token. Athena stores it with
            system encryption.
          </p>
          <form
            className="ai-actions"
            onSubmit={(e) => {
              e.preventDefault()
              const value = token
              setToken('')
              void run({ action: 'credential', token: value })
            }}
          >
            <input
              type="password"
              autoComplete="off"
              aria-label="Hugging Face read token"
              placeholder={managed?.credential ? 'Read token configured' : 'Hugging Face read token'}
              value={token}
              onChange={(e) => setToken(e.target.value)}
            />
            <button className="button secondary" disabled={busy || !token}>
              Save token
            </button>
            {managed?.credential && (
              <button
                type="button"
                className="button secondary"
                onClick={() => void run({ action: 'credential-remove' })}
              >
                Remove token
              </button>
            )}
          </form>
        </SettingsDisclosure>
      </Section>
      <Section title="Default Local Model">
        <SettingRow
          title="New conversations"
          description="Used when no subscription or explicit account model is selected."
        >
          <CustomSelect
            ariaLabel="Default local model"
            value={local.defaultModel ?? ''}
            options={[
              { value: '', label: 'Automatic · smallest usable model' },
              ...usable.map((m) => ({ value: m.name, label: name(m) })),
            ]}
            onChange={(v) => change({ defaultModel: v || null })}
          />
        </SettingRow>
        {!!usable.length && (
          <div className="ai-actions">
            <button className="button primary" onClick={() => setPage('conversation')}>
              Open Chat Conversation
            </button>
          </div>
        )}
        <SettingRow
          title="Floating Athena local assistant"
          description="Applies when the local assistant is used. Speech recognition and voice output use their own providers."
        >
          <CustomSelect
            ariaLabel="Floating Athena local model"
            value={local.model ?? ''}
            options={[
              { value: '', label: 'Choose model' },
              ...(local.model && !voiceModels.some((m) => m.name === local.model)
                ? [{ value: local.model, label: local.model + ' · saved' }]
                : []),
              ...voiceModels.map((m) => ({ value: m.name, label: name(m) })),
            ]}
            onChange={(v) => change({ model: v || null })}
          />
        </SettingRow>
      </Section>
      <Section title="Hardware Information">
        <SettingRow
          icon={<HardDrive size={18} />}
          title={[managed?.platform, status?.arch].filter(Boolean).join(' · ') || 'Checking hardware'}
          description={
            status && managed
              ? managed.cpus +
                ' logical CPUs · ' +
                size(status.totalMemoryBytes) +
                (managed.unifiedMemory ? ' unified memory' : ' RAM') +
                ' · ' +
                size(status.freeMemoryBytes) +
                ' free RAM · ' +
                size(managed.freeDisk) +
                ' free disk'
              : undefined
          }
        >
          <span />
        </SettingRow>
        <p className="card-description">
          {managed?.gpu.length
            ? managed.gpu.join(', ') + (managed.gpuMemory ? ' · ' + size(managed.gpuMemory) + ' device budget' : '')
            : 'CPU execution available'}
        </p>
      </Section>
      <Section title="Diagnostics">
        <SettingRow
          title="Local execution"
          description={
            rt?.message ||
            [
              'Active requests ' + (rt?.active ?? 0),
              rt?.gpuLayers === undefined ? '' : rt.gpuLayers ? rt.gpuLayers + ' layers on GPU' : 'CPU inference',
            ]
              .filter(Boolean)
              .join(' · ')
          }
        >
          <button className="button secondary" onClick={() => void refresh()}>
            Refresh status
          </button>
        </SettingRow>
        {status?.lastPromptUsage && (
          <p className="card-description">
            Last local reply · {status.lastPromptUsage.promptTokens} input tokens ·{' '}
            {status.lastPromptUsage.outputTokens} output tokens · {status.lastPromptUsage.contextWindow} allocated
            context
          </p>
        )}
        <SettingRow
          title="Strict Offline Mode"
          description="Blocks public web searches and page reads for local conversations."
        >
          <Toggle
            label="Strict Offline Mode"
            checked={!!snapshot?.settings.strictOffline}
            onChange={(strictOffline) => void update({ strictOffline })}
          />
        </SettingRow>
      </Section>
      <Section title="Local voice">
        <SettingsDisclosure title="Speech recognition and synthesis">
          <SettingRow
            title="Speech recognition"
            description={status?.whisperInstalled ? 'Local Whisper CLI detected.' : 'Local Whisper CLI unavailable.'}
          >
            <CustomSelect
              ariaLabel="Local speech recognition engine"
              value={local.speechEngine}
              options={[
                { value: 'whisper-cli', label: 'whisper.cpp CLI' },
                { value: 'unavailable', label: 'Disabled' },
              ]}
              onChange={(v) => change({ speechEngine: v as LocalSettings['speechEngine'] })}
            />
          </SettingRow>
          <div className="ai-actions">
            <input
              aria-label="Whisper model file"
              placeholder="Whisper model file"
              value={speechPath}
              onChange={(e) => setSpeechPath(e.target.value)}
            />
            <button className="button secondary" onClick={() => change({ speechModelPath: speechPath })}>
              Save speech model
            </button>
          </div>
          <SettingRow title="macOS speech voice">
            <CustomSelect
              ariaLabel="macOS voice"
              value={local.speechVoice}
              options={voiceChoices}
              onChange={(speechVoice) => change({ speechVoice })}
            />
          </SettingRow>
        </SettingsDisclosure>
      </Section>
    </div>
  )
}
