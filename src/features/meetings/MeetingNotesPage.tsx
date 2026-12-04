import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, ChevronRight, Download, Ellipsis, FileText, Pencil, Pin, PinOff, SquarePen, Trash2 } from 'lucide-react'
import { NoteMarkdown } from '../../../shared/NoteMarkdown'
import { noteTitle, type MyNote, type NotePatch, type LiveNotesPreference } from '../../../shared/myNotes'
import { desktop } from '../../services/desktop'
import './meetingNotes.css'

const selectionKey = 'athena.my-notes.selection'
const blankLive: LiveNotesPreference = {enabled:false, listening:false}
const dayNumber = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000

function noteGroup(note: MyNote, now: Date) {
  if (note.pinned) return 'Pinned'
  const date = new Date(note.updatedAt), days = dayNumber(now) - dayNumber(date)
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 7) return 'Previous 7 Days'
  if (days < 30) return 'Previous 30 Days'
  return date.toLocaleDateString(undefined, {month:'long', ...(date.getFullYear() !== now.getFullYear() ? {year:'numeric'} : {})})
}
function rowDate(value: number, now: Date) {
  const d = new Date(value), age = dayNumber(now) - dayNumber(d)
  if (age === 0) return d.toLocaleTimeString(undefined, {hour:'numeric', minute:'2-digit'})
  return age < 7 ? d.toLocaleDateString(undefined, {weekday:'long'}) : d.toLocaleDateString(undefined, {dateStyle:'short'})
}
function snippet(text: string) {
  const lines = text.slice(0, 640).split('\n').filter(line => line.trim())
  const first = lines.find(line => !/^\s*#{1,6}\s/.test(line)) ?? lines[0] ?? ''
  return first.replace(/^\s*(?:#{1,6}|>|[-*+]\s+\[[ x]\]|[-*+])\s*/i, '').replace(/[*_`]/g, '').trim()
}
function replaceNote(list: MyNote[], note: MyNote) {
  return [note, ...list.filter(n => n.id !== note.id)]
}
function message(e: unknown) { return e instanceof Error ? e.message : 'Athena could not save this change.' }

export function MeetingNotesPage() {
  const [notes, setNotes] = useState<MyNote[]>([])
  const [selected, setSelected] = useState(() => {try {return localStorage.getItem(selectionKey) || ''} catch {return ''}})
  const [draft, setDraft] = useState<MyNote>()
  const [live, setLive] = useState(blankLive)
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(false)
  const [error, setError] = useState(''), [saving, setSaving] = useState(false), [menu, setMenu] = useState(false)
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const actions = useRef<HTMLDivElement>(null), title = useRef<HTMLInputElement>(null), body = useRef<HTMLTextAreaElement>(null)
  const newNote = useRef<HTMLButtonElement>(null)
  const pending = useRef(new Map<string,NotePatch>()), running = useRef<Promise<boolean> | null>(null)
  const generation = useRef(0), mounted = useRef(true)
  const selectedNote = notes.find(n => n.id === selected) || notes[0]
  const editing = draft?.id === selectedNote?.id && !!draft
  const sorted = [...notes].map(n => draft?.id === n.id ? {...n, title:draft.title, body:draft.body} : n)
    .sort((a,b) => Number(b.pinned)-Number(a.pinned) || b.updatedAt-a.updatedAt || a.id.localeCompare(b.id))
  const now = new Date(), groups = new Map<string,MyNote[]>()
  for (const note of sorted) {
    const group = noteGroup(note, now)
    if (!groups.has(group)) groups.set(group, [])
    groups.get(group)!.push(note)
  }
  const save = useCallback((): Promise<boolean> => {
    if (running.current) return running.current
    if (!pending.current.size) return Promise.resolve(true)
    setSaving(true)
    running.current = (async () => {
      while (pending.current.size) {
        const [id, patch] = pending.current.entries().next().value!
        pending.current.delete(id)
        try {
          const result = await window.meetings?.command({action:'edit-note', id, patch})
          if (!result?.ok || !result.note) throw Error(result?.message || 'Your note could not be saved.')
          generation.current++
          if (mounted.current) setNotes(list => replaceNote(list, result.note!))
        } catch (e) {
          pending.current.set(id, {...patch, ...pending.current.get(id)})
          if (mounted.current) setError(message(e))
          return false
        }
      }
      if (mounted.current) setError('')
      return true
    })().finally(() => {running.current = null; if (mounted.current) setSaving(false)})
    return running.current
  }, [])
  function change(note:MyNote, patch:NotePatch) {
    pending.current.set(note.id, {...pending.current.get(note.id), ...patch})
    setDraft({...note, ...patch})
    void save()
  }
  useEffect(() => {
    mounted.current = true
    const api = window.meetings
    if (!api) { setLoading(false); return }
    let version = 0
    async function refresh() {
      const request = ++version, before = generation.current
      try {
        const result = await api!.command({action:'my-notes'})
        if (!mounted.current || version !== request) return
        if (!result.ok) throw Error(result.message || 'Your saved notes could not be opened.')
        if (before !== generation.current) {void refresh(); return}
        setNotes(result.myNotes || [])
        if (result.liveNotes) setLive(result.liveNotes)
      } catch (e) {if (mounted.current && request === version) setError(message(e))}
      finally {if (mounted.current && request === version) setLoading(false)}
    }
    const flush = () => {
      for (const [id,patch] of pending.current) void api!.command({action:'edit-note',id,patch}).catch(() => {})
    }
    window.addEventListener('beforeunload', flush)
    const off = api.onNotesChanged?.(refresh)
    void refresh()
    return () => {mounted.current = false; version++; off?.(); window.removeEventListener('beforeunload', flush)}
  }, [])
  useEffect(() => {
    if (loading) return
    setSelected(selectedNote?.id ?? '')
    try {
      if (selectedNote) localStorage.setItem(selectionKey, selectedNote.id)
      else localStorage.removeItem(selectionKey)
    } catch { /* optional selection memory */ }
  }, [loading, selectedNote?.id])
  useEffect(() => {
    if (!menu) return
    const outside = (e:PointerEvent) => {if (!actions.current?.contains(e.target as Node)) setMenu(false)}
    const key = (e:KeyboardEvent) => {if (e.key === 'Escape') {setMenu(false); actions.current?.querySelector('button')?.focus()}}
    document.addEventListener('pointerdown',outside); document.addEventListener('keydown',key)
    actions.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus()
    return () => {document.removeEventListener('pointerdown',outside); document.removeEventListener('keydown',key)}
  }, [menu])
  async function select(id:string) {
    if (!await save()) return
    setSelected(id); setDraft(undefined); setMenu(false)
  }
  async function create() {
    if (busy || !await save()) return
    setBusy(true); setMenu(false)
    try {
      const r = await window.meetings?.command({action:'new-note'})
      if (!r?.ok || !r.note) throw Error(r?.message || 'A new note could not be created.')
      generation.current++
      setNotes(list => replaceNote(list,r.note!)); setSelected(r.note.id); setDraft(r.note); setError('')
      setCollapsed(old => {const next = new Set(old); next.delete('Today'); return next})
      requestAnimationFrame(() => title.current?.focus())
    } catch (e) { setError(message(e)) } finally {setBusy(false)}
  }
  function edit(note:MyNote) {
    setMenu(false); setDraft({...note}); requestAnimationFrame(() => body.current?.focus())
  }
  async function finish() { if (await save()) setDraft(undefined) }
  async function noteAction(action:'pin'|'md'|'pdf') {
    if (!selectedNote || !await save()) return
    setMenu(false); setBusy(true)
    try {
      const r = action === 'pin'
        ? await window.meetings?.command({action:'edit-note', id:selectedNote.id, patch:{pinned:!selectedNote.pinned}})
        : await window.meetings?.command({action:'export-note', id:selectedNote.id, format:action})
      if (!r?.ok) throw Error(r?.message || 'This action could not be completed.')
      if (r.note) {generation.current++; setNotes(list => replaceNote(list,r.note!)); setCollapsed(old => {const next=new Set(old); next.delete(noteGroup(r.note!,new Date())); return next})}
      setError('')
    } catch (e) {setError(message(e))} finally {setBusy(false)}
  }
  async function deleteNote(note: MyNote) {
    const name = noteTitle(draft?.id === note.id ? draft : note)
    const detail = note.basis ? ' The underlying meeting record will be kept.' : ''
    setMenu(false)
    if (!window.confirm(`Delete “${name}”?${detail}`)) {
      actions.current?.querySelector('button')?.focus()
      return
    }
    setBusy(true)
    try {
      if (!await save()) return
      const result = await window.meetings?.command({action:'delete-note', id:note.id})
      if (!result?.ok) throw Error(result?.message || 'This note could not be deleted.')
      generation.current++
      const next = sorted.find(item => item.id !== note.id)
      setNotes(list => list.filter(item => item.id !== note.id))
      setSelected(next?.id ?? '')
      setDraft(undefined)
      if (next) setCollapsed(old => {
        const updated = new Set(old)
        updated.delete(noteGroup(next, new Date()))
        return updated
      })
      setError('')
    } catch (e) {setError(message(e))} finally {
      setBusy(false)
      requestAnimationFrame(() => (actions.current?.querySelector('button') ?? newNote.current)?.focus())
    }
  }
  async function toggleLive() {
    setBusy(true)
    try {
      const r = await window.meetings?.command({action:'live-notes', enabled:!(live.enabled || live.listening)})
      if (!r?.ok || !r.liveNotes) throw Error(r?.message || 'The live notes preference could not be changed.')
      setLive(r.liveNotes); setError('')
    } catch (e) {setError(message(e))} finally {setBusy(false)}
  }
  const hint = live.listening ? 'Athena is taking notes. Turn off to finish.' : live.enabled ? 'Floating Athena will offer to take notes when it detects a meeting.' : 'Let floating Athena offer to take notes during a meeting.'
  return <section className="my-notes" aria-label="My Notes">
    <aside className="my-notes-list" aria-label="Saved notes">
      <div className="notes-toolbar" role="toolbar" aria-label="Saved note actions"><h1>My Notes</h1><button ref={newNote} type="button" className="note-icon" title="New note" aria-label="New note" disabled={busy} onClick={() => void create()}><SquarePen size={18}/></button></div>
      <div className="note-groups">
        {loading ? <p className="notes-list-empty" role="status">Loading notes…</p> : !sorted.length && <p className="notes-list-empty">No notes yet</p>}
        {[...groups].map(([name,items]) => <section key={name} className="note-group" aria-label={name}>
          <h2><button type="button" aria-expanded={!collapsed.has(name)} onClick={() => setCollapsed(previous => {
            const next = new Set(previous); if (next.has(name)) next.delete(name); else next.add(name); return next
          })}>{name}{collapsed.has(name) ? <ChevronRight size={13}/> : <ChevronDown size={13}/>}</button></h2>
          {!collapsed.has(name) && items.map(n => <button type="button" key={n.id} className="note-row" aria-current={n.id === selectedNote?.id ? 'true' : undefined} disabled={busy} onClick={() => void select(n.id)}>
            <strong>{noteTitle(n)}</strong><span><time dateTime={new Date(n.updatedAt).toISOString()}>{rowDate(n.updatedAt,now)}</time> {snippet(n.body)}</span>
          </button>)}
        </section>)}
      </div>
    </aside>
    <div className="note-detail">
      <div className="notes-toolbar note-detail-toolbar" role="group" aria-label="Notebook tools">
        <button type="button" className="note-live" role="switch" aria-checked={live.enabled || live.listening} title={hint} aria-description={hint} disabled={busy} onClick={() => void toggleLive()}><span className="note-switch" aria-hidden="true"/><span>Live meeting notes</span></button>
        {selectedNote && <div className="note-tools">
          {saving && <small role="status">Saving…</small>}
          <button type="button" className="note-icon" title={editing ? 'Done editing' : 'Edit note'} aria-label={editing ? 'Done editing' : 'Edit note'} disabled={busy} onClick={() => editing ? void finish() : edit(selectedNote)}>{editing ? <Check size={17}/> : <Pencil size={16}/>}</button>
          <div ref={actions} className="note-actions"><button type="button" className="note-icon" title="Note actions" aria-label="Note actions" aria-haspopup="menu" aria-expanded={menu} disabled={busy} onClick={() => setMenu(!menu)}><Ellipsis size={19}/></button>
          {menu && <div role="menu" aria-label="Note actions" className="note-menu" onKeyDown={e=>{
            if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
            e.preventDefault()
            const items = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('button'))
            items[(items.indexOf(document.activeElement as HTMLButtonElement)+(e.key==='ArrowDown'?1:items.length-1))%items.length]?.focus()
          }}>
            <button type="button" role="menuitem" onClick={() => void noteAction('pin')}>{selectedNote.pinned ? <PinOff/> : <Pin/>}{selectedNote.pinned ? 'Unpin note' : 'Pin note'}</button>
            <button type="button" role="menuitem" onClick={() => void noteAction('md')}><Download/>Download Markdown</button>
            <button type="button" role="menuitem" onClick={() => void noteAction('pdf')}><Download/>Download PDF</button>
            <button type="button" role="menuitem" className="note-delete" onClick={() => void deleteNote(selectedNote)}><Trash2/>Delete note</button>
          </div>}</div>
        </div>}
      </div>
      {error && <div className="note-error" role="alert">{error}{pending.current.size > 0 && <button type="button" onClick={() => void save()}>Retry save</button>}</div>}
      {selectedNote ? <div className="note-paper" key={selectedNote.id}>
        <div className="note-dateline"><time dateTime={new Date(selectedNote.updatedAt).toISOString()}>{new Date(selectedNote.updatedAt).toLocaleString(undefined,{dateStyle:'long',timeStyle:'short'})}</time>{selectedNote.temporary && <span> · Temporary</span>}</div>
        {editing && draft ? <div className="note-editor" onKeyDown={event => {
          if (event.key === 'Escape' || (event.metaKey || event.ctrlKey) && event.key === 'Enter') {event.preventDefault(); void finish()}
        }}>
          <input ref={title} aria-label="Note title" maxLength={240} value={draft.title} placeholder="Title" readOnly={busy} onChange={e => change(draft,{title:e.target.value})} onKeyDown={e => {if (e.key==='Enter' && !e.metaKey && !e.ctrlKey) {e.preventDefault(); body.current?.focus()}}}/>
          <textarea ref={body} aria-label="Note text in Markdown" maxLength={2000000} value={draft.body} placeholder="Write a note…" readOnly={busy} onChange={e => change(draft,{body:e.target.value,basis:draft.basis})}/>
        </div> : <article className="note-markdown" aria-label="Note content" onDoubleClick={() => {if (!busy) edit(selectedNote)}}>
          <h2>{noteTitle(selectedNote)}</h2><NoteMarkdown body={selectedNote.body} openLink={url => {void desktop.openExternalLink({url})}}/>
        </article>}
      </div> : !loading && <div className="note-empty"><FileText size={28} strokeWidth={1.25}/><p>Create a note to start writing.</p></div>}
    </div>
  </section>
}
