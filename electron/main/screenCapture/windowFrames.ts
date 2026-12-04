import { app } from 'electron'
import { spawn } from 'node:child_process'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { z } from 'zod'
import { MAX_SCREEN_IMAGE_BYTES, type CaptureDisplay, type ScreenImage } from './screenCapturePlatform'
import { ChatError } from '../ai/AIProvider'

const pos=z.number().finite(), dimension=z.number().positive().max(32000)
const header=z.object({kind:z.literal('target'),id:z.number(),pid:z.number().int().positive(),title:z.string(),app:z.string(),
  x:pos,y:pos,width:dimension,height:dimension,background:z.boolean()})
export type CaptureGeometry=z.infer<typeof header>
const frame=z.object({kind:z.literal('frame'),id:z.number(),pid:z.number().int().positive(),width:dimension,height:dimension,at:z.number().positive(),jpeg:z.string().min(4).max(Math.ceil(MAX_SCREEN_IMAGE_BYTES*4/3)+4)})
const states:Record<string,string>={closed:'Target window closed.',unavailable:'Target window hidden, minimized or on an unavailable Space.',permission:'Screen Recording permission is unavailable.',interrupted:'Window capture was interrupted.'}
export type WindowFrameSink={geometry?(header:CaptureGeometry):void;image(image:ScreenImage):void}

/** Both local preview and authorized model observations use this signed helper. */
export async function readWindowFrames(source:CaptureDisplay,pid:number,mode:'single'|'stream',size:number,fps:number,
  signal:AbortSignal,sink:WindowFrameSink):Promise<void>{
  const match=/^window:([1-9]\d*):\d+$/.exec(source.id)
  if(!match)throw new ChatError('This window has no native capture identifier.')
  signal.throwIfAborted()
  const executable=app.isPackaged?join(process.resourcesPath,'native','athena-desktop-accessibility'):join(app.getAppPath(),'build/native/athena-desktop-accessibility')
  const child=spawn(executable,['window-capture',mode,match[1],String(pid),String(size),String(fps)],{stdio:['pipe','pipe','ignore']})
  const stop=()=>{child.stdin.destroy();child.kill()}
  signal.addEventListener('abort',stop,{once:true})
  let reason='Window capture ended.',owner=0,received=false
  const lines=createInterface({input:child.stdout,crlfDelay:Infinity})
  try{
    await new Promise<void>((resolve,reject)=>{
      child.once('error',()=>reject(new ChatError('The signed window capture helper is unavailable.')))
      child.once('close',code=>code===0 && received && mode==='single'?resolve():reject(new ChatError(reason)))
      lines.on('line',line=>{
        try{
          if(signal.aborted || line.length>3_000_000)return stop()
          const v=JSON.parse(line)
          if(v.kind==='state'){reason=states[v.reason]??states.interrupted;return}
          if(v.id!==Number(match[1]) || pid && v.pid!==pid || owner && v.pid!==owner)throw Error('identity')
          if(v.kind==='target'){const h=header.parse(v);owner=h.pid;sink.geometry?.(h);return}
          const f=frame.parse(v)
          if(!owner || f.at<Date.now()-5000 || f.at>Date.now()+1000)throw Error('stale')
          received=true;sink.image({display:source,dataURL:'data:image/jpeg;base64,'+f.jpeg,width:f.width,height:f.height,capturedAt:f.at})
        }catch{reason='The selected window returned an invalid or stale frame.';stop()}
      })
    })
    signal.throwIfAborted()
  }finally{lines.close();signal.removeEventListener('abort',stop);stop()}
}
