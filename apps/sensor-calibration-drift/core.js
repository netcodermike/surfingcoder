'use strict';

function analyze({samples}){
  if(!Array.isArray(samples)||samples.length<2||samples.some(row=>!Array.isArray(row)||row.length!==3||!row.every(Number.isFinite)))
    throw new Error('Expected at least two finite sample triples')
  const n=samples.length
  const points=samples.map(([t,reference,reading])=>[t,reading-reference])
  const time=points.reduce((s,[t])=>s+t,0)/n
  const error=points.reduce((s,[,e])=>s+e,0)/n
  const spread=points.reduce((s,[t])=>s+(t-time)**2,0)
  if(!spread)throw new Error('At least two times must differ')
  const driftPerHour=points.reduce((s,[t,e])=>s+(t-time)*(e-error),0)/spread
  const offset=error-driftPerHour*time
  const rmse=Math.sqrt(points.reduce((s,[t,e])=>s+(e-offset-driftPerHour*t)**2,0)/n)
  if(![offset,driftPerHour,rmse].every(Number.isFinite))throw new Error('Sample range is too large')
  const maxAbsoluteError = points.reduce((max, [, e]) => Math.max(max, Math.abs(e)), 0)
  return {maxAbsoluteError,offset,driftPerHour,rmse}
}

if (typeof module !== 'undefined') module.exports = analyze;
