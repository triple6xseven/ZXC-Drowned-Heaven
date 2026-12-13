export function offline(save:()=>void){
 const button=document.querySelector<HTMLButtonElement>('#download')!
 const info=document.getElementById('offline')!
 const update=document.getElementById('upgrade')!
 const progress=document.querySelector<HTMLProgressElement>('#progress')!
 const sw=navigator.serviceWorker
 if(!sw || !import.meta.env.PROD) {
   info.textContent='Offline access requires the HTTPS production build.'
   return
 }
 let controlled=!!sw.controller
 sw.addEventListener('controllerchange',()=>{
   if(controlled){save();location.reload()}
   controlled=true
 })
 sw.addEventListener('message',e=>{
   const data=e.data
   if(data.kind==='progress'){
     progress.hidden=false;progress.value=data.done/data.total
     info.textContent='Saving world · '+Math.floor(progress.value*100)+'%'
   }else if(data.kind==='failed'){
     progress.hidden=true; button.disabled=false
     info.textContent='Check your connection and free space, then retry.'
   }else if(data.kind==='status'){
     progress.hidden=true;button.disabled=data.ready
     info.textContent=(data.ready?'Ready offline':'World size')+' · '+(data.total/1e6).toFixed(2)+' MB · '+data.version.slice(0,6)
   }
 })
 const scope=import.meta.env.BASE_URL
 sw.register(scope+'sw.js',{scope,updateViaCache:'none'}).then(reg=>{
   const offer=()=>{
     if(!reg.waiting||!sw.controller)return
     update.hidden=false
     update.onclick=()=>{save();reg.waiting?.postMessage('activate')}
   }
   offer()
   reg.onupdatefound=()=>{
    const installing=reg.installing
    installing?.addEventListener('statechange',()=>{if(installing.state==='installed')setTimeout(offer,50)})
   }
   const check=()=>{if(!document.hidden && navigator.onLine) reg.update().catch(()=>{})}
   setInterval(check,900000)
   document.addEventListener('visibilitychange',check)
   return sw.ready
 }).then(reg=>{
   reg.active?.postMessage('status')
   button.onclick=()=>{button.disabled=true;reg.active?.postMessage('download')}
 }).catch(()=>{info.textContent='Offline storage unavailable in this browser session.'})
}
