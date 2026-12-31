'use strict';
const compute = typeof module !== 'undefined' ? require('./core.js') : window.analyze;
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const ok=(v,message)=>{if(!v)throw Error(message);};
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const dot=(x,y,r=5,fill=mint)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const ring=(cx,cy,r,n,i)=>[cx+r*Math.sin(2*Math.PI*i/n),cy-r*Math.cos(2*Math.PI*i/n)];

const lesson = {
  title: "Rotations and mirror classes",
  intro: "Compare circular bead patterns. Check whether turning one over changes the number of distinct designs.",
  fields: [
    ["Rotation steps", 2, 0, 11],
    ["Patterns · comma separated", "ABCD, BCDA, DCBA, ABAB"],
    ["Equivalence", "Rotation", ["Rotation", "Rotation and reflection"]]
  ],
  run(step,s,mode) {
    const patterns=s.toUpperCase().split(',').map(x=>x.trim());
    ok(patterns.length<=4&&patterns.every(v=>/^[A-Z]{1,12}$/.test(v)),'Enter up to four patterns of 1–12 letters A–Z.');
    const input={patterns,equivalence:mode==='Rotation'?'rotation':'dihedral'},z=compute(input);
    let art='';
    patterns.forEach((v,i)=>{
      const x=340+161*(i-(patterns.length-1)/2);
      for(let j=0;j<v.length;j++){
        const ch=v[(step+j)%v.length],[a,b]=ring(x,140,59,v.length,j);
        art+=dot(a,b,Math.min(19,88/v.length+6),colors[(ch.charCodeAt(0)-65)%5])+txt(a,b+6,ch,night);
      }
      const group=z.groups.findIndex(g=>g.members.includes(v));
      art+=txt(x,259,'Class '+(group+1),ink);
    });
    return {input,check:z,art,cards:[['Patterns',patterns.length],['Classes',z.groups.length],['Shortest period',Math.min(...z.groups.map(g=>g.period))]],
      note:'Read clockwise from the top. Rotate each ring without changing its class. The period counts beads in the shortest repeating unit.',
      table:[['Class','Canonical','Period','Members'],...z.groups.map((g,i)=>[i+1,g.canonical,g.period,g.members.join(', ')])]};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
