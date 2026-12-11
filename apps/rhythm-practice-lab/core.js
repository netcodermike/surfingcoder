export function analyze(taps          , bpm        , origin = taps[0]) {
  if(!Number.isFinite(bpm)||bpm<30||bpm>240||taps.length<2||!Number.isFinite(origin)
    ||taps.some((time,index)=>!Number.isFinite(time-origin)||(index>0&&time<=taps[index-1]))) {
    throw new RangeError('Use increasing times, a finite timing reference, and BPM from 30 to 240.');
  }
  const beat=60000/bpm;
  const errors=taps.map(time=>{
    const offset=time-origin;
    return offset-Math.round(offset/beat)*beat;
  });
  const divisor=errors.length;
  return {
    errors,
    meanSigned:errors.reduce((sum,error)=>sum+error,0)/divisor,
    meanAbsolute:errors.reduce((sum,error)=>sum+Math.abs(error),0)/divisor,
    rms:Math.sqrt(errors.reduce((sum,error)=>sum+error**2,0)/divisor),
  };
}
