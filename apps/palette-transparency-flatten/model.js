'use strict';
const compute = typeof module !== 'undefined' ? require('./core.js') : window.analyze;
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const rect=(x,y,w,h,fill=grid,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}"/>`;

const lesson = {
  title: "Transparency preview",
  intro: "Slide the opacity of three swatches and compare the flattened colors against a custom background.",
  fields: [
    ["Opacity (%)", 62, 0, 100],
    ["Background", "#202538"],
    ["Sky", "#32c3fa"],
    ["Bloom", "#e054c3"],
    ["Sun", "#ffb442"]
  ],
  run(opacity,background,...colors) {
    const alpha=Math.round(opacity*255/100).toString(16).padStart(2,'0');
    const swatches=Object.fromEntries(colors.map((v,i)=>[['Sky','Bloom','Sun'][i],v+alpha]));
    const input={background,swatches}, check=compute(input);
    let art=txt(158,33,'Opaque',ink)+txt(478,33,'Flattened',ink);
    const table=[['Color','RGBA','Result']];
    Object.entries(check.composited).forEach(([name,result],i)=>{
      const y=51+i*83;
      art+=rect(30,y,252,69,colors[i])+rect(309,y,342,69,background)+rect(326,y+9,162,51,result)+rect(504,y+9,131,51,night)+txt(569,y+41,result,ink);
      table.push([name,swatches[name],result]);
    });
    return {input,check,art,table,cards:[['Alpha byte',parseInt(alpha,16)],['Unique colors',check.distinctColors.length],['Background',background]],
      note:'Each inset shows the final opaque color in linear-light blending. Try zero opacity to make all three match the background. Use #RRGGBB.'};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
