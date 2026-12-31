'use strict';

function midpoint(a,b) {
  const total=a+b;
  return Number.isFinite(total) ? total/2 : a/2+b/2;
}

function analyze({values,window}) {
 if(!Array.isArray(values)||!values.length||!values.every(Number.isFinite)||!Number.isSafeInteger(window)||window<1||window%2!==1||window>10001)throw Error('Supply finite samples and an odd positive window up to 10001')
 const half=(window-1)/2
 const filtered=values.map((_,i)=>{const part=values.slice(Math.max(0,i-half),i+half+1).sort((a,b)=>a-b);const middle=Math.floor(part.length/2);return part.length%2?part[middle]:midpoint(part[middle-1],part[middle])})
 let peakChangeIndex = null, maximum = 0
 values.forEach((value, i) => {
   const delta = Math.abs(value - filtered[i])
   if (delta > maximum) {
     maximum = delta
     peakChangeIndex = i
   }
 })
 return {peakChangeIndex,filtered,changedIndices:values.flatMap((value,i)=>value===filtered[i]?[]:[i])}
}

if (typeof module !== 'undefined') module.exports = analyze;
