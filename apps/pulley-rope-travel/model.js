'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const seq=(n,f=i=>i)=>Array.from({length:n},(_,i)=>f(i));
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
  title: "Pull force versus rope travel",
  intro: "Compare one to ten supporting rope segments and find which arrangements fit your rope budget.",
  fields: [
    ["Supporting segments", 4, 1, 10],
    ["Load · N", 800, 0, 2000, 25],
    ["Lift · m", 2, 1, 8],
    ["Efficiency · %", 80, 10, 100, 5],
    ["Rope budget · m", 12, 1, 80]
  ],
  run(n,load,h,eff,budget) {
    const efficiency=eff/100,force=i=>load/(i*efficiency),choices=seq(10,i=>i+1);
    const art=bars(choices.map(force),i=>i+1===n?gold:(i+1)*h<=budget?mint:purple,i=>i+1);
    return {input:{loadNewtons:load,supportingSegments:n,liftMeters:h,efficiency,ropeBudgetMeters:budget},
      check:{pullNewtons:force(n),ropeTravelMeters:n*h},art,
      cards:[['Pull',fmt(force(n))+' N'],['Rope travel',n*h+' m'],['Rope left',budget-n*h+' m']],
      note:'Bars show pull force in newtons by segment count. Mint fits the budget, purple exceeds it and gold is selected. A negative remainder means a shortfall.',
      table:[['Segments','Pull (N)','Rope (m)','Within budget'],...choices.map(i=>[i,fmt(force(i)),i*h,i*h<=budget?'Yes':'No'])]};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
