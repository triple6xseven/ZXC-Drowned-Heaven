import { CatmullRomCurve3, CubicBezierCurve3, MathUtils, Vector3 } from 'three'

type Point = [number, number, number]
function shot(p: Point, focus: Point, links: number[], close = false) {
  const pos = new Vector3(...p)
  const target = new Vector3(...focus)
  return { pos, target, links, close, axis: target.clone().sub(pos).normalize() }
}

// The nave, the broken transept, the breach and the blue hole have narrow
// passages. Each edge represents a known opening, traversable in either direction.
const shots = [
  shot([0,4,14],   [0,6,-3],    [1,13]),           // 0 sanctuary
  shot([-1,3,1],   [1,6,-24],   [0,2,17], true),
  shot([1,4,-17],  [0,9,-35],   [1,3]),
  shot([-1,3,-32], [1,7,-54],   [2,4,6], true),    // 3 nave
  shot([1,5,-43],  [0,10,-60],  [3,5,18]),
  shot([-1,6,-52], [1,10,-60],  [4,19], true),
  shot([21,5,-32], [40,5,-23],  [3,7]),
  shot([37,8,-20], [43,6,-27],  [6,8,17], true),   // 7 forest
  shot([41,8,-27], [38,3,-22],  [7,9]),
  shot([40,5,-42], [40,-10,-61],[8,10,18]),
  shot([38,-12,-59],[41,-30,-70],[9,11,12,19]),    // 10 descent
  shot([45,-38,-69],[36,-40,-60],[10,12], true),
  shot([32,-46,-63],[44,-33,-70],[10,11]),
  shot([0,17,11],  [0,7,-9],    [0,14], true),     // 13 ascent
  shot([0,35,10],  [0,32,-22],  [13,15,16]),
  shot([0,40,-9],  [-23,36,-8], [14,16], true),
  shot([-19,47,-2],[2,34,8],    [14,15]),
  shot([18,9,2],   [33,7,-23],  [1,7]),
  shot([20,3,-43], [39,5,-28],  [4,9], true),
  shot([20,3,-54], [38,-3,-63], [5,10]),
]

export type Hero = { name: string; position: Vector3; radius: number }
export type Constrain = (position: Vector3) => void
const { clamp, smoothstep } = MathUtils

// Assign one unit of cost per shot. A descent always chooses the shortest
// sequence of actual passages, even if a closer point lies across a solid wall.
const depthCost = shots.map((_, i) => (i === 11 || i === 12) ? 0 : Infinity)
for (let n = 0; n < shots.length; n++) {
  for (const [i, s] of shots.entries()) {
    for (const j of s.links) depthCost[i] = Math.min(depthCost[i], depthCost[j] + 1)
  }
}

export class Director {
  readonly visits = new Uint16Array(shots.length)
  readonly eye = new Vector3()
  readonly focus = new Vector3()
  private curve = new CubicBezierCurve3()
  private heading = new Vector3()
  private probe = new Vector3()
  private target = new Vector3()
  private last = -1
  private next = 0
  private hold = 0
  private span = 0
  private travel = 0
  private hero?: Hero

  constructor(private heroes: Hero[], private constrain: Constrain) {}

  visible(a: Vector3, b: Vector3) {
    for (let i = 1; i < 6; i++) {
      this.target.lerpVectors(a, b, i / 6)
      this.constrain(this.probe.copy(this.target))
      if (this.probe.distanceToSquared(this.target) > .25) return false
    }
    return true
  }

  private subject(from: Vector3, axis: Vector3) {
    let pick: Hero | undefined
    let best = .35
    for (const hero of this.heroes) {
      const offset = this.target.subVectors(hero.position, from)
      const distance = offset.length()
      if (distance < hero.radius * 1.4 || distance > 36) continue
      const score = axis.dot(offset) / distance + Math.min(.25, hero.radius / distance)
      if (score > best && this.visible(from, hero.position)) {
        best = score
        pick = hero
      }
    }
    return pick
  }

  start(from: Vector3, heading: Vector3, mode: string) {
    this.last = -1
    this.heading.copy(heading)
    this.eye.copy(from)
    this.hold = 0
    let best = Infinity
    for (const [i, s] of shots.entries()) {
      const distance = from.distanceTo(s.pos)
      if (distance >= best) continue
      const cost = distance + (this.visible(from, s.pos) ? 0 : 20)
      if (cost < best) {
        this.next = i
        best = cost
      }
    }
    if (best < 2) this.choose(mode)
    this.plan(mode)
  }

  private choose(mode: string) {
    const source = shots[this.next]
    let chosen = source.links[0]
    let best = -Infinity
    for (const i of source.links) {
      const node = shots[i]
      let score = Math.random() * 1.7 + 4 / (1 + this.visits[i])
      if (i === this.last) score -= 4
      if (node.close !== source.close) score += .5
      if (this.visible(node.pos, node.target)) score += .6
      if (this.subject(node.pos, node.axis)) score += .7
      if (mode === 'Abyss') {
        // Alternate the deep overlooks, without leaving the trench.
        score -= 20 * depthCost[i]
      }
      if (score > best) {
        chosen = i
        best = score
      }
    }
    this.last = this.next
    this.next = chosen
  }

  private plan(mode: string) {
    const to = shots[this.next]
    const { v0, v1, v2, v3 } = this.curve
    v0.copy(this.eye)
    v3.copy(to.pos)
    const length = v0.distanceTo(v3)
    const chord = this.probe.subVectors(v3, v0).normalize()
    // Limit the cross-track deflection to preserve clearance at the portals.
    this.heading.lerp(chord, .67).normalize()
    v1.copy(v0).addScaledVector(this.heading, Math.min(7, length * .35))
    v2.lerpVectors(v0, v3, .71)
    const bend = mode === 'Endless Drift' ? .5 : 1.15
    v2.x -= chord.z * bend
    v2.z += chord.x * bend
    for (const p of [v1, v2]) this.constrain(p)
    this.heading.subVectors(v3, v2).normalize()
    const speed = mode === 'Endless Drift' ? 1.45 : mode === 'Abyss' ? 5 : 3.2
    this.span = Math.max(2, length / speed)
    this.travel = 0
    this.hero = mode === 'Abyss' ? undefined : this.subject(v3, to.axis)
  }

  update(dt: number, mode: string) {
    if (this.hold > 0) {
      this.hold = Math.max(0, this.hold - dt)
      if (this.hold === 0) {
        this.choose(mode)
        this.plan(mode)
      }
    }
    const node = shots[this.next]
    if (this.hold === 0) {
      this.travel = Math.min(1, this.travel + dt / this.span)
      const t = this.travel
      const ease = mode === 'Endless Drift' ? 0 : .38
      this.curve.getPoint(t + ease * (smoothstep(t, 0, 1) - t), this.eye)
      if (t >= 1) {
        this.visits[this.next]++
        const pause = mode === 'Endless Drift' ? false :
          mode === 'Abyss' ? depthCost[this.next] === 0 :
          Math.random() < .32 || this.next === 5 || this.next === 11
        this.hold = pause ? 2 + Math.random() * 2.5 : .001
      }
    }

    this.focus.copy(node.pos).lerp(node.target, smoothstep(this.travel, .08, .83))
    if (this.hero && this.hero.position.distanceToSquared(this.eye) < 1100) {
      this.focus.lerp(this.hero.position, .88 * smoothstep(this.travel, .38, 1))
    }
  }
}

// One closed minute with a seeded camera rail. Both camera and optical axis
// are functions of time, independent of simulation step count and quality.
export const routeSeed = 0x5a5843
const order = [0,1,2,3,4,5,19,10,11,12,10,9,8,7,17,1,0,13,14,15,16,14,13]
let seed = routeSeed
const jitter = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296 - .5) * .28
const rail = new CatmullRomCurve3(order.map((i, k) =>
  k === 0 ? shots[i].pos : shots[i].pos.clone().add(new Vector3(jitter(), jitter(), jitter()))
), true)
const angles = order.map(i => {
  const { x, y, z } = shots[i].axis
  return { yaw: Math.atan2(-x, -z), pitch: Math.asin(clamp(y, -1, 1)) }
})
export function benchmarkPose(seconds: number, position: Vector3, axis: Vector3) {
  const t = (seconds % 60) / 60
  rail.getPoint(t, position)
  const sample = t * order.length
  const i = Math.floor(sample)
  const from = angles[i], to = angles[(i + 1) % angles.length]
  // Interpolate azimuth about the horizon. Spherical interpolation between
  // opposite views can otherwise produce a rapid roll at the zenith.
  const blend = smoothstep(sample - i, 0, 1)
  const delta = to.yaw - from.yaw
  const yaw = from.yaw + Math.atan2(Math.sin(delta), Math.cos(delta)) * blend
  const pitch = from.pitch + (to.pitch - from.pitch) * blend
  axis.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))
}
