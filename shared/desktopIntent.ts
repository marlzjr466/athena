import { musicStyle, realtimeTools } from './realtimeVoice'
import { matchesSearchTopic, parseBrowserSearchRequest } from './applicationAutomation'

/** A reply is meaningful only to a live, identified question. Never use it as a new task. */
export function confirmsPendingAction(text:string){
  const answer=text.normalize('NFKC').toLowerCase().replace(/[.!，,]+/g,' ').replace(/\s+/g,' ').trim()
  return /^(?:(?:yes|yeah|yep|correct|right|sure|go ahead|please do|that['’]?s fine|that['’]?s right|continue|ok(?:ay)?|do it|oo|opo|sige|gawin mo|tuloy|tama|please|po)(?: |$))+$/.test(answer) &&
    !/^(?:(?:please|po)(?: |$))+$/.test(answer)
}

// A semantic reply can resolve only the pending low-risk search question. Native
// permission prompts and scoped grants are handled by the authorization service.
export function agreesToSearch(text:string,decision:unknown){
  if(decision!=='approve' || /[?]/.test(text) ||
      /\b(?:no|not|nope|maybe|unsure|instead|wait|later|stop|cancel|if|hindi|huwag|wag|teka|baka|siguro|pero|kung)\b/i.test(text))return false
  if(confirmsPendingAction(text))return true
  // Even an affirmative model classification needs evidence of assent in the
  // actual reply. A topic change must never submit the pending query.
  return /^(?:sounds (?:good|right)|that works(?: for me)?|you(?:’ve|'ve| have) got it|go for it|exactly|perfect|correct|yes|sure|okay|sige|oo|opo|tama(?:ng)?|ayos|payag ako|ituloy mo|gan[ou]n nga)\b/i.test(text.trim())
}

export const sensitiveComputerControl=/\b(?:buy|purchase|checkout|payment|subscribe|send|post|publish|delete|erase|remove|password|credential|login|log in|sign in|account|transfer|confirm|permission|token|allow access|approve|grant access|commit|push|install)\b/i
export const excludesDesktopAction=(s:string)=>/\b(?:do not|don['’]t|never mind|huwag|wag|ayoko|what if|paano kung|how (?:do I|would I|to)|instead of)\b/i.test(s)

/** Realtime supplies the meaning. Local checks constrain destinations and outbound
 * search data. Playback changes stay inside the same verified public video tab. */
export function normalizeMediaIntent(raw:unknown,speech:string,continuing:boolean){
  const cmd=realtimeTools.youtube_window.schema.parse(raw)
  const words=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()
  const named=/\byou\s*tube\b/i.test(speech)
  const input=cmd.action!=='inspect' && cmd.action!=='suggestions'
  const resume=continuing && cmd.action==='play' && /^(?:continue|tuloy)[.! ]*$/i.test(speech.trim())
  if(!speech.trim() || input && (excludesDesktopAction(speech) || confirmsPendingAction(speech) && !resume) ||
      /\b(?:safari|edge|firefox|spotify|apple music|soundcloud)\b/i.test(speech))
    return {error:'I need a clear request for this player.'} as const
  if(cmd.action==='suggestion' && cmd.topic && !(' '+words(speech)+' ').includes(' '+words(cmd.topic)+' '))
    return {error:'Which of the visible suggestions did you mean?'} as const
  const music=cmd.action==='play-topic'
  if(!named && !continuing && !music)return {error:'Which player did you mean?'} as const
  if(cmd.newTab && !/\b(?:new|another|bagong)\s+tab\b/i.test(speech))return {error:'Would you like a new tab?'} as const
  if(music || cmd.action==='search'){
    const topic=cmd.topic?.trim()
    const literal=topic && words(topic) && (' '+words(speech)+' ').includes(' '+words(topic)+' ')
    const parsed=parseBrowserSearchRequest(speech)?.query
    if(topic && (literal || parsed && matchesSearchTopic(parsed,topic,speech)))return {command:cmd,selectSite:named || !continuing} as const
    const genre=cmd.genre ?? (topic && musicStyle.safeParse(topic.toLowerCase().replace(/ music$/,'')).data)
    if(music && (!topic || genre || /^(?:some )?music$/i.test(topic)))
      return {command:{...cmd,topic:genre ? genre+' music':'music'},selectSite:named || !continuing} as const
    return {error:'What would you like me to look for?'} as const
  }
  return {command:cmd,selectSite:named} as const
}
