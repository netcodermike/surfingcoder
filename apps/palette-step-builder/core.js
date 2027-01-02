'use strict';

function channels(hex){
  if(typeof hex!=='string'||!/^#[a-f0-9]{6}$/i.test(hex))throw new Error('Expected #RRGGBB')
  return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255)
}
const linear=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4
const srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055
function luminance(color) {
  const [red,green,blue] = channels(color).map(linear)
  return .2126*red+.7152*green+.0722*blue
}
function contrastRatio(first, second) {
  return (Math.max(first,second)+.05)/(Math.min(first,second)+.05)
}
function analyze({start,end,steps,background}){
  if(!Number.isInteger(steps)||steps<2||steps>32)throw new Error('Use 2–32 steps')
  const a=channels(start).map(linear),b=channels(end).map(linear)
  const ground = background === undefined ? null : luminance(background)
  const swatches=Array.from({length:steps},(_,i)=>{
    const t=i/(steps-1),values=a.map((x,j)=>x+(b[j]-x)*t)
    const color='#'+values.map(v=>Math.round(255*srgb(v)).toString(16).padStart(2,'0')).join('')
    const light = luminance(color)
    const swatch = {color,luminance:Number(light.toFixed(6))}
    if (ground !== null) swatch.contrastRatio = Number(contrastRatio(light,ground).toFixed(3))
    return swatch
  })
  const report = {colors:swatches.map(x=>x.color),count:swatches.length,swatches}
  if (ground !== null) report.background = background.toLowerCase()
  return report
}

if (typeof module !== 'undefined') module.exports = analyze;
