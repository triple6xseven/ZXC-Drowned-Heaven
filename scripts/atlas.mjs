// Four tileable octaves fields, folded refractive caustics and signed slopes.
import sharp from 'sharp'
let seed=61674087
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const n=512, field=new Float32Array(n*n), ripple=field.slice(), rays=field.slice()
const ix=(x,y)=>(x&511)+(y&511)*512
const fade=t=>t*t*(3-2*t)
const lerp=(a,b,t)=>a+(b-a)*t
for(let d=4;d<=512;d*=2){
 const data=Array.from({length:d*d},()=>random()-.5)
 const f=(x,y)=>data[(x%d)+(y%d)*d]
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const x=i*d/n,y=j*d/n,u=x|0,v=y|0,a=fade(x-u),b=fade(y-v)
   const k=lerp(lerp(f(u,v),f(u+1,v),a),lerp(f(u,v+1),f(u+1,v+1),a),b)
   field[ix(i,j)]+=k*(4/d)**.58
 }
}
for(let k=0;k<88;k++){
 const dx=Math.round(random()*22-11),dy=Math.round(random()*22-11),p=random()*6.28
 for(let j=0;j<n;j++)for(let i=0;i<n;i++)
   ripple[ix(i,j)] += Math.cos(p+(dx*i+dy*j)*Math.PI*2/n)*.11
}
const slope=(x,y)=>[ripple[ix(x+1,y)]-ripple[ix(x-1,y)],ripple[ix(x,y+1)]-ripple[ix(x,y-1)]]
for(let j=0;j<n;j++)for(let i=0;i<n;i++){
 const [a,b]=slope(i,j),[c,d]=slope(i+1,j),[e,f]=slope(i,j+1)
 for(let s=0;s<25;s++){
  const t=(s%5)*.2,h=(s/5|0)*.2
  const x=i+t+(a+(c-a)*t+(e-a)*h)*64+512,y=j+h+(b+(d-b)*t+(f-b)*h)*64+512
  const X=x|0,Y=y|0,fx=x-X,fy=y-Y
  rays[ix(X,Y)]+=(1-fx)*(1-fy)
  rays[ix(X+1,Y)]+=fx*(1-fy)
  rays[ix(X,Y+1)]+=(1-fx)*fy
  rays[ix(X+1,Y+1)]+=fx*fy
 }
}
const byte=x=>Math.round(Math.max(0,Math.min(x,255)))
const data=Buffer.alloc(n*n*4)
for(let i=0;i<n*n;i++){
 const [a,b]=slope(i%n,i/n|0)
 data.set([byte(128+field[i]*129),byte((rays[i]-8)*2.5),byte(128+620*a),byte(128+620*b)],4*i)
}
await sharp(data,{raw:{width:n,height:n,channels:4}}).webp({quality:93,alphaQuality:83,effort:6,smartSubsample:true}).toFile('public/prism.webp')
