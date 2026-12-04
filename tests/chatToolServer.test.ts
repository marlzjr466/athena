import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { expect, it, vi } from 'vitest'
import { SessionToolServer } from '../electron/main/ai/chatToolServer'

it('delivers standard ACP stdio requests to the existing per-turn endpoint exactly once', async () => {
  const call=vi.fn(async () => ({content:[{type:'text',text:'verified'}]}))
  const host=new SessionToolServer('athena_test',[{name:'observe',description:'Test target',inputSchema:{type:'object'}}],call)
  const server=await host.startACP(false)
  if (!('command' in server)) throw Error('Expected a stdio registration')
  const relay=spawn(server.command,server.args,{env:{...process.env,...Object.fromEntries(server.env.map(e=>[e.name,e.value]))},stdio:['pipe','pipe','ignore']})
  try {
    const request={jsonrpc:'2.0',id:24,method:'tools/call',params:{name:'observe',arguments:{}}}
    const lines=createInterface({input:relay.stdout})[Symbol.asyncIterator]()
    relay.stdin.write([request,request].map(r=>JSON.stringify(r)+'\n').join(''))
    for (let i=0;i<2;i++) expect(JSON.parse((await lines.next()).value!)).toMatchObject({id:24,result:{content:[{text:'verified'}]}})
    expect(call).toHaveBeenCalledTimes(1)
  } finally { relay.stdin.end(); relay.kill(); host.close() }
})
