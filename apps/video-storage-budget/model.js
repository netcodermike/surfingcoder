'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const sum=xs=>xs.reduce((a,b)=>a+b,0);
const fmt=x=>Number(x.toPrecision(6)).toString();
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const rect=(x,y,w,h,fill=grid,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}"/>`;
const line=(x,y,X,Y,color=grid,w=2)=>`<line x1="${x}" y1="${y}" x2="${X}" y2="${Y}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
function scale(xs,ys) {
  let a=Math.min(...xs), b=Math.max(...xs), c=Math.min(...ys), d=Math.max(...ys);
  if(a===b){a--;b++;}
  if(c===d){c--;d++;}
  const X=x=>88+555*(x-a)/(b-a), Y=y=>256-217*(y-c)/(d-c);
  const tick=x=>String(+x.toPrecision(3));
  let art='';
  for(let i=0;i<5;i++){
    const x=a+(b-a)*i/4, y=c+(d-c)*i/4;
    art+=line(88,Y(y),643,Y(y),grid,1)+txt(76,Y(y)+6,tick(y),sub,'end');
    art+=line(X(x),39,X(x),256,grid,1)+txt(X(x),286,tick(x));
  }
  return {X,Y,art};
}

const lesson = {
  title: "Footage budget",
  intro: "Balance footage duration, bitrate and overhead against a storage budget. Compare the two clips and check remaining space.",
  fields: [
    ["Main clip (min)", 45, 0, 180],
    ["Extra clip (min)", 16, 0, 90],
    ["Video rate (Mbps)", 48, 1, 150],
    ["Overhead (%)", 10, 0, 30],
    ["Available GB", 24, 1, 128]
  ],
  run(main,extra,rate,overheadPercent,capacity) {
    const clips=[main,extra].map((minutes,i)=>({minutes,name:i?'Extra':'Main',videoMbps:i?rate/2:rate,audioMbps:.2}));
    const input={clips,overheadPercent};
    const sizes=clips.map(c=>c.minutes*60*(c.videoMbps+c.audioMbps)*(1+overheadPercent/100)/8000);
    const totalGB=sum(sizes),largestClip=clips[Number(sizes[1]>sizes[0])].name;
    const scale=592/Math.max(capacity,totalGB);
    let art=txt(44,41,'Storage used · decimal GB',ink,'start')+rect(44,64,592,92,grid);
    art+=rect(44,64,scale*sizes[0],92,mint)+rect(44+scale*sizes[0],64,scale*sizes[1],92,purple);
    art+=line(44+scale*capacity,53,44+scale*capacity,168,gold,5);
    art+=txt(44,212,'Main · '+fmt(sizes[0])+' GB',mint,'start')+txt(636,212,'Extra · '+fmt(sizes[1])+' GB',purple,'end');
    art+=txt(340,272,capacity+' GB limit',gold);
    return {input,check:{totalGB,largestClip,minutes:main+extra},art,
      cards:[['Combined GB',fmt(totalGB)],['Minutes',main+extra],[totalGB>capacity?'Over by GB':'Free GB',fmt(Math.abs(capacity-totalGB))]],
      table:[['Clip','Min','Video Mbps','GB'],...clips.map((c,i)=>[c.name,c.minutes,c.videoMbps,fmt(sizes[i])])],
      note:'Gold marks capacity. The extra clip uses half the video rate. Both include a 0.2 Mbps audio track. Capacity stays in this preview.'};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
