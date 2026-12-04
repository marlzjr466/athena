import { useEffect, useState } from 'react'
import { useAthena } from '../../store/athenaStore'
import { desktop } from '../../services/desktop'
import { CustomSelect } from '../../components/ui/CustomSelect'
import { SettingRow, SettingsDisclosure, Toggle } from '../../components/ui/Controls'
import { applicationAutomationDefaults, applicationAutomationSchema, type ApplicationAutomationConfig, type AutomationControl, type AutomationEngineStatus } from '../../../shared/applicationAutomation'
import { APPLICATIONS, appIdentifierSchema } from '../../../shared/desktopActions'

export function ApplicationAutomationSettings() {
  const {snapshot,update}=useAthena()
  const config=snapshot?.settings.applicationAutomation ?? applicationAutomationDefaults
  const [status,setStatus]=useState<AutomationEngineStatus>(), [environment,setEnvironment]=useState<AutomationEngineStatus['environment']>()
  const [notice,setNotice]=useState(''), [checking,setChecking]=useState(false)
  const [confirmFull,setConfirmFull]=useState(false)
  const [trustedApp,setTrustedApp]=useState('')
  const computer=snapshot?.settings.computerUse
  const change=(patch:Partial<ApplicationAutomationConfig>)=>void update({applicationAutomation:{...config,...patch}})
  useEffect(()=>{
    let mounted=true, timer:ReturnType<typeof setTimeout>
    const refresh=async()=>{
      try {const result=await desktop.computerUseCheck('activity'); if(mounted)setStatus(result.automation)}
      catch { /* Explicit connection checks show errors. */ }
      if(mounted)timer=setTimeout(refresh,2500)
    }
    void refresh()
    return ()=>{mounted=false;clearTimeout(timer)}
  },[])
  const control=async(command:AutomationControl)=>{
    setChecking(true);setNotice('')
    try {
      const result=await desktop.computerUseCheck(command)
      setStatus(result.automation)
      if(typeof command==='string')setEnvironment(result.automation?.environment)
      if(command==='status' && config.engine!=='codex')setNotice(result.automation?.credential?'Verified OpenAI API credential saved. Account access is checked when each capability runs.':'Add and verify an OpenAI API key in AI settings, or select Athena Native Automation.')
    } catch {setNotice('Could not complete the request. Check the API connection, account permissions and current task.')}
    finally{setChecking(false)}
  }
  const task=status?.task
  return <>
    {computer && <SettingsDisclosure title="Device and desktop automation">
      <SettingRow title={status?.device?.name??'This computer'} description={status?.device?.locked?'Desktop locked':computer.enabled?'Local automation service connected':'Local device access revoked'}>
        <button type="button" className="button secondary compact" disabled={checking} onClick={async()=>{
          if(!computer.enabled)await update({computerUse:{...computer,enabled:true}})
          await control('restart-service')
        }}>{computer.enabled?'Restart service':'Reconnect device'}</button>
        {computer.enabled && <button type="button" className="button secondary compact" disabled={checking} onClick={()=>void control('revoke-device')}>Revoke device access</button>}
      </SettingRow>
      {status?.device && <SettingRow title="macOS permissions" description={'Accessibility '+(status.device.accessibility?'available':'unavailable')+' · Screen Recording '+(status.device.screen?'available':'unavailable')+(status.device.chromeAutomation?' · Chrome Automation '+status.device.chromeAutomation:'')+'. Review Athena in System Settings → Privacy & Security.'}>{null}</SettingRow>}
      {([
        ['backgroundControl','Background app control','Use supported window controls while you work in another application.'],
        ['livePreview','Live window preview','Show the target window in the upper-right corner of Athena.'],
        ['previewAutoShow','Show preview when automation starts',''],
        ['previewAutoHide','Hide preview when automation finishes',''],
        ['visibleCursor','Automation cursor','Show the location of supported interactions.'],
        ['highlightTargets','Highlight target controls',''],
      ] as const).map(([key,label,description])=><SettingRow key={key} title={label} description={description}>
        <Toggle label={label} checked={computer[key]} onChange={value=>void update({computerUse:{...computer,[key]:value}})}/>
      </SettingRow>)}
      <SettingRow title="Preview quality"><CustomSelect ariaLabel="Preview quality" value={computer.previewQuality} options={[{value:'low',label:'Low · 2 fps'},{value:'balanced',label:'Balanced · 4 fps'},{value:'high',label:'High · 8 fps'}]} onChange={value=>void update({computerUse:{...computer,previewQuality:value==='high'?'high':value==='low'?'low':'balanced'}})}/></SettingRow>
      <button type="button" className="button secondary compact" disabled={!computer.livePreview || !status?.device?.activity} onClick={()=>void control('show-preview')}>Show automation preview</button>
    </SettingsDisclosure>}
    <SettingRow title="Automation engine" description="Codex uses your ChatGPT subscription and prefers native computer use for supported applications.">
      <CustomSelect ariaLabel="Automation engine" value={config.engine} options={[{value:'codex',label:'Codex Computer Use (cua_repl) — Default'},{value:'openai',label:'OpenAI Automation'},{value:'native',label:'Athena Native Automation'}]} onChange={v=>change({engine:v==='codex'?'codex':v==='native'?'native':'openai'})}/>
    </SettingRow>
    {config.engine==='codex' && <SettingRow title="Codex connection" description={status?.codex ? (status.codex.connected ? 'ChatGPT subscription connected' : 'ChatGPT sign-in required')+' · '+status.codex.model+(status.codex.available?'':' · model unavailable') : 'Check the subscription connection and model availability. Voice audio uses your GPT-Live budget.'}>
      <button type="button" className="button secondary compact" disabled={checking} onClick={()=>void control('status')}>Check connection</button>
    </SettingRow>}
      {computer && <>
        <SettingRow title="Hands-free desktop control" description="Allow routine actions in supported apps without asking at every step. macOS permissions, separate screen sharing controls, and sensitive action confirmations still apply.">
          <Toggle label="Hands-free desktop control" checked={computer.approvalMode==='full-access'} onChange={enabled=>{
            if(enabled)setConfirmFull(true)
            else {setConfirmFull(false);void update({computerUse:{...computer,approvalMode:'trusted-session',realtimeAutoShare:[],codexAutoShare:[]}})}
          }}/>
        </SettingRow>
        <SettingRow title="Automation approval mode" description="Controls routine actions in voice and chat sessions.">
          <CustomSelect ariaLabel="Voice approval mode" value={computer.approvalMode} options={[
            {value:'always-ask',label:'Always Ask'},{value:'trusted-session',label:'Trusted Session'},{value:'trusted-applications',label:'Trusted Applications'},{value:'full-access',label:'Full Access'},
          ]} onChange={value=>{
            if(value==='full-access'){setConfirmFull(true);return}
            if(value==='always-ask' || value==='trusted-session' || value==='trusted-applications'){
              setConfirmFull(false);void update({computerUse:{...computer,approvalMode:value,realtimeAutoShare:[],codexAutoShare:[]}})
            }
          }}/>
        </SettingRow>
        {confirmFull && <SettingRow title="Allow routine control across applications?" description="Athena can act on supported controls in authorized applications. Share visible control labels automatically with Realtime so spoken workflows can continue. Window images remain off unless you enable them separately.">
          <button className="button secondary compact" type="button" onClick={()=>setConfirmFull(false)}>Cancel</button>
          <button className="button primary compact" type="button" onClick={()=>{setConfirmFull(false);void update({computerUse:{...computer,approvalMode:'full-access',realtimeAutoShare:['structured']}})}}>Enable Hands-free Control</button>
        </SettingRow>}
        {computer.approvalMode==='full-access' && (['realtimeAutoShare','codexAutoShare'] as const).map(recipient=>
          (['structured','snapshot'] as const).map(scope=>{
            const name=recipient==='codexAutoShare'?'Codex':'OpenAI Realtime'
            const title='Automatically share '+(scope==='structured'?'visible controls':'window images')+' with '+name
            return <SettingRow key={recipient+scope} title={title} description={'Applies to the authorized window during '+(recipient==='codexAutoShare'?'Codex chat and delegated voice tasks.':'Realtime voice tasks.')}>
              <Toggle label={title} checked={computer[recipient].includes(scope)} onChange={enabled=>{
                const scopes=computer[recipient].filter(value=>value!==scope)
                void update({computerUse:{...computer,[recipient]:enabled?[...scopes,scope]:scopes}})
              }}/>
            </SettingRow>
          })
        )}
        <SettingRow title="Voice authorization timeout" description="Grants end when the voice session closes or this time expires.">
          <input className="settings-input" type="number" aria-label="Voice authorization minutes" min={1} max={60}
            defaultValue={computer.authorizationMinutes} key={computer.authorizationMinutes} onBlur={event=>{
              const field=event.currentTarget
              if(field.value && field.validity.valid)void update({computerUse:{...computer,authorizationMinutes:Number(field.value)}})
            }}/>
        </SettingRow>
        {computer.approvalMode==='trusted-applications' && <SettingsDisclosure title="Trusted applications for routine control">
          {computer.trustedRoutineApps.map(id=><SettingRow key={id} title={APPLICATIONS[id].name}>
            <button type="button" className="button secondary compact" onClick={()=>void update({computerUse:{...computer,trustedRoutineApps:computer.trustedRoutineApps.filter(app=>app!==id)}})}>Remove</button>
          </SettingRow>)}
          <SettingRow title="Add trusted application">
            <CustomSelect ariaLabel="Trusted application" value={trustedApp} options={[{value:'',label:'Choose an app'},...Object.entries(APPLICATIONS)
              .filter(([id])=>id!=='terminal' && !computer.trustedRoutineApps.some(app=>app===id)).map(([value,application])=>({value,label:application.name}))]} onChange={setTrustedApp}/>
            <button type="button" className="button secondary compact" disabled={!trustedApp} onClick={()=>{
              const parsed=appIdentifierSchema.safeParse(trustedApp)
              if(parsed.success && !computer.trustedRoutineApps.includes(parsed.data))
                void update({computerUse:{...computer,trustedRoutineApps:[...computer.trustedRoutineApps,parsed.data]}})
              setTrustedApp('')
            }}>Trust app</button>
          </SettingRow>
          {computer.trustedRoutineApps.length>0 && <SettingRow title="Clear trusted applications">
            <button type="button" className="button secondary compact" onClick={()=>void update({computerUse:{...computer,trustedRoutineApps:[]}})}>Clear</button>
          </SettingRow>}
        </SettingsDisclosure>}
        {!!status?.authorization?.length && <SettingRow title="Active voice authorization" description={status.authorization.map(grant=>{
          const app=appIdentifierSchema.safeParse(grant.app)
          const scopes=grant.scopes.map(scope=>scope==='control'?'routine control':scope==='structured'?'structured context':'snapshots').join(', ')
          return (app.success?APPLICATIONS[app.data].name:grant.app)+' · '+scopes
        }).join(' · ')}>
          <button className="button secondary compact" type="button" onClick={()=>void control('revoke-authorization')}>Stop and revoke</button>
        </SettingRow>}
      </>}
    {config.engine==='codex' && <>
      <SettingRow title="Computer-use runtime" description={status?.codex?.detail ?? (status?.codex?.cua==='ready' ? 'cua_repl.js registered. Browser tabs and desktop windows are checked when authorized for a task.' : 'Use Check connection to verify cua_repl.js on this computer.')}>{null}</SettingRow>
      <SettingRow title="Automatic local fallback" description="Use Athena’s local controls when the native plugin is unavailable. Each action keeps its existing permission checks.">
        <Toggle label="Automatic automation fallback" checked={config.fallback} onChange={fallback=>change({fallback})}/>
      </SettingRow>
      <SettingRow title="Local project tabs in Chrome" description="Use Athena’s browser controls when a project chat tests an open localhost tab. Codex plans the steps.">
        <Toggle label="Use Athena’s browser controls for local projects" checked={config.localProjectBrowser} onChange={localProjectBrowser=>change({localProjectBrowser})}/>
      </SettingRow>
    </>}
    {config.engine!=='native' && <SettingRow title="Automation model"><CustomSelect ariaLabel="Automation model" value={config.model} options={[{value:'gpt-6.2-sol',label:'GPT-6.2 Sol'},{value:'gpt-6.2-astra',label:'GPT-6.2 Astra'},{value:'gpt-6-astra',label:'GPT-6 Astra'}]} onChange={v=>{setEnvironment(undefined);change({model:applicationAutomationSchema.shape.model.parse(v)})}}/></SettingRow>
    }
    {config.engine==='openai' && <>
      <SettingRow title="Execution environment" description="Desktop input always runs on this computer. An optional isolated executor can host a managed planning session.">
        <CustomSelect ariaLabel="Execution environment" value={config.environment} options={[{value:'local',label:'Local computer'},{value:'self_hosted',label:'Self-hosted sandbox'}]} onChange={v=>{setEnvironment(undefined);change({environment:v==='self_hosted'?'self_hosted':'local'})}}/>
      </SettingRow>
      {config.environment==='self_hosted' && <SettingsDisclosure title="Connect an isolated executor">
        <SettingRow title="Self-hosted executor" description="Use a dedicated sandbox with an empty /workspace, an environment-scoped key and no host mounts or credentials. Connect its Codex exec-server using the remote URL and environment ID below.">
          <button type="button" className="button secondary compact" disabled={checking} onClick={()=>void control('prepare-environment')}>Prepare executor</button>
          <button type="button" className="button secondary compact" disabled={checking} onClick={()=>void control('status')}>Check connection</button>
        </SettingRow>
        {environment && <><SettingRow title="Executor status"><span>{environment.connected?'Connected':'Waiting for executor'}</span></SettingRow><SettingRow title="Environment ID" description={environment.id}>{null}</SettingRow><SettingRow title="Remote URL" description={environment.remote}>{null}</SettingRow></>}
      </SettingsDisclosure>}
      <SettingRow title="Automatic fallback" description="Use Athena Native Automation when OpenAI is unavailable. Athena checks completed steps before continuing.">
        <Toggle label="Automatic automation fallback" checked={config.fallback} onChange={fallback=>change({fallback})}/>
      </SettingRow>
    </>}
    {config.engine!=='codex' && <>
    <SettingRow title="Persist task sessions" description="Save encrypted task context when OS secure storage is available. Say “resume my last automation” in the same conversation to continue.">
      <Toggle label="Persist automation sessions" checked={config.persist} onChange={persist=>change({persist})}/>
    </SettingRow>
    <SettingsDisclosure title="Automation limits and usage">
      <SettingRow title="Maximum steps per task"><input className="settings-input" type="number" aria-label="Maximum automation steps" min={1} max={16} defaultValue={config.maxSteps} key={config.maxSteps} onBlur={e=>{if(e.target.value && e.target.validity.valid)change({maxSteps:Number(e.target.value)})}}/></SettingRow>
      <SettingRow title="Monthly OpenAI request budget" description="Counts managed planning turns and visual model requests. Set to zero to use native fallback.">
        <input className="settings-input" type="number" aria-label="Monthly OpenAI automation requests" min={0} max={5000} defaultValue={config.monthlyRequests} key={config.monthlyRequests} onBlur={e=>{if(e.target.value && e.target.validity.valid)change({monthlyRequests:Number(e.target.value)})}}/>
      </SettingRow>
      <SettingRow title="Monthly estimated-cost threshold" description="USD. Athena checks reported usage before the next request. An individual request can cross the threshold. Unknown charges pause further OpenAI requests.">
        <input className="settings-input" type="number" aria-label="Monthly automation cost threshold" placeholder="No limit" min={0} max={10000} step="0.01" defaultValue={config.monthlyEstimateUSD??''} key={config.monthlyEstimateUSD??'none'} onBlur={e=>{if(e.target.validity.valid)change({monthlyEstimateUSD:e.target.value===''?null:Number(e.target.value)})}}/>
      </SettingRow>
      <SettingRow title="This month" description={status?status.requests+' requests · $'+status.estimatedUSD.toFixed(4)+' estimated from reported tokens'+(status.unreported?' · '+status.unreported+' with unreported usage':''):'Checking local usage…'}>{null}</SettingRow>
      <SettingRow title="OpenAI connection" description={status?(status.credential?'Verified API key saved':'API key unavailable'):'Checking credential status…'}>
        <button type="button" className="button secondary compact" disabled={checking} onClick={()=>void control('status')}>Check status</button>
      </SettingRow>
    </SettingsDisclosure></>}
    {task && <SettingRow title={task.paused?'Automation paused':task.action} description={[task.engine,task.model,task.application,task.steps+' verified steps',Math.max(0,Math.floor((Date.now()-task.started)/1000))+'s'].filter(Boolean).join(' · ')}>
      <button type="button" className="button secondary compact" onClick={()=>void control({action:task.paused?'resume':'pause',taskId:task.id})}>{task.paused?'Resume':'Pause'}</button>
      <button type="button" className="button secondary compact" onClick={()=>void control({action:'stop',taskId:task.id})}>Stop</button>
    </SettingRow>}
    {notice && <p className="settings-note" role="status">{notice}</p>}
  </>
}
