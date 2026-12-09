
import {range, board, element, badge, colors, surface, download, table} from './ui.js';

export function square(n, r=1, seed=0) {
  return range(n).map(i=>range(n).map(j=>range(r).map(k=>{
    const row=(i+(k%2?0:seed))%n;
    const col=(j+(k%2?seed:0))%n;
    const multiplier=k%2?n-1:1;
    return k*n+(row+multiplier*col+k)%n;
  })));
}
export function validate(grid) {
  if (!Array.isArray(grid)||grid.length<1||grid.length>10) throw new RangeError('Use a square of order 1 to 10.');
  const n = grid.length, r = grid[0]?.[0]?.length;
  const validCell = cell => Array.isArray(cell) && cell.length === r
    && Array.from(cell).every(symbol => Number.isSafeInteger(symbol) && symbol >= 0);
  const validRow = row => Array.isArray(row) && row.length === n && Array.from(row).every(validCell);
  if (!Number.isInteger(r) || r < 1 || r > 8 || !Array.from(grid).every(validRow)) {
    throw new RangeError('Use an n by n JSON array of cells with the same 1 to 8 nonnegative integer symbols per cell.');
  }
  const all = new Set(grid.flat(2)), conflicts = new Set(), repeats = [];
  for (const transpose of [false, true]) for (const index of range(n)) {
    const seen = new Map();
    for (const offset of range(n)) {
      const [row, col] = transpose ? [offset, index] : [index, offset];
      for (const symbol of grid[row][col]) {
        if (!seen.has(symbol)) seen.set(symbol, []);
        seen.get(symbol).push(row*n + col);
      }
    }
    for (const [symbol, positions] of seen) if (positions.length > 1) {
      for (const pos of positions) conflicts.add(pos);
      repeats.push({ axis: transpose ? 'Column' : 'Row', index, symbol, positions });
    }
  }
  return {n, r, valid: all.size === n*r && conflicts.size === 0, conflicts, repeats};
}
export function search(grid, allowed=null, limit=150000) {
  const n=grid.length, columns=new Set(), symbols=new Set(), trail=[];
  let best=[], nodes=0, cut=false;
  function visit(i) {
    if (best.length===n||trail.length+n-i<=best.length||cut) return;
    if (++nodes>limit) {cut=true;return;}
    if (i===n) return;
    for (const j of range(n)) if (!columns.has(j)) {
      for (const s of grid[i][j]) if ((!allowed||allowed.has(s))&&!symbols.has(s)) {
        columns.add(j);symbols.add(s);trail.push([i,j,s]);
        if (trail.length>best.length) best=trail.slice();
        visit(i+1);
        trail.pop();symbols.delete(s);columns.delete(j);
      }
    }
    visit(i+1);
  }
  visit(0);
  return {best,nodes:Math.min(nodes,limit),proved:best.length===n||!cut};
}
export function greedy(grid) {
  const takenCols=new Set(), takenSymbols=new Set(), picks=[];
  grid.forEach((row,i)=>{
    const j=row.findIndex((cell,col)=>!takenCols.has(col)&&cell.some(s=>!takenSymbols.has(s)));
    if(j<0) return;
    const s=row[j].find(x=>!takenSymbols.has(x));
    takenCols.add(j);takenSymbols.add(s);picks.push([i,j,s]);
  });
  return picks;
}
const select=(key,label,value,options,live=true)=>({key,label,value,options,type:'select',live});
const num=(key,label,value,min,max)=>({key,label,value,min,max,step:1,type:'number'});
function showGrid(parent,grid,picks=[],invalid=new Set(),onSymbol) {
  const n=grid.length, panel=board(parent,n);
  grid.forEach((row,i)=>row.forEach((cell,j)=>{
    const tile=element('div',null,panel,'tile');
    tile.classList.toggle('invalid',invalid.has(i*n+j));
    for(const s of cell) {
      const selected=picks.some(([a,b,v])=>a===i&&b===j&&v===s);
      const symbol=element(onSymbol?'button':'span',s,tile,selected?'symbol selected':'symbol');
      symbol.style.setProperty('--symbol',colors[s%colors.length]);
      if (onSymbol) {
        symbol.setAttribute('aria-label','Row '+(i+1)+', column '+(j+1)+', symbol '+s);
        symbol.setAttribute('aria-pressed',String(selected));
        symbol.onclick=()=>onSymbol(i,j,s);
      }
    }
  }));
  return panel;
}
export const app={
  title:'Multi-Latin Square Studio',description:'Build, validate and export boards with several symbols per cell.',
  controls:[num('n','Order',5,1,10),num('r','Symbols per cell',3,1,8),{key:'json',label:'Import board JSON (optional)',type:'textarea',value:''}],
  method:'The generator overlays Latin squares whose symbol alphabets are disjoint. An order n board with r symbols in each cell uses n×r symbols, each exactly once in every row and column.',
  check(){const g=square(5,3,2);if(!validate(g).valid)throw Error('Generated board invalid');g[0][1][0]=g[0][0][0];if(validate(g).valid)throw Error('Missed conflict');},
  render(parent,{n,r,json}){
    if(!Number.isInteger(n)||n<1||n>10||!Number.isInteger(r)||r<1||r>8)throw new RangeError('Order 1–10 and symbols per cell 1–8.');
    const grid=json.trim()?JSON.parse(json):square(n,r), v=validate(grid);
    badge(parent,v.n+' × '+v.n+' · '+v.r+' per cell · '+(v.valid?'Valid board':'Repeated or missing symbols'));
    showGrid(parent,grid,[],v.conflicts);
    if (v.repeats.length) {
      const details=element('details',null,parent);
      details.open=true;
      element('summary',v.repeats.length+' repeated symbols by row or column',details);
      const displayCell=pos=>'R'+(Math.floor(pos/v.n)+1)+' C'+(pos%v.n+1);
      table(details,['Line','Symbol','Conflicting cells'],v.repeats.map(({axis,index,symbol,positions})=>
        [axis+' '+(index+1),symbol,positions.map(displayCell).join(', ')]));
    }
    element('button','Export board JSON',parent).onclick=()=>download('multi-latin-square.json',grid);
  }
};

function cardSolution(){
  const twice=[0,2,3,1];
  return range(16).map(i=>{const row=i>>2,col=i%4;return ((row^col)<<2)|(row^twice[col]);});
}
function cardScore(cards){
  let score=0;
  for(const column of [false,true])for(const i of range(4)){
    const group=range(4).map(j=>cards[column?j*4+i:i*4+j]);
    if(new Set(group.map(c=>c>>2)).size===4&&new Set(group.map(c=>c%4)).size===4)score++;
  }
  return score;
}
function overlap(n,m){
  const pairs=new Map();
  const grid=range(n).map(i=>range(n).map(j=>{
    const a=(i+j)%n,b=(i+m*j)%n,key=a+','+b;
    pairs.set(key,(pairs.get(key)??0)+1);
    return [a,b];
  }));
  return {grid,pairs};
}
