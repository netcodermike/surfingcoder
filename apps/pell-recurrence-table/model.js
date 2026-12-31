'use strict';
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
  title: "Growth of exact solutions",
  intro: "Explore x² − d y² = ±1. Compare the size of successive solutions and inspect each exact pair.",
  fields: [
    ["Solutions", 8, 1, 16],
    ["d · nonsquare", "2", ["2", "3", "5", "6", "7", "10", "11", "13", "17", "29", "61"]],
    ["Right side", "+1", ["+1", "−1"]]
  ],
  run(count,value,side) {
    const d=Number(value),D=BigInt(d),norm=side==='+1'?1:-1;
    let a0=BigInt(Math.floor(Math.sqrt(d))),a=a0,m=0n,b=1n;
    let x0=0n,x=1n,y0=1n,y=0n,negative;
    for(let i=0;i<200;i++){
      [x0,x]=[x,a*x+x0];[y0,y]=[y,a*y+y0];
      const n=x*x-D*y*y;
      if(n===-1n&&!negative)negative=[x,y];
      if(n===1n)break;
      m=b*a-m;b=(D-m*m)/b;a=(a0+m)/b;
    }
    const solutions=[];
    if(norm===1||negative) {
      let [u,v]=norm===1?[x,y]:negative;
      for(let j=0;j<count;j++){
        solutions.push({x:String(u),y:String(v)});
        [u,v]=[x*u+D*y*v,y*u+x*v];
      }
    }
    const art=solutions.length?bars(solutions.map(p=>p.x.length),i=>i%2?purple:mint,i=>i+1):txt(340,158,'No negative solution for d = '+d,ink);
    return {input:{d,count,norm},check:{solutions},art,
      cards:[['d',d],['Pairs',solutions.length],['Last x digits',solutions.at(-1)?.x.length??'—']],
      note:'Bar height counts decimal digits of x by solution number. The table uses exact integer arithmetic, including values beyond floating-point precision.',
      table:[['Pair','x','y'],...solutions.map((p,i)=>[i+1,p.x,p.y])]};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
