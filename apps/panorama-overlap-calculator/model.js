'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const seq=(n,f=i=>i)=>Array.from({length:n},(_,i)=>f(i));
const fmt=x=>Number(x.toPrecision(6)).toString();
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const dot=(x,y,r=5,fill=mint)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const line=(x,y,X,Y,color=grid,w=2)=>`<line x1="${x}" y1="${y}" x2="${X}" y2="${Y}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
const path=(points,color=mint,w=3,fill='none')=>`<polyline points="${points.map(p=>p.join(',')).join(' ')}" stroke="${color}" stroke-width="${w}" fill="${fill}" stroke-linecap="round" stroke-linejoin="round"/>`;
const ring=(cx,cy,r,n,i)=>[cx+r*Math.sin(2*Math.PI*i/n),cy-r*Math.cos(2*Math.PI*i/n)];

const lesson = {
  title: "Panorama bearings",
  intro: "Plan overlapping camera frames for a partial sweep or a full panorama. Inspect the center bearings and actual overlap.",
  fields: [
    ["Sweep (degrees)", 210, 30, 360, 5],
    ["Field of view (degrees)", 65, 30, 110, 5],
    ["Minimum overlap (%)", 32, 0, 60]
  ],
  run(arc,fov,pct) {
    const input={arcDeg:arc,fieldOfViewDeg:fov,minOverlap:pct/100};
    const loop=arc===360;
    const intervals=arc<=fov?0:Math.ceil(100*(loop?arc:arc-fov)/(fov*(100-pct)));
    const frames=loop?intervals:intervals+1;
    const step=intervals?(loop?arc:arc-fov)/intervals:0;
    const centerAnglesDeg=seq(frames,i=>intervals?(loop?0:fov/2)+i*step:arc/2);
    const actualOverlap=intervals?1-step/fov:null;
    const point=(angle,r)=>ring(196,155,r,360,angle-arc/2);
    let art=dot(196,155,132,grid)+dot(196,155,129,night);
    centerAnglesDeg.forEach((angle,i)=>{
      const fan=seq(31,j=>point(angle+fov*(j/30-.5),120));
      const color=colors[i%5];
      art+='<g opacity=".36">'+path([[196,155],...fan,[196,155]],color,1,color)+'</g>';
      art+=line(196,155,...point(angle,120),color,2)+dot(...point(angle,120),3,color);
    });
    art+=dot(196,155,6,ink)+txt(484,89,'Sweep · '+arc+'°',ink)+txt(484,133,'First · '+fmt(centerAnglesDeg[0])+'°',mint)
      +txt(484,177,'Last · '+fmt(centerAnglesDeg.at(-1))+'°',gold)+txt(484,221,loop?'Closed loop':'Open sweep',sub);
    return {input,check:{frames,centerAnglesDeg,actualOverlap},art,
      cards:[['Frames',frames],['Spacing',intervals?fmt(step)+'°':'—'],['Overlap',intervals?fmt(actualOverlap*100)+'%':'—']],
      table:[['Frame','Center (°)'],...centerAnglesDeg.map((v,i)=>[i+1,fmt(v)])],
      note:'Rays mark frame centers. Brighter wedges show shared coverage. A 360° sweep wraps to the first frame without duplicating it.'};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
