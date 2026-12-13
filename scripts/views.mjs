import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
const base=process.argv[2]||'http://localhost:4187/ZXC-Drowned-Heaven/'
const dir=process.argv[3]||'.local'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch(process.platform==='win32'?{channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}:{args:['--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({viewport:{width:1080,height:550},hasTouch:true})
page.on('pageerror',e=>console.error(e));page.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.text().slice(-1100))})
await page.goto(base+'?inspect')
await page.waitForSelector('#enter:enabled',{timeout:20000})
const snap=async(name)=>page.screenshot({path:dir+'/'+name+'.jpg',quality:92,animations:'disabled'})
await page.waitForTimeout(500)
await snap('title')
await page.locator('#enter').click()
await page.keyboard.press('h')
await page.waitForTimeout(800)
for(const [name,position,look] of [
 ['sanctuary'],['cathedral',[0,4,-35],[0,9,-59]],['forest',[39,2,-16],[42,5,-25]],
 ['abyss',[36,-39,-51],[44,-35,-62]],['surface',[0,39,12],[0,45,-10]],['approach',[0,5,-6],[0,5,-25]],
 ['portrait',[0,4,14],[0,6,-3]]
]){
 if(name==='portrait')await page.setViewportSize({width:414,height:896})
 if(position)await page.evaluate(([p,l])=>{const{pilot,camera}=window.dive;camera.position.fromArray(p);camera.lookAt(...l);pilot.sync()},[position,look])
 await page.waitForFunction(()=>window.dive.world.chunks>0)
 await page.evaluate(async()=>{for(let i=0;i<5;i++)await new Promise(requestAnimationFrame)})
 await page.evaluate(async()=>{const {camera}=window.dive;if(camera.position.y>31||camera.position.y< -10||camera.position.x>28)await new Promise(r=>setTimeout(r,1400))})
 await snap(name)
 console.log(name,await page.evaluate(()=>{const r=dive.report();return [r.drawCalls,r.triangles,r.estimatedResourceMiB,r.currentFPS,r.level,r.chunks]}))
}
}finally{await browser.close()}
