import * as T from 'three'
import { grade, presets, uniforms } from './optics'
import { material,disposeMaterials } from './materials'
import { Ocean } from './ocean'
import { World } from './world'
import { Marine } from './marine'
import { Soundscape } from './audio'
import { Pilot, modes } from './pilot'
import { Lens } from './lens'
import { Meter, profiles } from './meter'
import { offline } from './offline'

const el=(id:string)=>document.getElementById(id)!
const field=(id:string)=>el(id) as HTMLInputElement
const canvas=el('ocean') as HTMLCanvasElement
const dialog=el('settings') as HTMLDialogElement
const fatal=(text:string)=>{el('error').textContent=text;el('error').hidden=false}
const regions=['The Floating Sanctuary','The Cathedral of Silence','The Bioluminescent Forest','The Infinite Abyss','The Surface of Dreams']
function region(p:T.Vector3){
 if(p.y>30)return 4
 if(p.y< -12)return 3
 if(p.x>22)return 2
 return p.z< -22?1:0
}

async function start(){
 const context=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:false})
 if(!context){fatal('WebGL 2 is unavailable. Close other graphics tabs, then reopen this page in Safari.');return}
 const gl=new T.WebGLRenderer({canvas,context,alpha:false,antialias:false})
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.12,225)
 const world=new World(scene,material)
 const marine=new Marine(scene,world.obstacles),ocean=new Ocean(scene),sound=new Soundscape()
 const meter=new Meter(gl),lens=new Lens(gl)
 let time=0,entered=false,ui=true,lost=false,elapsed=0,benchmark=0,area=-1
 const prefs={sensitivity:1,comfort:matchMedia('(prefers-reduced-motion: reduce)').matches,
   joystick:false,music:.41,ambience:.66,creatures:.57,mute:false,preset:0,profile:0,overlay:false}
 const discovered=new Set<number>()
 try{
   const saved=JSON.parse(localStorage.getItem('zxc.settings')||'{}')
   for(const k of Object.keys(prefs)) if(typeof saved[k]===typeof prefs[k as keyof typeof prefs]) Reflect.set(prefs,k,saved[k])
   for(const n of saved.visited||[]) if(regions[n]) discovered.add(n)
 }catch{}
 if(!profiles[prefs.profile])prefs.profile=0
 if(!presets[prefs.preset])prefs.preset=0

 const ray=new T.Ray(),hit=new T.Vector3(),sphere=new T.Sphere()
 function pulse(origin:T.Vector3,direction:T.Vector3){
   ray.set(origin,direction)
   let distance=9
   for(const b of world.obstacles){
     sphere.center.set(b.x,b.y,b.z);sphere.radius=b.r
     if(ray.intersectSphere(sphere,hit))distance=Math.min(distance,origin.distanceTo(hit))
   }
   if(direction.y<-.01)distance=Math.min(distance,Math.max(3,(-3.9-origin.y)/direction.y))
   ray.at(distance,hit)
   uniforms.uPulse.value.set(hit.x,hit.y,hit.z,time)
   marine.disturb(hit)
 }
 const pilot=new Pilot(canvas,camera,p=>world.constrain(p),marine.heroes,pulse,name=>{
   field('mode').value=name
   ui=name!=='Photo Mode'
   display()
 })
 function save(){
   pilot.save()
   try{localStorage.setItem('zxc.settings',JSON.stringify({...prefs,visited:[...discovered]}))}catch{}
 }
 offline(save)
 function display(){
   const visible=entered&&ui&&!dialog.open&&!benchmark
   pilot.enabled=entered&&!dialog.open&&!benchmark
   el('open').hidden=!visible
   pilot.visible=visible
   el('stats').hidden=!(entered&&(prefs.overlay||benchmark)&&ui&&!dialog.open)
   el('timer').hidden=!benchmark
   if(!visible){el('hint').classList.remove('show');el('location').classList.remove('show')}
 }
 function apply(){
   pilot.sensitivity=prefs.sensitivity;pilot.comfort=prefs.comfort;pilot.joystick=prefs.joystick
   if(prefs.profile!==meter.index)meter.reset(prefs.profile)
   display()
 }
 for(const [id,names] of [['mode',modes],['preset',presets],['profile',profiles]] as const){
   names.forEach((v,i)=>(el(id) as HTMLSelectElement).add(new Option(v,id==='mode'?v:String(i))))
 }
 for(const k of Object.keys(prefs) as (keyof typeof prefs)[]){
   const input=field(k),toggle=typeof prefs[k]==='boolean'
   if(toggle)input.checked=!!prefs[k]
   else input.value=String(prefs[k])
   input.oninput=()=>{
     Reflect.set(prefs,k,toggle?input.checked:+input.value)
     apply();save()
     if(k==='mute'&&!prefs.mute)sound.unlock()
   }
 }
 apply()
 function refreshMenu(){
   field('mode').value=pilot.mode
   el('visited').textContent=discovered.size+' of 5 realms explored'
   el('places').textContent=Array.from(discovered,n=>regions[n]).join(' · ')
   el('results').textContent=meter.results.slice(0,5).map((obj:any)=>
     obj.profile+' · '+Math.round(obj.elapsed)+'s · '+obj.averageFPS+' FPS · low '+(obj.minWindowFPS??'—')+' · p95 '+obj.p95Ms+' ms'+(obj.complete?'':' · stopped')
   ).join('\n')
 }
 function menu(){
   if(!entered||benchmark)return
   if(dialog.open)dialog.close()
   else {refreshMenu();dialog.showModal();display()}
 }
 dialog.onclose=()=>{display();save()}
 el('open').onclick=el('close').onclick=menu
 dialog.onclick=e=>{if(e.target===dialog && !(e.clientX>=dialog.offsetLeft&&e.clientX<dialog.offsetLeft+dialog.offsetWidth&&e.clientY>=dialog.offsetTop&&e.clientY<dialog.offsetTop+dialog.offsetHeight))dialog.close()}
 field('mode').onchange=()=>{pilot.setMode(field('mode').value);dialog.close()}
 field('gyro').onchange=async()=>{
   const gyro=field('gyro')
   const ok=await pilot.gyro(gyro.checked)
   el('permission').textContent=gyro.checked&&!ok?'Motion access unavailable. Allow motion in Safari over HTTPS.':''
   gyro.checked=gyro.checked&&ok
 }
 el('reset').onclick=()=>{pilot.reset();dialog.close()}
 function toggle(){
   if(!entered||benchmark)return
   if(pilot.mode==='Photo Mode')pilot.setMode('Free Dive')
   else ui=!ui
   display()
 }
 el('hide').onclick=()=>{toggle();dialog.close()}
 let tapped=-1000
 canvas.addEventListener('pointerup',e=>{
   if(!ui&&e.timeStamp-tapped<340)toggle()
   tapped=e.timeStamp
 })
 window.addEventListener('keydown',e=>{
   if(e.repeat||dialog.open||!entered)return
   if(e.key==='Escape'){e.preventDefault();if(benchmark)finish(false);else menu()}
   if(e.code==='KeyH')toggle()
 })
 const report=()=>meter.report(scene,gl,lens,marine.count,ocean.count,world.chunks)
 function status(){
   const r=report()
   el('stats').textContent=[
    r.profile+' '+r.level+' · '+r.resolution.join(' × ')+' · '+r.target+' cap',
    r.currentFPS+' FPS · avg '+r.sessionAverageFPS+' · '+r.frameMs+' ms',
    '1s low '+(r.minWindowFPS??'…')+' · '+r.windowsBelow50+'s below 50',
    'p50/95/99 '+[r.p50Ms,r.p95Ms,r.p99Ms].join(' / ')+' ms',
    'CPU '+r.updateMs+' · submit ~'+r.submissionMsEstimate+' ms',
    'GPU '+r.gpuMs+(typeof r.gpuMs==='number'?' ms':'')+' · ~'+r.estimatedResourceMiB+' MiB',
    r.drawCalls+' draws · '+r.triangles+' triangles',
    r.creatures+' creatures · '+r.particles+' motes',
    r.chunks+' chunks · '+r.textures+' tex · '+r.contextLosses+' losses',
    ...r.history.slice(-2).map((h:any)=>h.from+' → '+h.to+' · p95 '+h.p95Ms+' ms')
   ].join('\n')
 }
 el('export').onclick=()=>{
   const blob=new Blob([JSON.stringify({observatory:report(),benchmarks:meter.results},null,2)],{type:'application/json'})
   const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='zxc-observatory.json';a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
 function finish(complete:boolean){
   meter.end(report(),elapsed,complete)
   benchmark=0;pilot.finishBenchmark();display();menu()
 }
 el('timer').onclick=()=>finish(false)
 el('run').onclick=()=>{
   save();benchmark=Number(field('duration').value);elapsed=0;meter.begin();dialog.close();display()
   el('timer').textContent='Stop benchmark'
   tick=0
 }
 let scale=-1
 function resize(){
   const width=canvas.clientWidth||innerWidth,height=canvas.clientHeight||innerHeight
   camera.aspect=width/height
   camera.fov=height>width?76:56
   camera.updateProjectionMatrix()
   lens.resize(width,height,meter.scale)
   scale=meter.scale
 }
 const observer=new ResizeObserver(resize);observer.observe(canvas)
 resize()
 function prepare(dt:number){
   const q=meter.quality,p=camera.position
   if(scale!==meter.scale)resize()
   grade(p,prefs.preset,dt,time,q)
   world.update(p,q)
   ocean.update(p,q)
   marine.update(dt,time,camera,q)
 }
 prepare(0)
 await world.ready
 prepare(0)
 if(gl.extensions.has('KHR_parallel_shader_compile'))await gl.compileAsync(scene,camera)
 else gl.compile(scene,camera)
 lens.draw(scene,camera,prefs.comfort)
 el('cover').classList.add('ready')
 field('enter').disabled=false
 el('enter').onclick=()=>{
   if(entered)return
   if(!prefs.mute)sound.unlock()
   el('enter').blur()
   entered=true;last=next=0;display()
   el('cover').classList.add('depart')
   setTimeout(()=>el('cover').hidden=true,900)
   if(!discovered.size){
     el('hint').textContent=matchMedia('(pointer:coarse)').matches?'Drag left to swim · Drag right to look':'WASD to swim · Drag to look · E / Q to rise or dive'
     el('hint').classList.add('show')
     setTimeout(()=>el('hint').classList.remove('show'),6300)
   }
 }
 let last=0,next=0,tick=0,checkpoint=0,handle=0,notice=0
 function frame(stamp:number){
   if(document.hidden||lost)return
   handle=requestAnimationFrame(frame)
   // Never discard a display callback on a 60 Hz device. Only throttle faster panels.
   const gap=1000/meter.target
   if(last && stamp-last<12 && stamp<next-1.5)return
   next=next===0?stamp+gap:Math.max(next+gap,stamp+gap*.44)
   if(next>stamp+gap*1.35)next=stamp+gap
   const ms=last?stamp-last:gap,dt=Math.min(.09,ms*.001)
   last=stamp
   const now=performance.now()
   time+=dt
   if(benchmark){
     elapsed+=ms*.001;pilot.benchmark(elapsed)
   }else if(pilot.enabled)pilot.update(dt,time)
   prepare(dt)
   if(entered){
     const volume=prefs.mute?0:1
     sound.update(dt,camera,marine.heroes,prefs.preset,prefs.music*volume,prefs.ambience*volume,prefs.creatures*volume)
     const n=region(camera.position)
     if(!benchmark && n!==area){
       area=n;discovered.add(n)
       if(ui&&!dialog.open){
         el('location').textContent=regions[n]
         el('location').classList.add('show')
         clearTimeout(notice)
         notice=window.setTimeout(()=>el('location').classList.remove('show'),3900)
       }
     }
   }
   const before=performance.now()
   meter.startGPU()
   lens.draw(scene,camera,prefs.comfort)
   meter.endGPU()
   if(entered)meter.add(ms,before-now,performance.now()-before,!!benchmark)
   if(stamp-tick>620){
     tick=stamp
     if(!el('stats').hidden)status()
     if(benchmark)el('timer').textContent='Stop · '+Math.ceil(benchmark-elapsed)+'s'
   }
   if(benchmark&&elapsed>=benchmark)finish(true)
   if(entered&&stamp-checkpoint>4500){checkpoint=stamp;save()}
 }
 function pause(){
   cancelAnimationFrame(handle);last=next=0
   if(entered){save();sound.pause();meter.interrupt()}
 }
 function resume(){
   cancelAnimationFrame(handle);last=next=0
   if(!lost&&!document.hidden){
    if(entered&&!prefs.mute)sound.resume()
    handle=requestAnimationFrame(frame)
   }
 }
 canvas.addEventListener('webglcontextlost',e=>{
   e.preventDefault();lost=true;meter.lost();pause()
   // Unhook the old renderer's disposal listeners before Three rebuilds its caches.
   // Preserve the graph and its CPU data so the next draw can upload them again.
   scene.traverse(obj=>{
     if(obj instanceof T.InstancedMesh)obj.dispose()
     if(obj instanceof T.Mesh||obj instanceof T.Points){
       obj.geometry.dispose()
       for(const m of Array.isArray(obj.material)?obj.material:[obj.material])m.dispose()
     }
   })
   uniforms.uAtlas.value.dispose()
   lens.dispose()
   fatal('Restoring the ocean…')
 })
 canvas.addEventListener('webglcontextrestored',()=>{
   lost=false;meter.restored();resize();el('error').hidden=true;resume()
 })
 document.addEventListener('visibilitychange',()=>document.hidden?pause():resume())
 window.addEventListener('pageshow',resume)
 window.addEventListener('pagehide',e=>{
   pause()
   if(e.persisted)return
   observer.disconnect();pilot.dispose();ocean.dispose();world.dispose();marine.dispose()
   sound.dispose();disposeMaterials();meter.dispose();lens.dispose();gl.dispose()
 })
 if(new URLSearchParams(location.search).has('inspect')){
  Object.assign(window,{dive:{gl,scene,camera,world,pilot,marine,sound,meter,report,save,uniforms,get time(){return time}}})
 }
 resume()
}
start().catch(e=>{console.error(e);fatal('The ocean could not load. Check your connection and reopen the page.')})
