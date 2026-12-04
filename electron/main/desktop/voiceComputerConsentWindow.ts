import { BrowserWindow } from 'electron'
import { APPLICATIONS } from '../../../shared/desktopActions'
import type { VoiceComputerConsent, VoiceComputerScope } from './voiceComputerAuthorization'

const responseURL='https://athena-consent.invalid/result'
const escape=(value:string)=>value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))

export async function showVoiceComputerConsent(parent:BrowserWindow,request:VoiceComputerConsent,signal:AbortSignal) {
  const target=request.target
  const location=target.tab && target.url ? ' · '+new URL(target.url).origin : ' · selected window'
  return (await showWindowConsent(parent,request,signal,[(target.applicationName ?? APPLICATIONS[target.app as keyof typeof APPLICATIONS]?.name ?? 'Selected application')+location],false))?.scopes
}
export function showWindowConsent(parent:BrowserWindow,request:Pick<VoiceComputerConsent,'requested'|'model'|'timeoutMinutes'>,signal:AbortSignal,labels:string[],choose:boolean) {
  type Choice={index:number;scopes:ReadonlySet<VoiceComputerScope>}
  return new Promise<Choice|undefined>(resolve=>{
    if(signal.aborted || parent.isDestroyed())return resolve(undefined)
    const panel=process.platform==='darwin'
    const window=new BrowserWindow({...(panel?{type:'panel',alwaysOnTop:true,acceptFirstMouse:true,skipTaskbar:true}:{parent,modal:true}),show:false,title:'Authorize computer use',width:520,height:choose?520:440,
      minimizable:false,maximizable:false,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,javascript:false}})
    const scope=(id:VoiceComputerScope,label:string,description:string)=>
      `<label><input type="checkbox" name="${id}" value="yes" ${request.requested.includes(id) && id!=='snapshot'?'checked':''}><span><b>${label}</b><small>${description}</small></span></label>`
    const page=`<!doctype html><html lang="en"><meta charset="UTF-8"><title>Authorize computer use</title><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; form-action https://athena-consent.invalid"><meta name="color-scheme" content="light dark">
      <style>body{font:14px system-ui;margin:24px;background:Canvas;color:CanvasText}h1{font-size:21px;margin:0}p{margin:12px 0;line-height:1.45}label{display:flex;align-items:start;gap:10px;margin:13px 0}input{accent-color:#38a3b4}small{display:block;margin-top:3px;line-height:1.35}.actions{display:flex;justify-content:end;gap:8px;margin-top:19px}button{font:inherit;padding:7px 12px;border:1px solid GrayText;border-radius:8px;background:Canvas;color:CanvasText}button[value=allow]{background:#79d7e6;color:#10242d;border-color:#79d7e6}button:focus-visible,input:focus-visible{outline:2px solid #3aa8ba;outline-offset:3px}</style>
      <h1>Authorize computer use</h1><p>${choose?'Select the window Athena should bring forward and inspect.':'<b>'+escape(labels[0])+'</b>'}<br>Until this voice session ends or ${request.timeoutMinutes} minutes pass.</p>
      <form method="get" action="${responseURL}">
      ${choose?'<label>Window <select style="max-width:85%" name="window" required><option value="" selected disabled>Choose a window</option>'+labels.map((label,i)=>'<option value="'+i+'">'+escape(label)+'</option>').join('')+'</select></label>':''}
      ${scope('control','Routine control','Use ordinary controls, navigate within scope, enter requested text, scroll and control playback.')}
      ${scope('structured','Share structured context','Send accessible page or application controls when needed.')}
      ${scope('snapshot','Share window snapshots','Send images of this window when structured inspection is insufficient. Images can include private content.')}
      <p>Selected data may be sent to <b>${request.model==='gpt-realtime-2.1'?'OpenAI Realtime':'Codex · ChatGPT'} (${escape(request.model)})</b> ${request.model==='gpt-realtime-2.1'?'as context for this voice call.':'and retained in the native Codex thread.'}</p>
      <div class="actions"><button name="decision" value="deny" formnovalidate autofocus>Deny</button><button name="decision" value="allow">Allow selected</button></div></form></html>`
    let decision:Choice|undefined
    const finish=(result?:Choice)=>{
      signal.removeEventListener('abort',cancel)
      decision=result
      if(!window.isDestroyed()){window.hide();window.destroy()}
    }
    const cancel=()=>finish()
    window.setMenu(null)
    window.webContents.setWindowOpenHandler(()=>({action:'deny'}))
    window.webContents.on('will-navigate',(event,destination)=>{
      event.preventDefault()
      const url=new URL(destination)
      if(url.origin+url.pathname!==responseURL || url.searchParams.get('decision')!=='allow'){finish();return}
      const scopes=new Set<VoiceComputerScope>()
      for(const id of ['control','structured','snapshot'] as const)if(url.searchParams.get(id)==='yes')scopes.add(id)
      const selected=choose?url.searchParams.get('window'):'0'
      if(!selected || !/^\d{1,5}$/.test(selected) || Number(selected)>=labels.length){finish();return}
      finish({index:Number(selected),scopes})
    })
    window.once('closed',()=>{signal.removeEventListener('abort',cancel);parent.removeListener('closed',cancel);resolve(decision)})
    parent.once('closed',cancel)
    signal.addEventListener('abort',cancel,{once:true})
    void window.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(page)).then(()=>{if(!window.isDestroyed()){if(panel)window.showInactive();else window.show()}}).catch(cancel)
  })
}
