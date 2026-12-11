import { get, make, setStatus, shuffled } from '../../assets/game-editions.mjs';
import { candidates, col, digits, empty, moveSelection, peers, row } from './rules.mjs';

let entries, givens, solution, selected, marked, history;
const undo = make('button', 'Undo entry', { id:'undo-entry', type:'button' });
get('reveal').before(undo);
const possibilities = make('p', '', { id:'candidates', class:'mini-details' });
get('status').before(possibilities);

function countSolutions(grid, limit = 2) {
  let best = -1, options;
  for (let i = 0; i < grid.length; i++) {
    if (grid[i]) continue;
    const choices = candidates(grid,i);
    if (!choices.length) return 0;
    if (!options || choices.length < options.length) {
      best = i;
      options = choices;
      if (options.length === 1) break;
    }
  }
  if (best < 0) return 1;
  let count = 0;
  for (const value of options) {
    grid[best] = value;
    count += countSolutions(grid, limit - count);
    if (count >= limit) break;
  }
  grid[best] = 0;
  return count;
}

function start() {
  const order = shuffled(digits, Math.random);
  solution = empty.map(i => order[(3 * row(i) + Math.floor(row(i) / 3) + col(i)) % 9]);
  givens = [...solution];
  const target = Number(get('difficulty').value);
  let remaining = givens.length;
  for (const cell of shuffled(empty, Math.random)) {
    if (remaining <= target) break;
    givens[cell] = 0;
    if (countSolutions(givens) === 1) remaining--;
    else givens[cell] = solution[cell];
  }
  entries = [...givens];
  selected = givens.indexOf(0);
  history = [];
  marked = [];
  setStatus(remaining + ' clues. This puzzle has one solution.');
  draw();
}

function draw(focus = false) {
  get('board').replaceChildren(...entries.map((value, i) => {
    const classes = [
      givens[i] && 'given', selected === i && 'selected', marked.includes(i) && 'wrong',
      (col(i) === 2 || col(i) === 5) && 'box-edge', (row(i) === 2 || row(i) === 5) && 'band-edge',
    ].filter(Boolean).join(' ');
    const button = make('button', value || '', {
      class: classes, tabindex: selected === i ? 0 : -1, 'aria-pressed': selected === i,
      'aria-label': 'Row ' + (row(i) + 1) + ', column ' + (col(i) + 1) + ', ' + (value || 'empty') + (givens[i] ? ', given' : '') + (marked.includes(i) ? ', conflict' : ''),
    });
    button.onclick = () => { selected = i; draw(true); };
    return button;
  }));
  const choices = givens[selected] ? [] : candidates(entries,selected);
  possibilities.textContent = givens[selected] ? 'Row '+(row(selected)+1)+', column '+(col(selected)+1)+' is a fixed clue.'
    : 'Candidates at row '+(row(selected)+1)+', column '+(col(selected)+1)+' · '+(choices.join(', ') || 'none');
  undo.disabled = !history.length;
  if (focus) get('board').children[selected].focus({ preventScroll:true });
}

function enter(value, focus = false) {
  if (givens[selected]) { setStatus('Choose a square without a given clue.'); return; }
  if (entries[selected] === value) return;
  history.push({ cell:selected, previous:entries[selected] });
  entries[selected] = value;
  marked = [];
  setStatus(entries.every((entry, i) => entry === solution[i]) ? 'Puzzle solved!' : '');
  draw(focus);
}

for (const value of [...digits, 0]) {
  const key = make('button', value || 'Erase');
  key.onclick = () => enter(value, true);
  get('numbers').append(key);
}
get('board').onkeydown = event => {
  const direction = { ArrowUp:[0,-1], ArrowDown:[0,1], ArrowLeft:[-1,0], ArrowRight:[1,0] }[event.key];
  if (/^[1-9]$/.test(event.key) || ['Delete', 'Backspace', '0'].includes(event.key)) {
    event.preventDefault();
    enter(Number(event.key) || 0, true);
  } else if (direction) {
    event.preventDefault();
    selected = moveSelection(selected,direction);
    draw(true);
  }
};
get('new').onclick = start;
get('difficulty').onchange = start;
get('check').onclick = () => {
  marked = empty.filter(i => entries[i] && peers[i].some(j => entries[j] === entries[i]));
  setStatus(marked.length ? 'Highlighted squares repeat a digit.' : entries.includes(0) ? 'No conflicts so far.' : 'Puzzle solved!');
  draw();
};
get('hint').onclick = () => {
  const wrong = empty.find(i => entries[i] !== solution[i]);
  if (wrong == null) { setStatus('The grid is already solved.'); return; }
  if (entries[selected] === solution[selected]) selected = wrong;
  enter(solution[selected]);
  if (entries.includes(0)) setStatus('Filled row ' + (row(selected) + 1) + ', column ' + (col(selected) + 1) + '.');
};
undo.onclick = () => {
  if (!history.length) return;
  const { cell, previous } = history.pop();
  selected = cell;
  entries[cell] = previous;
  marked = [];
  setStatus('Previous entry restored.');
  draw();
  if (undo.disabled) get('board').children[selected].focus({ preventScroll:true });
};
get('reveal').onclick = () => {
  entries = [...solution];
  history = [];
  marked = [];
  setStatus('Solution revealed.');
  draw();
};
start();
