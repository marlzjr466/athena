import type { Snapshot } from '../../../shared/contracts'

export function handsFreeStatus(snapshot: Snapshot | null) {
  if (!snapshot?.settings.voiceInteraction.handsFreeEnabled) return 'Off'
  if (!snapshot.visible) return 'Paused while Floating Athena is hidden'
  const status = snapshot.handsFreeState
  switch (status?.state) {
    case 'error': return status.message ?? 'Microphone unavailable'
    case 'standby': return 'Listening for Athena'
    case 'listening': return 'Hearing speech'
    case 'follow-up': return 'Ready for follow-up'
    case 'processing': return status.message ?? 'Processing'
    case 'speaking': return 'Athena is speaking'
    default: return status?.message ?? 'Starting microphone…'
  }
}
