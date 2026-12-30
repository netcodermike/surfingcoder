
import {range,sum,fmt,element,badge,table,surface,chart,colors,board} from './ui.js';

const number=(key,label,value,min,max,step=1)=>({key,label,value,min,max,step,type:'number'});
const slider=(key,label,value,min,max,step=1)=>({...number(key,label,value,min,max,step),type:'range'});
const select=(key,label,value,options)=>({key,label,value,options,type:'select',live:true});
const pct=x=>fmt(x*100)+'%';
const near=(a,b,t=1e-8)=>Math.abs(a-b)<t;
const bounds=(x,min,max)=>Math.min(max,Math.max(min,x));
function expect(ok,label){if(!ok)throw Error(label);}
function random(seed) {
  return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
}
function binomialData(base,sens,spec){
  return [base*sens,(1-base)*(1-spec),base*(1-sens),(1-base)*spec];
}
function bayesData(base,sens,spec,size){
  const model=binomialData(base,sens,spec), counts=[0,0,0,0], next=random(4804);
  for(let i=0;i<size;i++){
    const condition=next()<base, positive=next()<(condition?sens:1-spec);
    counts[positive?(condition?0:1):(condition?2:3)]++;
  }
  return {model,counts};
}
const harmonics=(weights,x)=>sum(weights.map((w,i)=>w*Math.sin((i+1)*x)));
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
function markov(raw,start,steps,walks) {
  const m=JSON.parse(raw);
  if(!Array.isArray(m)||m.length<2||m.length>5||m.some(row=>!Array.isArray(row)||row.length!==m.length||row.some(x=>typeof x!=='number'||x<0||x>1)||!near(sum(row),1)))throw new RangeError('Use a 2–5 state square matrix. Each row must sum to one.');
  if(start>=m.length)throw new RangeError('The start state is outside the matrix.');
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
  return {m,p,history,counts};
}
const fractals={
  line:{name:'Diagonal line',base:2,positions:[[0,0],[1,1]]},
  carpet:{name:'Sierpiński carpet',base:3,positions:range(9).filter(i=>i!==4).map(i=>[i%3,Math.floor(i/3)])},
  cantor:{name:'Cantor dust',base:3,positions:[[0,0],[0,2],[2,0],[2,2]]}
};
function fractalData(kind,depth){
  const {base,positions}=fractals[kind], counts=[[1,1]];
  let points=[[0,0]];
  for(let d=1;d<=depth;d++){
    points=points.flatMap(([x,y])=>positions.map(([i,j])=>[x*base+i,y*base+j]));
    counts.push([base**d,points.length]);
  }
  return {points,counts,dimension:Math.log(positions.length)/Math.log(base)};
}
const integrands={
  cubic:{name:'x³',fn:x=>x*x*x,integral:0.25},
  sine:{name:'sin(πx)',fn:x=>Math.sin(Math.PI*x),integral:2/Math.PI},
  gaussian:{name:'eˣ',fn:Math.exp,integral:Math.E-1}
};
function quadrature(f,n){
  const h=1/n;
  const middle=sum(range(n).map(i=>f((i+.5)*h)))*h;
  const inner=range(n-1).map(i=>f((i+1)*h));
  const edges=f(0)+f(1);
  return [middle,(edges/2+sum(inner))*h,(edges+sum(inner.map((v,i)=>v*(i%2?2:4))))*h/3];
}
const mod=(a,m)=>((a%m)+m)%m;
function inverse(a,m){
  let r=m, q=mod(a,m), s=0, t=1;
  while(q){const k=Math.floor(r/q);[r,q]=[q,r-k*q];[s,t]=[t,s-k*t];}
  return r===1?mod(s,m):null;
}
function sieve(n,limit=n){
  const prime=Array(n+1).fill(true);
  prime[0]=prime[1]=false;
  const pivots=[];
  for(let p=2;p*p<=n&&p<=limit;p++)if(prime[p]){
    pivots.push(p);
    for(let k=p*p;k<=n;k+=p)prime[k]=false;
  }
  return {remaining:range(n+1).filter(i=>prime[i]),pivots};
}
export function nearest(sites, x, y, metric = 'euclidean') {
  if (metric !== 'euclidean' && metric !== 'manhattan') throw new RangeError('Choose an available distance metric.');
  const distances = sites.map(([a,b]) => metric === 'manhattan' ? Math.abs(a-x) + Math.abs(b-y) : Math.hypot(a-x,b-y));
  const shortest = Math.min(...distances);
  const ties = distances.flatMap((distance, index) => distance === shortest ? [index] : []);
  return { index: ties[0] ?? -1, distances, ties };
}
export const app={
 title:'Voronoi Playground',description:'Move sites and watch the nearest-neighbor regions change.',
 controls:[select('mode','Interaction','move',[['move','Drag sites'],['probe','Probe distances']]),
   select('metric','Distance metric','euclidean',[['euclidean','Euclidean'],['manhattan','Manhattan']])],
 method:'Select Euclidean straight-line or Manhattan grid distance to compare cell shapes. Drag sites or select Probe distances to inspect the nearest sites. Arrow keys move the probe in Probe distances mode and move site 1 in Drag sites mode.',
 check(){expect(nearest([[0,0],[3,4]],2,3).index===1&&nearest([[0,0],[3,4]],0,0).distances[1]===5,'Voronoi distances');},
 render(p,{mode,metric},state){
   const sites=state.sites??=[[142,98],[421,70],[634,157],[279,260],[506,287]];
   const label = mode === 'probe' ? 'Interactive nearest-neighbor regions. Use arrow keys to move the probe.' :
     'Interactive nearest-neighbor regions. Use arrow keys to move the site selected below.';
   const {canvas,ctx,width,height}=surface(p,label,360);
   canvas.tabIndex=0;
   const info=badge(p,'Drag a colored site or switch to Probe distances.'), data=element('p','',p);
   const coverage=element('div',null,p);
   function draw(){
     coverage.replaceChildren();
     const counts=sites.map(()=>0);
     ctx.fillStyle='#111222';ctx.fillRect(0,0,width,height);
     const step=5;
     for(let y=0;y<height;y+=step)for(let x=0;x<width;x+=step){
       const chosen = nearest(sites, x + step/2, y + step/2, metric).index;
       counts[chosen]++;ctx.fillStyle=colors[chosen]+'55';ctx.fillRect(x,y,step,step);
     }
    explore(coverage,'Region coverage · sampled area',inspect(counts,sites),state.site??0,i=>{state.site=i;});
     sites.forEach(([x,y],i)=>{
       ctx.fillStyle=colors[i];ctx.beginPath();ctx.arc(x,y,9,0,2*Math.PI);ctx.fill();ctx.fillStyle='#fff';ctx.font='bold 15px system-ui';ctx.fillText(i+1,x+13,y+5);
     });
     if(state.probe){
       const [x,y]=state.probe, {index,distances,ties}=nearest(sites,x,y,metric);
       ctx.fillStyle='#fff';ctx.fillRect(x-3,y-3,6,6);
       info.textContent=ties.length > 1 ? 'Tied nearest sites · '+ties.map(i=>i+1).join(', ') : 'Nearest site · '+(index+1);
       data.textContent=distances.map((d,i)=>'Site '+(i+1)+': '+fmt(d)).join('  ·  ');
     }
   }
   function position(e){const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*width/r.width,(e.clientY-r.top)*height/r.height];}
   let drag=null;
   canvas.onpointerdown=e=>{const [x,y]=position(e);if(mode==='probe'){state.probe=[x,y];draw();return;}const pick=nearest(sites,x,y);if(pick.distances[pick.index]<30){drag=pick.index;state.site=drag;canvas.setPointerCapture(e.pointerId);}};
   canvas.onpointermove=e=>{if(drag!==null){const [x,y]=position(e);sites[drag]=[bounds(x,5,width-5),bounds(y,5,height-5)];draw();}};
   canvas.onlostpointercapture=()=>{drag=null;};
   canvas.onkeydown = event => {
     const delta = {ArrowLeft:[-5,0],ArrowRight:[5,0],ArrowUp:[0,-5],ArrowDown:[0,5]}[event.key];
     if (!delta) return;
     event.preventDefault();
     const source = mode === 'probe' ? state.probe ?? [width/2, height/2] : sites[state.site??0];
     const moved = [bounds(source[0]+delta[0],5,width-5),bounds(source[1]+delta[1],5,height-5)];
     if (mode === 'probe') state.probe = moved;
     else sites[state.site??0] = moved;
     draw();
   };
   draw();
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

export function inspect(counts,sites) {
  const total=counts.reduce((a,b)=>a+b,0);
  return counts.map((v,i)=>['Site '+(i+1),fmt(100*v/total)+'% of map · position '+sites[i].map(fmt).join(', '),v]);
}
