import { generate, type Job } from './generate'

self.onmessage = (event:MessageEvent<Job>)=>{
  const result=generate(event.data)
  const transfer:Transferable[]=[]
  for(const p of result.patches) transfer.push(p.positions.buffer,p.colors.buffer,p.normals.buffer,p.indices.buffer)
  self.postMessage(result,{transfer})
}
