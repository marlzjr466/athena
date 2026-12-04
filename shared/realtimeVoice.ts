import { z } from 'zod'

export const REALTIME_MODEL = 'gpt-realtime-2.1'
export const realtimeVoices = ['marin','cedar','alloy','ash','ballad','coral','echo','sage','shimmer','verse'] as const
export const realtimePreferences = z.object({
  voice:z.enum(realtimeVoices).default('marin'),
  effort:z.enum(['minimal','low','medium','high']).default('low'),
  interactive:z.boolean().default(true),
  screen:z.boolean().default(true),
  annotations:z.boolean().default(true),
  adaptive:z.boolean().default(true),
  captureIntervalMs:z.number().int().min(1000).max(30000).default(3000),
  deduplicate:z.boolean().default(true),
  fallbackEngine:z.enum(['live','local']).default('live'),
})
const count=z.number().int().nonnegative().max(2_000_000)
const modalities=z.object({text_tokens:count.optional(),audio_tokens:count.optional(),image_tokens:count.optional()})
export const realtimeUsageSchema=z.object({
  transcription:z.boolean().optional(), durationSeconds:z.number().min(0).max(3600).optional(),
  input_token_details:modalities.extend({cached_tokens_details:modalities.optional()}),
  output_token_details:modalities,
  input_tokens:count.optional(),output_tokens:count.optional(),
})
export type RealtimeUsage=z.infer<typeof realtimeUsageSchema>
export function realtimeCost(usage:RealtimeUsage){
  if(usage.transcription)return usage.durationSeconds!==undefined ? usage.durationSeconds*0.003/60 : ((usage.input_tokens??0)*1.25+(usage.output_tokens??0)*5)/1e6
  const i=usage.input_token_details,o=usage.output_token_details
  const input=(kind:keyof typeof o,rate:number,cachedRate:number)=>{
    const n=i[kind]??0, cached=Math.min(n,i.cached_tokens_details?.[kind]??0)
    return (n-cached)*rate+cached*cachedRate
  }
  return (input('text_tokens',4,.4)+input('audio_tokens',32,.4)+input('image_tokens',5,.5)+
    (o.audio_tokens??0)*64+Math.max(o.text_tokens??0,(usage.output_tokens??0)-(o.audio_tokens??0))*24)/1e6
}
const empty=z.object({}).strict()
const keypadNumber=z.string().regex(/^(?:0|[1-9][0-9]{0,11})(?:\.[0-9]{1,8})?$/)
export const keypadExpression=z.object({left:keypadNumber,key:z.enum(['Add','Subtract','Multiply','Divide']),right:keypadNumber}).strict()
export type KeypadExpression=z.infer<typeof keypadExpression>
export const musicStyle=z.enum(['relaxing','instrumental','classical','jazz','upbeat','ambient','acoustic','pop','rock'])
export const realtimeTools={
  answer_search_question:{description:'Use only for the immediate reply to an outstanding question about a proposed public search topic. Interpret the reply in its language and context. Approve only if the person clearly agrees to search that topic. A change of subject, uncertainty or silence gives no consent. This cannot grant app or device permissions.',schema:z.object({decision:z.enum(['approve','decline','unclear'])}).strict()},
  calculate_in_window:{description:'Calculate a spoken expression on the actual Calculator keypad and read its display. Use this for arithmetic in Calculator, including corrections and follow-ups. Resolve the operation and operands from the user’s language and context into expression. Use only for a requested Calculator operation.',schema:z.object({expression:keypadExpression.optional()}).strict()},
  youtube_window:{description:'Use YouTube in the existing Google Chrome session while the person works in another app. Infer their intent from the conversation. Search or play a topic, open a numbered result, inspect playback, pause, resume or return to the results. Resolve indirect music requests and English, Filipino and mixed-language follow-ups here. Default unspecified music playback to YouTube. For a named subject use the user’s words. For general music use play-topic with an optional genre and omit topic. For another result omit index. For the suggested or recommended videos on a watch page use suggestions to read visible titles or suggestion to play one by title words or position. Keep on the watch page when they mean its suggestions. Adjust only the player volume using louder or quieter.',schema:z.object({action:z.enum(['open','search','play-topic','result','suggestions','suggestion','play','pause','back','inspect','louder','quieter']),genre:musicStyle.optional(),topic:z.string().trim().min(1).max(200).optional(),index:z.number().int().min(1).max(30).optional(),newTab:z.boolean().optional()}).strict()},
  automation_preview:{description:'Report the current desktop task and target, or reveal the live preview when the user wants to watch.',schema:z.object({action:z.enum(['status','show'])}).strict()},
  target_window:{description:'Inspect or operate an accessible window of a desktop application, including any authorized installed app. Supply the human application name or built-in identifier inferred from speech and recent context, even when transcription misspells the name. For Teams, communication apps and other background windows, inspect the app, read observed messages or unread indicators, and navigate using observed controls when needed. Keep the person’s focus. For a follow-up keep the last verified target, including when another app is frontmost. Use controlId on observed rows and prefer press where the row advertises it. Ask which unread conversation if several match. For unread or notification questions set includeBadge. An app badge by itself may indicate other activities. Never infer unread counts from missing data. Never send a message unless requested. Use the dedicated tools for web browsing or Calculator expressions.',schema:z.object({app:z.string().trim().min(1).max(120),operation:z.enum(['inspect','observe','press','text','select','scroll-up','scroll-down']),includeBadge:z.boolean().optional(),controlId:z.string().min(1).max(80).optional(),label:z.string().max(160).optional(),text:z.string().max(2000).optional()}).strict()},
  dictate_to_athena_chat:{description:'Stage or send the words the user dictated to an Athena chat. If they ask to type in the current chat field followed by a sentence, that sentence is the message. Preserve its words. Send only when requested. For a draft in the focused Athena conversation, pass the exact contiguous message words from the latest transcript as text. A different application or recipient requires a separate target.',schema:z.object({text:z.string().trim().min(1).max(4000).optional()}).strict()},
  identify_frontmost_app:{description:'Answer which application is currently in front, active, or receiving keyboard input, including Athena itself. Returns only its name; no screenshot or window contents.',schema:empty},
  inspect_window:{description:'Inspect the focused application, window, selected tab, accessible controls and read-only display text, with scoped permission.',schema:empty},
  observe_screen:{description:'Get a fresh image of the focused authorized window when visual detail is necessary.',schema:empty},
  guide_user:{description:'Find and visibly mark a control. Supply a label or role. For another example in the same window, set another to true and omit the label unless the user names a specific new target.',schema:z.object({label:z.string().min(1).max(160).optional(),role:z.enum(['button','link','textfield']).optional(),another:z.boolean().optional(),shape:z.enum(['arrow','circle','rectangle'])}).strict().refine(a=>Boolean(a.label||a.role||a.another))},
  background_browser_search:{description:'Only for an explicit search in a named Chrome or Edge window without bringing it to the front. Use for “Search YouTube for piano in Chrome in the background”. No other type of background input.',schema:empty},
  browser_control:{description:'For a named public site, this function can bring an existing browser forward and select a matching tab or open the site in that window. Call it even when another app is in front. Inspect to find the search field, submit-search to enter and submit the resolved public search topic, first-video or video-result for a requested numbered YouTube result, then media play or pause. Opening a video is not proof it played.',schema:z.discriminatedUnion('action',[
    z.object({action:z.enum(['read','inspect','back','forward','first-video'])}).strict(),
    z.object({action:z.literal('video-result'),index:z.number().int().min(1).max(50)}).strict(),
    z.object({action:z.literal('media'),operation:z.enum(['play','pause']),label:z.string().max(160).optional()}).strict(),
    z.object({action:z.literal('scroll'),direction:z.enum(['up','down'])}).strict(),
    z.object({action:z.literal('submit-search'),label:z.string().min(1).max(160).optional(),text:z.string().min(1).max(500)}).strict(),
    z.object({action:z.literal('window'),operation:z.enum(['new-tab','navigate']),url:z.string().url().max(2048).optional()}).strict(),
  ])},
  interact_with_image:{description:'Use the observation ID of the last shared window image. Coordinates are fractions from 0 to 1 of that image. Guide only draws the requested shape. Pointer input uses the checked native window.',schema:z.object({
    observation:z.string().uuid(),operation:z.enum(['guide','move','click','double_click','right_click','drag']),x:z.number().min(0).max(1),y:z.number().min(0).max(1),
    endX:z.number().min(0).max(1).optional(),endY:z.number().min(0).max(1).optional(),shape:z.enum(['arrow','circle','rectangle']).optional(),
  }).strict()},
  operate_control:{description:'Press or scroll a uniquely named control in the currently authorized window. In Calculator use the observed keypad labels, including Add and Equals, and check the returned display after each press.',schema:z.object({operation:z.enum(['click','scroll-up','scroll-down']),label:z.string().min(1).max(160)}).strict()},
  type_in_control:{description:'Enter the user’s exact dictated text into an observed, non-secure field. This does not submit the field.',schema:z.object({label:z.string().min(1).max(160),text:z.string().min(1).max(2000)}).strict()},
  navigate_by_key:{description:'Move focus or dismiss a popup in the observed window using Tab or Escape.',schema:z.object({shortcut:z.enum(['tab','escape'])}).strict()},
  recall_voice_memory:{description:'Retrieve a few matching retained voice memories on an explicit request to recall a prior discussion, preference, or project. Dates are local calendar dates.',schema:z.object({query:z.string().trim().max(160),from:z.string().date().optional(),through:z.string().date().optional()}).strict()},
  control_task:{description:'Pause, resume or cancel pending automation when the user asks.',schema:z.object({operation:z.enum(['pause','resume','cancel'])}).strict()},
  delegate_task:{description:'Run a requested project, coding or complex computer workflow through the configured Athena executor. Uses the original spoken instruction.',schema:empty},
} as const

/** The Realtime API requires a top-level object even for locally discriminated arguments. */
export function functionParameters(schema:z.ZodType):Record<string,unknown>{
  const { $schema:_,...json }=z.toJSONSchema(schema,{io:'input'})
  if(json.type==='object')return json
  if(!json.oneOf)throw Error('Realtime functions require object parameters.')
  const properties:Record<string,unknown>={}
  const variants=json.oneOf as Array<{properties:Record<string,Record<string,unknown>>;required?:string[]}>
  for(const variant of variants){
    for(const [name,property] of Object.entries(variant.properties)){
      const values=property.enum??(property.const===undefined?undefined:[property.const])
      if(Array.isArray(values)){
        const prior=properties[name] as {enum?:unknown[]}|undefined
        properties[name]={type:property.type,enum:[...new Set([...(prior?.enum??[]),...values])]}
      }else properties[name]=property
    }
  }
  return {type:'object',properties,required:variants[0].required?.filter(key=>variants.every(v=>v.required?.includes(key))),additionalProperties:false}
}
export const realtimeCallSchema=z.object({name:z.string().min(1).max(100),arguments:z.record(z.string(),z.unknown()),callId:z.string().min(1).max(200),utterance:z.string().trim().min(1).max(5000),turn:z.string().min(1).max(150),searchConfirmation:z.string().uuid().optional()}).strict()
export type RealtimeCall=z.infer<typeof realtimeCallSchema>
export type ToolReceipt={finishVoiceTurn?:boolean;desktopGoal?:'youtube'|'calculator';goalAction?:string;verification?:'verified'|'failed';output:string;image?:string;cursor?:string;searchClarification?:{id:string;topic:string};timing?:{captureMs?:number;functionToInputMs?:number;inputAndVerificationMs?:number}}
