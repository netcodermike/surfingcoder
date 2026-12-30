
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
export function search(grid, allowed=null, limit=150000, fixed=[]) {
  const n=grid.length, rows=new Set(), columns=new Set(), symbols=new Set(), trail=[];
  for (const [row, col, symbol] of fixed) {
    if (!grid[row]?.[col]?.includes(symbol) || rows.has(row) || columns.has(col)
        || symbols.has(symbol) || (allowed && !allowed.has(symbol))) {
      throw new RangeError('Fixed picks need distinct rows, columns and allowed symbols from the board.');
    }
    rows.add(row);
    columns.add(col);
    symbols.add(symbol);
    trail.push([row, col, symbol]);
  }
  const remainingRows = range(n).filter(row => !rows.has(row));
  let best=trail.slice(), nodes=0, cut=false;
  function visit(index) {
    if (best.length===n||trail.length+remainingRows.length-index<=best.length||cut) return;
    if (++nodes>limit) {cut=true;return;}
    const i = remainingRows[index];
    for (const j of range(n)) if (!columns.has(j)) {
      for (const s of grid[i][j]) if ((!allowed||allowed.has(s))&&!symbols.has(s)) {
        columns.add(j);symbols.add(s);trail.push([i,j,s]);
        if (trail.length>best.length) best=trail.slice();
        visit(index+1);
        trail.pop();symbols.delete(s);columns.delete(j);
      }
    }
    visit(index+1);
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
  title:'Transversal Hunt',description:'Pick a set of symbols without repeating a row, column or symbol.',
  controls:[select('level','Challenge','full',[['full','Full · 5×5'],['partial','Partial · 4×4'],['multi','Multi-symbol · 5×5']])],
  method:'A transversal uses one cell in each row and column and distinct symbols. The cyclic order-four challenge has a best partial transversal of length three.',
  check(){if(search(square(4)).best.length!==3||search(square(5)).best.length!==5||search(square(5,2)).best.length!==5)throw Error('Puzzle targets');},
  render(parent,{level},state,redraw){
    if(state.level!==level){state.level=level;state.picks=[];state.notice='';}
    const n=level==='partial'?4:5, target=level==='partial'?3:5, grid=square(n,level==='multi'?2:1);
    const solved = state.picks.length === target;
    badge(parent,state.picks.length+' of '+target+' selected'+(solved?' · Challenge solved':''));
    const hint=element('p',state.notice||'Select a colored symbol to begin.',parent);
    hint.setAttribute('role','status');
    showGrid(parent,grid,state.picks,new Set(),(i,j,s)=>{
      const index=state.picks.findIndex(([a,b,v])=>a===i&&b===j&&v===s);
      state.notice='';
      if(index>=0)state.picks.splice(index,1);
      else if(state.picks.some(([a,b,v])=>a===i||b===j||v===s))state.notice='That row, column or symbol is already used.';
      else if (!solved) state.picks.push([i,j,s]);
      redraw();
      parent.querySelector('[aria-label="Row '+(i+1)+', column '+(j+1)+', symbol '+s+'"]')?.focus({preventScroll:true});
    });
    explore(parent,'Legal continuations by row',inspect(grid,state.picks,target),0);
    const actions=element('div',null,parent,'answer');
    const suggest=element('button','Suggest next pick',actions);
    suggest.disabled=solved;
    suggest.onclick=()=>{
      const {best,proved}=search(grid,null,150000,state.picks);
      if (best.length===target) {
        const [row,col,symbol]=best[state.picks.length];
        state.notice='Try row '+(row+1)+', column '+(col+1)+', symbol '+symbol+'.';
        hint.textContent=state.notice;
        parent.querySelector('[aria-label="Row '+(row+1)+', column '+(col+1)+', symbol '+symbol+'"]')?.focus({preventScroll:true});
      } else {
        state.notice=proved?'These picks cannot reach the goal. Remove one and try again.'
          :'Search limit reached before finding a completion.';
        hint.textContent=state.notice;
      }
    };
    element('button','Clear selections',actions).onclick=()=>{
      state.picks=[];
      state.notice='';
      redraw();
      parent.querySelector('.answer button:last-child').focus({preventScroll:true});
    };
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

export function inspect(grid,picks,target) {
  return grid.map((row,i)=>{
    const choices=picks.length>=target ? [] : row.flatMap((cell,j)=>cell
      .filter(s=>!picks.some(([a,b,v])=>a===i||b===j||s===v)).map(s=>'C'+(j+1)+' → '+s));
    return ['Row '+(i+1),choices.length+' legal next picks · '+(choices.join(', ')||'none'),choices.length];
  });
}
