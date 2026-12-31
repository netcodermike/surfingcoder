'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const seq=(n,f=i=>i)=>Array.from({length:n},(_,i)=>f(i));
const sum=xs=>xs.reduce((a,b)=>a+b,0);
const fmt=x=>Number(x.toPrecision(6)).toString();
const ok=(v,message)=>{if(!v)throw Error(message);};
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const rect=(x,y,w,h,fill=grid,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}"/>`;
const line=(x,y,X,Y,color=grid,w=2)=>`<line x1="${x}" y1="${y}" x2="${X}" y2="${Y}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
const numbers=(s,max=60)=>{
  const list=s.trim().split(/[ ,]+/);
  ok(list.length<=max && list.every(v=>/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(v) && Math.abs(Number(v))<=10000),'Use 1 to '+max+' numbers from −10000 to 10000, separated by spaces.');
  return list.map(Number);
};

const lesson = {
  title: "Coverage over time",
  intro: "Slide a fixed window across the intervals to find uncovered time and see where entries overlap.",
  fields: [
    ["Window start", 0, -10, 30],
    ["Window length", 24, 1, 40],
    ["Intervals · start end, one pair per comma", "1 6, 3 10, 12 16, 14 18, 21 24"]
  ],
  run(start,width,s) {
    const end=start+width, intervals=s.split(',').map(row=>numbers(row,2));
    ok(intervals.length<=9&&intervals.every(([a,b])=>a<b),'Enter up to nine increasing pairs, such as 1 6, 4 8.');
    const clipped=intervals.map(([a,b])=>[Math.max(a,start),Math.min(b,end)]).filter(([a,b])=>a<b);
    const merged=[],gaps=[];
    let cursor=start;
    for(const [a,b] of [...clipped].sort((p,q)=>p[0]-q[0])) {
      if(cursor<a)gaps.push([cursor,a]);
      if(merged.length&&a<=cursor)merged.at(-1)[1]=Math.max(cursor,b);
      else merged.push([a,b]);
      cursor=Math.max(cursor,b);
    }
    if(cursor<end)gaps.push([cursor,end]);
    const coverage=sum(merged.map(([a,b])=>b-a)),X=a=>46+590*(a-start)/width;
    let art=seq(5,i=>line(46+147.5*i,25,46+147.5*i,252)+txt(46+147.5*i,282,start+width*i/4)).join('');
    clipped.forEach(([a,b],i)=>art+=rect(X(a),28+i*175/clipped.length,X(b)-X(a),Math.min(28,150/clipped.length),purple));
    art+=rect(46,222,590,24);
    for(const [a,b] of merged)art+=rect(X(a),222,X(b)-X(a),24,mint);
    return {input:{intervals,window:[start,end]},check:{coverage,merged,gaps},art,
      cards:[['Covered',fmt(coverage)],['Utilization',fmt(100*coverage/width)+'%'],['Longest gap',fmt(Math.max(0,...gaps.map(([a,b])=>b-a)))]],
      note:'Purple tracks show clipped intervals. The mint track counts overlapping time once. Touching endpoints merge.',
      table:[['Segment','Start','End','Length'],...merged.map(([a,b])=>['Covered',a,b,fmt(b-a)]),...gaps.map(([a,b])=>['Gap',a,b,fmt(b-a)])]};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
