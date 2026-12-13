import { District, sin, cos, TAU, random, ease } from './mesh'
import { crag, vines, garden, fronds } from './reef'
import { pillar, vault } from './ruins'

// The roof of each island is a grassy mesa. The stream leaves a shallow
// lip on the south face; the lower strata recede behind the falling water.
function mesa(d:District,x:number,y:number,z:number,r:number,seed:number,fine:boolean){
  const bands=[
    [.001,1,.34],[.24,.96,.46],[.45,.85,.58],[.59,.77,.49],[.66,.68,.67],
    [.72,.54,.52],[.81,.46,.64],[.83,.4,.7],[.88,.27,.54],[.91,.19,.72],
    [.96,.11,.73],[.98,.056,.8],[.98,.025,.78],[.95,.002,.96],[.83,-.009,.87],
    [.55,-.023,.88],[.001,-.017,.94]
  ]
  d.rock.grid(fine?56:32,bands.length-1,true,(u,v,i,j)=>{
    const a=TAU*u,[span,drop,light]=bands[j]
    const facing=ease((sin(a)-.86)/.098)
    const twist=sin(seed*2+3*a)*.095+cos(seed*.76+6*a)*.041
    const scale=span*(1+twist+.054*sin(a*11+seed+v)+.041*sin(a*17+2*v+seed)+.046*sin(a*5+seed-19*v))
    const offset=.055*sin(a*3+seed*3)+.014*sin(a*8+seed)+.015*sin(a*14+seed+5*v)
    const ridge=.79+.17*sin(a*29+v*1.72+seed)+.15*cos(a*13-v*2-seed)
    const lift=(1-facing)*offset*span*(.61+drop)
    const edge=(1-facing)*scale*sin(a)+facing*Math.min(1,span/.976)*(.98-.41*drop)
    const tint=j>11?0x9ebd67:j>8?0x879a68:j>5?0x69736a:0x41494b
    const skew=.17*cos(seed*2.35)*drop
    const base=drop*(.87+.11*cos(seed)+.16*sin(a*4+seed)*span+.14*sin(7*a-seed)*span)
    d.rock.point(x+r*(scale*cos(a)+skew),y+r*(lift-base),z+r*edge,tint,light*ridge)
  })
  d.obstacles.push({x,y:y-r*.45,z,r:r*.54})
  for(let k=0;k<8;k++){
    const a=TAU*k/8
    d.obstacles.push({x:x+.586*r*cos(a),y:y-.245*r,z:z+.586*r*sin(a),r:.316*r})
  }
}

function willow(d:District,x:number,y:number,z:number,h:number,seed:number){
  const rand=random(seed)
  const tint=seed%2===0?0xffbeac:0xe795c6
  const bend=rand()-.5
  const anchor:[number,number,number]=[x+h*bend*.31,y+h*.54,z-.21*h]
  d.rock.tube([[x,y-.85,z],[x+h*bend*.35,y+h*.29,z-.06*h],anchor],[.098*h,.071*h,.051*h],0x725046,7)
  for(let i=0;i<7;i++){
    const a=TAU*i/7,b=(.26+rand()*.28)*h
    const px=anchor[0]+cos(a)*b,py=y+(.75+rand()*.36)*h,pz=anchor[2]+sin(a)*b
    d.rock.tube([anchor,[px,py-.2*h,pz-.12*h],[px,py,pz]],[.053*h,.032*h,.013*h],0x725046,4)
    d.leaf.grid(10,6,true,(u,v)=>{
      const t=TAU*u,r=(.32+.14*rand())*h*Math.sin(Math.PI*v)
      d.leaf.point(px+cos(t)*r,py+(v-.41+.12*rand())*h*.38,pz-sin(t)*r,tint,(.25+.8*v)*(.72+.46*rand()))
    })
    for(let k=0;k<5;k++){
      const ax=px+.24*h*cos(k*2.39),az=pz+.23*h*sin(k*2.39)
      const l=(.16+.38*rand())*h
      d.leaf.grid(1,4,false,(u,v)=>{
        d.leaf.point(ax+.06*h*(u-.5)*(1-v)+v*.21,py-l*v,az+.072*sin(4*v+a),tint,.94-v*.49)
      })
    }
  }
}

export function sky(d:District,fine:boolean){
  const islands=[[-17,43,-17,9],[26,47,-29,14],[-9,50,-59,18],[60,54,-8,16],[-50,50,6,16],[18,44,30,8]]
  islands.forEach(([x,y,z,r],i)=>{
    const rand=random(0xd0e3+i*37),foliage=random(42+i*206)
    mesa(d,x,y,z,r,i*1.79,fine&&!d.lean)
    // Weathered ribs beside the stream. Their depth and spacing follow
    // separate harmonics so the silhouettes differ from island to island.
    for(let k=0;k<15;k++){
      const a=TAU*(k+.19*rand())/15
      if(sin(a)>.91)continue
      const w=(.092+.084*rand())*r, h=(.33+rand()*.38)*r
      const length=(.71+.12*rand())*r, lean=(rand()-.5)*.24*r
      const shade=.77+rand()*.42
      d.rock.grid(8,7,true,(u,v)=>{
        const b=TAU*u,t=v*v, radius=w*(.06+Math.sin(v*Math.PI*.71)**.39)
        const offset=length*(.78+.22*v)+radius*sin(b)
        const drift=radius*cos(b)+lean*(1-t)
        d.rock.point(x+offset*cos(a)-drift*sin(a),y-.09*r-h*(1-v)+.19*w*sin(b),
          z+offset*sin(a)+drift*cos(a),v>.82?0x849573:0x696b62,
          shade*(.28+v*.74+.15*sin(b*3-2*v)))
      })
      if(fine&&(!d.lean||k%2===0)){
        vines(d,x+length*cos(a),y-h*.23,z+length*sin(a),w*2,8.2,foliage,4)
      }
    }
    if(i!==3) {
      willow(d,x+(.53+.09*sin(i))*r,y,z+(.26+.21*cos(i))*r,3.4+r*.14+sin(i*4),141+i)
      if(i!==1)willow(d,x-.42*r,y,z+(.23+.35*sin(i))*r,2.4+r*.091,88+i)
      if(i===2)willow(d,x-.62*r,y,z-.13*r,2.6,143+i)
    }
    if(i===1||i===2||i===4){
      for(const s of [-1,1])pillar(d,x+4.4*s,z,y-1.6,10.6,.79,false)
      vault(d,x,y+9,z,4.14,.91,fine,0,1,i===1?1:.49)
    }
    if(fine){
      for(let k=0;k<14;k++){
        const a=TAU*(k+.3)/14
        if(sin(a)>.971||(d.lean&&k%2===1))continue
        const cx=x+.88*r*cos(a),cz=z+.88*r*sin(a)
        vines(d,cx,y-.29,cz,2.85,5.2+rand()*4.13,rand,5)
        fronds(d,cx,y-.31,cz,1.91+rand()*2.2,rand,false,8)
      }
    }
  })
}

export function satellites(d:District,fine:boolean){
  const rand=random(1228)
  for(const [x,y,z,r] of [[-16,9,-14,6],[23,14,-47,6],[-24,14,-41,8],[14,15,12,4],[-28,8,11,8]]){
    crag(d,x,y,z,r,r*1.62,rand,fine,true)
    pillar(d,x,z,y+r*.59,r*.89,.84,false)
    if(fine){
      vines(d,x,y+r*.49,z+r*.92,r,2.4*r,rand,17)
      garden(d,x,y+r*.67,z+r*.38,r*.74,r*.89,rand,false)
    }
  }
}
