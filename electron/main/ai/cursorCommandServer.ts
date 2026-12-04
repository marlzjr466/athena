import { randomBytes } from 'node:crypto'
import { SessionToolServer } from './chatToolServer'
import { ChatError } from './AIProvider'
import type { CursorTerminalBridge } from './cursorTerminal'

const tools = [
  {
    name: 'run_command',
    description: 'Run an authorized project command through Athena approval and the OS sandbox. Supply a direct executable and arguments. Approved development commands can write project files and create nested directories. workspace_write overrides the default (validation commands keep source read-only). Set local_network=true for approved outbound localhost access; it does not grant internet or socket binding. Git add accepts explicit files only; git commit -m reviews staged files and configured author. Long commands return a terminalId; inspect with command_status.',
    inputSchema: { type: 'object', properties: { command: { type: 'string', enum: ['echo', 'git', 'npm', 'pnpm', 'yarn', 'npx', 'node', 'python3', 'go', 'cargo', 'curl'] }, args: { type: 'array', items: { type: 'string' } }, local_network: { type: 'boolean' }, workspace_write: { type: 'boolean', description: 'Request writes within the authorized project. Development scripts default to writable; validation commands default to read-only source.' } }, required: ['command', 'args'], additionalProperties: false },
  },
  {
    name: 'command_status',
    description: 'Wait briefly for an Athena project command and return its output and exit status. Do not resubmit an already running command.',
    inputSchema: { type: 'object', properties: { terminalId: { type: 'string' } }, required: ['terminalId'], additionalProperties: false },
  },
] as const

/** Per-execution, authenticated loopback MCP transport. Never exposes a native shell. */
export class CursorCommandServer {
  private readonly transport = new SessionToolServer('athena_commands', tools, params => this.call(params))
  get name() { return this.transport.name }
  private readonly session = randomBytes(16).toString('hex')
  constructor(private readonly terminals: CursorTerminalBridge, private readonly root: string) {}

  ownsPermission(tool: Record<string, unknown>): boolean {
    // Cursor includes the tool name in the provider identifier in its ACP title.
    // This authorizes only transport dispatch. The command still requires its
    // own reviewed user approval inside CursorTerminalBridge.
    return tool.kind === 'other' && tools.some(({ name }) => tool.title === `${this.name}-${name}: ${name}` || tool.title === `${this.name}: ${name}`)
  }

  start() { return this.transport.start() }

  private async call(params: Record<string, unknown>): Promise<unknown> {
    try {
      const args = params.arguments
      if (!args || typeof args !== 'object' || Array.isArray(args)) throw new ChatError('Command arguments must be an object.')
      const input = args as Record<string, unknown>
      let terminalId: string
      if (params.name === 'run_command') {
        if (Object.keys(input).some((key) => key !== 'command' && key !== 'args' && key !== 'local_network' && key !== 'workspace_write')) throw new ChatError('Only a direct executable, argument array, local_network and workspace_write flags are accepted.')
        ;({ terminalId } = await this.terminals.create({ ...input, cwd: this.root, sessionId: this.session }, this.session))
      } else if (params.name === 'command_status' && typeof input.terminalId === 'string') terminalId = input.terminalId
      else throw new ChatError('Unknown Athena command tool.')
      const request = { sessionId: this.session, terminalId }
      let timer: ReturnType<typeof setTimeout> | undefined
      try {
        await Promise.race([this.terminals.waitForExit(request, this.session), new Promise<void>((resolve) => { timer = setTimeout(resolve, params.name === 'run_command' ? 1000 : 10_000) })])
      } finally { clearTimeout(timer) }
      const output = this.terminals.output(request, this.session)
      if (output.exitStatus) this.terminals.release(request, this.session)
      return { content: [{ type: 'text', text: JSON.stringify({ ...output, ...(output.exitStatus ? {} : { terminalId, running: true }) }) }] }
    } catch (error) {
      return { isError: true, content: [{ type: 'text', text: error instanceof ChatError ? error.userMessage : 'Command failed. No unsandboxed fallback was attempted.' }] }
    }
  }

  close(): void {
    this.terminals.dispose()
    this.transport.close()
  }
}
