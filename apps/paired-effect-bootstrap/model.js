'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const seq=(n,f=i=>i)=>Array.from({length:n},(_,i)=>f(i));
const sum=xs=>xs.reduce((a,b)=>a+b,0);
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
  title: "Paired change and uncertainty",
  intro: "Compare two sets of matching measurements. Inspect how a percentile interval changes with the confidence level and sample.",
  fields: [
    ["Confidence · %", 95, 70, 99],
    ["Before", "10 14 12 17 13 22 16 12"],
    ["After", "12 13 16 19 14 24 19 12"],
    ["Random seed", 37, 1, 100]
  ],
  run(conf,left,right,seed) {
    const before=numbers(left,40),after=numbers(right,40),n=before.length;
    ok(n===after.length&&n>=2,'Enter equal lists with at least two paired measurements.');
    const diff=after.map((x,i)=>x-before[i]),mean=sum(diff)/n,draws=2000;
    let state=seed;
    const pick=()=>{state=state*16807%2147483647;return diff[Math.floor(state*n/2147483647)];};
    const means=seq(draws,()=>sum(seq(n,pick))/n).sort((a,b)=>a-b);
    const tail=(1-conf/100)/2,low=means[Math.floor(tail*(draws-1))],high=means[Math.floor((1-tail)*(draws-1))];
    const min=means[0],span=means.at(-1)-min||1,bin=v=>Math.min(19,Math.floor(20*(v-min)/span));
    const freq=seq(20,()=>0);
    means.forEach(v=>freq[bin(v)]++);
    const art=means[0]===means.at(-1)?bars([draws],()=>mint,()=>fmt(min)):
      bars(freq,i=>i>=bin(low)&&i<=bin(high)?mint:purple,i=>i%4===0?Number((min+i*span/20).toPrecision(3)):'');
    return {input:{before,after,draws,seed,confidence:conf/100},check:{mean},art,
      cards:[['Mean change',fmt(mean)],['Lower bound',fmt(low)],['Upper bound',fmt(high)]],
      note:'2,000 resamples of after minus before. Mint bins intersect the '+conf+'% percentile interval. The Python CLI uses a different random generator, so its limits can differ.',
      table:[['Pair','Before','After','Change'],...diff.map((x,i)=>[i+1,before[i],after[i],fmt(x)])]};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
