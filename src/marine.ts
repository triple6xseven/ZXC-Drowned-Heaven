import { Color, DynamicDrawUsage, Frustum, InstancedMesh, Matrix4, Object3D, Sphere, Vector3 } from 'three'
import type { PerspectiveCamera, Scene } from 'three'
import * as anatomy from './fauna/anatomy'
import { skin, type Species } from './fauna/skin'

const { sin, cos, abs, atan2, sqrt, min, max, floor } = Math
type Block = { x:number, y:number, z:number, r:number }
type Habitat = Block[] & {revision?:number}
type Position = [number, number, number]
type HeroSpecies = Exclude<Species, 'fish'>

function stream(seed:number) {
  return () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296
}

class Swimmer {
  readonly position = new Vector3()
  readonly traits:Color
  readonly radius:number
  readonly base:Vector3
  readonly range:Vector3
  readonly drift = new Vector3()
  distance = 0
  yaw = 0
  pitch = 0
  roll = 0
  constructor(readonly species:HeroSpecies, base:Position, range:Position, readonly size:number,
    readonly speed:number, readonly offset:number, tint:number, readonly name:string) {
    this.base = new Vector3(...base)
    this.range = new Vector3(...range)
    this.traits = new Color(offset*7.9+size*.81+(species==='manta'?2.59:0),tint,1)
    this.radius = species==='jelly'? size*1.14 : size
    this.swim(0)
  }

  swim(time:number) {
    const {base, range, speed, offset} = this
    const a = time*speed+offset
    const b = 1.67*a+offset*.12
    this.position.set(base.x+range.x*sin(a),base.y+range.y*sin(b),base.z+range.z*cos(a))
    if (this.species==='jelly') {
      this.yaw = a*.46
      this.roll = .083*sin(b)
      this.pitch = .091*cos(1.38*a)
      return
    }
    const vx = range.x*cos(a), vz = -range.z*sin(a)
    this.yaw = atan2(-vz,vx)
    this.pitch = atan2(1.67*range.y*cos(b),sqrt(vx*vx+vz*vz))
    this.roll = this.species==='manta'? -.32-.16*cos(b) : -.053*sin(b)
  }
}

// A school follows a slowly turning lead current. A low-frequency steering
// pass maintains cohesion, alignment and separation within its local grid.
class School {
  readonly center:Vector3
  readonly lead = new Vector3()
  constructor(position:Position,readonly radius:number,readonly speed:number,readonly offset:number){
    this.center = new Vector3(...position)
    this.move(0)
  }
  move(t:number) {
    const a=t*this.speed+this.offset
    this.lead.set(this.center.x+this.radius*sin(a),this.center.y+1.24*sin(a*1.53),
      this.center.z+this.radius*.63*cos(a))
  }
}

class Fry {
  readonly position:Vector3
  readonly velocity = new Vector3()
  readonly steer = new Vector3()
  readonly traits:Color
  readonly size:number
  readonly speed:number
  readonly rank:number
  next=-1
  constructor(readonly school:School,kind:number,rng:()=>number) {
    const a=school.offset
    const t=(rng()-.5)*8, w=(rng()-.5)*3
    this.position = school.lead.clone().add(new Vector3(t*cos(a)+w*sin(a),
      (rng()-.5)*2.1+t*.15, w*cos(a)-.61*t*sin(a)))
    this.traits = new Color(rng()*6.28,kind,1)
    this.size = (.29+.34*rng())*(kind===2?.86:1)
    this.speed = .89+school.speed*school.radius*.48+.48*rng()
    this.rank = rng()
    this.velocity.set(cos(a),.13*sin(a),-.63*sin(a)).normalize().multiplyScalar(this.speed)
    this.steer.copy(this.velocity)
  }
}

// Paired LOD batches let all visible animals of a species share two draws.
class Population {
  private batches:InstancedMesh[] = []
  private material
  private model = new Object3D()
  constructor(scene:Scene,species:Species,capacity:number) {
    this.material = skin(species)
    for (const fine of [false,true]) {
      const mesh = new InstancedMesh(anatomy[species](fine),this.material,capacity)
      mesh.instanceMatrix.setUsage(DynamicDrawUsage)
      mesh.setColorAt(0,new Color(0,0,1))
      mesh.instanceColor!.setUsage(DynamicDrawUsage)
      mesh.count=0
      mesh.frustumCulled=false // culled per animal before packing
      mesh.renderOrder=species==='jelly'?2:0
      mesh.name=species+(fine?' close':' distant')
      this.batches.push(mesh)
      scene.add(mesh)
    }
  }
  begin(){for (const mesh of this.batches) mesh.count=0}
  add(fine:boolean,position:Vector3,size:number,traits:Color,yaw:number,pitch:number,roll:number){
    const mesh=this.batches[fine?1:0]
    this.model.position.copy(position)
    this.model.scale.setScalar(size)
    this.model.rotation.set(roll,yaw,pitch,'YZX')
    this.model.updateMatrix()
    mesh.setMatrixAt(mesh.count,this.model.matrix)
    mesh.setColorAt(mesh.count++,traits)
  }
  end(){
    let count=0
    for(const mesh of this.batches) {
      count+=mesh.count
      if(!mesh.count) continue
      // Only occupied rows need a GPU upload. In particular, the near-fish
      // buffer is sized for every fish but often contains just one shoal.
      if(mesh.instanceMatrix.count>64){
        mesh.instanceMatrix.clearUpdateRanges()
        mesh.instanceColor!.clearUpdateRanges()
        mesh.instanceMatrix.addUpdateRange(0,mesh.count*16)
        mesh.instanceColor!.addUpdateRange(0,mesh.count*3)
      }
      mesh.instanceMatrix.needsUpdate=true
      mesh.instanceColor!.needsUpdate=true
    }
    return count
  }
  dispose(){
    for(const mesh of this.batches){
      mesh.removeFromParent()
      mesh.geometry.dispose()
      mesh.dispose()
    }
    this.material.dispose()
  }
}

function bin(x:number,y:number,z:number){
  return (Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791))&2047
}
const backToFront=(a:Swimmer,b:Swimmer)=>b.distance-a.distance
const tile=(x:number,z:number)=>(x&31)+((z&31)<<5)

export class Marine {
  readonly heroes:Swimmer[] = []
  count=0
  private animals:Swimmer[] = []
  private schools:School[] = []
  private fry:Fry[] = []
  private species:Record<Species,Population>
  private populations:Population[]
  private readonly head=new Int32Array(2048)
  private readonly wave=new Vector3()
  private age=10
  private cursor=0
  private wait=0
  private readonly frustum=new Frustum()
  private readonly projection=new Matrix4()
  private readonly sphere=new Sphere()
  private readonly delta=new Vector3()
  private readonly grid:Block[][]=Array.from({length:1024},()=>[])
  private revision=-1
  constructor(scene:Scene,private obstacles:Habitat){
    const rng=stream(694714)
    const hero=(a:Swimmer)=>{this.heroes.push(a);this.animals.push(a)}
    hero(new Swimmer('manta',[0,6.45,-1],[4.5,1.14,6.9],2.65,.168,-.42,0,'Sunwing Manta'))
    hero(new Swimmer('manta',[.3,4.4,-42],[4.85,1.46,10],2.45,.138,1.37,0,'Ivory Manta'))
    hero(new Swimmer('manta',[26,12,-14],[8,2.1,10],3.24,.099,2.64,0,'Cloud Manta'))
    hero(new Swimmer('whale',[2,20,-7],[28,2.8,13.2],10.7,.063,-1.62,0,'Tide Whale'))
    hero(new Swimmer('whale',[40,-36,-64],[7.81,3.31,7.99],8.3,.082,-.4,1,'Choir Whale'))
    hero(new Swimmer('whale',[6,47,-15],[11,3.8,14],8.6,.074,-.57,1,'Sky Whale'))
    hero(new Swimmer('jelly',[42,7.3,-25],[2.5,1.31,1.86],2.47,.112,.26,.7,'Veil Jelly'))
    hero(new Swimmer('jelly',[35,5,-18],[1.2,1.4,1.6],1.53,.129,2.1,.92,'Pearl Jelly'))
    hero(new Swimmer('jelly',[46,-25,-68],[1.8,2,1.8],1.95,.091,1.8,.26,'Lantern Jelly'))
    for(let i=0;i<32;i++){
      const a=i*2.39996,r=5+rng()*6.2
      const center:Position=i<18?[42+r*sin(a),4+10*rng(),-23+r*cos(a)]:
        i<28?[40+r*sin(a),-15-rng()*53,-64+r*cos(a)]:
        [-4+r*sin(a),3+rng()*5,-17+r*cos(a)]
      this.animals.push(new Swimmer('jelly',center,[1,.87,1.37],
        .31+rng()**2*.85,.08+rng()*.16,a,rng(),''))
    }
    const shoal=(position:Position,r:number,s:number,a:number,n:number,kind:number)=>{
      const school=new School(position,r,s,a)
      this.schools.push(school)
      for(let i=0;i<n;i++) this.fry.push(new Fry(school,kind,rng))
    }
    shoal([.4,2.2,3],4.3,.23,2.43,29,1)
    shoal([.22,7.17,-10],5.26,.21,-.37,80,0)
    shoal([.5,3.28,-6],4.2,.26,4.17,24,2)
    shoal([-1,11,11],13,.097,3.1,48,0)
    shoal([-.7,3.68,-29],4.4,.22,1.9,37,2)
    shoal([.2,5,-50],4.3,.26,.78,80,0)
    shoal([23,5,-32],7.2,.18,2.1,57,1)
    shoal([42,3.8,-23],7.2,.18,2.7,66,3)
    shoal([39,-17,-62],6.9,.18,3.4,43,3)
    shoal([40,-41,-63],9,.14,4.4,51,3)
    shoal([40,-62,-65],8,.11,2.63,29,3)
    this.species={fish:new Population(scene,'fish',this.fry.length),
      manta:new Population(scene,'manta',3),whale:new Population(scene,'whale',3),
      jelly:new Population(scene,'jelly',this.animals.length)}
    this.populations=Object.values(this.species)
  }

  disturb(point:Vector3){ this.wave.copy(point);this.age=0 }

  // Only rebuild the horizontal broad phase when streamed proxies change.
  // Expand each obstacle by avoidance distance so one bucket query suffices.
  private indexObstacles(){
    this.revision=this.obstacles.revision??this.obstacles.length
    for(const cell of this.grid)cell.length=0
    for(const o of this.obstacles){
      const r=o.r+1.42
      const xmax=floor((o.x+r)/8),zmax=floor((o.z+r)/8)
      for(let x=floor((o.x-r)/8);x<=xmax;x++)
        for(let z=floor((o.z-r)/8);z<=zmax;z++) this.grid[tile(x,z)].push(o)
    }
  }

  private flock(time:number,eye:Vector3,reach:number) {
    if(this.revision!==(this.obstacles.revision??this.obstacles.length))this.indexObstacles()
    this.head.fill(-1)
    for (const school of this.schools) school.move(time)
    for(let i=0;i<this.fry.length;i++){
      const f=this.fry[i], p=f.position
      const cell=bin(floor(p.x*.5),floor(p.y*.5),floor(p.z*.5))
      f.next=this.head[cell]
      this.head[cell]=i
    }
    const delta=this.delta
    for(let i=this.cursor;i<this.fry.length;i+=3){
      const f=this.fry[i],p=f.position
      const s=f.steer.subVectors(f.school.lead,p)
      const dist=s.length()
      s.multiplyScalar(.26+.08*max(0,dist-3))
      s.addScaledVector(f.velocity,.97)
      s.x+=.26*sin(p.z*.24+time*.72)
      s.y+=.16*cos(p.x*.56+time*.48)-.16*(p.y-f.school.lead.y)
      s.z+=.24*sin(time*.45+p.x*.47)
      if(p.distanceToSquared(eye)>reach){
        s.normalize().multiplyScalar(f.speed)
        continue
      }
      const x=floor(p.x*.5),y=floor(p.y*.5),z=floor(p.z*.5)
      let n=0
      outer:for(let u=x-1;u<=x+1;u++)for(let v=y-1;v<=y+1;v++)for(let w=z-1;w<=z+1;w++){
        for(let j=this.head[bin(u,v,w)];j!==-1;j=this.fry[j].next){
          if(j===i)continue
          const other=this.fry[j],d=delta.subVectors(p,other.position).lengthSq()
          if(d>4)continue
          if(d<.58) s.addScaledVector(delta,-.67+1.4/(d+.06))
          else if(other.school===f.school) s.addScaledVector(other.velocity,.092).addScaledVector(delta,-.034)
          if(++n===8)break outer
        }
      }
      {
        for(const o of this.grid[tile(floor(p.x/8),floor(p.z/8))]){
          const dx=p.x-o.x, r=o.r+1.42
          if(abs(dx)>r)continue
          const d=delta.set(dx,p.y-o.y,p.z-o.z).lengthSq()
          if(d<r*r) s.addScaledVector(delta,4*(r-sqrt(d))/(d+.19))
        }
        for(const hero of this.heroes){
          const d=delta.subVectors(p,hero.position).lengthSq(),r=hero.size*.57+.91
          if(d<r*r) s.addScaledVector(delta,2*(r-sqrt(d))/(d+.2))
        }
      }
      const d=delta.subVectors(p,eye).lengthSq()
      if(d<12)s.addScaledVector(delta,(12-d)*.27/(sqrt(d)+.21))
      let kick=0
      if(this.age<3){
        const radius=delta.subVectors(p,this.wave).length()
        kick=2.91*Math.exp(-abs(radius-this.age*4.8)*.72-this.age*.83)
        s.addScaledVector(delta,kick*2/(radius+.08))
      }
      s.normalize().multiplyScalar(f.speed+kick)
    }
    this.cursor=(this.cursor+1)%3
  }

  update(dt:number,time:number,camera:PerspectiveCamera,quality:number){
    const eye=camera.position
    camera.updateMatrixWorld()
    this.frustum.setFromProjectionMatrix(this.projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    this.age+=dt
    for(const batch of this.populations) batch.begin()
    for(const h of this.animals){
      h.swim(time)
      // Larger animals yield gently to an approaching diver or wavefront.
      const offset=this.delta.subVectors(h.position,eye)
      const length=offset.length()
      const clearance=h.size*(h.species==='whale'?.38:.91)+1
      offset.multiplyScalar(max(0,clearance-length)/(length+.15))
      if(this.age<3){
        const delta=this.sphere.center.subVectors(h.position,this.wave)
        const radius=delta.length()
        const amount=.61*Math.exp(-abs(radius-this.age*4.8)*.62-this.age*.62)
        offset.addScaledVector(delta,amount/(radius+.08))
      }
      h.drift.lerp(offset,min(1,dt*1.72))
      h.position.add(h.drift)
      h.distance=h.position.distanceTo(eye)
    }
    this.animals.sort(backToFront)
    for(const h of this.animals){
      if(h.distance>(h.name?94:25+quality*27))continue
      this.sphere.center.copy(h.position)
      const jelly=h.species==='jelly'
      if(jelly)this.sphere.center.y-=h.size*1.55
      this.sphere.radius=h.size*(jelly?2.84:1.26)
      if(!this.frustum.intersectsSphere(this.sphere))continue
      const fine=h.distance<h.size*(h.name?8+quality*6:4+quality*3)
      if(jelly)h.traits.b=min(1,max(0,((h.name?94:25+quality*27)-h.distance)*.12))
      this.species[h.species].add(fine,h.position,h.size,h.traits,h.yaw,h.pitch,h.roll)
    }
    this.wait-=dt
    const lean=quality<.3
    const range=lean?36+quality*36:50
    const fineRange=(lean?4+quality*8:5+quality*7)**2
    if(this.wait<=0){this.flock(time,eye,(range+14)**2);this.wait=1/(12+quality*18)}
    for(const f of this.fry){
      f.velocity.lerp(f.steer,min(1,dt*4.9))
      f.position.addScaledVector(f.velocity,dt)
      const d=f.position.distanceToSquared(eye)
      if(d>range*range || (d>169 && f.rank>.42+quality*.58))continue
      this.sphere.center.copy(f.position);this.sphere.radius=f.size
      if(!this.frustum.intersectsSphere(this.sphere))continue
      const v=f.velocity
      const fine=d<fineRange
      this.species.fish.add(fine,f.position,f.size,f.traits,atan2(-v.z,v.x),atan2(v.y,sqrt(v.z*v.z+v.x*v.x)),v.z*.19)
    }
    this.count=0
    for(const batch of this.populations) this.count+=batch.end()
  }
  dispose(){for(const batch of this.populations) batch.dispose()}
}
