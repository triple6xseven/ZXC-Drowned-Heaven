import {createServer} from 'vite'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {Vector3} from 'three'

const vite=await createServer({
  configFile:false, appType:'custom', logLevel:'error',
  server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}
})
const hash=data=>createHash('sha256').update(data).digest('hex')
try{
  const {generate}=await vite.ssrLoadModule('/src/geo/generate.ts')
  const {benchmarkPose}=await vite.ssrLoadModule('/src/pilot/route.ts')
  const p=new Vector3(),axis=new Vector3(),repeat=new Vector3(),repeatAxis=new Vector3()
  for(let i=0;i<3601;i++){
    benchmarkPose(i/60,p,axis)
    benchmarkPose(i/60+60,repeat,repeatAxis)
    assert(p.distanceTo(repeat)<1e-8 && axis.distanceTo(repeatAxis)<1e-8)
    assert(Math.abs(axis.length()-1)<1e-6)
  }
  for(const area of ['sanctuary','cathedral','shoals','forest','abyss','sky','seabed','satellites']){
    const proxies=[],tris=[]
    for(const options of [{fine:false},{fine:true,lean:true},{fine:true}]){
      const built=generate({area,...options})
      const repeated=generate({area,...options})
      let triangles=0
      for(const [idx,patch] of built.patches.entries()){
        const {positions,normals,colors,bounds,indices}=patch
        assert(positions.length===colors.length && positions.length===normals.length)
        const [x,y,z,r]=bounds
        for(let i=0;i<positions.length;i+=3){
          assert(Math.hypot(positions[i]-x,positions[i+1]-y,positions[i+2]-z)<=r+.0001)
        }
        for(const key of ['indices','positions','normals','colors']){
          assert(patch[key].every(Number.isFinite))
          assert.equal(hash(patch[key]),hash(repeated.patches[idx][key]))
        }
        for(const i of indices)assert(i<positions.length/3)
        triangles+=indices.length/3
      }
      assert(triangles>0)
      tris.push(triangles)
      proxies.push(built.obstacles)
    }
    assert.deepEqual(proxies[1],proxies[2])
    console.log(area,'triangles (distant, lean, detailed)',tris)
  }
}finally{await vite.close()}
