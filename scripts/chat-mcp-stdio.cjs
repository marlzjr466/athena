// ACP's standard stdio transport forwards to the same turn-scoped host tools.
// Only the signed app supplies the endpoint and the single-use process environment.
const endpoint = new URL(process.env.ATHENA_CHAT_MCP_URL)
const authorization = process.env.ATHENA_CHAT_MCP_AUTH
if (endpoint.protocol !== 'http:' || endpoint.hostname !== '127.0.0.1' || !endpoint.port ||
    endpoint.pathname !== '/mcp' || endpoint.search || endpoint.hash || endpoint.username || endpoint.password ||
    !/^Bearer [a-f0-9]{64}$/.test(authorization)) process.exit(1)
delete process.env.ATHENA_CHAT_MCP_AUTH
async function forward() {
  let buffer = ''
  process.stdin.setEncoding('utf8')
  for await (const chunk of process.stdin) {
    buffer += chunk
    let end
    while ((end = buffer.indexOf('\n')) >= 0) {
      const message = buffer.slice(0,end).trim()
      buffer = buffer.slice(end+1)
      if (!message) continue
      if (Buffer.byteLength(message) > 128 * 1024) throw Error('Message too large')
      const response = await fetch(endpoint, {method:'POST', headers:{authorization,'content-type':'application/json'}, body:message, redirect:'error'})
      if (!response.ok) throw Error('Turn endpoint unavailable')
      const reply = await response.text()
      if (reply && !process.stdout.write(reply+'\n')) await new Promise(resolve => process.stdout.once('drain',resolve))
    }
    if (Buffer.byteLength(buffer) > 128 * 1024) throw Error('Message too large')
  }
}
forward().catch(() => { process.exitCode = 1; process.stdin.destroy() })
