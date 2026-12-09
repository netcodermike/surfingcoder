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
   chart(p,'Gaps between confirmed primes',[{name:'Gap to previous prime',points:primes.slice(1).map((v,i)=>[v,v-primes[i]]),dots:true}],{xLabel:'Prime',yLabel:'Gap'});
 }
};
