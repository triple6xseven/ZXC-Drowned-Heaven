import {createServer} from 'node:http'
import {mkdir,readFile, writeFile} from 'node:fs/promises'
import path from 'node:path'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
await mkdir('.local',{recursive:true})
const base='/ZXC-Drowned-Heaven/'
const sw=await readFile('dist/sw.js','utf8')
const [,version,files]=/^const version="([^"]+)", inventory=(.*?);/.exec(sw)
const inventory=JSON.parse(files)
const version2=(version[0]==='f'?'0':'f')+version.slice(1)
let current=version
const fileMap=new Map()
for(const {path:p,bytes} of inventory){
 const b=await readFile('dist/'+p)
 assert.equal(b.length,bytes)
 fileMap.set(p,b)
}
const headers={'.css':'text/css','.js':'text/javascript','.html':'text/html','.svg':'image/svg+xml','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json'}
let requests=0
let swCalls=[]
let failNew=false
const server=createServer((req,res)=>{
 requests++
 const {pathname}=new URL(req.url,'http://127.0.0.1/')
 if(!pathname.startsWith(base)){res.writeHead(404);res.end();return}
 const file=pathname.slice(base.length)||'index.html'
 let data=fileMap.get(file)
 if(file==='sw.js'){
  swCalls.push(current)
  data=sw.replace('const version="'+version+'"','const version="'+current+'"')
 }else if(file==='index.html'&&current!==version){
  data=String(data).replace('<head>','<head><meta name="test-revision" content="'+current+'">')
 }
 if(!data){res.writeHead(404);res.end();return}
 if(failNew&&file==='world/seraph.glb'){res.writeHead(503);res.end();return}
 res.writeHead(200,{'Cache-Control':'no-store','Content-Type':headers[path.extname(file)]||'application/octet-stream'})
 res.end(data)
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const host='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
const context=await browser.newContext({viewport:{width:520,height:350},serviceWorkers:'allow',isMobile:true,hasTouch:true})
const page=await context.newPage()
page.setDefaultTimeout(45000)
const results={version,version2,files:inventory.length,swCalls,events:[],errors:[]}
const started=Date.now()
const note=(event,data)=>{console.log(event,JSON.stringify(data));results.events.push({time:Date.now()-started,event,data})}
page.on('pageerror',err=>results.errors.push(err.message))
page.on('console',m=>{if(m.type()==='error')console.log('console',m.text().slice(0,250))})
const state=()=>page.evaluate(async()=>{
 const reg=await navigator.serviceWorker.ready
 const names=(await caches.keys()).filter(n=>n.startsWith('zxc-drowned-heaven-'))
 const cacheEntries={}
 for(const n of names){
   const cache=await caches.open(n)
   const entries=await cache.keys()
   const marker=await cache.match(new URL('.complete',reg.scope).href)
   cacheEntries[n]={count:entries.length,complete:marker?await marker.text():false}
 }
 return {
  controller:navigator.serviceWorker.controller?.scriptURL,
  waiting:reg.waiting?.state||'none',
  scope:reg.scope,
  status:document.getElementById('offline').textContent,
  revision:document.querySelector('[name="test-revision"]')?.content||null,
  settings:JSON.parse(localStorage.getItem('zxc.settings')),
  pilot:JSON.parse(localStorage.getItem('zxc.pilot')),
  camera:dive.camera.position.toArray(),
  cacheEntries
 }
})
const ready=()=>page.waitForFunction(()=>window.dive&&!document.querySelector('#enter').disabled)
const verifyCached=()=>page.evaluate(async inv=>{
 const checks=[]
 for(const file of inv){
   const res=await fetch(file.path)
   const data=await res.arrayBuffer()
   const delta=data.byteLength-file.bytes
   if(res.status!==200||(file.path!=='index.html'&&delta!==0))checks.push({path:file.path,status:res.status,delta})
 }
 return checks
},inventory)
try{
 await page.goto(host+base+'?inspect')
 await ready()
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller&&document.querySelector('#offline').textContent.includes('World size'))
 const initial=await state()
 note('install',initial)
 assert.equal(initial.scope,host+base)
 assert.equal(initial.controller,host+base+'sw.js')
 assert.equal(initial.cacheEntries['zxc-drowned-heaven-'+version].complete,false)
 await page.locator('#enter').click()
 await page.waitForFunction(()=>window.dive.pilot.enabled)
 await page.keyboard.down('KeyW')
 await page.waitForFunction(()=>dive.camera.position.z<12)
 await page.keyboard.up('KeyW')
 await page.evaluate(()=>{
   dive.camera.position.set(1,5,-43)
   dive.pilot.sync()
   window.__progress=[]
   navigator.serviceWorker.addEventListener('message',e=>{
    if(e.data.kind==='progress') __progress.push(e.data.done)
   })
 })
 await page.waitForFunction(()=>document.querySelector('#location').textContent.includes('Cathedral'))
 await page.locator('#open').click()
 await page.locator('#preset').selectOption('4')
 await page.evaluate(()=>{
  for(const [id,value] of Object.entries({sensitivity:1.65,joystick:true,comfort:true,mute:true,profile:1,music:.23})){
    const field=document.getElementById(id)
    if(typeof value==='boolean')field.checked=value
    else field.value=String(value)
    field.dispatchEvent(new Event('input',{bubbles:true}))
  }
 })
 await page.getByText('Offline world',{exact:true}).click()
 await page.locator('#download').click()
 await page.waitForFunction(()=>document.querySelector('#offline').textContent.includes('Ready offline'))
 const progress=await page.evaluate(()=>__progress)
 note('progress',progress)
 assert.equal(progress.length,inventory.length)
 assert.equal(progress.at(-1),inventory.reduce((a,f)=>a+f.bytes,0))
 await page.locator('#close').click()
 await page.waitForFunction(()=>dive.pilot.enabled)
 const before=await state()
 note('before',before)
 assert.equal(before.cacheEntries['zxc-drowned-heaven-'+version].complete,version)
 assert.ok(before.settings.visited.includes(0)&&before.settings.visited.includes(1))
 assert.equal(before.settings.sensitivity,1.65)
 await context.setOffline(true)
 const offline1=await verifyCached()
 note('offline old asset mismatches',offline1)
 assert.deepEqual(offline1,[])
 await context.setOffline(false)
 current=version2
 await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')))
 await page.locator('#upgrade').waitFor({state:'visible'})
 const pending=await state()
 note('waiting',pending)
 assert.equal(pending.waiting,'installed')
 assert.equal(pending.revision,null)
 assert.equal(Object.keys(pending.cacheEntries).length,2)
 assert.equal(pending.cacheEntries['zxc-drowned-heaven-'+version2].complete,version2)
 await Promise.all([page.waitForEvent('framenavigated',{predicate:f=>f===page.mainFrame()}),page.locator('#upgrade').click()])
 await ready()
 await page.waitForFunction(()=>document.querySelector('#offline').textContent.includes('Ready offline'))
 const after=await state()
 note('after',after)
 assert.equal(after.revision,version2)
 assert.equal(Object.keys(after.cacheEntries).length,1)
 assert.equal(after.cacheEntries['zxc-drowned-heaven-'+version2].complete,version2)
 assert.deepEqual(after.settings,before.settings)
 assert.deepEqual(after.pilot,before.pilot)
 assert.deepEqual(after.camera,before.camera)
 const fields=await page.evaluate(()=>({preset:document.getElementById('preset').value,profile:document.getElementById('profile').value,mute:document.getElementById('mute').checked,sensitivity:dive.pilot.sensitivity,joystick:dive.pilot.joystick,comfort:dive.pilot.comfort}))
 note('live preferences',fields)
 assert.deepEqual(fields,{preset:'4',profile:'1',mute:true,sensitivity:1.65,joystick:true,comfort:true})
 const n=requests
 await context.setOffline(true)
 await page.reload({waitUntil:'domcontentloaded'})
 await ready()
 await page.waitForFunction(()=>document.querySelector('#offline').textContent.includes('Ready offline'))
 const cold=await state()
 note('offline after update',cold)
 assert.deepEqual(cold.settings,before.settings)
 assert.deepEqual(cold.camera,before.camera)
 assert.equal(cold.revision,version2)
 const offline2=await verifyCached()
 note('offline new asset mismatches',offline2)
 note('network delta offline',requests-n)
 assert.deepEqual(offline2,[])
 assert.deepEqual(results.errors,[])
 results.pass=true
}catch(e){
 results.pass=false
 console.error(e)
 process.exitCode=1
 try {note('failure state',await state())}catch{}
}finally{
 await writeFile('.local/update-test.json',JSON.stringify(results,null,2))
 await browser.close();server.close()
}
