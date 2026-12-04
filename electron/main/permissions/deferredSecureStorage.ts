/** Do not touch Keychain merely to create a journal or voice-memory object.
 * Preserve Electron's encrypted file format and never fall back to plaintext. */
export function deferredSecureStorage(storage:{
  isEncryptionAvailable():boolean
  getSelectedStorageBackend():string
  encryptString(value:string):Buffer
  decryptString(value:Buffer):string
},platform:NodeJS.Platform,requireStrongLinux=false){
  const available=()=>storage.isEncryptionAvailable() &&
    (!requireStrongLinux || platform!=='linux' || storage.getSelectedStorageBackend()!=='basic_text')
  // Keep the same optional-store behavior off macOS. The macOS availability
  // probe initializes Electron's OS crypt backend and can display a prompt.
  if(platform!=='darwin' && !available())return
  const check=()=>{if(platform==='darwin' && !available())throw new Error('macOS secure storage is unavailable.')}
  return {
    seal(text:string){check();return storage.encryptString(text).toString('base64')},
    open(text:string){check();return storage.decryptString(Buffer.from(text,'base64'))},
  }
}
