import { describe, expect, it, vi } from 'vitest'
import { VoiceComputerAuthorization, type VoiceComputerApprovalMode, type VoiceComputerScope } from '../electron/main/desktop/voiceComputerAuthorization'
import type { CodexBrowserTarget } from '../electron/main/desktop/codexComputerTools'

const identity={owner:'voice:session',thread:'native-thread',account:'selected-account',model:'gpt-6.2-sol'}
const tab:CodexBrowserTarget={app:'chrome',pid:341,window:'w',tab:'t',url:'https://example.org/watch?v=1'}
const active=()=>new AbortController().signal
const revalidate=async()=>true

describe('Codex voice authorization',()=>{
  it('keeps one grant across same-origin page changes and preserves independent data scopes',async()=>{
    const prompt=vi.fn(async()=>new Set<VoiceComputerScope>(['control','structured']))
    const policy=new VoiceComputerAuthorization(()=>({mode:'trusted-session',timeoutMinutes:15,trusted:false}),prompt)
    await policy.require(identity,tab,['control','structured'],active(),revalidate)
    await policy.require(identity,{...tab,url:'https://example.org/watch?v=2'},['control'],active(),revalidate)
    expect(policy.has(identity,tab,'snapshot')).toBe(false)
    await expect(policy.require(identity,tab,['snapshot'],active(),revalidate)).rejects.toThrow('was not approved')
    expect(prompt).toHaveBeenCalledTimes(1)
    expect(policy.has({...identity,model:'other'},tab,'structured')).toBe(false)
    expect(policy.has({...identity,account:'different'},tab,'structured')).toBe(false)
    expect(policy.has({...identity,thread:'other'},tab,'control')).toBe(false)
    expect(policy.has(identity,{...tab,tab:'other'},'control')).toBe(false)
    expect(policy.has(identity,{...tab,url:'https://different.org'},'control')).toBe(false)
  })

  it('rechecks expiry, setting changes and revocation at use time',async()=>{
    const now=vi.spyOn(Date,'now').mockReturnValue(1000)
    let mode:VoiceComputerApprovalMode='trusted-session',minutes=15
    const prompt=vi.fn(async()=>new Set<VoiceComputerScope>(['control']))
    const policy=new VoiceComputerAuthorization(()=>({mode,timeoutMinutes:minutes,trusted:false}),prompt)
    try{
      await policy.require(identity,tab,['control'],active(),revalidate)
      expect(policy.has(identity,tab,'control')).toBe(true)
      minutes=1;now.mockReturnValue(61_000)
      expect(policy.has(identity,tab,'control')).toBe(false)
      await policy.require(identity,tab,['control'],active(),revalidate)
      mode='always-ask'
      expect(policy.has(identity,tab,'control')).toBe(false)
      mode='trusted-session'
      await policy.require(identity,tab,['control'],active(),revalidate)
      policy.revoke(identity.owner)
      expect(policy.has(identity,tab,'control')).toBe(false)
    }finally{now.mockRestore()}
  })

  it('serializes a shared consent and ignores approval after the lease was revoked',async()=>{
    let finish!:(chooses:ReadonlySet<VoiceComputerScope>)=>void
    const prompt=vi.fn(()=>new Promise<ReadonlySet<VoiceComputerScope>>(resolve=>{finish=resolve}))
    const policy=new VoiceComputerAuthorization(()=>({mode:'trusted-session',timeoutMinutes:15,trusted:false}),prompt)
    const first=policy.require(identity,tab,['control'],active(),revalidate)
    const second=policy.require(identity,tab,['structured'],active(),revalidate)
    policy.revoke(identity.owner)
    finish(new Set(['control','structured']))
    await expect(first).rejects.toThrow('changed while consent was pending')
    await expect(second).rejects.toThrow('changed while consent was pending')
    expect(prompt).toHaveBeenCalledTimes(1)
    expect(policy.status()).toEqual([])
  })

  it('persistent modes never equate a trusted app or Full Access with data consent',async()=>{
    let mode:VoiceComputerApprovalMode='trusted-applications',trusted=true
    const prompt=vi.fn(async()=>new Set<VoiceComputerScope>([]))
    const policy=new VoiceComputerAuthorization(()=>({mode,timeoutMinutes:15,trusted}),prompt)
    await policy.require(identity,tab,['control'],active(),revalidate)
    expect(prompt).not.toHaveBeenCalled()
    expect(policy.has(identity,tab,'structured')).toBe(false)
    trusted=false
    expect(policy.has(identity,tab,'control')).toBe(false)
    mode='full-access'
    await expect(policy.require(identity,tab,['snapshot'],active(),revalidate)).rejects.toThrow('scope was declined')
    expect(prompt).toHaveBeenCalledTimes(1)
    expect(policy.status()).toEqual([])
  })
  it('automatically authorizes the selected Realtime scopes per verified target, with no dialogs across turns and windows',async()=>{
    const model='gpt-realtime-2.1',realtime={...identity,model}
    let autoShare:Array<'structured'|'snapshot'>=['structured','snapshot']
    const prompt=vi.fn(async()=>new Set<VoiceComputerScope>())
    const verify=vi.fn(async()=>true)
    const policy=new VoiceComputerAuthorization((_app,modelId)=>({mode:'full-access',timeoutMinutes:15,trusted:false,autoShare:model===modelId?autoShare:[]}),prompt)
    for(const target of [tab,{...tab,window:'second',tab:'other',url:'https://example.net/'}]){
      for(const scope of ['control','structured','snapshot'] as const)await policy.require(realtime,target,[scope],active(),verify)
    }
    expect(prompt).not.toHaveBeenCalled()
    expect(verify).toHaveBeenCalledTimes(2)
    expect(policy.has(identity,tab,'structured')).toBe(false)
    await expect(policy.require(identity,tab,['snapshot'],active(),verify)).rejects.toThrow('declined')
    autoShare=['structured']
    expect(policy.has(realtime,tab,'snapshot')).toBe(false)
    await policy.require(realtime,tab,['structured'],active(),verify)
    await expect(policy.require(realtime,tab,['snapshot'],active(),verify)).rejects.toThrow('declined')
    expect(prompt).toHaveBeenCalledTimes(2)
  })
  it('rejects a standing grant revoked while the target is being validated',async()=>{
    const policy=new VoiceComputerAuthorization(()=>({mode:'full-access',timeoutMinutes:15,trusted:false,autoShare:['snapshot']}),vi.fn())
    await expect(policy.require(identity,tab,['snapshot'],active(),async()=>{policy.revoke();return true})).rejects.toThrow('authorization changed')
    expect(policy.status()).toEqual([])
  })
})
