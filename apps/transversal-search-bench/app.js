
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
  const n=grid.length, r=grid[0]?.[0]?.length;
  if (!Number.isInteger(r)||r<1||r>8||!grid.every(row=>Array.isArray(row)&&row.length===n&&row.every(cell=>Array.isArray(cell)&&cell.length===r&&cell.every(x=>Number.isSafeInteger(x)&&x>=0)))) {
    throw new RangeError('Use an n by n JSON array of cells with the same 1 to 8 nonnegative integer symbols per cell.');
  }
  const all=new Set(grid.flat(2)), conflicts=new Set();
  for (const transpose of [false,true]) for (const i of range(n)) {
    const seen=new Map();
    for (const j of range(n)) {
      const [row,col]=transpose?[j,i]:[i,j], pos=row*n+col;
      for(const sym of grid[row][col]) {
        if (seen.has(sym)) {conflicts.add(pos);conflicts.add(seen.get(sym));}
        else seen.set(sym,pos);
      }
    }
  }
  return {n,r,valid:all.size===n*r&&conflicts.size===0,conflicts};
}
export function search(grid, allowed=null, limit=150000) {
  const n=grid.length, columns=new Set(), symbols=new Set(), trail=[];
  if (!Number.isSafeInteger(limit) || limit < 1) throw new RangeError('The node budget must be a positive integer.');
  let best=greedy(grid,allowed), nodes=0, cut=false;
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
export function greedy(grid, allowed=null) {
  const takenCols=new Set(), takenSymbols=new Set(), picks=[];
  grid.forEach((row,i)=>{
    const j=row.findIndex((cell,col)=>!takenCols.has(col)&&cell.some(s=>(!allowed||allowed.has(s))&&!takenSymbols.has(s)));
    if(j<0) return;
    const s=row[j].find(x=>(!allowed||allowed.has(x))&&!takenSymbols.has(x));
    takenCols.add(j);takenSymbols.add(s);picks.push([i,j,s]);
  });
  return picks;
}
export function benchmarkBoard(n, r, seed) {
  let generator = seed+1;
  const permute = () => {
    const order = range(n);
    for (let i = n-1; i > 0; i--) {
      generator = (Math.imul(1664525,generator)+1013904223) >>> 0;
      const j = Math.floor(generator / 2**32 * (i+1));
      [order[i],order[j]] = [order[j],order[i]];
    }
    return order;
  };
  const layers = range(r).map(() => ({ rows:permute(), columns:permute() }));
  return range(n).map(row => range(n).map(col => layers.map(({rows,columns}, layer) =>
    layer*n + (rows[row]+columns[col])%n)));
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
  title:'Transversal Search Bench',description:'Compare greedy and exact transversal searches on generated multi-Latin squares.',
  controls:[num('n','Order',6,2,9),num('r','Symbols per cell',2,1,5),num('runs','Boards',6,1,15),num('budget','Nodes per board',40000,1,150000)],
  method:'Every board uses repeatable row and column shuffles for each symbol layer. Greedy keeps the first available pick in each row. The exact search starts from that witness, prunes branches by an upper bound and respects the node budget. A full solution or a completed search proves the optimum.',
  check(){const grid=square(6);const exact=search(grid);if(exact.best.length!==5||!exact.proved||greedy(grid).length>exact.best.length)throw Error('Benchmark correctness');},
  render(parent,{n,r,runs,budget}){
    if(!Number.isInteger(n)||n<2||n>9||!Number.isInteger(r)||r<1||r>5||!Number.isInteger(runs)||runs<1||runs>15
      ||!Number.isInteger(budget)||budget<1||budget>150000) {
      throw new RangeError('Use order 2–9, symbols 1–5, boards 1–15 and a node budget of 1–150,000.');
    }
    const results=range(runs).map(seed=>{
      const grid=benchmarkBoard(n,r,seed);
      const result=search(grid,null,budget);
      return {
        board:seed+1,seed,greedyLength:greedy(grid).length,bestWitnessed:result.best.length,
        nodes:result.nodes,proved:result.proved,witness:result.best,
      };
    });
    badge(parent,results.filter(row=>row.proved).length+' of '+runs+' optima proved');
    explore(parent,'Search gain over greedy',inspect(results),0);
    table(parent,['Board','Greedy length','Best witnessed','Search nodes','Status'],results.map(row=>
      [row.board,row.greedyLength,row.bestWitnessed,row.nodes,row.proved?'Proved':'Search limit']));
    element('button','Export benchmark JSON',parent).onclick=()=>download('transversal-benchmark.json',{
      order:n,symbolsPerCell:r,nodeBudget:budget,results,
    });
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

// Each reading supplies a label, an explanation and a nonnegative bar height.
function explore(parent,title,readings,initial=0,select=()=>{}) {
  const box=document.createElement('section');
  box.className='study';
  box.setAttribute('aria-label',title);
  const heading=document.createElement('strong');
  heading.textContent=title;
  const message=document.createElement('div');
  message.setAttribute('role','status');
  box.append(heading);
  parent.append(box);
  if (!readings.length) {
    message.textContent='No entries for this selection.';
    box.append(message);
    return;
  }
  const strip=document.createElement('div');
  strip.className='study-strip';
  if (readings.length>80) strip.style.gap='0';
  strip.setAttribute('aria-hidden','true');
  const peak=Math.max(1e-15,...readings.map(row=>row[2]));
  for (const [label,detail,value] of readings) {
    const bar=document.createElement('i');
    bar.style.height=100*value/peak+'%';
    strip.append(bar);
  }
  const nav=document.createElement('div');
  nav.className='study-nav';
  const input=document.createElement('input');
  Object.assign(input,{type:'range',min:0,max:readings.length-1,value:initial,disabled:readings.length===1});
  input.setAttribute('aria-label',title);
  const arrow=(text,step)=>{
    const b=document.createElement('button');
    b.type='button';
    b.textContent=text;
    b.setAttribute('aria-label',(step>0?'Next ':'Previous ')+title);
    b.onclick=()=>{input.value=Number(input.value)+step; update();};
    return b;
  };
  const prev=arrow('←',-1),next=arrow('→',1);
  nav.append(prev,input,next);
  box.append(strip,nav,message);
  let last;
  function update() {
    const i=Number(input.value), [label,detail]=readings[i];
    last?.removeAttribute('data-current');
    last=strip.children[i];
    last.dataset.current='true';
    input.setAttribute('aria-valuetext',label);
    prev.disabled=i===0;
    next.disabled=i===readings.length-1;
    const name=document.createElement('b');
    name.textContent=label;
    message.replaceChildren(name,' · '+detail);
    select(i);
  }
  input.oninput=update;
  strip.onclick=event=>{
    const rect=strip.getBoundingClientRect();
    input.value=Math.floor((event.clientX-rect.left)/rect.width*readings.length);
    update();
  };
  update();
}

export function inspect(results) {
  return results.map(r=>{
    const gain=r.bestWitnessed-r.greedyLength;
    const steps=r.witness.map(([i,j,s])=>'R'+(i+1)+' C'+(j+1)+' → '+s);
    return ['Board '+r.board+' · +'+gain,(r.proved?'Proved':'Budget reached')+' · '+(steps.join(', ')||'Empty selection'),gain];
  });
}
