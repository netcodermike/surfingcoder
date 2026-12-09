
import {fmt,element,badge,table,colors} from './ui.js';

const number=(key,label,value,min,max,step=1)=>({key,label,value,min,max,step,type:'number'});
const slider=(key,label,value,min,max,step=1)=>({...number(key,label,value,min,max,step),type:'range'});
const pct=x=>fmt(x*100)+'%';
function random(seed) {
  return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
}
function binomialData(base,sens,spec){
  return [base*sens,(1-base)*(1-spec),base*(1-sens),(1-base)*spec];
}
export function bayesData(base,sens,spec,size){
  if (![base,sens,spec].every(value=>Number.isFinite(value)&&value>=0&&value<=1)) {
    throw new RangeError('Use probabilities from zero to one.');
  }
  if (!Number.isInteger(size)||size<100||size>50000) throw new RangeError('Use 100–50,000 simulated people.');
  const model=binomialData(base,sens,spec), counts=[0,0,0,0], next=random(4804);
  for(let i=0;i<size;i++){
    const condition=next()<base, positive=next()<(condition?sens:1-spec);
    counts[positive?(condition?0:1):(condition?2:3)]++;
  }
  const [truePositive,falsePositive,falseNegative,trueNegative]=model;
  const positive=truePositive+falsePositive;
  const negative=falseNegative+trueNegative;
  return {model,counts,positivePosterior:positive?truePositive/positive:null,
    negativePosterior:negative?falseNegative/negative:null};
}
export const app={
 title:'Bayes Lab',description:'Adjust a base rate and a test’s accuracy to see which positive results are expected to be correct.',
 controls:[slider('base','Base rate (%)',8,0,100),slider('sens','Sensitivity (%)',92,0,100),slider('spec','Specificity (%)',90,0,100),number('size','Simulated people',5000,100,50000)],
 method:'Bayes’ rule divides each joint probability by the probability of that test outcome. Compare how evidence from a positive or negative result changes the probability of the condition. The simulated population uses a fixed seed so runs are reproducible.',
 render(p,{base,sens,spec,size}){
   const {model,counts,positivePosterior,negativePosterior}=bayesData(base/100,sens/100,spec/100,size);
   const names=['True positive','False positive','False negative','True negative'];
   const posteriors=element('div',null,p,'posteriors');
   badge(posteriors,positivePosterior===null?'Positive results have zero probability.'
     :'Has the condition after a positive result · '+pct(positivePosterior));
   badge(posteriors,negativePosterior===null?'Negative results have zero probability.'
     :'Has the condition after a negative result · '+pct(negativePosterior));
   const bars=element('div',null,p,'bar-list');
   model.forEach((value,i)=>{
      const bar=element('div',names[i]+' · '+pct(value),bars,'bar');
      bar.style.setProperty('--size',value*100+'%');bar.style.setProperty('--swatch',colors[i]);
   });
   table(p,['Outcome','Expected share','Simulated people'],model.map((v,i)=>[names[i],pct(v),counts[i]]));
 }
};
