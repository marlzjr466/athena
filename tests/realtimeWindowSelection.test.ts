import { describe, expect, it, vi } from 'vitest'
import { createRealtimeDesktop } from '../electron/main/voice/realtimeDesktop'
import { VoiceComputerAuthorization, voiceComputerTargetKey, type VoiceComputerScope } from '../electron/main/desktop/voiceComputerAuthorization'
import { defaultSettings } from '../shared/settings'
import type { AccessibleElement } from '../shared/desktopActions'
import { StaleAccessibilityObservation } from '../electron/main/desktop/desktopPlatform'

vi.mock('electron',()=>({nativeImage:{},screen:{getDisplayMatching:()=>({id:1,scaleFactor:2})}}))

function setup(stale=false,initiallyFocused=false){
  let focused=initiallyFocused,windowId='document',selected:ReadonlySet<VoiceComputerScope>|undefined
  const prompt=vi.fn(async()=>{
    if(initiallyFocused){focused=false;return new Set<VoiceComputerScope>(['structured'])}
    return selected
  })
  const authorization=new VoiceComputerAuthorization(()=>({mode:'trusted-session',timeoutMinutes:10,trusted:false}),prompt)
  const bounds={x:140,y:60,width:80,height:32}
  const elements:AccessibleElement[]=[{label:'Address and search bar',role:'AXTextField',enabled:true,bounds}]
  const inspect=vi.fn(async()=>({window:'Fixture',windowToken:'window-token',elements}))
  const finish=vi.fn(),begin=vi.fn(async()=>({status:'Painted target feedback',finish}))
  const services={
    settings:()=>defaultSettings,available:()=>true,canDetectApp:()=>true,canInspect:()=>true,canCapture:()=>false,
    foreground:vi.fn(async()=>initiallyFocused?'calculator':undefined),desktop:{runningApplications:async()=>[{app:'com.apple.calculator',name:'Calculator',active:false}],inspectAccessibleUI:inspect},
    workspace:async (_app:string,input:{operation:string})=>{
      if(input.operation==='activate')focused=true
      return {running:true,pid:17,foreground:focused?17:process.pid,focused,windows:[{id:windowId,focused,minimized:false,hidden:false,maximized:false}]}
    },
    backgroundSearch:vi.fn(async()=>({ok:true,verified:true,data:{private:'do not return'}})),
    selectWindow:vi.fn(async()=>{if(stale)windowId='changed';return {index:0,scopes:new Set<VoiceComputerScope>(['structured'])}}),
    consent:async(run:()=>Promise<void>,choice?:{key:string;scopes:ReadonlySet<VoiceComputerScope>})=>{
      const expected=voiceComputerTargetKey({app:'calculator',pid:17,window:'document'})
      selected=choice && choice.key===expected?choice.scopes:undefined
      return run()
    },
    authorization,overlay:{hide(){},begin},
  }
  const desktop=createRealtimeDesktop(services as unknown as Parameters<typeof createRealtimeDesktop>[0])
  const inspectWindow=()=>desktop.execute('voice','account',{name:'inspect_window',arguments:{},callId:'call',utterance:'Point to a button on my screen',turn:'turn'},new AbortController().signal,()=>true)
  const guide=()=>desktop.execute('voice','account',{name:'guide_user',arguments:{label:'Address bar',shape:'arrow'},callId:'guide',turn:'turn',utterance:'Point to the address bar'},new AbortController().signal,()=>true)
  return {desktop,inspectWindow,services,inspect,prompt,authorization,guide,begin,finish,bounds,elements}
}
describe('Realtime foreground app identity',()=>{
  const execute=(desktop:ReturnType<typeof setup>['desktop'])=>desktop.execute('voice','account',
    {name:'identify_frontmost_app',arguments:{},callId:'app',turn:'app',utterance:'Which app is on my screen right now?'},new AbortController().signal,()=>true)
  it('identifies Athena without reading its window or needing screen capture',async()=>{
    const {desktop,services,inspect}=setup()
    services.canInspect=()=>false
    services.desktop.runningApplications=async()=>[{app:'com.athena.companion',name:'Athena',active:true}]
    expect(JSON.parse((await execute(desktop)).output)).toEqual({ok:true,application:'Athena'})
    expect(inspect).not.toHaveBeenCalled()
    expect(services.selectWindow).not.toHaveBeenCalled()
  })
  it('does not read running apps when application detection is off',async()=>{
    const {desktop,services}=setup()
    services.canDetectApp=()=>false
    services.desktop.runningApplications=vi.fn(async()=>[])
    await expect(execute(desktop)).rejects.toThrow('Application Detection')
    expect(services.desktop.runningApplications).not.toHaveBeenCalled()
  })
  it('reads a fresh scoped window when an app-name call was used for a content question',async()=>{
    const {desktop,services,inspect}=setup(false,true)
    services.desktop.runningApplications=async()=>[{app:'com.apple.calculator',name:'Calculator',active:true}]
    const receipt=await desktop.execute('voice','account',{name:'identify_frontmost_app',arguments:{},callId:'view',turn:'turn',
      utterance:'I just switched apps, can you confirm what is on my screen now?'},new AbortController().signal,()=>true)
    expect(JSON.parse(receipt.output)).toMatchObject({application:'Calculator',title:'Fixture',controls:expect.any(Array)})
    expect(inspect).toHaveBeenCalled()
    expect(services.selectWindow).not.toHaveBeenCalled()
  })
})

describe('Realtime native Calculator input',()=>{
  function calculator(){
    const {services,desktop}=setup(false,true)
    let value='0',token=0,windowId='main'
    let beforeInputRace=false,afterInputFailure=false
    const bounds={x:10,y:20,width:32,height:32}
    const clicks:string[]=[]
    const cfg={...defaultSettings,computerUse:{...defaultSettings.computerUse,input:true,approvalMode:'trusted-session' as const}}
    Object.assign(services,{
      settings:()=>cfg,authorization:new VoiceComputerAuthorization(()=>({mode:'trusted-session',trusted:false,timeoutMinutes:15}),
        async()=>new Set(['control','structured'])),
      workspace:async()=>({running:true,pid:17,foreground:17,focused:true,windows:[{id:windowId,focused:true,minimized:false,hidden:false,maximized:false}]}),
      confirm:vi.fn(async()=>false),
      desktop:{
        inspectAccessibleUI:async()=>({window:'Calculator',windowToken:String(token),elements:[
          {role:'AXStaticText',label:'text',value,enabled:true},
          ...['3','4','5','7','Add','Multiply','Equals','All Clear','Delete History'].map(label=>({role:'AXButton',label,bounds,enabled:true})),
        ]}),
        interactionBounds:async()=>bounds,
        clickAccessibleElement:async(_app:string,label:string,_signal:AbortSignal,expected:string)=>{
          expect(expected).toBe(String(token))
          if(beforeInputRace){beforeInputRace=false;token++;throw new StaleAccessibilityObservation('Changed before input')}
          clicks.push(label)
          if(afterInputFailure)throw new Error('Lost verification after pressing.')
          value=label==='Equals'?'8':label==='Add'?'3+':label==='5'?'3+5':'3'
          token++
          return {ok:true,verified:true,message:'Changed'}
        },
      },
    })
    let callIndex=0
    const call=async(name:string,args:Record<string,unknown>={},utterance='Can you open Calculator and calculate three plus five for me?')=>JSON.parse((await desktop.execute('voice','account',
      {name,arguments:args,callId:String(++callIndex),utterance,turn:utterance},
      new AbortController().signal,()=>true)).output)
    return {call,clicks,changeToken:()=>{token++},switchWindow:()=>{windowId='another'},race:()=>{beforeInputRace=true},loseReceipt:()=>{afterInputFailure=true}}
  }
  it('refreshes the native focus token, retains the window across presses and returns the actual display',async()=>{
    const test=calculator()
    await test.call('inspect_window')
    test.changeToken()
    for(const label of ['3','Add','5','Equals'])await test.call('operate_control',{operation:'click',label})
    expect(test.clicks).toEqual(['3','Add','5','Equals'])
    expect((await test.call('inspect_window')).controls).toContainEqual(expect.objectContaining({role:'AXStaticText',value:'8'}))
  })
  it('refuses to carry a pending press to a different window with identical controls',async()=>{
    const test=calculator()
    await test.call('inspect_window')
    test.switchWindow()
    await expect(test.call('operate_control',{operation:'click',label:'3'})).rejects.toThrow(/window/i)
    expect(test.clicks).toEqual([])
  })
  it('reuses the authorized keypad for a new spoken expression on the same window',async()=>{
    const test=calculator()
    await test.call('operate_control',{operation:'click',label:'3'})
    const next='Niyehaba about forty-five times forty-seven.'
    await test.call('inspect_window',{},next)
    for(const label of ['All Clear','4','5','Multiply','4','7','Equals'])await test.call('operate_control',{operation:'click',label},next)
    expect(test.clicks).toEqual(['3','All Clear','4','5','Multiply','4','7','Equals'])
    await expect(test.call('operate_control',{operation:'click',label:'Delete History'},next)).rejects.toThrow('declined')
    await expect(test.call('operate_control',{operation:'click',label:'3'},'What is 3 plus 5?')).rejects.toThrow('declined')
  })
  it('retries a confirmed pre-input race once and blocks replay when verification is lost after input',async()=>{
    const test=calculator(),press=()=>test.call('operate_control',{operation:'click',label:'3'})
    test.race()
    await press()
    expect(test.clicks).toEqual(['3'])
    test.loseReceipt()
    await expect(press()).rejects.toThrow('Lost verification')
    await expect(press()).rejects.toThrow('may already have taken effect')
    expect(test.clicks).toEqual(['3','3'])
  })
})
describe('Realtime background-only actions',()=>{
  const utterance='Search YouTube for piano in Chrome in the background.'
  const background=(desktop:ReturnType<typeof setup>['desktop'])=>desktop.execute('voice','account',
    {name:'background_browser_search',arguments:{},callId:'bg',turn:'bg',utterance},new AbortController().signal,()=>true)
  it('does not call the browser until both standing preferences are on',async()=>{
    const {desktop,services}=setup()
    await expect(background(desktop)).rejects.toThrow('Allow routine browser searches')
    expect(services.backgroundSearch).not.toHaveBeenCalled()
  })
  it('returns a stripped, verified receipt without identifying or raising the foreground window',async()=>{
    const {desktop,services}=setup()
    services.settings=()=>({...defaultSettings,computerUse:{...defaultSettings.computerUse,approvalMode:'full-access',handsFreeBrowserSearches:true}})
    const result=await background(desktop)
    expect(JSON.parse(result.output)).toEqual({ok:true,verified:true,message:'The search completed in the background without activating the browser.'})
    expect(services.backgroundSearch).toHaveBeenCalledOnce()
    expect(services.foreground).not.toHaveBeenCalled()
    expect(services.selectWindow).not.toHaveBeenCalled()
  })
  it('does not fall back to the foreground browser tool',async()=>{
    const {desktop,services}=setup()
    await expect(desktop.execute('voice','account',{name:'browser_control',arguments:{action:'inspect'},callId:'bg',turn:'bg',utterance},
      new AbortController().signal,()=>true)).rejects.toThrow('foreground was not touched')
    expect(services.foreground).not.toHaveBeenCalled()
    expect(services.selectWindow).not.toHaveBeenCalled()
  })
})

describe('Realtime spoken site selection',()=>{
  it('keeps a spoken result selection on the verified YouTube tab when Realtime proposes a foreground search',async()=>{
    const {desktop,services}=setup(),youtube=vi.fn(async()=>({ok:true,verified:true,message:'Verified playback.'}))
    Object.assign(services,{youtube,continuesYouTube:()=>true,settings:()=>({...defaultSettings,computerUse:{...defaultSettings.computerUse,backgroundControl:true}})})
    const answer=await desktop.execute('voice','account',{name:'browser_control',arguments:{action:'submit-search',text:'music travel'},callId:'selection',
      turn:'result',utterance:'Now it actually search and play the first result.'},new AbortController().signal,()=>true)
    expect(answer).toMatchObject({desktopGoal:'youtube',goalAction:'result',verification:'verified',finishVoiceTurn:true})
    expect(youtube).toHaveBeenCalledWith('voice',{action:'result',index:1},expect.any(String),expect.any(AbortSignal),expect.any(Function),expect.any(Function))
    expect(services.foreground).not.toHaveBeenCalled()
    const pause=await desktop.execute('voice','account',{name:'browser_control',arguments:{action:'media',operation:'pause'},callId:'pause',turn:'pause',
      utterance:'Pause that for a moment while I keep working.'},new AbortController().signal,()=>true)
    expect(pause).toMatchObject({desktopGoal:'youtube',goalAction:'pause',verification:'verified'})
  })
  const utterance='How about open the YouTube in my Chrome browser? I have an active tab for YouTube. And search Hillsong Worship.'
  const youtube='https://www.youtube.com/'
  function browserFixture(destination=youtube,tabStripHidden=false){
    const {services,desktop}=setup()
    let front=false,selected='start',url='https://example.org/'
    const settings={...defaultSettings,computerUse:{...defaultSettings.computerUse,approvalMode:'full-access',input:true,reuseBrowserWindows:true},
      automationPermissions:{...defaultSettings.automationPermissions,browserInteraction:true,browserAccess:true,desktopApplicationControl:true}}
    const browser=vi.fn(async(_owner:string,_target:unknown,_speech:string,args:{action:string;query?:string;operation?:string;url?:string})=>{
      if(args.action==='select'){selected='music';url=destination}
      if(args.action==='window')url=args.url!
      if(args.action==='inspect')return {ok:true,data:{controls:[{label:'Search',searchField:true,enabled:true}]}}
      return {ok:true,verified:true}
    })
    Object.assign(services,{browser,settings:()=>settings,foreground:async()=>front?'chrome':'calculator',
      desktop:{runningApplications:async()=>[{app:'com.google.Chrome',name:'Google Chrome',active:front}]},
      authorization:new VoiceComputerAuthorization(()=>({mode:'full-access',trusted:true,timeoutMinutes:10,autoShare:['structured']}),vi.fn(async()=>undefined)),
      workspace:async(app:string,op:{operation:string})=>{
        expect(app).toBe('chrome')
        if(op.operation==='activate')front=true
        return {running:true,pid:80,foreground:front?80:17,focused:front,windows:[{id:'browser',captureId:'capture',focused:true,hidden:false,minimized:false,maximized:false,
          address:url,tabs:tabStripHidden && !front?[]:[{id:'start',title:'Other',selected:selected==='start'},
            ...(tabStripHidden?[]:[{id:'music',title:'Home - YouTube',selected:selected==='music'}])]}]}
      },
    })
    const run=(args:Record<string,unknown>,speech=utterance)=>desktop.execute('voice','account',{name:'browser_control',arguments:args,callId:'browser',turn:'speech',utterance:speech},new AbortController().signal,()=>true)
    return {run,browser}
  }
  it('activates the named browser, reuses its observed YouTube tab and enters the verified topic',async()=>{
    const f=browserFixture()
    await expect(f.run({action:'window',operation:'navigate',url:'https://youtube.com/'})).resolves.toMatchObject({verification:'verified'})
    await expect(f.run({action:'submit-search',text:'Hillsong Worship'},'Yeah, I just did bring Chrome in the front. Try again.')).resolves.toMatchObject({verification:'verified'})
    expect(f.browser.mock.calls.map(c=>c[3].action)).toEqual(['select','inspect','type','submit-search'])
  })
  it('does not read or type into a tab whose title matches but whose actual site differs',async()=>{
    const f=browserFixture('https://example.org/')
    await expect(f.run({action:'submit-search',text:'Hillsong Worship'})).rejects.toThrow('another site')
    expect(f.browser.mock.calls.map(c=>c[3].action)).toEqual(['select'])
  })
  it('restores a background browser with no exposed tab strip and opens the named site in its existing window',async()=>{
    const f=browserFixture(youtube,true)
    const speech='Let me just switch it in Chrome, so open YouTube and search Handsome Worship.'
    await expect(f.run({action:'window',operation:'navigate'},speech)).resolves.toMatchObject({verification:'verified'})
    expect(f.browser.mock.calls.map(c=>c[3])).toEqual([{action:'window',operation:'navigate',browser:'chrome',url:youtube}])
    const mismatch=await f.run({action:'submit-search',text:'Hillsong Worship'},speech)
    expect(mismatch).toMatchObject({finishVoiceTurn:true,verification:'failed'})
    expect(JSON.parse(mismatch.output).heard).toBe('Handsome Worship')
    expect(f.browser).toHaveBeenCalledTimes(1)
  })
})
describe('Realtime fallback window selection',()=>{
  it('binds the selected window and independently chosen scopes before reading controls',async()=>{
    const {inspectWindow,services,inspect,prompt,authorization}=setup()
    const result=await inspectWindow()
    expect(JSON.parse(result.output)).toMatchObject({application:'Calculator',window:'document'})
    expect(services.selectWindow).toHaveBeenCalledOnce()
    expect(prompt).toHaveBeenCalledOnce()
    expect(inspect).toHaveBeenCalledOnce()
    expect(authorization.status()[0].scopes).toEqual(['structured'])
  })
  it('discards the selection and leaves the grant empty when the document changes during the dialog',async()=>{
    const {inspectWindow,inspect,authorization}=setup(true)
    await expect(inspectWindow()).rejects.toThrow('window changed')
    expect(inspect).not.toHaveBeenCalled()
    expect(authorization.status()).toEqual([])
  })
  it('finds and verifies an observed accessible target in the same guidance call',async()=>{
    const {guide,begin,finish,bounds}=setup()
    expect(JSON.parse((await guide()).output)).toMatchObject({ok:true,label:'Address and search bar'})
    expect(begin).toHaveBeenCalledWith({label:'Address and search bar',bounds,nativePixels:true,shape:'arrow'},expect.any(AbortSignal))
    expect(finish).toHaveBeenCalledWith(true)
  })
  it('restores the original PID and window after a consent prompt takes focus',async()=>{
    const {inspectWindow,services,inspect}=setup(false,true)
    expect(JSON.parse((await inspectWindow()).output).window).toBe('document')
    expect(services.foreground).toHaveBeenCalledTimes(1)
    expect(services.selectWindow).not.toHaveBeenCalled()
    expect(inspect).toHaveBeenCalledOnce()
  })
  it('points at distinct real bounds across follow-ups, rejects exhaustion, and forgets targets on session end',async()=>{
    const {desktop,elements,bounds,begin,finish}=setup(false,true)
    const first={label:'Export options',role:'AXButton',enabled:true,bounds}
    const second={...first,label:'Filter',bounds:{...bounds,x:400}}
    elements.push(first,{...first},second)
    const point=async(utterance:string,args:Record<string,unknown>,turn:string)=>JSON.parse((await desktop.execute('voice','account',
      {name:'guide_user',arguments:{...args,shape:'arrow'},callId:turn,turn,utterance},new AbortController().signal,()=>true)).output)
    expect(await point('Point to a button',{role:'button'},'first')).toMatchObject({ok:true,label:first.label})
    // The model reused its previous label. The actual spoken request still selects another target.
    expect(await point('Point another',{label:first.label},'second')).toMatchObject({ok:true,label:second.label})
    await expect(point('Isa pa',{another:true},'third')).rejects.toThrow('No other')
    expect(begin.mock.calls.map(args=>(args as unknown as [{bounds:unknown}])[0].bounds)).toEqual([first.bounds,second.bounds])
    expect(finish.mock.calls).toEqual([[true],[true]])
    desktop.end('voice')
    expect(await point('Point to another button',{role:'button',another:true},'new-session')).toMatchObject({ok:true,label:first.label})
  })
  it('keeps the chooser closed in preauthorized mode when the intended window cannot be identified',async()=>{
    const {inspectWindow,services}=setup()
    services.settings=()=>({...defaultSettings,computerUse:{...defaultSettings.computerUse,approvalMode:'full-access',realtimeAutoShare:['structured','snapshot']}})
    await expect(inspectWindow()).rejects.toThrow('Bring the intended application window to the front')
    expect(services.selectWindow).not.toHaveBeenCalled()
  })
})

describe('Realtime background app follow-ups',()=>{
  it('inspects the named and remembered message window while a different app stays in front',async()=>{
    const {desktop,services}=setup()
    const covered=vi.fn(async()=>({verified:true,application:'Microsoft Teams'}))
    Object.assign(services,{covered,settings:()=>({...defaultSettings,computerUse:{...defaultSettings.computerUse,backgroundControl:true},
      liveVoice:{...defaultSettings.liveVoice,realtime:{...defaultSettings.liveVoice.realtime,screen:true}}})})
    const inspect=(utterance:string)=>desktop.execute('voice','account',{name:'inspect_window',arguments:{},callId:'call',turn:'turn',utterance},new AbortController().signal,()=>true)
    await inspect('I brought Microsoft Teams to my current window, can you check what unread messages?')
    await inspect('Can you check that unread chat again?')
    expect(covered.mock.calls).toHaveLength(2)
    expect(covered).toHaveBeenLastCalledWith('voice',expect.objectContaining({app:'teams',operation:'inspect'}),expect.any(String),expect.anything(),expect.any(Function))
    expect(services.foreground).not.toHaveBeenCalled()
    await desktop.execute('voice','account',{name:'athena_navigate',arguments:{page:'calendar'},callId:'calendar',turn:'next',
      utterance:'Can you check on my calendar in Microsoft Teams if I have meetings?'},new AbortController().signal,()=>true)
    expect(covered).toHaveBeenLastCalledWith('voice',expect.objectContaining({app:'teams',operation:'inspect'}),expect.any(String),expect.anything(),expect.any(Function))
  })
})
