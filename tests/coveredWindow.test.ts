import { describe,expect,it,vi } from 'vitest'
import { calculatorRequest } from '../shared/calculatorRequest'
import { CoveredWindowActions,type CoveredAuthorize,type CoveredInput } from '../electron/main/desktop/coveredWindow'
import type { AutomationPreview } from '../electron/main/desktop/automationPreview'
import { DesktopTaskPause } from '../electron/main/voice/desktopTaskPause'

describe('pause between native actions',()=>{
  it.each(['resume','cancel'] as const)('holds later input until %s',async action=>{
    const gate=new DesktopTaskPause(),stop=new AbortController(),second=vi.fn()
    let submitted!:()=>void,finishFirst!:()=>void
    const started=new Promise<void>(resolve=>{submitted=resolve})
    const first=new Promise<void>(resolve=>{finishFirst=resolve})
    const task=gate.run(stop.signal,async next=>{submitted();await first;await next();second()})
    await started;expect(gate.set(true)).toBe(true)
    finishFirst();await new Promise(resolve=>setTimeout(resolve,0));expect(second).not.toHaveBeenCalled()
    if(action==='cancel'){
      stop.abort();await expect(task).rejects.toThrow();expect(second).not.toHaveBeenCalled()
    }else{
      expect(gate.set(false)).toBe(true);await task;expect(second).toHaveBeenCalledOnce()
    }
    expect(gate.set(false)).toBe(false)
  })
})

describe('window-bound keypad',()=>{
  it.each([
    ['No, what I mean is open Calculator and calculate 3 plus 5 for me.',false,'3','Add','5'],
    ['How about forty-five times forty-seven?',true,'45','Multiply','47'],
    ['Could Calculator do 3.5 divided by 2?',false,'3.5','Divide','2'],
    ['I said 1,088 times 343.',true,'1088','Multiply','343'],
    ['Okay, help out calculate 789 divided 31.',false,'789','Divide','31'],
    ['Okay, calculate 789 divided 53.',true,'789','Divide','53'],
    ['Calculator, 1,000 plus 5.',false,'1000','Add','5'],
  ] as const)('recognizes the requested expression in %s',(text,continuing,left,key,right)=>{
    expect(calculatorRequest(text,continuing)).toEqual({left,key,right})
  })
  it.each(['Do not use Calculator for 3 plus 5.','Calculator, minus three plus five.','Calculator, three plus five point six.','Calculator, 1,00 plus 5.','Calculate 3 plus 5 in Excel.','Use Calculator for 3 + 5 * 2.','What if I used Calculator for 3 plus 5?'])('leaves an unconsumed or hypothetical expression untouched: %s',text=>{
    expect(calculatorRequest(text)).toBeUndefined()
  })
  const setup=(resultDisplay='8')=>{
    const window={id:'w',captureId:'window:7:0',focused:true,minimized:false,hidden:false,maximized:false}
    const state={running:true,focused:false,pid:21,foreground:49,windows:[window]}
    let value='0'
    const keys=['All Clear','7','8','9','3','5','Add','Divide','Equals']
    const elements=()=>[...keys.map(label=>({ref:label,role:'AXButton',label,enabled:true})),{ref:'display',role:'AXStaticText',label:'text',enabled:true,value}]
    const call=vi.fn(async(_app:unknown,input:CoveredInput)=>{
      if(input.label)value=({'3':'3',Add:'3+','5':'3+5',Equals:resultDisplay,'All Clear':'0'} as Record<string,string>)[input.label]??input.label
      return {ok:true,verified:true,inputIssued:input.operation==='press',elements:elements(),message:'Observed.'}
    })
    const authorize:CoveredAuthorize=vi.fn(async(_target,_scopes,verify)=>{expect(await verify()).toBe(true)})
    const api=new CoveredWindowActions({workspace:async()=>state,allowed:()=>true,launch:vi.fn(),confirm:vi.fn(async()=>false),
      snapshot:vi.fn(),call,preview:{target:vi.fn(),mark:vi.fn()} as unknown as AutomationPreview})
    return {api,call,state,authorize}
  }
  it('uses observed buttons, keeps the selected window and reads the actual result',async()=>{
    const {api,call,authorize}=setup(),signal=new AbortController().signal
    const result=await api.calculate('voice','No, what I mean is open Calculator and calculate 3 plus 5 for me.',signal,authorize,vi.fn())
    expect(result).toMatchObject({display:'8',background:true})
    expect(call.mock.calls.filter(([,v])=>v.operation==='press').map(([,v])=>v.label)).toEqual(['3','Add','5','Equals'])
    expect(authorize).toHaveBeenCalledWith({app:'calculator',pid:21,window:'w'},['structured','control'],expect.any(Function))
  })
  it('uses the bounded Realtime expression with the original Filipino speech and scoped consent',async()=>{
    const {api,call,authorize}=setup()
    const result=await api.calculate('voice','Paki-add ng tatlo at lima sa Calculator habang nagtatrabaho ako.',
      new AbortController().signal,authorize,vi.fn(),{left:'3',key:'Add',right:'5'})
    expect(result).toMatchObject({display:'8',background:true})
    expect(call.mock.calls.filter(([,input])=>input.operation==='press').map(([,input])=>input.label)).toEqual(['3','Add','5','Equals'])
    expect(authorize).toHaveBeenCalledWith({app:'calculator',pid:21,window:'w'},['structured','control'],expect.any(Function))
  })
  it('withholds input when the foreground changes during consent',async()=>{
    const {api,state,call}=setup()
    await expect(api.calculate('voice','3 + 5 in Calculator',new AbortController().signal,async()=>{state.foreground=50},vi.fn())).rejects.toThrow(/changed/)
    expect(call.mock.calls.filter(([,v])=>v.operation==='press')).toHaveLength(0)
  })
  it.each([['14.88679245',true],['14.88679246',false],['14',false],['Error',false]] as const)(
    'checks a real rounded Calculator display of %s against 789 divided 53',async(display,valid)=>{
      const {api,authorize}=setup(display)
      const result=api.calculate('voice','Okay, calculate 789 divided 53.',new AbortController().signal,authorize,vi.fn())
      if(valid)await expect(result).resolves.toMatchObject({display,verified:true})
      else await expect(result).rejects.toThrow(/display does not match/)
    })
  it('reports VS Code cold-launch activation before opening a window',async()=>{
    const launch=vi.fn(),authorize=vi.fn()
    const api=new CoveredWindowActions({workspace:async()=>({running:false,focused:false,pid:0,foreground:9,windows:[]}),
      allowed:()=>true,launch,confirm:vi.fn(),snapshot:vi.fn(),call:vi.fn(),preview:{} as AutomationPreview})
    await expect(api.run('voice',{app:'vscode',operation:'inspect'},'Open VS Code while I keep working.',
      new AbortController().signal,authorize,vi.fn())).rejects.toThrow(/can take focus/)
    expect(launch).not.toHaveBeenCalled();expect(authorize).not.toHaveBeenCalled()
  })
})

describe('background windows across applications',()=>{
  const installed={name:'Example Reader',key:'readerKey',legacyKey:'legacyReader',path:'/Applications/Example Reader.app',executable:'/Applications/Example Reader.app/Contents/MacOS/Reader',bundleId:'local.example.reader'}
  function workspace(){
    let allowed=true,win='w'
    const controls=['first','second'].map(ref=>({ref,role:'AXButton',label:'Chat',enabled:true}))
    const call=vi.fn(async()=>({ok:true,verified:true,inputIssued:false,elements:controls,message:'Checked the window.'}))
    const api=new CoveredWindowActions({workspace:async()=>({running:true,focused:false,pid:21,foreground:60,
      windows:[{id:win,captureId:'window:5:0',focused:true,minimized:false,hidden:false,maximized:false}]}),
      resolveInstalled:async()=>installed,allowed:()=>allowed,confirm:vi.fn(async()=>true),launch:vi.fn(),call,
      snapshot:vi.fn(),preview:{target:vi.fn(),mark:vi.fn()} as unknown as AutomationPreview})
    const authorize:CoveredAuthorize=vi.fn(async(_target,_scopes,fresh)=>{expect(await fresh()).toBe(true)})
    const run=(app:string,operation:string,utterance:string,extra={})=>api.run('voice',{app,operation,...extra},utterance,new AbortController().signal,authorize,vi.fn())
    return {call,run,authorize,revoke:()=>{allowed=false},changeWindow:()=>{win='replacement'}}
  }
  it.each(['granted','denied','no capture surface'])('keeps structured inspection when visual access is %s',async mode=>{
    const authorize=vi.fn<CoveredAuthorize>(async(_target,scopes)=>{if(scopes.includes('snapshot') && mode==='denied')throw Error('declined')})
    const snapshot=vi.fn(async()=>({dataURL:'data:image/jpeg;base64,YQ==',width:1,height:1,capturedAt:Date.now(),display:{id:'target',name:'target',width:1,height:1}}))
    const api=new CoveredWindowActions({workspace:async()=>({running:true,focused:false,pid:21,foreground:60,
      windows:[{id:'w',captureId:mode==='no capture surface'?undefined:'window:5:0',focused:true,minimized:false,hidden:false,maximized:false}]}),
      allowed:()=>true,canCapture:()=>true,snapshot,confirm:vi.fn(),launch:vi.fn(),
      call:async()=>({ok:true,verified:true,message:'Window',inputIssued:false,elements:[]}),
      preview:{target:vi.fn(),hide:vi.fn()} as unknown as AutomationPreview})
    const result=await api.run('voice',{app:'teams',operation:'inspect'},'Any unread messages?',new AbortController().signal,authorize,vi.fn())
    expect(result.verified).toBe(true)
    expect(result.image).toBe(mode==='granted'?'data:image/jpeg;base64,YQ==':undefined)
    expect(snapshot).toHaveBeenCalledTimes(mode==='granted'?1:0)
    expect(authorize.mock.calls.map(call=>call[1])).toEqual(mode==='no capture surface'?[['structured']]:[['structured'],['snapshot']])
  })
  it.each([true,false])('respects Full Access %s for a freshly observed chat row',async fullAccess=>{
    const confirm=vi.fn(async()=>true),authorize=vi.fn()
    const api=new CoveredWindowActions({workspace:async()=>({running:true,focused:false,pid:21,foreground:60,
      windows:[{id:'w',captureId:'window:5:0',focused:true,minimized:false,hidden:false,maximized:false}]}),
      allowed:()=>true,routineNavigation:()=>fullAccess,snapshot:vi.fn(),confirm,launch:vi.fn(),
      call:async()=>({ok:true,verified:true,message:'Window',inputIssued:false,elements:[{ref:'row',role:'AXRow',label:'Chat',enabled:true,actions:['press']}]}),
      preview:{target:vi.fn(),mark:vi.fn()} as unknown as AutomationPreview})
    const run=(params:object)=>api.run('voice',{app:'teams',...params},'Please open that chat.',new AbortController().signal,authorize,vi.fn())
    await run({operation:'inspect'});await run({operation:'press',controlId:'row'})
    expect(confirm).toHaveBeenCalledTimes(fullAccess?0:1)
    expect(authorize).toHaveBeenCalledWith({app:'teams',pid:21,window:'w'},['structured','control'],expect.any(Function))
  })
  it('accepts a semantically identified Teams target when ASR wrote themes',async()=>{
    const f=workspace()
    const r=await f.run('Microsoft Teams','inspect','Okay, can you check on my themes if I do have a message?')
    expect(r).toMatchObject({verified:true,background:true,application:'Microsoft Teams'})
    expect(f.authorize).toHaveBeenCalledWith({app:'teams',pid:21,window:'w'},['structured'],expect.any(Function))
  })
  it('binds controls to the authorized installation and the inspected window',async()=>{
    const f=workspace()
    expect((await f.run('Example Reader','inspect','See what’s in my reader.')).controls?.map(e=>e.controlId)).toEqual(['first','second'])
    expect(f.authorize).toHaveBeenCalledWith({app:'installed:readerKey',applicationName:'Example Reader',pid:21,window:'w'},['structured'],expect.any(Function))
    await expect(f.run('Example Reader','press','Open the second chat.',{label:'Chat'})).rejects.toThrow(/several/)
    await expect(f.run('Example Reader','press','Open the second chat.',{controlId:'second'})).resolves.toMatchObject({verified:true})
    f.changeWindow()
    await expect(f.run('Example Reader','press','That second one.',{controlId:'second'})).resolves.toMatchObject({ok:false,inputIssued:false,window:'replacement'})
    f.revoke()
    await expect(f.run('Example Reader','inspect','Please check.')).rejects.toThrow(/disabled/)
  })
})

describe('a newly opened application window',()=>{
  it('selects the active lobby, rebinds a spoken button, and validates the input after Athena’s own consent sheet',async()=>{
    let lobby=false,foreground=18
    const signal=new AbortController().signal,authorize=vi.fn(),stop=vi.fn()
    const call=vi.fn(async(_app:unknown,input:CoveredInput,pin:{window:string;foreground:number})=>{
      if(input.operation==='press'){
        expect(pin).toMatchObject({window:'lobby',foreground:process.pid})
        expect(input.label).toBe('Join now')
      }
      return {ok:true,verified:true,message:'Local fixture.',inputIssued:input.operation==='press',
        elements:[{ref:pin.window,role:'AXButton',label:pin.window==='lobby'?'Join now':'Calendar',enabled:true}]}
    })
    const window=(id:string,focused:boolean)=>({id,focused,captureId:id==='lobby'?'window:3:0':'window:2:0',minimized:false,hidden:false,maximized:false})
    const api=new CoveredWindowActions({workspace:async()=>({running:true,focused:false,pid:21,foreground,
      windows:lobby?[window('calendar',false),window('lobby',true)]:[window('calendar',true)]}),call,allowed:()=>true,
      confirm:async()=>{foreground=process.pid;return true},launch:vi.fn(),snapshot:vi.fn(),
      preview:{target:vi.fn(),mark:vi.fn()} as unknown as AutomationPreview})
    await api.run('voice',{app:'teams',operation:'inspect'},'Look at my calendar.',signal,authorize,stop)
    lobby=true
    await expect(api.run('voice',{app:'teams',operation:'press',label:'Join now'},'Okay, I’m on the meeting lobby right now, so click the Join Now button.',signal,authorize,stop)).resolves.toMatchObject({verified:true,inputIssued:true,window:'lobby'})
    expect(call.mock.calls.filter(c=>c[1].operation==='press')).toHaveLength(1)
    expect(authorize).toHaveBeenCalledWith({app:'teams',pid:21,window:'lobby'},['structured','control'],expect.any(Function))
  })
})

it('inspects a successor window under its own grant after the opener closes, without another press',async()=>{
  let window='calendar'
  const authorize=vi.fn(),signal=new AbortController().signal
  const call=vi.fn(async(_app:unknown,input:CoveredInput)=>{
    if(input.operation==='press')window='lobby'
    return {ok:input.operation!=='press',verified:input.operation!=='press',message:'Local window',inputIssued:input.operation==='press',
      elements:[{ref:window,role:'AXButton',label:window==='lobby'?'Join now':'Open lobby',enabled:true}]}
  })
  const api=new CoveredWindowActions({call,workspace:async()=>({running:true,focused:false,pid:21,foreground:18,windows:[
    {id:window,focused:true,minimized:false,hidden:false,maximized:false,captureId:window==='lobby'?'window:3:0':'window:2:0'}]}),
    allowed:()=>true,confirm:async()=>true,launch:vi.fn(),snapshot:vi.fn(),preview:{target:vi.fn(),mark:vi.fn()} as unknown as AutomationPreview})
  await api.run('voice',{app:'teams',operation:'inspect'},'Check my calendar.',signal,authorize,vi.fn())
  const result=await api.run('voice',{app:'teams',operation:'press',label:'Open lobby'},'Open lobby please.',signal,authorize,vi.fn())
  expect(result).toMatchObject({inputIssued:true,verified:false,observationVerified:true,window:'lobby',controls:[{label:'Join now'}]})
  expect(authorize).toHaveBeenLastCalledWith({app:'teams',pid:21,window:'lobby'},['structured'],expect.any(Function))
  expect(call.mock.calls.filter(c=>c[1].operation==='press')).toHaveLength(1)
})
