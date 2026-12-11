export const WIDTH=72;
export const HEIGHT=36;

export function generatePlanet(seed) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new RangeError('Invalid planet seed');
  const phase = () => {
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return seed/2**32 * Math.PI*2;
  };
  const [a,b,c]=[phase(),phase(),phase()];
  return Array.from({length:WIDTH*HEIGHT},(_,i)=>{
    const lon=(i%WIDTH)*Math.PI/36;
    const lat=(Math.floor(i/WIDTH)-18)*Math.PI/36;
    const elevation=Math.sin(lon*3+a)*Math.cos(lat*4+b)*.30
      +Math.cos(lon*7+c)*Math.cos(lat*6)*.12+Math.sin(lat*9+a)*.12;
    const warmth=Math.cos(lat)-Math.max(elevation,0)*.6;
    const kind=elevation<-.08?'Ocean':warmth<.35?'Ice':elevation>.3?'Mountain'
      :warmth>.8&&Math.sin(lon+a)>.3?'Desert':'Forest';
    return {kind,elevation};
  });
}

export function elevationColor(elevation) {
  const ocean=elevation < -.08;
  const min=ocean?-.54:-.08, max=ocean?-.08:.54;
  const progress=Math.max(0,Math.min(1,(elevation-min)/(max-min)));
  const low=ocean?[18,36,96]:[47,126,103];
  const high=ocean?[87,167,189]:[250,227,152];
  return 'rgb('+low.map((channel,i)=>Math.round(channel+(high[i]-channel)*progress)).join(',')+')';
}
