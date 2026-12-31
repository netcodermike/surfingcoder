'use strict';
const compute = typeof module !== 'undefined' ? require('./core.js') : window.analyze;
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const seq=(n,f=i=>i)=>Array.from({length:n},(_,i)=>f(i));
const fmt=x=>Number(x.toPrecision(6)).toString();
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const dot=(x,y,r=5,fill=mint)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const line=(x,y,X,Y,color=grid,w=2)=>`<line x1="${x}" y1="${y}" x2="${X}" y2="${Y}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
const path=(points,color=mint,w=3,fill='none')=>`<polyline points="${points.map(p=>p.join(',')).join(' ')}" stroke="${color}" stroke-width="${w}" fill="${fill}" stroke-linecap="round" stroke-linejoin="round"/>`;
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
  title: "One ideal tide cycle",
  intro: "Move the time marker and change the range to explore a repeating tide model. This is a teaching example only.",
  fields: [
    ["Elapsed hours", 4, 0, 24, 0.25],
    ["Period · hours", 12, 6, 18, 0.25],
    ["Amplitude · m", 2, 0, 5, 0.1],
    ["Mean · m", 3, -1, 6, 0.1]
  ],
  run(elapsed,period,amplitude,mean) {
    const input={elapsed,period,amplitude,mean,includeNext:true};
    const z=compute(input),t=elapsed%period;
    const {X,Y,art}=scale([0,period],[mean-amplitude,mean+amplitude]);
    const sample=seq(97,i=>[period*i/96,compute({...input,elapsed:period*i/96}).height]);
    const pts=sample.map(([x,y])=>[X(x),Y(y)]);
    return {input,check:z,art:art+line(X(0),Y(mean),X(period),Y(mean),purple)+path(pts,blue,5)+line(X(t),27,X(t),256,gold)+dot(X(t),Y(z.height),9,gold),
      cards:[['Height',fmt(z.height)+' m'],['Next high',z.nextHighIn===null?'—':fmt(z.nextHighIn)+' h'],['Next low',z.nextLowIn===null?'—':fmt(z.nextLowIn)+' h']],
      note:'Hours into the cycle versus height in meters. The gold marker is at '+fmt(z.phaseDegrees)+'° and the tide is '+z.trend+'. The purple line is mean height.',
      table:[['Hour in cycle','Meters'],...sample.map(p=>p.map(fmt))]};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
