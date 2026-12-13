import * as T from 'three'
import { optics, shared, uniforms } from './optics'

const materials = new Map<string,T.ShaderMaterial>()
export function material(kind:string){
 if(!materials.has(kind)) materials.set(kind,new T.ShaderMaterial({
  uniforms, defines:{[kind.toUpperCase()]:1}, vertexColors:true,side:T.DoubleSide,
  vertexShader:shared+`
   varying vec3 vPos,vNormalSea,vTint;
   void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    #ifdef LEAF
      float sway=uTime*.68+p.x*.39+p.y*.63;
      p.xz+=.095*vec2(sin(sway),cos(sway*.84));
      if(uTime-uPulse.w<3.){
       vec3 d=p.xyz-uPulse.xyz;
       p.xyz+=.23*d/(length(d)+.01)*exp(-abs(length(d)-(uTime-uPulse.w)*4.8));
      }
    #endif
    vPos=p.xyz;
    vNormalSea=mat3(modelMatrix)*normal;
    vTint=color.rgb;
    gl_Position=projectionMatrix*viewMatrix*p;
   }`,
  fragmentShader:optics+`
   varying vec3 vPos,vNormalSea,vTint;
   void main(){
    vec3 n=normalize(vNormalSea)*(gl_FrontFacing?1.:-1.);
    vec3 albedo=vTint;
    float gloss=.13,lum=0.;
    #if defined(LEAF)
      n=mix(n,vec3(0.,1.,0.),.23);
      lum=.19+uForest*(.37+.24*sin(uTime*1.6+vPos.y*.76+vPos.x*.24));
      float mottling=texture2D(uAtlas,vec2(vPos.x+.4*vPos.z,vPos.y)*.67).r;
      albedo*=.55+.81*mottling;
      albedo+=uGlow*.008;
    #elif defined(LIGHT)
      lum=.86+.28*sin(uTime*1.4+vPos.y*.55)+impulse(vPos);
      gloss=.54;
    #else
      vec2 uv=vec2(vPos.x+.73*vPos.z,vPos.y+.49*vPos.z-.42*vPos.x);
      float a=texture2D(uAtlas,uv*.14).r;
      vec4 b=texture2D(uAtlas,uv*.84);
      float grain=b.r;
      if(uQuality>.25)grain=texture2D(uAtlas,uv*2.7).r;
      float vein=1.-smoothstep(0.,.04,abs(.67*a+.33*b.r-.46));
      #ifdef ROCK
       n=normalize(n+(vec3(b.ba,grain)-.5)*.8);
       albedo*=.29+a*.85+b.r*.37+grain*.19;
       albedo=mix(albedo,vec3(.034,.12,.079),smoothstep(.42,.78,a+(n.y-.6)*.19)*.66);
       gloss=.04;
      #elif defined(SAND)
       float rip=sin(vPos.z*6.2+sin(vPos.x*.65+vPos.z*.63)*2.+a*5.);
       n=normalize(n+vec3((grain-.5)*.21,0.,rip*.15));
       albedo*=.81+grain*.35+rip*.078;
      #elif defined(GOLD)
       gloss=.9;
       albedo*=.92+grain*.47;
       lum=.17+.075*grain;
      #else
       n=normalize(n+(vec3(b.ba,grain)-.5)*.22);
       albedo*=.57+.39*a+.23*b.r+.22*grain-.14*vein;
       albedo=mix(albedo,vec3(.023,.078,.064),smoothstep(.48,.78,a+.09*b.r-.035*vPos.y)*.69);
      #endif
    #endif
    gl_FragColor=vec4(illuminate(albedo,vPos,n,gloss,lum),1.);
   }`
 }))
 return materials.get(kind)!
}

export function disposeMaterials(){
 for(const m of materials.values()) m.dispose()
 uniforms.uAtlas.value.dispose()
 materials.clear()
}
