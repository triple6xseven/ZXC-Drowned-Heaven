import { DoubleSide, ShaderMaterial } from 'three'
import { optics, uniforms } from '../optics'

export type Species = 'manta' | 'whale' | 'jelly' | 'fish'

const varyings = /* glsl */ `
varying vec3 vBody;
varying vec3 vTissue;
varying vec3 vPositionSea;
varying vec3 vNormalSea;
varying vec3 vTraits;
`

const vertexShader = /* glsl */ `
uniform float uTime;
attribute vec3 tissue;
${varyings}
void main() {
  vec3 p = position, n = normal;
  vTissue = tissue;
  vTraits = instanceColor;
  vBody = position;
  float t = uTime;
  float phi = instanceColor.x;
#ifdef MANTA
  float span = abs(p.z);
  float sweep = t * 1.59 + phi + 2.2 * p.x - span * 1.86;
  float bend = .58 * sin(sweep) * sqrt(span);
  p.y += span * bend + .004 * cos(t * 2.4 + phi);
  p.z *= 1. - .42 * bend * bend;
  p.x -= .055*span*span*(1.+cos(sweep));
  n.z -= n.y * sign(position.z) * (1.5*bend - 1.08*span*sqrt(span)*cos(sweep));
  float tail = max(-p.x-.29,0.);
  p.z += tail * tail * .17 * sin(1.7*t+phi+6.*p.x);
  p.y += tail * .11 * sin(1.3*t+phi+4.*p.x);
#endif
#ifdef WHALE
  float stroke = t*.91 + phi + 3.8*p.x;
  float tail = max(.26-p.x,0.);
  float amplitude = .174 * pow(tail,1.52);
  p.y += sin(stroke)*amplitude;
  p.z += .074 * tail * tail * cos(stroke*.77);
  n.x += n.y*(.264*sqrt(tail)*sin(stroke)-amplitude*3.8*cos(stroke));
  if(abs(tissue.x-2.)<.1) {
    p.y += .085*tissue.y*sin(t*.71+phi+.6*sign(p.z));
  }
  p.y *= 1. + .018 * sin(t*1.1 + phi);
#endif
#ifdef JELLY
  float timer = t * (1.37 + .31*instanceColor.y) + phi;
  float pulse = sin(timer + .83*p.y);
  p.xz *= 1.+(.108-.052*clamp(p.y,-1.,1.))*pulse;
  p.y = p.y * (1.-.104*pulse) + .106*cos(timer);
  float fall = max(-position.y-.16,0.);
  p.x += fall * (.116*sin(p.y*1.77 + timer*.82) - .111);
  p.z += fall * .084*cos(p.y*1.2 + timer*.87 + .67*p.x);
  n.y += .16*pulse;
#endif
#ifdef FISH
  float beat = t*(8.4 + 1.7*sin(phi)) + phi + p.x*7.9;
  float rear = .3-p.x;
  p.z += .15 * rear*rear * sin(beat);
  n.x += .3 * n.z * rear * (sin(beat)-3.95*rear*cos(beat));
  if(tissue.x>2.5) p.z += .038*tissue.z * sin(beat+.6);
  p.y *= 1.+.014*cos(beat);
  if(abs(instanceColor.y-2.)<.1) {
    p.y *= 1.68;
    if(abs(tissue.x-2.)<.1) p.y+=.16*tissue.z;
  }
#endif
  vPositionSea = (instanceMatrix * vec4(p,1.)).xyz;
  vNormalSea = mat3(instanceMatrix) * n;
  gl_Position = projectionMatrix * viewMatrix * vec4(vPositionSea,1.);
}
`

const fragmentShader = /* glsl */ `
${optics}
${varyings}
float freckle(vec2 p, float radius) {
  vec2 q = floor(p);
  vec2 rnd = fract(sin(vec2(dot(q,vec2(23.4,47.2)),dot(q,vec2(51.5,15.8))))*3542.);
  return 1.-smoothstep(radius*.5,radius,distance(fract(p),.2+.6*rnd));
}
void main() {
  vec3 p = vBody;
  vec3 viewSea = normalize(cameraPosition-vPositionSea);
  vec3 normalSea = normalize(vNormalSea + vec3(1e-7));
  if(dot(normalSea,viewSea)<0.) normalSea = -normalSea;
  float part = vTissue.x, t = uTime, seed = vTraits.x;
  float rimSea = 1.-max(0.,dot(normalSea,viewSea));
  float shine = .36, emission = 0., opacity = 1.;
  vec3 albedo = vec3(.1);
#ifdef MANTA
  float span = abs(p.z);
  float throat = smoothstep(.034,.12,span);
  float black = smoothstep(.018,.087,span+.18*p.x);
  float pale = smoothstep(-.012,.003, -p.y-.024*span*span+.028*span*span*span);
  float mask = 1.-smoothstep(.13,.75,span + .17*sin(p.x*19.));
  float scarf = smoothstep(.06,.24,p.x+.43*span) * (1.-smoothstep(.20,.29,p.x+.07*span)) *
    (1.-smoothstep(.35,.68,span)) * black;
  float dots = freckle(p.xz*26.,.18)*(1.-smoothstep(.19,.35,span+p.x*.2));
  albedo = mix(vec3(.015,.039,.068),vec3(.69,.85,.85),
    max(.87*scarf,pale*(.46+.54*mask)));
  albedo *= 1.-.69*dots*throat;
  if (part > .5) albedo = vec3(.016,.039,.066);
  if (abs(part-1.)<.1) albedo += .56*(1.-smoothstep(.23,.41,abs(vTissue.z-.41)));
  if (abs(part-3.)<.1) {
    shine=.9;
    albedo = mix(vec3(.002,.006,.007),vec3(.46,.29,.1),smoothstep(.67,.83,rimSea));
  }
  float stars = freckle(p.xz*42.,.12) * smoothstep(.09,.27,span);
  float tracer = smoothstep(.967,1.,sin(74.*span+12.*p.x-t*1.8))*(1.-pale);
  albedo += vec3(.18,.61,.68)*(.67*stars+.04*tracer);
  emission = .22*stars;
  shine += .19;
#endif
#ifdef WHALE
  float under = 1.-smoothstep(-.039,-.019,p.y+.009*cos(16.*p.x));
  float pleats = pow(abs(cos(p.z*212.+sin(p.x*11.)*.7)),7.) * smoothstep(.18,.61,p.x);
  float throat = smoothstep(-.26,.41,p.x) * under;
  vec3 belly = vec3(.44,.55,.57)*(1.-pleats*.39);
  albedo = mix(vec3(.023,.055,.083),belly,throat);
  float freckles = freckle(p.xy*80.+p.z*8.,.23);
  albedo += .042*freckles + .016*sin(98.*p.x+sin(28.*p.z)*5.+p.y*24.);
  if(abs(part-2.)<.1) albedo = mix(vec3(.047,.11,.14),belly,smoothstep(.05,.81,vTissue.y));
  if(abs(part-1.)<.1) albedo = vec3(.025,.048,.077)+.041*vTissue.y;
  if(part>2.5) {albedo = vec3(.004,.006,.008); shine=.8;}
  if(vTraits.y>.5) {
    float markings = pow(abs(cos(40.*p.x - sin(12.*p.z+51.*p.y))),19.);
    float choir = .09 + .91 * pow(.5+.5*cos(p.x*6.-t*.79+seed),4.);
    float lit = choir * (freckles+.43*markings+rimSea*rimSea*.61);
    albedo += (vec3(.04,.44,.73)+uGlow*.43)*lit;
    emission = lit*1.46;
  }
#endif
#ifdef JELLY
  float pulse = .5+.5*cos(p.y*3.6-t*2.1-seed);
  float angle = atan(p.z,p.x);
  float fluting = cos(12.*angle+.42*sin(16.*p.y+seed));
  float veins = smoothstep(.94,1.,fluting);
  float lace = smoothstep(.79,.99,cos(32.*angle+sin(p.y*22.)*2.+t*.37));
  vec3 blue = mix(vec3(.067,.51,.89), vec3(.58,.13,.77), vTraits.y);
  vec3 pigment = mix(blue,vec3(.11,.88,.72),.87*smoothstep(.74,.97,vTraits.y));
  pigment += .18*uGlow;
  float glow = .18+.27*pulse;
  float thickness = rimSea*rimSea;
  if(part<.5){
    float edge = smoothstep(.888,.98,vTissue.y);
    float ring = smoothstep(.975,.998,cos(22.*p.y+.86*fluting+t*.31));
    glow += .48*veins+.12*lace+.64*ring*pulse+edge*.69+thickness*.84;
    opacity = .17+.42*thickness+.29*veins+.30*edge+.09*lace;
  } else if(part<1.5) {
    glow += .58*lace+.4*veins;
    opacity = .29+.29*lace;
  } else if(part<2.5) {
    glow += .55*pow(.5+.5*sin(p.y*27.+seed),4.)+.39*thickness;
    opacity = .67*(1.-smoothstep(.54,1.,vTissue.y));
  } else {
    glow += pulse*.84;
    opacity = .72*(1.-smoothstep(.45,1.,vTissue.y));
  }
  vec3 jellyLight = pigment * glow * 1.46 + vec3(.63,.91,1.)*glow*glow*.23;
  vec3 colorSea = scatter(jellyLight, vPositionSea);
  gl_FragColor = vec4(colorSea,opacity*vTraits.z*smoothstep(.15,.83,distance(cameraPosition,vPositionSea)));
  return;
#endif
#ifdef FISH
  float gold = vTraits.y;
  float line = 1.-smoothstep(.006,.026,abs(p.y-.047+.025*p.x));
  float counter = smoothstep(-.13,.098,p.y);
  albedo = mix(vec3(.79,.87,.82),vec3(.014,.097,.15),counter);
  albedo += vec3(.38,.21,.03)*line;
  if(gold>.5) {
    albedo = mix(vec3(.98,.56,.11),vec3(.62,.094,.018),counter);
    if(gold>1.5) {
      float bars = sin(26.*p.x+3.1*p.y);
      albedo = mix(vec3(.016,.054,.083),vec3(.89,.88,.67),smoothstep(.16,.29,bars));
      albedo = mix(albedo,vec3(.96,.54,.026),smoothstep(.07,.11,p.y));
    }
    if(gold>2.5) {
      albedo = vec3(.016,.061,.16)+uGlow*(.12+line*.87);
      emission = 1.37*line+.42;
    }
  }
  if(part>.5) {
    albedo = mix(albedo,vec3(.87,.64,.084),.65);
    if(gold>2.5) albedo = uGlow*.56;
  } else {
    float eye = length(p.xy-vec2(.332,.018));
    albedo = mix(vec3(.007,.009,.01),albedo,smoothstep(.025,.034,eye));
  }
  shine = .64;
#endif
  gl_FragColor = vec4(illuminate(max(vec3(.001),albedo),vPositionSea,normalSea,shine,emission),opacity);
}
`

export function skin(species: Species) {
  const jelly = species === 'jelly'
  const material = new ShaderMaterial({
    name: species, uniforms, defines: { [species.toUpperCase()]: 1 },
    vertexShader, fragmentShader, side: DoubleSide, transparent: jelly, depthWrite: !jelly
  })
  material.forceSinglePass = true
  return material
}
