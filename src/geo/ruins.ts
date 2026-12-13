import { District, PI, TAU, sin, cos, abs, shade, random, type Point } from './mesh'
import { garden, vines } from './reef'

const marble=0xe0d4be, ivory=0xffedd6, basalt=0x5d6e72, gold=0xffbd62, weathered=0xb6b8a9

export function pillar(d:District,x:number,z:number,y:number,h:number,w:number,detail:boolean) {
  const {stone,gold:metal}=d, t=y+h
  d.column(x,y,z,w*1.1,h)
  stone.slab(x,y+.28,z,3.3*w,.58,3.3*w,basalt)
  stone.lathe(x,z,[[y+.5,1.66*w],[y+.74,1.67*w],[y+.78,1.34*w,.52],[y+1,1.28*w],
    [y+1.12,1.52*w],[y+1.28,1.45*w],[y+1.42,w,.6]],weathered,detail?14:8)
  const cut=t-1.42
  stone.lathe(x,z,[[y+1.3,1.14*w,.48],[y+1.7,w],[cut-.44,.84*w],[cut,.94*w,.68]],
    marble,detail?32:10,detail?16:0)
  stone.lathe(x,z,[[cut-.05,.92*w,.55],[cut+.14,1.12*w],[t-.56,1.38*w],[t-.51,1.21*w,.44],
    [t-.43,1.48*w],[t-.18,1.59*w]],marble,detail?16:8)
  stone.slab(x,t-.12,z,w*3.2,.26,w*3.2,ivory)
  if(!detail) return
  for(const [a,r] of [[y+1.46,1.2],[cut,.99],[t-.58,1.44]]) {
    metal.lathe(x,z,[[a-.12,r*w,.5],[a-.04,(r+.12)*w],[a+.08,(r+.12)*w],[a+.14,r*w]],gold)
  }
  for(let i=0;i<10;i++){
    const a=TAU*i/10, cx=cos(a)*w,cz=sin(a)*w
    metal.tube([[x+.8*cx,cut-.6,z+.8*cz],[x+1.21*cx,cut+.24,z+1.21*cz],
      [x+1.5*cx,t-.82,z+1.5*cz],[x+1.58*cx,t-.59,z+1.58*cz]],[.015,.145*w,.17*w,.03],gold,4)
  }
}

// Two tangent vault segments meeting at a cusp. The archivolt is a swept,
// recessed stepped profile, with alternating cut voussoirs and twin gilt ribs.
export function vault(d:District,x:number,y:number,z:number,r:number,w:number,detail:boolean,
  yaw=0,left=1,right=1) {
  const c=cos(yaw),s=sin(yaw)
  const profile=detail?
    [[0,-.8],[0,.8],[.13,.97],[.3,.97],[.38,.75],[.56,.75],[.64,1],[.84,1],[1,.84],[1,-.8],[0,-.8]]:
    [[0,-.74],[0,.74],[.85,.74],[.98,-.74],[0,-.74]]
  for(const dir of [-1,1]){
    const end=dir===-1?left:right
    if(!end)continue
    const n=Math.ceil((detail?15:8)*end)
    const at=(f:number,offset:number,depth:number):Point=>{
      const a=1.32*f, radius=r/.752+offset*w
      const u=(radius*cos(a)-.33*r)*dir
      return [x+c*u+s*depth*w,y+radius*sin(a),z-s*u+c*depth*w]
    }
    d.stone.grid(n,profile.length-1,false,(a,_b,i,j)=>{
      const [u,v]=profile[j]
      const b=1-.12*(i%2)
      d.stone.point(...at(a*end,u,v),marble,b*(v<.78?.57:1))
    })
    for(let i=0;i<=n;i+=2){
      const [px,py,pz]=at(i/n*end,.43,0)
      d.obstacles.push({x:px,y:py,z:pz,r:.92*w})
    }
    d.stone.grid(1,1,false,(a,b)=>d.stone.point(...at(end,a,(b-.5)*1.6),weathered))
    if(detail){
      for(const u of [.22,.74]){
        const curve:Point[]=[]
        for(let i=0;i<=n;i++)curve.push(at(i/n*end,u,.995))
        d.gold.tube(curve,w*(u<.5?.046:.072),gold,5)
      }
      for(let i=1;i<=n;i+=2){
        const f=i/n*end
        d.stone.tube([at(f,.01,.92),at(f,.49,.93),at(f,1.06,.92)],[.035,.068,.075],ivory,4)
      }
    }
  }
  if(left===1&&right===1){
    const t=y+1.29*r
    d.gold.lathe(x,z,[[t-1.06*w,.01],[t-.44*w,.41*w],[t,.41*w],[t+.77*w,.2*w],[t+2*w,.01]],gold,8)
    d.light.lathe(x,z,[[t-1.66*w,.01],[t-1.32*w,.18*w],[t-.96*w,.01]],shade(0xffcd6c,2.4),6)
  }
}

function rose(d:District,x:number,y:number,z:number,r:number,yaw:number,seed:number,fine:boolean){
  const c=cos(yaw),s=sin(yaw),rand=random(seed)
  const at=(a:number,l:number,depth=0):Point=>[x+l*cos(a)*c*r+depth*s,y+l*sin(a)*r,z-l*cos(a)*s*r+depth*c]
  const count=fine?16:10
  // A pair of flying buttresses holds the rose inside each lancet. A
  // stepped sill below the glass also catches the moving caustic light.
  const span=yaw!==0?5.38:seed===623?7.53:7.54
  for(const sign of [-1,1]){
    for(const dir of [-1,1]){
      const root=span*sign, end=.73*r*sign
      const trace:Point[]=[]
      for(let k=0;k<=7;k++){
        const t=k/7,u=root*(1-t)+end*t
        const rise=r*(.72-.88*(1-t)**2)*dir
        trace.push([x+c*u,y+rise,z-s*u])
      }
      d.stone.tube(trace,.054*r,marble,6)
    }
    const l=span-r*.91
    d.stone.slab(x+c*sign*(span-l*.5),y,z-s*sign*(span-l*.5),l,.14*r,.26*r,weathered,yaw)
  }
  if(seed===123) {
    d.stone.slab(0,.01,z,15.2,3.8,1.44,weathered)
    d.gold.slab(0,1.77,z,15.55,.14,1.6,gold)
    for(let i=0;i<5;i++){
      const radius=5.1-i*.61,y0=-1.73+i*.37
      d.stone.lathe(0,z+2,[[y0,radius,.52],[y0+.29,radius],[y0+.33,radius+.09],[y0+.36,.001]],ivory,26)
    }
    d.stone.lathe(0,z+2,[[.09,1.33],[.4,1.04],[.76,.86],[1.14,1.64],[1.27,1.61],[1.34,.01]],weathered,16)
    d.gold.lathe(0,z+2,[[1.27,1.59],[1.36,1.67],[1.39,.01]],gold,20)
    d.light.lathe(0,z+2,[[1.4,.001],[1.89,.31],[2.67,.001]],shade(0xffcd6c,2.4),7)
    d.column(0,-1.7,z+2,1.82,3.15)
  }
  for(const rad of [1.01,.92,.26,.15]){
    if(d.lean&&rad===.26)continue
    const segments=count*(d.lean?2:3)
    const curve:Point[]=[]
    for(let j=0;j<=segments;j++)curve.push(at(TAU*j/segments,rad))
    const rim=rad===1.01
    ;(rim?d.stone:d.gold).tube(curve,(rim?.077:.018)*r,rim?marble:gold,d.lean?4:rim?8:4)
  }
  for(let i=0;i<count;i++){
    const a=TAU/count*(i+.5),n=PI/count
    const petal:Point[]=[]
    const steps=d.lean?10:14
    for(let j=0;j<=steps;j++){
      const b=TAU*j/steps, l=.58+.34*cos(b)
      petal.push(at(a+n*sin(b)*(.88+.21*cos(b)),l,.045))
    }
    d.stone.tube(petal,.021*r,weathered,4)
    d.gold.tube([at(a-n,.14),at(a-n,1)],.014*r,gold,4)
    for(let j=0;j<7;j++){
      if (rand()<.16 || (i<=2 && j<4)) continue
      const tint=[0xffcd71,0xff9451,0x24fadb,0x59d0ff,0xa98bff,0x50caff,0xffc67c][j]
      const bright=shade(tint,1.35+rand()*.95)
      d.light.grid(2,1,false,(u,v)=>{
        const b=PI*(j+v)/7, l=.58+.34*cos(b)
        d.light.point(...at(a+n*(2*u-1)*sin(b)*(.88+.21*cos(b)),l),bright,u===.5?1:.46)
      })
    }
    d.light.grid(1,1,false,(u,v)=>d.light.point(...at(a+n*(u*2-1),.007+.141*v),0xffedb5,2.2))
    if(fine&&!d.lean){
      const orbit:Point[]=[]
      for(let k=0;k<=10;k++){
        const b=TAU*k/10
        orbit.push(at(a+.13*sin(b),.67+.1*cos(b),.11))
      }
      d.gold.tube(orbit,.009*r,gold,3)
      d.gold.tube([at(a,.19,.09),at(a,.56,.11)],.008*r,gold,3)
    }
  }
}

function finial(d:District,x:number,y:number,z:number,h:number){
  d.stone.lathe(x,z,[[y,.92],[y+.55,.84],[y+.63,.65,.5],[y+h*.38,.55],
    [y+h*.42,.77],[y+h*.46,.75],[y+h,.025]],weathered,8)
  d.gold.lathe(x,z,[[y+h*.86,.15],[y+h*.9,.27],[y+h*1.13,.01]],gold,6)
}

export function sanctuary(d:District,fine:boolean){
  const rand=random(0xb013)
  for(const side of [-1,1]){
    const x=6.56*side
    pillar(d,x,-3,-3.9,11.3,.94,fine)
    pillar(d,side*7.9,-16,-4,side<0?8.5:11,.82,fine)
    pillar(d,side*10,5.9,-5,side<0?17:11,1.22,fine)
    vault(d,x,7.4,-9.5,6.45,.82,false,PI/2,side>0?.47:.77,side>0?.31:0)
    if(side<0){
      finial(d,x,7.4,-3,6.2)
      finial(d,x-1.2,7.4,-3,3.55)
    }
    if(fine){
      garden(d,side*6.28,7.44,-2.14,1.9,1.9,rand,false)
      vines(d,x,7.53,-1.7,2.6,6.8,rand,16)
      garden(d,x,-2.72,-1.44,2.3,2.1,rand,false)
    }
  }
  vault(d,0,7.4,-3,6.1,1.27,fine)
  vault(d,0,4.48,-16,7.44,1.03,fine,0,.44,0)
  vault(d,0,7,-16,7.44,1.03,fine,0,0,.63)
  for(let i=0;i<9;i++){
    const h=-3.6+i*.16
    for(const side of [-1,1]) d.stone.slab(2.15*side,h,-.5-i*.67,4.27,.45,.82,shade(marble,.74+rand()*.18),.018*side)
  }
  for(const [x,z] of [[-5.62,.26],[6.26,-11.2]]){
    pillar(d,x,z,-3.8,3.66,1.13,fine)
    d.column(x,-.1,z,.82,5.5)
  }
  if(fine) {
    vines(d,-4.13,13.07,-1.84,1.3,5.1,rand,14)
    vines(d,4.02,13.4,-1.82,1.35,3.6,rand,13)
    vines(d,7.86,7.06,-14.8,2.4,8,rand,16)
  }
}

export function cathedral(d:District,fine:boolean){
  const rand=random(0x10ac)
  d.stone.slab(0,-2.52,-43,26,1.05,35,basalt)
  for(let i=0;i<12;i++){
    const z=-26.9-i*2.88
    for(const side of [-1,1]){
      d.stone.slab(side*2.2,-1.88+rand()*.05,z,4.36,.34,2.84,shade(marble,.67+rand()*.19))
      d.gold.slab(side*4.44,-1.81,z,.12,.38,2.84,gold)
    }
  }
  for(let j=0;j<6;j++)d.stone.slab(0,-2-.24*j,-25.1+.71*j,11+.88*j,.57,.9,weathered)
  for(let i=0;i<4;i++){
    const z=-26-i*11
    for(const side of [-1,1]){
      const x=7.92*side
      pillar(d,x,z,-2,12.1,1.02,fine)
      pillar(d,x*1.58,z,-2,8.85,.83,false)
      if(i<3){
        vault(d,x,10.1,z-5.5,5.4,.74,false,PI/2,1,i===1&&side===1?.37:1)
        vault(d,x*1.58,6.85,z-5.5,5.4,.85,false,PI/2)
        if(fine)rose(d,x*1.58,8.84,z-5.5,3.23,PI/2,11+i+side,false)
      }
      if(i===0||i===3){
        finial(d,x,10.1,z,12.6)
        finial(d,x*1.58,6.85,z,9.3)
      }
      if(fine){
        vines(d,x,10.18,z+1.29,2.28,6.4,rand,8)
        garden(d,x-side,-.91,z+.4,1.52,1.66,rand,false)
      }
    }
    vault(d,0,10.1,z,7.47,1.32,fine&&i%3===0,0,1,i===2?.52:1)
    if(i>0)continue
    rose(d,0,13.27,z,4.03,0,623,fine)
    rose(d,0,8.62,-59,6.99,0,123,fine)
    for(const side of [-1,1]) {
      const x=side*7.7
      for(const dz of [0,-33]){
        vault(d,x+side*2.5,6.85,z+dz,2.42,.91,false)
        finial(d,x+side*1.56,10.1,z+dz,6.8)
      }
    }
  }
  // Fragmentary ribbed ceiling, open along the north-eastern transept.
  for(let k=0;k<3;k++){
    const z=-26-k*11
    for(const side of [-1,1]){
      for(let j=0;j<4;j++){
        if((k===1&&side>0)||rand()<.24) continue
        d.stone.grid(9,1,false,(u,v)=>{
          const a=1.32*u*(k===2?.64:1)
          d.stone.point(side*(10.3*cos(a)-2.5),10.17+10.3*sin(a),z-(j+v)*2.75,weathered,.65+u*.3)
        })
      }
    }
  }
}
