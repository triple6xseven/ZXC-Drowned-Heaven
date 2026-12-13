import { Scene, Vector3, Sphere, Mesh, Material, BufferAttribute, BufferGeometry, Group } from 'three'
import { floorAt } from './geo/floor'
import type { Block, Finish } from './geo/mesh'
import type { Area, Job, Result } from './geo/generate'

type Chunk = {
  area:Area; center:Vector3; far:number; lod:number; group:Group; blocks:Block[];
  level:number; target:number; pending:boolean; incoming?:Result
}

function chunk(area:Area,x:number,y:number,z:number,far:number,lod:number):Chunk{
  const group=new Group()
  group.name=area
  return {area,center:new Vector3(x,y,z),far,lod,group,blocks:[],level:0,target:0,pending:false}
}

function clear(group:Group,shared:BufferGeometry|null){
  for(const mesh of group.children){
    const g=(mesh as Mesh).geometry
    if(g!==shared)g.dispose()
  }
  group.clear()
}

export class World {
  private areas=[
    chunk('sanctuary',0,4,-3,75,31),
    chunk('seabed',0,0,0,Infinity,0),
    chunk('shoals',0,3,7,60,21),
    chunk('cathedral',0,6,-44,87,37),
    chunk('satellites',0,10,-16,73,28),
    chunk('forest',42,2,-23,54,30),
    chunk('abyss',40,-38,-64,58,39),
    chunk('sky',0,46,-7,Infinity,52)
  ]
  private worker:Worker|null=null
  private closed=false
  private requested=false
  private statue:BufferGeometry|null=null
  private finish!:()=>void
  readonly ready=new Promise<void>(resolve=>{this.finish=resolve})
  readonly obstacles:Block[] & {revision:number}=Object.assign([] as Block[],{revision:0})
  private warmed=false
  private lean=false
  chunks=0
  constructor(private scene:Scene,private material:(kind:Finish)=>Material){
    for(const c of this.areas) scene.add(c.group)
    try{
      this.worker=new Worker(new URL('./geo/sculpt.worker.ts',import.meta.url),{type:'module'})
      this.worker.onmessage=event=>this.receive(event.data)
      this.worker.onerror=()=>{
        this.worker?.terminate()
        this.worker=null
        for(const c of this.areas) if(c.pending) this.request(c)
      }
    }catch{this.worker=null}
  }

  private request(c:Chunk){
    c.pending=true
    const job:Job={area:c.area,fine:c.target>1,lean:c.target===2}
    if(this.worker)this.worker.postMessage(job)
    else void import('./geo/generate').then(({generate})=>{
      if(!this.closed) this.receive(generate(job))
    })
  }
  private receive(result:Result){
    if(this.closed)return
    const c=this.areas.find(c=>c.area===result.area)!
    if(!c.target){c.pending=false;return}
    if(this.warmed)c.incoming=result
    else this.install(c,result)
  }

  private install(c:Chunk,result:Result){
    c.pending=false
    c.incoming=undefined
    clear(c.group,this.statue)
    for(const p of result.patches){
      const g=new BufferGeometry()
      g.setAttribute('position',new BufferAttribute(p.positions,3))
      g.setAttribute('normal',new BufferAttribute(p.normals,3,true))
      g.setAttribute('color',new BufferAttribute(p.colors,3))
      g.setIndex(new BufferAttribute(p.indices,1))
      const [x,y,z,r]=p.bounds
      g.boundingSphere=new Sphere(new Vector3(x,y,z),r)
      const m=new Mesh(g,this.material(p.kind))
      m.name=c.area+' / '+p.kind
      m.matrixAutoUpdate=false
      c.group.add(m)
    }
    c.blocks=result.obstacles
    c.level=result.fine?result.lean?2:3:1
    this.recount()
    if(c.area==='sanctuary'&&this.statue)this.addStatues(c.group)
    if(!this.warmed&&this.areas.every(a=>a.level||!a.target)){
      this.warmed=true
      this.finish()
    }
  }
  private recount(){
    this.chunks=0
    this.obstacles.revision++
    this.obstacles.length=0
    for(const c of this.areas) if(c.level) {
      this.chunks++
      this.obstacles.push(...c.blocks)
    }
  }

  private async loadStatue(){
    this.requested=true
    try{
      const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js')
      const file=await new GLTFLoader().loadAsync(import.meta.env.BASE_URL+'world/seraph.glb')
      const mesh=file.scene.children[0] as Mesh<BufferGeometry,Material>
      mesh.material.dispose()
      if(this.closed){mesh.geometry.dispose(); return}
      this.statue=mesh.geometry
      const c=this.areas[0]
      if(c.level)this.addStatues(c.group)
    }catch{ /* The procedural sanctuary remains explorable without this optional sculpture. */ }
  }
  private addStatues(group:Group){
    for(const [x,z,r] of [[-5.62,.26,.56],[6.26,-11.2,-.68]]){
      const guardian=new Mesh(this.statue!,this.material('stone'))
      guardian.position.set(x,-.14,z)
      guardian.rotation.y=r
      guardian.name='Winged guardian'
      group.add(guardian)
    }
  }

  update(p:Vector3,quality:number){
    // Let initial loading complete in one pass. During exploration stagger
    // patch uploads and retain the current mesh until its replacement arrives.
    let uploaded=false
    this.lean=quality<(this.lean?.34:.3)
    for(const c of this.areas){
      const dist=c.center.distanceTo(p)
      const upper=c.far*(this.lean?.84:1)+(c.level?5:0)
      const detail=c.area==='sky'&&p.y<29?0:c.lod*(.77+.34*quality)+(c.level>1?4:0)
      // Keep at most one mesh set per district while above the ocean. This
      // avoids rebuilding several districts at once on a brief resurfacing.
      const submerged=c.area!=='sky'
      c.group.visible=!submerged||p.y<32
      if(submerged&&p.y>35&&c.level&&dist<upper+24)continue
      const hidden=(p.y>35&&submerged)||(p.y<15&&!submerged)
      c.target=dist>upper||hidden?0:dist<detail?(this.lean?2:3):1
      if(c.incoming){
        if(!c.target||c.level===c.target){
          c.incoming=undefined
          c.pending=false
        }else if(!uploaded){
          this.install(c,c.incoming)
          uploaded=true
        }
      }
      if(c.level===c.target||c.pending)continue
      if(c.target)this.request(c)
      else{
        clear(c.group,this.statue)
        c.level=0
        c.blocks=[]
        this.recount()
      }
    }
    if(!this.requested&&this.areas[0].level&&this.areas[0].center.distanceTo(p)<31) void this.loadStatue()
  }

  constrain(p:Vector3){
    p.x=Math.max(-75,Math.min(94,p.x))
    p.z=Math.max(-120,Math.min(60,p.z))
    for(const b of this.obstacles){
      const x=p.x-b.x,y=p.y-b.y,z=p.z-b.z,r=b.r+.46
      const dist=x*x+y*y+z*z
      if(dist>=r*r)continue
      if(!dist){p.y+=r;continue}
      const t=r/Math.sqrt(dist)-1
      p.x+=x*t; p.y+=y*t; p.z+=z*t
    }
    // The stained-glass screens are thinner than a single proxy sphere.
    if(Math.abs(p.z+26)<.73&&p.x*p.x+(p.y-13.27)**2<18.7)p.z=p.z< -26?-26.73:-25.27
    if(Math.abs(p.z+59)<.81&&p.x*p.x+(p.y-8.62)**2<56.8)p.z=p.z< -59?-59.81:-58.19
    if(Math.abs(Math.abs(p.x)-12.474)<.65){
      for(let j=0;j<3;j++){
        if((p.z+31.5+11*j)**2+(p.y-8.84)**2<12.5)p.x=Math.sign(p.x)*(Math.abs(p.x)<12.474?11.824:13.124)
      }
    }
    // Project movement onto steep slopes to avoid snapping vertically up
    // the trench wall. floorAt matches the rendered triangles.
    let bottom=floorAt(p.x,p.z)+1
    for(let i=0;i<3&&bottom>p.y&&p.y< -4;i++){
      const dx=(floorAt(p.x+.15,p.z)-floorAt(p.x-.15,p.z))/.3
      const dz=(floorAt(p.x,p.z+.15)-floorAt(p.x,p.z-.15))/.3
      const slope=dx*dx+dz*dz
      if(slope<2)break
      const delta=(bottom-p.y)/(1+slope)
      p.x-=dx*delta
      p.z-=dz*delta
      p.y+=delta
      bottom=floorAt(p.x,p.z)+1
    }
    if(Math.abs(p.x)<13.4&&p.z>=-61&&p.z< -20)bottom=Math.max(bottom,-.92-Math.max(0,p.z+25)*.35)
    if(Math.abs(p.x)<4.7&&p.z> -6.5&&p.z<1)bottom=Math.max(bottom,-1.34)
    if(p.x*p.x+(p.z+57)**2<26)bottom=Math.max(bottom,.88-Math.hypot(p.x,p.z+57)*.32)
    p.y=Math.max(bottom,-90,Math.min(72,p.y))
  }

  dispose(){
    this.closed=true
    this.worker?.terminate()
    for(const c of this.areas){
      clear(c.group,this.statue)
      c.incoming=undefined
      this.scene.remove(c.group)
    }
    this.statue?.dispose()
    this.obstacles.length=0
    this.chunks=0
    this.finish()
  }
}
