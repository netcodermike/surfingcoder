'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const seq=(n,f=i=>i)=>Array.from({length:n},(_,i)=>f(i));
const ok=(v,message)=>{if(!v)throw Error(message);};
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const dot=(x,y,r=5,fill=mint)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const ring=(cx,cy,r,n,i)=>[cx+r*Math.sin(2*Math.PI*i/n),cy-r*Math.cos(2*Math.PI*i/n)];

const lesson = {
  title: "Align two marker rings",
  intro: "Spin the observed ring to locate exact matches, repeated alignments and reversed sequences.",
  fields: [
    ["Starting offset", 2, 0, 7],
    ["Reference ring", "ABCDABCD"],
    ["Observed ring", "CDABCDAB"],
    ["Reading direction", "Forward", ["Forward", "Backward"]]
  ],
  run(offset,ref,obs,way) {
    const reference=[...ref.toUpperCase()],observed=[...obs.toUpperCase()];
    ok(/^[A-Za-z]{8}$/.test(ref)&&/^[A-Za-z]{8}$/.test(obs),'Both rings need exactly eight A–Z markers.');
    const matches=(i,step)=>seq(8,j=>reference[(i+step*j+8)%8]===observed[j]);
    const list=step=>seq(8).filter(i=>matches(i,step).every(Boolean));
    const allOffsets=list(1),reflectedOffsets=list(-1),step=way==='Forward'?1:-1,flags=matches(offset,step);
    let art='';
    const table=[['Slot','Reference','Observed','Match']];
    for(let i=0;i<8;i++) {
      const j=(offset+step*i+8)%8;
      for(const [cx,k,ch] of [[186,j,reference[j]],[494,i,observed[i]]]){
        const [x,y]=ring(cx,154,105,8,i);
        art+=dot(x,y,24,flags[i]?mint:pink)+txt(x,y+6,ch,night);
      }
      table.push([i,reference[j],observed[i],flags[i]?'Yes':'No']);
    }
    art+=txt(186,160,'Reference',ink)+txt(494,160,'Observed',ink);
    return {input:{reference,observed,includeReflections:true},check:{allOffsets,reflectedOffsets},art,table,
      cards:[['Aligned',flags.filter(Boolean).length+' / 8'],['Forward offsets',allOffsets.join(', ')||'—'],['Reverse offsets',reflectedOffsets.join(', ')||'—']],
      note:'The chosen reference offset starts at the top. Pink marks different letters at corresponding positions. Offsets start at zero.'};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
