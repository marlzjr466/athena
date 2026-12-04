import { afterEach, describe, expect, it, vi } from 'vitest'
import { AutomationPreview } from '../electron/main/desktop/automationPreview'
import type { MacOSScreenCapture } from '../electron/main/screenCapture/macOSScreenCapture'
import type { ScreenImage } from '../electron/main/screenCapture/screenCapturePlatform'
import { defaultSettings } from '../shared/settings'

function fixture(){
  const prefs={...defaultSettings.computerUse,enabled:true,vision:true,livePreview:true,previewAutoShow:true,previewAutoHide:true}
  const publish=vi.fn(),stop=vi.fn()
  const streamWindow=vi.fn<MacOSScreenCapture['streamWindow']>(async(_source,_pid,_quality,signal)=>{
    await new Promise<void>(done=>signal.addEventListener('abort',()=>done(),{once:true}))
  })
  const service=new AutomationPreview({streamWindow} as unknown as MacOSScreenCapture,()=>prefs,()=>true,publish)
  const target=(pid:number)=>service.run('task',()=>service.target({pid,application:'Fixture',captureId:'window:'+pid,background:true},'Reading the window',stop))
  const image=(at:number)=>streamWindow.mock.calls[at][4].image({width:300,height:200,dataURL:'data:image/jpeg;base64,AA=='} as ScreenImage)
  return {prefs,service,publish,stop,target,image,streamWindow}
}
afterEach(()=>vi.useRealTimers())
describe('window capture and embedded display lifecycle',()=>{
  it('reuses one stream, rejects late frames and resumes after a self target',()=>{
    const f=fixture()
    f.target(10);f.image(0);f.target(10);f.service.paint()
    expect(f.streamWindow).toHaveBeenCalledTimes(1)
    expect(f.publish).toHaveBeenLastCalledWith(expect.objectContaining({size:[300,200]}))
    f.target(process.pid)
    expect(f.publish).toHaveBeenLastCalledWith(null)
    f.image(0)
    expect(f.publish).toHaveBeenLastCalledWith(null)
    f.target(11);f.image(1)
    expect(f.streamWindow).toHaveBeenCalledTimes(2)
    expect(f.publish).toHaveBeenLastCalledWith(expect.objectContaining({size:[300,200]}))
    f.service.dispose()
  })
  it('hides or disables capture independently of the ongoing task',()=>{
    vi.useFakeTimers()
    const f=fixture()
    f.target(10);f.image(0);f.service.hide()
    f.target(10);expect(f.streamWindow).toHaveBeenCalledTimes(1)
    expect(f.stop).not.toHaveBeenCalled()
    expect(f.service.status.active).toBe(true)
    f.service.show();f.image(1)
    f.prefs.livePreview=false;f.service.reconcile()
    expect(f.publish).toHaveBeenLastCalledWith(null)
    expect(f.stop).not.toHaveBeenCalled()
    f.service.finishFor('task',true);vi.advanceTimersByTime(2000)
    expect(f.service.status.active).toBe(false)
    f.service.dispose()
  })
})
