'use strict';
const compute = typeof module !== 'undefined' ? require('./core.js') : window.analyze;
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const rect=(x,y,w,h,fill=grid,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}"/>`;

const lesson = {
  title: "Error correction",
  intro: "Flip a bit and follow the parity checks through encoding, transmission and recovery in extended Hamming code.",
  fields: [
    ["Error position (0 = none)", 5, 0, 8],
    ["Four data bits", "1011"]
  ],
  run(position,dataBits) {
    const input={dataBits,extended:true,...(position?{flip:position}:{})};
    const check=compute(input);
    let art='';
    const table=[['Stage','Code','Changed position']];
    ['codeword','received','corrected'].forEach((stage,j)=>{
      const y=52+j*82;
      art+=txt(14,y+36,stage,ink,'start');
      table.push([stage,check[stage],j===1&&position?position:'—']);
      [...check[stage]].forEach((v,i)=>{
        const x=128+i*68;
        if(!j)art+=txt(x+30,34,i+1);
        const fill=v!==check.codeword[i]?pink:[1,2,4,8].includes(i+1)?purple:mint;
        art+=rect(x,y,60,60,fill,10)+txt(x+30,y+36,v,night);
      });
    });
    return {input,check,art,table,cards:[['Syndrome',check.syndrome],['Overall parity',check.overallParity],['Decoded',check.decoded]],
      note:'Mint holds data, violet marks parity and coral marks a flipped bit. Position 8 changes overall parity without changing the three-bit syndrome.'};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
