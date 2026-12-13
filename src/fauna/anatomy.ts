import { BufferGeometry, Float32BufferAttribute } from 'three'

const tau = 2 * Math.PI
const { sin, cos, abs, sqrt, pow, max } = Math
type Point = [number, number, number]
type Surface = (u: number, v: number) => Point

// Local axes follow the animal: longitudinal +X, dorsal +Y, starboard +Z.
// Separate surfaces share a draw, with part IDs for pigment and flexibility.
class Tissue {
  private positions: number[] = []
  private tissue: number[] = []
  private indices: number[] = []

  grid(part: number, rows: number, columns: number, plot: Surface, closed = false) {
    const start = this.positions.length / 3
    const stride = closed ? columns : columns + 1
    for (let i = 0; i <= rows; i++) {
      const u = i / rows
      for (let j = 0; j < stride; j++) {
        const v = j / columns
        this.positions.push(...plot(u, v))
        this.tissue.push(part, u, v)
        if (i === rows || j === columns) continue
        const a = start + i * stride + j
        const b = start + i * stride + (j + 1) % stride
        this.indices.push(a, b, a + stride, b, b + stride, a + stride)
      }
    }
  }

  pupil(x: number, y: number, z: number, r: number) {
    this.grid(3, 4, 7, (u, v) => [
      x + r * cos(v * tau) * sin(u * Math.PI),
      y - r * cos(u * Math.PI) * .83,
      z + r * sin(v * tau) * sin(u * Math.PI) * .77
    ], true)
  }

  finish() {
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    g.setAttribute('tissue', new Float32BufferAttribute(this.tissue, 3))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    if (g.boundingSphere) g.boundingSphere.radius *= 1.2
    return g
  }
}

// Cubic profiles sampled at equal stations along the animal.
function spline(v: number[], t: number) {
  const x = t * (v.length - 1), i = Math.min(v.length - 2, Math.floor(x))
  const a = v[max(i-1, 0)], b = v[i], c = v[i+1], d = v[Math.min(i+2, v.length-1)]
  const k = x - i
  return b + .5*k*(c-a + k*(2*a-5*b+4*c-d + k*(3*(b-c)+d-a)))
}

export function manta(detail: boolean) {
  const g = new Tissue()
  // The disk has a blunt snout, crescent leading edge and a concave trailing edge.
  const leading = [.344,.352,.314,.267,.218,.173,.136,.105,.087,.077,.068,.046,-.036]
  const trailing = [-.354,-.343,-.299,-.236,-.199,-.177,-.16,-.146,-.136,-.121,-.102,-.075,-.036]
  const span = (z: number) => spline(leading, abs(z))
  g.grid(0, detail ? 44 : 22, detail ? 18 : 10, (u,v) => {
    const z = u*2-1, w = abs(z), edge = span(z), rear = spline(trailing,w)
    const a = v * tau, c = .5+.5*cos(a)
    const depth = (.016 + .081*Math.exp(-42*z*z) + .025*(1-w))*sqrt(1-w**5)
    const y = (.023*c - .014*w)*sin(Math.PI*w) + .067*w**4
    return [rear + (edge-rear)*c, y + depth*sin(a)*(.8+.34*c), z]
  },true)
  for (const s of [-1,1]) {
    // Paired cephalic fins roll into funnels. The inner surface stays pale.
    g.grid(1,detail ? 10 : 5,detail ? 8 : 4,(u,v)=>{
      const a = (v-.45) * (1.3 + 3.2*u), r = .083-.054*u
      return [.264+.222*u-.037*v*u, .042-u*.105 + r*(cos(a)-.77),
        s*(.127+.047*sin(u*Math.PI)-.017*u + r*sin(a))]
    })
    if (!detail) continue
    g.pupil(.314,.003,.164*s,.015)
    // Individual ventral gill openings, tapered towards the pectoral fins.
    for(let i=0;i<5;i++){
      g.grid(2,7,1,(u,v)=>{
        const z = .037 + (.115-.009*i)*u
        const x = .202 - .051*i - .028*sin(Math.PI*u) + .008*v*sin(Math.PI*u)
        const c = (x - spline(trailing,z)) / (span(z) - spline(trailing,z))
        const b = Math.acos(2*c-1)
        const y = (.023*c - .014*z)*sin(Math.PI*z) - (.016+.081*Math.exp(-42*z*z)+.025*(1-z))*sin(b)*(.8+.34*c)
        return [x,y-.002,z*s]
      })
    }
  }
  g.grid(2,12,2,(u,v)=>{
    const z = (u*2-1)*.119
    return [span(z)+.0007 - .004*v, -.012-.019*v*sin(u*Math.PI), z]
  })
  g.grid(4,detail?17:8,5,(u,v)=>{
    const r = .018*(1-u)**2+.0017
    return [-.273-.897*u,.017+r*cos(v*tau)+.033*u**2,r*sin(v*tau)]
  },true)
  g.grid(4,7,2,(u,v)=>[-.23-.13*u-.047*v, .013+.086*sin(Math.PI*u)**.6*v, 0])
  return g.finish()
}

export function whale(detail: boolean) {
  const g = new Tissue()
  const widths = [.003,.041,.045,.045,.046,.048,.057,.068,.077,.083,.086,.092,.096,.096,.087,.069,.004]
  const heights = [.005,.028,.039,.049,.066,.077,.087,.095,.102,.107,.112,.115,.107,.085,.064,.043,.004]
  const axis = [.013,.012,.007,0,0,0,-.002,-.006,-.013,-.012,-.009,-.002,.003,.004,.002,.001,0]
  g.grid(0,detail ? 42:20,detail ? 24:12,(u,v)=>{
    const t = .5-.5*cos(u*Math.PI), a = tau*v
    const x = t*1.72-.72
    const y = spline(axis,t) + spline(heights,t)*sin(a)*(1-.18*max(0,sin(a)))*1.17
    return [x,y,spline(widths,t)*cos(a)*(1+.17*t*t)]
  },true)
  for(const s of [-1,1]){
    // Thick tapered flukes with a deep central notch.
    g.grid(1,detail?14:7,detail?10:5,(u,v)=>{
      const c = .5+.5*cos(tau*v)
      const leading = -.691-.051*u-.15*u**4
      const trailing = -.84-.139*sin(Math.PI*u)**.52-.046*u
      return [trailing+(leading-trailing)*c,.013-.037*u*u+.021*(1-u)*sin(v*tau),s*(.321*u)]
    },true)
    // Humpback tubercles scallop the leading edge of each pectoral flipper.
    g.grid(2,detail?23:9,detail?8:4,(u,v)=>{
      const w = .049*(.61 + sin(Math.PI*u)**.65*.51)*(1-u**6)
      const c = cos(v*tau)
      return [.454-.402*u+w*c+.008*max(c,0)*sin(11*Math.PI*u),
        -.036-.135*u-.047*sin(Math.PI*u)+.019*sin(tau*v)*(1-u),
        s*(.069+.207*u+.052*sin(u*Math.PI)+.024*c*(1-u))]
    },true)
    if(detail){
      g.pupil(.624,-.018,.105*s,.008)
      // Independent lower lip, following the skull to the hinge.
      g.grid(4,15,2,(u,v)=>{
        const t = .772+.227*u
        const y = -.18+.22*sin(u*Math.PI)-.086*v*sin(u*Math.PI)**.5
        return [t*1.72-.72,spline(axis,t)+y*spline(heights,t),
          s*(.001+spline(widths,t)*sqrt(1-y*y)*(1+.17*t*t))]
      })
    }
  }
  g.grid(1,10,2,(u,v)=>[-.166-.168*u-.043*v,.073-.019*u+.072*sin(Math.PI*u)**2*v,0])
  return g.finish()
}

export function jelly(detail: boolean) {
  const g = new Tissue()
  // Radial lobes, scalloped skirt, a separate velum and curled oral arms.
  g.grid(0,detail?12:7,detail?48:24,(u,v)=>{
    const a = tau*v, r = (.01+.96*sin(1.86*u))*(1+.024*cos(12*a)*u)
    return [cos(a)*r,.817*cos(u*1.989)+.052*cos(12*a)*u**5,sin(a)*r]
  },true)
  g.grid(1,4,detail?48:24,(u,v)=>{
    const a = tau*v, r = (.9-.67*u)*(1+.053*cos(12*a))
    return [r*cos(a),-.313+.45*u+.045*cos(12*a),r*sin(a)]
  },true)
  for(let i=0;i<4;i++){
    const a = tau*i/4
    g.grid(2,detail?22:12,detail?4:2,(u,v)=>{
      const t = a + 5.3*u + .18*sin(28*u)
      const r = .226+(.28+.09*sin(u*47+i))*(v-.5)*(1-u*u)+.097*sin(13*u)
      return [r*cos(t), .112-u*(2.14+.27*sin(i*7))+v*.053*sin(46*u),r*sin(t)]
    })
  }
  const filaments = detail ? 22 : 10
  for(let i=0;i<filaments;i++){
    const a = tau*i/filaments, seed = cos(i*173)
    g.grid(3,detail?18:10,1,(u,v)=>{
      const t = a+(.41+.19*seed)*u+.105*sin(u*13+i)
      const r = .873-.54*u+.091*sin(u*8+a*5), w = (v-.5)*(.033-.019*u)
      return [r*cos(t)+w*sin(a),-.32-u*(2.44+1.23*seed),r*sin(t)-w*cos(a)]
    })
  }
  return g.finish()
}

export function fish(detail: boolean) {
  const g = new Tissue()
  // Slender carangid outline with a deeply forked caudal fin.
  g.grid(0,detail?9:5,detail?8:4,(u,v)=>{
    const h = spline([.022,.031,.067,.109,.138,.146,.119,.071,.003],u)
    return [-.349+.82*u, h*sin(v*tau) + .009*sin(u*4),h*.482*cos(v*tau)]
  },true)
  g.grid(1,detail ? 6 : 4,1,(u,v)=>{
    const w = 2*u-1
    return [-.32-.213*abs(w)+v*(.112-.091*abs(w)), .177*w,0]
  })
  g.grid(2,detail?5:2,1,(u,v)=>[.103-.379*u-.101*v, .105-.083*u+.136*v*(1-u),0])
  if(detail){
    g.grid(2,3,1,(u,v)=>[.007-.306*u-.09*v, -.118+.089*u-.064*v*(1-u),0])
    for(const s of [-1,1]) g.grid(3,3,1,(u,v)=>[.198-.089*u-.109*v, -.012-.05*u-.05*v,s*(.052+.059*v)])
  }
  return g.finish()
}
