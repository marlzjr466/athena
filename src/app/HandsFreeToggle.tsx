import { Mic, MicOff } from 'lucide-react'
import { handsFreeStatus } from '../features/voice/handsFreeStatus'
import { useAthena } from '../store/athenaStore'

export function HandsFreeToggle() {
  const snapshot = useAthena((state) => state.snapshot)
  const pending = useAthena((state) => state.handsFreePending)
  const setHandsFree = useAthena((state) => state.setHandsFree)
  const enabled = snapshot?.settings.voiceInteraction.handsFreeEnabled ?? false
  const phase = snapshot?.handsFreeState?.state
  const available = enabled && snapshot?.visible && phase && phase !== 'paused' && phase !== 'error'
  const label = enabled ? 'Disable hands-free voice' : 'Enable hands-free voice'
  const status = handsFreeStatus(snapshot)
  const Icon = available ? Mic : MicOff

  return <button type="button" className={`icon-button header-microphone${available ? ' is-active' : ''}`}
    aria-label={label} aria-pressed={enabled} aria-description={status} title={enabled ? `${label}\n${status}` : label}
    disabled={!snapshot || pending} onClick={async () => {
      const result = await setHandsFree(!enabled)
      if (!result.ok) useAthena.setState({ error: result.message ?? 'Could not change hands-free listening.' })
    }}><Icon size={17} aria-hidden="true" /></button>
}
