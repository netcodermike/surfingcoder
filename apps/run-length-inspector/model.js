'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const seq=(n,f=i=>i)=>Array.from({length:n},(_,i)=>f(i));
const fmt=x=>Number(x.toPrecision(6)).toString();
const ok=(v,message)=>{if(!v)throw Error(message);};
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const rect=(x,y,w,h,fill=grid,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}"/>`;
const numbers=(s,max=60)=>{
  const list=s.trim().split(/[ ,]+/);
  ok(list.length<=max && list.every(v=>/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(v) && Math.abs(Number(v))<=10000),'Use 1 to '+max+' numbers from −10000 to 10000, separated by spaces.');
  return list.map(Number);
};

const lesson = {
  title: "Run-length encoding",
  intro: "Repeat a byte pattern and inspect compression gains, run boundaries and the cost of short runs.",
  fields: [
    ["Repeat pattern", 3, 1, 16],
    ["Bytes (0–255)", "7 7 7 7 1 1 2 2 2 2 2 7"]
  ],
  run(repeat,text) {
    const pattern=numbers(text,24);
    ok(pattern.every(v=>Number.isInteger(v)&&v>=0&&v<=255),'Use up to 24 bytes from 0 to 255.');
    const values=seq(repeat,()=>pattern).flat(),runs=[];
    for(const v of values){
      const last=runs.at(-1);
      if(last&&last[0]===v&&last[1]<255)last[1]++;
      else runs.push([v,1]);
    }
    const rawBytes=values.length,encodedBytes=runs.length*2,bytesSaved=rawBytes-encodedBytes;
    const k=600/Math.max(rawBytes,encodedBytes);
    let art=txt(40,38,'Raw · '+rawBytes+' bytes',ink,'start')+txt(40,175,'Value + count · '+encodedBytes+' bytes',ink,'start');
    let x=40;
    runs.forEach(([v,n],i)=>{
      const color=colors[i%5];
      art+=rect(x,59,n*k,72,color,1)+rect(40+i*2*k,198,2*k,72,color,1);
      if(n*k>39)art+=txt(x+n*k/2,102,v,night);
      if(2*k>41)art+=txt(40+(i*2+1)*k,240,'×'+n,night);
      x+=n*k;
    });
    return {input:{values},check:{runs,rawBytes,encodedBytes,bytesSaved,roundTrip:true},art,
      cards:[['Runs',runs.length],['Saved bytes',bytesSaved],['Encoded / raw',fmt(100*encodedBytes/rawBytes)+'%']],
      table:[['Run','Byte','Length'],...runs.map(([v,n],i)=>[i+1,v,n])],
      note:'Matching colors link each run to its encoded pair. Runs split at 255 bytes. A negative saving means the encoding grew.'};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
