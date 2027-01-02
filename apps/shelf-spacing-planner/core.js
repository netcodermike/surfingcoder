'use strict';

function analyze({width,minimumGap,items}) {
  if (![width,minimumGap].every(Number.isFinite) || width <= 0 || minimumGap < 0 ||
      !Array.isArray(items) || !items.length || items.some(item=>!item.name?.trim() || !Number.isFinite(item.width) || item.width <= 0)) {
    throw new Error('Invalid shelf size, gap, or item')
  }
  const used = items.reduce((total,item)=>total+item.width,0)
  const required = used + minimumGap * (items.length + 1)
  if (!Number.isFinite(required)) throw new Error('Shelf dimensions exceed the supported range')
  const requiredWidth = Number(required.toFixed(4))
  const tolerance = Number.EPSILON * required * (items.length + 1)
  if (required - width > tolerance) return {requiredWidth, fits:false, extraWidth:Number((required-width).toFixed(4)), positions:[]}
  const gap = Math.max(minimumGap, (width-used)/(items.length+1))
  let offset = gap
  const positions = items.map(item=>{
    const start = offset
    offset += item.width+gap
    return Number(start.toFixed(4))
  })
  return {requiredWidth, fits:true,gap:Number(gap.toFixed(4)),positions}
}

if (typeof module !== 'undefined') module.exports = analyze;
