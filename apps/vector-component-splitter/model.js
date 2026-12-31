'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const fmt=x=>Number(x.toPrecision(6)).toString();
const dot=(x,y,r=5,fill=mint)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const line=(x,y,X,Y,color=grid,w=2)=>`<line x1="${x}" y1="${y}" x2="${X}" y2="${Y}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
const path=(points,color=mint,w=3,fill='none')=>`<polyline points="${points.map(p=>p.join(',')).join(' ')}" stroke="${color}" stroke-width="${w}" fill="${fill}" stroke-linecap="round" stroke-linejoin="round"/>`;

const lesson = {
  title: "Projection onto a direction",
  intro: "Rotate a reference axis and see a vector split into its parallel and perpendicular parts.",
  fields: [
    ["Direction · degrees", 28, 0, 360],
    ["Vector x", 4, -8, 8],
    ["Vector y", 6, -8, 8]
  ],
  run(deg,x,y) {
    const t=deg*Math.PI/180,c=Math.cos(t),s=Math.sin(t),k=x*c+y*s;
    const point=(a,b)=>[340+a*13,155-b*13];
    const f=point(k*c,k*s),p=point(x,y);
    let art=line(80,155,600,155)+line(340,17,340,293)+line(...point(-11*c,-11*s),...point(11*c,11*s),sub);
    const [tx,ty]=point(11*c,11*s);
    art+=path([[tx-14*c+7*s,ty+14*s+7*c],[tx,ty],[tx-14*c-7*s,ty+14*s-7*c]],ink);
    art+=line(340,155,...p,purple,5)+line(340,155,...f,mint,4)+line(...f,...p,gold,4)+dot(...p,7,ink)+dot(...f,5,mint)+dot(340,155,5,ink);
    const parallel=[k*c,k*s],perpendicular=[x-k*c,y-k*s];
    return {input:{vector:[x,y],direction:[c,s],includeMetrics:true},check:{parallel,perpendicular},art,
      cards:[['Length',fmt(Math.hypot(x,y))],['Signed projection',fmt(Math.abs(k)<1e-10?0:k)],['Normal length',fmt(Math.abs(x*s-y*c)<1e-10?0:Math.abs(x*s-y*c))]],
      note:'Purple is the input vector. Mint follows the reference line. Gold completes the right triangle. Direction is counterclockwise from positive x.',
      table:[['Component','x','y'],['Vector',x,y],['Parallel',...parallel.map(v=>+v.toFixed(8))],['Perpendicular',...perpendicular.map(v=>+v.toFixed(8))]]};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
