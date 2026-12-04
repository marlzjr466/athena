import { mkdir, readFile, writeFile, rename, readdir, appendFile, rm, truncate } from 'node:fs/promises'
import { Readable } from 'node:stream'
import { createReadStream } from 'node:fs'
import { join, dirname } from 'node:path'
import { randomUUID } from 'node:crypto'
import { meetingPreferencesSchema, type MeetingSession, type MeetingSegment, type MeetingNotebook } from '../../../shared/meetings'
import { meetingNotebook } from '../../../shared/meetingNotebook'
export class MeetingRepository {
  private writes = Promise.resolve()
  private volatile = new Set<string>()
  private protectedIds = new Set<string>()
  constructor(readonly root: string, private cipher?: {prepare():Promise<void>;seal(text:string):string;open(text:string):string}) {}
  private notesPath(id:string) {
    if(!/^[a-f\d-]{36}$/i.test(id))throw new Error('Invalid meeting reference')
    return join(this.root,'notebook',id+'.json')
  }
  async prepareNotes(){
    if(!this.cipher)throw new Error('Encrypted meeting notes are unavailable on this device.')
    await this.cipher.prepare()
  }
  async writeNotebook(note:MeetingNotebook){
    const text=JSON.stringify(note),path=this.notesPath(note.id)
    const write=this.writes.catch(()=>{}).then(async()=>{
      await this.prepareNotes()
      await mkdir(dirname(path),{recursive:true,mode:0o700})
      await writeFile(path+'.tmp',JSON.stringify({sealed:this.cipher!.seal(text)}),{mode:0o600})
      await rename(path+'.tmp',path)
    })
    this.writes=write
    await write
  }
  async notebooks():Promise<MeetingNotebook[]>{
    const notes=new Map<string,MeetingNotebook>()
    // Older saved meetings already contain generated notes in their metadata.
    // Reading a notebook never opens a session or replays its transcript journal.
    for(const id of await readdir(this.root).catch(()=>[])){
      if(!/^[a-f\d-]{36}$/i.test(id))continue
      try {
        const session=await this.decode(id,await readFile(this.path(id,'session.json'),'utf8'))
        if(session.id!==id)continue
        const note=meetingNotebook(session)
        if(note)notes.set(id,note)
      }catch{/* Preserve unreadable legacy recordings. */}
    }
    for(const file of await readdir(join(this.root,'notebook')).catch(()=>[])){
      if(!/^[a-f\d-]{36}\.json$/i.test(file))continue
      const id=file.slice(0,-5)
      const {sealed}=JSON.parse(await readFile(this.notesPath(id),'utf8'))
      await this.prepareNotes()
      const note=JSON.parse(this.cipher!.open(sealed)) as MeetingNotebook
      if(note.id===id)notes.set(id,note)
    }
    return [...notes.values()]
  }
  directory(id:string) { if(!/^[a-f\d-]{36}$/i.test(id))throw new Error('Invalid meeting reference');return join(this.root,this.volatile.has(id)?'.temporary-'+id:id) }
  async cleanupTemporary(){
    for(const name of await readdir(this.root).catch(()=>[]))if(/^\.temporary-[a-f\d-]{36}$/i.test(name))await rm(join(this.root,name),{recursive:true,force:true})
  }
  private async encode(id:string, text:string){
    if(!this.protectedIds.has(id))return text
    if(!this.cipher)throw new Error('Secure meeting history storage is unavailable.')
    await this.cipher.prepare();return JSON.stringify({sealed:this.cipher.seal(text)})
  }
  private async decode(id:string,text:string){
    const value=JSON.parse(text)
    if(typeof value?.sealed!=='string')return value
    if(!this.cipher)throw new Error('Secure meeting history storage is unavailable.')
    await this.cipher.prepare();this.protectedIds.add(id);return JSON.parse(this.cipher.open(value.sealed))
  }
  path(id: string, file: string) { if (!/^[a-f\d-]{36}$/i.test(id) || !/^[a-zA-Z0-9.-]+$/.test(file)) throw new Error('Invalid meeting reference'); return join(this.directory(id), file) }
  async create(title: string, template: MeetingSession['preferences']['template'], awareness=false, keepHistory=false) {
    const s: MeetingSession = { id: randomUUID(), title, createdAt: Date.now(), status: 'ready', preferences: meetingPreferencesSchema.parse({ template }), speakers: { microphone: 'You (microphone)', system: 'Remote audio (speakers unassigned)' }, draft: '', notes: '', segments: [], answers: [], screenReferences: [] }
    if(awareness){
      s.awareness=true;s.keepHistory=keepHistory;s.speakers.system='Meeting participants';s.preferences.partialTranscripts=true
      if(keepHistory)this.protectedIds.add(s.id)
      else this.volatile.add(s.id)
    }
    await this.save(s); return s
  }
  async save(s: MeetingSession) {
    if(this.volatile.has(s.id)){await mkdir(this.directory(s.id),{recursive:true,mode:0o700});return}
    const { segments: _, ...metadata } = s
    const json = JSON.stringify(metadata), id = s.id
    const write = this.writes.catch(() => {}).then(async () => { await mkdir(join(this.root,id), {recursive:true,mode:0o700}); const p=this.path(id,'session.json'); await writeFile(p+'.tmp',await this.encode(id,json),{mode:0o600}); await rename(p+'.tmp',p) })
    this.writes = write; return write
  }
  async segment(id: string, value: MeetingSegment) { if(this.volatile.has(id))return
    const json=JSON.stringify(value)
    const write=this.writes.catch(()=>{}).then(async()=>{await appendFile(this.path(id,'transcript.jsonl'),await this.encode(id,json)+'\n',{mode:0o600})})
    this.writes=write;await write }
  async load(id: string): Promise<MeetingSession> {
    const s = await this.decode(id,await readFile(this.path(id, 'session.json'), 'utf8')) as MeetingSession
    if (s.id !== id) throw new Error('Meeting reference mismatch')
    s.preferences = meetingPreferencesSchema.parse(s.preferences)
    const map = new Map<string, MeetingSegment>()
    const journal = await readFile(this.path(id, 'transcript.jsonl'), 'utf8').catch((error: NodeJS.ErrnoException) => { if(error.code==='ENOENT')return ''; throw error })
    const lines = journal.split('\n')
    for (let i = 0; i < lines.length; i++) { if (!lines[i]) continue; try { const v = await this.decode(id,lines[i]) as MeetingSegment; map.set(v.id, v) } catch { if (i < lines.length - 2) throw new Error('Transcript journal damaged. Original files preserved.');
      await writeFile(this.path(id, `recovered-tail-${Date.now()}.txt`), lines.slice(i).join('\n'), {mode:0o600});
      await truncate(this.path(id,'transcript.jsonl'),Buffer.byteLength(lines.slice(0,i).join('\n')+(i?'\n':'')));
      break; } }
    if(journal && !journal.endsWith('\n') && lines.at(-1)) { try { JSON.parse(lines.at(-1)!); await appendFile(this.path(id,'transcript.jsonl'),'\n') } catch { /* tail was archived above */ } }
    s.segments = [...map.values()].sort((a,b) => a.start - b.start)
    for (const a of s.answers) if (a.status === 'streaming') a.status = 'stopped'
    if (s.status === 'recording' || s.status === 'paused') s.status = 'interrupted'
    for (const v of s.segments) if (v.status === 'pending') { v.status = 'error'; v.error = 'Interrupted. Retry local transcription.' }
    return s
  }
  async list() { await mkdir(this.root, { recursive: true, mode: 0o700 }); const result = []; for (const id of await readdir(this.root)) { if (!/^[a-f\d-]{36}$/i.test(id)) continue; try { const s = await this.decode(id,await readFile(this.path(id,'session.json'),'utf8')); result.push({ id, title: String(s.title), createdAt: Number(s.createdAt), status: s.status as MeetingSession['status'] }) } catch { /* Unreadable sessions remain on disk for recovery. */ } } return result.sort((a,b) => b.createdAt-a.createdAt) }
  async writeAsset(id:string,file:string,data:Uint8Array){
    const payload=this.protectedIds.has(id)?await this.encode(id,JSON.stringify(Buffer.from(data).toString('base64'))):data
    await writeFile(this.path(id,file),payload,{mode:0o600})
  }
  async readAsset(id:string,file:string){
    const data=await readFile(this.path(id,file))
    return this.protectedIds.has(id)?Buffer.from(await this.decode(id,data.toString('utf8')),'base64'):data
  }
  assetStream(id:string,file:string){
    if(!this.protectedIds.has(id))return createReadStream(this.path(id,file))
    const load=()=>this.readAsset(id,file)
    return Readable.from((async function*(){yield await load()})())
  }
  async discardTemporary(s?:MeetingSession){if(s && this.volatile.has(s.id))await this.removeSession(s.id)}
  private async removeSession(id:string){await this.writes.catch(()=>{});await rm(dirname(this.path(id,'session.json')),{recursive:true,force:true});this.volatile.delete(id);this.protectedIds.delete(id)}
  async delete(id:string){await this.removeSession(id);await rm(this.notesPath(id),{force:true})}
}
