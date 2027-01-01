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
  title: "Hand probabilities",
  intro: "Compare exact and cumulative draw odds with a live distribution for a 52-card deck.",
  fields: [
    ["Marked cards", 13, 0, 52],
    ["Hand size", 7, 3, 13],
    ["Target count", 2, 0, 13]
  ],
  run(marked,draw,target) {
    target=Math.min(target,draw);
    const input={cards:52,marked,draw,target};
    const check=compute(input);
    const percent=p=>p>0&&p<.0000001?'<0.00001%':p<1&&p>.9999999?'>99.99999%':+(100*p).toFixed(5)+'%';
    const art=bars(check.distribution.map(d=>d.probability*100),i=>i===target?gold:i>target?mint:purple);
    const table=[['Marked drawn','Hands','Probability'],...check.distribution.map(d=>[d.count,d.ways,percent(d.probability)])];
    return {input,check,art,table, targetLimit:draw,cards:[['Exactly '+target,percent(check.probability)],['At least '+target,percent(check.atLeastProbability)],['Expected',fmt(marked*draw/52)]],
      note:'Drawing without replacement. Bars give percentages by marked count. Gold hits the target, mint exceeds it and purple falls short.'};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
