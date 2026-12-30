
import {range,sum,fmt,element,badge,table,surface,chart,colors} from './ui.js';

const number=(key,label,value,min,max,step=1)=>({key,label,value,min,max,step,type:'number'});
const slider=(key,label,value,min,max,step=1)=>({...number(key,label,value,min,max,step),type:'range'});
const select=(key,label,value,options)=>({key,label,value,options,type:'select',live:true});
const pct=x=>fmt(x*100)+'%';
const near=(a,b,t=1e-8)=>Math.abs(a-b)<t;
function random(seed) {
  return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
}
const distribution=(p,matrix)=>range(p.length).map(j=>sum(p.map((x,i)=>x*matrix[i][j])));
function transitionGraph(parent,matrix) {
  const {ctx,width,height}=surface(parent,'Directed state transition graph. Probabilities appear in the table below.',230);
  const points=matrix.map((_,i)=>{
    const angle=i*Math.PI*2/matrix.length-Math.PI/2;
    return [width/2+Math.cos(angle)*190,height/2+Math.sin(angle)*70];
  });
  for(const [i,row] of matrix.entries()) for(const [j,p] of row.entries()){
    if(p===0)continue;
    const [a,b]=points[i], [x,y]=points[j];
    ctx.strokeStyle=colors[i];ctx.fillStyle=colors[i];ctx.lineWidth=1+p*3;
    if(i===j){
      ctx.beginPath();ctx.arc(a+21,b-10,14,-2,2.55);ctx.stroke();
      continue;
    }
    const d=Math.hypot(x-a,y-b), dx=(x-a)/d,dy=(y-b)/d;
    const bx=x-dx*18-dy*4,by=y-dy*18+dx*4;
    ctx.beginPath();ctx.moveTo(a+dx*18-dy*4,b+dy*18+dx*4);ctx.lineTo(bx,by);ctx.stroke();
    ctx.beginPath();ctx.moveTo(bx,by);ctx.lineTo(bx-10*dx-4*dy,by-10*dy+4*dx);ctx.lineTo(bx-10*dx+4*dy,by-10*dy-4*dx);ctx.fill();
  }
  points.forEach(([x,y],i)=>{
    ctx.beginPath();ctx.arc(x,y,18,0,2*Math.PI);ctx.fillStyle=colors[i];ctx.fill();
    ctx.fillStyle='#141322';ctx.font='bold 14px system-ui';ctx.textAlign='center';ctx.fillText(i+1,x,y+5);
  });
}
export function markov(raw,start,steps,walks) {
  const rows=JSON.parse(raw);
  if(!Array.isArray(rows)||rows.length<2||rows.length>5||rows.some(row=>!Array.isArray(row)
    ||row.length!==rows.length||row.some(x=>!Number.isFinite(x)||x<0||x>1)||!near(sum(row),1))){
    throw new RangeError('Use a 2–5 state square matrix. Each row must sum to one.');
  }
  if(!Number.isInteger(start)||start<0||start>=rows.length)throw new RangeError('The start state is outside the matrix.');
  if(!Number.isInteger(steps)||steps<1||steps>50)throw new RangeError('Use 1–50 steps.');
  if(!Number.isInteger(walks)||walks<50||walks>10000)throw new RangeError('Use 50–10,000 walks.');
  // Redistribute accepted decimal roundoff proportionally before exact and sampled calculations.
  const m=rows.map(row=>{const total=sum(row);return row.map(value=>value/total);});
  let p=range(m.length).map(i=>Number(i===start));
  const history=[p], rng=random(9041), counts=p.map(()=>0);
  for(let t=0;t<steps;t++){p=distribution(p,m);history.push(p);}
  for(let run=0;run<walks;run++){
    let state=start;
    for(let t=0;t<steps;t++){
      let q=rng(), j=0;
      for(;j<m.length-1;j++){q-=m[state][j];if(q<0)break;}
      state=j;
    }
    counts[state]++;
  }
  const totalVariation=sum(p.map((value,index)=>Math.abs(value-counts[index]/walks)))/2;
  return {m,p,history,counts,totalVariation};
}
export const app={
 title:'Markov Chain Playground',description:'Edit transition probabilities and compare exact state probabilities with simulated walks.',
 controls:[{key:'matrix',label:'Transition matrix JSON',type:'textarea',value:'[[0.7,0.2,0.1],[0.3,0.5,0.2],[0.1,0.3,0.6]]'},select('start','Start state','0',range(5).map(i=>[String(i),'State '+(i+1)])),slider('steps','Steps',16,1,50),number('walks','Simulated walks',2500,50,10000,50)],
 method:'Each row specifies where the chain can go from its current state. Multiplication by the transition matrix advances the distribution one step. Simulated walks use a reproducible random seed. Total variation distance is half the sum of the absolute differences between the exact and simulated final state probabilities.',
 render(p,{matrix,start,steps,walks}){
   const {m,p:result,history,counts,totalVariation}=markov(matrix,+start,steps,walks);
   chart(p,'State probabilities over time',result.map((_,j)=>({name:'State '+(j+1),points:history.map((r,i)=>[i,r[j]])})),{xLabel:'Step',yLabel:'Probability',yBounds:[0,1]});
    explore(p,'First visit probability',inspect(m,+start,steps),(Number(start)+1)%m.length);
   badge(p,'Final total variation distance · '+pct(totalVariation));
   table(p,['State','Exact final','Simulated final'],result.map((x,i)=>[i+1,pct(x),pct(counts[i]/walks)]));
   const rows=m.flatMap((r,i)=>r.map((v,j)=>[i+1,j+1,pct(v)]).filter((_,j)=>r[j]>0));
   element('h2','Transitions',p);transitionGraph(p,m);table(p,['From','To','Probability'],rows);
 }
};

// Each reading supplies a label, an explanation and a nonnegative bar height.
function explore(parent,title,readings,initial=0,select=()=>{}) {
  const box=document.createElement('section');
  box.className='study';
  box.setAttribute('aria-label',title);
  const heading=document.createElement('strong');
  heading.textContent=title;
  const message=document.createElement('div');
  message.setAttribute('role','status');
  box.append(heading);
  parent.append(box);
  if (!readings.length) {
    message.textContent='No entries for this selection.';
    box.append(message);
    return;
  }
  const strip=document.createElement('div');
  strip.className='study-strip';
  if (readings.length>80) strip.style.gap='0';
  strip.setAttribute('aria-hidden','true');
  const peak=Math.max(1e-15,...readings.map(row=>row[2]));
  for (const [label,detail,value] of readings) {
    const bar=document.createElement('i');
    bar.style.height=100*value/peak+'%';
    strip.append(bar);
  }
  const nav=document.createElement('div');
  nav.className='study-nav';
  const input=document.createElement('input');
  Object.assign(input,{type:'range',min:0,max:readings.length-1,value:initial,disabled:readings.length===1});
  input.setAttribute('aria-label',title);
  const arrow=(text,step)=>{
    const b=document.createElement('button');
    b.type='button';
    b.textContent=text;
    b.setAttribute('aria-label',(step>0?'Next ':'Previous ')+title);
    b.onclick=()=>{input.value=Number(input.value)+step; update();};
    return b;
  };
  const prev=arrow('←',-1),next=arrow('→',1);
  nav.append(prev,input,next);
  box.append(strip,nav,message);
  let last;
  function update() {
    const i=Number(input.value), [label,detail]=readings[i];
    last?.removeAttribute('data-current');
    last=strip.children[i];
    last.dataset.current='true';
    input.setAttribute('aria-valuetext',label);
    prev.disabled=i===0;
    next.disabled=i===readings.length-1;
    const name=document.createElement('b');
    name.textContent=label;
    message.replaceChildren(name,' · '+detail);
    select(i);
  }
  input.oninput=update;
  strip.onclick=event=>{
    const rect=strip.getBoundingClientRect();
    input.value=Math.floor((event.clientX-rect.left)/rect.width*readings.length);
    update();
  };
  update();
}

export function inspect(matrix,start,steps) {
  return matrix.map((_,target)=>{
    let alive=matrix.map((_,j)=>Number(j===start)),hit=alive[target],moment=0;
    alive[target]=0;
    for(let t=1;t<=steps;t++) {
      alive=distribution(alive,matrix);
      hit+=alive[target];
      moment+=t*alive[target];
      alive[target]=0;
    }
    return ['State '+(target+1),pct(Math.min(1,hit))+' visited · '+pct(Math.max(0,1-hit))+' unvisited · mean first step among hits '+(hit?fmt(moment/hit):'—'),hit];
  });
}
