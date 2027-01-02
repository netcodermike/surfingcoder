'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const fmt=x=>Number(x.toPrecision(6)).toString();
const ok=(v,message)=>{if(!v)throw Error(message);};
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const rect=(x,y,w,h,fill=grid,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}"/>`;
const numbers=(s,max=60)=>{
  const list=s.trim().split(/[ ,]+/);
  ok(list.length<=max && list.every(v=>/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(v) && Math.abs(Number(v))<=10000),'Use 1 to '+max+' numbers from −10000 to 10000, separated by spaces.');
  return list.map(Number);
};
const ring=(cx,cy,r,n,i)=>[cx+r*Math.sin(2*Math.PI*i/n),cy-r*Math.cos(2*Math.PI*i/n)];

const lesson = {
  title: "Gear ladder",
  intro: "Compare road speeds across two chainrings and a custom cassette. Adjust cadence and wheel rollout to find overlapping gears.",
  fields: [
    ["Cadence (rpm)", 85, 40, 140],
    ["Small ring", 34, 20, 44],
    ["Large ring", 50, 44, 60],
    ["Wheel rollout (mm)", 2100, 1200, 2500, 10],
    ["Rear teeth", "11 13 15 17 19 21 24 28 32"]
  ],
  run(cadenceRpm,a,b,mm,text) {
    const sprockets=numbers(text,12);
    ok(sprockets.every(n=>Number.isInteger(n)&&n>=1&&n<=200),'Enter up to 12 whole sprocket sizes from 1 to 200.');
    const chainrings=[a,b],wheelMeters=mm/1000,input={cadenceRpm,chainrings,sprockets,wheelMeters};
    const speed=(front,rear)=>front/rear*wheelMeters*cadenceRpm*.06;
    const high=speed(b,Math.min(...sprockets)), low=speed(a,Math.max(...sprockets));
    const distinctRatios=new Set(chainrings.flatMap(r=>sprockets.map(s=>r/s))).size;
    const table=[['Rear','Small km/h','Large km/h']];
    let art=txt(45,33,a+' teeth',mint,'start')+txt(335,33,b+' teeth',purple)+txt(635,33,'Peak '+fmt(high)+' km/h',ink,'end');
    sprockets.forEach((n,i)=>{
      const step=600/sprockets.length,x=40+step*(i+.5);
      chainrings.forEach((r,k)=>{
        const height=192*speed(r,n)/high,w=Math.min(44,step*.38);
        art+=rect(x+(k?1:-w-1),250-height,w,height,k?purple:mint);
      });
      art+=txt(x,283,n);table.push([n,speed(a,n).toFixed(2),speed(b,n).toFixed(2)]);
    });
    return {input,check:{distinctRatios,gearCount:2*sprockets.length,lowestKmh:+low.toFixed(2),highestKmh:+high.toFixed(2)},art,table,
      cards:[['Low km/h',low.toFixed(2)],['High km/h',high.toFixed(2)],['Unique ratios',distinctRatios]],
      note:'Each pair compares both chainrings on one rear sprocket at a fixed pedaling cadence. Repeated ratios count once.'};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
