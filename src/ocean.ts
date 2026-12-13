import * as T from 'three'
import { optics, shared, uniforms } from './optics'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const facing = `
 varying vec3 vP;
 varying vec2 vUV;
`
const worldVert=shared+facing+`
 void main(){
   vec4 p=modelMatrix*vec4(position,1.);
   vUV=uv;
   #ifdef TIDE
    p.y+=.13*sin(p.x*.62+uTime)+.09*sin(p.z*.9+uTime*.7);
   #endif
   #ifdef FALL
    p.z+=.88*(1.-uv.y);p.x+=.58*(1.-uv.y)*sin(p.y*.35+p.z*.32+uTime*.55);
   #endif
   #ifdef POND
    p.xyz+=normal*(.34*sin(uTime*.64+p.y+p.x*.68)+.17*sin(p.z*1.7+p.x-uTime*.53));
   #endif
   vP=p.xyz;
   gl_Position=projectionMatrix*viewMatrix*p;
 }`

const skyFrag=optics+facing+`
 void main(){
  vec3 ray=normalize(vP-cameraPosition);
  vec3 c=scatter(vec3(0.),vP);
  if(uAir>.001) {
    vec2 uv=ray.xz/(abs(ray.y)+.08)*.12+uTime*.0008;
    float f=texture2D(uAtlas,uv).r*.74+texture2D(uAtlas,uv*3.1).r*.26;
    float cloud=smoothstep(.44,.62,f)*smoothstep(-.04,.16,ray.y);
    vec3 sky=mix(skyColor(ray),uLight*.54+uWater,cloud*.86);
    c=mix(c,sky,uAir);
  }
  c+=uAurora*(.52+.48*sin(13.*ray.x+uTime*.49+3.*sin(ray.z*3.)))*uGlow*pow(max(0.,ray.y),1.4)*.36;
  gl_FragColor=vec4(c,1.);
 }`
const waterFrag=optics+facing+`
 void main(){
  vec3 view=normalize(cameraPosition-vP);
  vec2 uv=vP.xz*.043+vP.y*.026;
  #ifdef TIDE
   uv*=1.24;
  #endif
  vec2 d=texture2D(uAtlas,uv+vec2(.004,.009)*uTime).ba-.5;
  if(uQuality>.32) d+=.48*(texture2D(uAtlas,uv.yx*2.5-uTime*.011).ba-.5);
  #ifdef POND
   vec3 norm=normalize(cross(dFdx(vP),dFdy(vP)));
   vec3 n=normalize(norm+vec3(d.x,.0,d.y)*.65);
  #else
   vec3 n=normalize(vec3(d.x,1.,d.y));
  #endif
  float fres=pow(1.-abs(dot(n,view)),3.);
  vec3 r=reflect(-view,n);
  float glare=pow(max(0.,dot(r,uSun)),130.);
  float refraction=max(dot(normalize(-view+vec3(d.x,0.,d.y)*.62),uSun),0.);
  vec3 c=mix(uWater*.49+uLight*.007,skyColor(r),.07+.45*fres)+uLight*glare*1.35;
  float alpha=1.;
  #ifdef POND
   c+=uLight*pow(refraction,6.)+uGlow*(.12+fres);
   alpha=.39+fres*.58;
  #else
   if(cameraPosition.y<30.) {
    c=uWater*.74+uLight*(.014+pow(refraction,6.)*.24+2.*pow(refraction,98.))*(.84+1.6*d.x);
    c+=vec3(.02,.08,.113)*uDay*max(0.,1.-fres);
   }
   alpha=smoothstep(.04,1.3,abs(cameraPosition.y-30.));
  #endif
  #ifdef TIDE
   if(cameraPosition.y>30.) {
    gl_FragColor=vec4(mix(c,skyColor(-view),smoothstep(27.,149.,distance(vP,cameraPosition))*.96),alpha);
    return;
   }
  #endif
  gl_FragColor=vec4(scatter(c,vP),alpha);
 }`
const fallFrag=optics+facing+`
 void main(){
  float drop=1.-vUV.y;
  vec2 uv=vec2(vUV.x*1.6,vUV.y*.46+uTime*.37);
  uv.x+=.018*drop*sin(vUV.y*27.+uTime*4.);
  float foam=texture2D(uAtlas,uv).r*.63+texture2D(uAtlas,uv*vec2(4.,2.)).r*.37;
  float silk=texture2D(uAtlas,uv*vec2(4.4,1.3)+uTime*.011).g;
  foam=mix(foam,.41+silk*.46,.43);
  float edge=smoothstep(.02+.12*silk,.36,min(vUV.x,1.-vUV.x));
  gl_FragColor=vec4(scatter(uLight*(.16+foam*.54)+uGlow*.24,vP),
   smoothstep(.25,.68,foam)*edge*smoothstep(.0,.32,vUV.y)*smoothstep(.0,.035,drop));
 }`
const shaftsFrag=optics+facing+`
 void main(){
  float x=vUV.x,y=vUV.y;
  float bands=texture2D(uAtlas,vec2(.52*x+uTime*.005,.24+y*.009)).r;
  float mist=pow(max(.0,sin(x*3.14159)),1.6)*sin(y*3.14159);
  float ray=mist*(.007+bands*bands*.107)*smoothstep(1.,8.,length(vP-cameraPosition))*exp(-.009*length(vP-cameraPosition));
  gl_FragColor=vec4(uLight,ray*(1.-uAir));
 }`

function planes(defs:number[][],shaft:boolean) {
 const parts=defs.map(([x,y,z,w,h])=>{
   const geo=new T.PlaneGeometry(w,h,shaft?1:6,shaft?1:15)
   const pos=geo.attributes.position
   for(let i=0;i<pos.count;i++){
    const t=pos.getY(i)/h+.5
    pos.setXYZ(i,x+pos.getX(i)*(1.2-.5*t)-(shaft? .46:0)*h*(1-t),y-(1-t)*h,z+(shaft?.89:0)*h*(1-t))
   }
   return geo
 })
 return mergeGeometries(parts)
}

export class Ocean {
 private all:(T.Mesh|T.Points)[]=[]
 private tide:T.Mesh
 private sky:T.Mesh
 private mist:T.Points
 private beams:T.Mesh
 private falls:T.Mesh
 count=0
 constructor(scene:T.Scene) {
  const mesh=(g:T.BufferGeometry,fragmentShader:string,tag:string,blend=false,add=false)=>{
   const m=new T.ShaderMaterial({defines:{[tag]:1},uniforms,vertexShader:worldVert,fragmentShader,
    transparent:blend,depthWrite:!blend,side:tag==='DOME'?T.BackSide:T.DoubleSide,
    blending:add?T.AdditiveBlending:T.NormalBlending})
   m.forceSinglePass=true
   const obj=new T.Mesh(g,m)
   scene.add(obj); this.all.push(obj);return obj
  }
  this.sky=mesh(new T.SphereGeometry(195,28,14),skyFrag,'DOME')
  this.sky.renderOrder=10
  this.tide=mesh(new T.PlaneGeometry(300,300,58,58).rotateX(-Math.PI/2),waterFrag,'TIDE',true)
  this.tide.position.y=30
  ;(this.tide.material as T.Material).depthWrite=true
  this.tide.renderOrder=-5
  const islands=[[-17,43,-17,9],[26,47,-29,14],[-9,50,-59,18],[60,54,-8,16],[-50,50,6,16],[18,44,30,8]]
  this.falls=mesh(planes(islands.map(([x,y,z,r])=>[x,y-.23,z+r*.96,r*.42,y-28]),false),fallFrag,'FALL',true)
  for(const [x,y,z,s] of [[13,16,-9,7],[-24,11,-30,10],[34,17,-48,5]]){
    const g=new T.SphereGeometry(1,43,23)
    const p=g.attributes.position
    for(let i=0;i<p.count;i++){
     const a=p.getX(i),b=p.getY(i),c=p.getZ(i)
     const f=1+.13*Math.cos(a*4+b*3)+.075*Math.sin(c*6-a*3)
     p.setXYZ(i,a*s*f,b*s*f*.57,c*s*f*.85)
    }
    g.computeVertexNormals()
    const pond=mesh(g,waterFrag,'POND',true)
    ;(pond.material as T.ShaderMaterial).side=T.FrontSide
    pond.position.set(x,y,z)
  }
  this.beams=mesh(planes([[7,20,-21,5,25],[9,20,-20,1.4,25],[2,21,-24,1.7,24],[-6,22,-29,6,23],
    [6,17,-56,6,21],[4,17,-55,1.6,20],[-4,17,-44,4,20],[10,23,-5,9,29],[46,19,-37,8,24]],true),shaftsFrag,'SHAFT',true,true)
  this.beams.renderOrder=4
  let seed=48844
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const geom=new T.BufferGeometry()
  geom.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:3*1900},rand),3))
  const dust=new T.ShaderMaterial({uniforms,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
   vertexShader:shared+`
    varying vec4 vTint;
    void main(){
     float phase=position.x*348.;
     vec3 q=position*32.+vec3(.43*sin(phase+uTime*.48),uTime*.097,uTime*.06);
     vec3 d=mod(q-cameraPosition+16.,32.)-16.;
     vec3 p=d+cameraPosition;
     float t=uTime-uPulse.w;
     float glow=0.;
     if(t<3.) {
      vec3 delta=p-uPulse.xyz;
      glow=exp(-abs(length(delta)-4.8*t)-t*.75);
      p+=normalize(delta)*glow*.62;
     }
     float dis=length(d);
     float fade=(1.-smoothstep(8.,16.,dis))*smoothstep(.12,1.,dis);
     float spark=pow(.5+.5*cos(phase+uTime*1.2),5.);
     float event=(1.-uDepth)*pow(max(.0,cos(uTime*.23+p.y*.09)),12.);
     vTint=vec4(mix(uGlow,uLight*.9,position.z*uDay),fade*(.11+.92*spark+glow+event)*(1.+uForest));
     gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
     gl_PointSize=clamp((10.+spark*18.)/max(dis,.1),1.,22.);
    }`,
   fragmentShader:`varying vec4 vTint;
    void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p);
     gl_FragColor=vec4(vTint.rgb,vTint.a*(exp(-r*4.)*.49+exp(-r*27.))); }`})
  this.mist=new T.Points(geom,dust)
  this.mist.frustumCulled=false;this.mist.renderOrder=6;scene.add(this.mist);this.all.push(this.mist)
 }
 update(p:T.Vector3,q:number){
   this.sky.position.copy(p)
   this.tide.position.set(p.x,30,p.z)
   // Away from the meniscus write opaque depth first, before sky, spray and glass.
   const crossing=Math.abs(p.y-30)<1.31
   const surface=this.tide.material as T.Material
   surface.transparent=crossing;surface.depthWrite=!crossing
   this.tide.renderOrder=crossing?-5:7
   this.count=Math.round((480+1420*q)*(1-.73*uniforms.uAir.value)*(.38+.62*uniforms.uDepth.value))
   this.mist.geometry.setDrawRange(0,this.count)
   this.falls.visible=p.y>27
   this.beams.visible=p.y<31&&p.y> -20
   this.beams.geometry.setDrawRange(0,q<.26?30:54)
 }
 dispose(){
   for(const obj of this.all){
     obj.removeFromParent();obj.geometry.dispose()
     ;(obj.material as T.Material).dispose()
   }
 }
}
