import type { PreviewFrame } from '../../../shared/automationPreview'
import { AsyncLocalStorage } from 'node:async_hooks'
import type { Settings } from '../../../shared/settings'
import type { DesktopRect } from '../../../shared/desktopActions'
import type { MacOSScreenCapture } from '../screenCapture/macOSScreenCapture'
import type { CaptureGeometry } from '../screenCapture/windowFrames'

export type PreviewTarget={pid:number;captureId:string;application:string;installed?:{key:string;legacyKey:string};title?:string;bounds?:DesktopRect;background:boolean}
type Mark=NonNullable<PreviewFrame['mark']>
type View={target?:PreviewTarget;activity:string;reason?:string;image?:string;size?:[number,number];mark?:Mark;cursor:boolean;highlight:boolean;active:boolean}
export class AutomationPreview {
  private visible=false
  private sequence=0
  private stream?:AbortController
  private scope=new AsyncLocalStorage<string>()
  private task?:string
  private hidden?:string
  private timer?:ReturnType<typeof setTimeout>
  private activeScopes=new Set<string>()
  private revision=0
  private view:View={activity:'',cursor:true,highlight:true,active:false}
  constructor(private capture:MacOSScreenCapture,private prefs:()=>Settings['computerUse'],private allowed:(target?:PreviewTarget)=>boolean,private publish:(frame:PreviewFrame|null)=>void,private activity?:(id:string,on:boolean)=>void){}
  run<T>(id:string,fn:()=>T){return this.scope.run(id,fn)}
  get owner(){return this.scope.getStore()}
  target(target:PreviewTarget,activity:string,_stop:()=>void){
    const owner=this.owner
    if(!owner || !this.prefs().enabled)return
    this.activeScopes.add(owner)
    this.activity?.(owner,true)
    const changed=this.task!==owner || this.view.target?.captureId!==target.captureId || this.view.target?.pid!==target.pid
    clearTimeout(this.timer)
    if(changed){this.stopStream();this.view.image=undefined;this.view.mark=undefined;this.view.reason=undefined}
    this.task=owner
    if(!changed && this.view.target)target={...target,title:target.title??this.view.target.title,bounds:target.bounds??this.view.target.bounds}
    this.view={...this.view,target,activity,active:true,cursor:this.prefs().visibleCursor,highlight:this.prefs().highlightTargets}
    if(this.prefs().livePreview && this.prefs().previewAutoShow && this.hidden!==owner)this.show()
    else void this.paint()
  }
  mark(bounds:DesktopRect|undefined,label:string,click:boolean,phase:'planned'|'executing'='executing'){
    if(!bounds || this.task!==this.owner || !this.view.target)return
    const mark:Mark={bounds,phase,click,label,sequence:++this.sequence}
    this.view.mark=mark;this.view.activity=label;void this.paint()
    return (ok:boolean)=>{if(this.view.mark===mark){mark.phase=ok?'verified':'failed';void this.paint()}}
  }
  finishFor(id:string,success:boolean){
    if(!this.activeScopes.delete(id))return
    this.activity?.(id,false)
    if(this.task!==id)return
    this.view.active=false;this.view.activity=success?'Finished':'Stopped or unverified'
    this.timer=setTimeout(()=>{
      if(this.view.active || this.task!==id)return
      this.stopStream()
      this.view.mark=undefined
      if(this.prefs().previewAutoHide)this.hide()
      else this.paint()
      this.hidden=undefined
    },1800)
    this.paint()
  }
  private stopStream(){this.revision++;this.stream?.abort();this.stream=undefined}
  hide(){this.hidden=this.task;this.clearFrame()}
  private clearFrame(){
    this.visible=false;this.stopStream()
    this.view.image=undefined;this.view.mark=undefined;this.publish(null)
  }
  show(){
    const target=this.view.target
    if(!this.prefs().livePreview || !target || target.pid===process.pid || !this.allowed(target)){this.clearFrame();return}
    this.hidden=undefined;this.visible=true
    if(!this.stream && this.view.active)this.startStream()
    this.paint()
  }
  private startStream(){
    const target=this.view.target!
    if(!this.allowed(target)){this.view.image=undefined;this.view.reason='Window capture requires permission for this target';return}
    const source={id:target.captureId,name:target.title??target.application,width:0,height:0}
    const controller=this.stream=new AbortController(),revision=++this.revision
    const current=()=>this.revision===revision && !controller.signal.aborted
    const run=async()=>{
      for(let attempt=0;attempt<2 && current();attempt++){
        try{
          await this.capture.streamWindow(source,target.pid,this.prefs().previewQuality,controller.signal,{
            geometry:(h:CaptureGeometry)=>{
              if(!current())return
              const last=this.view.target?.bounds,bounds={x:h.x,y:h.y,width:h.width,height:h.height}
              if(last && (last.x!==h.x || last.y!==h.y || last.width!==h.width || last.height!==h.height))this.view.mark=undefined
              this.view.target={...target,title:h.title,background:h.background,bounds};void this.paint()
            },
            image:image=>{if(!current())return
              if(!this.allowed(target)){this.clearFrame();return}
              this.view.image=image.dataURL;this.view.size=[image.width,image.height];this.view.reason=undefined;void this.paint()},
          })
        }catch(e){
          if(!current())return
          this.view.image=undefined;this.view.mark=undefined;this.view.reason=e instanceof Error?e.message:'Window capture interrupted';void this.paint()
          if(!this.allowed(target) || !this.view.reason.includes('interrupted'))break
        }
      }
      if(current())this.stream=undefined
    }
    void run()
  }
  paint(){
    const {image,size,target,mark,cursor,highlight}=this.view
    this.publish(this.visible && this.prefs().livePreview && image && size && target && this.allowed(target)
      ? {image,size,bounds:target.bounds,mark,cursor,highlight}:null)
  }
  reconcile(){
    if(!this.prefs().livePreview || !this.allowed(this.view.target)){this.hide();return}
    if(this.visible){
      this.view.cursor=this.prefs().visibleCursor;this.view.highlight=this.prefs().highlightTargets
      this.stopStream();this.show()
    }else if(this.view.active && this.prefs().previewAutoShow)this.show()
  }
  get status(){return {active:this.view.active,application:this.view.target?.application,activity:this.view.activity}}
  dispose(){
    clearTimeout(this.timer)
    for(const id of this.activeScopes)this.activity?.(id,false)
    this.activeScopes.clear();this.hide();this.hidden=undefined;this.task=undefined
    this.view={activity:'',cursor:true,highlight:true,active:false}
  }
}
