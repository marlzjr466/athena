import { describe, expect, it, vi } from 'vitest'
import { deferredSecureStorage } from '../electron/main/permissions/deferredSecureStorage'

const fixture=()=>({
  isEncryptionAvailable:vi.fn(()=>true),
  getSelectedStorageBackend:vi.fn(()=> 'basic_text'),
  encryptString:vi.fn((value:string)=>Buffer.from('fixture:'+value)),
  decryptString:vi.fn((value:Buffer)=>value.toString().slice(8)),
})
describe('deferred secure storage',()=>{
  it('does not probe macOS Keychain on construction and preserves the encrypted wire format',()=>{
    const native=fixture(),codec=deferredSecureStorage(native,'darwin')!
    expect(native.isEncryptionAvailable).not.toHaveBeenCalled()
    const sealed=codec.seal('hello')
    expect(sealed).toBe(Buffer.from('fixture:hello').toString('base64'))
    expect(codec.open(sealed)).toBe('hello')
  })
  it('fails closed when Keychain is unavailable, with no plaintext fallback',()=>{
    const native=fixture(),codec=deferredSecureStorage(native,'darwin')!
    native.isEncryptionAvailable.mockReturnValue(false)
    expect(()=>codec.seal('hello')).toThrow('macOS secure storage is unavailable')
    expect(native.encryptString).not.toHaveBeenCalled()
    expect(deferredSecureStorage(fixture(),'linux',true)).toBeUndefined()
  })
})
