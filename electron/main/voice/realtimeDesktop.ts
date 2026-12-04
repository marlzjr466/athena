import { agreesToSearch, confirmsPendingAction } from '../../../shared/desktopIntent'
import { createHash, randomUUID } from 'node:crypto'
import { calculatorRequest } from '../../../shared/calculatorRequest'
import { DesktopTaskPause } from './desktopTaskPause'
import { nativeImage, screen } from 'electron'
import { APPLICATIONS, appIdentifierSchema, calculatorInputRequested, routineCalculatorKey, type AccessibleElement, type AppIdentifier } from '../../../shared/desktopActions'
import { REALTIME_MODEL, realtimeTools, functionParameters } from '../../../shared/realtimeVoice'
import { realtimeBackgroundSearch, realtimeBrowserIntent, requestsBackgroundOnly, submitRealtimeSearch, youtubeVoiceCommand } from '../../../shared/realtimeBrowserIntent'
import { canonicalSiteURL, matchesSearchTopic, type BrowserSearchRequest } from '../../../shared/applicationAutomation'
import type { Settings } from '../../../shared/settings'
import { ChatError } from '../ai/AIProvider'
import { resolveVoiceActionPlan } from '../ai/voiceActionPlan'
import type { ChatController } from '../ai/chatController'
import type { NativeActionRegistry } from '../ai/nativeActionRegistry'
import type { DesktopTools } from '../desktop/desktopTools'
import { StaleAccessibilityObservation, type NativePageResult } from '../desktop/desktopPlatform'
import { browserApps, knownApplication, workspaceStateSchema, windowRequest,type WorkspaceInvoke,type BrowserApp } from '../desktop/desktopContext'
import { screenRect,type InteractionOverlay } from '../desktop/interactionOverlay'
import { voiceComputerTargetKey,type VoiceComputerAuthorization,type VoiceComputerBinding,type VoiceComputerScope } from '../desktop/voiceComputerAuthorization'
import { sameTargetImage } from '../desktop/targetImage'
import type { ScreenImage, ScreenCapturePlatform } from '../screenCapture/screenCapturePlatform'
import type { RealtimeActions } from './realtimeSession'
import { chooseGuidanceTarget, requestsAnotherTarget, sameGuidedRegion, type GuidanceHistory, type GuidedTarget } from './realtimeGuidance'

type Services={
  visualOperation?:RealtimeActions['visualOperation']
  recordFunction?:RealtimeActions['recordFunction']
  recordUsage:NonNullable<RealtimeActions['recordUsage']>
  registry: NativeActionRegistry; chat:ChatController; desktop:DesktopTools; overlay:InteractionOverlay
  settings():Settings; available():boolean; canDetectApp():boolean; canInspect():boolean; canCapture():boolean
  foreground(signal:AbortSignal):Promise<AppIdentifier|undefined>;workspace:WorkspaceInvoke;capture:ScreenCapturePlatform
  inspectPage?(app:BrowserApp,signal:AbortSignal):Promise<NativePageResult>
  authorization:VoiceComputerAuthorization
  covered?(owner:string,args:unknown,speech:string,signal:AbortSignal,authorize:import('../desktop/coveredWindow').CoveredAuthorize):Promise<Record<string,unknown>>
  continuesCalculator?(owner:string):boolean
  continuesYouTube?(owner:string):boolean
  calculate?(owner:string,speech:string,signal:AbortSignal,authorize:import('../desktop/coveredWindow').CoveredAuthorize,expression?:import('../../../shared/realtimeVoice').KeypadExpression):Promise<Record<string,unknown>>
  youtube?(owner:string,args:unknown,speech:string,signal:AbortSignal,authorize:import('../desktop/coveredWindow').CoveredAuthorize,checkpoint:()=>Promise<void>):Promise<Record<string,unknown>>
  preview?(target:import('../desktop/automationPreview').PreviewTarget,activity:string):void
  previewControl?(action:'show'|'status'):{active:boolean;application?:string;activity:string}
  consent<T>(run:()=>Promise<T>,choice?:{key:string;scopes:ReadonlySet<VoiceComputerScope>}):Promise<T>
  browser(owner:string,target:{app:BrowserApp;pid:number;window:string;tab:string;url?:string},objective:string,args:unknown,signal:AbortSignal,authorized:(target:import('../desktop/codexComputerTools').CodexBrowserTarget)=>boolean,resolvedSearch?:BrowserSearchRequest):Promise<Record<string,unknown>>
  backgroundSearch?(owner:string,intent:NonNullable<ReturnType<typeof realtimeBackgroundSearch>>,account:string,signal:AbortSignal,check:()=>void):Promise<Record<string,unknown>>
  confirm(detail:string,signal:AbortSignal):Promise<boolean>
  selectWindow(labels:string[],requested:VoiceComputerScope[],signal:AbortSignal):Promise<{index:number;scopes:ReadonlySet<VoiceComputerScope>}|undefined>
}
const direct=/^(athena_meeting_awareness|athena_navigate|athena_navigation_location|athena_(local_)?chat_(create_session|set_composer_text|select_model|select_provider|open_session|send_message|stop_generation)|athena_chat_(resolve_session|choose_model|change_effort|read_response)|athena_project_(choose|open|create|open_editor|reveal)|athena_desktop_(open_application|running_apps)|athena_installed_open|browser_open_url)$/
function compressedImage(raw:string){
  const source=nativeImage.createFromDataURL(raw)
  for(const width of [1280,960,720,512,320]){
    const jpeg=source.resize({width:Math.min(width,source.getSize().width)}).toJPEG(65)
    if(jpeg.length>0 && jpeg.length<45_000)return 'data:image/jpeg;base64,'+jpeg.toString('base64')
  }
  throw new ChatError('The selected window could not fit in a Realtime image message.')
}

// Resolve a spoken public site locally. Tab titles are hints for selecting an
// existing tab. Only its committed URL can authorize reading or typing there.
async function selectSpokenSite(s:Services,binding:VoiceComputerBinding,wanted:Pick<BrowserSearchRequest,'browser'|'destination'|'existingTab'>,
  utterance:string,signal:AbortSignal,check:()=>void,shareControls:boolean,expectedKey?:string){
  const cfg=s.settings()
  const destination=wanted.destination && new URL(wanted.destination)
  if(!destination || destination.protocol!=='https:' || destination.pathname!=='/' || destination.search || destination.hash ||
      !cfg.computerUse.reuseBrowserWindows)return
  const allowed=()=>{check();const p=s.settings()
    if(!s.canDetectApp() || !s.canInspect() || !p.liveVoice.realtime.screen || !p.automationPermissions.browserAccess || !p.automationPermissions.browserInteraction ||
       !p.automationPermissions.desktopApplicationControl || !p.computerUse.input)throw new ChatError('Browser discovery or control permission is off.')
  }
  allowed()
  const apps=await s.desktop.runningApplications(signal)
  const running=apps.map(app=>({id:knownApplication(app),active:app.active})).filter(item=>browserApps.includes(item.id as BrowserApp))
  const browser=wanted.browser??running.find(item=>item.active)?.id??(running.length===1?running[0].id:undefined)
  if(!browser || !browserApps.includes(browser as BrowserApp) || !running.some(item=>item.id===browser))return
  const app=browser as BrowserApp
  const observe=async()=>{
    allowed()
    if(s.settings().computerUse.blockedApps.includes(app))throw new ChatError('This browser is blocked in Computer use settings.')
    return workspaceStateSchema.parse(await s.workspace(app,{operation:'observe',details:true,tabs:true},signal))
  }
  let before=await observe()
  if(!before.focused && !before.windows.some(w=>!w.hidden && !w.minimized && w.tabs?.some(t=>t.selected))){
    const preferred=before.windows.find(w=>w.focused)??(before.windows.length===1?before.windows[0]:undefined)
    if(!preferred)return
    // Chromium may omit its entire tab strip when minimized or in the
    // background. An app/window activation reveals no contents to the model.
    const windowTarget={app,pid:before.pid,window:preferred.id}
    await s.consent(()=>s.authorization.require(binding,windowTarget,['control'],signal,async()=>{
      const fresh=await observe()
      return fresh.pid===before.pid && fresh.windows.some(w=>w.id===preferred.id && w.captureId===preferred.captureId)
    }))
    const fresh=await observe(),same=fresh.windows.find(w=>w.id===preferred.id && w.captureId===preferred.captureId)
    if(!same || fresh.pid!==before.pid || fresh.foreground!==before.foreground && fresh.foreground!==process.pid ||
        !s.authorization.has(binding,windowTarget,'control'))throw new ChatError('The intended browser window changed before it could be focused.')
    await s.workspace(app,{operation:'activate',...windowRequest(fresh,same)},signal)
    before=await observe()
    if(!before.focused || before.pid!==fresh.pid || !before.windows.some(w=>w.id===same.id && w.focused))throw new ChatError('The named browser did not regain focus.')
  }
  const windows=before.windows.filter(w=>!w.hidden && !w.minimized)
  const matchesSite=(url?:string)=>!!url && URL.canParse(url) && canonicalSiteURL(new URL(url).origin+'/')===destination.href
  const name=(wanted.existingTab??destination.hostname.replace(/^www\./,'').split('.')[0]).toLowerCase().trim()
  const tabs=windows.flatMap(win=>(win.tabs??[]).map(tab=>({win,tab})))
  const byTitle=tabs.filter(({tab})=>tab.title.toLowerCase().split(/\s+[-–—|]\s+/).some(part=>part.trim()===name))
  const active=tabs.find(({win,tab})=>win.focused && tab.selected)
  const matching=tabs.filter(({win,tab})=>tab.selected && matchesSite(win.address))
  const choice=active && matchesSite(active.win.address)?active:matching.length===1?matching[0]:byTitle.length===1?byTitle[0]:undefined
  if(!choice && wanted.existingTab && byTitle.length>1)throw new ChatError('Several existing tabs match that site. Which tab title should I use?')
  const selected=choice??active??(windows.length===1?tabs.find(({tab})=>tab.selected):undefined)
  if(!selected)return
  const {win,tab}=selected
  const target={app,pid:before.pid,window:win.id,tab:tab.id,url:destination.href}
  if(expectedKey && expectedKey!==voiceComputerTargetKey(target))throw new ChatError('The authorized browser tab changed. State the search for the new tab.')
  const scopes:VoiceComputerScope[]=shareControls?['control','structured']:['control']
  if(before.focused && win.focused && tab.selected && matchesSite(win.address) && scopes.every(scope=>s.authorization.has(binding,target,scope)))
    return {app,target:{...target,url:win.address!}}
  const pinned=async()=>{
    const current=await observe(),window=current.windows.find(w=>w.id===win.id && w.captureId===win.captureId && !w.hidden && !w.minimized)
    const found=window?.tabs?.find(t=>t.id===tab.id)
    if(current.pid!==before.pid || !window || !found || tab.selected && !found.selected || !found.selected && found.title!==tab.title)throw new ChatError('The requested browser tab changed before it could be selected.')
    return {current,window,found}
  }
  await s.consent(()=>s.authorization.require(binding,target,scopes,signal,async()=>{await pinned();return true}))
  const authorized=()=>{allowed();return !s.settings().computerUse.blockedApps.includes(app) && s.authorization.has(binding,target,'control')}
  const permitsTarget=(fresh:import('../desktop/codexComputerTools').CodexBrowserTarget)=>fresh.app===app && fresh.pid===target.pid &&
    fresh.window===target.window && fresh.tab===target.tab && authorized()
  let {current,window,found}=await pinned()
  if(!authorized())throw new ChatError('Browser authorization expired.')
  if(current.foreground!==before.foreground && current.foreground!==process.pid && current.foreground!==before.pid)throw new ChatError('The foreground changed during browser selection.')
  if(!current.focused || !window.focused){
    await s.workspace(app,{operation:'activate',...windowRequest(current,window)},signal)
    ;({current,window,found}=await pinned())
  }
  if(!current.focused || !window.focused || !authorized())throw new ChatError('The requested browser window could not be focused.')
  if(!found.selected){
    const receipt=await s.browser(binding.owner,target,utterance,{action:'select',query:found.title},signal,permitsTarget)
    if(receipt.ok!==true)throw new ChatError('The existing browser could not select that tab.')
    ;({current,window,found}=await pinned())
  }
  if(!current.focused || !window.focused || !found.selected || !authorized())throw new ChatError('The selected browser tab changed.')
  if(!matchesSite(window.address)){
    if(choice && !tab.selected)throw new ChatError('The selected tab title matched, but its actual address is on another site.')
    const initialURL=window.address??''
    const receipt=await s.browser(binding.owner,{...target,url:initialURL},utterance,{action:'window',operation:'navigate',browser:app,url:destination.href},signal,
      fresh=>permitsTarget(fresh) && (fresh.url??'')===initialURL)
    if(receipt.ok!==true)throw new ChatError('The browser did not verify navigation to the requested site.')
    ;({current,window,found}=await pinned())
  }
  if(!current.focused || !window.focused || !found.selected || !matchesSite(window.address) || !authorized())throw new ChatError('The browser did not reach the requested site in the selected tab.')
  return {app,target:{...target,url:window.address!}}
}
export function createRealtimeDesktop(s:Services):RealtimeActions & {cancel():void}{
  const frames=new Map<string,{digest:string;id:string;image:ScreenImage}>()
  const sharedWindows=new Map<string,string>()
  const observations=new Map<string,{document:string;elements:AccessibleElement[]}>()
  const calculatorWindow=new Map<string,{document:string;pid:number;window:string;captureId?:string}>()
  const uncertainInput=new Map<string,string>()
  const pendingSearch=new Map<string,{utterance:string;expires:number;key?:string;question?:{id:string;topic:string;search:BrowserSearchRequest}}>()
  const coveredTargets=new Map<string,{app:string;at:number}>()
  const registryTurns=new Map<string,string>()
  const guidance=new Map<string,GuidanceHistory>()
  const calculations=new Map<string,Promise<Record<string,unknown>>>()
  const youtubeTurns=new Map<string,Promise<Record<string,unknown>>>()
  const pause=new DesktopTaskPause()
  let work=new AbortController()
  const cancel=()=>{work.abort();pause.set(false);work=new AbortController();s.overlay.hide();frames.clear();observations.clear();sharedWindows.clear();coveredTargets.clear();registryTurns.clear();pendingSearch.clear()}
  return {
    cancel,pause:paused=>pause.set(paused),recordUsage:s.recordUsage,recordFunction:s.recordFunction,visualOperation:s.visualOperation,
    end(request){cancel();calculations.clear();youtubeTurns.clear();guidance.delete(request);uncertainInput.delete(request);calculatorWindow.delete(request);s.authorization.revoke(request)},
    definitions(){
      const prefs=s.settings().liveVoice.realtime
      const tools=Object.entries(realtimeTools).filter(([name])=>
        (name!=='calculate_in_window' || !!s.calculate && prefs.screen && s.settings().computerUse.backgroundControl) &&
        (name!=='youtube_window' || !!s.youtube && prefs.screen && s.settings().computerUse.backgroundControl) &&
        (name!=='target_window' || !!s.covered && prefs.screen && s.settings().computerUse.backgroundControl) &&
        (!['inspect_window','observe_screen','operate_control','guide_user','browser_control','background_browser_search','type_in_control','navigate_by_key','interact_with_image'].includes(name)||prefs.screen) && (name!=='guide_user'||prefs.annotations))
        .map(([name,tool])=>({name,description:tool.description,parameters:functionParameters(tool.schema)}))
      return [...tools,...s.registry.definitions().filter(a=>direct.test(a.toolName)).map(a=>({name:a.toolName,description:a.description,parameters:functionParameters(a.inputSchema)}))]
    },
    async execute(request,account,call,outer,valid){
      const started=performance.now()
      const signal=AbortSignal.any([outer,work.signal,AbortSignal.timeout(90000)])
      const check=()=>{
        signal.throwIfAborted()
        if(!valid() || !s.available())throw new ChatError('Realtime automation permission ended.')
      }
      check()
      if(call.name==='automation_preview'){
        const {action}=realtimeTools.automation_preview.schema.parse(call.arguments)
        const status=s.previewControl?.(action)
        return {output:JSON.stringify(status??{active:false}),verification:'verified'}
      }
      const pending=pendingSearch.get(request)
      const decision=call.name==='answer_search_question'?realtimeTools.answer_search_question.schema.parse(call.arguments).decision:undefined
      const boundQuestion=!!call.searchConfirmation && pending?.question?.id===call.searchConfirmation && pending.expires>Date.now() && !!pending.key
      const agreed=boundQuestion && (decision===undefined?confirmsPendingAction(call.utterance):decision==='approve' && agreesToSearch(call.utterance,decision))
      if(decision && !agreed){
        if(boundQuestion)pendingSearch.delete(request)
        return {finishVoiceTurn:true,output:JSON.stringify({ok:false,message:'No search was submitted.'})}
      }
      if(agreed && pending?.question){
        call={...call,name:'browser_control',arguments:{action:'submit-search',text:pending.question.topic}}
      }
      const background=requestsBackgroundOnly(call.utterance)
      const calc=calculatorRequest(call.utterance,s.continuesCalculator?.(request)===true)
      const keypadStep=['athena_desktop_open_application','target_window','operate_control','inspect_window','observe_screen','identify_frontmost_app'].includes(call.name)
      if(s.calculate && s.settings().computerUse.backgroundControl && (call.name==='calculate_in_window' || calc && keypadStep)){
        if(!s.canInspect() || !s.settings().liveVoice.realtime.screen)throw new ChatError('Calculator window control is disabled.')
        const binding={owner:request,thread:s.settings().computerUse.approvalMode==='always-ask'?call.callId:request,account,model:REALTIME_MODEL}
        const key=request+':'+call.turn
        let running=calculations.get(key)
        if(!running){
          running=pause.run(signal,checkpoint=>s.calculate!(request,call.utterance,signal,async(target,scopes,verify)=>{
            await checkpoint();await s.consent(()=>s.authorization.require(binding,target,scopes,signal,verify));await checkpoint()
          },call.name==='calculate_in_window'?realtimeTools.calculate_in_window.schema.parse(call.arguments).expression:undefined))
          if(calculations.size>=30)calculations.delete(calculations.keys().next().value!)
          calculations.set(key,running)
        }
        const result=await running;check();coveredTargets.delete(request)
        return {output:JSON.stringify(result),desktopGoal:'calculator',finishVoiceTurn:true,verification:result.verified?'verified':'failed'}
      }
      const browserStep=['browser_control','background_browser_search','athena_desktop_open_application','athena_installed_open','browser_open_url','target_window'].includes(call.name)
      const onYouTube=/\byou\s*tube\b/i.test(call.utterance) && !/\b(?:safari|edge|firefox)\b/i.test(call.utterance)
      const inferredYouTube=s.youtube && (browserStep || call.name==='youtube_window')?youtubeVoiceCommand(call.utterance,s.continuesYouTube?.(request)===true):undefined
      const proposal=call.arguments
      const playerFollowup=call.name==='browser_control' && s.continuesYouTube?.(request) && proposal.action==='media' &&
        (proposal.operation==='play' || proposal.operation==='pause')?{action:proposal.operation}:undefined
      const youtubeCommand=call.name==='youtube_window'?realtimeTools.youtube_window.schema.parse(proposal):inferredYouTube??playerFollowup
      if(youtubeCommand && s.settings().computerUse.backgroundControl){
        if(!s.youtube || !s.canInspect() || !s.settings().computerUse.backgroundControl || !s.settings().liveVoice.realtime.screen)throw new ChatError('Background Chrome access is disabled.')
        const binding={owner:request,thread:s.settings().computerUse.approvalMode==='always-ask'?call.callId:request,account,model:REALTIME_MODEL}
        const key=request+':'+call.turn
        let action=youtubeTurns.get(key)
        if(!action){
          action=pause.run(signal,checkpoint=>s.youtube!(request,youtubeCommand,call.utterance,signal,(target,scopes,verify)=>s.consent(()=>s.authorization.require(binding,target,scopes,signal,verify)),checkpoint))
            .catch((error:unknown)=>({ok:false,verified:false,message:error instanceof ChatError?error.userMessage:'Chrome could not verify the requested action.'}))
          if(youtubeTurns.size>=30)youtubeTurns.delete(youtubeTurns.keys().next().value!)
          youtubeTurns.set(key,action)
        }
        const result=await action
        check();coveredTargets.delete(request)
        return {output:JSON.stringify(result),desktopGoal:'youtube',goalAction:youtubeCommand.action,finishVoiceTurn:true,verification:result.verified?'verified':'failed'}
      }
      if(s.youtube && s.settings().computerUse.backgroundControl && browserStep && onYouTube)
        return {output:JSON.stringify({ok:false,message:'Use youtube_window for this request. Infer the action and public topic from the conversation and call it now.'})}
      if(call.name==='athena_desktop_open_application' && s.covered && s.settings().computerUse.backgroundControl &&
        /\b(?:check|inspect|read|messages?|unread|may mensahe|tingnan|basahin)\b/i.test(call.utterance)){
        call={...call,name:'target_window',arguments:{app:call.arguments.app,operation:'inspect'}}
      }
      const subject=call.utterance.split(/\bwhile I (?:continue |keep )?(?:working|using|typing)\b/i)[0]
      if(background && /\bAthena(?:['’]s)? settings\b/i.test(subject) && /\b(?:check|show|open|look at|inspect)\b/i.test(subject) && !/\b(?:don't|do not|avoid)\b/i.test(subject) &&
          ['target_window','observe_screen','inspect_window','athena_navigate'].includes(call.name)){
        call={...call,name:'athena_navigate',arguments:{page:'settings'}}
      }
      const words=' '+subject.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()+' '
      const mentioned=(Object.keys(APPLICATIONS) as AppIdentifier[]).filter(app=>[app,APPLICATIONS[app].name,...(app==='vscode'?['VS Code']:[])].some(n=>words.includes(' '+n.toLowerCase()+' ')))
      const last=coveredTargets.get(request)
      const previous=last && Date.now()-last.at<5*60_000?last.app:undefined
      const referring= /\b(?:unread|messages?|chat list|that chat|that window|that app|mensahe|calendar|meetings?|lobby|join now)\b/i.test(subject)
      const named=mentioned.length===1?mentioned[0]:!mentioned.length && referring?previous:undefined
      const internalPage=/\b(?:in|inside|within) (?:the )?athena(?: app)?\b|\bathena[’']s (?:settings|calendar|page|chat)\b/i.test(subject)
      const externalNavigation=call.name==='athena_navigate' && call.arguments.page!=='meetings' && !!named && referring && !internalPage
      const inspectNamed=!!named && (referring || background) && s.settings().computerUse.backgroundControl
      if(call.name==='target_window' || inspectNamed && !browserApps.includes(named as BrowserApp) &&
          (externalNavigation || ['observe_screen','inspect_window','operate_control','type_in_control',...(background?['athena_desktop_open_application']:[])].includes(call.name))){
        if(!s.covered || !s.settings().liveVoice.realtime.screen || !s.settings().computerUse.backgroundControl)
          throw new ChatError('Background window control is unavailable.')
        const binding={owner:request,thread:s.settings().computerUse.approvalMode==='always-ask'?call.callId:request,account,model:REALTIME_MODEL}
        const args=call.name==='target_window'?call.arguments:{app:named,operation:call.name==='operate_control'?(call.arguments.operation==='click'?'press':call.arguments.operation):call.name==='type_in_control'?'text':call.name==='observe_screen'?'observe':'inspect',
          label:call.arguments.label,text:call.arguments.text}
        const result=await s.covered(request,args,call.utterance,signal,(target,scopes,verify)=>s.consent(()=>s.authorization.require(binding,target,scopes,signal,verify)))
        check()
        if(result.verified && typeof args.app==='string')coveredTargets.set(request,{app:args.app,at:Date.now()})
        const {image,...receipt}=result
        return {output:JSON.stringify(receipt),image:typeof image==='string'?compressedImage(image):undefined,verification:result.verified?'verified':'failed'}
      }
      if(call.name==='dictate_to_athena_chat'){
        const {text}=realtimeTools.dictate_to_athena_chat.schema.parse(call.arguments)
        const plan=resolveVoiceActionPlan(call.utterance,{sessionId:undefined,sessions:[]},text)
        if(!plan || plan.kind!=='dictated-conversation-message')throw new ChatError('Which words should go into the Athena chat?')
        const key=request+':'+call.turn
        const requestId=registryTurns.get(key)??randomUUID()
        registryTurns.set(key,requestId)
        const tools=s.registry.createTools({localChat:s.chat,userText:call.utterance,requestId,voiceOnly:true,dictatedSpan:text})
        let previous:Record<string,unknown>={}
        for(const step of plan.steps){
          check()
          previous=JSON.parse(await tools.execute(step.name,typeof step.input==='function'?step.input(previous):step.input,signal))
          if(previous.ok!==true)return {output:JSON.stringify({ok:false,message:previous.message}),finishVoiceTurn:true,verification:'failed'}
        }
        check()
        return {output:JSON.stringify({ok:true,message:previous.message}),finishVoiceTurn:true,verification:'verified'}
      }
      let observedApp:AppIdentifier|undefined
      const screenContents=/\b(?:what(?:['’]s| is) (?:actually )?(?:on|in)|what (?:can you|do you) see|describe|what(?:['’]s| is) (?:being )?(?:displayed|shown)|ano(?:ng| ang)? (?:nakikita|nasa))\b/i.test(call.utterance) &&
        /\b(?:screen|window|display|page|tab|nakikita)\b/i.test(call.utterance)
      if(call.name==='identify_frontmost_app' || screenContents && (call.name==='observe_screen' || call.name==='inspect_window')){
        realtimeTools[call.name as 'identify_frontmost_app'|'observe_screen'|'inspect_window'].schema.parse(call.arguments)
        if(!s.canDetectApp())throw new ChatError('Enable Application Awareness and Application Detection to identify the foreground app.')
        const front=(await s.desktop.runningApplications(signal)).find(item=>item.active)
        check()
        if(!s.canDetectApp())throw new ChatError('Application detection permission ended.')
        if(!front)throw new ChatError('macOS did not report a foreground application.')
        if(!screenContents)return {verification:'verified',output:JSON.stringify({ok:true,application:front.name.slice(0,120)})}
        if(!s.settings().liveVoice.realtime.screen)throw new ChatError('Screen awareness is off.')
        if(front.app==='com.athena.companion' || process.platform==='win32' && /^(?:athena|athena\.exe)$/i.test(front.app)){
          call={...call,name:'athena_navigation_location',arguments:{}}
        }else{
          observedApp=knownApplication(front)
          if(!observedApp || !s.canInspect())return {output:JSON.stringify({application:front.name.slice(0,120),contentsAvailable:false})}
          if(call.name==='identify_frontmost_app' || call.name==='observe_screen' && !s.canCapture())
            call={...call,name:s.canCapture()?'observe_screen':'inspect_window',arguments:{}}
        }
      }
      if(call.name==='background_browser_search'){
        realtimeTools.background_browser_search.schema.parse(call.arguments)
        const intent=realtimeBackgroundSearch(call.utterance),cfg=s.settings()
        if(!intent)throw new ChatError('Name the search site and Chrome or Edge, and explicitly ask for the search in the background.')
        if(!s.backgroundSearch || !s.canInspect() || !cfg.liveVoice.realtime.screen ||
          !cfg.computerUse.handsFreeBrowserSearches || cfg.computerUse.approvalMode!=='full-access')
          throw new ChatError('Background search requires Hands-free desktop control and Allow routine browser searches.')
        const result=await s.backgroundSearch(request+':'+call.turn,intent,account,signal,check)
        check()
        const verified=result.ok===true && result.verified===true
        return {finishVoiceTurn:verified,verification:verified?'verified':'failed',output:JSON.stringify({ok:verified,verified,message:verified?'The search completed in the background without activating the browser.':'The background search was not verified. Check the selected tab before retrying.'})}
      }
      if(requestsBackgroundOnly(call.utterance) && (['browser_control','operate_control','type_in_control','navigate_by_key','interact_with_image'].includes(call.name) ||
        ['athena_desktop_open_application','athena_installed_open','browser_open_url'].includes(call.name)))
        throw new ChatError('This action needs a supported background integration; the foreground was not touched.')
      if(direct.test(call.name)){
        if(call.name==='athena_desktop_open_application'){
          const id=appIdentifierSchema.parse(call.arguments.app)
          const spoken=call.utterance.toLowerCase().replace(/[^a-z0-9]+/g,' ')
          const names=[APPLICATIONS[id].name.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim(),id,
            ...(id==='vscode'?['vs code','visual studio code']:id==='textedit'?['text edit']:[])]
          const priorMatches=previous && names.includes(previous.toLowerCase())
          const bringForward=/\b(?:bring|switch|focus|activate|foreground)\b/i.test(call.utterance)
          if(!names.some(name=>(' '+spoken+' ').includes(' '+name+' ')) && !(priorMatches && !mentioned.length && bringForward))
            throw new ChatError('Which application should I bring forward?')
        }
        if(call.name==='athena_chat_read_response' || call.name==='athena_desktop_running_apps'){
          if(!await s.confirm('Share '+(call.name==='athena_chat_read_response'?'the latest chat response':'the list of running applications')+' with OpenAI Realtime for this request?',signal))
            throw new ChatError('Sharing was declined.')
          check()
        }
        const key=request+':'+call.turn
        const requestId=registryTurns.get(key)??randomUUID()
        registryTurns.set(key,requestId)
        const tool=s.registry.createTools({localChat:s.chat,userText:call.utterance,requestId,voiceOnly:true})
        const output=(await tool.execute(call.name,call.arguments,signal)).slice(0,3000)
        let successful=false
        try{successful=JSON.parse(output).ok===true}catch{/* Preserve the original receipt. */}
        const single=!/\b(?:and|then|also)\b/i.test(call.utterance)
        const finishVoiceTurn=successful && (single && /^(?:athena_desktop_open_application|athena_installed_open|athena_(?:local_)?chat_create_session|athena_project_(?:open|choose|create))$/.test(call.name) ||
          /^(?:athena_chat_send_message|athena_local_chat_send_message)$/.test(call.name))
        return {output,finishVoiceTurn,verification:successful?'verified':'failed'}
      }
      const refresh=call.name==='refresh_window'
      if(refresh && (!s.settings().liveVoice.realtime.adaptive || !sharedWindows.has(request)))return {output:'No active screen context.'}
      const name=(refresh?'observe_screen':call.name) as keyof typeof realtimeTools
      if(!Object.hasOwn(realtimeTools,name))throw new ChatError('Unregistered Realtime tool.')
      realtimeTools[name].schema.parse(call.arguments)
      const visual=name==='interact_with_image'
      const scope:VoiceComputerScope=name==='observe_screen'||visual?'snapshot':'structured'
      const scopes:VoiceComputerScope[]=visual && call.arguments.operation!=='guide'?['snapshot','control']:['operate_control','type_in_control','navigate_by_key'].includes(name)||(name==='browser_control' && !['read','inspect'].includes(String(call.arguments.action)))?['structured','control']:[scope]
      const mode=s.settings().computerUse.approvalMode
      const binding={owner:request,thread:mode==='always-ask'?call.callId:request,account,model:REALTIME_MODEL}
      let chosen:{key:string;scopes:ReadonlySet<VoiceComputerScope>}|undefined
      let selectedApp:AppIdentifier|undefined=observedApp
      let selectedPid:number|undefined
      let selectedSiteKey:string|undefined
      let browserSpeech=call.utterance
      let correctedSearch:BrowserSearchRequest|undefined
      if(name==='browser_control'){
        const previous=pendingSearch.get(request)
        const question=previous && previous.expires>Date.now()?previous.question:undefined
        const reply=call.utterance.trim().replace(/[.!?]+$/,'')
        const affirmative=agreed || confirmsPendingAction(reply)
        const named=reply.replace(/^(?:(?:actually|yes|yeah|no|I (?:mean|meant)|it['’]s|ang ibig kong sabihin)[, ]+)+/i,'')
        if(question && previous?.key && ((call.searchConfirmation===question.id && affirmative) ||
            !affirmative && named.length<=120 && [question.topic,question.search.query].some(topic=>matchesSearchTopic(named,topic,named)))){
          correctedSearch={...question.search,query:affirmative?question.topic:named,newTab:false}
          selectedSiteKey=previous.key
        }else if(previous && previous.expires>Date.now() && /^(?:(?:yes|yeah|okay|please)[,. ]+)*(?:I (?:just )?(?:did )?(?:bring|brought|focused|selected) (?:chrome|edge|safari|firefox|it)(?: (?:in|to) the front)?[.! ,]+)?(?:try (?:it )?again|retry|do it|I want you to do it|ready)[.!? ]*$/i.test(call.utterance.trim()) && !question)browserSpeech=previous.utterance
        else if(previous?.utterance!==call.utterance)pendingSearch.delete(request)
      }else if(!refresh && name!=='identify_frontmost_app')pendingSearch.delete(request)
      const browserIntent=name==='browser_control'?realtimeBrowserIntent(browserSpeech):undefined
      if(browserIntent && correctedSearch)browserIntent.search=correctedSearch
      const wanted=browserIntent?.search??browserIntent?.site
      if(!correctedSearch && wanted?.destination && !browserIntent?.search?.newTab){
        const args=realtimeTools.browser_control.schema.parse(call.arguments)
        if(browserIntent?.search && browserSpeech===call.utterance && !pendingSearch.has(request))pendingSearch.set(request,{utterance:browserSpeech,expires:Date.now()+120000})
        const prepared=await selectSpokenSite(s,binding,wanted,browserSpeech,signal,check,!!browserIntent?.search || args.action==='inspect' || args.action==='read',pendingSearch.get(request)?.key)
        if(prepared){
          selectedApp=prepared.app;selectedPid=prepared.target.pid
          const saved=pendingSearch.get(request),key=voiceComputerTargetKey(prepared.target)
          selectedSiteKey=key
          if(saved)saved.key=key
          if(args.action==='window' && args.operation==='navigate')return {verification:'verified',finishVoiceTurn:!browserIntent?.search,
            output:JSON.stringify({ok:true,verified:true,message:'The existing browser tab is on the requested site.',site:new URL(prepared.target.url).origin})}
        }
      }
      const current=async(allowSelection=false)=>{
        check()
        const cfg=s.settings()
        if(!cfg.liveVoice.realtime.screen || !s.canInspect())throw new ChatError('Enable authorized window observation in Computer use and Privacy.')
        let app=selectedApp??await s.foreground(signal)
        const keypad=calculatorWindow.get(request)
        if(!app && keypad && ['inspect_window','operate_control'].includes(name) && calculatorInputRequested(call.utterance,true) &&
            !cfg.computerUse.blockedApps.includes('calculator') && s.authorization.has(binding,{app:'calculator',pid:keypad.pid,window:keypad.window},'control')){
          const before=workspaceStateSchema.parse(await s.workspace('calculator',{operation:'observe',pid:keypad.pid,details:true},signal))
          const previous=before.windows.find(w=>w.id===keypad.window && w.captureId===keypad.captureId && !w.hidden && !w.minimized)
          if(before.foreground===process.pid && before.pid===keypad.pid && previous){
            check()
            await s.workspace('calculator',{operation:'activate',...windowRequest(before,previous)},signal)
            app=selectedApp='calculator'
            selectedPid=keypad.pid
          }
        }
        if((!app || app==='terminal' || cfg.computerUse.blockedApps.includes(app)) && allowSelection){
          if(cfg.computerUse.approvalMode==='full-access')
            throw new ChatError('Bring the intended application window to the front so I can identify it.')
          const running=await s.desktop.runningApplications(signal)
          const allowed=[...new Set(running.map(knownApplication))].filter((id):id is AppIdentifier=>
            !!id && id!=='terminal' && !cfg.computerUse.blockedApps.includes(id) && (!browserApps.some(b=>b===id)||cfg.automationPermissions.browserInteraction))
          const choices=(await Promise.all(allowed.map(async id=>{
            const browser=browserApps.some(b=>b===id)
            try{
              const state=workspaceStateSchema.parse(await s.workspace(id,{operation:'observe',details:true,tabs:browser},signal))
              return state.windows.filter(win=>!win.hidden && !win.minimized && (!browser || win.tabs?.filter(t=>t.selected).length===1)).map(win=>{
                const title=win.uniqueWindowTitle??win.documentTitle??win.tabs?.find(t=>t.selected)?.title
                const origin=win.address && URL.canParse(win.address)?new URL(win.address).origin:undefined
                return {id,state,win,label:[APPLICATIONS[id].name,origin,title?.slice(0,70)||'Window '+win.id].filter(Boolean).join(' · ')}
              })
            }catch{return []}
          }))).flat()
          check()
          if(!choices.length)throw new ChatError('No supported external window is available. Open the intended application and focus its document.')
          const answer=await s.selectWindow(choices.map(c=>c.label),scopes,signal)
          const selected=answer && choices[answer.index]
          if(!selected || !answer || !scopes.every(scope=>answer.scopes.has(scope)))throw new ChatError('The requested window or sharing scope was declined.')
          check()
          const view=workspaceStateSchema.parse(await s.workspace(selected.id,{operation:'observe',pid:selected.state.pid,details:true,tabs:browserApps.some(b=>b===selected.id)},signal))
          const win=view.windows.find(w=>w.id===selected.win.id && w.address===selected.win.address && w.captureId===selected.win.captureId && !w.hidden && !w.minimized)
          if(view.pid!==selected.state.pid || !win || win.tabs?.find(t=>t.selected)?.id!==selected.win.tabs?.find(t=>t.selected)?.id)throw new ChatError('The chosen window changed. Select it again.')
          await s.workspace(selected.id,{operation:'activate',...windowRequest(view,win)},signal)
          const focused=workspaceStateSchema.parse(await s.workspace(selected.id,{operation:'observe',pid:view.pid,details:true,tabs:!!win.tabs},signal))
          const tab=win.tabs?.find(t=>t.selected)?.id
          if(!focused.focused || focused.pid!==view.pid || !focused.windows.some(w=>w.id===win.id && w.focused && w.address===win.address && w.captureId===win.captureId && w.tabs?.find(t=>t.selected)?.id===tab))throw new ChatError('The chosen window did not become active.')
          const key=voiceComputerTargetKey({app:selected.id,pid:view.pid,window:win.id,tab,url:win.address})
          if(!key)throw new ChatError('The chosen window could not be identified.')
          chosen={key,scopes:answer.scopes}
          app=selectedApp=selected.id
          selectedPid=view.pid
        }
        if(!app || app==='terminal' || cfg.computerUse.blockedApps.includes(app))throw new ChatError('The foreground application is outside the authorized desktop tools. Focus the intended external window.')
        const browser=browserApps.some(b=>b===app)
        if(browser && !cfg.automationPermissions.browserInteraction)throw new ChatError('Browser interaction permission is off.')
        const state=workspaceStateSchema.parse(await s.workspace(app,{operation:'observe',pid:selectedPid,details:true,tabs:browser},signal))
        const win=state.windows.find(w=>w.focused && !w.minimized && !w.hidden)
        if(!state.focused || !win)throw new ChatError('No focused visible window.')
        const selected=win.tabs?.filter(t=>t.selected)
        if(browser && selected?.length!==1)throw new ChatError('Cannot identify the selected tab.')
        const target={app,pid:state.pid,window:win.id,tab:selected?.[0]?.id,url:browser?win.address:undefined}
        const key=voiceComputerTargetKey(target)
        if(!key)throw new ChatError('Cannot bind this window and origin.')
        return {app,win,state,target,key}
      }
      const {app,win,state,target,key}=await current(!refresh && ['inspect_window','observe_screen','browser_control','guide_user'].includes(name))
      if(selectedSiteKey && selectedSiteKey!==key)throw new ChatError('The requested site or browser tab changed before the action.')
      const document=JSON.stringify([key,win.captureId,target.url])
      const continuingCalculation=app==='calculator' && calculatorWindow.get(request)?.document===document
      if(!continuingCalculation)calculatorWindow.delete(request)
      if(name==='inspect_window' && app==='calculator' && calculatorInputRequested(call.utterance,continuingCalculation))scopes.push('control')
      selectedApp=app
      selectedPid=state.pid
      const recheck=async()=>{
        const fresh=await current()
        if(fresh.key!==key || fresh.win.address!==win.address || fresh.win.captureId!==win.captureId || JSON.stringify(fresh.win.bounds)!==JSON.stringify(win.bounds))throw new ChatError('The focused window changed. Observe it again.')
      }
      const restoreFocus=async()=>{
        check()
        const view=workspaceStateSchema.parse(await s.workspace(app,{operation:'observe',pid:state.pid,details:true,tabs:!!target.tab},signal))
        // Some background browsers expose their selected tab before its committed URL.
        // Raising the approved window is local. The full origin and geometry checks follow before any disclosure or input.
        const original=view.windows.find(w=>w.id===win.id && (!w.captureId || w.captureId===win.captureId) && (!w.address || w.address===win.address) && !w.minimized && !w.hidden)
        if(view.foreground===process.pid && view.pid===state.pid && original && original.tabs?.find(t=>t.selected)?.id===target.tab)
          await s.workspace(app,{operation:'activate',...windowRequest(view,original)},signal)
        await recheck()
      }
      if(refresh && (mode==='always-ask' || !s.authorization.has(binding,target,'snapshot')))return {output:'Screen context changed.'}
      if(chosen && chosen.key!==key)throw new ChatError('The selected target changed before authorization.')
      if(!refresh)await s.consent(()=>s.authorization.require(binding,target,scopes,signal,async()=>{await restoreFocus();return true}),chosen)
      const permitted=async()=>{
        await recheck()
        if(!scopes.every(scope=>s.authorization.has(binding,target,scope)))throw new ChatError('Window permission expired.')
      }
      await permitted()
      const bounds=win.bounds && screenRect(win.bounds,true)
      if(win.captureId)s.preview?.({pid:state.pid,captureId:win.captureId,application:APPLICATIONS[app].name,title:win.uniqueWindowTitle,
        bounds,background:!state.focused},name.replaceAll('_',' '))
      const display=bounds && screen.getDisplayMatching(bounds)
      const meta={application:APPLICATIONS[app].name,window:win.id,display:display?.id,scaleFactor:display?.scaleFactor,bounds}
      const priorGuidance=guidance.get(request)
      const shown=priorGuidance?.document===document?priorGuidance.shown:[]
      const remember=(mark:GuidedTarget,another:boolean)=>{
        guidance.set(request,{document,shown:another?[...shown,mark]:[mark]})
      }
      if(name==='observe_screen' || visual){
        const previous=frames.get(request)
        const gesture=visual?realtimeTools.interact_with_image.schema.parse(call.arguments):undefined
        if(gesture && (previous?.id!==gesture.observation || sharedWindows.get(request)!==key))throw new ChatError('Refresh the window image first.')
        if(gesture && !['guide','move'].includes(gesture.operation)){
          if(!await s.confirm(gesture.operation.replace('_',' ')+' in '+APPLICATIONS[app].name+' at the observed target?',signal))throw new ChatError('Input declined.')
          await restoreFocus();await permitted()
        }
        if(!s.canCapture() || !win.captureId)throw new ChatError('Window image capture requires screen permission.')
        const captureAt=performance.now()
        const source=(await s.capture.windows?.(signal))?.find(item=>item.id===win.captureId)
        if(!source)throw new ChatError('The selected window cannot be captured.')
        const image=(await s.capture.captureWindow?.(source,signal))?.[0]
        if(!image || image.display.id!==source.id)throw new ChatError('No current window image.')
        await permitted()
        if(!s.canCapture())throw new ChatError('Screen sharing was revoked.')
        const captureMs=Math.round(performance.now()-captureAt)
        const digest=key+createHash('sha256').update(image.dataURL).digest('hex')
        if(gesture && previous){
          const point=(x:number,y:number)=>({x:Math.min(image.width-1,Math.floor(x*image.width)),y:Math.min(image.height-1,Math.floor(y*image.height))})
          const from=point(gesture.x,gesture.y)
          const to=gesture.endX!==undefined && gesture.endY!==undefined?point(gesture.endX,gesture.endY):undefined
          if(!sameTargetImage(previous.image,image,from) || to && !sameTargetImage(previous.image,image,to))throw new ChatError('Observed pixels changed. Inspect the current window.')
          if(gesture.operation==='guide'){
            if(!bounds || !s.settings().liveVoice.realtime.annotations)throw new ChatError('Window bounds or annotations unavailable.')
            const x2=gesture.endX??gesture.x,y2=gesture.endY??gesture.y
            const region={x:bounds.x+bounds.width*Math.min(gesture.x,x2),y:bounds.y+bounds.height*Math.min(gesture.y,y2),
              width:Math.max(6,bounds.width*Math.abs(x2-gesture.x)),height:Math.max(6,bounds.height*Math.abs(y2-gesture.y))}
            const another=requestsAnotherTarget(call.utterance)
            if(another && shown.some(mark=>sameGuidedRegion(mark.bounds,region)))throw new ChatError('That region was already shown. Choose a different visible target.')
            const mark=await s.overlay.begin({bounds:region,label:'Look here',shape:gesture.shape??'arrow'},signal)
            try{
              await permitted()
              const painted=mark.status==='Painted target feedback'
              if(painted)remember({bounds:region},another)
              mark.finish(painted)
            }catch(error){mark.finish(false);throw error}
            return {output:JSON.stringify({shown:mark.status==='Painted target feedback'})}
          }
          if(!s.settings().computerUse.input || !s.capture.point || gesture.operation==='drag' && !to)throw new ChatError('Pointer input or drag endpoint unavailable.')
          await permitted()
          // The native pointer driver projects and paints the same target immediately before input.
          const inputAt=performance.now()
          await s.capture.point(image,{app,captureId:randomUUID(),label:gesture.operation,operation:gesture.operation,from,...(gesture.operation==='drag'?{to}:{})},signal)
          frames.delete(request)
          await permitted()
          const after=(await s.capture.captureWindow?.(source,signal))?.[0]
          await permitted()
          return {output:JSON.stringify({inputIssued:true,windowChanged:!!after && image.dataURL!==after.dataURL,inspectBeforeRetry:true}),timing:{captureMs,functionToInputMs:Math.round(inputAt-started),inputAndVerificationMs:Math.round(performance.now()-inputAt)}}
        }
        const unchanged=s.settings().liveVoice.realtime.deduplicate && previous?.digest===digest
        const data=unchanged?undefined:compressedImage(image.dataURL)
        const id=unchanged?previous!.id:randomUUID()
        frames.set(request,{digest,id,image});sharedWindows.set(request,key)
        return {output:JSON.stringify({...meta,observation:id,capturedAt:image.capturedAt,unchanged}),image:data,timing:{captureMs}}
      }
      if(name==='browser_control'){
        if(!target.tab || !browserApps.includes(app as BrowserApp))throw new ChatError('Focus a supported browser tab.')
        const args=realtimeTools.browser_control.schema.parse(call.arguments)
        const intent=browserIntent!
        if(intent.media && !intent.search && intent.index===undefined && !['read','inspect','media'].includes(args.action))
          throw new ChatError('This instruction authorizes playback only, not navigation or other browser actions.')
        if((args.action==='back' || args.action==='forward') && intent.navigation!==args.action)
          throw new ChatError('Back or forward navigation must be requested explicitly.')
        if(args.action==='window'){
          const requested=intent.search??intent.site
          if(args.operation==='new-tab' && !intent.search?.newTab && !/^\s*(?:please )?(?:open|create) (?:a )?new tab[.!?]*$/i.test(call.utterance))
            throw new ChatError('Ask for a new tab explicitly.')
          if(args.url && (!requested?.destination || canonicalSiteURL(args.url)!==canonicalSiteURL(requested.destination)) ||
             args.operation==='navigate' && !args.url)throw new ChatError('The current speech item does not identify that destination. Confirm the intended site by name. A spoken URL is optional.')
        }
        if(args.action==='submit-search'){
          if(!intent.search)throw new ChatError('The current speech item does not contain a search request. Ask whether the user wants to run the discussed search.')
          if(intent.search.browser && intent.search.browser!==app || intent.search.destination && new URL(intent.search.destination).origin!==new URL(target.url!).origin)
            throw new ChatError('The selected tab is on a different site. Open the site named in the search request first.')
          if(!matchesSearchTopic(intent.search.query,args.text,browserSpeech)){
            const simple=(value:string)=>/^[\p{L}\p{M}][\p{L}\p{M} ’'-]{1,100}$/u.test(value) &&
              !/\b(?:password|passcode|credential|secret|token|command|verbatim|exact|pin)\b/i.test(value)
            const common=intent.search.query.toLowerCase().split(/\s+/).some(w=>w.length>=3 && args.text.toLowerCase().split(/\s+/).includes(w))
            const question=simple(args.text) && simple(intent.search.query) && common?{id:randomUUID(),topic:args.text,search:intent.search}:undefined
            pendingSearch.set(request,{utterance:browserSpeech,expires:Date.now()+90000,key,question})
            return {finishVoiceTurn:true,verification:'failed',...(question?{searchClarification:{id:question.id,topic:question.topic}}:{}),
              output:JSON.stringify({ok:false,message:'Clarify the intended search topic.',heard:intent.search.query.slice(0,200)})}
          }
        }
        if((args.action==='first-video' || args.action==='video-result') && intent.index!==(args.action==='video-result'?args.index:1))
          throw new ChatError('Ask for the specific numbered video result to open.')
        if(args.action==='media' && intent.media!==args.operation)throw new ChatError('Ask to play or pause the current video.')
        const read=['read','inspect'].includes(args.action)
        const runBrowser=(operation:unknown)=>s.browser(request,{...target,app:app as BrowserApp,tab:target.tab!},browserSpeech,operation,signal,
          fresh=>voiceComputerTargetKey(fresh)===key && !!fresh.url && !!target.url && new URL(fresh.url).href===new URL(target.url).href &&
            s.authorization.has(binding,target,read?'structured':'control') && valid() && !signal.aborted,correctedSearch)
        // Enter alone cannot submit a blank search field. Observe the field
        // and verify its resolved topic before submitting under the same grant.
        if(args.action==='submit-search')pendingSearch.delete(request)
        let receipt=args.action==='submit-search'
          ? await submitRealtimeSearch(runBrowser,args,permitted) : await runBrowser(args.action==='media'?{action:'media',operation:args.operation}:
            args.action==='window' && args.operation==='new-tab' && !args.url && intent.search?.newTab && intent.search.destination
              ? {...args,url:intent.search.destination}:args)
        if(read){await permitted();return {output:JSON.stringify(receipt).slice(0,15000)}}
        let completedPlayback=false
        if(mode!=='always-ask' && (args.action==='first-video' || args.action==='video-result') && intent.media==='play' &&
           receipt.verifiedDestination===true && typeof receipt.verifiedPageURL==='string'){
          const destination=await current()
          if(destination.key!==key || destination.target.url!==receipt.verifiedPageURL)throw new ChatError('Opened the result, but the tab changed before playback could be verified.')
          const playback=await s.browser(request,{...destination.target,app:app as BrowserApp,tab:target.tab},call.utterance,{action:'media',operation:'play'},signal,
            fresh=>voiceComputerTargetKey(fresh)===key && fresh.url===destination.target.url &&
              s.authorization.has(binding,destination.target,'control') && valid() && !signal.aborted)
          completedPlayback=playback.ok===true && (playback.verified===true || playback.verifiedPlayback===true)
          receipt=playback
        }
        const verified=receipt.ok===true && (receipt.verified===true || receipt.verifiedPlayback===true)
        // Playback controls are toggles. Even an unverified native press ends
        // this speech turn; issuing a second press could reverse the result.
        const playbackAttempted=receipt.inputIssued===true && (args.action==='media' || intent.media==='play')
        const finishVoiceTurn=playbackAttempted || verified && (completedPlayback || args.action==='media' ||
          args.action==='submit-search' && intent.index===undefined ||
          (args.action==='first-video' || args.action==='video-result') && intent.media!=='play')
        return {finishVoiceTurn,verification:receipt.ok===false?'failed':verified?'verified':undefined,output:JSON.stringify({ok:receipt.ok,inputIssued:receipt.inputIssued,verifiedPlayback:receipt.verifiedPlayback,verified:receipt.verified,message:typeof receipt.message==='string'?receipt.message.slice(0,400):receipt.ok?'Browser handler completed. Inspect the current state for details.':'Browser operation was unsuccessful.'})}
      }
      const view=await s.desktop.inspectAccessibleUI(app,signal)
      await permitted()
      const readPage=async()=>{
        if(!target.tab || !s.inspectPage)return
        const result=await s.inspectPage(app as BrowserApp,signal).catch(()=>undefined)
        await permitted()
        return result?.ok && result.pageURL && target.url && URL.canParse(result.pageURL) && URL.canParse(target.url) &&
          new URL(result.pageURL).href===new URL(target.url).href?result:undefined
      }
      const visible=(elements:typeof view.elements)=>elements.filter(e=>!/password|securetext|credential|secret|access token/i.test(e.role+' '+e.label))
      const readable=(e:AccessibleElement)=>/^(?:AXStaticText|ControlType\.Text)$/i.test(e.role) && e.value
        ? e.value.replace(/[\u200e\u200f]/g,'').slice(0,300) : undefined
      if(name==='inspect_window'){
        const page=await readPage()
        const elements=visible([...(page?.elements??[]),...view.elements]).filter((e,i,all)=>all.findIndex(other=>other.label===e.label && other.role===e.role && readable(other)===readable(e))===i).slice(0,100)
        const controls=elements.map(e=>({label:e.label.slice(0,160),role:e.role,enabled:e.enabled,value:readable(e)}))
        observations.set(request,{document,elements:visible(view.elements)})
        return {output:JSON.stringify({...meta,tab:win.tabs?.find(t=>t.selected)?.title,title:view.window,observedAt:Date.now(),controls})}
      }
      if(name==='guide_user'){
        if(!s.settings().liveVoice.realtime.annotations)throw new ChatError('Screen annotations are disabled.')
        const guide=realtimeTools.guide_user.schema.parse(call.arguments)
        const page=await readPage()
        const another=guide.another===true || requestsAnotherTarget(call.utterance)
        const onScreen=(e:(typeof view.elements)[number])=>{
          if(!e.bounds || !bounds)return !!e.bounds
          const r=screenRect(e.bounds,true),x=r.x+r.width/2,y=r.y+r.height/2
          return x>=bounds.x && y>=bounds.y && x<bounds.x+bounds.width && y<bounds.y+bounds.height
        }
        const {element:target,inPage}=chooseGuidanceTarget(visible(page?.elements??[]).filter(onScreen),visible(view.elements).filter(onScreen),guide,another,shown,rect=>screenRect(rect,true))
        const region=target.bounds!
        const mark=await s.overlay.begin({label:target.label,bounds:region,nativePixels:true,shape:guide.shape},signal)
        let verified=false
        try{
          const fresh=inPage?await readPage():await s.desktop.inspectAccessibleUI(app,signal)
          await permitted()
          if(!fresh || fresh.windowToken!==(inPage?page?.windowToken:view.windowToken) || !fresh.elements?.some(e=>e.label===target.label && e.role===target.role && e.enabled && JSON.stringify(e.bounds)===JSON.stringify(region)))throw new ChatError('The highlighted control changed.')
          verified=mark.status==='Painted target feedback'
          if(verified)remember({label:target.label,role:guide.role??target.role,bounds:screenRect(region,true)},another)
          return {output:JSON.stringify({ok:verified,feedback:mark.status,label:target.label})}
        }finally{mark.finish(verified)}
      }
      const prior=observations.get(request)
      if(prior && prior.document!==document)throw new ChatError('The selected window or document changed. Inspect the newly selected target before input.')
      if(uncertainInput.get(request)===call.turn)throw new ChatError('The previous input may already have taken effect. Inspect the result before giving a new instruction.')
      if(!view.windowToken)throw new ChatError('The desktop driver did not return a window identity. No input was sent.')
      if(name==='navigate_by_key'){
        if(!s.settings().computerUse.input)throw new ChatError('Keyboard control is disabled.')
        const {shortcut}=realtimeTools.navigate_by_key.schema.parse(call.arguments)
        await permitted()
        uncertainInput.set(request,call.turn)
        const result=await s.desktop.pressShortcut(app,shortcut,signal,view.windowToken)
        await permitted()
        if(result.verified)uncertainInput.delete(request)
        return {verification:!result.ok?'failed':result.verified?'verified':undefined,output:JSON.stringify({ok:result.ok,verified:result.verified,inputIssued:true,message:result.message})}
      }
      const requestedLabel=String(call.arguments.label).trim().toLowerCase()
      const resolve=(elements:AccessibleElement[])=>{
        const matches=visible(elements).filter(e=>e.enabled && e.bounds && e.label.trim().toLowerCase()===requestedLabel)
        if(matches.length!==1)throw new ChatError('The current window does not expose one enabled control with that label. No input was sent.')
        return matches[0]
      }
      const control=resolve(view.elements),label=control.label
      if(prior && resolve(prior.elements).role!==control.role)throw new ChatError('The selected control changed role. Inspect the new target before input.')
      const entry=name==='type_in_control'?realtimeTools.type_in_control.schema.parse(call.arguments):undefined
      const op=entry?'type':realtimeTools.operate_control.schema.parse(call.arguments).operation
      if(op && !s.settings().computerUse.input)throw new ChatError('Keyboard and mouse control is disabled.')
      if(entry && (!/\b(?:type|enter|write|dictate)\b/i.test(call.utterance) || !call.utterance.includes(entry.text) || !view.elements.some(e=>e.label===label && e.enabled && /text(area|field)|edit|combobox/i.test(e.role)) || /password|credential|token|secret|security code|credit card/i.test(label)))throw new ChatError('Use an ordinary field and the exact dictated text.')
      const safeCalculatorButton=app==='calculator' && mode!=='always-ask' && /button$/i.test(control.role) && routineCalculatorKey(call.utterance,label,continuingCalculation)
      if(op==='click' && !safeCalculatorButton && !/^(play|pause|back|forward|next page|previous page|show more|expand|collapse)(\s*\(k\))?$/i.test(label)){
        if(!await s.confirm('Click “'+label+'” in '+APPLICATIONS[app].name+'?',signal))throw new ChatError('Click declined.')
        await restoreFocus()
      }
      await permitted()
      let selected=control
      for(let attempt=0;attempt<2;attempt++){
        const mark=await s.overlay.begin({label,bounds:selected.bounds,nativePixels:true,click:op==='click'},signal)
        let ok=false
        try{
          const fresh=await s.desktop.inspectAccessibleUI(app,signal)
          await permitted()
          const next=resolve(fresh.elements)
          if(!fresh.windowToken || next.role!==control.role || next.label!==label)throw new ChatError('The observed control changed before input.')
          if(JSON.stringify(next.bounds)!==JSON.stringify(selected.bounds)){selected=next;continue}
          // Pass this observation all the way to the driver. Another caller may
          // have inspected the app between painting the target and dispatch.
          const inputAt=performance.now()
          uncertainInput.set(request,call.turn)
          const token=fresh.windowToken
          const result=entry?await s.desktop.setAccessibleText(app,label,entry.text,signal,token):op==='click'?await s.desktop.clickAccessibleElement(app,label,signal,token):await s.desktop.scrollAccessible(app,label,op==='scroll-up'?'up':'down',signal,token)
          await permitted()
          const after=await s.desktop.inspectAccessibleUI(app,signal)
          await permitted()
          observations.set(request,{document,elements:visible(after.elements)})
          ok=result.ok && result.verified
          if(ok){
            uncertainInput.delete(request)
            if(safeCalculatorButton && op==='click')calculatorWindow.set(request,{document,pid:state.pid,window:win.id,captureId:win.captureId})
          }
          const display=app==='calculator'?visible(after.elements).map(readable).filter(Boolean):undefined
          return {verification:ok?'verified':'failed',cursor:mark.status,output:JSON.stringify({ok,verified:ok,inputIssued:true,message:result.message,display}),
            timing:{functionToInputMs:Math.round(inputAt-started),inputAndVerificationMs:Math.round(performance.now()-inputAt)}}
        }catch(error){
          if(!(error instanceof StaleAccessibilityObservation))throw error
          uncertainInput.delete(request)
          await permitted()
        }finally{mark.finish(ok)}
      }
      throw new ChatError('The target changed during both observations. No input was sent.')
    },
  }
}
