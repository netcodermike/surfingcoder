'use strict';
const compute = typeof module !== 'undefined' ? require('./core.js') : window.analyze;
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const fmt=x=>Number(x.toPrecision(6)).toString();
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const rect=(x,y,w,h,fill=grid,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}"/>`;
const line=(x,y,X,Y,color=grid,w=2)=>`<line x1="${x}" y1="${y}" x2="${X}" y2="${Y}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
function bars(values,shade=()=>mint,label=String) {
  const high=Math.max(...values,0), step=606/values.length;
  let art=line(37,253,643,253)+txt(37,32,'Peak  '+fmt(high),sub,'start');
  values.forEach((v,i)=>{
    const x=37+step*(i+.5),h=194*v/(high||1),w=Math.min(72,step*.78);
    art+=rect(x-w/2,253-h,w,h,shade(i),Math.min(5,w/3));
    if(i%Math.ceil(values.length/12)===0)art+=txt(x,283,label(i));
  });
  return art;
}

const lesson = {
  title: "Linear-light palette",
  intro: "Blend colors in linear light and compare swatches, luminance and contrast against a chosen background.",
  fields: [
    ["Steps", 7, 2, 12],
    ["Start hex", "#53dbdf"],
    ["End hex", "#a540f3"],
    ["Background hex", "#211c30"]
  ],
  run(steps,start,end,background) {
    const input={steps,start,end,background},check=compute(input);
    const step=616/steps;
    let art=rect(16,20,648,270,background,15);
    const table=[['Step','Hex','Luminance','Contrast']];
    check.swatches.forEach(({color,luminance,contrastRatio},i)=>{
      const x=32+i*step,w=step-4;
      art+=rect(x,39,w,143,color)+txt(x+w/2,116,i+1,luminance>.179?'#000000':'#ffffff');
      art+=rect(x,198,w,72,night)+txt(x+w/2,227,+contrastRatio.toFixed(1),ink);
      art+=rect(x+4,242,(w-8)*luminance,9,mint);
      table.push([i+1,color,luminance,contrastRatio]);
    });
    const values=check.swatches.map(s=>s.contrastRatio);
    return {input,check,art,table,cards:[['Steps',steps],['Min ratio',Math.min(...values)],['Max ratio',Math.max(...values)]],
      note:'Swatches sit over the selected background. Numbers below show rounded contrast ratios. Mint bars measure relative luminance. Enter colors as #RRGGBB.'};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
