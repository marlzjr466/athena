import { app, nativeImage } from 'electron'
import { readWindowFrames } from '../screenCapture/windowFrames'
import { execFile, spawn } from 'node:child_process'
import { promisify } from 'node:util'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import type { MeetingTarget, MeetingPreferences } from '../../../shared/meetings'
const run = promisify(execFile)
function helper() { return app.isPackaged ? join(process.resourcesPath,'native','athena-meeting-audio') : join(app.getAppPath(),'build','native','athena-meeting-audio') }
export async function meetingTargets():Promise<MeetingTarget[]> {
  if(process.platform!=='darwin')return []
  const {stdout}=await run(helper(),['list'],{timeout:4500,maxBuffer:128*1024})
  const targets=JSON.parse(stdout).targets as MeetingTarget[]
  return targets.filter(t=>typeof t.id==='string' && typeof t.name==='string').sort((a,b)=>Number(b.kind==='conference')-Number(a.kind==='conference') || Number(b.playing)-Number(a.playing) || a.name.localeCompare(b.name))
}
export function captureApplication(id:string, method:MeetingPreferences['captureMethod'], receive:(data:Buffer,end:number)=>void, ready:(label:string)=>void, ended:(error:string)=>void) {
  const child=spawn(helper(),['capture',id,method],{stdio:['pipe','pipe','pipe']})
  let closing=false, reason='The meeting audio service stopped.', tail=Buffer.alloc(0)
  const status=createInterface({input:child.stderr})
  status.on('line',line=>{try{const value=JSON.parse(line);if(value.ready)ready(String(value.method));if(value.error)reason=String(value.error).slice(0,380)}catch{/* Native runtime diagnostics are never transcript data. */}})
  child.stdout.on('data',(data:Buffer)=>{
    if(closing)return
    const bytes=tail.length?Buffer.concat([tail,data]):data
    const end=Date.now(),count=Math.floor(bytes.length/4800)
    let offset=0
    for(;offset+4800<=bytes.length;offset+=4800)receive(bytes.subarray(offset,offset+4800),end-(count-offset/4800-1)*100)
    tail=Buffer.from(bytes.subarray(offset))
  })
  child.once('error',()=>{if(!closing)ended('The signed meeting audio helper could not start.')})
  child.once('close',()=>{status.close();if(!closing)ended(reason)})
  return ()=>{closing=true;child.stdin.end();const kill=setTimeout(()=>{if(child.exitCode===null && !child.signalCode)child.kill('SIGKILL')},3000);kill.unref();child.once('close',()=>clearTimeout(kill))}
}

async function windowSelection(bundle:string){
  const {stdout}=await run(helper(),['windows',bundle],{timeout:8000,maxBuffer:128*1024})
  return JSON.parse(stdout) as {pid:number;windows:Array<{id:string;name:string}>}
}
export async function meetingWindows(bundle:string){return (await windowSelection(bundle)).windows}
export async function meetingWindowImage(bundle:string,id:string,signal:AbortSignal){
  const {pid,windows}=await windowSelection(bundle)
  const selected=windows.find(w=>w.id===id)
  if(!selected||!Number.isSafeInteger(pid)||pid<=0)throw new Error('The shared meeting window closed. Tell me which presentation window to read.')
  const limit=AbortSignal.any([signal,AbortSignal.timeout(9000)])
  let png:Buffer|undefined
  await readWindowFrames({id:'window:'+id+':0',name:selected.name,width:0,height:0},pid,'single',1600,1,limit,{image:value=>{png=nativeImage.createFromDataURL(value.dataURL).toPNG()}})
  if(!png?.length)throw new Error('The selected meeting window provided no image.')
  return png
}

export async function openMeetingTab(browser:string,url:string){
  await run(helper(),['open-tab',browser,url],{timeout:10000,maxBuffer:4096})
}
