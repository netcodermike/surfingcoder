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
  title: "Probability of reaching a target",
  intro: "Explore independent trials with a constant success rate. Move the threshold to shade the upper tail.",
  fields: [
    ["Success threshold", 12, 0, 41],
    ["Chance per trial · %", 55, 0, 100],
    ["Number of trials", 20, 20, 40]
  ],
  run(atLeast,p,trials) {
    atLeast=Math.min(atLeast,trials+1);
    const input={atLeast,trials,probability:p/100},z=compute(input);
    const dist=z.distribution,mode=dist.indexOf(Math.max(...dist));
    return {maximum:trials+1,input,check:{tail:z.tail,expected:z.expected},art:bars(dist,i=>i>=atLeast?mint:purple),
      cards:[['At least '+atLeast,fmt(z.tail*100)+'%'],['Expected',fmt(z.expected)],['A mode',mode]],
      note:'Each bar is the probability of exactly that many successes. Mint bars count toward the target. The cutoff can exceed the number of trials by one.',
      table:[['Successes','Probability','In tail'],...dist.map((v,i)=>[i,fmt(v),i>=atLeast?'Yes':'No'])]};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
