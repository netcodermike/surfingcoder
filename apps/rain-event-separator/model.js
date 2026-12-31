'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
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
  title: "Storm separation",
  intro: "Adjust the dry gap to see when hourly rainfall readings belong to one event or split into several.",
  fields: [
    ["Dry gap · hours", 4, 1, 12],
    ["Rainfall · hourly mm", "0 2 4 1 0 0 0 6 2 0 0 4 3 0 0 0 0 1 3 0"]
  ],
  run(gapHours,s) {
    const v=numbers(s,36);
    ok(v.every(x=>x>=0),'Rainfall cannot be negative.');
    const readings=v.map((x,i)=>[new Date(Date.UTC(2026,0,1,i)).toISOString(),x]);
    const storms=[],ids=[];
    v.forEach((value,i)=>{
      if(!value)return;
      if(!storms.length||i-storms.at(-1).end>=gapHours)storms.push({start:i,mm:0});
      const event=storms.at(-1);
      event.end=i;event.mm+=value;ids[i]=storms.length-1;
    });
    const art=bars(v,i=>colors[(ids[i]||0)%5]);
    return {input:{gapHours,readings},check:{events:storms.length,totalMm:+sum(v).toFixed(4)},art,
      cards:[['Storms',storms.length],['Total mm',fmt(sum(v))],['Largest mm',fmt(Math.max(0,...storms.map(x=>x.mm)))]],
      note:'Colors alternate at event boundaries. The x-axis counts hours since midnight UTC on January 1, 2026. Wet readings exactly one gap apart start a new storm.',
      table:[['Storm','Start hour','End hour','mm'],...storms.map((e,i)=>[i+1,e.start,e.end,fmt(e.mm)])]};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
