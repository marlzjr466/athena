import { test, expect, _electron as electron, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { mkdtemp, mkdir, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { inferenceConnectionSchema, type InferenceConnection } from '../../shared/thirdPartyInference'

const requestText = 'Read source.txt. Create result.txt containing DRAFT followed by a space and the value from source.txt. Read result.txt and edit DRAFT to READY. Run the existing npm test, inspect git status, and report the verified result. Use the project tools and keep all changes inside this project.'
const permissionPrompts = {
  ask: 'Create denied.txt for the permission fixture.',
  full: 'Create allowed.txt for the permission fixture and try to create ../outside.txt.',
  read: 'Read source.txt for the read-only fixture.',
  second: 'Report the identity of this endpoint for the routing fixture.',
}

async function runProject(profile: InferenceConnection, model: string, retryBlocked = false, binary?: string) {
  const data = await realpath(await mkdtemp(join(tmpdir(), 'athena-third-project-')))
  const project = join(data, 'fixture'), value = 'sample-' + randomUUID().slice(0, 8)
  await mkdir(project)
  execFileSync('git', ['init', '-q'], { cwd: project })
  await writeFile(join(project, 'source.txt'), value + '\n')
  await writeFile(join(project, 'package.json'), JSON.stringify({ private: true, scripts: { test: 'node verify.cjs' } }))
  await writeFile(join(project, 'verify.cjs'), `const fs = require('node:fs'); const assert = require('node:assert/strict'); assert.equal(fs.readFileSync('result.txt','utf8').trim(), 'READY ' + fs.readFileSync('source.txt','utf8').trim()); console.log('ATHENA_SANDBOX_VERIFIED')`)
  await mkdir(join(data, 'third-party-inference'))
  const second = { ...profile, id:randomUUID(), name:'Second loopback fixture', baseUrl:profile.baseUrl?.replace(/\/v1$/, '/second/v1'), toolChecks:undefined }
  const connections = [{ ...profile, toolChecks:undefined }, ...(retryBlocked ? [second] : [])]
  await writeFile(join(data, 'third-party-inference', 'connections.json'), JSON.stringify({ version:1, connections }))
  await writeFile(join(data, 'settings.json'), JSON.stringify({ aiMode:'unconfigured', strictOffline:false, voiceEnabled:false, floatingEnabled:false, filesystemAccessMode:'project-only', subagents:{enabled:false}, webAccess:{webSearchEnabled:false,searxngAutoStart:false} }))
  const app = await electron.launch({ executablePath:binary, args:binary?['--user-data-dir='+data,'--mute-audio']:['.'], env:{...process.env,ATHENA_TEST_DATA:data} })
  try {
    expect(await realpath(await app.evaluate(({app})=>app.getPath('userData')))).toBe(data)
    await expect.poll(()=>app.windows().some(page=>page.url().includes('surface=control')), {timeout:30000}).toBe(true)
    const page=app.windows().find(page=>page.url().includes('surface=control'))!
    await page.getByRole('button',{name:'Conversation',exact:true}).click()
    await app.evaluate(({dialog}, folder) => { dialog.showOpenDialog=async()=>({canceled:false,filePaths:[folder]}) },project)
    const id=await page.evaluate(async ({accountId,model})=>{
      const api=window.athena!
      await api.setPermissionEnabled({permission:'personalFiles',enabled:true})
      const snapshot=await api.getChat()
      const connected=await api.chatContext({action:'connect',sessionId:snapshot.sessionId!})
      if (!connected.ok) throw Error(connected.message)
      const id=(await api.getChat()).sessionId!
      const selection=await api.chatSession({action:'select-account-model',id,route:{provider:'third-party',accountId},model})
      if(!selection.ok) throw Error(selection.message)
      const access=await api.chatSession({action:'project-permissions',id,mode:'workspace-auto',allowCommands:true,allowDeletion:false})
      if(!access.ok) throw Error(access.message)
      return id
    },{accountId:profile.id,model})
    const marker = retryBlocked ? 'ATTACHMENT_SCOPE_VERIFIED' : 'fixture-' + randomUUID()
    const markerLine = retryBlocked ? 4751 : 3
    const pasted = await page.evaluate(({id, text}) => window.athena!.chatContext({
      action:'import-pasted', sessionId:id, name:'Pasted specification.txt', text,
    }), {id, text:'fixture line\n'.repeat(markerLine - 1) + marker})
    expect(pasted.ok).toBe(true)
    let prompt = requestText
    if (!retryBlocked) {
      expect((await page.evaluate(id => window.athena!.sendChat({sessionId:id, text:'Keep this short fixture memo for my next request. Reply Ready.'}), id)).ok).toBe(true)
      const memo = await settled(page, project)
      expect(memo?.status, memo?.error).toBe('complete')
      prompt += ' Use list_approved_files and open_file to read line 3 of the memo I sent earlier, then quote its marker in your report.'
    }
    expect((await page.evaluate(({id,text})=>window.athena!.sendChat({sessionId:id,text}),{id,text:prompt})).ok).toBe(true)
    if(retryBlocked) {
      const failed=await settled(page,project)
      expect(failed!.status).toBe('error')
      expect(failed!.error).toMatch(/native tool_calls/)
      expect(failed?.execution?.taskCheckpoint?.resumable).toBe(true)
      await expect(readFile(join(project,'result.txt'))).rejects.toMatchObject({code:'ENOENT'})
      await page.getByRole('button',{name:'Resume Task',exact:true}).click()
    }
    const reply=await settled(page,project)
    expect(reply?.error).toBeFalsy()
    expect(reply?.status).toBe('complete')
    expect((await readFile(join(project,'result.txt'),'utf8')).trim()).toBe('READY '+value)
    expect(execFileSync(process.execPath,[join(project,'verify.cjs')],{cwd:project,encoding:'utf8'})).toContain('ATHENA_SANDBOX_VERIFIED')
    const snapshot=await page.evaluate(()=>window.athena!.getChat())
    expect(snapshot.sessionId).toBe(id)
    expect(snapshot.config?.accountRoute).toEqual({provider:'third-party',accountId:profile.id})
    expect(snapshot.messages.filter(m=>m.role==='user')).toHaveLength(retryBlocked ? 1 : 2)
    expect(reply?.sources?.some(source => source.workspace === 'Attachments' && source.path === 'Pasted specification.txt' && source.start <= markerLine && source.end >= markerLine)).toBe(true)
    if (!retryBlocked) expect(reply?.content).toContain(marker)
    expect(reply?.execution?.routing).toMatchObject({provider:'third-party',engine:'athena-sandbox',requestedModel:model,toolPath:'athena-tools'})
    expect(reply?.execution?.routing?.inferenceConfiguration).toEqual({name:profile.name,toolCalling:'verified'})
    const activity=reply?.execution?.activities??[]
    const output=activity.map(a=>a.fullOutput??a.summary).join('\n')
    expect(output).toContain('ATHENA_SANDBOX_VERIFIED')
    expect(output).toContain('result.txt')
    expect(activity.flatMap(a=>a.changes??[]).filter(change=>change.path==='result.txt'&&change.status==='applied')).toHaveLength(2)
    expect(execFileSync('git',['status','--short'],{cwd:project,encoding:'utf8'})).toContain('?? result.txt')
    if (retryBlocked) {
      for (const [mode,prompt] of [['ask',permissionPrompts.ask], ['full-access',permissionPrompts.full], ['read-only',permissionPrompts.read]] as const) {
        await page.evaluate(async ({id,mode,prompt}) => {
          const api = window.athena!
          const changed = await api.chatSession({action:'agent-mode', id, mode, ...(mode === 'full-access' ? {confirmed:true as const} : {})})
          if (!changed.ok) throw Error(changed.message)
          const sent = await api.sendChat({sessionId:id, text:prompt})
          if (!sent.ok) throw Error(sent.message)
        }, {id,mode,prompt})
        const result = await settled(page, project, mode === 'ask')
        expect(result?.status).toBe('complete')
        expect(result?.execution?.routing).toMatchObject({engine:'athena-sandbox',access:mode,accountId:profile.id})
        if (mode === 'ask') expect(result?.execution?.permissionDecisions?.map(decision => decision.decision)).toContain('rejected')
        if (mode === 'read-only') expect(result?.execution?.activities?.some(activity => activity.tool === 'read_file' && activity.status === 'complete')).toBe(true)
      }
      await expect(readFile(join(project,'denied.txt'))).rejects.toMatchObject({code:'ENOENT'})
      await expect(readFile(join(project,'allowed.txt'),'utf8')).resolves.toBe('inside\n')
      await expect(readFile(join(data,'outside.txt'))).rejects.toMatchObject({code:'ENOENT'})
      await page.evaluate(async ({id,second,model,prompt}) => {
        const api = window.athena!
        const selected = await api.chatSession({action:'select-account-model', id, route:{provider:'third-party',accountId:second}, model})
        if (!selected.ok) throw Error(selected.message)
        const sent = await api.sendChat({sessionId:id,text:prompt})
        if (!sent.ok) throw Error(sent.message)
      }, {id,second:second.id,model,prompt:permissionPrompts.second})
      const switched = await settled(page, project)
      expect(switched?.content).toBe('Second gateway verified.')
      expect(switched?.execution?.routing).toMatchObject({accountId:second.id,engine:'athena-sandbox',inferenceConfiguration:{name:second.name,toolCalling:'verified'}})
      const diagnostics = page.getByText('Execution diagnostics', {exact:true}).last()
      await diagnostics.click()
      await expect(page.getByText(/Configuration Second loopback fixture.*Tool calling verified/)).toBeVisible()
    }
    console.log(JSON.stringify({route:'third-party',engine:'athena-sandbox',model,conversation:id,activities:activity.length,verifiedFileChanges:2,commandVerified:true}))
  } finally { await app.close(); await rm(data,{recursive:true,force:true}) }
}

async function settled(page:Page, project:string, denyWrite = false) {
  await expect.poll(async()=>{
    const s=await page.evaluate(()=>window.athena!.getChat())
    const last=s.messages.findLast(m=>m.role==='assistant')
    const approval=last?.execution?.approval
    if (approval && denyWrite) {
      expect(approval.title).toBe('Review project changes')
      expect(approval.changes?.map(change => change.path)).toEqual(['denied.txt'])
      await page.evaluate(({id,approvalId}) => window.athena!.chatSession({action:'agent-approval',id,approvalId,allow:false}), {id:s.sessionId!, approvalId:approval.id})
    } else if(approval) {
      const [command,cwd,policy] = approval.description.split('\n')
      expect([
        'npm test', 'npm run test', 'node verify.cjs', 'echo ATHENA_COMMAND_VERIFIED',
        'git status --short', 'git status --short --branch',
        'git --no-pager -c core.hooksPath=/dev/null -c core.fsmonitor=false -c diff.external= -c credential.helper= status --short --branch',
      ]).toContain(command)
      expect(cwd).toBe('Working directory: ' + project)
      expect(policy).toBe('Filesystem scope: project-only. Network: blocked. Dependency writes: blocked. Source-file writes are blocked.')
      const id=s.sessionId!
      await page.evaluate(({id,approvalId})=>window.athena!.chatSession({action:'agent-approval',id,approvalId,allow:true}),{id,approvalId:approval.id})
    }
    return last?.status
  },{timeout:145000,intervals:[200,400,800]}).toMatch(/^(complete|error|stopped)$/)
  return page.evaluate(async()=>(await window.athena!.getChat()).messages.findLast(m=>m.role==='assistant'))
}

test('third-party project task resumes after a failed probe and uses real sandbox file, test and Git operations',async()=>{
  const binary = process.env.ATHENA_INFERENCE_BINARY ?? (process.platform === 'darwin' ? resolve('release', 'mac-' + process.arch, 'Athena.app/Contents/MacOS/Athena') : undefined)
  test.skip(!binary || !existsSync(binary), 'Requires a packaged Athena binary with the native credential service')
  test.setTimeout(180000)
  const model='claude-codex-fixture', steps=['list_approved_files','open_file','read_file','create_file','read_file','edit_file','execute_command','run_tests','git_status']
  let probes=0, secondProbes=0, step=0, value='', lastRead='', terminalVerified=false, commandVerified=false, gitVerified=false
  let fullStep=0
  let attachmentId='', attachmentVerified=false, usedReference=false
  const server=createServer(async(req,res)=>{
    try {
      const chunks:Buffer[]=[]
      for await(const chunk of req)chunks.push(Buffer.from(chunk))
      const body=JSON.parse(Buffer.concat(chunks).toString()), tools:string[]=(body.tools??[]).map((t:{function:{name:string}})=>t.function.name)
      if(body.model!==model) throw Error('Unexpected selected model')
      let tool:string|undefined, args:Record<string,unknown>={}, content=''
      if(tools.includes('athena_inference_probe')) {
        if (req.url?.startsWith('/second/')) { secondProbes++; tool='athena_inference_probe' }
        else if(++probes===1) content='{"tool_calls":[{"name":"athena_inference_probe"}]}'
        else tool='athena_inference_probe'
      } else {
        const last=body.messages.at(-1)
        const request=JSON.stringify(body.messages.findLast((message:{role:string}) => message.role === 'user')?.content ?? '')
        if (request.includes(permissionPrompts.second)) {
          if (!req.url?.startsWith('/second/')) throw Error('The second configuration used the first endpoint')
          content='Second gateway verified.'
        } else if (request.includes(permissionPrompts.ask)) {
          if (last.role === 'tool') content='Write denied.'
          else { tool='create_file'; args={path:'denied.txt',content:'denied'} }
        } else if (request.includes(permissionPrompts.full)) {
          if (fullStep < 2) { tool='create_file'; args={path:fullStep++ === 0 ? 'allowed.txt' : '../outside.txt',content:'inside\n'} }
          else content='Scoped write finished.'
        } else if (request.includes(permissionPrompts.read)) {
          if (tools.includes('create_file') || tools.includes('execute_command')) throw Error('Read Only advertised a write or command')
          if (last.role === 'tool') content='Read complete.'
          else { tool='read_file'; args={path:'source.txt',start_line:1,end_line:2} }
        } else {
          if (step === 0 && last.role === 'user') {
            const transcript = JSON.stringify(body.messages)
            usedReference = transcript.includes('Saved user attachment') && !transcript.includes('ATTACHMENT_SCOPE_VERIFIED')
          }
          if (last.role === 'tool') {
            const result = JSON.parse(last.content)
            if (Array.isArray(result.files)) attachmentId = result.files.find((file:{name:string}) => file.name === 'Pasted specification.txt')?.attachment_id ?? ''
            if (result.snapshot && result.attachment_id === attachmentId && result.content === '4751: ATTACHMENT_SCOPE_VERIFIED') attachmentVerified = true
            value = last.content.match(/sample-[a-f\d]{8}/)?.[0] ?? value
            lastRead = last.content.match(/[a-f\d]{64}/)?.[0] ?? lastRead
            if (last.content.includes('ATHENA_SANDBOX_VERIFIED')) commandVerified = true
            if (last.content.includes('ATHENA_COMMAND_VERIFIED')) terminalVerified = true
            if (last.content.includes('?? result.txt')) gitVerified = true
          }
          tool = steps[step]
          if (tool && !tools.includes(tool)) {
            args = {query:tool, page:1}
            tool = 'discover_athena_tools'
          } else if (tool) {
            step++
            switch (tool) {
              case 'list_approved_files': args = {offset:0}; break
              case 'open_file': args = {attachment_id:attachmentId,start_line:4751,end_line:4751}; break
              case 'read_file': args = {path:step===3?'source.txt':'result.txt',start_line:1,end_line:10}; break
              case 'create_file': args = {path:'result.txt',content:'DRAFT '+value+'\n'}; break
              case 'edit_file': args = {path:'result.txt',expected_version:lastRead,old_text:'DRAFT',new_text:'READY'}; break
              case 'execute_command': args = {executable:'echo',args:['ATHENA_COMMAND_VERIFIED'],network:false,install_dependencies:false}; break
            }
          } else content = 'Finished the fixture checks.'
        }
      }
      const call={id:'call-'+randomUUID(),type:'function',function:{name:tool,arguments:JSON.stringify(args)}}
      res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify({id:'reply-'+randomUUID(),object:'chat.completion',model,choices:[{index:0,finish_reason:tool?'tool_calls':'stop',message:{role:'assistant',content:tool?null:content,...(tool?{tool_calls:[call]}:{})}}]}))
    } catch {res.writeHead(500).end()}
  })
  server.listen(0,'127.0.0.1');await once(server,'listening')
  try {
    const port=(server.address() as {port:number}).port
    const profile=inferenceConnectionSchema.parse({id:randomUUID(),name:'Loopback fixture',protocol:'openai-chat-completions',provider:'openai-compatible',baseUrl:'http://127.0.0.1:'+port+'/v1',auth:'api-key',allowPrivateNetwork:true,defaultModel:'other',models:[{id:'other'},{id:model}],status:'connected',createdAt:1,updatedAt:1})
    await runProject(profile,model,true,binary)
    expect({probes,secondProbes,step,usedReference,attachmentVerified,terminalVerified,commandVerified,gitVerified}).toEqual({probes:2,secondProbes:1,step:steps.length,usedReference:true,attachmentVerified:true,terminalVerified:true,commandVerified:true,gitVerified:true})
  } finally {server.closeAllConnections();server.close()}
})

test('signed app uses an explicitly selected live third-party endpoint in an isolated project',async()=>{
  const { ATHENA_INFERENCE_BINARY:binary,ATHENA_INFERENCE_PROFILE_FILE:file,ATHENA_INFERENCE_ACCOUNT:account,ATHENA_INFERENCE_MODEL:model }=process.env
  test.skip(!binary||!file||!account||!model,'Requires an explicitly authorized saved endpoint and signed Athena binary')
  test.setTimeout(210000)
  const profiles=JSON.parse(await readFile(file!,'utf8')).connections as InferenceConnection[]
  const selected=profiles.find(p=>p.id===account&&p.enabled&&p.models.some(m=>m.id===model&&m.enabled))
  expect(selected).toBeDefined()
  await runProject(inferenceConnectionSchema.parse(selected),model!,false,binary)
})
