function neighbors(index, side) {
  const row = Math.floor(index / side), column = index % side;
  return [[row - 1, column], [row + 1, column], [row, column - 1], [row, column + 1]]
    .filter(([y, x]) => x >= 0 && x < side && y >= 0 && y < side).map(([y, x]) => y * side + x);
}
function validateSide(side) {
  if (!Number.isInteger(side) || side < 1 || side > 100) throw new RangeError('Use a whole board side from 1 to 100.');
}

const isColor = value => Number.isInteger(value) && value >= 0 && value < 5;

function validateBoard(board, side) {
  validateSide(side);
  if (!Array.isArray(board) || board.length !== side ** 2 || !Array.from(board).every(isColor)) {
    throw new RangeError('Use a complete square board of five supported colors.');
  }
}

function connected(board, side) {
  const colored = new Set([0]);
  for (const cell of colored) {
    for (const next of neighbors(cell, side)) if (board[next] === board[0]) colored.add(next);
  }
  return colored;
}
export function island(board, side) {
  validateBoard(board, side);
  return connected(board, side);
}

export function flood(board, side, color) {
  if (!isColor(color)) throw new RangeError('Choose one of the five board colors.');
  const filled = island(board, side);
  return board.map((value, index) => filled.has(index) ? color : value);
}
export function newBoard(seed, side = 6) {
  validateSide(side);
  if (!Number.isInteger(seed) || seed < 0 || seed >= 2 ** 32) throw new RangeError('Use a 32-bit unsigned seed.');
  let state = seed >>> 0;
  return Array.from({ length: side ** 2 }, () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return Math.floor(state / 4294967296 * 5);
  });
}
function bestChoice(board, side, region) {
  let choice = null;
  for (let color = 0; color < 5; color++) {
    if (board[0] === color) continue;
    const next = board.map((value, index) => region.has(index) ? color : value);
    const gained = connected(next, side).size - region.size;
    if (gained > (choice?.gained ?? 0)) choice = { color, gained, board: next };
  }
  return choice;
}

export function hint(board, side) {
  const choice = bestChoice(board, side, island(board, side));
  return choice ? { color: choice.color, gained: choice.gained } : null;
}

export function budget(board, side) {
  validateBoard(board, side);
  let moves = 0;
  let region = connected(board, side);
  while (region.size < board.length) {
    const choice = bestChoice(board, side, region);
    if (!choice) throw new Error('No adjacent color to absorb.');
    board = choice.board;
    region = connected(board, side);
    moves++;
  }
  return moves + 2;
}

if (typeof document !== 'undefined') {
  const get = id => document.getElementById(id);
  const names = ['Lilac', 'Peach', 'Sea', 'Gold', 'Rose'];
  const glyphs = ['●', '◆', '✦', '▲', '■'];
  const size = 6;
  let original = newBoard(261115), board = original;
  const history = [];
  let limit = budget(board, size);
  function render() {
    const filled = island(board, size);
    const won = filled.size === board.length;
    const remaining = limit - history.length;
    showAnalysis(() => {
      if(won || remaining===0) return ['Replay to compare new routes.'];
      const options=outlook(board,size);
      if(remaining===1)options.sort((a,b)=>b.first-a.first);
      return options.map(row=>names[row.color]+' · +'+row.first+' now'+
        (remaining>1?' · +'+row.total+' total'+(row.next===null?'':' via '+names[row.next]):''));
    });
    const grid = get('island');
    grid.replaceChildren(...board.map((color, index) => {
      const cell = document.createElement('span');
      cell.className = 'tile hue-' + color + (filled.has(index) ? ' connected' : '');
      cell.textContent = glyphs[color];
      return cell;
    }));
    grid.setAttribute('aria-label', board.map((color, index) =>
      'Row ' + (1 + Math.floor(index / size)) + ' column ' + (1 + index % size) + ' ' + names[color] +
      (filled.has(index) ? ' connected' : '')).join(', '));
    get('reading').textContent = won ? 'Island complete in ' + history.length + ' moves!' :
      remaining ? filled.size + ' of 36 tiles · ' + remaining + ' moves left' : 'Out of moves. Undo or replay this board.';
    get('undo').disabled = !history.length;
    get('hint').disabled = won || remaining === 0;
    get('hint-result').textContent = '';
    for (const button of get('colors').children) {
      button.disabled = won || remaining === 0;
      button.setAttribute('aria-pressed', String(Number(button.dataset.color) === board[0]));
    }
  }
  get('colors').append(...names.map((name, color) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'hue-' + color;
    button.dataset.color = color;
    button.textContent = glyphs[color] + ' ' + name;
    button.addEventListener('click', () => {
      if (board[0] === color) return;
      history.push(board);
      board = flood(board, size, color);
      render();
      if (button.disabled) get('undo').focus();
    });
    return button;
  }));
  function reset() {
    board = original;
    history.length = 0;
    limit = budget(original, size);
    render();
  }
  get('undo').addEventListener('click', () => { board = history.pop(); render(); });
  get('replay').addEventListener('click', reset);
  get('hint').addEventListener('click', () => {
    const suggested = hint(board, size);
    if (!suggested) return;
    const { color, gained } = suggested;
    get('hint-result').textContent = 'Try ' + names[color] + ' to connect ' + gained + (gained === 1 ? ' more tile.' : ' more tiles.');
  });
  get('new-board').addEventListener('click', () => {
    original = newBoard(Math.floor(Math.random() * 2 ** 32));
    reset();
  });
  render();
}

export function outlook(board,side) {
  const start = island(board,side).size;
  const choices = [];
  for(let color=0;color<5;color++){
    if(color===board[0])continue;
    const step=flood(board,side,color);
    const first=island(step,side).size-start;
    const follow=hint(step,side);
    choices.push({color,first,next:follow?.color??null,total:first+(follow?.gained??0)});
  }
  return choices.sort((a,b)=>b.total-a.total||b.first-a.first);
}

// Keep the disclosure and keyboard focus in place across board updates.
function showAnalysis(describe) {
  let box=document.querySelector('.analysis');
  if(!box){
    box=document.createElement('div');
    box.className='analysis';
    const title=document.createElement('button');
    title.type='button';
    title.setAttribute('aria-expanded','false');
    title.textContent='Two-move outlook';
    const list=document.createElement('ul');
    list.setAttribute('aria-live','polite');
    list.hidden=true;
    list.id='analysis-list';
    title.setAttribute('aria-controls',list.id);
    title.onclick=()=>{
      list.hidden=!list.hidden;
      title.setAttribute('aria-expanded',String(!list.hidden));
      if(!list.hidden)box.refreshAnalysis();
    };
    box.append(title,list);
    document.querySelector('.workspace .panel.controls, .workspace .panel.settings').append(box);
  }
  function refresh(){
    if(box.querySelector('ul').hidden)return;
    const list=box.querySelector('ul');
    list.replaceChildren(...describe().map(text=>{
      const item=document.createElement('li');
      item.textContent=text;
      return item;
    }));
  }
  box.refreshAnalysis=refresh;
  refresh();
}
