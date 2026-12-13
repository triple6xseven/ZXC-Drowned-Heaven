import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
const base='https://triple6xseven.github.io/ZXC-Drowned-Heaven/'
const worker=await readFile('dist/sw.js','utf8')
const inventory=JSON.parse(worker.match(/inventory=(\[.*\]);/)[1])
const cache=new Set(inventory.map(f=>new URL(f.path,base).href))
const html=await readFile('dist/index.html','utf8')
const manifest=JSON.parse(await readFile('dist/manifest.webmanifest','utf8'))
assert.equal(manifest.display,'standalone')
for(const k of ['id','scope','start_url'])assert.equal(new URL(manifest[k],base).href,base)
for(const [,url] of html.matchAll(/(?:src|href)="([^"]+)"/g))assert(cache.has(new URL(url,base).href),url)
for(const file of manifest.icons)assert(cache.has(new URL(file.src,base).href))
for(const size of [180,192,512]){
 const png=await readFile('dist/icons/ray-'+size+'.png')
 assert.equal(png.readUInt32BE(16),size)
 assert.equal(png.readUInt32BE(20),size)
}
const glb=await readFile('dist/world/seraph.glb')
assert.equal(glb.subarray(0,4).toString(),'glTF')
assert.equal(glb.readUInt32LE(8),glb.length)
const remote=process.argv.includes('--public')
let bytes=0, estimate=0, transfer=0
const sha=b=>createHash('sha256').update(b).digest('hex')
const files=inventory.concat({path:'sw.js',bytes:Buffer.byteLength(worker)})
for(const {path,bytes:length} of files) {
 const file=await readFile('dist/'+path)
 assert.equal(file.byteLength,length)
 assert(new URL(path,base).href.startsWith(base))
 bytes+=length
 estimate+=Math.min(length,gzipSync(file).length)
 if(remote){
   const url=new URL(path==='index.html'?'':path,base)
   const response=await fetch(url,{headers:{'cache-control':'no-cache'}})
   assert.equal(response.status,200,url.href)
   assert.equal(response.url,url.href)
   const payload=Buffer.from(await response.arrayBuffer())
   assert.equal(sha(payload),sha(file),path+' integrity')
   const headerSize=Number(response.headers.get('content-length'))
   transfer+=headerSize||0
   console.log(response.status,path,response.headers.get('content-type'),response.headers.get('content-encoding')||'identity',headerSize)
 }
}
console.log({files:files.length,unpackedBytes:bytes,estimatedCompressedBytes:estimate,sumContentLength:transfer})
