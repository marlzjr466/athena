import {activeMeetingTarget} from './meetingSelection'
import type {MeetingTarget} from '../../../shared/meetings'

/** Observe app activity only. Audio capture has a separate consent path. */
export class MeetingDetection {
  private timer?:ReturnType<typeof setInterval>
  private seen=new Set<string>()
  private version=0
  constructor(private targets:()=>Promise<MeetingTarget[]>,private offer:(target:MeetingTarget)=>void,private busy:()=>boolean){}
  set(enabled:boolean){
    this.stop()
    if(!enabled)return
    const version=this.version
    let checking=false
    const check=async()=>{
      if(checking||version!==this.version)return
      checking=true
      try{
        const active=(await this.targets()).filter(activeMeetingTarget)
        if(version!==this.version)return
        const first=active.find(t=>!this.seen.has(t.id))
        this.seen=new Set(active.filter(t=>this.seen.has(t.id)).map(t=>t.id))
        if(active.length===1&&first&&!this.busy()){this.seen.add(first.id);this.offer(first)}
      }catch{/* The next inventory can recover from an unavailable app or HAL. */}
      finally{checking=false}
    }
    void check()
    this.timer=setInterval(()=>void check(),20000)
    this.timer.unref()
  }
  stop(){clearInterval(this.timer);this.timer=undefined;this.version++;this.seen.clear()}
}
