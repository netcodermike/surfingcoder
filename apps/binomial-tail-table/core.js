'use strict';

function analyze({trials,probability,atLeast,range}) {
  if(!Number.isInteger(trials)||trials<0||trials>150||!Number.isFinite(probability)||probability<0||probability>1||
     !Number.isInteger(atLeast)||atLeast<0||atLeast>trials+1)
    throw new Error('Invalid trials, probability or threshold')
  const p=Array(trials+1).fill(0)
  p[0]=1
  for(let i=1;i<=trials;i++)
    for(let j=i;j>=0;j--)p[j]=(p[j-1]??0)*probability+p[j]*(1-probability)
  const mass=(from,to)=>{
    if (from===0 && to===trials) return 1
    let sum=0, correction=0
    for(let i=from;i<=to;i++) {
      const incremental=p[i]-correction, updated=sum+incremental
      correction=(updated-sum)-incremental
      sum=updated
    }
    return Math.min(1,sum)
  }
  const result={tail:mass(atLeast,trials),expected:trials*probability,distribution:p}
  if(range!==undefined) {
    if(!Array.isArray(range)||range.length!==2||!range.every(Number.isInteger)||range[0]<0||range[0]>range[1]||range[1]>trials)
      throw new Error('range must be two ordered counts from zero through trials')
    result.range={from:range[0],through:range[1],probability:mass(...range)}
  }
  return result
}

if (typeof module !== 'undefined') module.exports = analyze;
