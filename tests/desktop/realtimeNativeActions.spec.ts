import { _electron as electron, expect, test, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdtemp, mkdir, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { liveVoiceDefaults } from '../../shared/liveVoice'
import { installSyntheticInput } from './fixtures/spokenVoice'

test.use({trace:'off'})
for(const scenario of ['native apps','Athena chat and project','embedded Calculator'] as const)test('paid Realtime: '+scenario,async()=>{
  test.skip(process.platform!=='darwin' || process.env.ATHENA_PAID_REALTIME_NATIVE!=='authorized','Requires an authorized macOS voice test')
  test.setTimeout(170_000)
  const profile=await realpath(await mkdtemp(join(tmpdir(),'athena-realtime-native-')))
  const binary=process.env.ATHENA_VOICE_TEST_BINARY??resolve('release/mac-arm64/Athena.app/Contents/MacOS/Athena')
  const embedded=scenario==='embedded Calculator'
  const helper=resolve('release/mac-arm64/Athena.app/Contents/Resources/native/athena-desktop-accessibility')
  let app:Awaited<ReturnType<typeof electron.launch>>|undefined,floating:Page|undefined
  try{
    const folder=join(profile,'Voice Test Project');await mkdir(folder)
    await writeFile(join(profile,'settings.json'),JSON.stringify({floatingEnabled:false,voiceEnabled:true,voiceMuted:false,randomMovement:false,
      computerUse:{enabled:true,voice:true,input:true,vision:embedded,previewAutoHide:!embedded,backgroundControl:true,approvalMode:'full-access',realtimeAutoShare:['structured']},
      automationPermissions:{screenObservation:embedded,desktopApplicationControl:true,desktopUIInteraction:true,conversationManagement:true,projectManagement:true,internalNavigation:true,fileReading:true,externalMessageSubmission:true},
      webAccess:{webSearchEnabled:false,automaticStartup:false},
      liveVoice:{...liveVoiceDefaults,engine:'realtime',cloudAllowed:true,fallback:false,idleSeconds:35,maxSeconds:140,monthlyUSD:0.25,historyDays:0}}))
    app=await electron.launch({executablePath:binary,args:['--use-fake-device-for-media-stream','--mute-audio','--autoplay-policy=no-user-gesture-required','--user-data-dir='+profile]})
    expect(await realpath(await app.evaluate(({app})=>app.getPath('userData')))).toBe(profile)
    await expect.poll(()=>app!.windows().filter(w=>/surface=(control|floating)/.test(w.url())).length).toBe(2)
    await expect.poll(()=>app!.windows().some(w=>w.url().includes('splash.html')),{timeout:25000}).toBe(false)
    const control=app.windows().find(w=>w.url().includes('surface=control'))!
    floating=app.windows().find(w=>w.url().includes('surface=floating'))!
    await installSyntheticInput(floating)
    await control.evaluate(async({model,embedded})=>{
      const api=window.athena!,{settings}=await api.getSnapshot()
      if(!(await api.liveVoice({action:'status'})).credential)throw Error('No verified OpenAI API credential')
      for(const permission of ['applicationDetection','desktopAutomation','accessibilityControl','microphone','personalFiles'] as const){
        await api.setPermissionEnabled({permission,enabled:true})
        if(!await api.isCapabilityAllowed({permission}))throw Error('Missing macOS permission: '+permission)
      }
      if(embedded){
        await api.setPermissionEnabled({permission:'screenCapture',enabled:true})
        if(!await api.isCapabilityAllowed({permission:'screenCapture'}))throw Error('Screen capture permission is unavailable')
      }
      await api.updateSettings({floatingEnabled:true,localAI:{...settings.localAI,speechEngine:'whisper-cli',speechModelPath:model},voiceInteraction:{...settings.voiceInteraction,handsFreeEnabled:true,autoVoiceResponse:true}})
    },{model:join(homedir(),'.athena/models/whisper/ggml-small.bin'),embedded})
    await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().includes('surface=floating'))?.showInactive())
    await expect.poll(()=>control.evaluate(async()=>(await window.athena!.getSnapshot()).handsFreeState?.state),{timeout:30000}).toBe('standby')
    const wav=join(profile,'request.wav')
    const say=async (utterance:string)=>{
      execFileSync('/usr/bin/say',['-v','Samantha','-r','143','--file-format=WAVE','--data-format=LEI16@16000','-o',wav,utterance])
      await floating!.evaluate(data=>window.syntheticMemoryInput.speak(data),(await readFile(wav)).toString('base64'))
    }
    const stops=()=>floating!.evaluate(()=>window.syntheticMemoryInput.timeline.filter(v=>v.kind==='output_audio_buffer.stopped').length)
    const replied=async(after:number)=>expect.poll(stops,{timeout:22000}).toBeGreaterThan(after)
    if(embedded){
      const pin=()=>JSON.parse(execFileSync(helper,['com.apple.calculator','workspace','{"operation":"observe","details":true}'],{encoding:'utf8'}))
      const display=()=>{
        const state=pin(),w=state.windows.find((item:{captureId?:string})=>item.captureId)
        if(!w)return ''
        const info=JSON.stringify({pid:state.pid,window:w.id,capture:w.captureId,foreground:state.foreground})
        const view=JSON.parse(execFileSync(helper,['com.apple.calculator','covered-inspect','','',info],{encoding:'utf8'}))
        return (view.elements??[]).filter((e:{role:string})=>e.role==='AXStaticText').at(-1)?.value?.replace(/[^0-9.]/g,'')
      }
      await say('Hey Athena, could you work out thirty-eight times fifty-two in Calculator while I keep working?')
      await expect.poll(display,{timeout:35000}).toBe('1976')
      const image=control.getByAltText('Live automation target window')
      await expect(image).toBeVisible()
      const box=async()=>{const b=await image.boundingBox();if(!b)throw Error('Missing embedded capture');return b}
      const before=await box(),corner=control.locator('.preview-resize.corner')
      const grip=await corner.boundingBox();if(!grip)throw Error('Missing resize grip')
      const x=grip.x+grip.width/2,y=grip.y+grip.height/2
      await control.mouse.move(x,y);await control.mouse.down();await control.mouse.move(x-46,y+28,{steps:6});await control.mouse.up()
      const after=await box()
      expect(after.width).toBeGreaterThan(before.width+15)
      expect(Math.abs(after.x+after.width-before.x-before.width)).toBeLessThan(1)
      expect(Math.abs(after.width/after.height-before.width/before.height)).toBeLessThan(0.02)
      await control.getByRole('button',{name:'Voice',exact:true}).click()
      await expect(image).toBeVisible()
      expect(await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().some(w=>w.getTitle()==='Athena — Computer Use'))).toBe(false)
      console.info('Verified real display 1976, embedded capture, pointer resize, fixed anchor, aspect ratio and page navigation',before,after)
      await replied(0)
      const prior=await stops()
      await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().includes('surface=control'))!.minimize())
      await say('How about eight times seven instead?')
      await expect.poll(display,{timeout:30000}).toBe('56')
      await replied(prior)
      console.info('Verified contextual follow-up with the main window minimized')
    }else if(scenario==='native apps'){
      const front=()=>JSON.parse(execFileSync(helper,['','workspace','{"operation":"running"}'],{encoding:'utf8'})).apps.find((p:{active:boolean})=>p.active)?.app
      await say('Hey Athena, open Calculator.')
      await expect.poll(front,{timeout:20000}).toBe('com.apple.calculator')
      await replied(0)
      console.info('Verified Calculator launch and spoken reply')
      const display=()=>{
        const view=JSON.parse(execFileSync(helper,['com.apple.calculator','inspect','','',''],{encoding:'utf8'}))
        return (view.elements??[]).filter((item:{role:string;value?:string})=>/statictext/i.test(item.role) && /[0-9]/.test(item.value??'')).map((item:{value:string})=>item.value)
      }
      const beforeDigit=display()
      let priorDigit=await stops()
      await say('Click the 7 button in Calculator, please.')
      await expect.poll(display,{timeout:20000}).not.toEqual(beforeDigit)
      expect(display().some((value:string)=>/7[\u200e\u200f\u202a-\u202e]*$/.test(value))).toBe(true)
      await replied(priorDigit)
      console.info('Verified actual Calculator keypad input')
      let prior=await stops()
      await say('Which app is currently active?')
      await replied(prior)
      expect(await floating.evaluate(()=>window.syntheticMemoryInput.timeline.some(v=>v.kind==='tool.identify_frontmost_app'))).toBe(true)
      prior=await stops()
      await say('Switch to Finder, please.')
      await expect.poll(front,{timeout:20000}).toBe('com.apple.finder')
      await replied(prior)
      console.info('Verified active application detection and switch to Finder')
      prior=await stops()
      await say('Open TextEdit, please.')
      await expect.poll(front,{timeout:20000}).toBe('com.apple.TextEdit')
      await replied(prior)
      console.info('Verified TextEdit launch')
      prior=await stops()
      const calls=()=>floating!.evaluate(()=>window.syntheticMemoryInput.timeline.filter(v=>v.kind.startsWith('tool.')).length)
      const beforeQuestion=await calls()
      await say('Thanks. Why is the ocean salty? One short sentence, please.')
      await replied(prior)
      expect(await calls()).toBe(beforeQuestion)
      console.info('Verified conversational follow-up without a desktop action')
      expect(await floating.evaluate(()=>window.syntheticMemoryInput.images)).toBe(0)
    }else{
      const before=(await control.evaluate(()=>window.athena!.getChat())).sessionId
      await say('Hey Athena, create a new normal chat in Athena.')
      await expect.poll(async()=> (await control.evaluate(()=>window.athena!.getChat())).sessionId,{timeout:20000}).not.toBe(before)
      await replied(0)
      console.info('Verified that Realtime selected a new Athena chat')
      const configured=await control.evaluate(async ()=>{
        const api=window.athena!
        const {status}=await api.getOpenAIAccountStatus()
        const model=status.models.find(id=>/luna|mini/i.test(id))??status.model??status.models[0]
        if(!status.active || !model)throw Error('No verified API chat model in the test profile')
        await api.updateSettings({aiMode:'cloud'})
        const id=(await api.getChat()).sessionId
        if(!id)throw Error('New test conversation is not selected')
        return api.chatSession({action:'configure-model',id,model})
      })
      expect(configured.ok,configured.message).toBe(true)
      const sentAfter=await stops()
      await say('Send to the current chat, saying Please reply with the word ready.')
      await expect.poll(async()=>{
        const chat=await control.evaluate(()=>window.athena!.getChat())
        return chat.messages.filter(m=>m.role==='user' && /please reply with the word ready[.!]?$/i.test(m.content.trim())).length
      },{timeout:30000}).toBe(1)
      await replied(sentAfter)
      console.info('Verified one exact dictated message in the disposable chat')
      // Replace only the picker in this disposable profile. The real project
      // permission, connect, persistence, and verified switch still execute.
      await app.evaluate(({dialog},folder)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[folder]})},folder)
      const prior=await stops()
      await say('Please open another project folder in Athena.')
      await expect.poll(async()=> (await control.evaluate(()=>window.athena!.getChat())).workspaces?.[0]?.name,{timeout:25000}).toBe('Voice Test Project')
      await replied(prior)
      console.info('Verified voice-driven project open using a fixture folder chooser')
    }
  }finally{
    if(floating)console.info('Native fixture events',await floating.evaluate(()=>window.syntheticMemoryInput?.timeline.filter(v=>v.kind.startsWith('tool.')||v.kind.startsWith('tool declined')).slice(-18)).catch(()=>[]))
    await app?.close()
    await rm(profile,{recursive:true,force:true})
  }
})
