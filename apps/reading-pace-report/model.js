'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const seq=(n,f=i=>i)=>Array.from({length:n},(_,i)=>f(i));
const sum=xs=>xs.reduce((a,b)=>a+b,0);
const ok=(v,message)=>{if(!v)throw Error(message);};
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const dot=(x,y,r=5,fill=mint)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const line=(x,y,X,Y,color=grid,w=2)=>`<line x1="${x}" y1="${y}" x2="${X}" y2="${Y}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
const path=(points,color=mint,w=3,fill='none')=>`<polyline points="${points.map(p=>p.join(',')).join(' ')}" stroke="${color}" stroke-width="${w}" fill="${fill}" stroke-linecap="round" stroke-linejoin="round"/>`;
const numbers=(s,max=60)=>{
  const list=s.trim().split(/[ ,]+/);
  ok(list.length<=max && list.every(v=>/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(v) && Math.abs(Number(v))<=10000),'Use 1 to '+max+' numbers from −10000 to 10000, separated by spaces.');
  return list.map(Number);
};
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
  title: "Reading schedule",
  intro: "Set your session length and plot a path to the final page using the pace from your recent reading sessions.",
  fields: [
    ["Minutes per session", 25, 5, 90, 5],
    ["Book length", 360, 100, 900, 10],
    ["Progress (%)", 42, 0, 100],
    ["Pages per 20-minute session", "12 18 16 21"]
  ],
  run(targetMinutes,totalPages,percent,text) {
    const pages=numbers(text,16);
    ok(pages.every(v=>Number.isInteger(v)&&v>=0&&v<=500)&&sum(pages)>0,'Log 0 to 500 pages per session and at least one page in total.');
    const currentPage=Math.floor(totalPages*percent/100),sessions=pages.map(pages=>({minutes:20,pages}));
    const input={totalPages,currentPage,targetMinutes,sessions},remainingPages=totalPages-currentPage;
    const minutes=remainingPages*sessions.length*20/sum(pages),plannedSessions=Math.ceil(minutes/targetMinutes);
    const rate=sum(pages)/(sessions.length*20);
    const {X,Y,art:axes}=scale([0,plannedSessions||1],[0,totalPages]);
    const step=Math.max(1,Math.ceil(plannedSessions/10));
    const schedule=seq(Math.ceil(plannedSessions/step)+1,j=>{
      const n=Math.min(j*step,plannedSessions);
      return [n,n===plannedSessions?totalPages:Math.floor(currentPage+rate*n*targetMinutes)];
    });
    const points=schedule.map(([n,p])=>[X(n),Y(p)]);
    const art=axes+txt(88,24,'Page',ink,'start')+txt(643,24,'Sessions →',sub,'end')+path(points,mint)+points.map(p=>dot(...p,5,gold)).join('');
    return {input,check:{remainingPages,estimatedMinutes:Math.ceil(minutes),plannedSessions},art,
      cards:[['Pages left',remainingPages],['Minutes',Math.ceil(minutes)],['Sessions',plannedSessions]],table:[['Session','Projected page'],...schedule],
      note:'Pace is averaged over the entered 20-minute sessions. Gold dots mark selected checkpoints. The last session can be shorter.'};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
