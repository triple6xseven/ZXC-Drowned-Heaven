import { floor, width, length } from './floor'
import { District, PI, TAU, sin, cos, shade, random, min, max, pow, hypot, ease, type Point } from './mesh'

type Rand = () => number

// Stranded kelp, including small paired pinnae. The current is applied once
// in the shared leaf shader, so it also catches the tips of the gorgonians.
export function vines(d:District,x:number,y:number,z:number,w:number,h:number,rand:Rand,n:number) {
  for(let i=0;i<n;i++) {
    const u=(i+rand())/n-.5, a=TAU*rand(), b=z+rand()*.41, l=(.1+rand()**2*.92)*h
    const width=.016+.04*rand()
    const stem=(v:number):Point=>[x+u*w+.13*sin(7*v+a)+.34*v,y+.12-v*l,b+.18*sin(5*v+a)]
    const tint=i%5?0x478666:0xbcab5d
    d.leaf.grid(1,d.lean?5:9,false,(s,t)=> {
      const [px,py,pz]=stem(t)
      d.leaf.point(px+(2*s-1)*width*(1-.86*t),py,pz,tint,1.3-.85*t)
    })
    if(i%3) for(let j=0;j<7;j++){
      const [px,py,pz]=stem((j+rand())/7)
      if(d.lean&&j%2)continue
      const dir=j%2?1:-1
      d.leaf.grid(1,2,false,(u,v)=>{
        d.leaf.point(px+v*dir*.17,py-.22*v+(2*u-1)*.067*sin(v*PI),pz+v*.15,tint,.8+.8*v)
      })
    }
  }
}

export function fronds(d:District,x:number,y:number,z:number,h:number,rand:Rand,glowing:boolean,count:number){
  for(let j=0;j<count;j++){
    const a=TAU*rand(), l=h*(.26+rand()*.84), curve=rand()*.55+.24, r=(.026+rand()*.057)*l
    const tint=glowing?[0x5dfed1,0x4ab3ff,0xd193ff][j%3]:[0x219079,0x92ac54,0x1d685b,0x7db99b][j%4]
    const b=rand()*TAU
    if(d.lean&&j%3===2)continue
    const base=glowing?0x171045:0x12413b
    d.leaf.grid(2,d.lean?4:7,false,(u,v)=>{
      const w=r*(2*u-1)*pow(sin(v*PI),.64)
      const ridge=u===.5?.012*l:0
      const length=(v**1.5*curve+.036)*l
      const sw=a+sin(5*v+b)*.88
      const t=shade(base,1).lerp(shade(tint,1),v)
      d.leaf.point(x+length*cos(a)+w*sin(sw)+v*.18,y+l*(v-.6*curve*v**2)+ridge,z+length*sin(a)+w*cos(sw+PI),t,u===.5?1.38:.82)
    })
    if(glowing&&j%3===0) {
      const length=(curve+.036)*l
      const py=y+l*(1-.6*curve)
      d.light.lathe(x+length*cos(a)+.18,z+length*sin(a),[[py-.15,.003],[py,.065],[py+.17,.005]],shade(tint,2.1),4)
    }
  }
}

// Planar fans and three-dimensional antler colonies share the same fork
// rule. Successive orders grow towards the overhead light.
function fan(d:District,x:number,y:number,z:number,h:number,rand:Rand,glow:boolean,depth:number,flat:boolean) {
  const a=rand()*PI, cx=cos(a),cz=sin(a)
  const tip=glow?[0x6affea,0x67a8ff,0xd7adff,0x41ecce][Math.floor(rand()*4)]:
    [0xff9670,0xff5564,0xffc475,0xe68abf][Math.floor(rand()*4)]
  const root=glow?0x413782:0x732f41
  function branch(o:Point,angle:number,l:number,n:number){
    const t=angle+(rand()-.5)*.49
    const variance=(flat?.085:.66)*(rand()-.5)
    const vx=(cos(t)*cx-variance*cz)*l, vz=(cos(t)*cz+variance*cx)*l
    const end:Point=[o[0]+vx,o[1]+l*sin(t),o[2]+vz]
    const mid:Point=[o[0]+vx*.36,o[1]+l*sin(t)*.57,o[2]+vz*.41]
    const r=(glow?.035+.007*n:.053+.012*n)*l
    const start=shade(root,1).lerp(shade(tip,1),1-(n+1)/(depth+1))
    const color=shade(root,1).lerp(shade(tip,glow?1.85:1.13),1-n/(depth+1))
    const batch=glow&&n<=1?d.light:d.leaf
    if(d.lean&&n<3)batch.tube([o,end],[r*1.14,n?r*.8:.008*l],start,3,color)
    else batch.tube([o,mid,end],[r*1.14,r,n?r*.8:.008*l],start,n>=3?5:3,color)
    if(n===0) return
    const vertical=.68*t+.32*PI/2
    branch(end,vertical-.28-.44*rand(),l*(.69+.22*rand()),n-1)
    branch(end,vertical+.31+.58*rand(),l*(.67+.27*rand()),n-1)
    if(n>=2 && rand()<.35)branch(mid,vertical+sin(42*l),l*.68,n-2)
  }
  branch([x,y,z],PI/2,h*.33,depth)
}

export function garden(d:District,x:number,y:number,z:number,w:number,h:number,rand:Rand,glow:boolean, sparse=false) {
  for(let j=0;j<(sparse?2:4);j++) {
    const a=rand()*TAU,l=rand()*w*.49
    fronds(d,x+cos(a)*l,y-.08,z+sin(a)*l,h*(.42+.5*rand()),rand,glow,6)
  }
  fan(d,x,y-.14,z,h,rand,glow,sparse?3:4,true)
  if(sparse)return
  fan(d,x-w*.26,y-.12,z+.14,h*.61,rand,glow,3,false)
}

export function seabed(d:District) {
  d.sand.grid(width,length,false,(u,v)=>{
    const x=-120+u*248, z=76-v*228
    const y=floor(x,z), f=min(1,max(.08,1+(y+4)*.068))
    const shadeColumn=1-.6*Math.exp(-.044*((Math.abs(x)-7)**2+(z+2)**2))
    d.sand.point(x,y,z,0xd3c2a8,shadeColumn*f*(.85+.11*sin(x*.66+z*.87)))
  })
}

// Irregular strata: correlated fractures across successive bands, with
// visibly brighter limestone and reef growth at the crest.
export function crag(d:District,x:number,y:number,z:number,w:number,h:number,rand:Rand,
  fine:boolean,upsideDown=false) {
  const seed=TAU*rand(),dx=(rand()-.5)*.34, dz=(rand()-.5)*.34
  const n=fine?22:14, slices=fine?11:7
  d.rock.grid(n,slices,true,(u,v,i,j)=>{
    const a=u*TAU
    const t=upsideDown?1-v:v
    const teeth=sin(a*5+seed+.86*v)*.09+sin(7*a-2.7*seed+v)*.04+sin(a*3+seed)*.1
    const split=sin(9*a+1.12*seed+1.3*t)*.083 + sin(a*2+seed)*.076
    const base=1+teeth+sin(a+4*t)*.06+sin(26*t)*.094+split
    const cap=(j===slices||j===0)?.005:1
    const r=cap*(base+rand()*.081)*pow(1-t+.036,.38)
    const spread=y+h*(v-.5)+h*(sin(4*a+seed)*.058+rand()*.096+split*.39)*min(1,r)
    const tint= v+.8*teeth>.89?0x639462:v>.67?0x908978:0x495661
    const intensity=(.42+.57*v)*(.74+rand()*.26)*(1+.2*sin(29*t)+teeth)
    d.rock.point(x+w*(r*cos(a)+t*dx),spread,z+w*(-r*sin(a)+t*dz),tint,intensity)
  })
  d.obstacles.push({x,y,z,r:min(w*.91,h*.55)})
}

export function shoals(d:District,fine:boolean) {
  const clusters=[
    [-11,5.5,6.1,4.7],[-7.6,6.9,3.8,3.6],[-5.65,7,2.4,1.84],[-4.7,9.3,1.8,1.26],
    [11.9,3,7.2,4.3],[8,7.1,3.7,3.12],[5.86,8.35,2.62,1.8],[5.2,10.6,1.8,.4],
    [-13.7,-9,6.64,4.8],[14,-14,6,2.72],[-9,-19.8,4,1.48],[9,-19,3.5,1.8],
    [-20,20,11,7.5],[21,20,8,2.34],[-4,27,6,1.7],[29,-32,7,4.5]
  ]
  clusters.forEach(([x,z,r,y],i)=>{
    const rand=random(30037+i*3129)
    const h=y+6.6
    crag(d,x,y-h*.5,z,r,h,rand,fine&&i<8)
    if(!fine)return
    garden(d,x,y-.34,z,r*.77,min(4,r*1.1),rand,false,i>=8)
    if(i<8) {
      for(let j=0;j<2;j++){
        const xx=x-Math.sign(x)*r*(.46+rand()*.36), zz=z+rand()*.66
        const height=y-h*.25-rand()*.8
        crag(d,xx,height-1,zz,r*.41,2.6,rand,false)
        garden(d,xx,height+.07,zz,r*.4,2.57,rand,false,true)
      }
    }
  })
}

export function forest(d:District,fine:boolean){
  for(let i=0;i<23;i++){
    const rand=random(7291+i*271)
    const a=TAU*i/23, r=10.4+rand()*11+(i===9?3.2:0), x=42+r*cos(a),z=-23+r*sin(a)
    const y=floor(x,z)
    if(y < -8)continue
    const h=7+rand()*14
    crag(d,x,y+1,z,3+rand()*1.7,6,rand,false)
    d.column(x,y,z,1.05,h*.6)
    // Paired ribbon kelp in helical phyllotaxis.
    const tint=i%2?0x795abe:0x2cccaa
    const phase=rand()*TAU
    const stem=(t:number):Point=>[x+sin(4*t+phase)*1.12,y+2+h*t,z+sin(t*6+phase)*.93]
    const path:Point[]=[], radius:number[]=[]
    for(let k=0;k<14;k++){ path.push(stem(k/13)); radius.push(.47*(1-k/14)) }
    d.leaf.tube(path,radius,0x143948,7,tint)
    for(let k=0;k<16;k++){
      const t=.09+k*.056
      const [px,py,pz]=stem(t)
      const l=(.12+.071*sin(t*PI))*h*(.72+rand()*.43),b=2.4*k+phase
      d.leaf.grid(2,fine&&!d.lean?9:4,false,(u,v)=>{
        const w=(2*u-1)*.098*sin(v*PI)
        const a=b+v*.86
        const rise=.76*v+sin(v*PI*2)*.091
        d.leaf.point(px+l*(v*cos(a)+w*sin(a)),py+l*rise,pz+l*(v*sin(a)-w*cos(a)),tint,
          (.1+.93*v)*(u===.5?1.36:.73))
      })
      const tx=px+l*cos(b+.86), tz=pz+l*sin(b+.86),ty=py+l*.76
      d.light.lathe(tx,tz,[[ty-.22,.002],[ty+.08,.087],[ty+.28,.006]],shade(tint,2.3),4)
    }
    if(fine){
      fan(d,x,y+3.33,z,6+rand()*5,rand,true,4,true)
      garden(d,x-1,y+3.68,z,2.47,3.8,rand,true,true)
    }
  }
  // A pair of bioluminescent curtains at the lip of the trench. They
  // delineate the passage into the dark without closing its central route.
  const rand=random(78933)
  for(const s of [-1,1]){
    for(let i=0;i<4;i++){
      const x=41+s*(3+i*1.36), z=-34.3-i*1.23
      const y=floor(x,z)
      const peak=.4+rand()*2.1
      crag(d,x,(peak+y)*.5-1.6,z,2.16,peak-y+3.5,rand,true)
      fan(d,x,peak-.71,z,6+rand()*7,rand,true,fine?5:3,true)
      fronds(d,x,peak-.78,z,4.4+rand()*3,rand,true,fine?12:5)
    }
  }
  for(let k=0;k<(fine?18:5);k++){
    const x=42+(rand()-.5)*19,z=-23+(rand()-.5)*17
    fronds(d,x,floor(x,z)-.23,z,3.4,rand,true,14)
  }
}

export function abyss(d:District,fine:boolean){
  const rand=random(1013)
  for(let i=0;i<34;i++){
    const a=i*2.39,y=-17-rand()*65,r=14+rand()*9
    const x=40+r*cos(a),z=-64+r*sin(a)
    crag(d,x,y-6,z,3+rand()*4,13,rand,false,true)
    if(fine)fan(d,x,y-.1,z,2.8+rand()*4,rand,true,4,false)
    for(let j=0;j<6;j++){
      const t=rand()*TAU,k=rand()*4,py=y-rand()*6
      d.light.lathe(x+cos(t)*k,z+sin(t)*k,[[py,.01],[py+.29,.064],[py+.47,.01]],0x55caff,4)
    }
  }
}
