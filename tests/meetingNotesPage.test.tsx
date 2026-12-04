import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { MeetingCommand } from '../shared/meetings'
import type { MyNote } from '../shared/myNotes'
import { MeetingNotesPage } from '../src/features/meetings/MeetingNotesPage'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  localStorage.clear()
})

it('confirms deletion, selects the remaining note and handles deleting the last note', async () => {
  const now = Date.now()
  let notes: MyNote[] = [
    {id:'first', title:'First note', body:'', createdAt:now, updatedAt:now, pinned:false},
    {id:'second', title:'Second note', body:'', createdAt:now-1, updatedAt:now-1, pinned:false},
  ]
  const command = vi.fn(async (input: MeetingCommand) => {
    if (input.action === 'delete-note') notes = notes.filter(note => note.id !== input.id)
    return {ok:true, myNotes:notes}
  })
  vi.stubGlobal('meetings', {command})
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true)
  render(<MeetingNotesPage />)
  const heading = (name: string) => within(screen.getByRole('article', {name:'Note content'})).getByRole('heading', {name})
  const deleteSelected = () => {
    fireEvent.click(screen.getByRole('button', {name:'Note actions'}))
    fireEvent.click(screen.getByRole('menuitem', {name:'Delete note'}))
  }
  await screen.findByRole('heading', {name:'First note'})
  deleteSelected()
  expect(confirm).toHaveBeenCalledWith('Delete “First note”?')
  expect(command).not.toHaveBeenCalledWith({action:'delete-note', id:'first'})
  expect(heading('First note')).toBeInTheDocument()
  deleteSelected()
  expect(await screen.findByRole('heading', {name:'Second note'})).toBeInTheDocument()
  expect(screen.queryByRole('button', {name:/First note/})).not.toBeInTheDocument()
  deleteSelected()
  expect(await screen.findByText('No notes yet')).toBeInTheDocument()
  expect(localStorage.getItem('athena.my-notes.selection')).toBeNull()
})
