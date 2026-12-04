import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { randomBytes } from 'node:crypto'
import { openMeetingTab } from './meetingSources'
import type { AddressInfo } from 'node:net'

const page = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Share meeting tab with Athena</title>
<style>body{color-scheme:dark;font:16px system-ui;max-width:32rem;margin:12vh auto;background:#10151c;color:#e5ecf3}button{padding:.6rem 1rem;border:0;border-radius:.5rem;background:#80dbe5;color:#10232b}p{line-height:1.6}</style>
<h1>Share a meeting tab</h1><p>Select the meeting tab and include its audio. Athena listens to that tab and can read a still image when you ask about the presentation. Keep this page open while listening.</p><button id="share">Choose meeting tab</button><p role="status" id="state"></p><script src="/capture.js"></script></html>`
const client = `
const key=location.hash.slice(1);history.replaceState(null,'',location.pathname);
const share=document.querySelector('#share'),state=document.querySelector('#state');
let stream,ctx,node,busy=false,ended=false;
const send=(path,body)=>fetch(path,{method:'POST',headers:{Authorization:'Bearer '+key},body});
async function captureFrame(id,track){
  let bitmap,frame,reader,clone,timer;
  const timed=work=>Promise.race([work,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('No tab frame')),2500)})]).finally(()=>clearTimeout(timer));
  try{
    track.enabled=true;
    if(typeof ImageCapture==='function'){
      try{bitmap=await timed(new ImageCapture(track).grabFrame())}catch{}
    }
    if(!bitmap&&typeof MediaStreamTrackProcessor==='function'){
      clone=track.clone();reader=new MediaStreamTrackProcessor({track:clone}).readable.getReader();
      frame=(await timed(reader.read())).value;
    }
    const image=bitmap||frame,w=bitmap?.width||frame?.displayWidth,h=bitmap?.height||frame?.displayHeight;
    if(ended||!w||!h)throw Error('Tab unavailable');
    const canvas=document.createElement('canvas'),scale=Math.min(1,1600/w,1200/h);
    canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
    canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
    const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));await send('/frame/'+id,png);
  }catch{await send('/frame/'+id).catch(()=>{})}finally{clearTimeout(timer);track.enabled=false;bitmap?.close();frame?.close();if(reader)void reader.cancel().catch(()=>{});clone?.stop();}
}
async function stop(text){if(ended)return;ended=true;stream?.getTracks().forEach(t=>t.stop());if(ctx)await ctx.close().catch(()=>{});state.textContent=text;share.disabled=true;void send('/ended').catch(()=>{});}
share.onclick=async()=>{
  if(stream){await stop('Tab sharing ended.');return}
  try{
    stream=await navigator.mediaDevices.getDisplayMedia({video:{displaySurface:'browser'},audio:{suppressLocalAudioPlayback:false},selfBrowserSurface:'exclude',monitorTypeSurfaces:'exclude',systemAudio:'exclude'});
    const video=stream.getVideoTracks()[0],audio=stream.getAudioTracks()[0];
    if(video?.getSettings().displaySurface!=='browser'||!audio)throw Error('Choose a single browser tab with tab audio enabled. This browser may only support application-wide audio.');
    video.enabled=false;stream.getTracks().forEach(t=>t.onended=()=>stop('Tab sharing ended.'));
    void send('/lease').then(()=>stop('Athena stopped listening.')).catch(()=>stop('Athena stopped listening.'));
    ctx=new AudioContext({sampleRate:24000});await ctx.audioWorklet.addModule('/audio.js');
    node=new AudioWorkletNode(ctx,'tab-pcm');ctx.createMediaStreamSource(new MediaStream([audio])).connect(node);
    const silent=ctx.createGain();silent.gain.value=0;node.connect(silent);silent.connect(ctx.destination);
    const grant=await send('/ready');if(!grant.ok)throw Error('This Athena session has ended.');
    node.port.onmessage=async e=>{if(ended||busy)return;busy=true;try{const res=await send('/pcm',e.data);if(!res.ok)throw Error();if(res.status===200)void captureFrame(await res.text(),video)}catch{void stop('Athena stopped listening.')}finally{busy=false}};
    await ctx.resume();share.textContent='Stop sharing';state.textContent='Sharing audio from '+(audio.label||'your selected tab')+'.';
  }catch(e){await stop(e.message||'Unable to share this tab.')}
};`
const processor = `class TabPCM extends AudioWorkletProcessor{constructor(){super();this.frame=new Int16Array(2400);this.i=0}process(inputs){const channels=inputs[0];if(!channels?.length)return true;for(let i=0;i<channels[0].length;i++){let n=0;for(const ch of channels)n+=ch[i]/channels.length;this.frame[this.i++]=Math.round(Math.max(-1,Math.min(1,n))*32767);if(this.i===this.frame.length){this.port.postMessage(this.frame.buffer,[this.frame.buffer]);this.frame=new Int16Array(2400);this.i=0}}return true}}registerProcessor('tab-pcm',TabPCM);`

export async function shareMeetingTab(browser: string, receive: (data:Buffer)=>void, ready:()=>void, ended:(reason:string)=>void) {
  const token = randomBytes(32).toString('hex')
  let origin = '', authorized = false, closed = false, last = Date.now()
  let lease:ServerResponse|undefined
  let pending:{id:string;sent:boolean;finish:(image?:Buffer)=>void}|undefined
  async function handle(req:IncomingMessage,res:ServerResponse) {
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'")
    res.setHeader('Referrer-Policy','no-referrer')
    if (closed || 'http://'+req.headers.host!==origin) { res.writeHead(403).end(); return }
    if (req.method==='GET' && ['/', '/capture.js','/audio.js'].includes(req.url||'')) {
      res.setHeader('Content-Type',req.url==='/'?'text/html; charset=utf-8':'text/javascript')
      res.end(req.url==='/'?page:req.url==='/capture.js'?client:processor); return
    }
    if (req.method!=='POST' || req.headers.origin!==origin || req.headers.authorization!=='Bearer '+token) { res.writeHead(403).end(); return }
    if(req.url==='/lease' && !lease){lease=res;res.setTimeout(0);return}
    if (req.url==='/ready' && !authorized) { authorized=true; last=Date.now(); ready(); res.writeHead(204).end(); return }
    if (req.url==='/ended') { res.writeHead(204).end(); ended('Browser tab sharing ended.'); return }
    if(pending && authorized && req.url==='/frame/'+pending.id){
      const frame=pending,chunks:Buffer[]=[]
      let length=0
      for await(const chunk of req){length+=chunk.length;if(length>8_000_000){frame.finish();res.writeHead(413).end();return}chunks.push(chunk)}
      const png=Buffer.concat(chunks)
      if(pending===frame)frame.finish(png.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))?png:undefined)
      res.writeHead(204).end();return
    }
    if (req.url!=='/pcm' || !authorized || Number(req.headers['content-length'])!==4800) { res.writeHead(400).end(); return }
    const chunks:Buffer[]=[]; let size=0
    for await(const chunk of req){size+=chunk.length;if(size>4800){res.writeHead(413).end();return}chunks.push(chunk)}
    if(!closed && size===4800){last=Date.now();receive(Buffer.concat(chunks))}
    if(pending&&!pending.sent){pending.sent=true;res.writeHead(200,{'Content-Type':'text/plain'}).end(pending.id);return}
    res.writeHead(204).end()
  }
  const server = createServer((req,res)=>{void handle(req,res).catch(()=>res.destroy())})
  server.requestTimeout=5000;server.maxConnections=8
  await new Promise<void>((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)})
  origin='http://127.0.0.1:'+(server.address() as AddressInfo).port
  const timer=setInterval(()=>{if(Date.now()-last>(authorized?12000:90000))ended(authorized?'Tab audio stopped arriving.':'No meeting tab was shared.')},2000)
  const close=()=>{closed=true;clearInterval(timer);pending?.finish();lease?.writeHead(204).end();server.close();server.closeAllConnections()}
  try { await openMeetingTab(browser,origin+'/#'+token) }
  catch {close();throw new Error('Unable to open the tab picker in the selected browser.')}
  const snapshot=(signal:AbortSignal)=>new Promise<Buffer>((resolve,reject)=>{
    if(signal.aborted||closed||!authorized||pending){reject(Error('The shared meeting tab is unavailable for a screen question.'));return}
    const abort=()=>finish()
    const finish=(png?:Buffer)=>{if(pending?.finish!==finish)return;pending=undefined;clearTimeout(timeout);signal.removeEventListener('abort',abort);if(png)resolve(png);else reject(Error('The selected meeting tab did not provide an image.'))}
    const timeout=setTimeout(abort,8000)
    pending={id:randomBytes(16).toString('hex'),sent:false,finish}
    signal.addEventListener('abort',abort,{once:true})
  })
  return {close,snapshot}
}
