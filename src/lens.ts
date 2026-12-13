import * as T from 'three'
import { shared, uniforms } from './optics'

export class Lens {
 private target:T.WebGLRenderTarget
 private plane:T.Mesh<T.PlaneGeometry,T.ShaderMaterial>
 private camera=new T.OrthographicCamera(-1,1,1,-1,0,2)
 private size=new T.Vector2()
 private gl:T.WebGLRenderer
 private hdr:boolean
 constructor(gl:T.WebGLRenderer){
   this.gl=gl
   this.hdr=gl.extensions.has('EXT_color_buffer_float')||gl.extensions.has('EXT_color_buffer_half_float')
   this.target=new T.WebGLRenderTarget(1,1,{type:this.hdr?T.HalfFloatType:T.UnsignedByteType,depthBuffer:true})
   this.plane=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
     uniforms:{...uniforms,frame:{value:this.target.texture},pixel:{value:new T.Vector2()},motion:{value:1}},
     depthWrite:false,depthTest:false,
     vertexShader:`varying vec2 vUV;void main(){vUV=uv;gl_Position=vec4(position.xy,0.,1.);}`,
     fragmentShader:shared+`
     uniform sampler2D frame;
     uniform vec2 pixel;
     uniform float motion;
     varying vec2 vUV;
     vec3 tone(vec3 x){
      return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);
     }
     vec3 sampleAt(vec2 uv){return texture2D(frame,uv).rgb;}
     void main(){
       vec2 p=vUV-.5;
       vec2 uv=vUV+motion*(1.-uAir)*.00096*sin(vec2(13.,18.)*vUV.yx+uTime*vec2(.48,.62));
       vec3 c=sampleAt(uv);
       vec2 a=vec2(pixel.x,0.),b=vec2(0.,pixel.y);
       if(uQuality>.22){
         vec3 nearColor=(sampleAt(uv-a)+sampleAt(uv+a)+sampleAt(uv-b)+sampleAt(uv+b))*.25;
         c=max(vec3(0.),c+(c-nearColor)*.21);
         vec2 radius=pixel*4.;
         vec3 glow=(sampleAt(uv+radius)+sampleAt(uv-radius)+sampleAt(uv+vec2(-radius.x,radius.y))+sampleAt(uv+vec2(radius.x,-radius.y)))*.25;
         c+=max(vec3(0.),glow-.58)*.17;
         if(uQuality>.73) {
          vec3 farColor=(sampleAt(uv-9.*a)+sampleAt(uv+9.*a)+sampleAt(uv-9.*b)+sampleAt(uv+9.*b))*.25;
          c+=max(vec3(0.),farColor-.48)*.09;
         }
       }
       float vig=1.-dot(p,p)*1.12;
       c=tone(c*vig*1.04);
       c=mix(vec3(dot(c,vec3(.21,.72,.07))),c,1.055);
       gl_FragColor=vec4(max(c,vec3(.00001)),1.);
       #include <colorspace_fragment>
     }`
   }))
   gl.info.autoReset=false
 }
 resize(w:number,h:number,scale:number){
   const ratio=Math.min(1.6,Math.max(scale,Math.min(window.devicePixelRatio,scale+.12,1.37)),Math.sqrt(2350000/(w*h)))
   this.gl.setSize(Math.round(w*ratio),Math.round(h*ratio),false)
   const r=Math.min(scale,ratio)
   this.size.set(Math.round(w*r),Math.round(h*r))
   this.target.setSize(this.size.x,this.size.y)
   this.plane.material.uniforms.pixel.value.set(1/this.size.x,1/this.size.y)
 }
 draw(scene:T.Scene,camera:T.PerspectiveCamera,comfort:boolean){
   this.plane.material.uniforms.motion.value=comfort?0:1
   const gl=this.gl
   gl.info.reset()
   gl.setRenderTarget(this.target)
   gl.render(scene,camera)
   gl.setRenderTarget(null)
   gl.render(this.plane,this.camera)
 }
 get pixels(){return [this.size.x,this.size.y]}
 get bytes(){return this.size.x*this.size.y*(this.hdr?12:8)+this.gl.domElement.width*this.gl.domElement.height*4}
 dispose(){this.plane.geometry.dispose();this.plane.material.dispose();this.target.dispose()}
}
