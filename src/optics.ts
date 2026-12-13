import * as T from 'three'

// water, sunlight, bioluminescence, per-channel extinction, daylight, sun azimuth
const grades: [string,number,number,number,number[],number,number][] = [
 ['Azure Heaven',0x03566c,0xffe6b6,0x68fff4,[.065,.038,.033],1,.33],
 ['Golden Hour',0x32616d,0xffb05f,0xffcf70,[.047,.042,.049],.92,-.42],
 ['Violet Dream',0x443473,0xf6b3f4,0x74dfff,[.05,.044,.036],.71,.19],
 ['Midnight Ocean',0x081d44,0x5ba6ff,0x5efaff,[.074,.042,.034],.28,-.48],
 ['Emerald Sanctuary',0x086251,0xecffc0,0x87ff9d,[.082,.041,.056],.82,.57],
 ['Crimson Eclipse',0x531d38,0xff7050,0xffb392,[.051,.055,.048],.62,.02],
 ['Pure Abyss',0x030916,0x224f89,0x699eff,[.096,.059,.047],.04,-.2],
 ['Aurora Waters',0x184464,0x70ffe7,0xf390ff,[.072,.048,.036],.68,-.68],
]
export const presets=grades.map(g=>g[0])
const tex = new T.TextureLoader().load(import.meta.env.BASE_URL+'prism.webp')
tex.wrapS=tex.wrapT=T.RepeatWrapping
export const uniforms = {
 uTime:{value:0}, uQuality:{value:.65}, uDay:{value:1}, uDepth:{value:1}, uAir:{value:0},
 uGlow:{value:new T.Color()},uSun:{value:new T.Vector3()},uLight:{value:new T.Color()},
 uWater:{value:new T.Color()},uAbsorb:{value:new T.Vector3()}, uAtlas:{value:tex},
 uPulse:{value:new T.Vector4(0,0,0,-100)}, uForest:{value:0},uAurora:{value:0}
}
const clamp=T.MathUtils.smoothstep, temp=new T.Color(),temp2=new T.Color(),v=new T.Vector3()
export function grade(p:T.Vector3, index:number,dt:number,time:number,quality:number) {
 const [,water,light,glow,absorb,day,x]=grades[index]
 const u=uniforms, t=dt>0?1-Math.exp(-dt*1.35):1
 const forest=1-clamp(Math.hypot(p.x-42,p.z+23,p.y-2),7,36)
 const surface=clamp(p.y,28.8,31.2), depth=clamp(p.y,-46,6)
 const abyss=1-clamp(p.y,-54,-2)
 const daylight=day*(.004+.996*depth*depth)*(1-.78*forest)
 u.uTime.value=time
 u.uQuality.value=quality
 u.uDepth.value=depth
 u.uForest.value=forest
 u.uAir.value=surface
 u.uDay.value+=(daylight-u.uDay.value)*t
 u.uAurora.value+=((index===7?1:0)-u.uAurora.value)*t
 u.uGlow.value.lerp(temp.set(glow).lerp(temp2.set(0x67f7ff),forest*.6).lerp(temp2.set(0x52a4fc),abyss*.67),t)
 u.uSun.value.lerp(v.set(x,.76,-1).normalize(),t).normalize()
 u.uLight.value.lerp(temp.set(light).lerp(temp2.set(0xb59bff),forest*.7).multiplyScalar(daylight*1.72),t)
 u.uWater.value.lerp(temp.set(water).lerp(temp2.set(0x19184e),forest*.93).lerp(temp2.set(0x010516),abyss).multiplyScalar(.58+.42*depth),t)
 u.uAbsorb.value.lerp(v.fromArray(absorb).multiplyScalar(1+forest*.46),t)
}

export const shared = /* glsl */`
uniform float uTime,uQuality,uDay,uDepth,uAir,uForest,uAurora;
uniform vec3 uWater,uGlow,uLight,uSun,uAbsorb;
uniform vec4 uPulse;
uniform sampler2D uAtlas;
`
export const optics = shared + /* glsl */`
float impulse(vec3 p){
 float t=uTime-uPulse.w;
 if(t>3.) return 0.;
 float d=length(p-uPulse.xyz)-t*4.8;
 return exp(-d*d*3.-t*1.6);
}
float caustic(vec3 p){
 vec2 uv=(p.xz-uSun.xz*p.y/uSun.y)*.063;
 float a=texture2D(uAtlas,uv+uTime*vec2(.009,-.008)).g;
 if(uQuality<.25)return a*(.5+1.32*a);
 float b=texture2D(uAtlas,uv.yx*1.17+uTime*vec2(.005,.007)).g;
 return (a+b)*(.25+1.9*min(a,b));
}
vec3 skyColor(vec3 ray) {
 float glare=max(0.,dot(ray,uSun));
 vec3 shallow=vec3(.086,.29,.47)*uDay;
 return mix(shallow*1.34+uLight*.19,shallow*.32+uWater*.5,smoothstep(-.05,.74,ray.y))+
   uLight*(pow(glare,24.)*.32+pow(glare,620.)*2.);
}
// Forward scatter is evaluated along the view vector. Fragment distance truncates shafts.
vec3 scatter(vec3 lit,vec3 p) {
 vec3 delta=p-cameraPosition;
 float d=max(.001,length(delta));
 vec3 ray=delta/d;
 float f=max(dot(ray,uSun),0.);
 float air=uAir;
 float h=clamp(.61+ray.y*.93,0.,1.4);
 vec3 trans=exp(-mix(uAbsorb,vec3(.01,.008,.006),air)*d);
 vec3 haze=uWater*(.065+1.08*h*h)+uLight*(.002*h+.048*pow(f,9.)+.36*pow(f,48.));
 vec2 axis=vec2(ray.x-uSun.x/uSun.y*ray.y,ray.z-uSun.z/uSun.y*ray.y);
 vec2 proj=axis/(1.32+ray.y*.39)+cameraPosition.xz*.003;
 float fan=texture2D(uAtlas,proj*vec2(1.65,.18)+uTime*.002).r;
 if(uQuality>.24) fan+=.39*texture2D(uAtlas,proj*vec2(3.4,.15)-uTime*.003).r;
 float beam=pow(max(0.,fan-.34),2.)*(.003+f*f*.121);
 haze+=beam*(uLight*.61+uGlow*.04*uForest);
 vec3 fog=haze;
 if(air>0.)fog=mix(haze,skyColor(ray),air);
 return lit*trans + fog*(1.-trans) + impulse(p)*uGlow*.42*trans;
}
vec3 illuminate(vec3 color,vec3 p,vec3 n,float shine,float emission){
 vec3 view=normalize(cameraPosition-p);
 float facing=max(0.,dot(n,uSun));
 float rim=pow(1.-clamp(dot(view,n),0.,1.),4.);
 float skin=smoothstep(-35.,17.,p.y);
 float wet=1.-smoothstep(28.,31.,p.y);
 float pat=caustic(p)*wet;
 vec3 light=uLight*(.33+.67*skin);
 vec3 ambient=(.08+.28*(n.y*.5+.5))*(uWater+vec3(.045,.135,.21)*uDay)+vec3(.006,.009,.014);
 vec3 diffuse=ambient+light*(.038+facing*(.43+.58*pat));
 vec3 spec=light*pow(max(dot(n,normalize(view+uSun)),0.),mix(24.,85.,shine))*shine;
 // Two analytical reflection probes, sky and stained glass, blended by district.
 vec3 R=reflect(-view,n);
 float nave=(1.-smoothstep(13.,31.,length(p.xz-vec2(0.,-47.))))*uDay;
 vec3 probe=mix(uWater*.53,uLight*.18+uWater,clamp(.5+.5*R.y,0.,1.));
 if(uQuality>.24)probe+=nave*mix(uGlow,vec3(1.,.51,.19),smoothstep(-.45,.45,R.x))*
        pow(max(dot(R,normalize(vec3(.001,10.,-60.)-p)),.0),5.);
 vec3 bounce=probe*(rim+.13)*shine;
 vec3 F0=mix(vec3(.04),color,shine*shine);
 spec*=mix(vec3(1.),F0+(1.-F0)*rim,shine);
 diffuse+=uAir*vec3(.043,.058,.084)*(.86+.26*n.y);
 vec3 lit=color*(diffuse+emission)+spec+bounce;
 return scatter(lit,p);
}
`
