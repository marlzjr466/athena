import { randomUUID } from 'node:crypto'
import { ChatError } from '../ai/AIProvider'
import type { CodexBrowserTarget } from './codexComputerTools'

export type VoiceComputerTarget=Omit<CodexBrowserTarget,'app'> & (
  {app:CodexBrowserTarget['app'];applicationName?:undefined} |
  {app:`installed:${string}`;applicationName:string}
)
export type VoiceComputerScope = 'control' | 'structured' | 'snapshot'
export type VoiceComputerApprovalMode = 'always-ask' | 'trusted-session' | 'trusted-applications' | 'full-access'
export type VoiceComputerBinding = { owner: string; thread: string; account: string; model: string }
type Grant = { binding: VoiceComputerBinding; target: VoiceComputerTarget; scopes: Set<VoiceComputerScope>; created: number; expires: number; mode: VoiceComputerApprovalMode; standing:boolean }
type Preferences = {mode:VoiceComputerApprovalMode;timeoutMinutes:number;trusted:boolean;autoShare?:readonly ('structured'|'snapshot')[]}
export type VoiceComputerConsent = {
  target: VoiceComputerTarget
  model: string
  requested: readonly VoiceComputerScope[]
  timeoutMinutes: number
}

export function voiceComputerTargetKey(target:VoiceComputerTarget) {
  if(target.pid<=0 || !target.window)return
  const url=target.url && URL.canParse(target.url) ? new URL(target.url) : undefined
  if(target.tab && (!url || !['http:','https:'].includes(url.protocol) || url.username || url.password))return
  return JSON.stringify([target.app,target.pid,target.window,target.tab??null,url?.origin??null])
}

export class ComputerScopeNotGranted extends ChatError {}

/** One authority for routine input and the two independent data permissions. */
export class VoiceComputerAuthorization {
  private grants=new Map<string,Grant>()
  private pending=new Map<string,Promise<void>>()
  private generation=0
  constructor(
    private preferences:(app?:VoiceComputerTarget['app'],model?:string)=>Preferences,
    private prompt:(request:VoiceComputerConsent,signal:AbortSignal)=>Promise<ReadonlySet<VoiceComputerScope>|undefined>,
    private record?:(event:{id:string;status:'completed'|'denied';scopes:VoiceComputerScope[];waitMs:number})=>void,
  ){}

  private key(binding:VoiceComputerBinding,target:VoiceComputerTarget){
    const identity=voiceComputerTargetKey(target)
    if(identity)return JSON.stringify([binding.owner,binding.thread,binding.account,binding.model,identity])
  }

  private standingScopes(settings:Preferences):VoiceComputerScope[]{
    if(settings.mode==='full-access')return ['control',...settings.autoShare??[]]
    return settings.mode==='trusted-applications' && settings.trusted?['control']:[]
  }

  private get(key:string, mode=this.preferences().mode){
    const grant=this.grants.get(key)
    if(grant && grant.mode===mode){
      const settings=this.preferences(grant.target.app,grant.binding.model)
      if(Math.min(grant.expires,grant.created+settings.timeoutMinutes*60_000)>Date.now() &&
        (!grant.standing || [...grant.scopes].every(scope=>this.standingScopes(settings).includes(scope))))return grant
    }
    this.grants.delete(key)
  }

  has(binding:VoiceComputerBinding,target:VoiceComputerTarget,scope:VoiceComputerScope){
    const key=this.key(binding,target)
    return !!key && this.get(key)?.scopes.has(scope)===true
  }

  async require(binding:VoiceComputerBinding,target:VoiceComputerTarget,scopes:readonly VoiceComputerScope[],signal:AbortSignal,revalidate:()=>Promise<boolean>):Promise<void>{
    signal.throwIfAborted()
    const key=this.key(binding,target)
    if(!key)throw new ChatError('Select an identifiable application window or browser tab before authorizing computer use.')
    const settings=this.preferences(target.app,binding.model)
    const active=this.get(key,settings.mode)
    if(active){
      if(scopes.every(scope=>active.scopes.has(scope)))return
      if(!active.standing)throw new ComputerScopeNotGranted('This sharing scope was not approved for the selected window. Existing authorized controls are still available.')
    }
    const another=this.pending.get(key)
    if(another){await another;return this.require(binding,target,scopes,signal,revalidate)}
    const generation=this.generation
    const task=(async()=>{
      const id=randomUUID(), start=performance.now()
      const policyScopes=this.standingScopes(settings)
      const standing=scopes.every(scope=>policyScopes.includes(scope))
      const chosen=standing
        ? new Set(policyScopes)
        : await this.prompt({target,model:binding.model,requested:scopes,timeoutMinutes:settings.timeoutMinutes},signal)
      const stillValid=await revalidate()
      signal.throwIfAborted()
      const fresh=this.preferences(target.app,binding.model)
      if(!stillValid || generation!==this.generation || fresh.mode!==settings.mode || standing && !policyScopes.every(scope=>this.standingScopes(fresh).includes(scope)))
        throw new ChatError('The automation target or authorization changed while consent was pending.')
      const approved=new Set<VoiceComputerScope>(['control','structured','snapshot'].filter(scope=>chosen?.has(scope as VoiceComputerScope)) as VoiceComputerScope[])
      const granted=!!approved.size && scopes.every(scope=>approved.has(scope))
      this.record?.({id,status:granted?'completed':'denied',scopes:[...approved],waitMs:Math.round(performance.now()-start)})
      const created=Date.now()
      if(approved.size)this.grants.set(key,{binding,target,scopes:approved,created,expires:created+settings.timeoutMinutes*60_000,mode:settings.mode,standing})
      if(!granted)throw new ChatError('The required computer-use scope was declined.')
    })()
    this.pending.set(key,task)
    try{await task}finally{if(this.pending.get(key)===task)this.pending.delete(key)}
  }

  revoke(owner?:string){
    this.generation++
    for(const [key,value] of this.grants)if(!owner || value.binding.owner===owner)this.grants.delete(key)
  }

  status(){
    return [...this.grants.keys()].flatMap(key=>{
      const grant=this.get(key)
      return grant ? [{app:grant.target.app, model:grant.binding.model, scopes:[...grant.scopes], expires:grant.expires}] : []
    })
  }
}
