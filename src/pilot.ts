import { MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { Input } from './pilot/input'
import { benchmarkPose, Director, type Constrain, type Hero } from './pilot/route'

export const modes = [
  'Free Dive', 'Lucid Dream', 'Sanctuary', 'Creature Companion',
  'Abyss', 'Endless Drift', 'Photo Mode',
]

const { clamp, degToRad } = MathUtils
const pitchLimit = Math.PI / 2 - .01
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const key = 'zxc.pilot'

export class Pilot {
  mode = modes[0]
  comfort = false
  private input: Input
  private director: Director
  private velocity = new Vector3()
  private forward = new Vector3()
  private offset = new Vector3()
  private goal = new Vector3()
  private axis = new Vector3()
  private focus = new Vector3()
  private anchor = new Vector3()
  private companion?: Hero
  private heading = new Vector3()
  private previous = new Vector3()
  private phase = 0
  private yaw = 0
  private pitch = 0
  private wantedYaw = 0
  private wantedPitch = 0
  private bookmarked?: { position: Vector3; yaw: number; pitch: number }

  constructor(
    private canvas: HTMLCanvasElement,
    private camera: PerspectiveCamera,
    private constrain: Constrain,
    private heroes: Hero[],
    private onPulse: (origin: Vector3, direction: Vector3) => void,
    private onMode: (name: string) => void,
  ) {
    this.input = new Input(canvas, () => {
      if (this.mode !== 'Free Dive' && this.mode !== 'Photo Mode') {
        this.companion = undefined
        this.enter('Free Dive', true)
      }
    }, this.tap)
    this.director = new Director(heroes, constrain)
    this.restore()
  }

  get sensitivity() { return this.input.sensitivity }
  set sensitivity(value: number) { this.input.sensitivity = clamp(value, .3, 2) }
  get joystick() { return this.input.joystick }
  set joystick(value: boolean) { this.input.joystick = value }
  get visible() { return this.input.visible }
  set visible(value: boolean) { this.input.visible = value }
  get enabled() { return this.input.enabled }
  set enabled(value: boolean) {
    this.input.enabled = value
    if (!value) this.velocity.setScalar(0)
  }
  gyro(enabled: boolean) { return this.input.gyro(enabled) }

  private tap = (x: number, y: number, hold: boolean) => {
    if (this.mode === 'Photo Mode' || !this.enabled || this.bookmarked) return
    const rect = this.canvas.getBoundingClientRect()
    this.camera.updateMatrixWorld()
    const eye = this.camera.position
    const ray = this.axis.set(
      (x - rect.left) / rect.width * 2 - 1,
      1 - (y - rect.top) / rect.height * 2,
      .5,
    ).unproject(this.camera).sub(eye).normalize()
    if (!hold) {
      // Narrow hit spheres to avoid selecting open water near long fins.
      let nearest = 45
      let hero: Hero | undefined
      for (const h of this.heroes) {
        const to = this.offset.subVectors(h.position, eye)
        const along = to.dot(ray)
        const radius = Math.max(.45, h.radius * .63)
        if (along <= .1 || along >= nearest) continue
        if (to.lengthSq() - along * along < radius * radius && this.director.visible(eye, h.position)) {
          hero = h
          nearest = along
        }
      }
      if (hero) {
        this.follow(hero)
        return
      }
    }
    this.onPulse(eye, ray)
  }

  private follow(hero: Hero) {
    this.companion = hero
    this.previous.copy(hero.position)
    this.heading.subVectors(hero.position, this.camera.position).setY(0).normalize()
    if (this.heading.lengthSq() < .001) this.heading.set(0, 0, -1)
    this.enter('Creature Companion')
  }

  private enter(mode: string, manual = false) {
    this.phase = 0
    this.velocity.setScalar(0)
    if (!manual) this.input.clear()
    this.wantedYaw = this.yaw
    this.wantedPitch = this.pitch
    if (this.mode !== mode) {
      this.mode = mode
      this.onMode(mode)
    }
  }

  setMode(mode: string) {
    if (!modes.includes(mode)) return
    const eye = this.camera.position
    this.camera.getWorldDirection(this.forward)
    if (mode === 'Creature Companion') {
      let best = Infinity
      let hero: Hero | undefined
      for (const h of this.heroes) {
        this.offset.subVectors(h.position, eye)
        const size = this.offset.length()
        const distance = size - Math.min(7, h.radius) - this.offset.normalize().dot(this.forward) * 5
        if (distance < best) {
          hero = h
          best = distance
        }
      }
      if (hero) this.follow(hero)
      else this.enter('Free Dive')
      return
    }
    this.companion = undefined
    if (mode === 'Sanctuary') {
      this.anchor.copy(eye)
      this.focus.copy(eye).addScaledVector(this.forward, 20)
    } else if (mode !== 'Free Dive' && mode !== 'Photo Mode') {
      this.director.start(eye, this.forward, mode)
    }
    this.enter(mode)
  }

  private swim(dt: number) {
    const { turn, swim, fast } = this.input
    this.wantedYaw += turn.x
    this.wantedPitch = clamp(this.wantedPitch + turn.y, -pitchLimit, pitchLimit)
    const rate = this.comfort ? 1.55 : 5
    const blend = 1 - Math.exp(-dt * (this.comfort ? 14 : 23))
    this.yaw += clamp((this.wantedYaw - this.yaw) * blend, -rate * dt, rate * dt)
    this.pitch += clamp((this.wantedPitch - this.pitch) * blend, -rate * dt, rate * dt)
    // Keep a rapid gesture from queuing a long turn after release.
    this.wantedYaw = this.yaw + clamp(this.wantedYaw - this.yaw, -.26, .26)
    this.wantedPitch = this.pitch + clamp(this.wantedPitch - this.pitch, -.26, .26)
    this.rotate()
    const motion = this.offset.set(swim.x, 0, swim.z).applyQuaternion(this.camera.quaternion)
    motion.y += swim.y
    motion.clampLength(0, 1).multiplyScalar((this.comfort ? 3.2 : 5) * (fast ? 1.8 : 1))
    this.velocity.lerp(motion, 1 - Math.exp(-dt * (this.comfort ? 6 : 9)))
    this.camera.position.addScaledVector(this.velocity, dt)
    this.constrain(this.camera.position)
  }

  private aim(direction: Vector3, dt: number) {
    if (direction.lengthSq() < .01) return
    const { x, y, z } = direction
    const yaw = Math.atan2(-x, -z)
    const pitch = Math.atan2(y, Math.hypot(x, z))
    const speed = this.comfort ? .42 : .76
    const ease = 1 - Math.exp(-dt * 2.1)
    this.yaw += clamp(wrap(yaw - this.yaw) * ease, -dt * speed, dt * speed)
    this.pitch += clamp((pitch - this.pitch) * ease, -dt * speed, dt * speed)
    this.rotate()
  }

  private travel(dt: number, goal: Vector3, speed: number) {
    // All directors use the same inertial, collision-constrained camera.
    this.offset.subVectors(goal, this.camera.position).multiplyScalar(3.2).clampLength(0, speed)
    // Pass over or under a nearby swimmer before its body fills the lens.
    // The correction acts on desired velocity, never directly on the camera.
    if (this.mode !== 'Sanctuary') {
      for (const h of this.heroes) {
        const d2 = h.position.distanceToSquared(this.camera.position)
        const clearance = 1.5 * h.radius + .9
        if (d2 > clearance * clearance) continue
        const rise = this.camera.position.y >= h.position.y ? 1 : -1
        const force = 1 - MathUtils.smoothstep(Math.sqrt(d2), .25 * clearance, clearance)
        this.offset.y += rise * speed * force
      }
      this.offset.clampLength(0, speed)
    }
    this.velocity.lerp(this.offset, 1 - Math.exp(-dt * 5))
    this.camera.position.addScaledVector(this.velocity, dt)
    this.constrain(this.camera.position)
  }

  private escort(hero: Hero, dt: number) {
    this.offset.subVectors(hero.position, this.previous).setY(0)
    this.previous.copy(hero.position)
    if (this.offset.lengthSq() > .000001) {
      this.heading.lerp(this.offset.normalize(), 1 - Math.exp(-dt * .9)).normalize()
    }
    const { x, z } = this.heading
    const side = this.offset.set(-z, 0, x)
    const halfAngle = degToRad(this.camera.fov * .5)
    const distance = Math.max(4, hero.radius * 1.28 / Math.sin(halfAngle) /
      Math.max(.65, Math.min(this.camera.aspect, 1)))
    this.goal.copy(hero.position).addScaledVector(side, distance * .84)
      .addScaledVector(this.heading, -distance * .55)
    this.goal.y += distance * (.12 + .085 * Math.sin(this.phase * .29))
    this.travel(dt, this.goal, this.comfort ? 4 : 7)
    this.axis.subVectors(hero.position, this.camera.position)
    this.aim(this.axis, dt)
  }

  update(dt: number, _time: number) {
    if (!this.enabled || this.bookmarked) return
    dt = clamp(dt, 0, .08)
    this.phase += dt
    this.input.sample(dt)
    if (this.mode === 'Free Dive' || this.mode === 'Photo Mode') {
      this.swim(dt)
    } else if (this.companion) {
      this.escort(this.companion, dt)
    } else if (this.mode === 'Sanctuary') {
      const t = this.phase * .16
      const scale = this.comfort ? .2 : 1
      this.goal.set(1.7 * Math.sin(t), .29 * Math.sin(t * .81), 1.2 * (Math.cos(t) - 1))
        .multiplyScalar(scale).add(this.anchor)
      this.travel(dt, this.goal, .45)
      this.aim(this.axis.subVectors(this.focus, this.camera.position), dt)
    } else {
      this.director.update(dt * (this.comfort ? .64 : 1), this.mode)
      this.travel(dt, this.director.eye, this.comfort ? 5 : 8)
      this.aim(this.axis.subVectors(this.director.focus, this.camera.position), dt)
    }
    this.input.turn.setScalar(0)
  }

  benchmark(seconds: number) {
    if (!this.bookmarked) {
      this.bookmarked = { position: this.camera.position.clone(), yaw: this.yaw, pitch: this.pitch }
      this.input.clear()
    }
    benchmarkPose(seconds, this.camera.position, this.axis)
    this.constrain(this.camera.position)
    this.yaw = Math.atan2(-this.axis.x, -this.axis.z)
    this.pitch = Math.asin(clamp(this.axis.y, -1, 1))
    this.rotate()
  }

  finishBenchmark() {
    if (!this.bookmarked) return
    const { position, yaw, pitch } = this.bookmarked
    this.camera.position.copy(position)
    this.yaw = this.wantedYaw = yaw
    this.pitch = this.wantedPitch = pitch
    this.bookmarked = undefined
    this.velocity.setScalar(0)
    this.input.clear()
    this.rotate()
  }

  private rotate() {
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ')
  }

  sync() {
    this.camera.getWorldDirection(this.forward)
    this.yaw = this.wantedYaw = Math.atan2(-this.forward.x, -this.forward.z)
    this.pitch = this.wantedPitch = Math.asin(clamp(this.forward.y, -1, 1))
    this.velocity.setScalar(0)
    this.rotate()
  }

  reset() {
    this.finishBenchmark()
    this.camera.position.set(0, 4, 14)
    this.pitch = this.wantedPitch = .094
    this.yaw = this.wantedYaw = 0
    this.rotate()
    this.setMode('Free Dive')
  }

  private restore() {
    try {
      const state = JSON.parse(localStorage.getItem(key) || 'null')
      if (Array.isArray(state?.pose) && state.pose.length === 5 && state.pose.every(Number.isFinite)) {
        const [x, y, z, yaw, pitch] = state.pose
        this.camera.position.set(x, y, z)
        this.constrain(this.camera.position)
        this.yaw = this.wantedYaw = wrap(yaw)
        this.pitch = this.wantedPitch = clamp(pitch, -pitchLimit, pitchLimit)
        this.rotate()
        if (Array.isArray(state.visits)) {
          this.director.visits.set(state.visits.slice(0, this.director.visits.length))
        }
        return
      }
    } catch { /* Storage can be disabled or contain an older format. */ }
    this.reset()
  }

  save() {
    if (this.bookmarked) return
    try {
      localStorage.setItem(key, JSON.stringify({
        pose: [...this.camera.position.toArray(), wrap(this.yaw), this.pitch],
        visits: Array.from(this.director.visits),
      }))
    } catch { /* Explore freely without persistent storage. */ }
  }

  dispose() {
    this.save()
    this.input.dispose()
  }
}
