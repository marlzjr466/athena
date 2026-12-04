import { _electron as electron, chromium, expect, test, type BrowserContext } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { liveVoiceDefaults } from '../../shared/liveVoice'
import { installSyntheticInput } from './fixtures/spokenVoice'

test.use({trace:'off'})
test('paid Realtime searches and starts a video in an isolated Chrome tab without Athena prompts',async()=>{
  test.skip(process.platform!=='darwin' || process.env.ATHENA_PAID_REALTIME_BROWSER!=='authorized','Requires an explicitly authorized Realtime budget and signed Mac app')
  test.setTimeout(155_000)
  const profile=await realpath(await mkdtemp(join(tmpdir(),'athena-realtime-browser-')))
  const binary=process.env.ATHENA_VOICE_TEST_BINARY??resolve('release/mac-arm64/Athena.app/Contents/MacOS/Athena')
  let app:Awaited<ReturnType<typeof electron.launch>>|undefined,browser:BrowserContext|undefined
  try{
    await writeFile(join(profile,'settings.json'),JSON.stringify({aiMode:'unconfigured',floatingEnabled:false,voiceEnabled:true,voiceMuted:false,randomMovement:false,
      computerUse:{enabled:true,voice:true,input:true,vision:false,approvalMode:'full-access',realtimeAutoShare:['structured']},
      automationPermissions:{browserAccess:true,browserInteraction:true,desktopApplicationControl:true,desktopUIInteraction:true},
      webAccess:{webSearchEnabled:true,automaticStartup:false},
      liveVoice:{...liveVoiceDefaults,engine:'realtime',cloudAllowed:true,fallback:false,idleSeconds:35,maxSeconds:110,monthlyUSD:0.25,historyDays:0}}))
    app=await electron.launch({executablePath:binary,args:['--use-fake-device-for-media-stream','--mute-audio','--autoplay-policy=no-user-gesture-required','--user-data-dir='+profile]})
    console.info('Signed Electron launched')
    expect(await realpath(await app.evaluate(({app})=>app.getPath('userData')))).toBe(profile)
    await expect.poll(()=>app!.windows().filter(w=>/surface=(control|floating)/.test(w.url())).length).toBe(2)
    await expect.poll(()=>app!.windows().some(w=>w.url().includes('splash.html')),{timeout:25000}).toBe(false)
    const control=app.windows().find(w=>w.url().includes('surface=control'))!
    const floating=app.windows().find(w=>w.url().includes('surface=floating'))!
    console.info('Floating and control windows ready')
    await installSyntheticInput(floating)
    await control.evaluate(async model=>{
      const api=window.athena!,{settings}=await api.getSnapshot()
      if(!(await api.liveVoice({action:'status'})).credential)throw Error('No verified OpenAI API credential available to Realtime')
      for(const permission of ['applicationDetection','desktopAutomation','accessibilityControl','microphone'] as const){
        await api.setPermissionEnabled({permission,enabled:true})
        if(!await api.isCapabilityAllowed({permission}))throw Error('Missing macOS permission: '+permission)
      }
      await api.updateSettings({floatingEnabled:true,localAI:{...settings.localAI,speechEngine:'whisper-cli',speechModelPath:model},voiceInteraction:{...settings.voiceInteraction,handsFreeEnabled:true,autoVoiceResponse:true}})
    },join(homedir(),'.athena/models/whisper/ggml-small.bin'))
    console.info('Credential and required capabilities verified')
    await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().includes('surface=floating'))?.showInactive())
    await expect.poll(()=>control.evaluate(async()=>(await window.athena!.getSnapshot()).handsFreeState?.state),{timeout:30000}).toBe('standby')
    console.info('Voice wake stood by')
    browser=await chromium.launchPersistentContext(join(profile,'chrome'),{channel:'chrome',headless:false,viewport:null,args:['--force-renderer-accessibility','--mute-audio']})
    const page=browser.pages()[0]
    await page.goto('https://www.youtube.com/',{waitUntil:'domcontentloaded'})
    await page.bringToFront()
    // A Chromium tab can be active inside its window while another app still
    // receives the keyboard. Activate only this isolated browser's own PID.
    const pid=(await (await browser.browser()!.newBrowserCDPSession()).send('SystemInfo.getProcessInfo')).processInfo.find(p=>p.type==='browser')!.id
    const helper=resolve('release/mac-arm64/Athena.app/Contents/Resources/native/athena-desktop-accessibility')
    const workspace=(request:Record<string,unknown>)=>JSON.parse(execFileSync(helper,['com.google.Chrome','workspace',JSON.stringify({pid,...request})],{encoding:'utf8'}))
    const focused=workspace({operation:'activate',details:true})
    expect(focused.ok,focused.message??focused.error).toBe(true)
    await expect.poll(()=>workspace({operation:'observe',details:true,tabs:true}).focused,{timeout:9000}).toBe(true)
    const pages=browser.pages().length
    const wav=join(profile,'request.wav')
    const say=async (utterance:string)=>{
      execFileSync('/usr/bin/say',['-v','Samantha','-r','145','--file-format=WAVE','--data-format=LEI16@16000','-o',wav,utterance])
      await floating.evaluate(data=>window.syntheticMemoryInput.speak(data),(await readFile(wav)).toString('base64'))
    }
    await say('Hey Athena, in my current Chrome window, search YouTube for relaxing piano music and play the first result.')
    await expect.poll(async()=>{
      for(const w of app!.windows()){
        const title=await w.title().catch(()=>'')
        if(/authorize computer use|authorize this control/i.test(title))throw Error('Unexpected Athena approval: '+title)
      }
      return page.evaluate(()=>{const video=document.querySelector('video');return {watch:location.pathname==='/watch',playing:!!video && !video.paused && video.currentTime>0}}).catch(()=>({watch:false,playing:false}))
    },{timeout:67000}).toEqual({watch:true,playing:true})
    expect(browser.pages().length).toBe(pages)
    expect(await floating.evaluate(()=>window.syntheticMemoryInput.images)).toBe(0)
    const outputCount=()=>floating.evaluate(()=>window.syntheticMemoryInput.outputs)
    await expect.poll(outputCount,{timeout:12000}).toBeGreaterThan(0)
    await expect.poll(()=>floating.evaluate(()=>{
      const events=window.syntheticMemoryInput.timeline
      const action=events.findLastIndex(v=>/^tool\.browser_control (?:first-video|video-result|media)$/.test(v.kind))
      const receipt=events.findIndex((v,i)=>i>action && v.kind==='verified tool receipt')
      return action>=0 && receipt>action && events.slice(receipt+1).some(v=>v.kind==='output_audio_buffer.stopped')
    }),{timeout:24000}).toBe(true)
    const afterPlay=await outputCount()
    const toolsBeforePause=await floating.evaluate(()=>window.syntheticMemoryInput.timeline.filter(v=>v.kind==='tool.browser_control media').length)
    const watchURL=page.url()
    expect(new URL(watchURL).pathname).toBe('/watch')
    console.info('Video playback and Realtime response observed')
    await say('Please pause that video.')
    await expect.poll(()=>page.evaluate(expected=>location.href===expected && document.querySelector('video')?.paused,watchURL),{timeout:22000}).toBe(true)
    await expect.poll(()=>floating.evaluate(()=>{
      const e=window.syntheticMemoryInput.timeline
      const media=e.findLastIndex(v=>v.kind==='tool.browser_control media')
      const receipt=e.findIndex((v,i)=>i>media && (v.kind==='verified tool receipt' || /used the playback control once/.test(v.kind)))
      return media>=0 && receipt>media && e.slice(receipt+1).some(v=>v.kind==='output_audio_buffer.stopped')
    }),{timeout:22000}).toBe(true)
    await expect.poll(outputCount,{timeout:12000}).toBeGreaterThan(afterPlay)
    expect(page.url()).toBe(watchURL)
    expect(await floating.evaluate(()=>window.syntheticMemoryInput.timeline.filter(v=>v.kind==='tool.browser_control media').length)).toBe(toolsBeforePause+1)
    console.info('Natural spoken follow-up paused the same video and received a reply')
    expect(browser.pages().length).toBe(pages)
  }finally{
    const testPage=browser?.pages()[0]
    if(testPage && !testPage.isClosed())console.info('Isolated test browser state',await testPage.evaluate(()=>{
      const video=document.querySelector('video')
      return {path:location.pathname,submittedQuery:!!new URL(location.href).searchParams.get('search_query'),
        resultLinks:document.querySelectorAll('a[href*="/watch?v="]').length,playing:!!video && !video.paused && video.currentTime>0}
    }).catch(()=>undefined))
    if(app){
      const floating=app.windows().find(w=>w.url().includes('surface=floating'))
      console.info('Realtime test events',await floating?.evaluate(()=>window.syntheticMemoryInput?.timeline.filter(v=>!v.kind.includes('transcript.delta') && v.kind!=='playout').slice(-18)).catch(()=>[]))
    }
    await browser?.close()
    await app?.close()
    await rm(profile,{recursive:true,force:true})
  }
})
