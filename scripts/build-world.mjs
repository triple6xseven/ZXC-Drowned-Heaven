// Run with Node 24+ from the project root. All dimensions in metres.
// Winged guardians of the western approach. No external meshes or source files.
import { writeFile } from 'node:fs/promises'
import { Mesh, MeshStandardMaterial, Uint8BufferAttribute } from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { Batch, sin, cos, TAU, PI, shade } from '../src/geo/mesh.ts'

const body = new Batch()
const ivory=0xffecd3, bronze=0xf9a94f, shell=0xcebba8, deep=0x483e42
const profile=[
  // height, radii, forward lean, fluting
  [-.01,1.04,.87,-.07,.095],[.18,.97,.78,-.12,.09],[.65,.84,.69,-.14,.11],
  [1.32,.71,.64,-.08,.094],[1.76,.63,.54,.04,.08],[2.46,.56,.47,.03,.063],
  [2.91,.6,.44,0,.052],[3.32,.44,.37,.09,.04],[3.53,.5,.4,.06,.03],
  [3.95,.68,.44,.08,.04],[4.16,.71,.35,.04,.05],[4.33,.56,.29,.02,.034],[4.46,.18,.17,.1,.02]
]
body.grid(40,profile.length-1,true,(u,v,i,j)=>{
  const [y,rx,rz,z,amp]=profile[j], a=u*TAU
  const drape=sin(12*a+2.1*v+.87*sin(4*a+5*v))
  const fold=amp*drape
  body.point(cos(a)*(rx+fold)+sin(6*v)*.083,y,z-sin(a)*(rz+fold),ivory,.82+.16*drape)
})
body.lathe(0,.08,[[3.23,.43],[3.29,.5],[3.39,.51],[3.43,.45]],bronze,20)
body.lathe(0,.16,[[4.22,.19],[4.59,.18],[4.8,.22]],ivory,16)
// Bowed head beneath the cowl, in shadow except for the tip of the nose.
const head=[[4.43,.05,.05,.49],[4.51,.18,.14,.45],[4.67,.26,.23,.39],[4.77,.27,.25,.35],[4.81,.27,.24,.34],[4.91,.27,.26,.31],[5.06,.22,.21,.23],[5.13,.06,.08,.2]]
body.grid(18,head.length-1,true,(u,v,i,j)=>{
  const [y,rx,rz,z]=head[j], a=u*TAU
  const shadow=(j===4&&sin(a)<-.6)?.33:1
  body.point(rx*cos(a),y,z-rz*sin(a),shell,shadow*(.66-.18*v))
})
body.tube([[0,4.59,.647],[0,4.62,.65],[0,4.79,.596]],[.018,.054,.017],ivory,6)
// Folded hood. A gradual transition from enclosing the face to trailing behind it.
const hood=[[3.89,.94,.34,-.16,.98],[4.16,.9,.42,-.07,1.21],[4.42,.63,.48,.015,1.45],
  [4.67,.49,.5,.08,1.77],[4.98,.44,.51,.168,2.38],[5.16,.34,.45,.22,2.91],[5.28,.13,.24,.24,3.14],[5.32,.01,.01,.19,3.14]]
body.grid(24,hood.length-1,false,(u,v,i,j)=>{
  const [y,w,l,z,t]=hood[j], a=(u-.5)*t*2,fold=.036*sin(9*a+v*3)
  body.point((w+fold)*sin(a),y,(l+fold)*-cos(a)+z,ivory,.83+fold*4)
})
for(const s of [-1,1]){
  const hem=hood.map(([y,w,l,z,t])=>[s*w*sin(t),y,-l*cos(t)+z])
  body.tube(hem,.028,bronze,5)
  body.tube([[.3*s,4.22,0],[.69*s,4.09,.11],[.88*s,3.55,.29],[.94*s,3.17,.54],
    [.83*s,3.03,.82],[.52*s,3.23,.92],[.29*s,3.42,1.04]], [.3,.32,.28,.34,.29,.17,.126],shell,12,ivory)
  body.tube([[.39*s,3.36,.98],[.27*s,3.43,1.05],[.21*s,3.53,1.11],[.19*s,3.67,1.15]],
    [.122,.121,.137,.039],ivory,8)
  for(let i=0;i<4;i++){
    const z=1.05+.054*i
    body.tube([[s*.22,3.53,z],[s*.17,3.67,z],[s*.12,3.71,z-.02]], [.034,.031,.009],shell,4)
  }
  for(let i=0;i<3;i++){
    const y=3.24+i*.083
    body.tube([[s*.63,4.25,.25],[s*.64,3.85,.45],[s*.47,3.61,.52],[s*.17,y,.53],[0,y-.06,.6]],.057,ivory,6)
  }
  // Pinions. The attached shoulder feathers sweep forwards, flights turn
  // out and upwards, and the long tail coverts droop back towards the robe.
  const path=[[s*.43,4.05,-.27],[s*1.05,4.73,-.49],[s*1.79,5.15,-.74],[s*2.39,5.75,-.81]]
  body.tube(path,[.31,.27,.16,.054],shell,8)
  for(let layer=0;layer<2;layer++)for(let i=0;i<17;i++){
    const t=i/16, a=.51+1.26*t, h=3.93+1.06*t, l=1-.39*layer
    const width=.31-.11*t
    body.grid(3,5,false,(u,v)=>{
      const w=width*(u-.5)*sin(v*PI)**.56
      const x=a+v*l*(.32+.81*t)+v*(1-v)*.41+w*(1-2*t)
      const y=h+v*l*(-2.34+3.89*t)+.18*sin(PI*v)+w
      const z=-.58+layer*.21-.45*v-.28*t+.12*sin(PI*u)
      body.point(s*x,y,z,layer?ivory:shell,.49+.29*v+.21*sin(PI*u))
    })
  }
}
const halo=Array.from({length:41},(_,i)=>[.82*sin(i*TAU/40),4.92+.82*cos(i*TAU/40),-.29])
body.tube(halo,.049,bronze,6)
for(let i=-5;i<=5;i++){
  const a=i*.23
  body.tube([[.79*sin(a),4.92+.79*cos(a),-.29],[1.04*sin(a),4.92+1.04*cos(a),-.29],
    [1.19*sin(a),4.92+1.19*cos(a)+.11*(i%2===0),-.29]],[.026,.061,.001],bronze,4)
}
body.lathe(0,1.12,[[3.49,.001],[3.73,.14],[4.2,.001]],bronze,7)
const geo=body.finish()
geo.setAttribute('color',new Uint8BufferAttribute(body.c.map(v=>Math.max(0,Math.min(255,Math.round(v*255)))),3,true))
const sculpture=new Mesh(geo,new MeshStandardMaterial({vertexColors:true}))
sculpture.name='The Western Seraph'
// GLTFExporter uses FileReader in browsers. Node supplies Blob.arrayBuffer().
globalThis.FileReader=class {
  async readAsArrayBuffer(blob){
    this.result=await blob.arrayBuffer()
    this.onloadend()
  }
}
const glb=await new GLTFExporter().parseAsync(sculpture,{binary:true})
await writeFile('public/world/seraph.glb',new Uint8Array(glb))
console.log('seraph.glb', glb.byteLength,'bytes',body.i.length/3,'triangles')
