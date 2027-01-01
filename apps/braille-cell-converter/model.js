'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const seq=(n,f=i=>i)=>Array.from({length:n},(_,i)=>f(i));
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const dot=(x,y,r=5,fill=mint)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const rect=(x,y,w,h,fill=grid,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}"/>`;

const lesson = {
  title: "Braille dot patterns",
  intro: "Explore Unicode Braille by dot number and compare neighboring six-dot or eight-dot cells.",
  fields: [
    ["Cell value", 37, 0, 255],
    ["Layout", "Six dots", ["Six dots", "Eight dots"]]
  ],
  run(value,layout) {
    const dotCount=layout==='Six dots'?6:8, maximum=2**dotCount-1;
    const active=Math.min(maximum,value);
    const values=seq(5,i=>Math.max(0,Math.min(maximum-4,active-2))+i);
    const cells=values.map(v=>seq(dotCount,i=>i+1).filter(k=>v&(1<<(k-1))));
    const codePoints=values.map(v=>'U+'+(0x2800+v).toString(16).toUpperCase());
    const text=String.fromCodePoint(...values.map(v=>0x2800+v));
    const art=cells.map((cell,i)=>{
      const x=84+128*i,selected=values[i]===active;
      let a=rect(x-59,14,118,280,selected?'#443569':'#25203c',14)+txt(x,43,values[i],selected?gold:ink);
      for(let k=1;k<=dotCount;k++){
        const px=x+([1,2,3,7].includes(k)?-23:23),py=86+(k>6?3:(k-1)%3)*46;
        const on=cell.includes(k);
        a+=dot(px,py,18,on?mint:night)+txt(px,py+6,k,on?night:sub);
      }
      return a+txt(x,272,codePoints[i],ink);
    }).join('');
    return {input:{cells,dotCount},check:{cells,codePoints,text},maximum,art,
      cards:[['Value',active],['Character',text[values.indexOf(active)]],['Raised',cells[values.indexOf(active)].length]],
      table:[['Character','Unicode','Raised dots'],...cells.map((c,i)=>[text[i],codePoints[i],c.join(', ')||'None'])],
      note:'Mint dots are raised. Each numbered position is one bit. The highlighted card follows your selection. These patterns encode cells, not language translations.'};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
