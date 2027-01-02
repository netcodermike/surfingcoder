'use strict';

function analyze({source,target,mode}) {
 const valid=pair=>Array.isArray(pair)&&pair.length===2&&pair.every(x=>Number.isFinite(x)&&x>0)
 if(!valid(source)||!valid(target)||!['contain','cover'].includes(mode))throw Error('Supply positive source and target dimensions and contain or cover')
 const factors=target.map((x,i)=>x/source[i]);const scale=mode==='contain'?Math.min(...factors):Math.max(...factors)
 const rendered=source.map(x=>x*scale);const offset=target.map((x,i)=>(x-rendered[i])/2)
 if(scale <= 0 || rendered.some(x => x <= 0) || ![scale,...rendered,...offset].every(Number.isFinite))throw Error('Dimensions exceed numeric range')
 const cropPerSide = offset.map(x => mode === 'cover' ? Math.max(0, -x) : 0)
 return {cropPerSide,scale,offset,rendered}
}

if (typeof module !== 'undefined') module.exports = analyze;
