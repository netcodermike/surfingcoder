'use strict';
const compute = typeof module !== 'undefined' ? require('./core.js') : window.analyze;
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const fmt=x=>Number(x.toPrecision(6)).toString();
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
  title: "Residual inspection",
  intro: "Plot measurement error against a fitted drift line. Adjust sample spacing and compare raw errors with corrected residuals.",
  fields: [
    ["Hours between readings", 3, 1, 12],
    ["Errors (reading − reference)", "1 1.6 1.2 2.8 2.5 3.1 4.1 4.2"],
    ["Display", "Raw error", ["Raw error", "Residual"]]
  ],
  run(spacing,text,mode) {
    const errors=numbers(text,24);
    ok(errors.length>=2,'Enter at least two measurement errors.');
    const samples=errors.map((e,i)=>[i*spacing,0,e]),input={samples},check=compute(input);
    const times=samples.map(s=>s[0]),fit=times.map(t=>check.offset+t*check.driftPerHour);
    const residual=errors.map((v,i)=>v-fit[i]),raw=mode==='Raw error';
    const values=raw?errors:residual;
    const bound=Math.max(1e-9,...values.map(Math.abs));
    const {X,Y,art:axes}=scale(times,[0,-bound/10,bound/10,...values,...(raw?fit:[])]);
    let art=axes+txt(88,23,mode,ink,'start')+txt(640,23,'Hours →',sub,'end');
    art+=path(times.map((t,i)=>[X(t),Y(raw?fit[i]:0)]),gold);
    values.forEach((v,i)=>{art+=line(X(times[i]),Y(raw?fit[i]:0),X(times[i]),Y(v),purple,2)+dot(X(times[i]),Y(v),6,mint);});
    return {input,check,art,cards:[['Offset',fmt(check.offset)],['Drift / hour',fmt(check.driftPerHour)],['RMSE',fmt(check.rmse)]],
      table:[['Hour','Error','Fit','Residual'],...times.map((t,i)=>[t,errors[i],fmt(fit[i]),fmt(residual[i])])],
      note:'Gold shows the linear trend or the zero line after correction. The vertical gaps are residual errors. Export uses a zero reference.'};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
