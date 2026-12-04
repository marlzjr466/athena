import { BufferGeometry, Float32BufferAttribute, IcosahedronGeometry, Vector3 } from 'three'

type Point = [number, number, number]
const tau = Math.PI * 2
function randomSequence(seed: number) {
  return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 }
}

// A batched camera-facing ribbon gives every line a luminous centre and a soft
// skirt in a single draw. WebGL lineWidth is restricted to one pixel on macOS.
class Traces {
  positions: number[] = []; ends: number[] = []; appearance: number[] = []; paths: number[] = []
  segment(a: Point,b: Point,width: number,intensity: number,tint = 0,start = 0,end = 1) {
    for (const [along,side] of [[0,-1],[1,-1],[0,1],[0,1],[1,-1],[1,1]]) {
      this.positions.push(...a); this.ends.push(...b)
      this.appearance.push(width,intensity,tint,side); this.paths.push(along,along ? end : start)
    }
  }
  finish() {
    const g = new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(this.positions,3))
    g.setAttribute('endpoint',new Float32BufferAttribute(this.ends,3))
    g.setAttribute('appearance',new Float32BufferAttribute(this.appearance,4))
    g.setAttribute('path',new Float32BufferAttribute(this.paths,2))
    return g
  }
}
class Stars {
  positions: number[] = []; styles: number[] = []
  add(p: Point,size: number,phase: number,power: number,tint=0) {
    this.positions.push(...p); this.styles.push(size,phase,power,tint)
  }
  finish() {
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(this.positions,3))
    g.setAttribute('star',new Float32BufferAttribute(this.styles,4)); return g
  }
}

function neuralShell(traces: Traces,stars: Stars,detail: number,radius: number,inner: boolean,random: () => number) {
  const ico=new IcosahedronGeometry(1,detail)
  const positions=ico.attributes.position
  const verts: Point[]=[]; const ids=new Map<string,number>(); const edges=new Set<number>(); const indices:number[]=[]
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i)
    const key=[x,y,z].map(v=>Math.round(v*100000)).join(',')
    let id=ids.get(key)
    if(id===undefined){
      const v=new Vector3(x+(random()-.5)*.092,y+(random()-.5)*.092,z+(random()-.5)*.092).normalize().multiplyScalar(radius*(.992+.016*random()))
      id=verts.length; ids.set(key,id); verts.push([v.x,v.y,v.z])
      if(!inner || random()>.35) stars.add(verts[id],inner ? .016 : .026+Math.pow(random(),4)*.114,random(),inner ? .27 : .54+random()*.85)
    }
    indices.push(id)
  }
  for(let i=0;i<indices.length;i+=3) for(let j=0;j<3;j++){
    const a=indices[i+j],b=indices[i+(j+1)%3]
    const key=Math.min(a,b)*verts.length+Math.max(a,b)
    if(edges.has(key))continue
    edges.add(key)
    const phase=random()*6
    const brilliance=random()
    traces.segment(verts[a],verts[b],inner ? .0028 : .0048+.005*brilliance*brilliance,inner ? .18+brilliance*.12 : .38+brilliance*1.05,0,phase,phase+.32)
  }
  ico.dispose()
}

export function orbitPosition(angle: number,amber: boolean): Point {
  const radius=amber ? .872 : .941
  const tilt=amber ? -.49 : .175, inclination=amber ? 1.29 : 1.405
  const x=radius*Math.cos(angle), y=radius*Math.sin(angle)*Math.cos(inclination)
  return [x*Math.cos(tilt)-y*Math.sin(tilt),x*Math.sin(tilt)+y*Math.cos(tilt),radius*Math.sin(angle)*Math.sin(inclination)]
}
function orbit(amber: boolean) {
  const lines=new Traces(), n=192
  for(let i=0;i<n;i++) lines.segment(orbitPosition(tau*i/n,amber),orbitPosition(tau*(i+1)/n,amber),.031,1,amber ? 1 : .3,i/n,(i+1)/n)
  return lines.finish()
}
function instrumentPanel(compact:boolean) {
  const traces=new Traces(),stars=new Stars(),random=randomSequence(8391)
  const line=(x:number,y:number,xx:number,yy:number,power=.51,width=.0028,tint=0)=>traces.segment([x,y,0],[xx,yy,0],width,power,tint)
  for(const direction of [-1,1]){
    const x=(v:number)=>direction*v
    const outline=[[.39,.92],[.60,.92],[.625,.941],[.84,.941],[.947,.834],[.947,-.46],[.86,-.547],[.759,-.547]]
    for(let i=1;i<outline.length;i++)line(x(outline[i-1][0]),outline[i-1][1],x(outline[i][0]),outline[i][1],.36)
    for(const [px,py] of [[.84,.941],[.947,.834],[.947,.466],[.86,-.547]])stars.add([x(px),py,0],.040,random(),.9)
    for(let i=0;i<5;i++){const y=.713-i*.023;line(x(.763),y,x(.768+.136*random()),y,.32)}
    for(let i=0;i<3;i++)line(x(.82),-.43-i*.022,x(.932),-.43-i*.022,.30)
  }
  for(const [x,y] of [[-.772,.833],[-.794,.795],[-.749,.795]]){
    const points=Array.from({length:6},(_,j)=>[x+.025*Math.cos(tau*j/6+Math.PI/2),y+.025*Math.sin(tau*j/6+Math.PI/2)])
    points.forEach(([ax,ay],i)=>line(ax,ay,points[(i+1)%6][0],points[(i+1)%6][1],.87))
    line(x,y,x,y+.024,.4);line(x,y,x-.020,y-.011,.4);line(x,y,x+.020,y-.011,.4)
  }
  line(.744,.782,.887,.782,.62);line(.744,.782,.744,.875,.56);line(.744,.875,.887,.875,.29);line(.887,.875,.887,.782,.43)
  for(let i=0;i<13;i++){const x=.755+i*.0097;line(x,.79,x,.794+.055*Math.pow(i/12,2.1),.98,.0033)}
  for(let j=0;j<3;j++)for(let i=0;i<42;i++){
    const a=tau*i/42,b=tau*(i+1)/42,r=.037+j*.012
    if(j===2 && (i>30 || i<5))continue
    line(.843+r*Math.cos(a),-.345+r*Math.sin(a),.843+r*Math.cos(b),-.345+r*Math.sin(b),j===1?.88:.33)
  }
  // Sparse range contacts, indexed outer tracks and short tracer marks.
  for(let i=0;i<31;i++){
    const a=tau*(i+.28)/31,r=.738+.059*random()
    const x=r*Math.cos(a),y=.125+r*Math.sin(a)
    line(x,y,(r+.013)*Math.cos(a),.125+(r+.013)*Math.sin(a),.34,.0017)
    if(i%4===0)stars.add([x,y,0],.042,random(),.88,i%3===0?1:0)
  }
  for(let i=0;i<8;i++){
    const a=tau*(i+.3)/8,r=.656
    line(r*Math.cos(a),.125+r*Math.sin(a),.748*Math.cos(a),.125+.748*Math.sin(a),.25,.0018)
  }
  // Small plotted land masses for the left telemetry inset; no text textures.
  const lands=[
    [[0,.76],[.11,.94],[.33,.93],[.43,.82],[.36,.71],[.27,.65],[.23,.43],[.16,.56],[.1,.68]],
    [[.25,.49],[.36,.46],[.42,.36],[.36,.19],[.30,.04],[.27,.22]],
    [[.37,.92],[.49,1],[.47,.86],[.41,.81]],
    [[.46,.70],[.55,.84],[.65,.85],[.75,.94],[.99,.83],[.9,.68],[.82,.64],[.76,.43],[.70,.61],[.62,.53],[.54,.69]],
    [[.45,.62],[.58,.65],[.66,.48],[.58,.23],[.53,.19],[.48,.38]],
    [[.78,.27],[.91,.32],[.96,.17],[.85,.14]],[[.72,.40],[.81,.38],[.85,.32],[.76,.35]]
  ]
  const inside=(x:number,y:number,poly:number[][])=>{
    let hit=false
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
      const [ax,ay]=poly[i],[bx,by]=poly[j]
      if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)hit=!hit
    }return hit
  }
  const columns=compact ? 32 : 48
  for(let i=0;i<columns;i++)for(let j=0;j<19;j++){
    if(lands.some(poly=>inside(i/columns,j/19,poly))) stars.add([-.912+.21*i/columns,-.458+.097*j/19,0],.0048,random(),.36+random()*.32)
  }
  line(-.922,-.476,-.705,-.476,.33);line(-.922,-.476,-.922,-.346,.47);line(-.922,-.346,-.744,-.346,.37)
  for(let i=0;i<(compact?70:190);i++){
    const a=random()*tau, r=.49+.42*random()
    stars.add([r*Math.cos(a),.12+r*Math.sin(a),0],.004+.014*random(),random(),.12+.43*random())
  }
  return {instruments:traces.finish(),dust:stars.finish()}
}

export function makeCoreGeometry(compact:boolean) {
  const net=new Traces(),nodes=new Stars(),random=randomSequence(12045)
  neuralShell(net,nodes,compact ? 4 : 6,.596,false,random)
  neuralShell(net,nodes,compact ? 2 : 4,.551,true,random)
  const satellites=new Stars()
  for(let i=0;i<6;i++)satellites.add([0,0,0],i%3===0?.105:.055, i/6,1)
  return { net:net.finish(),nodes:nodes.finish(),blueOrbit:orbit(false),goldOrbit:orbit(true),satellites:satellites.finish(),...instrumentPanel(compact) }
}
