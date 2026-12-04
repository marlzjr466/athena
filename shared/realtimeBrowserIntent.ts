import { voiceBrowserActionSchema } from './voiceBrowser'
import { parseBrowserSearchRequest, parseBrowserTabRequest } from './applicationAutomation'

const ordinals=['first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth']
const filipinoOrdinals=['una','pangalawa','pangatlo','pang-apat','panlima']
const ordinalWords=[...ordinals,...filipinoOrdinals,'top','[1-9]\\d?(?:st|nd|rd|th)?'].join('|')
const resultCommand=new RegExp('(?:^|[.!?,;]\\s*|\\b(?:and then|and|then)\\s+)(play|open|select|watch|i-?play|paki-?play|panoorin) (?:(?:the|that|ang|yung|iyong) )?('+ordinalWords+')(?: (?:one|video(?: result)?|result)|(?:ng | na )(?:video|resulta))?[.!?]*$','i')
const referencedResult=new RegExp('^(?:that|the) ('+ordinalWords+') (?:one|video|result)(?: (?:looks|sounds) (?:good|great|interesting))?[.,! ]+(?:please )?(play|open|watch) (?:it|that one)[.!?]*$','i')
const unsafe=/\b(?:do not|don['’]t|never mind|instead of|unless|without|how (?:do I|to)|what if|huwag|wag|hindi|if you)\b/i

export function realtimeBrowserIntent(utterance:string){
  if(unsafe.test(utterance))return {}
  const text=utterance.trim().replace(/^(?:hey[, ]+)?athena[,!: ]+/i,'')
    .replace(/^(?:(?:actually|okay|now|please|can you|could you|would you|pwede mo bang)[, ]+)+/i,'')
  const result=resultCommand.exec(text)
  const reference=referencedResult.exec(text)
  const ordinal=(result?.[2]??reference?.[1])?.toLowerCase()
  const index=ordinal==='top'?1:ordinal && (ordinals.includes(ordinal)?ordinals.indexOf(ordinal)+1:filipinoOrdinals.includes(ordinal)?filipinoOrdinals.indexOf(ordinal)+1:Number.parseInt(ordinal,10))
  const prefix=(result?text.slice(0,result.index):text).trim()
    .replace(/^in (?:my |the )?(?:current |existing |active )?((?:google )?chrome|(?:microsoft )?edge|safari|firefox)(?: browser| window| tab)?,\s*/i,'Use $1, ')
  const search=parseBrowserSearchRequest(prefix)
  const site=parseBrowserTabRequest(prefix)
  const verb=result?.[1]??reference?.[2]
  const playback=/^(resume|play|start|pause|i-?pause|paki-?pause|ituloy|i-?play)(?: (?:it|this|that|(?:the |ang |yung )?(?:current )?(?:video|music|playback)))?(?: (?:again|now|muna|ulit|for (?:a |one )?(?:moment|second|minute)))?[.!? ]*$/i.exec(text)
  const media=verb && /play|watch|panoorin/i.test(verb)?'play':playback?(/pause/i.test(playback[1])?'pause':'play'):undefined
  const navigation=/^(?:(?:go|take me|bring me) back|return)(?: to (?:the |my )?(?:search results|results|previous (?:browser )?page))?[?!. ]*$/i.test(text) || /^(?:previous (?:browser )?page|balik sa (?:mga )?(?:resulta|results))[?!. ]*$/i.test(text)?'back':
    /^(?:go forward|forward (?:one |a )?page)[?!. ]*$/i.test(text)?'forward':undefined
  return {search,site,index,media,navigation}
}

export const requestsBackgroundOnly=(utterance:string)=>/\b(?:in (?:the )?background|without (?:switching|taking focus|stealing focus|interrupting me|moving (?:my|the) (?:mouse|cursor)|bringing .* to (?:the )?front)|while I (?:continue |keep )?(?:working|using|typing)|keep (?:this|my|the current) (?:app|window) (?:in front|focused))\b/i.test(utterance)

function browserTaskText(speech:string) {
  const trailing=/[, ]+(?:in (?:the )?background|without (?:interrupting me|stealing focus|taking focus|switching apps)|while I (?:continue |keep )?(?:working|typing)(?: in [\p{L} .-]{1,40})?)(?:,? please)?[.!? ]*$/iu
  const leading=/^(?:(?:hey[, ]+)?athena[,!: ]+)?(?:in (?:the )?background|while I (?:continue |keep )?working)[, ]+/i
  return speech.replace(leading,'').replace(trailing,'').trim()
}

/** Resolve browser-tool proposals against the spoken request and the last
 * verified YouTube tab. A change of site or browser ends implicit targeting. */
export function youtubeBrowserStep(speech:string,continuing:boolean,raw:unknown){
  const parsed=voiceBrowserActionSchema.safeParse(raw)
  if(!parsed.success || /\b(?:safari|edge|firefox|spotify|soundcloud)\b/i.test(speech))return
  const step=parsed.data
  const intent=youtubeVoiceCommand(speech,continuing)
  const knownPlayer=continuing && /\b(?:video|playback|player|search results)\b/i.test(speech)
  if(!intent && !knownPlayer)return
  if(step.action==='inspect' || step.action==='read')return {action:'inspect'}
  if(step.action==='first-video')return {action:'result',index:1}
  if(step.action==='video-result')return {action:'result',index:step.index}
  if(step.action==='media' && (step.operation==='play' || step.operation==='pause'))return {action:step.operation}
  if(step.action==='back')return {action:'back'}
  if(step.action==='submit-search' && intent?.action==='search' && step.text===intent.topic)return intent
}

export function youtubeVoiceCommand(speech:string, continuing:boolean) {
  const named=/\byou\s*tube\b/i.test(speech)
  if ((!named && !continuing) || /\b(?:safari|edge|firefox)\b/i.test(speech)) return
  const intent=realtimeBrowserIntent(browserTaskText(speech))
  const search=realtimeBackgroundSearch(speech)?.search ?? intent.search
  const destination=search?.destination ?? intent.site?.destination
  if (destination && !['www.youtube.com','youtube.com'].includes(new URL(destination).hostname)) return
  if (search) return {action:intent.media==='play'?'play-topic':'search',topic:search.query,newTab:search.newTab}
  if (intent.index && (intent.media==='play' || /\b(?:open|select)\b/i.test(speech))) return {action:'result',index:intent.index}
  if (intent.navigation==='back') return {action:'back'}
  if (intent.media) return {action:intent.media}
  if (named && intent.site?.destination) return {action:'open'}
  if (continuing && /^(?:(?:now|okay|ok|please|you can|can you)[, ]+)*(?:try (?:it |that )?again|retry)(?: now)?[.!? ]*$/i.test(speech.trim())) return {action:'inspect'}
}

/** Resolve a standalone background search from the same parsed intent used
 * for foreground browsing. Keep the work/focus constraint out of the query. */
export function realtimeBackgroundSearch(utterance:string){
  if(!requestsBackgroundOnly(utterance))return
  const body=browserTaskText(utterance)
  if(utterance.trim()===body || requestsBackgroundOnly(body))return
  const suffix=/[, ]+in (?:my |the )?(?:(?:google )?(chrome)|(?:microsoft )?(edge))(?: browser| window| tab)?[.!? ]*$/i.exec(body)
  const requestText=suffix?body.slice(0,suffix.index):body
  const {search,index,media}=realtimeBrowserIntent(requestText)
  const browser=suffix?(suffix[1]?'chrome':'edge'):search?.browser
  if(!search || index!==undefined || media || search.newTab || !search.destination || search.query.length>500 ||
      browser && browser!=='chrome' && browser!=='edge' || suffix && search.browser && search.browser!==browser)return
  return {requestText,search,browser:browser as 'chrome'|'edge'|undefined}
}

export async function submitRealtimeSearch(
  run:(args:unknown)=>Promise<Record<string,unknown>>,
  search:{action:'submit-search';label?:string;text:string},
  recheck:()=>Promise<void>,
){
  const inspected=await run({action:'inspect'})
  if(inspected.ok!==true)return inspected
  const data=inspected.data as {controls?:Array<{label?:string;searchField?:boolean;enabled?:boolean}>}|undefined
  const fields=data?.controls?.filter(field=>field.searchField && field.enabled && typeof field.label==='string')??[]
  const matches=fields.length===1?fields:fields.filter(field=>field.label===search.label)
  const label=matches.length===1?matches[0].label:undefined
  if(!label)return {ok:false,verified:false,message:'The current page does not expose one identifiable search field.'}
  await recheck()
  const edited=await run({action:'type',label,text:search.text})
  if(edited.ok!==true || edited.verified!==true)return {
    ok:false,verified:false,message:typeof edited.message==='string'?edited.message:'The dictated text could not be verified. Nothing was submitted.',
  }
  await recheck()
  return run({...search,label})
}
