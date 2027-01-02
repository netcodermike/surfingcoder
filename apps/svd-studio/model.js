'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const seq=(n,f=i=>i)=>Array.from({length:n},(_,i)=>f(i));
const fmt=x=>Number(x.toPrecision(6)).toString();
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const dot=(x,y,r=5,fill=mint)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const rect=(x,y,w,h,fill=grid,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}"/>`;
const line=(x,y,X,Y,color=grid,w=2)=>`<line x1="${x}" y1="${y}" x2="${X}" y2="${Y}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
const path=(points,color=mint,w=3,fill='none')=>`<polyline points="${points.map(p=>p.join(',')).join(' ')}" stroke="${color}" stroke-width="${w}" fill="${fill}" stroke-linecap="round" stroke-linejoin="round"/>`;

const lesson = {
  title: "Energy budget and principal stretches",
  intro: "Reshape a unit circle with a 2×2 matrix and find the smallest rank that meets an energy target. Download SVD Studio for Windows for larger matrices and image compression.",
  fields: [
    ["Top left · a", 2, -4, 4, 0.1],
    ["Top right · b", 1, -4, 4, 0.1],
    ["Bottom left · c", 0.5, -4, 4, 0.1],
    ["Bottom right · d", 1.5, -4, 4, 0.1],
    ["Energy target (%)", 90, 0, 100]
  ],
  run(a,b,c,d,target) {
    const det=a*d-b*c;
    const major=(Math.hypot(a+d,c-b)+Math.hypot(a-d,c+b))/2;
    const minor=major && Math.abs(det)/major;
    const theta=Math.atan2(2*(a*c+b*d),a*a+b*b-c*c-d*d)/2;
    const first=major ? 100/(1+(minor/major)**2) : 100;
    const rank=!major || !target ? 0 : target===100 ? (minor>major*1e-14?2:1) : first+1e-12>=target ? 1 : 2;
    const retained=rank===2 || !major ? 100 : rank===1 ? first : 0;
    const unit=115/Math.max(1,major);
    const point=(x,y)=>[208+x*unit,151-y*unit];
    const ellipse=seq(181,i=>{
      const x=Math.cos(i*Math.PI/90), y=Math.sin(i*Math.PI/90);
      return point(a*x+b*y,c*x+d*y);
    });
    let art=line(45,151,371,151)+line(208,24,208,278);
    art+='<circle cx="208" cy="151" r="'+unit+'" stroke="'+sub+'" stroke-dasharray="5 5" fill="none"/>';
    art+=path(ellipse,purple,3,'#be8bfc26');
    for(const [angle,len,color] of [[theta,major,mint],[theta+Math.PI/2,minor,gold]]){
      const x=len*Math.cos(angle),y=len*Math.sin(angle);
      art+=line(...point(-x,-y),...point(x,y),color,3)+dot(...point(x,y),5,color);
    }
    art+=txt(208,300,'Unit circle → transformed circle',purple);
    art+=txt(411,67,'A = [ '+[a,b].join('   ')+' ]',ink,'start')+txt(445,97,'[ '+[c,d].join('   ')+' ]',ink,'start');
    art+=txt(411,155,'Rank 1 energy',mint,'start')+rect(411,171,228,17)+rect(411,171,228*first/100,17,mint);
    const marker=411+228*target/100;
    art+=line(marker,164,marker,196,gold,3)+txt(411,224,fmt(first)+'% of total',ink,'start')+txt(411,261,'Target  '+target+'%',gold,'start');
    return {art,cards:[['Major σ₁',fmt(major)],['Minor σ₂',fmt(minor)],['Minimum rank',rank]],
      note:'Rank '+rank+' retains '+fmt(retained)+'% of squared singular values. '+(!major?'The zero matrix needs no components.':minor<=major*1e-14?'The circle collapses to a segment.':det<0?'Orientation reverses.':'Orientation is preserved.'),
      table:[['Component','Stretch','Cumulative energy'],['Major',fmt(major),fmt(first)+'%'],['Minor',fmt(minor),'100%']],
      input:[[a,b],[c,d]],instructions:'Import the downloaded JSON matrix into SVD Studio for Windows to explore the full decomposition.'};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
