import { Euler, MathUtils, Quaternion, Vector2, Vector3 } from 'three'
import './controls.css'

type Pointer = {
  id: number
  sx: number
  sy: number
  x: number
  y: number
  moved: boolean
  elapsed: number
  fired: boolean
}

const keys = new Set([
  'KeyW','KeyS','KeyA','KeyD','KeyE','KeyQ','KeyC','Space',
  'ArrowLeft','ArrowRight','ArrowUp','ArrowDown','ShiftLeft','ShiftRight',
])
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const { degToRad } = MathUtils

/** Pointer capture keeps a thumb in its original role across the screen. */
export class Input {
  readonly swim = new Vector3()
  readonly turn = new Vector2()
  fast = false
  sensitivity = 1
  private active = false
  private show = true
  private pressed = new Set<string>()
  private lift = new Map<number, number>()
  private stick = new Vector2()
  private move?: Pointer
  private look?: Pointer
  private helm = document.createElement('div')
  private pad = document.createElement('div')
  private controller = new AbortController()

  constructor(
    private canvas: HTMLCanvasElement,
    private manual: () => void,
    private tap: (x: number, y: number, hold: boolean) => void,
  ) {
    this.helm.className = 'dive-helm'
    this.helm.hidden = true
    this.pad.className = 'dive-pad'
    this.pad.hidden = true
    const depth = document.createElement('div')
    depth.className = 'dive-depth'
    this.helm.append(this.pad, depth)
    document.body.append(this.helm)
    const options = { signal: this.controller.signal }
    for (const sign of [1, -1]) {
      const button = document.createElement('button')
      button.type = 'button'
      button.setAttribute('aria-label', sign > 0 ? 'Ascend' : 'Descend')
      button.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
        stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" aria-hidden="true">
        <path d="M5 ${12+3*sign}L12 ${12-4*sign}L19 ${12+3*sign}"/></svg>`
      button.addEventListener('pointerdown', e => {
        if (!this.active || e.button !== 0) return
        e.preventDefault()
        this.manual()
        this.lift.set(e.pointerId, sign)
        button.setPointerCapture(e.pointerId)
      }, options)
      const release = (e: PointerEvent) => this.lift.delete(e.pointerId)
      button.addEventListener('pointerup', release, options)
      button.addEventListener('lostpointercapture', release, options)
      button.addEventListener('pointercancel', release, options)
      button.addEventListener('contextmenu', e => e.preventDefault(), options)
      depth.append(button)
    }
    canvas.addEventListener('pointerdown', this.down, options)
    canvas.addEventListener('pointermove', this.drag, options)
    canvas.addEventListener('pointerup', this.release, options)
    canvas.addEventListener('pointercancel', this.release, options)
    canvas.addEventListener('lostpointercapture', this.release, options)
    canvas.addEventListener('contextmenu', e => e.preventDefault(), options)
    window.addEventListener('keydown', this.key, options)
    window.addEventListener('keyup', e => this.pressed.delete(e.code), options)
    window.addEventListener('blur', this.clear, options)
    window.addEventListener('orientationchange', this.clear, options)
    document.addEventListener('visibilitychange', this.clear, options)
  }

  get enabled() { return this.active }
  set enabled(v: boolean) {
    if (v !== this.active) this.clear()
    this.active = v
    this.helm.hidden = !v || !this.show
  }
  get visible() { return this.show }
  set visible(v: boolean) {
    this.show = v
    this.helm.hidden = !this.active || !v
    if (!v) this.lift.clear()
  }
  get joystick() { return !this.pad.hidden }
  set joystick(v: boolean) { this.pad.hidden = !v }

  private key = (e: KeyboardEvent) => {
    if (!this.active || e.metaKey || e.ctrlKey || e.altKey || !keys.has(e.code)) return
    if (e.target instanceof Element && e.target.closest('input,textarea,select,[contenteditable=true]')) return
    if (e.code === 'Space' && e.target instanceof HTMLButtonElement) return
    e.preventDefault()
    if (e.repeat) return
    if (!e.code.startsWith('Shift')) this.manual()
    this.pressed.add(e.code)
  }

  private down = (e: PointerEvent) => {
    if (!this.active || e.button !== 0) return
    const rect = this.canvas.getBoundingClientRect()
    const swim = e.pointerType === 'touch' && e.clientX - rect.x < rect.width * .36
    if (swim ? this.move : this.look) return
    const pointer = {
      id: e.pointerId, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY,
      moved: false, elapsed: 0, fired: false,
    }
    if (swim) this.move = pointer
    else this.look = pointer
    this.canvas.setPointerCapture(e.pointerId)
  }

  private drag = (e: PointerEvent) => {
    const p = this.move?.id === e.pointerId ? this.move : this.look
    if (!p || p.id !== e.pointerId) return
    if (!p.moved) {
      if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < (e.pointerType === 'touch' ? 6 : 2)) return
      p.moved = true
      this.manual()
    }
    if (p === this.move) {
      this.stick.set(e.clientX - p.sx, e.clientY - p.sy).multiplyScalar(1 / 52).clampLength(0, 1)
      if (this.joystick && this.show) {
        this.pad.style.left = (p.sx - 49) + 'px'
        this.pad.style.top = (p.sy - 49) + 'px'
        this.pad.style.setProperty('--x', this.stick.x * 32 + 'px')
        this.pad.style.setProperty('--y', this.stick.y * 32 + 'px')
      }
    } else {
      const scale = this.sensitivity * (e.pointerType === 'touch' ?
        1.95 / Math.max(300, Math.min(innerWidth, innerHeight)) : .0037)
      this.turn.x -= (e.clientX - p.x) * scale
      this.turn.y -= (e.clientY - p.y) * scale
    }
    p.x = e.clientX
    p.y = e.clientY
  }

  private release = (e: PointerEvent) => {
    const p = this.move?.id === e.pointerId ? this.move : this.look
    if (!p || p.id !== e.pointerId) return
    if (p === this.move) {
      this.move = undefined
      this.stick.set(0, 0)
      this.pad.removeAttribute('style')
    } else this.look = undefined
    if (e.type === 'pointerup' && !p.moved && !p.fired) this.tap(p.x, p.y, false)
  }

  clear = () => {
    this.move = this.look = undefined
    this.stick.set(0, 0)
    this.swim.set(0, 0, 0)
    this.turn.set(0, 0)
    this.lift.clear()
    this.pressed.clear()
    this.pad.removeAttribute('style')
    this.lastOrientation = false
  }

  private hold(p: Pointer | undefined, dt: number) {
    if (!p || p.moved) return
    p.elapsed += dt
    if (p.elapsed > (p.fired ? 1.15 : .45)) {
      p.elapsed = 0
      p.fired = true
      this.tap(p.x, p.y, true)
    }
  }

  private held(code: string) { return this.pressed.has(code) ? 1 : 0 }

  sample(dt: number) {
    this.hold(this.move, dt)
    this.hold(this.look, dt)
    let up = this.held('KeyE') + this.held('Space') - this.held('KeyQ') - this.held('KeyC')
    if (this.lift.size) for (const y of this.lift.values()) up += y
    this.swim.set(
      this.stick.x + this.held('KeyD') - this.held('KeyA'),
      up,
      this.stick.y + this.held('KeyS') - this.held('KeyW'),
    ).clampLength(0, 1)
    this.fast = !!(this.held('ShiftLeft') || this.held('ShiftRight'))
    this.turn.x += (this.held('ArrowLeft') - this.held('ArrowRight')) * dt * 1.45 * this.sensitivity
    this.turn.y += (this.held('ArrowUp') - this.held('ArrowDown')) * dt * 1.15 * this.sensitivity
  }

  private rotation = new Quaternion()
  private angles = new Euler()
  private forward = new Vector3()
  private lastOrientation = false
  private previous = new Vector2()

  private steer = (event: DeviceOrientationEvent) => {
    const { alpha, beta, gamma } = event
    if (!this.active || beta == null || gamma == null) return
    // Use changes in the back normal of the display. Rolling the device from
    // portrait to landscape around that axis never rolls the horizon.
    this.angles.set(degToRad(beta), degToRad(alpha ?? 0), -degToRad(gamma), 'YXZ')
    this.rotation.setFromEuler(this.angles)
    this.forward.set(0, -1, 0).applyQuaternion(this.rotation)
    const yaw = Math.atan2(-this.forward.x, -this.forward.z)
    const pitch = Math.asin(MathUtils.clamp(this.forward.y, -1, 1))
    if (this.lastOrientation) {
      const dx = wrap(yaw - this.previous.x)
      const dy = pitch - this.previous.y
      // Ignore discontinuities from calibration and the azimuth singularity.
      if (Math.abs(dx) < .24 && Math.abs(dy) < .24) {
        if (Math.abs(pitch) < 1.45) this.turn.x += dx * this.sensitivity
        this.turn.y += dy * this.sensitivity
      }
    }
    this.previous.set(yaw, pitch)
    this.lastOrientation = true
  }

  private permissionGeneration = 0

  async gyro(enabled: boolean) {
    const request = ++this.permissionGeneration
    window.removeEventListener('deviceorientation', this.steer)
    this.lastOrientation = false
    if (!enabled) return false
    if (!window.isSecureContext || !window.DeviceOrientationEvent) return false
    const sensor = window.DeviceOrientationEvent as typeof DeviceOrientationEvent &
      { requestPermission?: () => Promise<string> }
    try {
      if (sensor.requestPermission && await sensor.requestPermission() !== 'granted') return false
      if (request !== this.permissionGeneration || this.controller.signal.aborted) return false
      window.addEventListener('deviceorientation', this.steer, { signal: this.controller.signal })
      return true
    } catch { return false }
  }

  dispose() {
    this.controller.abort()
    this.helm.remove()
  }
}
