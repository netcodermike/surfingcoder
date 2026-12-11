import { canvasCell, get, make, random, setStatus, shuffled } from '../../assets/game-editions.mjs';
import { findRoute, neighbor, steps } from './rules.mjs';

const board = get('board');
const ctx = board.getContext('2d');
const undo = make('button', 'Undo step', { id:'undo-step', type:'button' });
get('reset').after(undo);
const stats = make('p', '', { id:'maze-stats', class:'mini-details' });
get('status').before(stats);
let columns, rows, passages, player, moves, hint, trail;

function draw() {
  const w = board.width / columns;
  const h = board.height / rows;
  const paint = (cell, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(cell % columns * w, Math.floor(cell / columns) * h, w + .1, h + .1);
  };
  passages.forEach((open, cell) => paint(cell, open ? '#393046' : '#15121f'));
  const route = findRoute(passages, columns, rows, player, exit());
  if (hint) route.forEach(cell => paint(cell, '#8261ac'));
  stats.textContent = 'Moves: '+moves+' · Shortest route remaining: '+Math.max(0,route.length-1);
  undo.disabled = trail.length === 0;
  paint(exit(), '#ffbf91');
  paint(player, '#77e5d4');
}

function exit() { return (rows - 1) * columns - 2; }
function reset() {
  player = columns + 1;
  moves = 0;
  trail = [];
  setStatus('Start at the teal square. Reach the peach exit.');
  draw();
}

function generate() {
  const seed = get('seed').valueAsNumber;
  if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295) {
    setStatus('Use a whole-number seed between 0 and 4,294,967,295.');
    return;
  }
  rows = Number(get('size').value);
  columns = rows + 10;
  const next = random(seed);
  passages = Array(columns * rows).fill(false);
  const stack = [[1, 1]];
  passages[columns + 1] = true;
  while (stack.length) {
    const [x, y] = stack.at(-1);
    const direction = shuffled(steps, next).find(([dx, dy]) => {
      const xx = x + 2 * dx, yy = y + 2 * dy;
      return xx > 0 && xx < columns - 1 && yy > 0 && yy < rows - 1 && !passages[yy * columns + xx];
    });
    if (!direction) { stack.pop(); continue; }
    const [dx, dy] = direction;
    passages[(y + dy) * columns + x + dx] = true;
    passages[(y + 2 * dy) * columns + x + 2 * dx] = true;
    stack.push([x + 2 * dx, y + 2 * dy]);
  }
  reset();
}

function move(direction) {
  if (player === exit()) return;
  const target = neighbor(player, direction, columns, rows);
  if (!passages[target]) { setStatus('Wall. Try another direction.'); return; }
  trail.push(player);
  player = target;
  moves++;
  setStatus(player === exit() ? 'Maze cleared in ' + moves + ' moves!' : 'Moves: ' + moves);
  draw();
}

get('new').onclick = generate;
get('reset').onclick = reset;
undo.onclick = () => {
  if (!trail.length) return;
  player = trail.pop();
  moves--;
  setStatus('Returned to the previous square.');
  draw();
  if (undo.disabled) board.focus({ preventScroll: true });
};
get('hint').onclick = event => {
  hint = !hint;
  event.currentTarget.setAttribute('aria-pressed', hint);
  event.currentTarget.textContent = hint ? 'Hide route' : 'Show route';
  draw();
};
document.querySelectorAll('[data-step]').forEach(button => button.onclick = () => move(Number(button.dataset.step)));
board.onkeydown = event => {
  const direction = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].indexOf(event.key);
  if (direction < 0) return;
  event.preventDefault();
  move(direction);
};
board.onclick = event => {
  const [x, y] = canvasCell(board, event, columns, rows);
  const direction = steps.findIndex(([dx, dy]) => x - player % columns === dx && y - Math.floor(player / columns) === dy);
  if (direction >= 0) move(direction);
};
generate();
