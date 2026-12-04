import { app } from 'electron'
import { execFile } from 'node:child_process'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { z } from 'zod'

const run = promisify(execFile)
const frame = z.discriminatedUnion('state', [
  z.object({state:z.enum(['waiting','unavailable','permission'])}),
  z.object({state:z.literal('presenting'),window:z.string().regex(/^\d+$/),text:z.string().max(32000),jpeg:z.string().max(3000000).optional()}),
])
export async function readMeetingPresentation(bundle:string, signal:AbortSignal, image=false) {
  if (!bundle || process.platform !== 'darwin') return {state:'unavailable'} as const
  const helper = join(app.isPackaged ? process.resourcesPath : app.getAppPath(), app.isPackaged ? 'native' : 'build/native', 'athena-desktop-accessibility')
  const {stdout} = await run(helper,['meeting-presentation',bundle,...(image?['image']:[])],{signal,timeout:10000,maxBuffer:3200000})
  return frame.parse(JSON.parse(stdout))
}
export type PresentationFrame = Awaited<ReturnType<typeof readMeetingPresentation>>

/** One in-flight sample per call. A late frame cannot enter a paused or different meeting. */
export class MeetingPresentationWatch {
  private task?:AbortController
  private timer?:ReturnType<typeof setTimeout>
  start(sample:(signal:AbortSignal)=>Promise<void>) {
    this.stop()
    const task=this.task=new AbortController()
    const tick=async()=>{
      try {await sample(task.signal)} catch { /* A hidden or changing surface can become readable on a later tick. */ }
      if(!task.signal.aborted){this.timer=setTimeout(()=>void tick(),12000);this.timer.unref()}
    }
    void tick()
  }
  stop() {this.task?.abort();clearTimeout(this.timer);this.task=undefined}
}
