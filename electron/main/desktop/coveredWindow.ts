import { confirmsPendingAction, excludesDesktopAction, sensitiveComputerControl } from '../../../shared/desktopIntent'
import { keypadExpression, type KeypadExpression } from '../../../shared/realtimeVoice'
import { z } from 'zod'
import { APPLICATIONS, calculatorInputRequested, desktopRectSchema, routineCalculatorKey, type AppIdentifier } from '../../../shared/desktopActions'
import { realtimeTools } from '../../../shared/realtimeVoice'
import { calculatorRequest } from '../../../shared/calculatorRequest'
import { ChatError } from '../ai/AIProvider'
import { chooseWindow, workspaceStateSchema, type WorkspaceRequest } from './desktopContext'
import type { AutomationPreview } from './automationPreview'
import type { VoiceComputerScope } from './voiceComputerAuthorization'
import type { VoiceComputerTarget } from './voiceComputerAuthorization'
import type { InstalledApplication } from './installedApplications'
import type { ScreenImage } from '../screenCapture/screenCapturePlatform'

export const coveredResult=z.object({ok:z.boolean(),verified:z.boolean(),inputIssued:z.boolean(),message:z.string(),applicationBadge:z.string().max(160).optional(),
  elements:z.array(z.object({ref:z.string(),role:z.string(),label:z.string(),enabled:z.boolean(),value:z.string().optional(),bounds:desktopRectSchema.optional(),actions:z.array(z.string()).optional()}))})
export type CoveredPin={pid:number;window:string;capture:string;foreground:number;element?:string;includeBadge?:boolean}
export type CoveredInput=z.infer<typeof realtimeTools.target_window.schema>
export type CoveredAuthorize=(target:VoiceComputerTarget,scopes:VoiceComputerScope[],revalidate:()=>Promise<boolean>)=>Promise<void>
type View=z.infer<typeof coveredResult>
export type CoveredApplication=AppIdentifier|InstalledApplication
type Services={workspace:(app:CoveredApplication,input:WorkspaceRequest,signal:AbortSignal)=>Promise<unknown>
  resolveInstalled?:(name:string,signal:AbortSignal)=>Promise<InstalledApplication>
  allowed:(app:CoveredApplication,input:boolean)=>boolean;preview:AutomationPreview
  canCapture?:()=>boolean
  routineNavigation?:()=>boolean
  snapshot:(pin:CoveredPin,signal:AbortSignal)=>Promise<ScreenImage>
  launch:(app:CoveredApplication,signal:AbortSignal)=>Promise<void>
  call:(app:CoveredApplication,input:CoveredInput,pin:CoveredPin,signal:AbortSignal)=>Promise<View>
  confirm:(detail:string,signal:AbortSignal)=>Promise<boolean>}

// Calculator rounds its accessible display to fit the current window. Compare at
// the precision it actually exposed, retaining exact checks for ordinary integers.
function matchesCalculatorDisplay(display: string, expected: number) {
  const normalized = display.trim().replace('−', '-')
  const parts = /^[-+]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i.exec(normalized)
  if (!parts || !Number.isFinite(expected)) return false
  const observed = Number(normalized.replaceAll(',', ''))
  if (!Number.isFinite(observed)) return false
  if (observed === expected) return true
  const roundingError = Math.abs(expected) * Number.EPSILON
  if (!parts[1] && !parts[2]) return Math.abs(observed - expected) <= Math.min(0.25, roundingError)
  const unit = 10 ** (Number(parts[2] ?? 0) - (parts[1]?.length ?? 0))
  return Number.isFinite(unit) && Math.abs(observed - expected) <= unit / 2 + roundingError
}

function observedControls(view:View){
  return view.elements.map(({ref,label,role,enabled,value,actions})=>({controlId:ref,label,role,enabled,actions,
    value:value?.replace(/[\u200e\u200f]/g,'').slice(0,300)}))
}
export class CoveredWindowActions{
  private calculating=false
  private inputLocks=new Set<string>()
  private previous=new Map<string,{app:string;key:string;elements:View['elements'];uncertain?:string}>()
  constructor(private s:Services){}
  forget(owner?:string){if(owner)this.previous.delete(owner);else this.previous.clear()}
  continuesCalculation(owner:string){return this.previous.get(owner)?.app==='calculator'}
  async calculate(owner:string,speech:string,signal:AbortSignal,authorize:CoveredAuthorize,stop:()=>void,expression?:KeypadExpression){
    if(!speech.trim() || excludesDesktopAction(speech) || confirmsPendingAction(speech) || /\b(?:Excel|spreadsheet|Sheets|Python|Terminal)\b/i.test(speech))throw new ChatError('Which calculation would you like me to do in Calculator?')
    const math=calculatorRequest(speech,this.continuesCalculation(owner))??(expression && keypadExpression.parse(expression))
    if(!math)throw new ChatError('I could not identify the operation and both numbers in that request.')
    if(this.calculating)throw new ChatError('Calculator is already processing another expression.')
    this.calculating=true
    try{
      const input=(operation:'inspect'|'press',label?:string)=>this.run(owner,{app:'calculator',operation,label},speech,signal,authorize,stop,true)
      let state=await input('inspect')
      const read=()=>state.controls?.filter(c=>c.role==='AXStaticText' && c.value).map(c=>c.value!)??[]
      const keys:string[]=[]
      if(read().length!==1 || read()[0]!=='0')keys.push('All Clear')
      if(math.left!=='0')keys.push(...math.left.replace(/^0(?=\.)/,''))
      keys.push(math.key,...math.right,'Equals')
      for(const key of keys){
        const label=key==='.'?'Point':key
        state=await input('press',label)
        if(!state.verified)throw new ChatError(state.message??'Calculator could not verify its last key.')
      }
      const values=read()
      if(!values.length)throw new ChatError('Calculator did not expose a readable result.')
      const display=values.at(-1)!,left=Number(math.left),right=Number(math.right)
      const expected=math.key==='Add'?left+right:math.key==='Subtract'?left-right:math.key==='Multiply'?left*right:left/right
      if(!Number.isFinite(expected))
        throw new ChatError('Calculator displays '+display+'. The requested calculation has no finite result.')
      if(!matchesCalculatorDisplay(display,expected))
        throw new ChatError('The observed Calculator display does not match the requested expression. No additional key was pressed.')
      return {ok:true,verified:true,inputIssued:true,display,expression:values.length>1?values.at(-2):undefined,background:state.background,
        message:'Calculator displays '+display+'.'}
    }finally{this.calculating=false}
  }
  async resolve(name:string,signal:AbortSignal):Promise<CoveredApplication>{
    const term=name.trim().toLocaleLowerCase()
    const id=(Object.keys(APPLICATIONS) as AppIdentifier[]).find(id=>id===term || APPLICATIONS[id].name.toLocaleLowerCase()===term || id==='vscode' && term==='vs code')
    if(id)return id
    if(this.s.resolveInstalled)return this.s.resolveInstalled(name,signal)
    throw new ChatError('That application is unavailable for window control.')
  }
  async run(owner:string,raw:unknown,speech:string,signal:AbortSignal,authorize:CoveredAuthorize,stop:()=>void,resolvedCalculator=false){
    const cmd=realtimeTools.target_window.schema.parse(raw),application=await this.resolve(cmd.app,signal)
    const app=typeof application==='string'?application:application.key
    const name=typeof application==='string'?APPLICATIONS[application].name:application.name
    const mutating=!['inspect','observe'].includes(cmd.operation),prior=this.previous.get(owner)
    const words=(t:string)=>t.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
    const named=[app,name,...(app==='vscode'?['VS Code']:app==='textedit'?['Text Edit']:[])].some(n=>(' '+words(speech)+' ').includes(' '+words(n)+' '))
    if(!speech.trim() || excludesDesktopAction(speech) || confirmsPendingAction(speech))throw new ChatError('Which window action would you like?')
    if(['chrome','edge','safari','firefox','terminal'].includes(app) || typeof application!=='string' && /(?:terminal|iterm|console|passwords|keychain access|script editor)/i.test(name))
      throw new ChatError('This application requires its dedicated control and permissions.')
    const conflicting=(Object.keys(APPLICATIONS) as AppIdentifier[]).some(id=>id!==app &&
      (' '+words(speech)+' ').includes(' '+words(APPLICATIONS[id].name)+' '))
    if(conflicting && !named)throw new ChatError('Which of those applications should I use?')
    // Realtime resolves the app from audio and conversation. Local authority
    // comes from the verified installation, process, window and scoped grant.
    const intended=named || !mutating || prior?.app===app || resolvedCalculator
    const guard=()=>{signal.throwIfAborted();if(!this.s.allowed(application,mutating))throw new ChatError('Background window access is disabled for this application.')}
    const labelRequested=!!cmd.label && !!words(cmd.label) && (' '+words(speech)+' ').includes(' '+words(cmd.label)+' ')
    const local=async(open=false,pinned?:string)=>{
      guard()
      const observe=async()=>workspaceStateSchema.parse(await this.s.workspace(application,{operation:'observe',details:true},signal))
      let state=await observe()
      if(prior?.app===app && state.running && !state.windows.length){
        for(let attempt=0;attempt<4 && !state.windows.length;attempt++){
          await new Promise(resolve=>setTimeout(resolve,100));guard();state=await observe()
        }
      }
      if((!state.running || !state.windows.length) && open && intended){
        if(app==='vscode')throw new ChatError('Opening the first VS Code window can take focus. I can use an existing VS Code window in the background or open it in front with your permission.')
        if(!this.s.allowed(application,true))throw new ChatError('Background application launch is disabled.')
        const front=state.foreground
        await this.s.launch(application,signal)
        for(let i=0;i<12;i++){
          guard();state=await observe()
          if(front && state.foreground!==front)throw new ChatError('The application changed foreground during launch. No control input was sent.')
          if(state.windows.some(w=>!w.hidden && !w.minimized))break
          await new Promise(resolve=>setTimeout(resolve,100))
        }
      }
      const windows=state.windows.filter(w=>!w.hidden && !w.minimized)
      const focused=windows.find(w=>w.focused)
      const previous=windows.find(w=>prior?.key===JSON.stringify([app,state.pid,w.id]))
      const explicitlyNamedNewControl=labelRequested && !prior?.elements.some(e=>words(e.label)===words(cmd.label!))
      const win=pinned
        ? state.focused && focused ? focused : windows.find(w=>w.id===pinned)
        : (state.focused || explicitlyNamedNewControl ? focused : previous)??focused??chooseWindow({...state,windows})
      if(!win || !state.running || !state.foreground)throw new ChatError(name+' has no accessible, non-minimized window available after checking its background windows.')
      const pin={pid:state.pid,window:win.id,capture:win.captureId??'',foreground:state.foreground}
      return {state,win,pin,key:JSON.stringify([app,pin.pid,pin.window])}
    }
    const target=await local(!mutating)
    const newWindow=prior?.app===app && prior.key!==target.key
    const refreshOnly=!!(mutating && newWindow && (!labelRequested || prior?.uncertain))
    if(newWindow && labelRequested)delete cmd.controlId
    const matchesTarget=(fresh:typeof target)=>fresh.key===target.key && (!target.pin.capture || fresh.pin.capture===target.pin.capture)
    const revalidate=async()=>{const fresh=await local(false,target.win.id);return matchesTarget(fresh) && fresh.state.foreground===target.pin.foreground}
    // A native consent sheet belongs to Athena. After that sheet, adopt its
    // foreground PID only if the same app window is still selected. The
    // native helper verifies this baseline and the control before dispatch.
    const afterConsent=async()=>{
      const fresh=await local(false,target.win.id)
      if(!matchesTarget(fresh))return false
      if(fresh.state.foreground!==target.pin.foreground &&
          fresh.state.foreground!==process.pid && !(target.pin.foreground===process.pid && fresh.state.foreground===target.state.foreground))return false
      target.pin.foreground=fresh.state.foreground
      return true
    }
    const arithmetic=app==='calculator' && (resolvedCalculator || !!calculatorRequest(speech,prior?.app==='calculator'))
    const scopes:VoiceComputerScope[]=refreshOnly?['structured']:cmd.operation==='observe'?['snapshot']:mutating || arithmetic || app==='calculator' && calculatorInputRequested(speech,false)?['structured','control']:['structured']
    const identity=typeof application==='string'?{app:application}:{app:`installed:${application.key}` as const,applicationName:name}
    await authorize({...identity,pid:target.pin.pid,window:target.win.id},scopes,afterConsent)
    if(!await afterConsent())throw new ChatError('The target or foreground changed during authorization.')
    const key=target.key
    let entry=prior?.key===key?prior:undefined
    if(target.pin.capture)this.s.preview.target({pid:target.pin.pid,captureId:target.pin.capture,application:name,...(typeof application==='string'?{}:{installed:{key:application.key,legacyKey:application.legacyKey}}),title:target.win.uniqueWindowTitle,
      bounds:target.win.bounds,background:!target.state.focused},mutating?cmd.operation+' · '+(cmd.label??name):'Inspecting '+name,stop)
    else this.s.preview.hide()
    if(cmd.operation==='observe'){
      if(!target.pin.capture)throw new ChatError('This window exposes accessibility controls, but macOS has no unique image for it.')
      const image=await this.s.snapshot(target.pin,signal)
      if(!await revalidate())throw new ChatError('The target changed during capture.')
      return {ok:true,verified:true,application:name,background:!target.state.focused,window:target.win.id,capturedAt:image.capturedAt,image:image.dataURL}
    }
    const checkBadge=cmd.operation==='inspect' && (cmd.includeBadge===true || /\b(?:messages?|unread|notifications?|mensahe)\b/i.test(speech))
    const ready=await this.s.call(application,{app,operation:'inspect'},{...target.pin,includeBadge:checkBadge},signal)
    if(!await revalidate())throw new ChatError('The selected window changed during inspection.')
    let result=ready
    if(refreshOnly){
      this.previous.set(owner,{app,key,elements:ready.elements})
      return {ok:false,verified:false,inputIssued:false,application:name,window:target.win.id,background:!target.state.focused,
        message:'The app opened a different window. This is its fresh control list. Select the control for the user’s pending request if it is unambiguous.',
        controls:observedControls(ready)}
    }
    if(mutating){
      const needsFreshBinding=!entry && labelRequested && !cmd.controlId
      if(needsFreshBinding){
        // The speaker named a control in the app’s newly opened window.
        // Bind the fresh inventory, then require the same unique AX item in
        // an independent inspection before proposing any input.
        entry={app,key,elements:ready.elements}
        this.previous.set(owner,entry)
      }
      if((!cmd.label && !cmd.controlId) || !entry)throw new ChatError('Inspect this application’s current window and select a control from the result.')

      const which=(items:View['elements'])=>items.filter(e=>e.enabled && (!cmd.controlId || cmd.controlId===e.ref) && (!cmd.label || e.label.toLocaleLowerCase()===cmd.label.toLocaleLowerCase()) &&
        (app!=='finder' || cmd.operation!=='select' || ['AXRow','AXCell','AXImage'].includes(e.role)))
      const observed=needsFreshBinding?await this.s.call(application,{app,operation:'inspect'},target.pin,signal):ready
      const old=which(entry.elements),fresh=which(observed.elements)
      if(old.length!==1 || fresh.length!==1 || fresh[0].ref!==old[0].ref || fresh[0].role!==old[0].role || fresh[0].label!==old[0].label){
        if(entry.uncertain)throw new ChatError('The previous input is unverified. Inspect its result before continuing.')
        this.previous.set(owner,{app,key,elements:observed.elements})
        throw new ChatError('The named control changed or has several matches. Inspect the window again.')
      }
      cmd.label=fresh[0].label
      const stamp=JSON.stringify([cmd.operation,fresh[0].ref,cmd.text??''])
      if(entry.uncertain===stamp)throw new ChatError('This input may already have been issued. Verify the target before repeating it.')
      const routine=app==='calculator' && cmd.operation==='press' && (routineCalculatorKey(speech,cmd.label,calculatorInputRequested(speech,true)) || arithmetic && /^(?:\d|Point|All Clear|Clear|Add|Subtract|Multiply|Divide|Equals)$/.test(cmd.label))
      if(cmd.operation==='text' && (!cmd.text || !speech.includes(cmd.text)))throw new ChatError('The text must match the words dictated for the target field.')
      // Full Access already authorizes navigation on this pinned window. A
      // modal over a chat-row press can move focus before the action runs.
      const rowNavigation=this.s.routineNavigation?.() && !sensitiveComputerControl.test(cmd.label) && ['AXRow','AXTab','AXListBoxOption'].includes(fresh[0].role) &&
        (cmd.operation==='select' || cmd.operation==='press' && fresh[0].actions?.includes('press'))
      const simpleSelection=app==='finder' && cmd.operation==='select' && words(speech).includes(words(cmd.label)) && /\b(?:select|highlight|choose)\b/i.test(speech) ||
        cmd.operation.startsWith('scroll-') && /\b(?:scroll|page)\b/i.test(speech)
      target.pin.capture && this.s.preview.mark(fresh[0].bounds,cmd.operation+' · '+cmd.label,cmd.operation==='press','planned')
      const ordinaryControl=this.s.routineNavigation?.() && !sensitiveComputerControl.test(cmd.label) &&
        (['AXButton','AXTab','AXRow','AXRadioButton','AXCheckBox','AXMenuItem','AXDisclosureTriangle','AXListBoxOption'].includes(fresh[0].role) || cmd.operation.startsWith('scroll-'))
      const needsConfirmation=!routine && !simpleSelection && !rowNavigation && !ordinaryControl
      if(needsConfirmation && !await this.s.confirm('Allow '+cmd.operation+' on “'+cmd.label+'” in '+name+'?',signal))throw new ChatError('Background action declined.')
      if(!await (needsConfirmation?afterConsent():revalidate()))throw new ChatError('The foreground or selected window changed before input. Inspect the current state before continuing.')
      if(this.inputLocks.has(key))throw new ChatError('Another action is in progress in this window.')
      this.inputLocks.add(key)
      const feedback=!target.pin.capture?undefined: this.s.preview.mark(fresh[0].bounds,cmd.operation+' · '+cmd.label,cmd.operation==='press')
      entry.uncertain=stamp
      try{
        result=await this.s.call(application,cmd,{...target.pin,element:fresh[0].ref},signal)
        if(!await revalidate().catch(()=>false)){
          feedback?.(false)
          if(!result.inputIssued)throw new ChatError('The target changed before input. Inspect the current application window.')
          // Controls that open a dialog can legitimately destroy their own
          // window. Read the successor under its own grant, without replaying
          // the press or assuming that the user's final objective succeeded.
          const sent={ok:false,verified:false,inputIssued:true,application:name,window:target.win.id}
          try{
            const next=await local()
            const valid=async()=>{const now=await local();return now.key===next.key && now.pin.foreground===next.pin.foreground}
            await authorize({...identity,pid:next.pin.pid,window:next.win.id},['structured'],valid)
            if(!await valid())throw new ChatError('The next window changed.')
            const view=await this.s.call(application,{app,operation:'inspect'},next.pin,signal)
            if(!view.verified || !await valid())throw new ChatError('The new view could not be verified.')
            this.previous.set(owner,{app,key:next.key,elements:view.elements,uncertain:stamp})
            return {...sent,window:next.win.id,windowTitle:next.win.uniqueWindowTitle,background:!next.state.focused,
              observationVerified:true,controls:observedControls(view),
              message:'Input was sent once. This is the verified resulting view. Use its controls to determine the outcome and continue the requested task without repeating that input.'}
          }catch{
            signal.throwIfAborted()
            return {...sent,message:'Input was sent once. The resulting window could not be inspected. Its outcome is unverified.'}
          }
        }
        if(result.verified || !result.inputIssued)entry.uncertain=undefined
        feedback?.(result.verified)
      }catch(e){feedback?.(false);throw e}finally{this.inputLocks.delete(key)}
    }
    this.previous.set(owner,{app,key,elements:result.elements,uncertain:entry?.uncertain})
    const controls=observedControls(result)
    let image:string|undefined,visualLimit:string|undefined
    const shellOnly=controls.every(c=>['AXWindow','AXGroup','AXScrollArea','AXStaticText'].includes(c.role)) && controls.length<=12
    if(target.pin.capture && checkBadge && shellOnly && !result.applicationBadge && this.s.canCapture?.()){
      try{
        await authorize({...identity,pid:target.pin.pid,window:target.win.id},['snapshot'],revalidate)
        if(!await revalidate())throw new ChatError('The selected window changed before capture.')
        const snapshot=await this.s.snapshot(target.pin,signal)
        if(!await revalidate())throw new ChatError('The selected window changed during capture.')
        image=snapshot.dataURL
      }catch(error){
        signal.throwIfAborted()
        if(!await revalidate())throw new ChatError('The selected window is no longer available.')
        visualLimit=error instanceof ChatError?error.userMessage:'No fresh window image was available.'
      }
    }
    return {ok:result.ok,verified:result.verified,application:name,window:target.win.id,background:!target.state.focused,image,visualLimit,
      foregroundPreserved:true,inputIssued:result.inputIssued,applicationBadge:result.applicationBadge,
      message:checkBadge && !result.applicationBadge?result.message+' No app notification badge was exposed. Only report unread status if the window itself shows evidence.':result.message,controls}
  }
}
