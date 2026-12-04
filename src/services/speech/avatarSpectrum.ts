import type { AudioBands } from '../../../shared/speech'

// Four broad bands from the already connected playback analyser. Nothing from
// the underlying audio buffer crosses a window boundary.
export function spectrumReader(analyser: AnalyserNode, sampleRate: number) {
  const bins = new Uint8Array(analyser.frequencyBinCount)
  const band: AudioBands = [0,0,0,0]
  const bounds = [65,300,1050,3000,7300].map(hz=>Math.min(bins.length,Math.max(1,Math.round(hz*analyser.fftSize/sampleRate))))
  return () => {
    if(!bins.length)return band
    analyser.getByteFrequencyData(bins)
    for(let b=0;b<4;b++){
      let sum=0
      for(let k=bounds[b];k<bounds[b+1];k++)sum+=bins[k]*bins[k]
      band[b]=Math.sqrt(sum/Math.max(1,bounds[b+1]-bounds[b]))/255
    }
    return band
  }
}

// Silero supplies 16 kHz PCM. Sample three frequencies per visual band on a
// Hann window; this taps its existing frames without opening another mic.
const frequencies=[125,187.5,250,375,625,875,1250,1750,2500,3375,4250,6000]
const coefficients=frequencies.map(hz=>2*Math.cos(2*Math.PI*hz/16000))
const windowSize=256
const hann=Float32Array.from({length:windowSize},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(windowSize-1)))
export function microphoneBands(frame:Float32Array):AudioBands {
  const bands:AudioBands=[0,0,0,0]
  const count=Math.min(windowSize,frame.length)
  for(let i=0;i<coefficients.length;i++){
    let a=0,b=0
    for(let j=0;j<count;j++){const value=frame[j]*hann[j]+coefficients[i]*a-b;b=a;a=value}
    const power=a*a+b*b-coefficients[i]*a*b
    bands[Math.floor(i/3)]+=Math.max(0,power)
  }
  for(let i=0;i<4;i++)bands[i]=Math.min(1,Math.sqrt(bands[i])*16/windowSize)
  return bands
}
