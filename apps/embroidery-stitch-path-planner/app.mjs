import { mountNotebook } from './notebook.mjs';
export const colors = ['violet', 'mint'];
export const columns = 8;
export const rows = 6;
export const example = [
  [2, 1, 'violet'], [3, 1, 'violet'], [4, 1, 'violet'], [5, 1, 'violet'],
  [5, 2, 'violet'], [4, 2, 'violet'], [3, 2, 'violet'], [2, 2, 'violet'],
  [3, 3, 'mint'], [4, 3, 'mint'], [4, 4, 'mint'], [3, 4, 'mint'], [2, 4, 'mint'], [5, 4, 'mint'],
];

const distance = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

export function stitchRoutes(stitches, pitch, order = 'placement') {
  if (!Number.isFinite(pitch) || pitch < 1 || pitch > 10) throw new RangeError('Stitch pitch must be from 1 to 10 mm.');
  if (!Array.isArray(stitches) || stitches.length > columns * rows || !['placement', 'nearest'].includes(order)) {
    throw new RangeError('Use a valid stitch list and route order.');
  }
  const unique = new Set();
  const grouped = Object.fromEntries(colors.map(color => [color, []]));
  for (const stitch of stitches) {
    if (!Array.isArray(stitch) || stitch.length !== 3) throw new RangeError('Invalid stitch entry.');
    const [x, y, color] = stitch;
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x >= columns || y < 0 || y >= rows ||
        !colors.includes(color) || unique.has(y * columns + x)) throw new RangeError('Invalid or repeated stitch cell.');
    unique.add(y * columns + x);
    grouped[color].push([x, y]);
  }
  return Object.fromEntries(colors.map(color => {
    const front = [], back = [];
    let previous;
    const cells = grouped[color];
    while (cells.length) {
      let next = 0;
      if (previous && order === 'nearest') {
        for (let index = 1; index < cells.length; index++) {
          if (distance(previous, cells[index]) < distance(previous, cells[next])) next = index;
        }
      }
      const [[x, y]] = cells.splice(next, 1);
      const a = [x, y], b = [x + 1, y + 1];
      const c = [x, y + 1], d = [x + 1, y];
      front.push([a, b], [c, d]);
      if (previous) back.push([previous, a]);
      back.push([b, c]);
      previous = d;
    }
    const frontLength = front.reduce((sum, pair) => sum + distance(...pair), 0) * pitch;
    const backLength = back.reduce((sum, pair) => sum + distance(...pair), 0) * pitch;
    return [color, { front, back, frontLength, backLength }];
  }));
}

if (typeof document !== 'undefined') {
  const get = id => document.getElementById(id);
  const plot = get('plot');
  const namespace = 'http://www.w3.org/2000/svg';
  const ink = { violet: 'var(--accent)', mint: 'var(--secondary)' };
  const screen = ([x, y]) => [100 + x * 50, 25 + y * 50];
  let stitches = [...example];
  plot.setAttribute('role', 'group');

  function svg(tag, attributes) {
    const node = document.createElementNS(namespace, tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    plot.append(node);
    return node;
  }
  function toggle(x, y, focus) {
    const index = stitches.findIndex(stitch => stitch[0] === x && stitch[1] === y);
    const color = get('thread').value;
    if (index === -1) stitches.push([x, y, color]);
    else if (stitches[index][2] === color) stitches.splice(index, 1);
    else {
      stitches.splice(index, 1);
      stitches.push([x, y, color]);
    }
    draw();
    if (focus) plot.querySelector('[data-cell="' + x + '-' + y + '"]').focus();
  }
  function draw() {
    plot.replaceChildren();
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < columns; x++) {
        const [left, top] = screen([x, y]);
        const current = stitches.find(stitch => x === stitch[0] && y === stitch[1])?.[2];
        const cell = svg('rect', { x: left, y: top, width: 50, height: 50, rx: 3, stroke: 'var(--line)', fill: current ? ink[current] : 'var(--panel)',
          'fill-opacity': current ? .14 : .52, class: 'cell', 'data-cell': x + '-' + y, tabindex: 0, role: 'button',
          'aria-label': 'Column ' + (x + 1) + ', row ' + (y + 1) + ', ' + (current || 'empty') });
        cell.addEventListener('click', () => toggle(x, y));
        cell.addEventListener('keydown', event => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            toggle(x, y, true);
          }
        });
      }
    }
    let routes;
    try { routes = stitchRoutes(stitches, get('pitch').valueAsNumber, get('route-order').value); }
    catch (error) { get('status').textContent = error.message; get('stats').replaceChildren(); return; }
    const face = get('face').value;
    for (const color of colors) {
      for (const [from, to] of routes[color][face]) {
        const [x1, y1] = screen(from), [x2, y2] = screen(to);
        svg('line', { x1, x2, y1, y2, stroke: ink[color], 'stroke-width': face === 'back' ? 3.5 : 5,
          'stroke-linecap': 'round', class: 'route', 'stroke-dasharray': face === 'back' ? '6 4' : 'none' });
      }
    }
    get('status').textContent = face === 'front' ? 'Front preview. Each cross uses two diagonal stitches.' :
      'Reverse preview. Dashed segments show travel between stitches.';
    get('stats').innerHTML = '<div><dt>Crosses</dt><dd>' + stitches.length + '</dd></div>' + colors.map(color => {
      const mm = routes[color].frontLength + routes[color].backLength;
      return '<div><dt>' + color[0].toUpperCase() + color.slice(1) + ' thread</dt><dd>' + mm.toFixed(1) + ' mm</dd></div>';
    }).join('');
  }
  get('face').addEventListener('input', draw);
  get('route-order').addEventListener('input', draw);
  get('pitch').addEventListener('input', draw);
  get('example').addEventListener('click', () => { stitches = [...example]; draw(); });
  get('clear').addEventListener('click', () => { stitches = []; draw(); });
  draw();
  document.documentElement.dataset.ready = 'true';
  mountNotebook("Thread route log", "Compare placement order and nearest cross routes at different stitch pitches.", "embroidery-stitch-path-planner", () => {
    const fields = {};
    const labels = {
      "Pitch": "pitch",
      "Side": "face",
      "Order": "route-order"
    };
    for (const [name,id] of Object.entries(labels)) {
      const node = document.getElementById(id);
      if (!node) continue;
      if (node.matches('input,textarea') && !node.disabled && (!node.validity.valid || (node.type === 'number' && !node.value))) return null;
      fields[name] = node.tagName === 'SELECT' ? node.selectedOptions[0]?.textContent ?? '—'
        : (node.value ?? node.innerText).trim();
    }
    const statsPanel = document.querySelector('#stats,#metrics');
    if (statsPanel) {
      for (const term of statsPanel.querySelectorAll('dt')) {
        fields[term.textContent.trim()] = term.nextElementSibling.textContent.trim();
      }
      if (!statsPanel.querySelector('dt')) return null;
    }
    fields.Pattern = JSON.stringify(stitches);
    return Object.fromEntries(Object.entries(fields).map(([label,value]) => [label,String(value)]));
  });
}
