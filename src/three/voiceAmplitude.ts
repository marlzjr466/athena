import type { AvatarMeter, AudioBands } from '../../shared/speech'

const signals={playback:{level:0,at:-Infinity,bands:undefined as AudioBands|undefined},microphone:{level:0,at:-Infinity,bands:undefined as AudioBands|undefined}}
export const avatarCue={wake:-Infinity,interrupted:-Infinity}
export function receiveAvatarMeter({source='playback',level,bands,cue}:AvatarMeter){
  const now=performance.now()
  if(cue){avatarCue[cue]=now; if(cue==='wake')return}
  const meter=signals[source]
  meter.level=Number.isFinite(level)?Math.max(0,Math.min(1,level)):0
  meter.bands=bands
  meter.at=now
}
export function avatarAudio(source:keyof typeof signals,now=performance.now()){
  const signal=signals[source]
  return now-signal.at<260 ? signal : undefined
}
export function setVoiceAmplitude(level:number,bands?:AudioBands){receiveAvatarMeter({level,bands})}
export function voiceAmplitude(): number {return avatarAudio('playback')?.level??0}
export function mouthOpenForAmplitude(level:number,speaking:boolean){return speaking?Math.min(1,Math.max(0,level)):0}
