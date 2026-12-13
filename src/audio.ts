import { Quaternion, Vector3 } from 'three'
import type { PerspectiveCamera } from 'three'

type Voice = {name:string, position:Vector3, radius:number}
type Banks = {music:GainNode, sea:GainNode, calls:GainNode, wash:BiquadFilterNode,
  drift:GainNode, choir:StereoPannerNode, pad:OscillatorNode[], bell:GainNode}

const { min, max, sin, cos }=Math
const pitch=[110,98,123.47,82.41,110,92.5,65.41,130.81]
const clamp=(x:number)=>max(0,min(1,x))
const approach=(p:AudioParam,value:number,t:number,seconds=.28)=>p.setTargetAtTime(value,t,seconds)

function bus(c:AudioContext,out:AudioNode,value=0){
  const node=c.createGain()
  node.gain.value=value
  node.connect(out)
  return node
}

function tone(c:AudioContext,out:AudioNode,frequency:number){
  const o=c.createOscillator()
  o.type='sine'
  o.frequency.value=frequency
  o.connect(out)
  o.start()
  return o
}

// The ripple, song and bells use scheduled envelopes. Sources and gain nodes
// are disconnected at the end of each phrase, including when a page resumes.
function note(c:AudioContext,out:AudioNode,start:number,hz:number,peak:number,
  endHz:number,seconds:number,volume:number,rise:number){
  const gain=bus(c,out)
  const o=c.createOscillator()
  o.type='sine'
  o.frequency.setValueAtTime(hz,start)
  o.frequency.exponentialRampToValueAtTime(peak,start+seconds*.48)
  o.frequency.exponentialRampToValueAtTime(endHz,start+seconds)
  gain.gain.setValueAtTime(0,start)
  gain.gain.linearRampToValueAtTime(volume,start+rise*seconds)
  gain.gain.exponentialRampToValueAtTime(.00001,start+seconds)
  o.connect(gain)
  o.start(start)
  o.stop(start+seconds+.04)
  o.onended=()=>{o.disconnect();gain.disconnect()}
}

function build(c:AudioContext):Banks {
  const music=bus(c,c.destination), sea=bus(c,c.destination),calls=bus(c,c.destination)
  const choir=c.createStereoPanner()
  choir.connect(calls)
  const echo=c.createDelay(1)
  echo.delayTime.value=.713
  const soft=bus(c,calls,.27)
  echo.connect(soft)
  soft.connect(echo)
  choir.connect(echo)

  // Two decorrelated bands of current from a locally synthesized stereo loop.
  const length=Math.floor(c.sampleRate*5.7)
  const noise=c.createBuffer(2,length,c.sampleRate)
  let seed=0x5c71
  for(let ch=0;ch<2;ch++) {
    const data=noise.getChannelData(ch)
    for(let i=0;i<length;i++) data[i]=(seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1
  }
  const hiss=c.createBufferSource()
  hiss.buffer=noise
  hiss.loop=true
  const wash=c.createBiquadFilter()
  wash.type='lowpass'
  wash.frequency.value=345
  wash.Q.value=.31
  hiss.connect(wash)
  wash.connect(sea)
  const deep=c.createBiquadFilter()
  deep.type='bandpass'
  deep.frequency.value=81
  deep.Q.value=1.6
  const drift=bus(c,sea,1)
  hiss.connect(deep)
  deep.connect(drift)
  hiss.start()
  const bell=bus(c,music,.35)
  const pad=[1,1.501,2.003,2.996,.499].map((multiple,i)=>{
    const pan=c.createStereoPanner()
    pan.pan.value=sin(17*i)*.56
    pan.connect(music)
    const voice=bus(c,pan,[.088,.052,.044,.027,.039][i])
    const swell=c.createOscillator()
    swell.frequency.value=.021+.007*i
    const lfo=c.createGain()
    lfo.gain.value=voice.gain.value*.52
    lfo.connect(voice.gain)
    swell.connect(lfo)
    swell.start()
    return tone(c,voice,multiple*110)
  })
  return {music,sea,calls,wash,choir,pad,drift,bell}
}

export class Soundscape {
  private context?:AudioContext
  private banks?:Banks
  private whale?:Voice
  private readonly head=new Quaternion()
  private readonly relative=new Vector3()
  private lastPreset=-1
  private nextSong=7
  private nextBubble=2
  private nextBell=4
  private nextUpdate=0
  private seed=0x42351
  private muted=false
  private failed=false
  get state(){return this.context?.state??(this.failed?'unavailable':'locked')}

  // Called directly from a trusted gesture, never from the render loop.
  unlock(){
    if(!this.context){
      try{
        this.context=new AudioContext({latencyHint:'playback'})
        this.banks=build(this.context)
      }catch{
        this.failed=true
        this.dispose()
        return
      }
    }
    this.resume()
  }
  pause(){void this.context?.suspend().catch(()=>{})}
  resume(){
    if(this.context && !document.hidden && this.context.state!=='running')
      void this.context.resume().catch(()=>{})
  }
  private random(){return (this.seed=Math.imul(1664525,this.seed)+1013904223>>>0)/4294967296}

  update(_dt:number,camera:PerspectiveCamera,heroes:Voice[],preset:number,music:number,ambience:number,creatures:number){
    const c=this.context,b=this.banks
    if(!c||!b||c.state!=='running')return
    const t=c.currentTime
    const silent=music+ambience+creatures===0
    if(silent!==this.muted){this.muted=silent;this.nextUpdate=0}
    if(t<this.nextUpdate)return
    this.nextUpdate=t+.12
    const eye=camera.position
    const depth=clamp((30-eye.y)/72)
    const forest=clamp(1-eye.distanceTo(this.relative.set(42,4,-23))/24)
    const nave=clamp(1-eye.distanceTo(this.relative.set(0,7,-44))/23)
    const air=clamp((eye.y-28)/4)
    const root=pitch[preset]
    const dark=clamp(.65*depth+(preset===6?.67:preset===3?.28:0))
    const fade=silent?.018:.13
    approach(b.music.gain,.48*music*(1-.5*dark),t,fade)
    approach(b.sea.gain,.94*ambience*(1-.38*dark),t,fade)
    if(!this.whale||silent)approach(b.calls.gain,.62*creatures,t,fade)
    if(silent)return

    if(this.lastPreset!==preset){
      this.lastPreset=preset
      const ratios=[1,1.501,2.003,2.996,.499]
      for(let i=0;i<b.pad.length;i++)approach(b.pad[i].frequency,ratios[i]*root,t,1.25)
    }
    approach(b.wash.frequency,(445+air*716+forest*173+sin(t*.19)*63)*(1-dark*.66),t,.7)
    approach(b.drift.gain,.84+depth*.59+cos(t*.37)*.29,t,.65)
    approach(b.bell.gain,.32+.43*forest+.34*nave,t,.62)
    if(t>this.nextBell){
      this.nextBell=t+4+this.random()*7
      if(music>0){
        const frequency=root*[2,3,4,4.5,5,6][Math.floor(this.random()*6)]
        note(c,b.bell,t,frequency,frequency,frequency*.999,8,.164,.18)
        note(c,b.bell,t+.53,frequency*1.003,frequency*1.003,frequency,9,.096,.31)
      }
    }
    if(t>this.nextBubble){
      this.nextBubble=t+1.6+this.random()*4.7
      if(ambience>0&&air<.9){
        const n=1+Math.floor(this.random()*4)
        for(let i=0;i<n;i++){
          const f=385+this.random()*614
          note(c,b.sea,t+.12*i,f,f*1.28,f*1.42,.16+this.random()*.21,.014*(1-dark*.84)*(1-air),.14)
        }
      }
    }
    if(t>this.nextSong){
      let nearest=Infinity
      for(const h of heroes){
        if(!h.name.includes('Whale'))continue
        const d=h.position.distanceToSquared(eye)
        if(d<nearest){this.whale=h;nearest=d}
      }
      this.nextSong=t+18+this.random()*26
      if(creatures>0 && this.whale){
        const key=98+this.random()*41
        const length=4.8+this.random()*2.9
        const peak=1.41+this.random()*.57
        for(let i=1;i<=3;i++)
          note(c,b.choir,t,key*i,key*peak*i,key*.86*i,length,.22/(i*i),.43)
        note(c,b.choir,t+length*.74,key*2,key*1.26,key*1.64,4,.094,.36)
      }
    }
    if(this.whale){
      const offset=this.relative.subVectors(this.whale.position,eye)
      const distance=offset.length()
      offset.applyQuaternion(this.head.copy(camera.quaternion).invert())
      approach(b.choir.pan,offset.x/(distance+1)*.84,t,.17)
      approach(b.calls.gain,creatures*(.17+.54/(1+distance*.062)),t,fade)
    }
  }

  dispose(){
    void this.context?.close().catch(()=>{})
    this.context=undefined
    this.banks=undefined
  }
}
