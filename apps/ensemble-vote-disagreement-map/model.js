'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const seq=(n,f=i=>i)=>Array.from({length:n},(_,i)=>f(i));
const ok=(v,message)=>{if(!v)throw Error(message);};
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const rect=(x,y,w,h,fill=grid,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}"/>`;

const lesson = {
  title: "Vote matrix",
  intro: "Compare three classifiers case by case. Inspect their votes and find ties, majorities and unanimous decisions.",
  fields: [
    ["Inspect case", 3, 1, 12],
    ["Oak labels", "A B B C C A B A"],
    ["Pine labels", "A B A C B B B A"],
    ["Ash labels", "A A C C C A A A"]
  ],
  run(index,...rows) {
    const labels=rows.map(row=>row.trim().toUpperCase().split(/\s+/));
    const maximum=labels[0].length;
    ok(maximum<=12&&labels.every(a=>a.length===maximum&&a.every(v=>/^[A-D]$/.test(v))),'Use matching rows of up to 12 labels A to D separated by spaces.');
    const names=['Oak','Pine','Ash'], models=Object.fromEntries(names.map((name,i)=>[name,labels[i]]));
    const unanimous=[], no_majority=[], table=[['Case',...names,'Decision']];
    const pick=Math.min(index,maximum), step=550/maximum;
    let art=names.map((v,i)=>txt(14,90+i*61,v,sub,'start')).join('');
    seq(maximum,i=>{
      const votes=labels.map(row=>row[i]);
      const verdict=new Set(votes).size;
      if(verdict===1)unanimous.push(i+1);
      if(verdict===3)no_majority.push(i+1);
      const winner=votes.find((v,k)=>votes.indexOf(v)!==k);
      const x=91+i*step;
      if(i+1===pick)art+=rect(x,10,step,284,'#494064',9);
      art+=txt(x+step/2,39,i+1,i+1===pick?gold:ink);
      votes.forEach((v,k)=>{
        art+=rect(x+4,56+61*k,step-8,52,colors[v.charCodeAt(0)-65])+txt(x+step/2,89+61*k,v,night);
      });
      art+=txt(x+step/2,269,winner||'—',winner?mint:pink);
      table.push([i+1,...votes,winner||'No majority']);
    });
    return {input:{models},check:{cases:maximum,unanimous,no_majority},maximum,art,table,
      cards:[['Unanimous',unanimous.length],['No majority',no_majority.length],['Case '+pick,table[pick][4]]],
      note:'Read down each column. The bottom letter has at least two votes. A dash means all three classifiers chose different labels.'};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
