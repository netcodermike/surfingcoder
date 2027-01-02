'use strict';
const compute = typeof module !== 'undefined' ? require('./core.js') : window.analyze;
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const seq=(n,f=i=>i)=>Array.from({length:n},(_,i)=>f(i));
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const rect=(x,y,w,h,fill=grid,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}"/>`;
const line=(x,y,X,Y,color=grid,w=2)=>`<line x1="${x}" y1="${y}" x2="${X}" y2="${Y}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;

const lesson = {
  title: "Nightly demand",
  intro: "Slide campsite capacity and shift a group booking to see nightly occupancy, overflow dates and extra sites needed.",
  fields: [
    ["Sites available", 4, 1, 9],
    ["Group arrival (July)", 4, 1, 8],
    ["Group nights", 4, 1, 6],
    ["Group sites", 3, 1, 6]
  ],
  run(capacity,start,nights,count) {
    const dateFor=n=>'2027-07-'+String(n).padStart(2,'0');
    const stays=[[1,6],[2,9],[3,7],[7,10],[9,12],...seq(count,()=>[start,start+nights])].map(pair=>pair.map(dateFor));
    const input={capacity,stays},check=compute(input);
    const step=598/check.days.length,k=196/Math.max(capacity,check.peak);
    let art=txt(40,32,'Night of July 2027',ink,'start')+txt(640,32,capacity+' sites available',gold,'end');
    check.days.forEach(({date,occupied},i)=>{
      const x=40+i*step,used=Math.min(capacity,occupied);
      art+=rect(x,251-k*used,step-5,k*used,blue);
      if(occupied>capacity)art+=rect(x,251-k*occupied,step-5,k*(occupied-capacity),pink);
      art+=txt(x+step/2,282,+date.slice(-2));
    });
    art+=line(37,251-k*capacity,641,251-k*capacity,gold,3);
    return {input,check,art,cards:[['Peak sites',check.peak],['Overbooked nights',check.overflowDays.length],['Excess site-nights',check.excessSiteNights]],
      table:[['Night','Demand','Spare sites','Overflow'],...check.days.map(({date,occupied:n})=>[date,n,Math.max(0,capacity-n),Math.max(0,n-capacity)])],
      note:'Five existing bookings plus your group. Coral shows demand above the gold capacity line. Departure days do not consume a site.'};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
