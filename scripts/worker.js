/* global inventory, version */
const prefix = 'zxc-drowned-heaven-'
const name = prefix+version
const base = self.registration.scope
const shell = inventory.filter(f=>!f.path.startsWith('world/'))
const url = path => new URL(path,base).href
const known = new Set(inventory.map(f=>url(f.path)))
const complete = url('.complete')
const total = inventory.reduce((n,f)=>n+f.bytes,0)
async function fill(cache, list, target, firstInstall=false) {
 let done = 0
 for(const file of list) {
  const key=url(file.path)
  if(!await cache.match(key)) {
   // Reuse a fresh HTTP cache entry on first install. New releases
   // revalidate mutable names and reuse content-addressed Vite assets.
   const mode=firstInstall?'default':file.path.startsWith('assets/')?'force-cache':'reload'
   const response=await fetch(key,{cache:mode})
   if(!response.ok || response.redirected) throw Error('Could not fetch '+file.path)
   await cache.put(key,response)
  }
  done+=file.bytes
  target?.postMessage({kind:'progress',done,total})
 }
 if(list===inventory) await cache.put(complete,new Response(version))
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const names=(await caches.keys()).filter(k=>k.startsWith(prefix) && k!==name)
 const keepFull=await Promise.all(names.map(async key=>!!await (await caches.open(key)).match(complete)))
 await fill(await caches.open(name),keepFull.includes(true)?inventory:shell,null,names.length===0)
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const old of await caches.keys()) if(old.startsWith(prefix)&&old!==name) await caches.delete(old)
 await self.clients.claim()
})()))
self.addEventListener('message',e=>{
 if(e.data==='activate') e.waitUntil(self.skipWaiting())
 if(e.data==='download'||e.data==='status') e.waitUntil((async()=>{
  try {
   const cache=await caches.open(name)
   if(e.data==='download') await fill(cache,inventory,e.source)
   const ready=!!await cache.match(complete)
   e.source.postMessage({kind:'status',ready,total,version})
  } catch { e.source.postMessage({kind:'failed'}) }
 })())
})
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET') return
 const location=new URL(event.request.url)
 location.search=''
 const key=location.href===base?url('index.html'):location.href
 if(!known.has(key)) return
 event.respondWith((async()=>{
  const cache=await caches.open(name)
  const hit=await cache.match(key)
  if(hit) return hit
  const result=await fetch(event.request)
  if(result.ok && !result.redirected) {
   try{await cache.put(key,result.clone())}catch{}
  }
  return result
 })())
})
