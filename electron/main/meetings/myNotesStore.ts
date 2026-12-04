import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { MeetingNotebook } from '../../../shared/meetings'
import type { MeetingNoteBasis, MyNote, NotePatch } from '../../../shared/myNotes'
import type { MeetingRepository } from './meetingRepository'

type NoteRecord = Omit<MyNote, 'body'|'temporary'> & { body?: string; meeting: boolean; deleted?: false }
type DeletedMeetingNote = { id: string; meeting: true; deleted: true }
type StoredNote = NoteRecord | DeletedMeetingNote
type Cipher = ConstructorParameters<typeof MeetingRepository>[1]

function materialize(meeting: MeetingNotebook, record?: NoteRecord): MyNote {
  const entries = [...meeting.entries].sort((a, b) => a.createdAt - b.createdAt)
  const digest = createHash('sha256').update(meeting.notes).digest('hex')
  const basis: MeetingNoteBasis = { digest, entries: entries.map(entry => entry.id) }
  const included = new Set(record?.basis?.entries)
  const parts = [record?.body, record?.basis?.digest !== digest ? meeting.notes : '']
  for (const entry of entries) {
    if (included.has(entry.id)) continue
    const heading = '## ' + entry.title
    parts.push(entry.text.split('\n', 1)[0] === heading ? entry.text : heading + '\n\n' + entry.text)
  }
  return {
    id: meeting.id, title: record?.title ?? meeting.title, body: parts.filter(Boolean).join('\n\n'),
    createdAt: meeting.createdAt, updatedAt: Math.max(record?.updatedAt ?? 0, meeting.updatedAt ?? meeting.createdAt, entries.at(-1)?.createdAt ?? 0),
    pinned: record?.pinned ?? false, temporary: meeting.temporary, basis,
  }
}

// User edits live alongside the generated meeting, so a later minute or answer
// can be appended without overwriting the text the user has already edited.
export class MyNotesStore {
  private records?: Promise<Map<string, StoredNote>>
  private writes: Promise<unknown> = Promise.resolve()
  constructor(private directory: string, private cipher: Cipher, private meetings: () => Promise<MeetingNotebook[]>) {}

  private load() {
    this.records ??= (async () => {
      const records = new Map<string, StoredNote>()
      const files = await readdir(this.directory).catch((e: NodeJS.ErrnoException) => {
        if (e.code === 'ENOENT') return []
        throw e
      })
      for (const file of files.filter(name => /^[a-f\d-]{36}\.json$/i.test(name))) {
        let record = JSON.parse(await readFile(join(this.directory, file), 'utf8'))
        if (typeof record.sealed === 'string') {
          if (!this.cipher) throw Error('The device key for your saved notes is unavailable.')
          await this.cipher.prepare()
          record = JSON.parse(this.cipher.open(record.sealed))
        }
        if (record.id + '.json' !== file) throw Error('A saved note could not be identified.')
        records.set(record.id, record)
      }
      return records
    })().catch(error => { this.records = undefined; throw error })
    return this.records
  }
  private async persist(record: StoredNote, temporary?: boolean) {
    if (!temporary) {
      const path = join(this.directory, record.id + '.json')
      let value = JSON.stringify(record)
      if (this.cipher) {
        await this.cipher.prepare()
        value = JSON.stringify({sealed:this.cipher.seal(value)})
      }
      await mkdir(this.directory, {recursive:true, mode:0o700})
      await writeFile(path + '.tmp', value, {mode:0o600})
      await rename(path + '.tmp', path)
    }
    const records = await this.load()
    records.set(record.id, record)
  }
  private write<T>(task: () => Promise<T>) {
    const next = this.writes.then(task, task)
    this.writes = next.catch(() => {})
    return next
  }
  async list(): Promise<MyNote[]> {
    const [records, meetings] = await Promise.all([this.load(), this.meetings()])
    const manual = [...records.values()].flatMap(r => r.meeting ? [] : [{...r, body:r.body ?? ''}])
    const generated = meetings.flatMap(meeting => {
      const record = records.get(meeting.id)
      return record?.deleted ? [] : [materialize(meeting, record)]
    })
    return [...manual, ...generated].sort((a,b) => b.updatedAt - a.updatedAt || a.id.localeCompare(b.id))
  }
  create() {
    return this.write(async () => {
      const now = Date.now()
      const record = {id:randomUUID(), title:'', body:'', createdAt:now, updatedAt:now, pinned:false, meeting:false}
      await this.load()
      await this.persist(record)
      return record
    })
  }
  edit(id: string, patch: NotePatch) {
    return this.write(async () => {
      const records = await this.load()
      const previous = records.get(id)
      if (previous?.deleted) throw Error('This note is no longer available.')
      const meeting = previous && !previous.meeting ? undefined : (await this.meetings()).find(m => m.id === id)
      if (!previous && !meeting || previous?.meeting && !meeting) throw Error('This note is no longer available.')
      const record: NoteRecord = previous ? {...previous} : {
        id, title:meeting!.title, createdAt:meeting!.createdAt, updatedAt:meeting!.updatedAt ?? meeting!.createdAt, pinned:false, meeting:true,
      }
      if (patch.title !== undefined) record.title = patch.title
      if (patch.body !== undefined) {
        if (meeting && !patch.basis) throw Error('Reopen this meeting note before editing its text.')
        record.body = patch.body
        if (meeting) record.basis = patch.basis
      }
      if (patch.pinned !== undefined) record.pinned = patch.pinned
      if (patch.body !== undefined || patch.title !== undefined) record.updatedAt = Date.now()
      await this.persist(record, meeting?.temporary)
      return meeting ? materialize(meeting, record) : {...record, body:record.body ?? ''}
    })
  }
  delete(id: string) {
    return this.write(async () => {
      const records = await this.load()
      const record = records.get(id)
      if (record?.deleted) return
      if (record && !record.meeting) {
        await rm(join(this.directory, id + '.json'), {force:true})
        records.delete(id)
        return
      }
      const meeting = (await this.meetings()).find(note => note.id === id)
      if (!meeting) return
      // Keep only the marker so regenerated meeting notes cannot reappear.
      await this.persist({id, meeting:true, deleted:true}, meeting.temporary)
    })
  }
  removeMeeting(id: string) {
    return this.write(async () => {
      const records = await this.load()
      if (!records.get(id)?.meeting) return
      await rm(join(this.directory, id + '.json'), {force:true})
      records.delete(id)
    })
  }
  async drain() { await this.writes }
}
