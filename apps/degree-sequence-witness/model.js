'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const seq=(n,f=i=>i)=>Array.from({length:n},(_,i)=>f(i));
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
const ring=(cx,cy,r,n,i)=>[cx+r*Math.sin(2*Math.PI*i/n),cy-r*Math.cos(2*Math.PI*i/n)];

const lesson = {
  title: "Degree sequence and graph",
  intro: "Build a simple graph from vertex degrees. Highlight a vertex to trace its neighbors and check the realized degree.",
  fields: [
    ["Selected vertex", 2, 0, 11],
    ["Degrees · one per vertex", "3 3 2 2 2 2 2 0"]
  ],
  run(choice,text) {
    const degrees=numbers(text,12),n=degrees.length;
    ok(n>=2&&degrees.every(x=>Number.isInteger(x)&&x>=0),'Use 2 to 12 nonnegative whole numbers.');
    const left=degrees.slice(),edges=[],active=choice%n;
    let graphical=true;
    while(left.some(x=>x>0)){
      const order=seq(n).filter(i=>left[i]>0).sort((i,j)=>left[j]-left[i]||i-j);
      const a=order.shift();
      if(left[a]>order.length){graphical=false;edges.length=0;break;}
      for(const j of order.slice(0,left[a])){left[j]--;edges.push([a,j]);}
      left[a]=0;
    }
    const pts=seq(n,i=>ring(340,155,116,n,i));
    const adj=seq(n,()=>[]);
    let art='';
    for(const [i,j] of edges){
      const on=i===active||j===active;
      art+=line(...pts[i],...pts[j],on?mint:purple,on?5:2);
      adj[i].push(j);adj[j].push(i);
    }
    pts.forEach(([x,y],i)=>art+=dot(x,y,20,i===active?gold:adj[active].includes(i)?mint:ink)+txt(x,y+6,i,night));
    return {maximum:n-1,input:{degrees,include_components:true},check:{graphical,edge_count:edges.length},art,
      cards:[['Graph exists',graphical?'Yes':'No'],['Edges',graphical?edges.length:'—'],['Selected',active]],
      note:graphical?'Gold marks vertex '+active+'. Mint edges connect its neighbors. Other valid graphs may exist.':'These degrees cannot all be satisfied. No partial edges are shown.',
      table:[['Vertex','Requested','Neighbors'],...degrees.map((d,i)=>[i,d,adj[i].join(', ')||'—'])]};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
