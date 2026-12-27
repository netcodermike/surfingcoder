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
  hint = false;
  get('hint').textContent = 'Show route';
  get('hint').setAttribute('aria-pressed', 'false');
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
  board.dataset.seed = seed;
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

// Freeze the rendered result rather than re-running a stochastic or animated model.
function mountComparison(title, suggestion, describe) {
  const plot = document.querySelector('main canvas');
  if (!plot) return;
  const host = document.createElement('section');
  host.setAttribute('aria-label', title);
  host.style.cssText = 'display:block;width:min(94%,68rem);margin:1rem auto 2rem;box-sizing:border-box';
  document.querySelector('main').after(host);
  const panel = host.attachShadow({mode:'open'});
  panel.innerHTML = `
    <style>
      :host{font:inherit}
      article{background:#211b2c;color:#faf6ff;border:1px solid #554569;border-radius:16px;padding:clamp(14px,2vw,24px)}
      h2{font-size:1.16rem;margin:0} p{margin:.5rem 0;color:#decfe9;line-height:1.5}
      nav,div{display:flex;gap:.65rem;flex-wrap:wrap;margin-top:.8rem}
      button{font:inherit;font-weight:650;cursor:pointer;min-height:44px;background:#d5acff;color:#211132;border:1px solid transparent;border-radius:9px;padding:.55rem 1rem}
      button+button{background:#93e8db}button:last-child{background:none;border-color:#806993;color:white}
      button:disabled{opacity:.45;cursor:default}button:focus-visible{outline:3px solid #ffe08e;outline-offset:3px}
      figure{flex:1 1 21rem;min-width:0;margin:0;background:#17131e;border-radius:10px;overflow:hidden}
      canvas{width:100%;height:auto;display:block}figcaption{padding:.8rem;overflow-wrap:anywhere;line-height:1.55;white-space:pre-line}
      b{color:#dfbaff}figure+figure b{color:#93e8db}
      output{display:block;margin-top:.7rem;font-size:.94em;overflow-wrap:anywhere}
    </style>
    <article><h2></h2><p></p>
      <nav aria-label="Capture controls"><button>Capture A</button><button disabled>Capture B</button><button disabled>Clear pair</button></nav>
      <output aria-live="polite"></output><div></div>
    </article>`;
  const find = selector => panel.querySelector(selector);
  find('h2').textContent = title;
  find('p').textContent = suggestion;
  const [first, second, clear] = panel.querySelectorAll('button');
  const results = find('div'), status = find('output');
  let baseline;
  function capture(slot) {
    const error = document.getElementById('error');
    if (error && error.textContent.trim() && !error.hidden) {
      status.textContent = 'Resolve the input error before capturing.';
      return;
    }
    const data = describe();
    const frame = document.createElement('canvas');
    frame.width = plot.width;
    frame.height = plot.height;
    frame.getContext('2d').drawImage(plot, 0, 0);
    frame.setAttribute('aria-hidden','true');
    const entry = document.createElement('figure');
    const caption = document.createElement('figcaption');
    const label = document.createElement('b');
    label.textContent = slot + '  ·  ' + data[0];
    caption.append(label, '\n' + data[1]);
    entry.append(frame, caption);
    if (slot === 'A') {
      baseline = data;
      results.replaceChildren(entry);
      second.disabled = clear.disabled = false;
      status.textContent = 'A saved. Change the experiment above, then capture B. A new A replaces both.';
    } else {
      if (results.children.length > 1) results.lastChild.remove();
      results.append(entry);
      const delta = data[2] - baseline[2];
      status.textContent = Number.isFinite(delta) && baseline[3] === data[3]
        ? 'B − A · ' + data[3] + ' ' + (delta > 0 ? '+' : '') + Number(delta.toPrecision(5))
        : 'Pair saved. Capture B again to try another variation.';
    }
  }
  first.onclick = () => capture('A');
  second.onclick = () => capture('B');
  clear.onclick = () => {
    results.replaceChildren();
    baseline = null;
    second.disabled = clear.disabled = true;
    status.textContent = 'Pair cleared. The active experiment is unchanged.';
  };
}

if (typeof document !== 'undefined') {
  const field = id => document.getElementById(id);
  const read = id => field(id).textContent.trim();
  mountComparison("Route comparison", "Compare detours before and after undoing a wrong turn. Extra steps count moves already made plus the shortest path left, relative to the optimal start.", () => {
    const remaining = findRoute(passages,columns,rows,player,exit()).length-1;
    const extra = moves + remaining - (findRoute(passages,columns,rows,columns+1,exit()).length-1);
    return [extra + ' extra steps', 'Seed ' + board.dataset.seed + ' · ' + columns + ' × ' + rows + ' · ' + read('maze-stats'), extra, 'Extra steps'];
  });
}
