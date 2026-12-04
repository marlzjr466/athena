import { z } from 'zod'

export const applicationAutomationSchema = z.object({
  engine: z.enum(['openai', 'native', 'codex']).default('codex'),
  fallback: z.boolean().default(true),
  localProjectBrowser: z.boolean().default(false),
  environment: z.enum(['local', 'self_hosted']).default('local'),
  model: z.enum(['gpt-6.2-sol', 'gpt-6.2-astra', 'gpt-6-astra']).default('gpt-6.2-sol'),
  persist: z.boolean().default(true),
  monthlyRequests: z.number().int().min(0).max(5000).default(60),
  monthlyEstimateUSD: z.number().min(0).max(10000).nullable().default(null),
  maxSteps: z.number().int().min(1).max(16).default(8),
}).strict()
export const applicationAutomationDefaults = applicationAutomationSchema.parse({})
export type ApplicationAutomationConfig = z.infer<typeof applicationAutomationSchema>
export const automationControlSchema = z.union([
  z.enum(['status', 'activity', 'test', 'prepare-environment', 'revoke-authorization', 'restart-service', 'revoke-device', 'show-preview']),
  z.object({ action: z.enum(['pause', 'resume', 'stop']), taskId: z.string().min(1).max(128) }).strict(),
])
export type AutomationControl = z.infer<typeof automationControlSchema>
export interface AutomationEngineStatus {
  device?:{name:string;connected:boolean;background:boolean;accessibility:boolean;screen:boolean;chromeAutomation?:string;locked:boolean;activity:string}
  credential: boolean
  requests: number
  estimatedUSD: number
  unreported: number
  codex?: { connected: boolean; model: string; available: boolean; version: string | null; cua?: 'unverified'|'ready'|'unavailable'|'blocked'; detail?:string }
  authorization?: { app:string; model:string; scopes:string[]; expires:number }[]
  task?: { id: string; engine: 'OpenAI' | 'Athena Native' | 'Codex'; model?:string; action: string; application?: string; started: number; steps: number; paused: boolean; requests?:number }
  environment?: { session: string; id: string; remote: string; connected: boolean }
}

export interface BrowserSearchRequest {
  query:string
  newTab:boolean
  browser?:'chrome'|'edge'|'firefox'|'safari'
  destination?:string
  existingTab?:string
}

const spokenWebsites:Record<string,string>={
  youtube:'www.youtube.com',google:'www.google.com',bing:'www.bing.com',wikipedia:'www.wikipedia.org',duckduckgo:'duckduckgo.com',
}

function spokenWebsite(label:string):string|undefined {
  const source=label.trim().replace(/^the /i,'').replace(/\s+dot\s+/gi,'.')
  const siteName=source.toLowerCase().replace(/\s+(?:website|web site|site|home ?page)$/,'').replace(/\s+/g,'')
  const named=spokenWebsites[siteName]
  if(named && typeof named==='string')return 'https://'+named+'/'
  // DNS and redirect checks still run at execution. Here only an explicitly
  // spoken web hostname/path can authorize navigation. Never guess a domain.
  if(!/^(?:https:\/\/)?(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)+[a-z]{2,63}(?:\/[a-z\d/_~.-]*)?$/i.test(source))return
  const href=/^https:\/\//i.test(source)?source:'https://'+source
  if(!URL.canParse(href))return
  const url=new URL(href)
  if(/\.(?:local|localhost|internal|lan|home|invalid|test|onion)$/i.test(url.hostname) || /(?:^|\/)\.{1,2}(?:\/|$)/.test(source))return
  return canonicalSiteURL(url.href)
}

/** Only known public sites' root aliases are interchangeable. Paths,
 * subdomains, credentials, ports and queries keep their exact identity. */
export function canonicalSiteURL(value:string):string|undefined {
  if(!URL.canParse(value))return
  const url=new URL(value)
  if(url.protocol==='https:' && !url.username && !url.password && !url.port && url.pathname==='/' && !url.search && !url.hash){
    const known=Object.values(spokenWebsites).find(host=>host==='www.'+url.hostname)
    if(known)url.hostname=known
  }
  return url.href
}

const searchClauseSeparator='(?:\\s*[,;.!]\\s*(?:(?:and then|and|then)\\s+)?|\\s+(?:and then|and|then)\\s+)'
const browserNamePattern='(?:(?:google )?chrome|(?:microsoft )?edge|(?:mozilla )?firefox|safari)'

function browserCommandText(text:string):string {
  if(text.length>3000 || /[\u0000-\u001f\u007f]/.test(text))return ''
  let request=text.trim().replace(/\s+/g,' ').replace(/[.!?]+$/,'').trim()
  const preamble=/^(?:(?:hey[, ]+)?athena|ok(?:ay)?|all ?right|yeah|yes|sure|oh|um+|uh+|well|actually|just|please|thanks?|thank you|(?:i )?(?:got it|see it|understand)(?: now)?|(?:it['’]s|it is) (?:already )?open(?: now)?|(?:can|could|would|will) you|i (?:want|need|would like) you to)(?:[,.! ]+|$)/i
  while(preamble.test(request))request=request.replace(preamble,'')
  request=request.replace(/^(?:(?:and )?then|so|now|tapos)[, ]+(?=(?:open|create|go|visit|find|search|look|play|pause)\b)/i,'')
  request=request.replace(/^how about (?:we |you )?(?=(?:open|use|visit|go to|find|search|play|pause)\b)/i,'')
  // A first-person focus update often precedes the actual request. Carry the
  // named browser forward without treating a standalone report as a command.
  const clauses=/^(.{1,130}?)[,;.!?]\s*(?:(?:so|then|now|okay)[, ]+)*(?=(?:open|visit|navigate|go to|find|search|look up)\b)/i.exec(request)
  if(clauses && /^(?:let me |I(?:['’]ll| will| just| have| already| am| switched| brought| opened| focused)\b)/i.test(clauses[1]) &&
      /\b(?:switch(?:ed|ing)?|br(?:ing|ought)|focus(?:ed|ing)?|open(?:ed|ing)?)\b/i.test(clauses[1]) &&
      !/\b(?:if|unless|except|later|instead|never|don['’]t|do not|send|post|close|delete)\b/i.test(clauses[1])){
    const browsers=[...clauses[1].matchAll(new RegExp('\\b('+browserNamePattern+')\\b','gi'))]
    if(browsers.length===1)request='Use '+browsers[0][1]+', '+request.slice(clauses[0].length)
  }
  return request
}

function browserName(value:string):BrowserSearchRequest['browser'] {
  return /(chrome|edge|firefox|safari)$/i.exec(value)?.[1].toLowerCase() as BrowserSearchRequest['browser']
}

/** Return only the explicitly named browser. Consumers must parse the entire
 * remainder themselves before authorizing any navigation or input. */
export function splitBrowserActivationPrefix(text:string):{browser:NonNullable<BrowserSearchRequest['browser']>;remainder:string}|undefined {
  const request=browserCommandText(text)
  const prefix=new RegExp('^(?:open|focus|use|activate|switch to|go to) (?:my |the )?(?:current |existing )?('+browserNamePattern+')(?: browser| window)?'+searchClauseSeparator,'i').exec(request)
    ??new RegExp('^(?:in|on|using|sa) (?:my |the |ang )?(?:current |existing )?('+browserNamePattern+')(?: browser| window)?[,;] +','i').exec(request)
  const browser=prefix && browserName(prefix[1])
  if(browser && prefix)return {browser,remainder:request.slice(prefix[0].length)}
}

export interface BrowserTabRequest {
  browser?:BrowserSearchRequest['browser']
  query?:string
  destination?:string
}

/** A named website can authorize its exact URL. A tab title alone authorizes
 * selection only. The executor must resolve a unique, currently observed tab. */
export function parseBrowserTabRequest(text:string):BrowserTabRequest|undefined {
  let request=browserCommandText(text)
  const activation=splitBrowserActivationPrefix(request)
  if(activation)request=activation.remainder
  // A corrected browser name is common in a live transcript, e.g. “in my
  // current uh browser, Chrome browser”. Match it only as a terminal qualifier.
  const qualifier=new RegExp('(?:,? (?:in|on|using) )(?:(?:my|the|current|existing|active|uh|um) )*(?:browser(?:,? +|$))?(?:('+browserNamePattern+')(?: browser)?)?$','i').exec(request)
  const named=qualifier?.[1] && browserName(qualifier[1])
  if(activation && named && activation.browser!==named)return
  const browser=named||activation?.browser
  if(qualifier){
    if(!named && !/\bbrowser$/i.test(qualifier[0]))return
    request=request.slice(0,qualifier.index)
  }
  const tab=/^(?:switch to|select|focus|open|go to) (?:my |the )?(?:(.+?) (?:browser )?tab|tab (?:named|called) (.+))$/iu.exec(request)
  if(tab){
    const query=(tab[1]??tab[2]).replace(/^(?:“([^”]+)”|"([^"]+)")$/u,'$1$2')
    if(!query || query.length>120 || !/^[\p{L}\p{N}][\p{L}\p{N} _.'’&+()–—-]*$/u.test(query)
      || /^(?:new|other|another|current|existing|active|next|previous|last|any|every|all)(?: |$)/i.test(query)
      || /\b(?:and|then|or|except|instead|never|not|unless|don['’]t)\b/i.test(query))return
    return {query,...(browser?{browser}:{})}
  }
  const site=/^(?:open|visit|go to|navigate to|switch to) (.+)$/i.exec(request)?.[1]
  const destination=site && spokenWebsite(site)
  if(destination)return {query:site,destination,...(browser?{browser}:{})}
}

/** Parse only affirmative, fully consumed browser-search instructions. Preamble
 * removal accepts named conversational phrases, never an arbitrary sentence. */
export function parseBrowserSearchRequest(text:string):BrowserSearchRequest|undefined {
  let request=browserCommandText(text)
  const activation=splitBrowserActivationPrefix(request)
  if(activation)request=activation.remainder
  const tab=new RegExp('^(?:open|create) (?:a |another )?new (?:('+browserNamePattern+') )?tab(?: (?:in|on) (?:my |the )?(?:existing |current )?('+browserNamePattern+')(?: browser)?)?'+searchClauseSeparator,'i').exec(request)
  let browser:BrowserSearchRequest['browser']=activation?.browser,destination:string|undefined
  let existingTab:string|undefined
  if(tab){
    if(tab[1] && tab[2])return
    const named=browserName(tab[1]??tab[2]??'')
    if(browser && named && browser!==named)return
    browser=named??browser
    request=request.slice(tab[0].length)
  }
  const context=/^(.+?)[?!.]\s*(?:I (?:already )?have|there is) (?:an? |my |the )?(?:active|open|existing|selected) tab (?:open )?(?:for|on|with) ([^?!.]{1,80})[?!.]\s*(?:and |then )?(?=(?:search|find|look) )/i.exec(request)
  if(context){
    const target=parseBrowserTabRequest(context[1])
    if(!target?.destination || spokenWebsite(context[2])!==target.destination)return
    existingTab=context[2].trim()
    request=context[1]+', '+request.slice(context[0].length)
  }
  const navigation=new RegExp('^(?:open|visit|navigate to|go to) (.{1,240}?)'+searchClauseSeparator+'(?=(?:search|find|look) )','i').exec(request)
  if(navigation){
    const target=parseBrowserTabRequest('open '+navigation[1])
    if(!target?.destination || browser && target.browser && target.browser!==browser)return
    destination=target.destination
    browser??=target.browser
    browser=target.browser??browser
    request=request.slice(navigation[0].length)
  }
  request=request.replace(/^(?:(?:puwede|pwede|maaari)(?: po)? (?:mo (?:bang|ba)|bang|ba)|pakisuyo)[, ]+/i,'')
  const action=/^(?:search(?: for)?|find|look up|look for|(?:paki[ -]?|mag[ -]?|i[ -]?)?search|(?:paki[ -]?|mag[ -]?)?hanap(?:in)?)(?: (?:mo|ka))? (.+)$/i.exec(request)
  if(!action)return
  let query=action[1].replace(/^(?:ng|ang|mga) /i,''),site:string|undefined
  const prefix=/^(?:(?:on|in) )?(.+?) for (.+)$/i.exec(query)
  if(prefix && /^(?:this|the current|the) (?:page|site|website|tab)$/i.test(prefix[1]))query=prefix[2]
  else if(prefix && (site=spokenWebsite(prefix[1])))query=prefix[2]
  else query=query.replace(/^for /i,'')
  const suffix=/^(.+?) (?:on|in|at|sa) (.+)$/i.exec(query)
  if(suffix){
    const trailing=spokenWebsite(suffix[2])
    if(trailing){if(site && site!==trailing)return;site=trailing;query=suffix[1]}
    else if(/[.:/@\\]/.test(suffix[2]) || /^(?:localhost|my computer)$/i.test(suffix[2]))return
  }
  if(destination && site && destination!==site)return
  query=query.trim().replace(/^(?:"(.*)"|“(.*)”)$/u,'$1$2').trim()
  // A search containing another directive must go to the normal reviewed
  // route. "Rock and roll" remains one query. Never authorize a suffix action.
  if(!query || query.length>2000 || /[;"“”]/u.test(query)
    || /^for$/i.test(query) || /\b(?:and then|then)\b/i.test(query)
    || /^(?:(?:my|the|our|local) )?(?:files|code|projects|conversations|repository|repositories|folders)\b/i.test(query)
    || /\b(?:do not|don['’]t|never mind|instead|unless|huwag|wag|hindi|tapos|but (?:not|don['’]t)|without (?:opening|searching|sending))\b/i.test(request)
    || /(?:[.!?,]\s*|\b(?:and(?: then)?|then|also)\s+)(?:(?:please|just)\s+)?(?:open|close|send|post|click|search|go|play|pause|type|submit|share|visit|navigate|delete|pay|download|upload|switch|look up|find|read|stop|don['’]t|do not)\b/i.test(query))return
  return {query,newTab:!!tab,...(browser?{browser}:{}),...(existingTab?{existingTab}:{}),...(destination||site?{destination:destination??site}:{})}
}

/** A provider can resolve the topic of a public search. Require evidence for
 * each content word and keep operators, numbers and quoted literals intact. */
export function matchesSearchTopic(query:string,candidate:unknown,utterance:string):boolean {
  if(typeof candidate!=='string' || !candidate.trim() || candidate.length>500 || /[\p{Cc}\p{Cf}]/u.test(candidate))return false
  if(candidate===query)return true
  if(/["“”]|\b(?:exact(?:ly)?|verbatim|password|passcode|credential|token|secret|PIN|command|literal)\b/iu.test(utterance) ||
     /[/:\\@<>=;|$%\[\]{}*~^]/u.test(query+candidate))return false
  const words=(text:string)=>{
    const parts:string[]=text.normalize('NFKC').toLowerCase().trim()
      .replace(/^(?:some|mga)\s+/,'').replace(/(?:\s+(?:for me|please|para sa akin|para sakin|naman|po))+$/,'')
      .match(/[\p{L}\p{M}\p{N}]+|[+#&-]/gu)??[]
    while(parts.length>1 && /^(?:songs?|music|videos?|kanta)$/.test(parts.at(-1)!))parts.pop()
    return parts
  }
  const original=words(query),resolved=words(candidate)
  if(!original.length || !resolved.length)return false
  if(original.join(' ')===resolved.join(' '))return true
  // ASR sometimes splits a name or misses one letter. Keep an independently
  // matching content word and allow only one such discrepancy in the topic.
  const a=original.join(''),b=resolved.join('')
  if(a===b)return true
  if(!resolved.some(word=>word.length>=3 && original.includes(word)))return false
  if(original.length!==resolved.length)return false
  const differences=original.flatMap((word,i)=>word===resolved[i]?[]:[i])
  if(differences.length!==1)return false
  const x=original[differences[0]],y=resolved[differences[0]]
  if(Math.min(x.length,y.length)<4 || /[^\p{L}]/u.test(x+y) || Math.abs(x.length-y.length)>1)return false
  let i=0
  while(i<Math.min(x.length,y.length) && x[i]===y[i])i++
  return x.slice(i+(x.length>=y.length?1:0))===y.slice(i+(y.length>=x.length?1:0))
}

export function isPageSearchRequest(text:string):boolean {
  return !!parseBrowserSearchRequest(text)
}

export function chatComputerInstruction(text: string): boolean {
  const request = text.trim().replace(/^(?:(?:hey\s+)?athena[, ]+)?(?:please\s+)?/i, '')
  // Explicit public-web research belongs to the independently configured
  // search service. Browser searches and on-screen tasks use the chat route.
  if (/^(?:search (?:the )?(?:web|internet)|search online|browse (?:the )?web)\b/i.test(request)) return false
  return computerInstruction(text)
}

export function computerInstruction(text: string): boolean {
  const request = browserCommandText(text)
  if(isPageSearchRequest(text) || /^(?:what (?:can you see|do you see|is) (?:on )?(?:my|the|this) screen|describe (?:my|the|this|current) (?:screen|window))[?!. ]*$/i.test(request))return true
  if (/^(?:explain|describe|how (?:do|to|would)|write (?:a |the )?(?:script|test|function|program)|show me how)\b/i.test(request)) return false
  if (/^(?:use (?:the |my )?computer to|automate\b|resume (?:my |the )?(?:last )?automation\b)/i.test(request)) return true
  return /^(?:open|launch|switch|focus|visit|navigate|go to|click|press|scroll|type|enter|select|inspect|minimize|maximize|restore|move|drag|close|double.click|check|look at|play|pause|create)\b/i.test(request)
    && /\b(?:app|application|window|screen|browser|tab|button|control|menu|field|desktop|chrome|safari|edge|firefox|finder|explorer|calculator|textedit|notepad|spotify|slack|discord|word|excel|visual studio code|youtube|chat|conversation|second result|current project)\b/i.test(request)
}
