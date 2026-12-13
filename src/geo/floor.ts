import { sin, hypot, ease } from './mesh'
export const width=86, length=74
export function floor(x:number,z:number) {
  const trench=ease((35-hypot(x-40,z+64))/15)
  const s=sin(.22*x+.12*z)+.61*sin(.29*z+sin(.46*x))+.21*sin(.86*x+.39*z)
  return -4.1 + s*(.4+1.6*ease((Math.abs(x)-6)/16))-108*trench
}

// Interpolate the identical diagonal used by Batch.grid at the trench wall.
export function floorAt(x:number,z:number){
  const u=(x+120)*width/248, v=(76-z)*length/228
  const i=Math.floor(u),j=Math.floor(v)
  const tx=u-i,tz=v-j, dx=248/width,dz=228/length
  const x0=-120+i*dx,z0=76-j*dz
  const a=floor(x0,z0),b=floor(x0+dx,z0-dz)
  if(tx>tz)return a*(1-tx)+b*tz+floor(x0+dx,z0)*(tx-tz)
  return a*(1-tz)+b*tx+floor(x0,z0-dz)*(tz-tx)
}
