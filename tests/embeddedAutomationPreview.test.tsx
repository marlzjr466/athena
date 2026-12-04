import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PreviewFrame } from '../shared/automationPreview'
import { EmbeddedAutomationPreview } from '../src/app/EmbeddedAutomationPreview'

const bridge=vi.hoisted(()=>({onAutomationPreview:vi.fn()}))
vi.mock('../src/services/desktop',()=>({desktop:bridge}))
const frame:PreviewFrame={image:'data:image/png;base64,AA==',size:[640,400],bounds:{x:70,y:20,width:320,height:200},cursor:true,highlight:true,
  mark:{bounds:{x:150,y:70,width:32,height:20},phase:'verified',click:true,label:'Play',sequence:1}}
function mount(){
  let publish:(frame:PreviewFrame|null)=>void=()=>{}
  const unsubscribe=vi.fn()
  bridge.onAutomationPreview.mockImplementation(cb=>{publish=cb;return unsubscribe})
  const view=render(<EmbeddedAutomationPreview/>)
  act(()=>publish(frame))
  return {...view,unsubscribe,publish}
}
afterEach(()=>{bridge.onAutomationPreview.mockReset();localStorage.clear()})
describe('embedded target window',()=>{
  it('renders target-relative feedback and detaches immediately on revocation',()=>{
    const {container,unmount,publish,unsubscribe}=mount()
    const mark=container.querySelector('i')!,cursor=container.querySelector('b')!
    expect(mark.style.left).toBe('25%');expect(mark.style.width).toBe('10%')
    expect(cursor.style.left).toBe('30%');expect(cursor.style.top).toBe('30%')
    act(()=>publish(null))
    expect(screen.queryByRole('img')).toBeNull()
    unmount();expect(unsubscribe).toHaveBeenCalledOnce()
  })
  it('keeps the preferred size across re-mounts without changing target coordinates or subscriptions',()=>{
    const {container,unmount}=mount()
    const anchor=container.firstElementChild!,panel=anchor.firstElementChild! as HTMLElement
    Object.defineProperties(anchor,{clientWidth:{value:900},clientHeight:{value:600}})
    Object.defineProperty(panel,'offsetWidth',{value:360})
    fireEvent.keyDown(screen.getAllByRole('button').at(-1)!,{key:'ArrowLeft'})
    expect(panel.style.width).toContain('384px')
    expect(panel.style.aspectRatio).toBe('1.6')
    expect(container.querySelector('b')!.style.left).toBe('30%')
    expect(bridge.onAutomationPreview).toHaveBeenCalledOnce()
    unmount()
    const next=mount()
    expect((next.container.querySelector('.automation-preview-image') as HTMLElement).style.width).toContain('384px')
  })
})
