export const fresh=()        =>({version:1,tiles:Array.from({length:20},()=>Array(30).fill(0)),tokens:[]});
export function validate(value        )        {const m=value           ;if(!m||m.version!==1||!Array.isArray(m.tiles)||m.tiles.length!==20||m.tiles.some(r=>!Array.isArray(r)||r.length!==30||r.some(v=>!Number.isInteger(v)||v<0||v>3))||!Array.isArray(m.tokens)||m.tokens.length>100||m.tokens.some(t=>!t||!Number.isInteger(t.x)||!Number.isInteger(t.y)||t.x<0||t.x>=30||t.y<0||t.y>=20||typeof t.label!=='string'||t.label.length>20))throw Error('Invalid 30×20 version 1 map');return structuredClone(m);}
export function fill(map        ,x       ,y       ,tile       )        {if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=30||y>=20||tile<0||tile>3||!Number.isInteger(tile))throw Error('Invalid fill');const next=validate(map),old=next.tiles[y][x];if(old===tile)return next;const q=[[x,y]];while(q.length){const[a,b]=q.pop() ;if(a<0||b<0||a>=30||b>=20||next.tiles[b][a]!==old)continue;next.tiles[b][a]=tile;q.push([a+1,b],[a-1,b],[a,b+1],[a,b-1]);}return next;}


export function traceTiles(from     ,to     )       {
  if([from,to].some(([x,y])=>!Number.isInteger(x)||!Number.isInteger(y)||x<0||x>=30||y<0||y>=20))
    throw Error('Invalid tile coordinates');
  let [x,y]=from;
  const [endX,endY]=to;
  const dx=Math.abs(endX-x),dy=-Math.abs(endY-y);
  const sx=Math.sign(endX-x),sy=Math.sign(endY-y);
  let error=dx+dy;
  const cells       =[];
  while(true){
    cells.push([x,y]);
    if(x===endX&&y===endY)return cells;
    const twice=2*error;
    if(twice>=dy){error+=dy;x+=sx;}
    if(twice<=dx){error+=dx;y+=sy;}
  }
}

// Four-way neighbors match the map's fill tool. Tokens do not divide terrain.
export function survey(tiles           ){
  const stats=Array.from({length:4},()=>({tiles:0,regions:0,largest:0}));
  const seen=tiles.map(row=>row.map(()=>false));
  tiles.forEach((row,y)=>row.forEach((tile,x)=>{
    if(seen[y][x])return;
    const pending=[[x,y]], entry=stats[tile];
    let size=0;
    while(pending.length){
      const [a,b]=pending.pop() ;
      if(tiles[b]?.[a]!==tile||seen[b][a])continue;
      seen[b][a]=true;
      size++;
      pending.push([a+1,b],[a-1,b],[a,b+1],[a,b-1]);
    }
    entry.regions++;
    entry.tiles+=size;
    entry.largest=Math.max(entry.largest,size);
  }));
  return stats;
}
