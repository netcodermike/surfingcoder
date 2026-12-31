'use strict';

function analyze({elapsed,period,amplitude,mean,includeNext=false}) {
  if (![elapsed,period,amplitude,mean].every(Number.isFinite)||period<=0||amplitude<0)
    throw new Error('Invalid tide-model parameters')
  if (typeof includeNext !== 'boolean') throw new Error('includeNext must be a boolean')
  const remainder=elapsed%period
  const fraction=remainder/period
  const cycle=fraction<0 ? 1+fraction : fraction
  const height=mean+amplitude*Math.cos(2*Math.PI*fraction)
  if(!Number.isFinite(height))throw new Error('Modeled height exceeds the supported range')
  const atLow=Math.abs(fraction)===.5
  const falling=fraction>0 ? fraction<.5 : fraction<-.5
  const trend=amplitude===0||remainder===0||atLow?'turning or flat':falling?'falling':'rising'
  const result={phaseDegrees:Number((360*cycle).toFixed(8))%360,height:Number(height.toFixed(8)),trend}
  if (includeNext) {
    result.nextHighIn=amplitude===0 ? null : remainder<0 ? -remainder : period-remainder
    const untilLow=fraction<-.5 ? -.5-fraction : fraction<.5 ? .5-fraction : 1.5-fraction
    result.nextLowIn=amplitude===0 ? null : period*untilLow
  }
  return result
}

if (typeof module !== 'undefined') module.exports = analyze;
