import { chromium, webkit } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import sharp from 'sharp'

const base = new URL(process.argv[2] || 'http://localhost:4187/ZXC-Drowned-Heaven/')
const engine = process.argv[3] || 'chromium'
assert(['chromium', 'webkit'].includes(engine))
const isChrome = engine === 'chromium'
const browser = isChrome
  ? await chromium.launch(process.platform === 'win32'
    ? { channel: 'chromium', args: ['--enable-gpu', '--use-angle=d3d11'] }
    : { args: ['--enable-unsafe-swiftshader'] })
  : await webkit.launch()
const issues = []
const log = (...args) => console.log(engine, ...args)
const path = name => '.local/' + engine + '-' + name + '.png'
await mkdir('.local', {recursive:true})
const ctx = await browser.newContext({hasTouch:true, viewport:{width:414,height:896}})
const page = await ctx.newPage()
page.setDefaultTimeout(20000)
page.on('pageerror', e => issues.push(e.message))
page.on('console', m => { if (m.type() === 'error') issues.push(m.text()) })
page.on('response', r => {
  if (r.status() >= 400 || (/^https?:/.test(r.url()) && !r.url().startsWith(base.href))) {
    issues.push([r.status(),r.url()])
  }
})
async function enter() {
  await page.waitForSelector('#enter:enabled')
  assert.equal(await page.evaluate(() => dive.sound.state), 'locked')
  await page.locator('#enter').tap()
  await page.waitForSelector('#cover', {state:'hidden'})
  await page.waitForFunction(() => dive.report().triangles > 0 && dive.pilot.enabled)
  const audio = await page.evaluate(() => dive.sound.state)
  if (isChrome) assert.equal(audio,'running')
  log('Entered', {audio, resolution:await page.evaluate(() => dive.report().resolution)})
}
async function pixels(name) {
  const png = await page.screenshot({path:path(name)})
  const {channels} = await sharp(png).stats()
  assert(channels.some(c => c.stdev > 10), name + ' screenshot appears blank')
}
async function setMode(name) {
  await page.locator('#open').tap()
  await page.selectOption('#mode', name)
  await page.waitForFunction(n => dive.pilot.mode === n && dive.pilot.enabled, name)
}
try {
  log('Testing',base.href)
  await page.goto(new URL('?inspect',base).href)
  await enter()
  assert(await page.evaluate(() => dive.camera.aspect < 0.5))
  await pixels('portrait')
  await page.locator('#open').tap()
  await page.locator('summary',{hasText:'Rendering'}).click()
  await page.selectOption('#profile',{label:'Battery'})
  await page.selectOption('#preset',{label:'Golden Hour'})
  await page.locator('#close').tap()
  await page.waitForFunction(() => dive.report().profile === 'Battery')
  await page.setViewportSize({width:896,height:414})
  await page.waitForFunction(() => dive.camera.aspect > 2)
  const cdp = isChrome ? await ctx.newCDPSession(page) : null
  if (cdp) {
    for (const [type,x,y] of [['touchStart',70,330],['touchMove',70,230],['touchEnd']]) {
      await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x ? [{x,y,id:0}] : []})
      if (type === 'touchMove') await page.waitForFunction(() => dive.camera.position.z < 13.9)
    }
  }
  const z = await page.evaluate(() => dive.camera.position.z)
  await page.keyboard.down('w')
  await page.waitForFunction(start => dive.camera.position.z < start - .4,z)
  await page.keyboard.up('w')
  const yaw = await page.evaluate(() => dive.camera.rotation.y)
  await page.mouse.move(640,161)
  await page.mouse.down()
  await page.mouse.move(750,170,{steps:5})
  await page.mouse.up()
  await page.waitForFunction(y => Math.abs(dive.camera.rotation.y - y) > .05,yaw)
  await page.touchscreen.tap(755,340)
  await page.waitForFunction(() => dive.uniforms.uPulse.value.w >= 0)
  log('Camera, touch pulse, quality and orientation passed', {touchDrag:!!cdp})
  await setMode('Lucid Dream')
  await page.keyboard.press('a')
  await page.waitForFunction(() => dive.pilot.mode === 'Free Dive')
  await setMode('Photo Mode')
  await page.waitForSelector('#open',{state:'hidden'})
  await page.keyboard.press('h')
  await page.locator('#open').tap()
  await pixels('settings')
  await page.locator('summary',{hasText:'Offline world'}).click()
  const sw = await page.evaluate(() => !!navigator.serviceWorker)
  if (sw) {
    await page.locator('#download:enabled').click()
    await page.waitForFunction(() => document.getElementById('offline').textContent.includes('Ready offline'))
    const worker = await page.evaluate(() => navigator.serviceWorker.controller?.scriptURL)
    assert.equal(worker,new URL('sw.js',base).href)
    log('Full download',worker)
  } else {
    assert(!isChrome, 'Expected service worker in Chromium')
    log('Service worker unsupported in this browser')
  }
  await page.locator('#close').click()
  // Headless tabs stay foregrounded even after CDP freeze, so exercise the
  // visibility handler explicitly and verify the actual simulation and sound.
  const paused = await page.evaluate(async () => {
    Object.defineProperty(document,'hidden',{value:true,configurable:true})
    document.dispatchEvent(new Event('visibilitychange'))
    const before = dive.time
    await new Promise(resolve=>setTimeout(resolve,450))
    const result = {before,after:dive.time,audio:dive.sound.state}
    delete document.hidden
    document.dispatchEvent(new Event('visibilitychange'))
    return result
  })
  assert.equal(paused.before,paused.after)
  if (isChrome) assert.equal(paused.audio,'suspended')
  await page.waitForFunction(t => dive.time > t+.1,paused.after)
  if (isChrome) await page.waitForFunction(() => dive.sound.state === 'running')
  log('Simulated visibility pause and resume',paused)
  if (await page.evaluate(() => !!dive.gl.getContext().getExtension('WEBGL_lose_context'))) {
    await page.evaluate(() => dive.gl.forceContextLoss())
    await page.waitForFunction(() => dive.report().contextLosses === 1,null,{polling:100})
    const t = await page.evaluate(() => dive.time)
    await page.waitForTimeout(300)
    await page.evaluate(() => dive.gl.forceContextRestore())
    await page.waitForFunction(t => document.getElementById('error').hidden && dive.report().triangles > 0 && dive.time > t+.25,t)
    await pixels('restored')
    log('Restored WebGL context',await page.evaluate(() => dive.report().drawCalls))
  } else {
    assert(!isChrome,'Expected WEBGL_lose_context in Chromium')
    log('Context loss extension unsupported in this browser')
  }
  const saved = await page.evaluate(() => {
    dive.save()
    return {pose:dive.camera.position.toArray(),visited:JSON.parse(localStorage.getItem('zxc.settings')).visited}
  })
  if (sw) await ctx.setOffline(true)
  await page.reload({waitUntil:'domcontentloaded'})
  await enter()
  const state = await page.evaluate(() => ({
    pose:dive.camera.position.toArray(),preset:document.getElementById('preset').value,
    profile:dive.report().profile,visited:JSON.parse(localStorage.getItem('zxc.settings')).visited
  }))
  assert.equal(state.preset,'1')
  assert.equal(state.profile,'Battery')
  assert.deepEqual(state.visited,saved.visited)
  state.pose.forEach((value,i) => assert(Math.abs(value-saved.pose[i]) < .2))
  if (sw) await page.waitForFunction(() => !!dive.scene.getObjectByName('Winged guardian'))
  await pixels('reload')
  log(sw ? 'Offline reload with GLB' : 'Online reload', state)
  assert.equal(issues.length,0)
  log('PASS')
} catch(error) {
  console.error('Browser errors',issues.length,issues.slice(0,3))
  await page.screenshot({path:path('failure'),timeout:3000}).catch(()=>{})
  throw error
} finally {
  await browser.close()
}
