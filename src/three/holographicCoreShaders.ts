// All dimensions are in the core's square design space. Derivatives keep fine
// engravings legible on both a 120 px desktop companion and a Retina preview.
export const planeVertex = /* glsl */ `
varying vec2 vPoint;
void main() {
  vPoint = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const optics = /* glsl */ `
uniform float uTime, uSpin, uAudio, uListening, uThinking, uWork, uWake, uTool, uSuccess, uFailure, uGlow;
uniform vec4 uBands;
varying vec2 vPoint;
const float TAU = 6.28318530718;
const vec3 ice = vec3(.18,.86,1.);
const vec3 cyan = vec3(.012,.71,1.);
const vec3 blue = vec3(.015,.33,1.);
const vec3 gold = vec3(1.,.38,.018);
const vec3 hot = vec3(.87,1.,1.);
float stroke(float d, float w) {
  float aa = max(.00035, fwidth(d)*.62);
  return 1.-smoothstep(max(0.,w-aa),w+aa,abs(d));
}
float lightLine(float d,float w) {
  return stroke(d,w) + .34*exp(-abs(d)/max(.0006,4.*w));
}
float ticks(float a,float n,float fill) {
  float v = abs(fract(a*n+.5)-.5);
  float aa = min(.24,fwidth(a)*n*.55);
  return 1.-smoothstep(fill*.5-aa,fill*.5+aa+.0001,v);
}
float sector(float a,float center,float span) {
  return 1.-smoothstep(span,span+.0016,abs(fract(a-center+.5)-.5));
}
float annulus(float r,float a,float b) {
  float aa=max(.0003,fwidth(r)*.6);
  return smoothstep(a-aa,a+aa,r)*(1.-smoothstep(b-aa,b+aa,r));
}
float audioBand(float a) {
  float index=abs(fract(a)*2.-1.)*3.;
  return mix(mix(uBands.x,uBands.y,clamp(index,0.,1.)),
             mix(uBands.z,uBands.w,clamp(index-2.,0.,1.)),clamp(index-1.,0.,1.));
}
void emitLight(vec3 light,vec3 body,float cover) {
  // Emissive light also contributes alpha on a transparent Electron window.
  light *= uGlow;
  vec3 radiance = 1.-exp(-max(light,vec3(0.)));
  float alpha = max(cover,max(radiance.r,max(radiance.g,radiance.b)));
  if(alpha<.004) discard;
  gl_FragColor=vec4((radiance+(1.-radiance)*body*cover)/alpha,alpha);
}
`

export const surroundFragment = optics + /* glsl */ `
void main() {
  vec2 p=vPoint-vec2(0.,.125);
  float r=length(p), a=atan(p.y,p.x)/TAU;
  float body=(1.-smoothstep(.62,.975,r))*(.85+.1*(1.-smoothstep(-.5,.7,p.y)));
  vec3 base=mix(vec3(.008,.037,.061),vec3(.006,.075,.098),exp(-abs(r-.63)*12.));
  vec3 light=cyan*(.065*exp(-abs(r-.59)*22.)+.035*exp(-abs(r-.78)*40.));
  // Machined rings carry independent broken tracks and staggered index scales.
  light+=cyan*(stroke(r-.925,.0009)*.31+stroke(r-.903,.0011)*.55+stroke(r-.894,.0008)*.16);
  light+=ice*stroke(r-.782,.0011)*(.16+.67*sector(a,.26,.19)+.54*sector(a,.02,.085));
  light+=blue*(stroke(r-.747,.0012)*.64+stroke(r-.685,.0010)*.45);
  float d=a+uSpin*.003;
  float groups=sector(d,.115,.061)+sector(d,.322,.067)+sector(d,-.121,.043)+sector(d,-.42,.035);
  light+=cyan*annulus(r,.834,.863)*ticks(d,410.,.57)*(.06+1.75*groups);
  float amber=sector(d,.326,.021)+sector(d,.073,.010)+sector(d,-.385,.020)+sector(d,-.18,.012);
  light+=gold*annulus(r,.835,.866)*amber*ticks(d,410.,.74)*3.0;
  light+=gold*lightLine(r-.87,.0017)*(sector(d,.32,.024)+sector(d,-.41,.036)+sector(d,.155,.027))*1.9;
  light+=ice*lightLine(r-.825,.0011)*groups*.62;
  light+=cyan*annulus(r,.90,.926)*ticks(a+uSpin*.0008,254.,.5)*(.65*sector(a,.0,.06)+.55*sector(a,-.49,.051));
  light+=blue*annulus(r,.665,.680)*ticks(a,128.,.14)*.62;
  float sweep=pow(max(0.,cos(TAU*a-uSpin*.64)),20.)*(.07+.31*uThinking+.53*uWork);
  light+=cyan*(annulus(r,.405,.826)*sweep*.38+stroke(r-.82,.003)*sweep);
  float energy=uSuccess+uFailure+uTool*.35;
  light+=mix(cyan,gold,uFailure)*energy*lightLine(r-(.53+.36*(1.-energy)),.003)*2.;
  emitLight(light*(1.-smoothstep(.958,1.,vPoint.y)),base,body);
}
`

export const dialFragment = optics + /* glsl */ `
float segmentDist(vec2 p,vec2 a,vec2 b) {
  vec2 v=b-a; return length(p-(a+v*clamp(dot(p-a,v)/dot(v,v),0.,1.)));
}
void main() {
  vec2 p=vPoint;
  float r=length(p),a=atan(p.y,p.x)/TAU;
  float breathe=sin(uTime*.98)*.5+.5;
  float voice=uAudio*.010;
  float cover=1.-smoothstep(.359,.381,r);
  vec3 base=vec3(.006,.038,.060)+vec3(.003,.022,.034)*(.5+.5*cos(a*TAU*24.))*
    annulus(r,.185,.358);
  vec3 light=cyan*(.11*exp(-abs(r-.352)*92.)+.081*exp(-abs(r-.183)*70.));
  float t=a+uSpin*.006;
  light+=ice*(stroke(r-.366,.0014)*.68+stroke(r-.356,.001)*.55);
  light+=cyan*annulus(r,.337,.351)*ticks(t,238.,.38)*1.18;
  light+=ice*lightLine(r-.332,.0015)*(.44+.67*sector(t,.12,.091));
  light+=blue*annulus(r,.311,.329)*ticks(t,136.,.29)*(.21+.55*sector(t,-.2,.16));
  light+=cyan*(stroke(r-.313,.0008)*.75+stroke(r-.282,.0009)*.43+stroke(r-.254,.0008)*.29);
  light+=cyan*annulus(r,.199,.331)*ticks(a,60.,.056)*(.20+.18*annulus(r,.29,.33));
  light+=ice*annulus(r,.219,.326)*ticks(a,4.,.006)*.63;
  float tracks=sector(t,.196,.070)+sector(t,-.29,.046)+sector(t,.41,.022);
  light+=cyan*lightLine(r-.351,.0032)*tracks*2.;
  light+=gold*lightLine(r-.35,.0026)*(sector(t,.135,.044)+sector(t,-.336,.019))*(2.2+uThinking);
  light+=blue*lightLine(r-.191-voice,.0016)*.56;
  // Breaks and tapered ends in the two-colour reticle leave a quiet black well for the mark.
  float h=a-uSpin*.008;
  float gaps=ticks(h+.125,4.,.939);
  float warm=sector(h,.365,.106)+sector(h,-.443,.059)+sector(h,-.108,.084);
  vec3 arc=mix(cyan,gold,clamp(warm,0.,1.));
  float track=r-(.179+voice*.52);
  light+=arc*(exp(-abs(track)*88.)*.55+lightLine(track,.0034)*3.3*gaps);
  light+=hot*stroke(track,.00115)*gaps*1.15;
  light+=cyan*annulus(r,.284,.288+audioBand(a)*.027)*ticks(a,108.,.53)*(.15+1.55*uAudio);
  float wave=fract(uTime*.43);
  light+=cyan*lightLine(r-(.188+wave*.135),.0018)*(1.-wave)*(uAudio+.22*uListening);
  float stream=fract((.324-r)*7.-uSpin*.32);
  light+=mix(cyan,gold,.6)*annulus(r,.20,.325)*pow(1.-stream,8.)*ticks(a,24.,.16)*(uThinking+.48*uWork);
  // One solid, open chevron, with the angled inner cuts of the supplied emblem.
  vec2 q=vec2(abs(p.x),p.y)/ (1.+.044*uAudio+.025*uWake);
  vec2 tip=vec2(0.,.106), outer=vec2(.099,-.095), foot=vec2(.064,-.083), notch=vec2(0.,.049);
  float dist=min(min(segmentDist(q,tip,outer),segmentDist(q,outer,foot)),segmentDist(q,foot,notch));
  float outside=max(max(dot(q-tip,normalize(vec2(.201,.099))),dot(q-outer,normalize(vec2(-.012,-.035)))),
                    dot(q-foot,normalize(vec2(-.132,-.064))));
  float emblem=1.-smoothstep(-fwidth(outside)*.6,fwidth(outside)*.6,outside);
  light+=cyan*(.56*exp(-dist*78.)+.19*exp(-dist*27.))*(1.+uAudio+.12*breathe);
  light+=mix(vec3(.56,.97,1.),hot,smoothstep(-.1,.07,p.y))*emblem*(3.55+.6*uListening+1.1*uAudio);
  emitLight(light,base,cover);
}
`

export const platformFragment = optics + /* glsl */ `
uniform float uKind;
void main() {
  vec2 p=vPoint;
  float r=length(p), a=atan(p.y,p.x)/TAU;
  float cover=(1.-smoothstep(.78,.92,r))*.94;
  float strike=.84+.14*sin(uTime*1.18)+uAudio*.43+uTool*.31+uWork*.28;
  vec3 light=cyan*(exp(-r*9.)*.46+.17*exp(-abs(r-.41)*36.)+.10*exp(-abs(r-.75)*42.));
  light+=ice*lightLine(r-.815,.0025)*(.62+.74*sector(a,.78,.14));
  light+=cyan*lightLine(r-.763,.0043)*(.4+.68*sector(a,-.21,.112));
  light+=blue*(lightLine(r-.711,.0018)*.9+lightLine(r-.594,.002)*.65);
  float d=a-uSpin*.006;
  light+=cyan*annulus(r,.51,.574)*ticks(d,125.,.62)*(.35+1.05*sector(d,-.35,.15));
  light+=gold*annulus(r,.52,.568)*ticks(d,130.,.7)*(sector(d,-.32,.043)+sector(d,-.06,.019))*2.8;
  light+=gold*lightLine(r-.61,.005)*(sector(d,-.4,.07)+sector(d,-.056,.071))*2.3;
  light+=ice*lightLine(r-.441,.006)*(.49+.91*ticks(a+uSpin*.022,5.,.82));
  light+=cyan*(lightLine(r-.371,.003)*1.1+lightLine(r-.302,.006)*1.65+lightLine(r-.235,.0045)*2.0);
  light+=ice*(lightLine(r-.147,.006)*1.36+lightLine(r-.08,.004)*1.47);
  light+=cyan*annulus(r,.18,.49)*ticks(d,73.,.12)*.29;
  light+=cyan*exp(-abs(r-.738)*19.)*.18;
  light+=ice*lightLine(r-.801,.0041)*sector(a,-.24,.125)*1.9;
  light+=hot*exp(-r*20.)*2.;
  if(uKind>.5){
    light=(cyan*lightLine(r-.81,.005)*(.43+1.45*sector(a,-.26,.145))+
      blue*annulus(r,.732,.798)*ticks(a,164.,.39)*.70)*.95;
  } else {
    light+=cyan*exp(-abs(r-.38)*17.)*.24+ice*lightLine(r-.115,.010)*1.7;
    light+=gold*exp(-abs(r-.605)*52.)*(sector(d,-.4,.07)+sector(d,-.056,.071))*.74;
  }
  emitLight(light*strike,vec3(.009,.056,.078),cover);
}
`

export const beamFragment = optics + /* glsl */ `
void main() {
  float x=abs(vPoint.x),y=vPoint.y;
  float base=1.-smoothstep(-.57,-.38,y);
  float cap=smoothstep(.62,.72,y)*(1.-smoothstep(.84,1.00,y));
  float mask=smoothstep(-.718,-.683,y)*(base+cap);
  float lift=.83+.10*sin(uTime*1.7)+.63*uWork+.36*uAudio;
  vec3 light=cyan*(.84*exp(-x*25.)+1.15*exp(-x*93.))*mask;
  light+=ice*lightLine(x,.0024)*1.8*mask;
  light+=blue*(lightLine(x-.029,.0018)+.62*lightLine(x-.058,.0012))*mask;
  float flare=exp(-abs(y+.671)*123.)*exp(-x*4.8)+exp(-abs(y-.722)*190.)*exp(-x*13.);
  light+=ice*flare*1.7;
  float floor=exp(-abs(y+.768)*13.)*exp(-x*3.)*(1.-smoothstep(.81,.95,x));
  float perspective=(1.+(y+.8)*2.4);
  light+=cyan*floor*.16*(ticks(vPoint.x*perspective,10.,.05)+ticks(y*1.6,20.,.14));
  float under=smoothstep(-.99,-.88,y)*(1.-smoothstep(-.78,-.72,y));
  light+=cyan*under*(.26*exp(-x*32.)+.34*lightLine(x-.035+(y+.79)*.14,.0043));
  light+=gold*under*.28*(exp(-abs(x-.38+(y+.79)*.52)*150.)+exp(-abs(x-.58)*140.));
  light+=ice*exp(-abs(y+.682)*33.)*exp(-x*14.)*1.4;
  emitLight(light*lift,vec3(0.),0.);
}
`

export const traceVertex = /* glsl */ `
attribute vec3 endpoint;
attribute vec4 appearance;
attribute vec2 path;
uniform float uHeight;
varying vec4 vTrace;
varying float vAcross,vDepth;
void main() {
  vec4 a=modelViewMatrix*vec4(position,1.), b=modelViewMatrix*vec4(endpoint,1.);
  vec4 p=mix(a,b,path.x);
  vec2 direction=normalize((b.xy-a.xy)+vec2(.0000001,0.));
  float scale=length(modelViewMatrix[0].xyz);
  float pixel=2.*abs(p.z)/(projectionMatrix[1][1]*uHeight);
  float width=max(scale*appearance.x,pixel*1.30);
  vDepth=(p.z-modelViewMatrix[3].z)/max(.001,length(vec3(modelViewMatrix[0].z,modelViewMatrix[1].z,modelViewMatrix[2].z)));
  p.xy+=vec2(-direction.y,direction.x)*width*appearance.w;
  vAcross=appearance.w;
  vTrace=vec4(appearance.yz,path.y,clamp(scale*appearance.x/width,.34,1.));
  gl_Position=projectionMatrix*p;
}
`
export const traceFragment = /* glsl */ `
uniform float uTime,uSpin,uGlow,uAudio,uThinking,uWork,uListening,uTool,uFailure,uKind;
varying vec4 vTrace;
varying float vAcross,vDepth;
void main() {
  float d=abs(vAcross);
  float centre=exp(-d*d*96.),halo=exp(-d*d*9.);
  float front=smoothstep(-.43,.27,vDepth);
  float limb=exp(-abs(vDepth)*5.);
  float network=1.-step(.5,uKind),orbit=step(.5,uKind)*(1.-step(1.5,uKind));
  float packet=pow(max(0.,cos(6.28318*(vTrace.z-uSpin*(.115+.13*orbit)))),14.);
  float depth=mix(1.,.20+.96*front+2.15*limb,network);
  depth=mix(depth,.37+.68*smoothstep(-.72,.44,vDepth),orbit);
  float wave=exp(-abs(vDepth-.57*sin(uSpin*.82))*13.)*(uWork*.49+uThinking*.30+uTool);
  float power=vTrace.x*vTrace.w*depth*uGlow*(1.+packet*(.30+uWork+uThinking)+wave+uAudio*.55+uListening*.16);
  vec3 tint=mix(vec3(.008,.62,.98),vec3(.004,.34,1.),step(.15,vTrace.y));
  tint=mix(tint,vec3(1.,.34,.008),step(.7,vTrace.y));
  vec3 light=power*(tint*(.71*halo+.25*exp(-d*d*3.))
    +mix(tint,vec3(.90,1.,1.),mix(.47,.86,orbit))*centre*(1.55+2.5*orbit));
  light+=orbit*power*tint*.64*exp(-d*d*33.);
  vec3 outColor=1.-exp(-light);
  float alpha=max(outColor.r,max(outColor.g,outColor.b));
  if(alpha<.007)discard;
  gl_FragColor=vec4(outColor/alpha,alpha);
}
`
export const starVertex = /* glsl */ `
attribute vec4 star;
uniform float uHeight,uSpin,uKind;
varying vec3 vStar;
varying float vDepth;
void main(){
  vec3 pos=position;
  if(uKind>1.5) {
    bool amber=uKind>2.5;
    float a=6.283185*(star.y+uSpin*(amber ? -.054 : .066));
    float rad=amber ? .872 : .941, tilt=amber ? -.49 : .175, inc=amber ? 1.29 : 1.405;
    vec2 e=rad*vec2(cos(a),sin(a)*cos(inc));
    pos=vec3(e.x*cos(tilt)-e.y*sin(tilt),e.x*sin(tilt)+e.y*cos(tilt),rad*sin(a)*sin(inc));
  }
  vec4 eye=modelViewMatrix*vec4(pos,1.);
  vDepth=(eye.z-modelViewMatrix[3].z)/max(.001,length(vec3(modelViewMatrix[0].z,modelViewMatrix[1].z,modelViewMatrix[2].z)));
  float pixels=star.x*length(modelViewMatrix[0].xyz)*(.5*uHeight*projectionMatrix[1][1])/abs(eye.z);
  gl_PointSize=clamp(pixels,1.5,128.);
  vStar=vec3(star.y,star.z*min(1.,pixels/1.5),star.x);
  gl_Position=projectionMatrix*eye;
}
`
export const starFragment = /* glsl */ `
uniform float uTime,uGlow,uListening,uAudio,uThinking,uWork,uTool,uKind;
varying vec3 vStar;
varying float vDepth;
void main(){
  vec2 p=2.*gl_PointCoord-1.; float r=dot(p,p);
  if(r>=1.)discard;
  float twinkle=.83+.17*sin(vStar.x*49.+uTime*(.68+vStar.x));
  float depth=uKind<.5 ? .21+.61*smoothstep(-.4,.2,vDepth)+.85*exp(-abs(vDepth)*4.) : 1.;
  float power=vStar.y*twinkle*uGlow*depth*(1.+uListening*.15+uAudio*.95+uWork*.35+uTool*.48);
  vec3 tint=uKind>2.5 ? vec3(1.,.39,.015) : uKind>1.5 ? vec3(.02,.58,1.) : vec3(.012,.75,1.);
  vec3 light=tint*(1.08*exp(-r*7.)+.23*exp(-r*2.8));
  light+=vec3(.79,1.,1.)*3.7*exp(-r*34.);
  if(vStar.z>.045) light+=tint*.49*(exp(-abs(p.x)*56.-abs(p.y)*3.)+exp(-abs(p.y)*56.-abs(p.x)*3.));
  vec3 outColor=1.-exp(-light*power);
  float alpha=max(outColor.r,max(outColor.g,outColor.b));
  if(alpha<.009)discard;
  gl_FragColor=vec4(outColor/alpha,alpha);
}
`

export const atmosphereFragment = optics + /* glsl */ `
void main(){
  vec2 p=vPoint;float r=length(p),a=atan(p.y,p.x);
  float edge=abs(r-.597),side=.75+.20*sin(a*11.-uTime*.12)+.09*sin(a*23.);
  vec3 light=cyan*side*(.22*exp(-edge*21.)+.49*exp(-edge*87.));
  light+=ice*side*lightLine(r-.596-.0024*sin(a*19.+uTime*.20),.0015)*.84;
  light+=blue*lightLine(r-.552-.006*sin(7.*a-uTime*.15),.0012)*.38;
  float pole=abs(abs(p.y)-.594);
  light+=cyan*(exp(-pole*29.-abs(p.x)*14.)*1.1+exp(-pole*145.-abs(p.x)*4.7)*.92);
  light+=hot*(exp(-pole*107.-abs(p.x)*63.)*3.3+exp(-pole*290.-abs(p.x)*10.)*.8);
  float sweep=exp(-abs(r-fract(uSpin*.13)*.60)*30.);
  light+=cyan*sweep*(.12*uListening+.29*uAudio+.28*uTool+.23*uWake)*step(r,.596);
  emitLight(light*(.96+.25*uListening+.36*uWork+.45*uAudio),vec3(0.),0.);
}
`
