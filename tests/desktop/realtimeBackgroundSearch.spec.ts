import { _electron as electron, chromium, expect, test, type BrowserContext, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { liveVoiceDefaults } from '../../shared/liveVoice'
import { installSyntheticInput } from './fixtures/spokenVoice'

test.use({trace:'off'})
test('spoken Realtime request searches the pinned background Chrome tab without taking focus',async()=>{
  test.skip(process.platform!=='darwin' || process.env.ATHENA_PAID_REALTIME_BACKGROUND!=='authorized','Requires authorized Realtime and signed Athena.')
  test.setTimeout(115_000)
  const profile=await realpath(await mkdtemp(join(tmpdir(),'athena-realtime-bg-')))
  const binary=process.env.ATHENA_VOICE_TEST_BINARY??resolve('release/mac-arm64/Athena.app/Contents/MacOS/Athena')
  const helper=resolve(dirname(binary),'../Resources/native/athena-desktop-accessibility')
  const origin='https://www.youtube.com',fixture='/athena-scoped-search',terms='relaxing piano music'
  const actualSearches:string[]=[]
  let app:Awaited<ReturnType<typeof electron.launch>>|undefined,browser:BrowserContext|undefined,floating:Page|undefined
  try{
    await writeFile(join(profile,'settings.json'),JSON.stringify({
      floatingEnabled:false,voiceEnabled:true,voiceMuted:false,randomMovement:false,
      computerUse:{enabled:true,voice:true,input:true,approvalMode:'full-access',realtimeAutoShare:['structured'],handsFreeBrowserSearches:true},
      automationPermissions:{desktopApplicationControl:true,desktopUIInteraction:true,browserAccess:true,browserInteraction:true},
      webAccess:{webSearchEnabled:true,automaticStartup:false},
      liveVoice:{...liveVoiceDefaults,engine:'realtime',cloudAllowed:true,fallback:false,idleSeconds:40,maxSeconds:90,monthlyUSD:0.2,historyDays:0},
    }))
    app=await electron.launch({executablePath:binary,args:['--use-fake-device-for-media-stream','--mute-audio','--autoplay-policy=no-user-gesture-required','--user-data-dir='+profile]})
    expect(await realpath(await app.evaluate(({app})=>app.getPath('userData')))).toBe(profile)
    await expect.poll(()=>app!.windows().filter(w=>/surface=(control|floating)/.test(w.url())).length).toBe(2)
    await expect.poll(()=>app!.windows().some(w=>w.url().includes('splash.html')),{timeout:25000}).toBe(false)
    const control=app.windows().find(w=>w.url().includes('surface=control'))!
    floating=app.windows().find(w=>w.url().includes('surface=floating'))!
    await installSyntheticInput(floating)
    await control.evaluate(async model=>{
      const api=window.athena!,{settings}=await api.getSnapshot()
      if(!(await api.liveVoice({action:'status'})).credential)throw Error('No verified API credential.')
      for(const permission of ['applicationDetection','desktopAutomation','accessibilityControl','microphone'] as const){
        await api.setPermissionEnabled({permission,enabled:true})
        if(!await api.isCapabilityAllowed({permission}))throw Error('Missing permission: '+permission)
      }
      await api.updateSettings({floatingEnabled:true,localAI:{...settings.localAI,speechEngine:'whisper-cli',speechModelPath:model},voiceInteraction:{...settings.voiceInteraction,handsFreeEnabled:true,autoVoiceResponse:true}})
    },join(homedir(),'.athena/models/whisper/ggml-small.bin'))
    await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().includes('surface=floating'))?.showInactive())
    await expect.poll(()=>control.evaluate(async()=>(await window.athena!.getSnapshot()).handsFreeState?.state),{timeout:30000}).toBe('standby')
    browser=await chromium.launchPersistentContext(join(profile,'chrome'),{channel:'chrome',headless:false,viewport:null,args:['--force-renderer-accessibility','--mute-audio']})
    await browser.route('**/*',route=>{
      const u=new URL(route.request().url())
      if(u.origin!==origin || ![fixture,fixture+'/results'].includes(u.pathname))return route.abort()
      if(u.pathname.endsWith('/results'))actualSearches.push(u.searchParams.get('q')??'')
      return route.fulfill({contentType:'text/html',body:
        '<title>Disposable Athena test page</title><h1>Voice search test</h1><form role="search" action="'+fixture+'/results"><input type="search" aria-label="Search" role="combobox" aria-controls="options" aria-expanded="true" name="q"><ul id="options" role="listbox"><li role="option">Suggested item</li></ul><button type="submit" aria-label="Search">Search</button></form>'})
    })
    const page=browser.pages()[0]
    await page.goto(origin+fixture)
    const root=await browser.browser()!.newBrowserCDPSession()
    const pid=(await root.send('SystemInfo.getProcessInfo')).processInfo.find(p=>p.type==='browser')!.id
    await root.detach()
    const state=()=>JSON.parse(execFileSync(helper,['com.google.Chrome','workspace',JSON.stringify({pid,operation:'observe',details:true,tabs:true})],{encoding:'utf8'}))
    const fpid=app.process().pid
    // Warm only the isolated Chrome renderer before returning focus to the isolated Athena control.
    await page.bringToFront()
    await expect.poll(()=>state().windows.some((w:{address:string})=>w.address===origin+fixture)).toBe(true)
    await app.evaluate(({app,BrowserWindow})=>{
      app.focus({steal:true})
      BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().includes('surface=control'))?.focus()
    })
    await expect.poll(()=>state().foreground).toBe(fpid)
    const wav=join(profile,'background.wav')
    execFileSync('/usr/bin/say',['-v','Samantha','-r','145','--file-format=WAVE','--data-format=LEI16@16000','-o',wav,
      'Hey Athena, search YouTube for relaxing piano music in Chrome in the background.'])
    await floating.evaluate(data=>window.syntheticMemoryInput.speak(data),(await readFile(wav)).toString('base64'))
    await expect.poll(async()=>{
      expect(state().foreground).toBe(fpid)
      for(const w of app!.windows())expect(await w.title()).not.toMatch(/authorize computer use|authorize this control/i)
      const failure=await floating!.evaluate(()=>window.syntheticMemoryInput.timeline.find(v=>v.kind.startsWith('tool declined')))
      if(failure)throw Error(failure.kind)
      return actualSearches
    },{timeout:30000}).toEqual([terms])
    await expect.poll(()=>floating!.evaluate(()=>window.syntheticMemoryInput.timeline.some(v=>v.kind==='output_audio_buffer.stopped')),{timeout:20000}).toBe(true)
    expect(await floating.evaluate(()=>window.syntheticMemoryInput.timeline.some(v=>v.kind==='tool.background_browser_search'))).toBe(true)
    expect(page.url()).toBe(origin+fixture+'/results?q=relaxing+piano+music')
    expect(state().foreground).toBe(fpid)
    expect(await floating.evaluate(()=>window.syntheticMemoryInput.images)).toBe(0)
    console.info('Verified live Realtime background submission, exact search, original foreground, and no screenshot or approval popup')
  }finally{
    if(floating)console.info('Background voice events',await floating.evaluate(()=>window.syntheticMemoryInput?.timeline.filter(v=>v.kind.startsWith('tool.')||v.kind.startsWith('tool declined')).slice(-15)).catch(()=>[]))
    await browser?.close();await app?.close();await rm(profile,{recursive:true,force:true})
  }
})
