import { createHash, randomBytes } from 'node:crypto'
import { createServer, type Server } from 'node:http'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { ChatError, type ProjectTools } from './AIProvider'

type Definition = {name: string; description: string; inputSchema: unknown}
type HttpServer = {type:'http'; name:string; url:string; headers:{name:string;value:string}[]}
export type SessionMcpServer = HttpServer | {name:string;command:string;args:string[];env:{name:string;value:string}[]}

export class SessionToolServer {
  readonly name: string
  private readonly token = randomBytes(32).toString('hex')
  private server?: Server
  private queue: Promise<unknown> = Promise.resolve()
  private requests = new Map<string, Promise<unknown>>()
  private signatures = new Map<string, string>()
  constructor(prefix: string, private definitions: readonly Definition[], private call: (args: Record<string, unknown>) => Promise<unknown>, private maxBytes = 32_768, private retained = 512) {
    this.name = prefix+'_'+randomBytes(8).toString('hex')
  }
  async startACP(http: boolean): Promise<SessionMcpServer> {
    const endpoint = await this.start()
    if (http) return endpoint
    const relay = [process.resourcesPath && join(process.resourcesPath,'chat-mcp-stdio.cjs'), join(__dirname,'../../scripts/chat-mcp-stdio.cjs'), join(__dirname,'../../../scripts/chat-mcp-stdio.cjs')].find(p => p && existsSync(p))
    if (!relay) throw new ChatError('The signed Athena ACP computer-tool relay is missing.')
    return {name:this.name, command:process.execPath, args:[relay], env:[
      {name:'ELECTRON_RUN_AS_NODE',value:'1'}, {name:'ATHENA_CHAT_MCP_URL',value:endpoint.url},
      {name:'ATHENA_CHAT_MCP_AUTH',value:endpoint.headers[0].value},
    ]}
  }
  async start(): Promise<HttpServer> {
    const server = createServer((req, res) => {
      const reply = (status: number, value?: unknown) => {
        if (res.destroyed) return
        res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
        res.end(value === undefined ? undefined : JSON.stringify(value))
      }
      if (req.headers.authorization !== `Bearer ${this.token}` || req.headers.origin || req.url !== '/mcp' || req.headers.host !== `127.0.0.1:${(server.address() as { port: number }).port}`) { reply(403); return }
      if (req.method !== 'POST') { reply(405); return }
      let body = '', size = 0
      req.setEncoding('utf8')
      req.on('data', (chunk: string) => { size += Buffer.byteLength(chunk); if (size > this.maxBytes) { reply(413); req.destroy() } else body += chunk })
      req.on('error', () => {})
      req.on('end', () => {
        void (async () => {
          let message: { jsonrpc?: string; id?: string | number; method?: string; params?: Record<string, unknown> }
          try { message = JSON.parse(body) } catch { reply(400); return }
          if (!message || message.jsonrpc !== '2.0' || typeof message.method !== 'string' || (message.id !== undefined && typeof message.id !== 'string' && typeof message.id !== 'number')) { reply(400); return }
          if (message.id === undefined) { reply(202); return }
          const { id, method, params = {} } = message
          let result: unknown
          if (method === 'initialize') result = { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: this.name, version: '1.0.0' } }
          else if (method === 'ping') result = {}
          else if (method === 'tools/list') result = { tools: this.definitions }
          else if (method === 'tools/call') {
            const key = `${typeof id}:${id}`
            const signature = createHash('sha256').update(JSON.stringify(params)).digest('hex')
            if (this.signatures.has(key) && this.signatures.get(key) !== signature) { reply(409); return }
            let pending = this.requests.get(key)
            if (!pending) {
              if (this.signatures.has(key)) { reply(409); return }
              if (this.signatures.size >= 512) { reply(429); return }
              pending = this.queue.then(() => this.call(params))
              this.queue = pending.catch(() => {})
              this.signatures.set(key, signature)
              this.requests.set(key, pending)
            }
            result = await pending
            while (this.requests.size > this.retained) this.requests.delete(this.requests.keys().next().value!)
          } else { reply(200, { jsonrpc: '2.0', id, error: { code: -32601, message: 'Unsupported method' } }); return }
          reply(200, { jsonrpc: '2.0', id, result })
        })().catch(() => reply(500))
      })
    })
    this.server = server
    server.requestTimeout = 30_000
    await new Promise<void>((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve) })
    const address = server.address() as { port: number }
    return { type: 'http', name: this.name, url: `http://127.0.0.1:${address.port}/mcp`, headers: [{ name: 'Authorization', value: `Bearer ${this.token}` }] }
  }

  close() {
    this.server?.close()
    this.server?.closeAllConnections()
    this.requests.clear()
    this.signatures.clear()
  }
}

export function chatComputerServer(tools: ProjectTools, signal: AbortSignal, active: () => boolean) {
  const definitions = tools.definitions.map(({name, description, parameters}) => ({name, description, inputSchema:parameters}))
  return new SessionToolServer('athena_computer', definitions, async (params) => {
    try {
      signal.throwIfAborted()
      if (!active() || typeof params.name !== 'string' || !definitions.some(d => d.name === params.name)) throw new ChatError('This computer tool is unavailable in the active turn.')
      tools.assertAccess()
      const raw = await tools.execute(params.name, params.arguments, signal)
      signal.throwIfAborted()
      const parts = tools.formatOutput?.(raw)
      const content = parts?.flatMap((part): Array<Record<string, unknown>> => {
        if (part.type === 'input_text') return [{type:'text', text:part.text}]
        if (part.type === 'input_image' && part.image_url) {
          const image = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(part.image_url)
          if (image) return [{type:'image', mimeType:image[1], data:image[2]}]
        }
        return []
      }) ?? [{type:'text', text:raw}]
      return {isError:JSON.parse(raw).ok !== true, content}
    } catch (error) {
      return {isError:true, content:[{type:'text', text:error instanceof ChatError ? error.userMessage : 'The computer action failed or was cancelled.'}]}
    }
  }, tools.maxArgumentBytes ?? 65_536, 8)
}
