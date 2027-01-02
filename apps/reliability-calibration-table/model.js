'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const seq=(n,f=i=>i)=>Array.from({length:n},(_,i)=>f(i));
const sum=xs=>xs.reduce((a,b)=>a+b,0);
const fmt=x=>Number(x.toPrecision(6)).toString();
const ok=(v,message)=>{if(!v)throw Error(message);};
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const dot=(x,y,r=5,fill=mint)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const line=(x,y,X,Y,color=grid,w=2)=>`<line x1="${x}" y1="${y}" x2="${X}" y2="${Y}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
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
  title: "Reliability diagram",
  intro: "Compare predicted probabilities with observed outcomes, change the bin count and inspect calibration gaps.",
  fields: [
    ["Bins", 5, 1, 12],
    ["Probabilities (%)", "5 12 22 30 35 42 55 63 70 76 81 95"],
    ["Observed outcomes (0 or 1)", "0 0 0 1 0 1 0 1 1 1 0 1"]
  ],
  run(size,text,labels) {
    const p=numbers(text), y=numbers(labels);
    ok(p.length===y.length&&p.every(x=>Number.isInteger(x)&&x>=0&&x<=100)&&y.every(x=>x===0||x===1),'Enter one binary outcome per whole-number percentage (0–100).');
    const predictions=p.map((v,i)=>[v/100,y[i]]);
    const groups=seq(size,()=>[]);
    predictions.forEach((pair,i)=>groups[Math.min(size-1,Math.floor(p[i]*size/100))].push(pair));
    const bins=groups.flatMap((g,i)=>g.length?[{lower:i/size,upper:(i+1)/size,count:g.length,
      mean:sum(g.map(x=>x[0]))/g.length,actual:sum(g.map(x=>x[1]))/g.length}]:[]);
    const ece=sum(bins.map(g=>g.count*Math.abs(g.mean-g.actual)))/p.length;
    const brier=sum(predictions.map(([v,t])=>(v-t)**2))/p.length;
    const {X,Y,art:axes}=scale([0,1],[0,1]);
    let art=axes+line(X(0),Y(0),X(1),Y(1),sub)+txt(100,24,'Observed rate',mint,'start')+txt(640,24,'Predicted probability →',purple,'end');
    for(const g of bins){
      const x=X(g.mean);
      art+=line(x,Y(g.mean),x,Y(g.actual),gold,4)+dot(x,Y(g.actual),5+Math.sqrt(g.count),mint);
    }
    return {input:{bins:size,predictions},check:{bins,ece,brier},art,cards:[['Mean gap',fmt(100*ece)+'%'],['Brier score',fmt(brier)],['Nonempty bins',bins.length]],
      table:[['Bin start','Cases','Mean prediction','Observed'],...bins.map(g=>[g.lower,g.count,g.mean,g.actual].map(fmt))],
      note:'The diagonal is perfect calibration. Gold lines show gaps from the diagonal. The mean gap weights each bin by its number of cases.'};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
