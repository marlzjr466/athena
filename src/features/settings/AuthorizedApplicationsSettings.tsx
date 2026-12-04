import { useRef, useState } from 'react'
import { AppWindow } from 'lucide-react'
import type { AuthorizedApplicationsCommand, AuthorizedApplicationsView } from '../../../shared/automation'
import type { Settings } from '../../../shared/settings'
import { APPLICATIONS } from '../../../shared/desktopActions'
import { SettingRow, SettingsDisclosure, Toggle } from '../../components/ui/Controls'
import { CustomSelect } from '../../components/ui/CustomSelect'
import { desktop } from '../../services/desktop'

type ComputerSettings = Settings['computerUse']

export function AuthorizedApplicationsSettings({ computer, change }: { computer: ComputerSettings; change(patch: Partial<ComputerSettings>): void }) {
  const [view, setView] = useState<AuthorizedApplicationsView>()
  const [selected, setSelected] = useState('')
  const [message, setMessage] = useState<{ text: string; error?: boolean }>()
  const [busy, setBusy] = useState(false)
  const inFlight = useRef(false)
  const savedKeys = new Set(computer.authorizedApplications.map(app => app.key))
  const options = view?.installed.filter(app => !savedKeys.has(app.key)) ?? []
  const selectedApp = options.find(app => app.key === selected)

  async function submit(command: AuthorizedApplicationsCommand, success?: string) {
    if (inFlight.current) return
    inFlight.current = true
    setBusy(true)
    setMessage(undefined)
    try {
      const result = await desktop.authorizedApplications(command)
      setView(result)
      if (command.action === 'add') setSelected('')
      if (success) setMessage({ text: success })
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message.replace(/^Error invoking remote method '[^']+': Error: /, '') : 'Could not update Authorized applications.', error: true })
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  return <SettingsDisclosure title="Authorized applications" onOpen={() => void submit({ action: 'list' })}>
    {Object.entries(APPLICATIONS).map(([id, app]) => <SettingRow key={id} title={app.name}>
      <Toggle label={'Allow ' + app.name} checked={!computer.blockedApps.includes(id)} onChange={on => change({ blockedApps: on ? computer.blockedApps.filter(key => key !== id) : [...computer.blockedApps, id] })}/>
    </SettingRow>)}
    <h3 className="settings-note authorized-applications-heading">Custom applications</h3>
    {computer.authorizedApplications.map(app => {
      const installation = view?.saved.find(entry => entry.key === app.key)
      const availability = installation?.available === true ? 'Installed' : installation?.available === false ? 'Unavailable' : 'Installation status unknown'
      return <SettingRow key={app.key} title={app.name} description={availability}
        icon={installation?.icon ? <img src={installation.icon} alt="" width={24} height={24}/> : <AppWindow size={18} aria-hidden="true"/>}>
        <Toggle label={'Allow ' + app.name} checked={app.enabled} disabled={busy}
          onChange={enabled => void submit({ action: 'enable', key: app.key, enabled }, `${app.name} ${enabled ? 'enabled' : 'disabled'}.`)}/>
        <button type="button" className="button secondary compact" aria-label={'Remove ' + app.name} disabled={busy}
          onClick={() => void submit({ action: 'remove', key: app.key }, `${app.name} removed.`)}>Remove</button>
      </SettingRow>
    })}
    <SettingRow title="Additional application">
      <CustomSelect ariaLabel="Additional application" value={selectedApp?.key ?? ''} disabled={busy || !options.length}
        options={[{label:'Choose application',value:''}, ...options.map(app => ({ label: app.name, value: app.key }))]} onChange={setSelected}/>
      <button type="button" className="button secondary compact" disabled={busy || !selectedApp}
        onClick={() => { if (selectedApp) void submit({ action: 'add', key: selectedApp.key }, `${selectedApp.name} added.`) }}>Add Application</button>
    </SettingRow>
    <button type="button" className="button secondary compact" disabled={busy} onClick={() => void submit({ action: 'list' })}>Find installed applications</button>
    {view?.discoveryIssue && <p className="settings-note">{view.discoveryIssue}</p>}
    {message && <p className="settings-note" role={message.error ? 'alert' : 'status'}>{message.text}</p>}
  </SettingsDisclosure>
}
