export function binForFrequency(f,rate,fft){return Math.max(0,Math.min(fft/2-1,Math.round(f*fft/rate)))}
export function heat(value){const x=Math.max(0,Math.min(1,value/255));return [Math.round(255*x),Math.round(230*x*x),Math.round(100+120*x)]}

export function rowFrequency(row,height,maximum,logarithmic=false) {
  const fraction=1-Math.max(0,Math.min(height-1,row))/Math.max(1,height-1);
  const low=Math.min(20,maximum);
  return logarithmic ? low*(maximum/low)**fraction : fraction*maximum;
}
