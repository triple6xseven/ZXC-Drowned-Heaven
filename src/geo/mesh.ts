import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three'

export type Finish = 'stone' | 'rock' | 'gold' | 'leaf' | 'sand' | 'light'
export type Point = [number, number, number]
export type Tint = number | Color
export type Block = { x: number; y: number; z: number; r: number }
export const { PI, sin, cos, abs, sqrt, min, max, pow, hypot } = Math
export const TAU = PI * 2
export const range = (n: number) => Array.from({ length: n }, (_, i) => i)
export const ease = (n: number) => {
  n = max(0, min(1, n))
  return n * n * (3 - 2 * n)
}

const colors = new Map<number, Color>()
export function rgb(t: Tint) {
  if (typeof t !== 'number') return t
  if (!colors.has(t)) colors.set(t, new Color(t))
  return colors.get(t)!
}
export function shade(t: Tint, value: number) {
  return rgb(t).clone().multiplyScalar(value)
}

// Each district uses one independent stream. Loading order never affects layout.
export function random(seed: number) {
  return () => {
    seed = Math.imul(seed, 1664525) + 1013904223 | 0
    return (seed >>> 0) / 4294967296
  }
}

// Indexed patches, with optional welded longitude. Colors include cavity and
// bounced light; Three computes smooth normals within each patch.
export class Batch {
  p: number[] = []
  c: number[] = []
  i: number[] = []
  point(x: number, y: number, z: number, tint: Tint, intensity = 1) {
    const { r, g, b } = rgb(tint)
    this.p.push(x, y, z)
    this.c.push(r * intensity, g * intensity, b * intensity)
  }
  grid(u: number, v: number, wrap: boolean, vertex: (a:number,b:number,i:number,j:number)=>void) {
    const base = this.p.length / 3, n = wrap ? u : u + 1
    for (let j = 0; j <= v; j++) for (let i = 0; i < n; i++) {
      vertex(i / u, j / v, i, j)
      if (j === v || i === u) continue
      const l = base + j * n + i, r = l + 1 - (i + 1 === n ? n : 0)
      this.i.push(l, r, r + n, l, r + n, l + n)
    }
  }
  // Loft a tapered tube, transporting the local frame between sections.
  tube(path: Point[], radii: number[] | number, tint: Tint, sides = 6, end?: Tint) {
    const a = new Vector3(), tangent = new Vector3(), b = new Vector3(), q = new Vector3()
    const base = rgb(tint), tip = end ? rgb(end) : base
    const col = new Color()
    this.grid(sides, path.length - 1, true, (u, v, i, j) => {
      if (i === 0) {
        tangent.fromArray(path[min(j+1,path.length-1)]).sub(q.fromArray(path[max(0,j-1)])).normalize()
        if (j === 0) a.set(1,0,0)
        if (abs(tangent.dot(a)) > .98) a.set(0,0,1)
        b.crossVectors(tangent, a).normalize()
        a.crossVectors(b, tangent).normalize()
        col.copy(base).lerp(tip,v)
      }
      const r = typeof radii === 'number' ? radii : radii[j]
      q.fromArray(path[j]).addScaledVector(a,r*cos(u*TAU)).addScaledVector(b,r*sin(u*TAU))
      this.point(q.x,q.y,q.z,col)
    })
  }
  // Moldings cut from horizontal profiles. Depth of the profile is also
  // used to bake contact occlusion between the fillets.
  lathe(x:number,z:number, profile: number[][], tint:Tint, sides=12, flutes=0) {
    this.grid(sides,profile.length-1,true,(u,_v,_i,j)=>{
      const [y, radius, value=1] = profile[j]
      const a = TAU*u, flute = flutes ? (1+cos(a*flutes))*.5 : 0
      const r = radius*(1-.09*flute)
      this.point(x+cos(a)*r,y,z-sin(a)*r,tint,value*(1-.38*flute))
    })
  }
  slab(x:number,y:number,z:number,w:number,h:number,d:number,tint:Tint,yaw=0) {
    const c=cos(yaw), s=sin(yaw)
    for (let face=0; face<6; face++) {
      const dir = face%2===0 ? -1 : 1
      this.grid(1,1,false,(u,v)=>{
        const a=u-.5,b=v-.5
        const dx = (face<2 ? .5*dir : face<4 ? a : a*dir)*w
        const dy = (face<2 ? b : face<4 ? .5*dir : b)*h
        const dz = (face<2 ? -a*dir : face<4 ? -b*dir : .5*dir)*d
        this.point(x+c*dx+s*dz, y+dy, z-s*dx+c*dz, tint, dy<0 ? .66 : 1)
      })
    }
  }
  finish() {
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(this.p,3))
    g.setAttribute('color', new Float32BufferAttribute(this.c,3))
    g.setIndex(this.i)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    return g
  }
}

export class District {
  readonly lean: boolean
  constructor(lean = false) { this.lean=lean }
  stone = new Batch()
  rock = new Batch()
  gold = new Batch()
  leaf = new Batch()
  light = new Batch()
  sand = new Batch()
  obstacles: Block[] = []
  column(x:number,bottom:number,z:number,r:number,height:number) {
    const n = Math.ceil(height / (1.45*r))
    for (let i=0;i<n;i++) this.obstacles.push({x,y:bottom+(i+.5)*height/n,z,r})
  }
}
