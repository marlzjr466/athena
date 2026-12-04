import {fireEvent,render,screen} from '@testing-library/react'
import {expect,it,vi} from 'vitest'
import {AutomationPermissionsSettings} from '../src/features/settings/AutomationPermissionsSettings'
import {useAthena} from '../src/store/athenaStore'
import {defaultSettings} from '../shared/settings'
import type {Snapshot} from '../shared/contracts'

vi.mock('../src/services/desktop',()=>({desktop:{computerUseCheck:vi.fn(async()=>({}))}}))

it.each(['native','codex'] as const)('shows the standing chat and voice search permission with %s selected for voice',engine=>{
  const settings={...defaultSettings,applicationAutomation:{...defaultSettings.applicationAutomation,engine}}
  const update=vi.fn(async()=>{})
  useAthena.setState({snapshot:{settings} as Snapshot,update})
  const view=render(<AutomationPermissionsSettings/>)
  try{
    const toggle=screen.getByRole('switch',{name:'Allow routine browser searches'})
    expect(toggle).not.toBeChecked()
    const description=screen.getByText(/Allow routine searches without a popup/)
    expect(description).toHaveTextContent(/Hands-free desktop control.*Chrome or Edge.*when you name the site and browser/)
    expect(description).toHaveTextContent(/Screenshots and sensitive actions keep separate permissions/)
    fireEvent.click(toggle)
    expect(update).toHaveBeenCalledWith({computerUse:{...defaultSettings.computerUse,handsFreeBrowserSearches:true}})
  }finally{view.unmount()}
})
