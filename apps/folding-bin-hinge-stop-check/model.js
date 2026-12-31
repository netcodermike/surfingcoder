'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const seq=(n,f=i=>i)=>Array.from({length:n},(_,i)=>f(i));
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const line=(x,y,X,Y,color=grid,w=2)=>`<line x1="${x}" y1="${y}" x2="${X}" y2="${Y}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;

const lesson = {
  title: "Feasible hinge angles",
  intro: "Change panel limits and compare what each hinge can reach alone with what still allows the lid to fit.",
  fields: [
    ["Front upper rotation · °", 30, 0, 45],
    ["Side upper rotation · °", 25, 10, 55],
    ["Lid lower stop · °", 40, 0, 45]
  ],
  run(a,b,c) {
    const rows=[['Front',-20,a,-60,45],['Side',10,b,-15,50],['Lid',-15,0,c,45]];
    const input=[['panel','change_low','change_high','stop_low','stop_high'],...rows].map(r=>r.join('\t')).join('\n')+'\n';
    const ranges=[];
    let l=0,h=0;
    for(const [,lo,hi,s,t] of rows) {
      l=Math.max(l+lo,s);h=Math.min(h+hi,t);
      if(l>h)break;
      ranges.push([l,h]);
    }
    const feasible=ranges.length===3,whole=ranges.map(r=>r.slice());
    if(feasible)for(let i=1;i>=0;i--){
      whole[i][0]=Math.max(whole[i][0],whole[i+1][0]-rows[i+1][2]);
      whole[i][1]=Math.min(whole[i][1],whole[i+1][1]-rows[i+1][1]);
    }
    const X=x=>274+x*7;
    let art=seq(8,i=>line(X(i*10-20),15,X(i*10-20),260)+txt(X(i*10-20),285,(i*10-20)+'°')).join('');
    const table=[['Panel','Forward (°)','Whole chain (°)']];
    rows.forEach(([name],i)=>{
      const y=46+i*78;
      art+=txt(30,y+14,name,ink,'start');
      if(ranges[i])art+=line(X(ranges[i][0]),y,X(ranges[i][1]),y,purple,13);
      if(feasible)art+=line(X(whole[i][0]),y+22,X(whole[i][1]),y+22,mint,13);
      table.push([name,ranges[i]?.join(' to ')||'—',feasible?whole[i].join(' to '):'—']);
    });
    return {input,check:{feasible,...(feasible?{ranges:whole}:{})},art,table,
      cards:[['Chain',feasible?'Feasible':'Blocked'],['Start','0°'],['Lid range',feasible?whole[2].join(' to ')+'°':'—']],
      instructions:'Save the panels as TSV. Run the F# tool with input.tsv and a start angle of 0.',
      note:'Purple shows reachable angles up to each panel. Mint shows the narrower ranges that satisfy all later stops.'};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
