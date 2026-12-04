/** One floating voice session owns these operations. A dispatched native action
 * can finish. The next checkpoint waits for resume, cancellation or timeout. */
export class DesktopTaskPause {
  private active=new Set<AbortSignal>()
  private held=false
  private waiters=new Set<()=>void>()

  set(paused:boolean){
    if(!this.active.size)return false
    this.held=paused
    if(!paused)for(const resume of [...this.waiters])resume()
    return true
  }

  async run<T>(signal:AbortSignal,task:(checkpoint:()=>Promise<void>)=>Promise<T>){
    this.active.add(signal)
    const checkpoint=async()=>{
      signal.throwIfAborted()
      while(this.held){
        await new Promise<void>(resolve=>{
          const wake=()=>{this.waiters.delete(wake);signal.removeEventListener('abort',wake);resolve()}
          this.waiters.add(wake);signal.addEventListener('abort',wake,{once:true})
        })
        signal.throwIfAborted()
      }
    }
    try{await checkpoint();return await task(checkpoint)}
    finally{this.active.delete(signal);if(!this.active.size)this.held=false}
  }
}
