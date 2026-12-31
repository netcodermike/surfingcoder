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
  title: "Busiest time window",
  intro: "Compare peak hours with the busiest consecutive stretch of the day. Adjust the window to see when traffic concentrates.",
  fields: [
    ["Window length · hours", 3, 1, 12],
    ["First hour · 24-hour clock", 6, 0, 23],
    ["Hourly visits", "2 8 19 32 47 61 51 36 24 31 47 39 20 7 2"]
  ],
  run(n,start,text) {
    const v=numbers(text,24);
    ok(v.every(x=>Number.isInteger(x)&&x>=0),'Visits must be whole numbers from 0 to 10000.');
    const hours=v.map((x,i)=>[(i+start)%24,x]),day=seq(24,()=>0);
    for(const [h,x] of hours)day[h]=x;
    const total=sum(day),high=Math.max(...day),peakHours=seq(24).filter(i=>high&&day[i]===high);
    const roll=seq(24,i=>sum(seq(n,k=>day[(i+k)%24]))),max=Math.max(...roll),a=roll.indexOf(max);
    return {input:{hours},check:{total,peakHours},art:bars(day,i=>(i-a+24)%24<n?mint:purple),
      cards:[['Day total',total],['Window starts',total?String(a).padStart(2,'0')+':00':'—'],['Window visitors',max]],
      note:'Mint marks the earliest busiest window, wrapping at midnight. Hours with no entries count as zero. Peak hours are '+(peakHours.join(', ')||'absent')+'.',
      table:[['Hour','Visits','Window starting here'],...day.map((x,i)=>[i,x,roll[i]])]};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
