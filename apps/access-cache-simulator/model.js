'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const ok=(v,message)=>{if(!v)throw Error(message);};
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const rect=(x,y,w,h,fill=grid,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}"/>`;

const lesson = {
  title: "Cache trace",
  intro: "Replay memory accesses side by side under FIFO and LRU. Track evictions and find the first point where the policies differ.",
  fields: [
    ["Cache capacity", 2, 1, 8],
    ["Access sequence", "A B A C A D B A D C A B"]
  ],
  run(capacity,text) {
    const accesses=text.trim().split(/\s+/);
    ok(accesses.length<=16&&accesses.every(v=>/^[a-z0-9]$/i.test(v)),'Use 1–16 single letters or digits separated by spaces.');
    const input={capacity,accesses};
    const trace=refresh=>{
      const queue=[];
      return accesses.map(key=>{
        const index=queue.indexOf(key),hit=index>=0;
        if(hit&&refresh)queue.splice(index,1);
        if(!hit||refresh)queue.push(key);
        const evicted=queue.length>capacity?queue.shift():'—';
        return {hit,evicted,contents:queue.join(' ')};
      });
    };
    const fifo=trace(false),lru=trace(true),hits=list=>list.filter(row=>row.hit).length;
    const fifoHits=hits(fifo),lruHits=hits(lru);
    const first=fifo.findIndex((v,i)=>v.hit!==lru[i].hit||v.evicted!==lru[i].evicted);
    const step=562/accesses.length;
    let art=txt(22,135,'FIFO',ink,'start')+txt(22,215,'LRU',ink,'start');
    accesses.forEach((v,i)=>{
      const x=95+i*step;
      if(i===first)art+=rect(x,32,step,225,grid);
      art+=txt(x+step/2,69,v,ink);
      [fifo,lru].forEach((list,k)=>{
        const y=94+k*80;
        art+=rect(x+3,y,step-6,66,list[i].hit?mint:pink)+txt(x+step/2,y+41,list[i].hit?'H':'M',night);
      });
    });
    return {input,check:{fifoHits,lruHits,fifoMisses:accesses.length-fifoHits,lruMisses:accesses.length-lruHits},art,
      cards:[['FIFO hits',fifoHits],['LRU hits',lruHits],['First split',first<0?'None':first+1]],
      table:[['Key','FIFO','Out','LRU','Out'],...accesses.map((v,i)=>[v,fifo[i].contents,fifo[i].evicted,lru[i].contents,lru[i].evicted])],
      note:'H means hit and M means miss. Highlight marks the first different eviction or hit. In the table, the leftmost item is next to leave.'};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
