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
  title: "Rolling median and residuals",
  intro: "Compare raw samples against a median filter. Adjust its window and inspect corrections without discarding the original data.",
  fields: [
    ["Window radius", 2, 0, 7],
    ["Samples", "1 2 2 3 3 9 4 3 4 6 5 6 5 0 7 8 7 6"],
    ["Trace", "Both", ["Both", "Residual"]]
  ],
  run(radius,s,mode) {
    const values=numbers(s),window=2*radius+1,input={values,window},z=compute(input);
    const delta=values.map((x,i)=>x-z.filtered[i]);
    const traces=mode==='Both'?[values,z.filtered]:[delta];
    const {X,Y,art}=scale([0,values.length-1],[0,...traces.flat()]);
    let drawing=art;
    traces.forEach((list,j)=>{
      const points=list.map((v,i)=>[X(i),Y(v)]),color=j?mint:purple;
      drawing+=path(points,color,4)+points.map(p=>dot(...p,4,color)).join('');
    });
    const i=z.peakChangeIndex;
    if(i!==null)drawing+=dot(X(i),Y(traces[0][i]),8,gold);
    return {input,check:z,art:drawing,
      cards:[['Window',window],['Changed',z.changedIndices.length],['Peak index',i??'—']],
      note:(mode==='Both'?'Purple is the input and mint is the rolling median.':'Purple shows the original minus the filtered value.')+' Gold marks the first largest correction. Endpoint windows use available samples.',
      table:[['Index','Original','Filtered','Residual'],...values.map((v,i)=>[i,v,fmt(z.filtered[i]),fmt(delta[i])])]};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
