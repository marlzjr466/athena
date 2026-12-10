import {describe, expect, it} from 'vitest'
import {browserTargetKey, ChatComputerBudget} from '../electron/main/ai/chatComputerBudget'

const target={app:'chrome' as const,pid:7,window:'window',tab:'tab',url:'https://example.test/form'}
const tool='athena_browser_action', objective='Verify the existing form', engine='Codex cua_repl.js'
const ok=JSON.stringify({ok:true,verified:true})
describe('chat computer operation accounting',()=>{
  it('counts dispatches once, restores the pending step and protects completed input',()=>{
    const budget=new ChatComputerBudget(2)
    const begin=(b:ChatComputerBudget,action:string,label?:string)=>b.begin(tool,{action,label},target,objective,engine)
    budget.finish(begin(budget,'inspect'),ok)
    budget.finish(begin(budget,'click','Submit'),ok)
    expect(()=>begin(budget,'read')).toThrow('2/2')
    const checkpoint=budget.pending!
    expect(checkpoint).toMatchObject({safe:true,pending:'browser read',used:2,maximum:2})
    const restored=new ChatComputerBudget(2,checkpoint)
    expect(()=>begin(restored,'click','Submit')).toThrow('already attempted')
    restored.finish(begin(restored,'read'),ok)
    expect(restored.resumedOperationVerified).toBe(true)
    expect(restored.used).toBe(1)
    expect(browserTargetKey({...target,tab:'changed'})).not.toBe(checkpoint.pin)
    expect(browserTargetKey({...target,url:target.url+'?new'})).not.toBe(checkpoint.pin)
    expect(JSON.stringify(checkpoint)).not.toContain(target.url)
  })
  it('credits cached registry receipts and refuses automatic continuation for uncertain input',()=>{
    const b=new ChatComputerBudget(2)
    const begin=(action:string)=>b.begin(tool,{action},target,objective,engine)
    b.finish(begin('click'),JSON.stringify({ok:true,duplicate:true}))
    expect(b.used).toBe(0)
    b.finish(begin('click'))
    b.finish(begin('inspect'),ok)
    expect(()=>begin('read')).toThrow()
    expect(b.pending?.safe).toBe(false)
  })
  it('reports consecutive failures separately from the operation limit', () => {
    const budget = new ChatComputerBudget(400)
    for (let i = 0; i < 4; i++) budget.finish(budget.begin(tool, {action:'inspect'}, target, objective, engine), '{"ok":false}')
    expect(budget.used).toBe(4)
    expect(budget.pending).toBeUndefined()
    expect(() => budget.begin(tool, {action:'inspect'}, target, objective, engine)).toThrow('four consecutive failures')
  })
  it('stops unchanged reads and respects provider limits without opening a new turn',()=>{
    const b=new ChatComputerBudget(30)
    for(let i=0;i<6;i++)b.finish(b.begin(tool,{action:'read'},target,objective,engine),ok)
    expect(()=>b.begin(tool,{action:'read'},target,objective,engine)).toThrow('six identical observations')
    const provider=new ChatComputerBudget(2)
    provider.stopForProvider('Native quota exhausted')
    expect(()=>provider.begin(tool,{},target,objective,engine)).toThrow('Native quota exhausted')
    expect(provider.pending).toBeUndefined()
  })
})
