import {describe,it,expect,vi} from 'vitest'
import {voiceHistoryCipher} from '../electron/main/voice/voiceHistoryCipher'

describe('voice history across signed app restarts',()=>{
  it('opens legacy history once and restores its replacement with the broker key',async()=>{
    let saved:string|null=null
    const entry={getPassword:vi.fn(async()=>saved),setPassword:vi.fn(async(value:string)=>{saved=value})}
    const legacy={open:vi.fn(()=> 'existing history')}
    const first=voiceHistoryCipher(entry,legacy)
    await Promise.all([first.prepare(),first.prepare()])
    const sealed=first.seal(first.open('original'))
    const next=voiceHistoryCipher(entry,legacy)
    await next.prepare()
    expect(next.open(sealed)).toBe('existing history')
    expect(legacy.open).toHaveBeenCalledTimes(1)
    expect(entry.setPassword).toHaveBeenCalledTimes(1)
    const [prefix,body]=sealed.split(':'),changed=Buffer.from(body,'base64')
    changed[13]^=1
    expect(()=>next.open(prefix+':'+changed.toString('base64'))).toThrow()
  })
})
