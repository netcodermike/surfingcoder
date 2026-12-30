import {range,element,badge,chart,board} from './ui.js';

const slider=(key,label,value,min,max,step=1)=>({key,label,value,min,max,step,type:'range'});

export function sieve(n,limit=n){
  if (!Number.isInteger(n) || n < 2 || n > 100000 || !Number.isInteger(limit) || limit < 1) {
    throw new RangeError('Use a whole-number upper bound from 2 to 100,000 and a positive whole-number pivot limit.');
  }
  const factors=new Uint32Array(n+1);
  const pivots=[];
  let nextPivot;
  for(let p=2;p*p<=n;p++) {
    if(factors[p]) continue;
    if(p>limit) {nextPivot=p;break;}
    pivots.push(p);
    for(let k=p*p;k<=n;k+=p) if(!factors[k]) factors[k]=p;
  }
  const remaining=range(n-1).map(i=>i+2).filter(i=>!factors[i]);
  const primes=nextPivot?remaining.filter(i=>i<nextPivot*nextPivot):remaining;
  return {remaining,primes,pivots,factors,nextPivot};
}
export const app={
 title:'Prime Sieve Observatory',description:'Step through the Sieve of Eratosthenes and graph gaps between primes.',
 controls:[slider('n','Upper bound',120,20,300),slider('pivot','Process primes up to',18,1,18)],
 method:'Starting at p², cross out multiples of each surviving prime p up to the square root of the upper bound. Until that point, uncrossed cells are candidates.',
 render(p,{n,pivot},state){
   const {remaining,primes,pivots,factors,nextPivot}=sieve(n,pivot);
   badge(p,nextPivot
     ? 'Sieve in progress · '+primes.length+' confirmed · '+(remaining.length-primes.length)+' candidates'
     : 'Sieve complete · '+primes.length+' primes');
   const label=element('label',null,p,'factor-toggle');
   const show=element('input',null,label);
   show.type='checkbox';
   show.checked=Boolean(state.factors);
   label.append(' Show first prime factor');
   const grid=board(p,Math.min(12,n));
   grid.classList.toggle('show-factors',show.checked);
   show.addEventListener('change',()=>{
     state.factors=show.checked;
     grid.classList.toggle('show-factors',show.checked);
   });
   const confirmed=new Set(primes);
   for(const k of range(n-1).map(i=>i+2)){
     const cell=element('div',null,grid,'tile small');
     const value=element('span',k,cell,'tile-number');
     const factor=factors[k];
     cell.classList.toggle('highlight',pivots.includes(k));
     cell.classList.toggle('crossed',Boolean(factor));
     cell.classList.toggle('confirmed',confirmed.has(k));
     const detail=factor?'first prime factor '+factor:confirmed.has(k)?'confirmed prime':'candidate';
     cell.title=k+' · '+detail;
     if(factor)element('small','÷'+factor,cell,'cell-factor');
     value.append(element('span',', '+detail,null,'visually-hidden'));
   }
    explore(p,'Confirmed gap frequencies',inspect(primes),0);
   chart(p,'Gaps between confirmed primes',[{name:'Gap to previous prime',points:primes.slice(1).map((v,i)=>[v,v-primes[i]]),dots:true}],{xLabel:'Prime',yLabel:'Gap'});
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

export function inspect(primes) {
  const bins=new Map();
  for (let i=1;i<primes.length;i++) {
    const gap=primes[i]-primes[i-1];
    if(!bins.has(gap)) bins.set(gap,[]);
    bins.get(gap).push(primes[i-1]+' → '+primes[i]);
  }
  return [...bins].sort(([a],[b])=>a-b).map(([gap,pairs])=>
    ['Gap '+gap,pairs.length+' pairs · first '+pairs[0]+' · last '+pairs.at(-1),pairs.length]);
}
