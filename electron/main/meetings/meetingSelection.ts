import type { MeetingTarget } from '../../../shared/meetings'

const normalized = (value: string) => value.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()

export function activeMeetingTarget(target:MeetingTarget) {
  return target.playing && (target.kind==='conference' || target.kind==='browser' && target.usingInput===true)
}

export function selectMeetingApplication(targets: MeetingTarget[], requested?: string) {
  const name = normalized(requested || '')
  const browserMeeting = /^(?:google meet|meet|teams web|zoom web)$/.test(name)
  const candidates = targets.filter(target => {
    if (browserMeeting) return target.kind === 'browser'
    if (!name) return target.kind === 'conference' || activeMeetingTarget(target)
    return normalized(target.id) === name || normalized(target.name).includes(name)
  })
  const exact = candidates.filter(target => normalized(target.name) === name || normalized(target.id) === name)
  const calls = candidates.filter(activeMeetingTarget)
  const playing = calls.length ? calls : candidates.filter(target => target.playing)
  return { target: exact.length === 1 ? exact[0] : candidates.length === 1 ? candidates[0] : playing.length === 1 ? playing[0] : undefined, candidates }
}

export function selectMeetingWindow(windows: Array<{id:string;name:string}>, requested?:string, previous?:string) {
  const named = normalized(requested || '')
  if (named) {
    const exact = windows.filter(w => normalized(w.name) === named)
    const matches = exact.length ? exact : windows.filter(w => normalized(w.name).includes(named))
    return matches.length === 1 ? matches[0] : undefined
  }
  const stillOpen = windows.find(w => w.id === previous)
  if (stillOpen) return stillOpen
  const eligible = windows.filter(w => !/\b(?:chat|settings|calendar|notification|share meeting tab with athena)\b/i.test(w.name))
  const presentations = eligible.filter(w => /\b(?:presentation|presenting|shared (?:screen|content)|screen share|slide)\b/i.test(w.name))
  if (presentations.length === 1) return presentations[0]
  const calls = eligible.filter(w => /\b(?:meeting|call|webinar|meet)\b/i.test(w.name))
  if (calls.length === 1) return calls[0]
  return eligible.length === 1 ? eligible[0] : undefined
}
