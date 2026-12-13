import sharp from 'sharp'
import {writeFile} from 'node:fs/promises'
// A ray rising against the midnight sun. The emblem is mirrored around the tail.
const wing='M256 213Q229 205 208 224C158 235 99 167 57 178C116 194 114 255 198 286Q227 311 243 305L256 382L256 212Z'
const filigree='M244 228Q210 254 128 210Q160 246 220 257L245 284Q226 252 244 228Z'
const mark=`<g fill="url(#pearl)"><path d="${wing}"/><path d="${wing}" transform="translate(512) scale(-1 1)"/></g>
<g fill="#025864"><path d="${filigree}"/><path d="${filigree}" transform="translate(512) scale(-1 1)"/></g>
<path d="M253 320Q257 395 286 427Q263 397 259 317" fill="#fcdeb0"/>
<path d="M256 135L261 159L280 164L261 169L256 194L251 169L232 164L251 159Z" fill="#fff0bd"/>`
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 512 512">
<defs>
<radialGradient id="depth" cy=".35"><stop stop-color="#177e86"/><stop offset=".6" stop-color="#043e4e"/><stop offset="1" stop-color="#011320"/></radialGradient>
<linearGradient id="pearl" x2="0%" y2="100%"><stop stop-color="#ffe2a1"/><stop offset=".3" stop-color="#fff5da"/><stop offset=".65" stop-color="#82f7ed"/><stop offset="1" stop-color="#2c899d"/></linearGradient>
</defs>
<rect width="512" height="512" fill="url(#depth)"/>
<circle cx="256" cy="248" r="151" fill="none" stroke="#dcbb7b" stroke-width="3"/>
<circle cx="256" cy="248" r="143" fill="none" stroke="#f4dc8c" stroke-dasharray="2 13" stroke-width="2"/>
${mark}</svg>`
await writeFile('public/icons/mark.svg',svg+'\n')
for(const size of [180,192,512]) await sharp(Buffer.from(svg)).resize(size,size).png({palette:true,colours:224}).toFile('public/icons/ray-'+size+'.png')
