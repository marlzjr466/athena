import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'

type KeyEntry = {getPassword():Promise<string|null>;setPassword(value:string):Promise<void>}
const prefix='athena-voice-v1:'

// The signed credential service owns this per-profile Keychain item. A rebuilt
// Electron executable only needs its old Safe Storage access during migration.
export function voiceHistoryCipher(entry:KeyEntry,legacy:{open(value:string):string}) {
  let key:Buffer|undefined, loading:Promise<void>|undefined
  function prepare(){
    return loading??=(async()=>{
      const saved=await entry.getPassword()
      if(saved!==null && !/^[0-9a-f]{64}$/.test(saved))throw new Error('The voice history key is unavailable.')
      const next=saved===null?randomBytes(32):Buffer.from(saved,'hex')
      if(saved===null)await entry.setPassword(next.toString('hex'))
      key=next
    })().catch(error=>{loading=undefined;throw error})
  }
  return {
    prepare,
    seal(text:string){
      if(!key)throw new Error('Voice history is locked.')
      const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv)
      const encrypted=Buffer.concat([cipher.update(text,'utf8'),cipher.final()])
      return prefix+Buffer.concat([iv,cipher.getAuthTag(),encrypted]).toString('base64')
    },
    open(text:string){
      if(!text.startsWith(prefix))return legacy.open(text)
      if(!key)throw new Error('Voice history is locked.')
      const record=Buffer.from(text.slice(prefix.length),'base64')
      if(record.length<28)throw new Error('Invalid voice history.')
      const cipher=createDecipheriv('aes-256-gcm',key,record.subarray(0,12))
      cipher.setAuthTag(record.subarray(12,28))
      return Buffer.concat([cipher.update(record.subarray(28)),cipher.final()]).toString('utf8')
    },
  }
}
