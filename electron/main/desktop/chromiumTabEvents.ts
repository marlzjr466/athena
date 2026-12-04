import type { DesktopRect } from '../../../shared/desktopActions'

/** Chrome's installed scripting dictionary exposes ordinary windows, tabs and
 * their URLs. No script is evaluated in a web page. Arguments are passed as
 * data to a fixed JXA program. Each input rechecks the caller's window and PID. */
export interface ChromiumTabRequest {
  pid:number;foreground:number;bounds:DesktopRect;destination:string;newTab:boolean
  previous?:{window:string;tab:string;url:string}
}
export const chromiumTabScript=String.raw`
ObjC.import('AppKit')
function run(args) {
  var p=JSON.parse(args[0]), app=Application('com.google.Chrome'), issued=false;
  function fail(message){return JSON.stringify({verified:false,issued:issued,message:message})}
  function check(){
    var apps=$.NSRunningApplication.runningApplicationsWithBundleIdentifier('com.google.Chrome');
    if(Number(apps.count)!==1 || Number(apps.objectAtIndex(0).processIdentifier)!==p.pid ||
       Number($.NSWorkspace.sharedWorkspace.frontmostApplication.processIdentifier)!==p.foreground)
      throw Error('Chrome or the foreground application changed.');
    var wins=app.windows().filter(function(w){var b=w.bounds();return !w.minimized() && w.mode()==='normal' &&
      ['x','y','width','height'].every(function(k){return Math.abs(b[k]-p.bounds[k])<1})});
    if(wins.length!==1)throw Error('The selected Chrome window could not be identified.');
    return wins[0];
  }
  function onSite(s){return /^https:\/\/(?:www\.)?youtube\.com(?:\/|$)/i.test(s)}
  try {
    var win=check(), wid=String(win.id()), tabs=win.tabs(), active=win.activeTab(), tab, id;
    if(p.previous){
      if(wid!==p.previous.window || String(active.id())!==p.previous.tab || active.url()!==p.previous.url)
        return fail('The selected YouTube tab changed.');
      tab=active;
    }else if(!p.newTab){
      if(onSite(active.url()))tab=active;
      else{
        var matches=tabs.filter(function(t){return onSite(t.url())});
        if(matches.length>1)return fail('Several YouTube tabs match in the selected Chrome window.');
        tab=matches[0];
      }
    }
    if(tab){
      id=String(tab.id());
      check();
      if(String(win.activeTab().id())!==id){
        if(p.foreground!==p.pid && (p.destination || p.newTab))return fail('Separate background tab selection from navigation.');
        var index=win.tabs().findIndex(function(t){return String(t.id())===id});
        if(index<0 || !onSite(tab.url()))return fail('The selected tab changed before selection.');
        issued=true;win.activeTabIndex=index+1;
      }
      if(p.destination && tab.url()!==p.destination){
        if(p.foreground!==p.pid)return fail('This Chrome navigation can raise the window. Use controls in the selected page while Chrome is covered.');
        win=check();
        if(String(win.activeTab().id())!==id || !onSite(tab.url()))return fail('The YouTube tab changed before navigation.');
        issued=true;tab.url=p.destination;
      }
    }else{
      if(!p.destination)return fail('No identifiable YouTube tab is open in the selected Chrome window.');
      if(p.foreground!==p.pid)return fail('Chrome can raise its window when creating a tab. An existing YouTube tab or a foreground tab creation is needed.');
      win=check();issued=true;
      var created=app.Tab({url:p.destination});win.tabs.push(created);
      id=String(created.id());
    }
    for(var i=0;i<35;i++){
      win=check();var finalTab=win.activeTab(),url=finalTab.url();
      if(String(win.id())===wid && String(finalTab.id())===id && onSite(url) && (!p.destination || url===p.destination))
        return JSON.stringify({verified:true,issued:issued,window:wid,tab:id,url:url});
      delay(.1)
    }
    return fail('Chrome received the request, but the selected destination could not be verified.');
  }catch(e){return fail(String(e.message||e).slice(0,180))}
}`
