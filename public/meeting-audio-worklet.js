/* Six-second PCM frames; no audio is routed to the speakers. */
class MeetingPCM extends AudioWorkletProcessor {
  constructor(options) { super(); this.streaming=options.processorOptions?.stream === true; this.frame=new Int16Array(2400); this.index=0; this.partial = options.processorOptions?.partial === true; this.samples = new Float32Array(sampleRate * 6); this.size = 0; this.ticks = 0; this.port.onmessage = () => { this.flush(); this.port.postMessage({flushed:true}); }; }
  flush() { if (!this.size) return; const pcm = this.samples.slice(0,this.size); this.port.postMessage({pcm,rate:sampleRate},[pcm.buffer]); this.size=0; }
  process(inputs) {
    const channels=inputs[0]; if(!channels?.length) return true;
    const n=channels[0].length;
    if(this.streaming) {
      for(let i=0;i<n;i++){let v=0;for(const ch of channels)v+=ch[i]/channels.length;this.frame[this.index++]=Math.round(Math.max(-1,Math.min(1,v))*32767);
        if(this.index===this.frame.length){this.port.postMessage(this.frame.buffer,[this.frame.buffer]);this.frame=new Int16Array(2400);this.index=0}}
      return true;
    }
    let energy=0;
    for(let i=0;i<n;i++) { let value=0; for(const ch of channels) value += ch[i]/channels.length; this.samples[this.size++]=value; energy+=value*value; if(this.partial && this.size===sampleRate*3){const pcm=this.samples.slice(0,this.size);this.port.postMessage({pcm,rate:sampleRate,partial:true},[pcm.buffer]);} if(this.size===this.samples.length) this.flush(); }
    if(++this.ticks%32===0) this.port.postMessage({level:Math.sqrt(energy/n)});
    return true;
  }
}
registerProcessor('meeting-pcm',MeetingPCM);
