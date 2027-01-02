'use strict';

const linear = x => x <= 0.04045 ? x/12.92 : ((x+.055)/1.055)**2.4;
const gamma = x => x <= 0.0031308 ? x*12.92 : 1.055*x**(1/2.4)-.055;
function color(text,size) {
  if (typeof text !== 'string' || !new RegExp(`^#[a-fA-F0-9]{${size*2}}$`).test(text))
    throw Error(size===3 ? 'Enter a six-digit RGB color' : 'Enter an eight-digit RGBA color');
  return [...text.slice(1).matchAll(/../g)].map(([byte]) => parseInt(byte,16)/255);
}
function analyze({background,swatches}) {
  const base = color(background,3).map(linear);
  if (!swatches || typeof swatches !== 'object' || Array.isArray(swatches)) throw Error('Provide named swatches');
  const composited = Object.fromEntries(Object.entries(swatches).map(([name,rgba]) => {
    const values = color(rgba,4);
    const alpha = values[3];
    const result = base.map((entry,i) => Math.round(gamma(linear(values[i])*alpha+entry*(1-alpha))*255));
    return [name,'#'+result.map(channel=>channel.toString(16).padStart(2,'0')).join('')];
  }));
  const distinctColors = [...new Set(Object.values(composited))];
  return {composited, distinctColors};
}

if (typeof module !== 'undefined') module.exports = analyze;
