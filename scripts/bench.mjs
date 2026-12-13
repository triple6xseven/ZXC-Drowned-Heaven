import {chromium,webkit} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const base=process.argv[2]||'http://localhost:4187/ZXC-Drowned-Heaven/'
const engine=process.argv[3]||'chromium'
const minutes=Number(process.argv[4]||1)
const sequence=process.argv.slice(5)
assert([1,5,15].includes(minutes))
if(!sequence.length)sequence.push('Adaptive','Smooth','Lucid')
const windows=process.platform==='win32'
const browser=engine==='webkit'?await webkit.launch():await chromium.launch(windows?{channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}:{args:['--enable-unsafe-swiftshader']})
try {
 const page=await browser.newPage({viewport:{width:896,height:414},hasTouch:true,deviceScaleFactor:1})
 const issues=[]
 page.on('pageerror',e=>issues.push(e.message))
 page.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
 await page.goto(base+'?inspect')
 await page.locator('#enter').tap()
 await page.waitForTimeout(1700)
 const gpu=await page.evaluate(()=>{const gl=dive.gl.getContext();return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||gl.RENDERER)})
 console.log({engine,gpu,base})
 await mkdir('.local',{recursive:true})
 const runs=[]
 for(const name of sequence){
   await page.locator('#open').click()
   if(name==='Lucid'){
    await page.selectOption('#mode','Lucid Dream')
    await page.evaluate(()=>dive.meter.reset())
   }else{
    await page.selectOption('#profile',{label:name},{force:true})
    await page.selectOption('#duration',String(minutes*60),{force:true})
    await page.evaluate(()=>document.querySelector('#run').click())
   }
   const samples=[]
   for(let i=0;i<minutes*12;i++){
     await page.waitForTimeout(5000)
     const s=await page.evaluate(()=>{
       const r=dive.report()
       return {time:dive.time,xyz:dive.camera.position.toArray().map(x=>Math.round(x)),triangles:r.triangles,
         calls:r.drawCalls,MiB:r.estimatedResourceMiB,geometries:dive.gl.info.memory.geometries,level:r.level,
         gpuMs:r.gpuMs,averageFPS:r.averageFPS}
     })
     samples.push(s);console.log(name,i,s.averageFPS,s.xyz,s.MiB,s.geometries,s.level)
   }
   if(name!=='Lucid')await page.waitForSelector('#settings[open]',{timeout:15000})
   const result=await page.evaluate(lucid=>lucid?dive.report():dive.meter.results[0],name==='Lucid')
   if(name!=='Lucid'){assert(result.complete);await page.locator('#close').click()}
   else assert.equal(await page.evaluate(()=>dive.pilot.mode),'Lucid Dream')
   const {history,date,averageFPS,p50Ms,p95Ms,p99Ms,minWindowFPS,windowsBelow50,frames,contextLosses}=result
   console.log({name,date,averageFPS,p50Ms,p95Ms,p99Ms,minWindowFPS,windowsBelow50,frames,history,contextLosses,issues})
   runs.push({name,result,samples})
   await writeFile('.local/bench-'+engine+'.json',JSON.stringify({engine,gpu,runs,issues},null,2))
 }
 assert.deepEqual(issues,[])
}finally{await browser.close()}
