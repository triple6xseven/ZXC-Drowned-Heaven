import { District, type Finish, type Block } from './mesh'
import { sanctuary, cathedral } from './ruins'
import { forest, abyss, seabed, shoals } from './reef'
import { satellites, sky } from './sky'

const builders={ sanctuary, cathedral, forest, abyss, seabed, shoals, satellites, sky }
export type Area = keyof typeof builders
export type Job = { area:Area; fine:boolean; lean?:boolean }
export type Patch = {
  kind:Finish; positions:Float32Array; normals:Int16Array; colors:Float32Array; indices:Uint16Array|Uint32Array
  bounds:[number,number,number,number]
}
export type Result = Job & { patches:Patch[]; obstacles:Block[] }

export function generate(job:Job):Result {
  const d=new District(job.lean)
  builders[job.area](d,job.fine)
  const patches:Patch[]=[]
  for(const kind of ['stone','gold','leaf','rock','light','sand'] as const){
    const batch=d[kind]
    if(!batch.i.length) continue
    const g=batch.finish()
    const { center, radius }=g.boundingSphere!
    // Both the bounds and the packed vertex normals travel with the patch.
    // The main thread can attach it without scanning its vertices again.
    const source=g.attributes.normal.array
    const normals=new Int16Array(source.length)
    for(let i=0;i<source.length;i++) normals[i]=Math.round(source[i]*32767)
    patches.push({kind,positions:g.attributes.position.array as Float32Array,normals,
      bounds:[center.x,center.y,center.z,radius+(kind==='leaf'?.4:0)],
      colors:g.attributes.color.array as Float32Array,indices:g.index!.array as Uint16Array|Uint32Array})
  }
  return {...job,patches,obstacles:d.obstacles}
}
