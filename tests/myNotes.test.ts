// @vitest-environment node
import { afterEach, expect, it } from 'vitest'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { MyNotesStore } from '../electron/main/meetings/myNotesStore'
import { voiceHistoryCipher } from '../electron/main/voice/voiceHistoryCipher'
import { noteAsMarkdown } from '../shared/myNotes'
import type { MeetingNotebook } from '../shared/meetings'

const cleanup: string[] = []
afterEach(async () => {await Promise.all(cleanup.splice(0).map(dir => rm(dir,{recursive:true,force:true})))})
async function fixture() {
  const path = await mkdtemp(join(tmpdir(), 'athena-my-notes-'))
  cleanup.push(path)
  let password: string|null = null
  const cipher = voiceHistoryCipher({getPassword:async()=>password,setPassword:async s=>{password=s}}, {open:()=>{throw Error('Invalid key')}})
  const meetings: MeetingNotebook[] = []
  const reopen = () => new MyNotesStore(path,cipher,async()=>meetings)
  return {path, store:reopen(), reopen, meetings}
}
it('preserves Markdown, pins and rapid edits on reopening an encrypted notebook', async () => {
  const {path,store,reopen} = await fixture()
  const note = await store.create()
  await Promise.all([store.edit(note.id,{title:'Sketch #1',body:'A draft'}), store.edit(note.id,{pinned:true}), store.edit(note.id,{body:'## Plan\n\n- [x] Ready\n'})])
  const [saved] = await reopen().list()
  expect(saved).toMatchObject({id:note.id,title:'Sketch #1',pinned:true,body:'## Plan\n\n- [x] Ready\n'})
  const raw = await readFile(join(path,note.id+'.json'),'utf8')
  expect(raw).not.toMatch(/Sketch|Plan|Ready/)
  expect(noteAsMarkdown(saved)).toBe('# Sketch \\#1\n\n## Plan\n\n- [x] Ready\n')
})
it('retains edits to previous meeting notes while Athena adds new evidence', async () => {
  const {path,store,reopen,meetings} = await fixture()
  const meeting:MeetingNotebook = {id:randomUUID(),title:'Stand-up',notes:'## Meeting summary\n\nAn early decision.',entries:[],createdAt:25}
  meetings.push(meeting)
  const [initial] = await store.list()
  await store.edit(initial.id,{body:'My revised summary.',basis:initial.basis,title:'Planning'})
  meeting.entries.push({id:randomUUID(),title:'Shared slide',text:'Revision 42.',createdAt:100})
  const [updated] = await reopen().list()
  expect(updated.body).toBe('My revised summary.\n\n## Shared slide\n\nRevision 42.')
  expect(updated.title).toBe('Planning')
  await store.removeMeeting(initial.id)
  await expect(readFile(join(path,initial.id+'.json'))).rejects.toMatchObject({code:'ENOENT'})
})
it('keeps edits made to a temporary floating meeting in memory',async()=>{
  const {path,store,reopen,meetings}=await fixture()
  meetings.push({id:randomUUID(),title:'Temporary',notes:'Private material.',entries:[],temporary:true,createdAt:23})
  const [meeting]=await store.list()
  await store.edit(meeting.id,{body:'Private edit.',basis:meeting.basis,pinned:true})
  expect((await store.list())[0].body).toBe('Private edit.')
  await expect(readFile(join(path,meeting.id+'.json'))).rejects.toMatchObject({code:'ENOENT'})
  expect((await reopen().list())[0].body).toBe('Private material.')
})
it('deletes the selected manual note and rejects late edits', async () => {
  const {path,store,reopen} = await fixture()
  const deleted = await store.create()
  const kept = await store.create()
  await store.delete(deleted.id)
  await expect(store.edit(deleted.id,{title:'Late edit'})).rejects.toThrow('no longer available')
  await expect(readFile(join(path,deleted.id+'.json'))).rejects.toMatchObject({code:'ENOENT'})
  expect((await reopen().list()).map(note => note.id)).toEqual([kept.id])
})
it('keeps a meeting note deleted after reopening and receiving new meeting material', async () => {
  const {store,reopen,meetings} = await fixture()
  const meeting = {id:randomUUID(),title:'Stand-up',notes:'Original meeting notes.',entries:[],createdAt:25}
  meetings.push(meeting)
  const [note] = await store.list()
  await store.edit(note.id,{body:'Private rewrite.',basis:note.basis})
  await store.delete(note.id)
  meeting.notes = 'New meeting notes.'
  const restarted = reopen()
  expect(await restarted.list()).toEqual([])
  await expect(restarted.edit(note.id,{pinned:true})).rejects.toThrow('no longer available')
  expect(meetings).toEqual([meeting])
})
