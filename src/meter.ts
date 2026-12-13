import * as T from 'three'
import type {Lens} from './lens'

export const profiles=['Adaptive','Battery','Smooth','Cinematic','Ultra']
const levels=[
 // resolution scale, geometry and secondary effects
 [.76,0],[.9,.09],[1,.19],[1.1,.31],[1.18,.48],[1.25,.65],[1.32,.77],[1.45,.87],[1.6,1]
]
const fixed=[4,0,2,6,8]
const round=(v:number)=>Math.round(v*100)/100
function summarize(values:number[]){
 const samples=values.slice().sort((a,b)=>a-b)
 const pct=(n:number)=>round(samples[Math.floor((samples.length-1)*n)]||0)
 const avg=samples.reduce((n,f)=>n+f,0)/samples.length
 return {frames:values.length,averageFPS:avg?round(1000/avg):0,p50Ms:pct(.50),p95Ms:pct(.95),p99Ms:pct(.99),worstFrameMs:round(samples.at(-1)||0)}
}
export class Meter {
 index=0
 readonly target=60
 private step=fixed[0]
 private windowMs=0
 private windowFrames=0
 private minimum=Infinity
 private below=0
 private over20=0
 private changed=0
 private decision=0
 private streak=0
 private cursor=0
 private recent:number[]=[]
 private history:object[]=[]
 private all:number[]=[]
 private cpu=0
 private submit=0
 private frame=0
 private gpu:number|null=null
 private ext: { TIME_ELAPSED_EXT:number;GPU_DISJOINT_EXT:number }|null
 private query:WebGLQuery|null=null
 private querying=false
 private counter=0
 private context:WebGL2RenderingContext
 private losses=0
 private frames=0
 private duration=0
 results:object[]=[]
 get quality(){return levels[this.step][1]}
 get scale(){return levels[this.step][0]}
 constructor(gl:T.WebGLRenderer){
   this.context=gl.getContext() as WebGL2RenderingContext
   this.ext=this.context.getExtension('EXT_disjoint_timer_query_webgl2')
   try{this.results=JSON.parse(localStorage.getItem('zxc.results')||'[]')}catch{}
 }
 reset(index=this.index){
   this.index=index
   this.history=[];this.minimum=Infinity;this.below=this.over20=0;this.interrupt()
   this.step=fixed[index]
   this.frames=this.duration=0
   this.changed=this.decision=performance.now()
   this.recent=[];this.streak=this.cursor=0
 }
 interrupt(){this.windowMs=this.windowFrames=0}
 add(dt:number,cpu:number,submit:number,bench:boolean){
   this.frames++;this.duration+=dt
   this.windowFrames++;this.windowMs+=dt
   if(dt>20)this.over20++
   if(this.windowMs>=1000){
     const rate=1000*this.windowFrames/this.windowMs
     this.minimum=Math.min(this.minimum,rate)
     if(rate<50)this.below++
     this.interrupt()
   }
   this.frame=dt
   this.recent[this.cursor++%180]=dt
   this.cpu=.86*this.cpu+.14*cpu;this.submit=.86*this.submit+.14*submit
   if(bench) this.all.push(dt)
   const now=performance.now()
   if(this.index!==0||now-this.decision<900||this.recent.length<18)return
   this.decision=now
   const s=summarize(this.recent)
   const target=1000/this.target
   const urgent=s.averageFPS<50||s.p50Ms>20
   const slow=urgent||s.p95Ms>20||s.averageFPS<56
   const fast=s.p95Ms<target*1.12 && s.averageFPS>this.target*.975
   this.streak=slow?Math.min(-1,this.streak-1):fast?Math.max(1,this.streak+1):0
   if(now-this.changed<(urgent?900:slow?2100:22000)) return
   const next=Math.max(0,Math.min(6,this.step+(urgent?-2:this.streak<=-2?-1:this.streak>=12?1:0)))
   if(next!==this.step){
     this.history.push({at:new Date().toISOString(),from:this.step,to:next,p95Ms:s.p95Ms,averageFPS:s.averageFPS})
     if(this.history.length>36)this.history.shift()
     this.step=next;this.changed=now;this.streak=0;this.recent=[];this.cursor=0
   }
 }
 startGPU(){
   if(!this.ext||(++this.counter%30)!==1)return
   const gl=this.context
   if(this.query) {
    if(!gl.getQueryParameter(this.query,gl.QUERY_RESULT_AVAILABLE))return
    if(!gl.getParameter(this.ext.GPU_DISJOINT_EXT))this.gpu=round(gl.getQueryParameter(this.query,gl.QUERY_RESULT)/1e6)
    gl.deleteQuery(this.query)
   }
   this.query=gl.createQuery()
   if(this.query){gl.beginQuery(this.ext.TIME_ELAPSED_EXT,this.query);this.querying=true}
 }
 endGPU(){
   if(this.querying && this.ext) this.context.endQuery(this.ext.TIME_ELAPSED_EXT)
   this.querying=false
 }
 lost(){this.losses++;this.query=null;this.querying=false;this.gpu=null}
 restored(){this.ext=this.context.getExtension('EXT_disjoint_timer_query_webgl2')}
 dispose(){if(this.query)this.context.deleteQuery(this.query)}
 report(scene:T.Scene,gl:T.WebGLRenderer,lens:Lens,creatures:number,particles:number,chunks:number){
   const buffers=new Set<ArrayBufferLike>()
   scene.traverse(node=>{
     if(node instanceof T.Mesh||node instanceof T.Points){
       const g=node.geometry as T.BufferGeometry
       for(const a of Object.values(g.attributes))buffers.add(a.array.buffer)
       if(g.index)buffers.add(g.index.array.buffer)
       if(node instanceof T.InstancedMesh){
         buffers.add(node.instanceMatrix.array.buffer)
         if(node.instanceColor)buffers.add(node.instanceColor.array.buffer)
       }
     }
   })
   let bytes=lens.bytes+512*512*4*4/3
   buffers.forEach(b=>bytes+=b.byteLength)
   return {date:new Date().toISOString(),userAgent:navigator.userAgent,
     currentFPS:round(1000/Math.max(1,this.frame)),frameMs:round(this.frame),
     minWindowFPS:Number.isFinite(this.minimum)?round(this.minimum):null,windowsBelow50:this.below,framesOver20ms:this.over20,
     ...summarize(this.recent),sessionAverageFPS:round(this.frames*1000/(this.duration||1)),
     updateMs:round(this.cpu),submissionMsEstimate:round(this.submit),
     gpuMs:this.ext?this.gpu??'pending':'unsupported',drawCalls:gl.info.render.calls,
     triangles:gl.info.render.triangles,creatures,particles,chunks,textures:gl.info.memory.textures,
     estimatedResourceMiB:round(bytes/1048576),resolution:lens.pixels,profile:profiles[this.index],
     level:this.step,target:this.target,history:this.history.slice(),contextLosses:this.losses}
 }
 begin(){this.all=[];this.reset()}
 end(report:object,elapsed:number,complete:boolean){
   const run={...report,...summarize(this.all),routeSeed:0x5a5843,elapsed:round(elapsed),complete}
   this.results=[run,...this.results].slice(0,12)
   try{localStorage.setItem('zxc.results',JSON.stringify(this.results))}catch{}
   this.all=[]
 }
}
