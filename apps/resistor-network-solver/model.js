'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const fmt=x=>Number(x.toPrecision(6)).toString();
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const dot=(x,y,r=5,fill=mint)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const rect=(x,y,w,h,fill=grid,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}"/>`;
const path=(points,color=mint,w=3,fill='none')=>`<polyline points="${points.map(p=>p.join(',')).join(' ')}" stroke="${color}" stroke-width="${w}" fill="${fill}" stroke-linecap="round" stroke-linejoin="round"/>`;

const lesson = {
  title: "Current and power",
  intro: "Adjust the source and three resistors in a mixed network. See how current splits and where power is dissipated.",
  fields: [
    ["Supply · V", 12, 0, 24, 0.5],
    ["Series R1 · Ω", 10, 1, 100],
    ["Parallel R2 · Ω", 20, 1, 100],
    ["Parallel R3 · Ω", 30, 1, 100]
  ],
  run(volts,r,a,b) {
    const eq=r+a*b/(a+b),amps=volts/eq,V=volts-amps*r;
    const rows=[[r,amps],[a,V/a],[b,V/b]], watts=amps*volts;
    let art=path([[80,148],[80,65],[331,65],[331,235],[80,235],[80,148]],sub)+path([[331,65],[556,65],[556,235],[331,235]],sub);
    art+=dot(80,148,34,purple)+txt(80,154,volts+' V',night);
    rows.forEach(([R,I],i)=>{
      const [x,y]=[[200,65],[331,148],[556,148]][i];
      art+=rect(x-65,y-29,130,58,colors[i])+txt(x,y-4,'R'+(i+1)+' · '+R+' Ω',night)+txt(x,y+18,fmt(I*I*R)+' W',night);
    });
    art+=txt(340,282,'R1 in series with R2 ∥ R3');
    return {input:{volts,network:{series:[r,{parallel:[a,b]}]},includePower:true},check:{equivalentOhms:eq,amps,watts},art,
      cards:[['Equivalent',fmt(eq)+' Ω'],['Source',fmt(amps)+' A'],['Power',fmt(watts)+' W']],
      note:'R2 and R3 share a voltage. Their currents add to the current through R1. This model uses ideal, fixed resistors.',
      table:[['Resistor','V','A','W'],...rows.map(([R,I],i)=>['R'+(i+1),fmt(R*I),fmt(I),fmt(R*I*I)])]};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
