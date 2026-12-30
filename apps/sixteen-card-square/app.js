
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
  title:'Sixteen Card Square',description:'Arrange all 16 cards so every row and column has four ranks and four suits.',
  controls:[],method:'The rank and suit grids are Latin squares. The 16 distinct cards make them orthogonal when both sets of row and column rules are satisfied.',
  check(){const solved=cardSolution();if(cardScore(solved)!==8||cardScore([...solved.slice(1,4),solved[0],...solved.slice(4)])>=8)throw Error('Card rules');},
  render(parent,options,state,redraw){
    const solved=cardSolution();
    state.cards??=range(16).map(i=>solved[(5*i+3)%16]);
    state.history ??= [];
    const score = cardScore(state.cards);
    badge(parent, score === 8 ? 'Puzzle solved · all 8 rows and columns valid' : score+' of 8 rows and columns valid');
    const grid = board(parent, 4);
    const focusCard = i => parent.querySelectorAll('.card')[i]?.focus({preventScroll:true});
    const swap = (i, j) => {
      if (i !== j) {
        state.history.push(state.cards.slice());
        [state.cards[i], state.cards[j]] = [state.cards[j], state.cards[i]];
      }
      state.chosen = null;
      redraw();
      focusCard(j);
    };

    state.cards.forEach((card, i) => {
      const rank = ['A','K','Q','J'][card>>2], suit = ['♠','♥','♦','♣'][card%4];
      const tile = element('button', rank+' '+suit, grid, 'card'+([1,2].includes(card%4)?' red':''));
      tile.setAttribute('aria-pressed', String(state.chosen === i));
      tile.draggable = true;
      const cardType = 'application/x-sixteen-card-square';
      tile.ondragstart = event => {
        state.dragged = i;
        event.dataTransfer.setData(cardType, String(i));
      };
      tile.ondragend = () => { state.dragged = null; };
      tile.ondragover = event => {
        if (state.dragged != null && event.dataTransfer.types.includes(cardType)) event.preventDefault();
      };
      tile.ondrop = event => {
        if (state.dragged == null || event.dataTransfer.getData(cardType) !== String(state.dragged)) return;
        event.preventDefault();
        const from = state.dragged;
        state.dragged = null;
        swap(from, i);
      };
      tile.onclick = () => {
        if (state.chosen != null) {
          swap(state.chosen, i);
        } else {
          state.chosen = i;
          redraw();
          focusCard(i);
        }
      };
    });
    element('p', 'Drag cards, or select two cards to swap them.', parent);
    explore(parent,'Rank and suit conflicts',inspect(state.cards),state.line??0,k=>{
      state.line=k;
      [...grid.children].forEach((tile,i)=>tile.classList.toggle('inspected',k<4?Math.floor(i/4)===k:i%4===k-4));
    });
    const actions = element('div', null, parent, 'answer');
    const undo = element('button', 'Undo swap', actions);
    undo.disabled = state.history.length === 0;
    undo.onclick = () => {
      state.cards = state.history.pop();
      state.chosen = null;
      redraw();
      const previousUndo = parent.querySelector('.answer button');
      if (previousUndo.disabled) focusCard(0);
      else previousUndo.focus({preventScroll:true});
    };
    element('button', 'Show a solution', actions).onclick = () => {
      if (score !== 8) {
        state.cards = solved;
        state.history = [];
      }
      state.chosen = null;
      redraw();
      parent.querySelectorAll('.answer button')[1].focus({preventScroll:true});
    };
    element('button', 'Reset puzzle', actions).onclick = () => {
      state.cards = null;
      state.chosen = null;
      state.history = [];
      redraw();
      parent.querySelectorAll('.answer button')[2].focus({preventScroll:true});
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

export function inspect(cards) {
  return range(8).map(k=>{
    const line=range(4).map(j=>cards[k<4?k*4+j:j*4+k-4]);
    const ranks=line.map(v=>'AKQJ'[v>>2]), suits=line.map(v=>'♠♥♦♣'[v%4]);
    const repeats=values=>values.filter((v,i)=>values.indexOf(v)!==i);
    const bad=[...repeats(ranks),...repeats(suits)];
    return [(k<4?'Row ':'Column ')+(k%4+1),bad.length?'Repeats · '+bad.join(' '):'All ranks and suits distinct',bad.length];
  });
}
