'use strict';
const compute = typeof module !== 'undefined' ? require('./core.js') : window.analyze;
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const seq=(n,f=i=>i)=>Array.from({length:n},(_,i)=>f(i));
const ok=(v,message)=>{if(!v)throw Error(message);};
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const rect=(x,y,w,h,fill=grid,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}"/>`;
const numbers=(s,max=60)=>{
  const list=s.trim().split(/[ ,]+/);
  ok(list.length<=max && list.every(v=>/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(v) && Math.abs(Number(v))<=10000),'Use 1 to '+max+' numbers from −10000 to 10000, separated by spaces.');
  return list.map(Number);
};

const lesson = {
  title: "Heat sheets",
  intro: "Seed swimmers by time, compare center lanes across heats and spot unused lanes before race day.",
  fields: [
    ["Lanes per heat", 5, 2, 10],
    ["Times in seconds", "29.2 30 27 28 31 28.5 26 32 27.8"]
  ],
  run(lanes,text) {
    const times=numbers(text,12);
    const input={lanes,swimmers:times.map((t,i)=>['S'+(i+1),t])};
    const check=compute(input);
    const table=[['Heat','Lane','Swimmer','Seconds']];
    const width=600/lanes, height=252/check.heats;
    let art=seq(lanes,i=>txt(60+width*(i+.5),26,i+1)).join('');
    check.assignments.forEach((heat,h)=>{
      const y=40+h*height;
      art+=txt(29,y+height/2+6,'H'+(h+1),gold);
      for(let lane=1;lane<=lanes;lane++){
        const entry=heat.find(row=>row.lane===lane),x=60+width*(lane-1);
        const fill=entry===heat[0]?mint:entry?blue:grid;
        art+=rect(x,y,width-6,height-6,fill,7);
        art+=txt(x+width/2-3,y+height/2+(height>74?-5:3),entry?.name??'—',entry?night:sub);
        if(entry&&height>74)art+=txt(x+width/2-3,y+height/2+21,entry.seconds,night);
        table.push([h+1,lane,entry?.name??'Open',entry?.seconds??'—']);
      }
    });
    return {input,check,art,cards:[['Heats',check.heats],['Fastest',check.topSwimmer],['Open lanes',lanes*check.heats-times.length]],table,
      note:'Columns are lanes. Mint marks the fastest seed per heat. S1 is the first time entered. Enter up to 12 positive times.'};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
