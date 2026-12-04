import { _electron as electron, expect, test, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { liveVoiceDefaults } from '../../shared/liveVoice'

type VoiceFixture = { started:number; delegations:number; commentary:string[]; spoken:number; speak(wav:string):Promise<void> }
declare global { interface Window { voiceComputerFixture:VoiceFixture } }

async function installMicrophone(page:Page) {
  await page.evaluate(async () => {
    const audio = new AudioContext()
    const mic = audio.createMediaStreamDestination()
    await audio.resume()
    navigator.mediaDevices.getUserMedia = async () => mic.stream.clone()
    const fixture:VoiceFixture = {
      started:0, delegations:0, commentary:[], spoken:0,
      async speak(wav) {
        const source = audio.createBufferSource()
        source.buffer = await audio.decodeAudioData(Uint8Array.from(atob(wav), char => char.charCodeAt(0)).buffer)
        source.connect(mic)
        await new Promise<void>(done => { source.onended = () => { source.disconnect(); done() }; source.start() })
      },
    }
    const create = RTCPeerConnection.prototype.createDataChannel
    RTCPeerConnection.prototype.createDataChannel = function(...args) {
      const channel = create.apply(this,args)
      if (channel.label === 'oai-events') {
        const send = channel.send.bind(channel)
        channel.send = ((payload:string) => {
          if (typeof payload === 'string') {
            const event = JSON.parse(payload)
            if (event.type === 'session.commentary.append') fixture.commentary.push(String(event.content))
          }
          send(payload)
        }) as typeof channel.send
        channel.addEventListener('message', event => {
          const {type} = JSON.parse(event.data)
          if (type === 'session.started') fixture.started++
          if (type === 'session.delegation.created') fixture.delegations++
          if (type === 'session.output_transcript.delta') fixture.spoken++
        })
      }
      return channel
    }
    window.voiceComputerFixture = fixture
  })
}

test('signed GPT-Live uses the native CUA browser tool through client delegation',async()=>{
  test.skip(process.platform !== 'darwin' || process.env.ATHENA_PAID_GPT_LIVE_CUA !== 'authorized','Requires an existing Chrome window and an authorized GPT-Live speech budget')
  test.setTimeout(190_000)
  const profile = await realpath(await mkdtemp(join(tmpdir(),'athena-gpt-live-computer-')))
  const binary = process.env.ATHENA_VOICE_TEST_BINARY ?? resolve('release/mac-arm64/Athena.app/Contents/MacOS/Athena')
  const jxa = (script:string,...args:string[]) => execFileSync('/usr/bin/osascript',['-l','JavaScript','-e',script,...args],{encoding:'utf8',timeout:9000}).trim()
  let app:Awaited<ReturnType<typeof electron.launch>>|undefined
  let tab:{win:number;id:number}|undefined
  try {
    await writeFile(join(profile,'settings.json'),JSON.stringify({
      aiMode:'unconfigured', floatingEnabled:false, randomMovement:false, voiceEnabled:true, voiceMuted:false,
      computerUse:{enabled:true,voice:true,input:true,handsFreeBrowserSearches:true},
      automationPermissions:{browserAccess:true,browserInteraction:true,desktopApplicationControl:true,desktopUIInteraction:true,screenObservation:true,externalMessageSubmission:true},
      applicationAutomation:{engine:'codex',fallback:false},
      webAccess:{webSearchEnabled:true,automaticStartup:false},
      liveVoice:{...liveVoiceDefaults,engine:'live',cloudAllowed:true,fallback:false,historyDays:0,maxSeconds:90,idleSeconds:40,monthlyUSD:0.075},
    }))
    app = await electron.launch({executablePath:binary,args:['--use-fake-device-for-media-stream','--mute-audio','--autoplay-policy=no-user-gesture-required','--user-data-dir='+profile]})
    expect(await realpath(await app.evaluate(({app})=>app.getPath('userData')))).toBe(profile)
    await expect.poll(()=>app!.windows().filter(w=>/surface=(control|floating)/.test(w.url())).length).toBe(2)
    const control = app.windows().find(w=>w.url().includes('surface=control'))!
    const floating = app.windows().find(w=>w.url().includes('surface=floating'))!
    await installMicrophone(floating)
    await control.evaluate(async speechModelPath=>{
      const a=window.athena!,{settings}=await a.getSnapshot()
      if (!(await a.liveVoice({action:'status'})).credential) throw Error('No verified GPT-Live API credential')
      for (const permission of ['applicationDetection','desktopAutomation','accessibilityControl','microphone'] as const) {
        await a.setPermissionEnabled({permission,enabled:true})
        if (!await a.isCapabilityAllowed({permission})) throw Error(permission+' unavailable')
      }
      await a.updateSettings({localAI:{...settings.localAI,speechEngine:'whisper-cli',speechModelPath},floatingEnabled:true,voiceInteraction:{...settings.voiceInteraction,handsFreeEnabled:true,autoVoiceResponse:true}})
      const codex=(await a.computerUseCheck('status')).automation?.codex
      if (codex?.cua!=='ready') throw Error(codex?.detail??'Native CUA unavailable')
    },join(homedir(),'.athena/models/whisper/ggml-small.bin'))
    await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().includes('surface=floating'))?.showInactive())
    await expect.poll(()=>control.evaluate(async()=>(await window.athena!.getSnapshot()).handsFreeState?.state),{timeout:30_000}).toBe('standby')
    tab = JSON.parse(jxa("const c=Application('Google Chrome');if(!c.running()||!c.windows.length)throw Error('Open Chrome');c.activate();const w=c.windows[0];w.tabs.push(c.Tab({url:'https://www.youtube.com/'}));w.activeTabIndex=w.tabs.length;JSON.stringify({win:w.id(),id:w.activeTab.id()})"))
    const url = () => jxa("function run(a){const c=Application('Google Chrome'),w=c.windows.whose({id:Number(a[0])})()[0];const t=w?.tabs.whose({id:Number(a[1])})()[0];return t?.url()||''}",String(tab!.win),String(tab!.id))
    await expect.poll(url).toMatch(/^https:\/\/www\.youtube\.com\//)
    const speak = async (text:string) => {
      const path=join(profile,'synthetic-command.wav')
      execFileSync('/usr/bin/say',['-v','Samantha','-r','155','--file-format=WAVE','--data-format=LEI16@16000','-o',path,text])
      await floating.evaluate(wav=>window.voiceComputerFixture.speak(wav),(await readFile(path)).toString('base64'))
    }
    await speak('Hey Athena.')
    await expect.poll(()=>floating.evaluate(()=>window.voiceComputerFixture.started),{timeout:25_000}).toBe(1)
    await speak('Use Chrome and search YouTube for relaxing piano music.')
    await expect.poll(()=>floating.evaluate(()=>window.voiceComputerFixture.delegations),{timeout:18_000}).toBeGreaterThan(0)
    await expect.poll(()=>{const value=url();return value && new URL(value).searchParams.get('search_query')},{timeout:65_000}).toBe('relaxing piano music').catch(async error=>{
      const commentary = await floating.evaluate(()=>window.voiceComputerFixture.commentary)
      console.info('Synthetic voice delegation result',commentary)
      throw error
    })
    const receipts = await control.evaluate(async()=> (await window.athena!.computerUseCheck('status')).recent.filter(entry=>entry.actionId==='athena.codex.computerTool'))
    expect(receipts.some(entry => entry.status==='completed' && entry.diagnostics?.executionMethod==='Codex cua_repl.js')).toBe(true)
    await expect.poll(()=>floating.evaluate(()=>window.voiceComputerFixture.commentary.length),{timeout:10_000}).toBeGreaterThan(0)
    expect(await floating.evaluate(()=>window.voiceComputerFixture.spoken)).toBeGreaterThan(0)
  } finally {
    await app?.close()
    if(tab)jxa("function run(a){const c=Application('Google Chrome'),w=c.windows.whose({id:Number(a[0])})()[0];if(w){const t=w.tabs.whose({id:Number(a[1])})()[0];if(t)t.close()}}",String(tab.win),String(tab.id))
    await rm(profile,{recursive:true,force:true})
  }
})
