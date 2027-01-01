'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const ok=(v,message)=>{if(!v)throw Error(message);};
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const rect=(x,y,w,h,fill=grid,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}"/>`;

const lesson = {
  title: "Slot crossings",
  intro: "Trace crossword entries on an editable grid, check crossing counts and spot isolated letters.",
  fields: [
    ["Entry number in list", 3, 1, 64],
    ["Rows separated by /", "T...#/.#..S/..A../S..#./#...E"]
  ],
  run(index,text) {
    const rows=text.toUpperCase().split('/');
    ok(rows.length<=8&&rows.every(r=>r.length===rows[0].length&&/^[A-Z.#]{1,8}$/.test(r)),'Use up to 8 equal rows of 1–8 letters, dots or #, separated by /.');
    const slots=[],isolatedCells=[],crossings=[];
    const used=new Map();
    const at=(y,x)=>rows[y]?.[x]&&rows[y][x]!=='#';
    let number=0;
    rows.forEach((row,y)=>[...row].forEach((v,x)=>{
      if(v==='#')return;
      let start=true;
      for(const [direction,dy,dx] of [['across',0,1],['down',1,0]]){
        if(at(y-dy,x-dx)||!at(y+dy,x+dx))continue;
        if(start)number++;
        start=false;
        let pattern='';
        for(let a=y,b=x;at(a,b);a+=dy,b+=dx){
          pattern+=rows[a][b];
          const key=a*8+b;
          if(!used.has(key))used.set(key,{});
          used.get(key)[direction]=number;
        }
        slots.push({direction,number,pattern,row:y+1,column:x+1});
      }
    }));
    const maximum=Math.max(1,slots.length),pick=slots[Math.min(index,maximum)-1];
    const size=Math.min(56,276/Math.max(rows.length,rows[0].length));
    let art='';
    rows.forEach((row,y)=>[...row].forEach((v,x)=>{
      const cell=used.get(y*8+x);
      const px=38+x*size,py=16+y*size;
      if(!cell&&v!=='#')isolatedCells.push([y+1,x+1]);
      if(cell?.down&&cell.across)crossings.push({row:y+1,column:x+1,...cell});
      const on=pick&&cell?.[pick.direction]===pick.number;
      art+=rect(px,py,size-3,size-3,v==='#'?grid:!cell?pink:on?mint:ink,4);
      if(v!=='.'&&v!=='#')art+=txt(px+size/2-1,py+size/2+5,v,night);
    }));
    art+=txt(485,120,pick?pick.number+' '+pick.direction:'No entries',mint)+txt(485,159,pick?.pattern??'—',ink)+txt(485,205,'Coral marks isolated cells',pink);
    return {input:{grid:rows},maximum,check:{slots,isolatedCells,crossings},art,
      cards:[['Entries',slots.length],['Crossings',crossings.length],['Isolated',isolatedCells.length]],
      table:[['Index','Clue','Start','Pattern'],...slots.map((s,i)=>[i+1,s.number+' '+s.direction,s.row+', '+s.column,s.pattern])],
      note:'Use dots for blanks and # for blocks. Highlighted entries span at least two cells. Across and down can start at the same clue number.'};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
