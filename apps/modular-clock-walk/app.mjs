import { mountNotebook } from './notebook.mjs';
export function clockWalk(size, start, jump) {
  if (!Number.isInteger(size) || size < 2 || size > 24) throw new RangeError('Use 2 to 24 clock positions.');
  if (!Number.isInteger(start) || start < 0 || start >= size) throw new RangeError('Start must be a valid clock position.');
  if (!Number.isInteger(jump) || Math.abs(jump) > 24) throw new RangeError('Jump must be a whole number from −24 to 24.');
  let a = size;
  let b = Math.abs(jump);
  while (b) [a, b] = [b, a % b];
  const length = size / a;
  const positions = Array.from({ length: length + 1 }, (_, step) => ((start + step * jump) % size + size) % size);
  return { divisor: a, length, positions };
}

export function clockCycles(size, jump) {
  const { divisor } = clockWalk(size, 0, jump);
  return Array.from({ length: divisor }, (_, start) => clockWalk(size, start, jump).positions);
}

if (typeof document !== 'undefined') {
  const get = id => document.getElementById(id);
  const plot = get('plot');
  const ns = 'http://www.w3.org/2000/svg';
  const ctr = [300, 177];
  let progress = 0;
  function shape(tag, parent, attrs, text) {
    const node = document.createElementNS(ns, tag);
    for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
    if (text !== undefined) node.textContent = text;
    parent.append(node);
    return node;
  }
  const draw = (tag, attrs, text) => shape(tag, plot, attrs, text);
  function render() {
    const [size, start, jump] = ['size', 'start', 'jump'].map(id => get(id).valueAsNumber);
    plot.replaceChildren();
    get('stats').replaceChildren();
    get('results').textContent = '';
    try {
      const { divisor, length, positions } = clockWalk(size, start, jump);
      const visited = new Set(positions.slice(0, progress + 1));
      const current = positions[progress];
      const r = 126;
      const pointAt = (position, radius = r) => {
        const angle = position * 2 * Math.PI / size;
        return [ctr[0] + radius * Math.sin(angle), ctr[1] - radius * Math.cos(angle)];
      };
      const defs = draw('defs', {});
      const arrow = shape('marker', defs, { id: 'jump-tip', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 5, markerHeight: 5, orient: 'auto' });
      shape('path', arrow, { d: 'M 0 0 L 10 5 L 0 10 z', fill: 'var(--secondary)' });
      draw('circle', { cx: ctr[0], cy: ctr[1], r, fill: 'none', stroke: 'var(--line)', 'stroke-width': 2.5 });
      draw('text', { x: 27, y: 28, class: 'accent-text', 'font-size': 15 }, 'Visited');
      draw('text', { x: 27, y: 51, class: 'secondary-text', 'font-size': 15 }, 'Jump');
      if (get('show-cycles').checked) {
        const cycles = clockCycles(size, jump);
        cycles.forEach((cycle, index) => {
          const points = cycle.map(position => pointAt(position, r - 6).join(',')).join(' ');
          draw('polyline', { points, fill: 'none', stroke: index === start % divisor ? 'var(--accent)' : 'var(--muted)',
            'stroke-dasharray': '5 5', 'stroke-width': 2, class: 'cycle-guide', opacity: .7 });
        });
        get('results').textContent = cycles.length + (cycles.length === 1 ? ' distinct cycle' : ' distinct cycles') +
          ' · ' + length + (length === 1 ? ' position each' : ' positions each');
      }
      for (let i = 1; i <= progress; i += 1) {
        const [x, y] = pointAt(positions[i - 1]);
        const [tx, ty] = pointAt(positions[i]);
        const distance = Math.hypot(tx - x, ty - y);
        if (!distance) {
          draw('circle', { cx: x + 9, cy: y + 12, r: 12, fill: 'none', stroke: 'var(--secondary)', 'stroke-width': 2.5 });
          continue;
        }
        const ux = (tx - x) / distance;
        const uy = (ty - y) / distance;
        draw('line', { x1: x + ux * 10, y1: y + uy * 10, x2: tx - ux * 13, y2: ty - uy * 13,
          stroke: 'var(--secondary)', 'stroke-width': 2.2, 'marker-end': 'url(#jump-tip)', opacity: i === progress ? 1 : .57 });
      }
      for (let position = 0; position < size; position += 1) {
        const [x, y] = pointAt(position);
        const [lx, ly] = pointAt(position, r + 22);
        draw('circle', { cx: x, cy: y, r: position === current ? 9 : 7,
          fill: position === current ? 'var(--secondary)' : visited.has(position) ? 'var(--accent)' : 'var(--plot)',
          stroke: visited.has(position) ? 'var(--accent)' : 'var(--muted)', 'stroke-width': 2 });
        draw('text', { x: lx, y: ly + 5, 'text-anchor': 'middle', 'font-size': 16,
          class: visited.has(position) ? 'accent-text' : 'muted' }, position);
      }
      for (const [label, value] of [
        ['Jumps completed', progress + ' / ' + length],
        ['Greatest common divisor', divisor],
        ['Unique positions visited', visited.size + ' / ' + size],
      ]) {
        const wrapper = document.createElement('div');
        for (const [tag, text] of [['dt', label], ['dd', value]]) {
          const child = document.createElement(tag);
          child.textContent = text;
          wrapper.append(child);
        }
        get('stats').append(wrapper);
      }
      get('status').textContent = progress === length
        ? 'Cycle complete. Position ' + current + ' is the start. The cycle length is ' + size + ' ÷ ' + divisor + ' = ' + length + '.'
        : 'Current position ' + current + '. Next position ' + positions[progress + 1] + '.';
      get('next').disabled = get('all').disabled = progress === length;
      get('back').disabled = progress === 0;
    } catch (error) {
      get('status').textContent = error.message;
      for (const id of ['next', 'all', 'back']) get(id).disabled = true;
    }
  }
  for (const field of ['size', 'start', 'jump']) get(field).addEventListener('input', () => {
    const size = get('size').valueAsNumber;
    if (field === 'size' && Number.isInteger(size) && size >= 2 && size <= 24) {
      const max = size - 1;
      get('start').max = max;
      if (get('start').valueAsNumber > max) get('start').value = max;
    }
    progress = 0;
    render();
  });
  get('next').addEventListener('click', () => { progress += 1; render(); });
  get('show-cycles').addEventListener('change', render);
  get('back').addEventListener('click', () => { progress -= 1; render(); });
  get('all').addEventListener('click', () => {
    progress = clockWalk(...['size', 'start', 'jump'].map(id => get(id).valueAsNumber)).length;
    render();
  });
  render();
  document.documentElement.dataset.ready = 'true';
}

if (typeof document !== 'undefined') {
  mountNotebook("Clock cycle log", "Compare orbit lengths as you change the jump size or number of positions.", "modular-clock-walk", () => {
    const fields = {};
    const labels = {
      "Positions": "size",
      "Start": "start",
      "Jump": "jump",
      "Progress": "status"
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
    return Object.fromEntries(Object.entries(fields).map(([label,value]) => [label,String(value)]));
  });
}
