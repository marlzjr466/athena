import { describe, expect, it } from 'vitest'
import { youtubeVideoResult } from '../electron/main/desktop/existingBrowser'

const page='https://www.youtube.com/results?search_query=piano'
const window={x:20,y:30,width:1200,height:800}
const url=(id:string)=>'https://www.youtube.com/watch?v='+id
const link=(linkURL:string,y:number,rest={})=>({label:'video',role:'AXLink',enabled:true,linkURL,bounds:{x:100,y,width:160,height:60},...rest})

describe('scoped YouTube result selection',()=>{
  it('uses visible video destinations in visual order and deduplicates duplicate links',()=>{
    const list=[link(url('BBBBBBBBBBB'),400),link(url('AAAAAAAAAAA')+'&list=unrequested',120),link(url('AAAAAAAAAAA'),150)]
    expect(youtubeVideoResult(page,list,1,window)?.url).toBe(url('AAAAAAAAAAA'))
    expect(youtubeVideoResult(page,list,2,window)?.url).toBe(url('BBBBBBBBBBB'))
    expect(youtubeVideoResult(page,list,3,window)).toBeUndefined()
  })
  it('ignores off-window, disabled, cross-origin, and non-video controls',()=>{
    const list=[link(url('AAAAAAAAAAA'),29),link(url('BBBBBBBBBBB'),831),link(url('CCCCCCCCCCC'),80,{enabled:false}),
      link('https://youtube.com/watch?v=DDDDDDDDDDD',90),link('https://www.youtube.com/redirect?q=example',100),link(url('EEEEEEEEEEE'),110,{role:'AXButton'})]
    expect(youtubeVideoResult(page,list,1,window)).toBeUndefined()
    expect(youtubeVideoResult(url('AAAAAAAAAAA'),[link(url('BBBBBBBBBBB'),120)],1,window)).toBeUndefined()
  })
})

import { realtimeBrowserIntent, realtimeBackgroundSearch, requestsBackgroundOnly } from '../shared/realtimeBrowserIntent'
describe('Realtime browser instructions',()=>{
  it('binds the original query and ordinal independently in a combined instruction',()=>{
    expect(realtimeBrowserIntent('In my current Chrome window, search YouTube for relaxing piano and play the first result.')).toMatchObject({
      search:{query:'relaxing piano',destination:'https://www.youtube.com/',browser:'chrome'},index:1,media:'play'
    })
    expect(realtimeBrowserIntent('Open the second video.')).toMatchObject({index:2})
    expect(realtimeBrowserIntent('Please pause the video.')).toMatchObject({media:'pause'})
  })
  it('binds conversational references to a numbered result, playback state or history operation',()=>{
    expect(realtimeBrowserIntent('That first one looks good. Play it.')).toMatchObject({index:1,media:'play'})
    expect(realtimeBrowserIntent('Actually, pause it for a moment.')).toMatchObject({media:'pause'})
    expect(realtimeBrowserIntent('Paki-play yung pangalawang video.')).toMatchObject({index:2,media:'play'})
    expect(realtimeBrowserIntent('Return to the search results.')).toMatchObject({navigation:'back'})
    expect(realtimeBrowserIntent('That first one looks good.')).toMatchObject({index:undefined,media:undefined})
    expect(realtimeBrowserIntent('Pause if you see a link.').media).toBeUndefined()
  })
  it('allows only a named background browser, explicit site, and a single search',()=>{
    expect(realtimeBackgroundSearch('Open Chrome browser and search music Java in youtube.com in the background.')).toMatchObject({
      browser:'chrome',search:{query:'music Java',destination:'https://www.youtube.com/'}
    })
    expect(realtimeBackgroundSearch('Hey Athena, search YouTube for relaxing piano music in Chrome in the background.')).toMatchObject({
      browser:'chrome',search:{query:'relaxing piano music',destination:'https://www.youtube.com/'}
    })
    expect(realtimeBackgroundSearch('Search YouTube for jazz in Chrome.')).toBeUndefined()
    expect(realtimeBackgroundSearch('Search for jazz in Chrome in the background.')).toBeUndefined()
    expect(realtimeBackgroundSearch('Search YouTube for jazz in Chrome in the background, then play it.')).toBeUndefined()
    expect(requestsBackgroundOnly('Click Play without stealing focus.')).toBe(true)
    expect(realtimeBackgroundSearch('Could you search YouTube for acoustic guitar while I keep working?')).toMatchObject({search:{query:'acoustic guitar'}})
    expect(realtimeBackgroundSearch('In the Chrome browser, open YouTube and search Hillsong Worship without interrupting me.')).toMatchObject({browser:'chrome',search:{query:'Hillsong Worship'}})
    expect(realtimeBrowserIntent('Hey Athena, in the Chrome browser, open YouTube.com and search for console worship.')).toMatchObject({search:{query:'console worship',browser:'chrome',destination:'https://www.youtube.com/'}})
  })
  it('does not treat negation or a compound unrelated command as routine consent',()=>{
    expect(realtimeBrowserIntent("Don't play the first result.")).toEqual({})
    expect(realtimeBrowserIntent('Search YouTube for piano and send a message.').search).toBeUndefined()
  })
})

import { vi } from 'vitest'
import { ExistingBrowser } from '../electron/main/desktop/existingBrowser'
import { DesktopContext, type WorkspaceState } from '../electron/main/desktop/desktopContext'
import type { AutomationPreview } from '../electron/main/desktop/automationPreview'
import type { NativePageRequest } from '../electron/main/desktop/desktopPlatform'

describe('YouTube in a covered Chrome window',()=>{
  it.each([false,true])('revalidates foreground after selecting an existing tab (switch=%s)',async switchFocus=>{
    const tabs=[{id:'current',title:'Another page',selected:true},{id:'music',title:'YouTube',selected:false}]
    const target={id:'window',captureId:'window:44:0',bounds:window,focused:true,minimized:false,hidden:false,maximized:false,tabs}
    const state:WorkspaceState={running:true,pid:7,foreground:11,focused:false,windows:[target]}
    let address='https://www.youtube.com/'
    const results='https://www.youtube.com/results?search_query=music+Java'
    const field={role:'AXTextField',label:'Search',enabled:true,searchField:true,bounds:window}
    const submit={role:'AXButton',label:'Search',enabled:true,bounds:window}
    const commands:string[]=[]
    const chromeTab=vi.fn(async()=>{
      tabs[0].selected=false;tabs[1].selected=true
      if(switchFocus)state.foreground=99
      return {window:'chrome-window',tab:'chrome-tab',url:address,issued:true}
    })
    const confirm=vi.fn(async()=>false)
    const browser=new ExistingBrowser({
      context:new DesktopContext(async(_app,cmd)=>{expect(cmd.operation).toBe('observe');return structuredClone(state)},
        async()=>[{app:'com.google.Chrome',active:false},{app:'com.apple.finder',active:true}]),
      backgroundOwner:()=>'voice',handsFreeSearch:()=>true,
      settings:()=>({reuseBrowserWindows:true,browserDebugPort:0,pauseOnConflict:true}),allowed:()=>true,
      defaultBrowser:()=>'chrome',onOtherDisplay:()=>false,launch:vi.fn(),publicURL:async()=>true,confirm,chromeTab,
      nativePage:async(_app,req:NativePageRequest)=>{
        commands.push(req.action)
        expect(JSON.parse(req.token!)).toMatchObject({tab:'music',foreground:11,window:'window',capture:'window:44:0',scopedTab:true})
        if(req.action==='background-submit-search')address=results
        const elements=req.action==='background-inspect'?[field]:req.action==='background-search-button'?[submit]:
          req.action==='background-results'?[link(url('AAAAAAAAAAA'),100)]:[]
        return {ok:true,verified:true,message:'Observed',pageURL:address,pageReference:'doc',elements}
      },
    })
    const preview={target:vi.fn(),mark:vi.fn()} as unknown as AutomationPreview
    const task=browser.operateYouTube('voice',{action:'search',topic:'music Java'},
      'Open Chrome browser and search music Java in youtube.com in the background.',new AbortController().signal,async()=>{},preview,vi.fn())
    if(switchFocus){
      await expect(task).rejects.toThrow(/foreground/)
      expect(commands).toEqual([])
    }else{
      await expect(task).resolves.toMatchObject({verified:true,background:true})
      expect(commands.filter(k=>k!=='background-bind')).toEqual(['background-inspect','background-set-text','background-search-button','background-submit-search','background-results'])
      const signal=new AbortController().signal
      state.windows.push({...structuredClone(target),id:'other-window',captureId:'window:55:0'})
      await expect(browser.initialSearchTarget('chrome','https://www.youtube.com/',signal)).resolves.toMatchObject({window:target.id,tab:'music',url:results})
      address='https://www.youtube.com/watch?v=BBBBBBBBBBB'
      await expect(browser.initialSearchTarget('chrome','https://www.youtube.com/',signal)).rejects.toThrow(/page changed/)
      target.tabs[1].selected=false
      target.tabs[0].selected=true
      await expect(browser.initialSearchTarget('chrome','https://www.youtube.com/',signal)).rejects.toThrow(/window/)
    }
    expect(chromeTab).toHaveBeenCalledWith(expect.objectContaining({destination:'',newTab:false,foreground:11}),expect.any(AbortSignal))
    expect(confirm).not.toHaveBeenCalled()
  })
})

describe('scoped native video workflow',()=>{
  it.each(['stable','tab changes','authorization revoked'] as const)('verifies the same-tab result without prompting: %s',async scenario=>{
    const tab={id:'tab1',title:'Search results',selected:true}
    const focused={id:'id',focused:true,minimized:false,hidden:false,maximized:false,address:page,bounds:window,captureId:'window:3:0',tabs:[tab]}
    const state:WorkspaceState={running:true,pid:5,focused:true,foreground:5,windows:[focused]}
    const nav=vi.fn(async()=>{focused.address=url('AAAAAAAAAAA');return {ok:true,message:'navigated'}})
    const confirm=vi.fn(async()=>true)
    let allow=true
    const context=new DesktopContext(async(_app,r)=>r.operation==='observe'?structuredClone(state):nav(),
      async()=>[{app:'com.google.Chrome',active:true}])
    const browser=new ExistingBrowser({
      context,allowed:()=>true,defaultBrowser:()=>'chrome',settings:()=>({reuseBrowserWindows:true,pauseOnConflict:true,browserDebugPort:0}),
      onOtherDisplay:()=>false,confirm,launch:async()=>({ok:true,message:'opened'}),publicURL:async()=>true,
      nativeScopedVideo:()=>true,allowSelectedPage:target=>allow && target.tab==='tab1' && target.url===page,
      expectedSelection:()=>({app:'chrome',window:'id',pid:5,tab:'tab1'}),
      nativePage:async()=>({ok:true,verified:true,message:'inspected',windowToken:'token',pageReference:'doc',pageURL:page,elements:[link(url('AAAAAAAAAAA'),120)]}),
      mark:async()=>{
        if(scenario==='tab changes')tab.id='newtab'
        if(scenario==='authorization revoked')allow=false
        return {finish:()=>{}} as never
      },
    })
    const operation=browser.run({action:'first-video'},new AbortController().signal,'Play the first result')
    if(scenario==='stable'){
      await expect(operation).resolves.toMatchObject({ok:true,verified:true,verifiedDestination:true})
      expect(nav).toHaveBeenCalledTimes(1)
    }else{
      await expect(operation).rejects.toThrow()
      expect(nav).not.toHaveBeenCalled()
    }
    expect(confirm).not.toHaveBeenCalled()
  })
})

import { submitRealtimeSearch } from '../shared/realtimeBrowserIntent'
describe('Realtime search dispatch',()=>{
  const search={action:'submit-search' as const,label:'Search',text:'piano'}
  const data={controls:[{label:'Search',searchField:true,enabled:true}]}
  it('sends Enter only after the approved field edit was verified',async()=>{
    const run=vi.fn(async (input:unknown)=>({ok:true,verified:true,input,data}))
    const recheck=vi.fn(async()=>{})
    await expect(submitRealtimeSearch(run,search,recheck)).resolves.toMatchObject({ok:true,verified:true})
    expect(run.mock.calls.map(([input])=>input)).toEqual([{action:'inspect'},{action:'type',label:'Search',text:'piano'},search])
    expect(recheck).toHaveBeenCalledTimes(2)
  })
  it('does not submit when the edit is uncertain or the page changed',async()=>{
    const run=vi.fn(async (input:unknown)=>({ok:true,verified:false,input,data}))
    const recheck=vi.fn(async()=>{})
    await expect(submitRealtimeSearch(run,search,recheck)).resolves.toMatchObject({ok:false,verified:false})
    expect(run).toHaveBeenCalledTimes(2)
    run.mockClear()
    recheck.mockRejectedValueOnce(new Error('changed'))
    await expect(submitRealtimeSearch(run,search,recheck)).rejects.toThrow('changed')
    expect(run).toHaveBeenCalledTimes(1)
  })
  it('does not route search input into an ordinary editor with a suggested search label',async()=>{
    const run=vi.fn(async()=>({ok:true,data:{controls:[{label:'Search',enabled:true,searchField:false}]}}))
    expect(await submitRealtimeSearch(run,search,async()=>{})).toMatchObject({ok:false,verified:false})
    expect(run).toHaveBeenCalledTimes(1)
  })
})
