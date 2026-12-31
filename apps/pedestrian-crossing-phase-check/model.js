'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const seq=(n,f=i=>i)=>Array.from({length:n},(_,i)=>f(i));
const sum=xs=>xs.reduce((a,b)=>a+b,0);
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const rect=(x,y,w,h,fill=grid,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}"/>`;
const line=(x,y,X,Y,color=grid,w=2)=>`<line x1="${x}" y1="${y}" x2="${X}" y2="${Y}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;

const lesson = {
  title: "Overlap in a 60-second cycle",
  intro: "Shift a walk interval and a conflicting turn across a repeating timeline. Explore overlaps, including at the cycle boundary.",
  fields: [
    ["Walk starts · s", 52, 0, 59],
    ["Walk duration · s", 10, 1, 25],
    ["Clearance · s", 10, 0, 25],
    ["Turn starts · s", 6, 0, 59],
    ["Turn duration · s", 18, 1, 40]
  ],
  run(start,walk,clearance,t,d) {
    const split=(x,n)=>x+n>60?[[x,60],[0,x+n-60]]:[[x,x+n]];
    const A=split(start,walk+clearance),B=split(t,d),conflicts=[];
    for(const [a,b] of A)for(const [c,e] of B) {
      const start=Math.max(a,c),end=Math.min(b,e);
      if(start<end)conflicts.push({crossing:'Walk',movement:'Turn',start,end,seconds:end-start});
    }
    let art=seq(7,i=>line(135+83*i,32,135+83*i,255)+txt(135+83*i,284,i*10)).join('');
    const tracks=[['Walk',split(start,walk),mint],['Clearance',split((start+walk)%60,clearance),purple],['Turn',B,blue],['Overlap',conflicts.map(v=>[v.start,v.end]),pink]];
    const table=[['Phase','Start (s)','End (s)']];
    tracks.forEach(([name,spans,color],i)=>{
      art+=txt(114,68+55*i,name,ink,'end');
      for(const [a,b] of spans)if(a<b){
        art+=rect(135+8.3*a,44+i*55,(b-a)*8.3,31,color);
        table.push([name,a,b]);
      }
    });
    const overlap=sum(conflicts.map(v=>v.seconds));
    return {input:{cycle:60,allowWrap:true,crossings:[{name:'Walk',start,walk,clearance,conflicts:['Turn']}],movements:[{name:'Turn',start:t,end:(t+d)%60}]},
      check:{conflicts},art,table,
      cards:[['Walk + clear',walk+clearance+' s'],['Overlap',overlap+' s'],['No overlap',60-overlap+' s']],
      note:'Pink marks the seconds shared by the pedestrian phase and the turn. Touching endpoints count as zero. This simplified model is for learning only.'};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
