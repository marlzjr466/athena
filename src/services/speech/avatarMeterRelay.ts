import type { AvatarMeter } from '../../../shared/speech'
import { receiveAvatarMeter } from '../../three/voiceAmplitude'
import { desktop } from '../desktop'

const sent={microphone:-Infinity,playback:-Infinity}
const lastLevel={microphone:0,playback:0}

// The source window gets the full-rate meter. The other avatar surface gets
// numeric envelopes only, with an immediate release on mute or interruption.
export function relayAvatarMeter(sample:AvatarMeter) {
  receiveAvatarMeter(sample)
  const source=sample.source??'playback',now=performance.now()
  if(sample.cue || now-sent[source]>=80 || (!sample.level && lastLevel[source]>0)){
    sent[source]=now;lastLevel[source]=sample.level
    void desktop.reportSpeechLevel?.(sample).catch(()=>{})
  }
}
