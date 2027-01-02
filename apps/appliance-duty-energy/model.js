'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const sum=xs=>xs.reduce((a,b)=>a+b,0);
const fmt=x=>Number(x.toPrecision(6)).toString();
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const rect=(x,y,w,h,fill=grid,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}"/>`;

const lesson = {
  title: "Duty cycle breakdown",
  intro: "Change active time, standby power and daily cycles to compare time shares, energy shares and total consumption.",
  fields: [
    ["Active minutes per hour", 15, 0, 60],
    ["Active watts", 1200, 50, 3000, 50],
    ["Standby watts", 12, 0, 80],
    ["Cycles per day", 8, 1, 24]
  ],
  run(minutes,active,idle,cycles) {
    const stages=[['Active',active,minutes],['Standby',idle,60-minutes]];
    const input={stages,cycles},energy=stages.map(([,w,m])=>w*m/60),cycleWh=sum(energy),kWh=cycleWh*cycles/1000;
    let art=txt(40,37,'Active',gold,'start')+txt(640,37,'Standby',purple,'end');
    const rows=[['Time',minutes/60],['Energy',cycleWh?energy[0]/cycleWh:null]];
    rows.forEach(([label,share],i)=>{
      const y=100+i*111;
      art+=txt(40,y-13,label,ink,'start')+txt(640,y-13,share===null?'No draw':(share*100).toFixed(1)+'% active',ink,'end');
      art+=rect(40,y,600,54,share===null?grid:purple)+rect(40,y,600*share,54,gold);
    });
    return {input,check:{cycleWh,kWh,totalMinutes:cycles*60},art,
      cards:[['Wh / cycle',fmt(cycleWh)],['kWh / day',fmt(kWh)],['30 days (kWh)',fmt(kWh*30)]],
      table:[['Stage','Minutes','Watts','Wh / cycle'],...stages.map((s,i)=>[...s,fmt(energy[i])])],
      note:'Each cycle lasts one hour. This scenario assumes the appliance is off outside the selected cycles.'};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
