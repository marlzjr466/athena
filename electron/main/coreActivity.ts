import type { ChatMessage } from '../../shared/chat'
import type { AutomationProgress } from '../../shared/automation'
import type { CoreActivitySnapshot } from '../../shared/contracts'

// Only animation flags and event times leave the main process. Each live turn
// keeps its own record so finishing one task cannot clear another task's light.
export class CoreActivityFeed {
  private runs=new Map<string,{tools:number;executing:boolean}>()
  readonly state:CoreActivitySnapshot={thinking:false,executing:false,toolAt:0,endedAt:0}
  constructor(private changed:()=>void,private now=Date.now){}
  update(id:string,tools:number,executing:boolean,outcome?:CoreActivitySnapshot['outcome']){
    const old=this.runs.get(id)
    if(outcome){
      if(!old)return
      this.runs.delete(id)
      if(old.executing || tools>0){this.state.endedAt=this.now();this.state.outcome=outcome}
    }else{
      if(old?.tools===tools && old.executing===executing)return
      this.runs.set(id,{tools,executing})
      if(tools>(old?.tools??0))this.state.toolAt=this.now()
    }
    const runs=[...this.runs.values()]
    this.state.executing=runs.some(r=>r.executing)
    this.state.thinking=runs.some(r=>!r.executing)
    this.changed()
  }
  chat(reply:ChatMessage) {
    if(reply.role!=='assistant')return
    const ex=reply.execution, count=ex?.activities.length??0
    const outcome=reply.status==='streaming' ? undefined : reply.status==='stopped' ? 'cancelled' :
      reply.status==='complete' && (!ex || ex.status==='complete') ? 'complete' : 'failed'
    this.update(reply.id,count,count>0,outcome)
  }
  voice(progress:AutomationProgress) {
    this.update(progress.id,Math.max(progress.steps.length,progress.verifiedSteps??0),!progress.paused,
      progress.phase==='running'?undefined:progress.phase)
  }
}
