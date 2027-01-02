'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const sum=xs=>xs.reduce((a,b)=>a+b,0);
const fmt=x=>Number(x.toPrecision(6)).toString();
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const rect=(x,y,w,h,fill=grid,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}"/>`;
const line=(x,y,X,Y,color=grid,w=2)=>`<line x1="${x}" y1="${y}" x2="${X}" y2="${Y}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;

const lesson = {
  title: "Exposure balance",
  intro: "Adjust aperture, ISO and filter strength to see the shutter time needed to preserve exposure.",
  fields: [
    ["New aperture", 8, 1, 22, 0.5],
    ["New ISO", 200, 100, 3200, 100],
    ["Filter stops", 1, 0, 10],
    ["Starting shutter (1/s)", 125, 25, 1000, 25]
  ],
  run(newAperture,newIso,filterStops,denominator) {
    const input={shutterSeconds:1/denominator,aperture:4,iso:100,newAperture,newIso,filterStops};
    const parts=[2*Math.log2(newAperture/4),-Math.log2(newIso/100),filterStops];
    const shutterChangeStops=sum(parts), exposureFactor=2**shutterChangeStops,newShutterSeconds=exposureFactor/denominator;
    const values=[...parts,shutterChangeStops],names=['Aperture','ISO','Filter','Net change'];
    const k=196/Math.max(1,...values.map(Math.abs));
    let art=line(360,36,360,285,sub)+txt(260,25,'Faster',blue)+txt(460,25,'Slower',gold);
    values.forEach((v,i)=>{
      const y=54+i*60;
      art+=txt(16,y+23,names[i],ink,'start')+rect(360+Math.min(0,v*k),y,Math.abs(v*k),34,i===3?mint:v>0?gold:blue)+txt(656,y+23,+v.toFixed(3),ink,'end');
    });
    return {input,check:{shutterChangeStops,exposureFactor,newShutterSeconds},art,
      cards:[['Original','1/'+denominator+' s'],['Multiplier',fmt(exposureFactor)+'×'],['New time',fmt(newShutterSeconds)+' s']],
      table:[['Control','Stops'],...values.map((v,i)=>[names[i],fmt(v)])],
      note:'Starting at f/4 and ISO 100. Each positive stop doubles shutter duration. Negative stops shorten it. Camera settings may require rounding.'};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
