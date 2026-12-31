'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const seq=(n,f=i=>i)=>Array.from({length:n},(_,i)=>f(i));
const ok=(v,message)=>{if(!v)throw Error(message);};
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const dot=(x,y,r=5,fill=mint)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const path=(points,color=mint,w=3,fill='none')=>`<polyline points="${points.map(p=>p.join(',')).join(' ')}" stroke="${color}" stroke-width="${w}" fill="${fill}" stroke-linecap="round" stroke-linejoin="round"/>`;
const numbers=(s,max=60)=>{
  const list=s.trim().split(/[ ,]+/);
  ok(list.length<=max && list.every(v=>/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(v) && Math.abs(Number(v))<=10000),'Use 1 to '+max+' numbers from −10000 to 10000, separated by spaces.');
  return list.map(Number);
};

const lesson = {
  title: "Permutation orbits",
  intro: "Apply a permutation repeatedly or move backward through its cycles. Each row follows one starting index.",
  fields: [
    ["Power", 2, -10, 10],
    ["Mapping · zero-based", "2 0 1 4 5 6 3 7"]
  ],
  run(power,s) {
    const mapping=numbers(s,10),n=mapping.length;
    ok(mapping.every(x=>Number.isInteger(x)&&x>=0&&x<n)&&new Set(mapping).size===n,'Use each integer from 0 to one less than the list length exactly once.');
    const at=(i,k)=>{
      for(let j=0;j<Math.abs(k);j++)i=k<0?mapping.indexOf(i):mapping[i];
      return i;
    };
    let order=1;
    while(mapping.some((v,i)=>at(i,order)!==i))order++;
    const powered=mapping.map((v,i)=>at(i,power)),steps=Math.max(1,Math.abs(power));
    const X=j=>46+588*j/steps,Y=i=>155+(i-(n-1)/2)*(252/Math.max(n-1,1));
    let art='';
    mapping.forEach((_,i)=>{
      const pts=seq(steps+1,j=>[X(j),Y(at(i,j*Math.sign(power)))]);
      art+=path(pts,colors[i%5],3)+txt(22,Y(i)+6,i,ink)+txt(657,Y(i)+6,i,ink);
      for(const pt of pts)art+=dot(...pt,4,ink);
    });
    return {input:{mapping,power},check:{order:String(order),powered},art,
      cards:[['Order',order],['Power',power],['Fixed indices',powered.filter((v,i)=>v===i).length]],
      note:'Read left to right. A dot is a step boundary. The order is the first positive power that returns every index to itself.',
      table:[['Start','One step','Selected power'],...mapping.map((v,i)=>[i,v,powered[i]])]};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
