import { z } from 'zod'
import { confirmsPendingAction } from './desktopIntent'
// The model selects an operation. The original user turn supplies the question.
export const meetingIntentSchema=z.object({
  operation:z.enum(['open','start','confirm','cancel-start','pause','resume','stop','status','ask','summary','minutes','screen','history','forget','watch','unwatch','follow-screen','unfollow-screen']),
  microphone:z.boolean().optional(),
  presentation:z.boolean().optional(),
  keepNotes:z.boolean().optional(),
  transcription:z.enum(['local','openai']).optional(),
  window:z.string().trim().max(240).optional(),
  application:z.string().trim().max(100).optional(),
  title:z.string().trim().max(200).optional(),
  from:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  through:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()
}).strict()
export type MeetingIntent=z.infer<typeof meetingIntentSchema>

export function meetingConsentResponse(request:string):'confirm'|'cancel-start'|undefined {
  const reply=request.normalize('NFKC').toLowerCase().replace(/[’]/g,"'").replace(/^(?:(?:hey|hi)\s+)?athena\b[\s,.!]*/,'').trim()
  if(/\b(?:no|nope|cancel|never mind|not now|don't start|do not start|hold off|hindi|huwag|wag)\b/.test(reply))return 'cancel-start'
  if(/[?？]|\b(?:not|never|haven't|hasn't|didn't|unless|except|but|instead|maybe|if|after|until|only|wait|pero|kung)\b/.test(reply))return
  // Each clause must express assent, participant notice or a request to begin.
  // Text naming a new destination or changing the recording scope is a new request.
  const assent=reply
    .replace(/\b(?:i(?:'ve| have)?|we(?:'ve| have)?)\s+(?:already\s+)?(?:informed|notified|told)\s+(?:everyone|everybody|them|my teams?|the team|the participants|all (?:the )?participants)\b/g,'yes')
    .replace(/\b(?:everyone|everybody|they|(?:all )?(?:the )?participants|my team|we all)\s+(?:already\s+)?(?:knows?|agrees?|agreed|consents?|consented|(?:has|have|had) (?:already )?(?:been (?:notified|informed|told)|agreed|consented)|(?:is|are|was|were) (?:aware|informed|okay with it))\b/g,'yes')
    .replace(/\b(?:(?:you can|you may|let's)\s+)?(?:start|begin|proceed)(?:\s+(?:taking (?:(?:the |my |meeting )*notes|minutes)|listening|(?:the )?recording|(?:the |my )?(?:meeting )?notes))?(?:\s+(?:now|please))?\b/g,'go ahead')
    .replace(/\b(?:you have my permission|i (?:give|gave) (?:you )?(?:my )?(?:consent|permission))(?: to (?:go ahead|take notes|record))?\b/g,'yes')
    .replace(/\b(?:nasabihan ko na (?:sila|ang lahat)|alam na (?:nila|ng lahat)|simulan mo na|magsimula ka na)\b/g,'yes')
    .replace(/\b(?:i (?:agree|consent|confirm)|go for it|sounds good|that's (?:okay|fine)|absolutely|confirmed)\b/g,'yes')
    .replace(/\b(?:and then|and)\b/g,' ').replace(/[;:—–]/g,' ')
  return confirmsPendingAction(assent)?'confirm':undefined
}

// Fast path for common addressed requests. The structured model tool also accepts
// free-form requests, including names and languages outside these examples.
export function meetingVoiceIntent(request:string, inMeeting=false):MeetingIntent|undefined {
  const text=request.toLowerCase().replace(/[’']/g,"'").trim()
  const presentation=/\b(?:shared (?:screen|content|slides?)|presentation|screen shar(?:e|ing)|slides?)\b/.test(text)
  if(inMeeting && presentation && /\b(?:earlier|previous|previously|prior|last slide|kanina)\b/.test(text) && /\b(?:what|show|recall|read|explain|describe|ano)\b/.test(text))return {operation:'ask'}
  if(presentation && /\b(?:stop|disable|turn off|don't|do not)\s+(?:(?:looking at|watching|following|reading|tracking)\s+)?(?:the |my |their )?(?:shared|presentation|slides?|screen shar)/.test(text))return {operation:'unfollow-screen'}
  if(inMeeting && presentation && /^(?:are you|is athena|can you see whether|are we)\b.*\b(?:following|watching|aware|seeing)\b/.test(text))return {operation:'status'}
  if(presentation && /\b(?:watch|follow|keep an eye on|stay aware of|be aware of|track)\b/.test(text) && !/take (?:meeting )?notes|start (?:listening|recording)/.test(text))return {operation:'follow-screen'}
  if(/\b(?:enable|turn on|disable|turn off|switch on|switch off)\s+(?:the\s+)?live meeting notes\b/.test(text)){
    return {operation:/\b(?:disable|off)\b/.test(text)?'unwatch':'watch'}
  }
  if(/\b(?:meetings?|stand-?up|call)\b/.test(text)&&/\b(?:what|recall|remind me|show|read|find|look up)\b/.test(text)){
    const date=new Date(), day=(d:Date)=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
    if(/\byesterday\b/.test(text)){
      date.setDate(date.getDate()-1)
      return {operation:'history',from:day(date),through:day(date)}
    }
    const weekday=text.match(/\blast (sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/)
    if(weekday){
      const n=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'].indexOf(weekday[1])
      date.setDate(date.getDate()-((date.getDay()-n+7)%7||7))
      return {operation:'history',from:day(date),through:day(date)}
    }
    if(/\blast week\b/.test(text)){
      date.setDate(date.getDate()-(date.getDay()+6)%7-7)
      const from=day(date);date.setDate(date.getDate()+6)
      return {operation:'history',from,through:day(date)}
    }
  }
  if(/\b(?:meetings?|calls)\b/.test(text)&&/\b(?:offer to|remind me|ask me|let me know when|watch for|(?:enable|disable|turn off|stop) (?:automatic )?meeting detection|automatically (?:take|offer to take) notes (?:for|in|during) (?:all|my|future|every))\b/.test(text)){
    if(/\b(?:stop|disable|don't|never|turn off)\b/.test(text))return {operation:'unwatch'}
    return {operation:'watch'}
  }
  if(/\b(?:never|don't|do not|huwag|wag)\s+(?:start|listen|record|take notes)/i.test(text))return
  if(/\b(?:open|show(?: me)?|bring up|pull up|take me to|go to|switch to)\b.{0,45}\b(?:my notes|(?:meeting|call) (?:awareness|intelligence|notes|workspace))\b/.test(text))return {operation:'open'}
  const context=inMeeting||/\b(?:meetings?|call|teams|zoom|google meet|presentation|shared screen|pulong|miting)\b/.test(text)
  if(!context)return
  const app=request.match(/\b(?:in|using|on|sa)\s+((?:Google Chrome|Microsoft Teams|Microsoft Edge|Teams|Zoom|Safari|Chrome|Edge|Google Meet)\b[^?!.]*?)(?:\s+(?:and|while|without|with|but|for me)\b|[?!.]|$)/i)?.[1]?.trim()
    ||request.match(/\b(?:Microsoft Teams|Teams|Zoom|Google Meet|Safari|Google Chrome|Microsoft Edge)\b/i)?.[0]
  const application=app&&app.replace(/\s+(?:meeting|call|please)\s*$/i,'')
  if(/\b(?:stop|finish|end|tapos|tigil)\b.{0,35}\b(?:listening|recording|taking notes|meeting awareness|meeting notes|pagre-record)\b/.test(text))return {operation:'stop'}
  if(/\b(?:pause|hold off)\b.{0,35}\b(?:listening|recording|taking notes|meeting)\b/.test(text))return {operation:'pause'}
  if(/\b(?:resume|continue|keep|start again)\b.{0,24}\b(?:listening|recording|taking notes)\b/.test(text)&&inMeeting)return {operation:'resume'}
  if(/\b(?:listen (?:in|to)|start (?:listening|recording)|record (?:my|this|the|our)|take (?:some |the )?(?:notes|minutes)|keep (?:notes|track)|sit in on|makinig|magtala)\b/.test(text)){
    const microphone=/\b(?:without (?:my |the )?(?:mic(?:rophone)?|voice)|remote (?:audio )?only|only (?:the )?(?:other|participants))\b/.test(text)?false:undefined
    const temporary=/\b(?:temporar(?:y|ily)|just for (?:now|this session)|(?:don't|do not) (?:save|keep|store)(?: (?:the|my))? notes)\b/.test(text)
    const audioOnly=/\b(?:(?:audio|sound) only|only (?:the )?audio|without (?:the |my |their )?(?:shared )?(?:screen|slides)|(?:don't|do not) (?:watch|read|capture) (?:the |my |their )?(?:shared )?screen)\b/.test(text)
    return {operation:'start',...(audioOnly?{presentation:false}:{}),...(application?{application}:{}),...(microphone===false?{microphone:false}:{}),...(temporary?{keepNotes:false}:{})}
  }
  if(/\b(?:explain|what|read|describe|understand|can you see|ano|ipaliwanag)\b/.test(text)&&/\b(?:shared screen|presentation|slides?|they.{1,5}(?:re )?(?:sharing|showing|presenting)|sine.share)\b/.test(text))return {operation:'screen',...(application?{application}:{})}
  if(/\b(?:minutes|minutas|katitikan)\b/.test(text))return {operation:'minutes'}
  if(/\b(?:summary|summari[sz]e|recap|what did i miss|buod|ibuod)\b/.test(text))return {operation:'summary'}
  if(inMeeting&&/\b(?:what (?:did they|are they|should i)|my (?:task|ticket)|action items|agreed requirements|pinag.usapan|napag.usapan|sinabi nila)\b/.test(text))return {operation:'ask'}
}
