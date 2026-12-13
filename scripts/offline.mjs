import { readdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
const files=(await readdir('dist',{recursive:true,withFileTypes:true}))
 .filter(f=>f.isFile() && f.name!=='sw.js')
 .map(f=>(f.parentPath+'/'+f.name).replaceAll('\\','/').replace(/^dist\//,'')).sort()
const source=await readFile('scripts/worker.js','utf8')
const hash=createHash('sha256').update(source)
const inventory=[]
for (const path of files) {
 const buf=await readFile('dist/'+path)
 hash.update(path).update(buf)
 inventory.push({path,bytes:buf.length})
}
const version=hash.digest('hex').slice(0,14)
await writeFile('dist/sw.js','const version='+JSON.stringify(version)+', inventory='+JSON.stringify(inventory)+';\n'+source)
console.log(version,inventory)
