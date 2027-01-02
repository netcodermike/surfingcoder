'use strict';
const compute = typeof module !== 'undefined' ? require('./core.js') : window.analyze;
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const fmt=x=>Number(x.toPrecision(6)).toString();
const ok=(v,message)=>{if(!v)throw Error(message);};
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const rect=(x,y,w,h,fill=grid,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}"/>`;
const line=(x,y,X,Y,color=grid,w=2)=>`<line x1="${x}" y1="${y}" x2="${X}" y2="${Y}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
const numbers=(s,max=60)=>{
  const list=s.trim().split(/[ ,]+/);
  ok(list.length<=max && list.every(v=>/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(v) && Math.abs(Number(v))<=10000),'Use 1 to '+max+' numbers from −10000 to 10000, separated by spaces.');
  return list.map(Number);
};

const lesson = {
  title: "Shelf layout",
  intro: "Set the shelf width and minimum spacing to preview exact placements and measure any shortfall.",
  fields: [
    ["Shelf width", 110, 30, 240],
    ["Minimum gap", 4, 0, 20],
    ["Item widths", "18 25 12 20"]
  ],
  run(width,minimumGap,text) {
    const sizes=numbers(text,10);
    ok(sizes.every(v=>v>0),'Use up to 10 positive widths in the same units.');
    const items=sizes.map((width,i)=>({name:'Item '+(i+1),width}));
    const input={width,minimumGap,items},check=compute(input),k=600/Math.max(width,check.requiredWidth);
    let art=rect(40,218,width*k,14,sub)+txt(40,44,'Shelf · '+width,sub,'start');
    const table=[['Item','Width','Start','End']];
    let pos=minimumGap;
    sizes.forEach((v,i)=>{
      const start=check.positions[i]??pos,h=85+(i*43)%73;
      art+=rect(40+start*k,218-h,v*k,h,colors[i%5]);
      if(v*k>26)art+=txt(40+(start+v/2)*k,193,i+1,night);
      pos+=v+minimumGap;
      table.push([i+1,v,fmt(start),fmt(start+v)]);
    });
    art+=line(40+width*k,53,40+width*k,245,gold,3)+txt(340,279,check.fits?'Fits with equal gaps':'Minimum spacing extends past the shelf',check.fits?mint:pink);
    return {input,check,art,table,cards:[['Required',check.requiredWidth],['Available',width],check.fits?['Equal gap',check.gap]:['Shortfall',check.extraWidth]],
      note:'Gold marks the shelf edge. The gap includes the two ends. When space runs out, the preview shows the minimum layout for a longer shelf.'};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
