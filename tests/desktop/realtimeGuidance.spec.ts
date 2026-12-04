import { _electron as electron, chromium, expect, test, type BrowserContext } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { liveVoiceDefaults } from '../../shared/liveVoice'
import { installSyntheticInput } from './fixtures/spokenVoice'

test.use({trace:'off'})
for(const mode of ['accessible','image','automatic follow-up'] as const)test('signed Realtime '+mode+' guidance on the consented test window',async()=>{
  const image=mode==='image',repeat=mode==='automatic follow-up'
  test.skip(process.platform!=='darwin'||process.env.ATHENA_PAID_SCREEN_GUIDANCE!=='authorized','Interactive signed Mac, screen recording and paid OpenAI voice required.')
  test.setTimeout(170000)
  const profile=await mkdtemp(join(tmpdir(),'athena-realtime-guide-'))
  const server=createServer((_req,res)=>{
    res.writeHead(200,{'Content-Type':'text/html'})
    res.end('<title>Athena visual acceptance</title><main style="margin:10%;font:42px system-ui"><h1>Harbor map</h1><button style="font:36px system-ui">Harbor lantern</button><p><button style="font:36px system-ui">Harbor beacon</button></p></main>')
  })
  await new Promise<void>(done=>server.listen(0,'127.0.0.1',done))
  const address=server.address()
  if(!address||typeof address==='string')throw Error('No test window origin')
  const origin='http://127.0.0.1:'+address.port
  let app:Awaited<ReturnType<typeof electron.launch>>|undefined,browser:BrowserContext|undefined
  try{
    await writeFile(join(profile,'settings.json'),JSON.stringify({floatingEnabled:false,voiceEnabled:true,voiceMuted:false,randomMovement:false,
      computerUse:{enabled:true,voice:true,vision:image,applicationAwareness:true,input:false,visibleCursor:true,highlightTargets:true,approvalMode:repeat?'full-access':'trusted-session',realtimeAutoShare:repeat?['structured','snapshot']:[]},
      automationPermissions:{desktopApplicationControl:true,desktopUIInteraction:true,browserInteraction:true,screenObservation:true},
      liveVoice:{...liveVoiceDefaults,cloudAllowed:true,fallback:false,idleSeconds:40,maxSeconds:90,monthlyUSD:0.3,historyDays:0}}))
    app=await electron.launch({executablePath:resolve('release/mac-arm64/Athena.app/Contents/MacOS/Athena'),args:['--use-fake-device-for-media-stream','--mute-audio','--autoplay-policy=no-user-gesture-required','--user-data-dir='+profile]})
    expect(await realpath(await app.evaluate(({app})=>app.getPath('userData')))).toBe(await realpath(profile))
    await expect.poll(()=>app!.windows().filter(w=>/surface=(control|floating)/.test(w.url())).length).toBe(2)
    await expect.poll(()=>app!.windows().some(w=>w.url().includes('splash.html')),{timeout:25000}).toBe(false)
    const control=app.windows().find(w=>w.url().includes('surface=control'))!
    const floating=app.windows().find(w=>w.url().includes('surface=floating'))!
    await installSyntheticInput(floating,repeat)
    await control.evaluate(async ({model,image})=>{
      const api=window.athena!,{settings}=await api.getSnapshot()
      for(const permission of ['applicationDetection','desktopAutomation','accessibilityControl','screenCapture','microphone'] as const){
        if(!image && permission==='screenCapture')continue
        await api.setPermissionEnabled({permission,enabled:true})
        if(!await api.isCapabilityAllowed({permission}))throw Error('Missing permission: '+permission)
      }
      await api.updateSettings({floatingEnabled:true,localAI:{...settings.localAI,speechEngine:'whisper-cli',speechModelPath:model},voiceInteraction:{...settings.voiceInteraction,handsFreeEnabled:true,autoVoiceResponse:true}})
    },{model:join(homedir(),'.athena/models/whisper/ggml-small.bin'),image})
    await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().includes('surface=floating'))?.showInactive())
    await expect.poll(()=>control.evaluate(async()=>(await window.athena!.getSnapshot()).handsFreeState?.state),{timeout:45000}).toBe('standby')
    browser=await chromium.launchPersistentContext(join(profile,'chrome'),{channel:'chrome',headless:false,viewport:null,args:['--force-renderer-accessibility']})
    const page=browser.pages()[0]
    await page.goto(origin);await page.bringToFront()
    const devtools=await browser.browser()!.newBrowserCDPSession()
    const pid=(await devtools.send('SystemInfo.getProcessInfo')).processInfo.find(p=>p.type==='browser')!.id
    const activated=execFileSync('/usr/bin/osascript',['-l','JavaScript','-e',
      'ObjC.import("AppKit");function run(a){const app=$.NSRunningApplication.runningApplicationWithProcessIdentifier(Number(a[0]));if(!app)return false;return app.activateWithOptions(3)}',String(pid)],{encoding:'utf8'})
    expect(activated.trim()).toBe('true')
    const helper=resolve('build/native/athena-desktop-accessibility')
    const workspace=()=>JSON.parse(execFileSync(helper,['com.google.Chrome','workspace',JSON.stringify({operation:'observe',pid,details:true,tabs:true})],{encoding:'utf8'}))
    const fixtureFocused=()=>{const state=workspace();return state.focused && state.pid===pid && state.windows.some((w:{focused:boolean;address:string})=>w.focused && w.address?.replace(/\/$/,'')===origin)}
    if(repeat){
      await expect.poll(fixtureFocused).toBe(true)
      await expect.poll(()=>{if(!fixtureFocused())return []
        const view=JSON.parse(execFileSync(helper,['com.google.Chrome','web-inspect','','',''],{encoding:'utf8'}))
        return (view.elements??[]).filter((e:{role:string;label:string})=>e.role==='AXButton' && /^Harbor (lantern|beacon)$/.test(e.label)).map((e:{label:string})=>e.label)
      }).toEqual(['Harbor lantern','Harbor beacon'])
    }
    const wav=join(profile,'request.wav')
    execFileSync('/usr/bin/say',['-v','Samantha','-r','155','--file-format=WAVE','--data-format=LEI16@16000','-o',wav,
      image?'Hey Athena, look at the image of my current window, then draw a circle around the Harbor lantern button.':
        repeat?'Hey Athena, point to the Harbor lantern button.':process.env.ATHENA_GUIDE_ROLE_ONLY==='1'?'Hey Athena, point out any visible button in this window.':
        'Hey Athena, inspect my current window using accessibility and point to the Harbor lantern button.'])
    let prompts=0,painted=false
    const positions=new Set<string>()
    const approvals=async()=>{
      for(const surface of app!.windows()){
        if(await surface.title().catch(()=>'')!=='Authorize computer use')continue
        if(repeat)throw Error('Automatic sharing unexpectedly displayed a consent dialog')
        // Authorize only the generated page in a clean browser profile. Never share the operator's other windows.
        await expect(surface.locator('body')).toContainText(origin,{timeout:1200})
        await expect(surface.locator('body')).toContainText('OpenAI Realtime',{timeout:1200})
        const picker=surface.locator('select[name=window]')
        if(await picker.count()){
          const option=picker.locator('option').filter({hasText:origin})
          expect(await option.count()).toBe(1)
          await picker.selectOption(await option.getAttribute('value')??'')
        }
        await surface.locator('[name=control]').uncheck()
        await surface.locator('[name=structured]').check()
        await surface.locator('[name=snapshot]').setChecked(image)
        await surface.locator('button[value=allow]').click()
        prompts++
      }
      const position=await app!.evaluate(async({BrowserWindow})=>{
        const overlay=BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('interactionOverlay.html') && w.isVisible() && !w.isFocusable())
        return await overlay?.webContents.executeJavaScript('document.getElementById("frame").hidden ? null : document.getElementById("pointer").style.transform')
      })
      if(position){painted=true;positions.add(position)}
      return floating.evaluate(()=>{
        const failed=window.syntheticMemoryInput.timeline.find(e=>e.kind.startsWith('tool declined'))
        if(failed)throw Error(failed.kind)
        return {images:window.syntheticMemoryInput.images,marks:window.syntheticMemoryInput.timeline.filter(e=>e.kind.startsWith('overlay ')).length}
      })
    }
    await floating.evaluate(data=>window.syntheticMemoryInput.speak(data),(await readFile(wav)).toString('base64'))
    await expect.poll(approvals,{timeout:78000,intervals:[120]}).toMatchObject({images:expect.any(Number),marks:1})
    if(repeat){
      expect(fixtureFocused()).toBe(true)
      execFileSync('/usr/bin/say',['-v','Samantha','-r','155','--file-format=WAVE','--data-format=LEI16@16000','-o',wav,'Point to another button.'])
      await floating.evaluate(data=>window.syntheticMemoryInput.speak(data),(await readFile(wav)).toString('base64'))
      await expect.poll(approvals,{timeout:30000,intervals:[120]}).toMatchObject({marks:2})
      expect(await floating.evaluate(()=>window.syntheticMemoryInput.marks)).toEqual(['Harbor lantern','Harbor beacon'])
      expect(positions.size).toBe(2)
      console.info('Verified distinct Chrome controls, pointer positions and consent dialogs',{positions:[...positions],prompts})
    }
    if(image)expect((await approvals()).images).toBeGreaterThan(0)
    else expect((await approvals()).images).toBe(0)
    expect(prompts).toBe(repeat?0:1)
    expect(painted).toBe(true)
    expect(fixtureFocused()).toBe(true)
  }finally{
    if(app){
      const floating=app.windows().find(w=>w.url().includes('surface=floating'))
      console.info('Visual guidance protocol',await floating?.evaluate(()=>window.syntheticMemoryInput?.timeline.filter(v=>!v.kind.includes('transcript.delta') && v.kind!=='playout').slice(-20)).catch(()=>[]))
    }
    await browser?.close();await app?.close();server.close()
    await rm(profile,{recursive:true,force:true})
  }
})
