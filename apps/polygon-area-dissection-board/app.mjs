import { mountNotebook } from './notebook.mjs';
const examples = {
  concave: [[-6, -2], [-1, -4], [5, -2], [5, 3], [0, 1], [-4, 4]],
  triangle: [[-4, -2], [5, -2], [0, 4]],
  bow: [[-5, -3], [5, 3], [-5, 3], [5, -3]],
};
const determinant = (a, b) => a[0] * b[1] - a[1] * b[0];
const equals = (a, b) => a[0] === b[0] && a[1] === b[1];

function cross(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function within(a, b, point) {
  return point.every((value, i) => Math.min(a[i], b[i]) <= value && value <= Math.max(a[i], b[i]));
}

function segmentsMeet(a, b, c, d) {
  const sides = [cross(a, b, c), cross(a, b, d), cross(c, d, a), cross(c, d, b)];
  if (sides[0] * sides[1] < 0 && sides[2] * sides[3] < 0) return true;
  return (sides[0] === 0 && within(a, b, c)) || (sides[1] === 0 && within(a, b, d)) ||
    (sides[2] === 0 && within(c, d, a)) || (sides[3] === 0 && within(c, d, b));
}

export function analyzePolygon(vertices) {
  if (!Array.isArray(vertices) || vertices.length > 40 ||
      vertices.some(point => !Array.isArray(point) || point.length !== 2 ||
        !point.every((value, index) => Number.isInteger(value) && Math.abs(value) <= [8, 5][index])))
    throw new RangeError('Enter up to 40 integer points inside the coordinate grid.');
  const count = vertices.length;
  if (count < 3) return { area: null, signed: null, contributions: [], crossing: false };
  const contributions = vertices.map((point, index) => determinant(point, vertices[(index + 1) % count]) / 2);
  const signed = contributions.reduce((a, b) => a + b, 0);
  let crossing = false;
  for (let i = 0; i < count && !crossing; i += 1) {
    const a = vertices[i];
    const b = vertices[(i + 1) % count];
    const c = vertices[(i + 2) % count];
    const backtracks = cross(a, b, c) === 0 && ((a[0] - b[0]) * (c[0] - b[0]) + (a[1] - b[1]) * (c[1] - b[1])) > 0;
    if (equals(a, b) || backtracks) {
      crossing = true;
      break;
    }
    for (let j = i + 2; j < count; j += 1) {
      if (i === 0 && j === count - 1) continue;
      if (segmentsMeet(a, b, vertices[j], vertices[(j + 1) % count])) {
        crossing = true;
        break;
      }
    }
  }
  return { signed, area: crossing ? null : Math.abs(signed), contributions, crossing };
}

function init() {
  const byId = id => document.getElementById(id);
  const svg = byId('plot');
  const terms = byId('terms');
  const ns = 'http://www.w3.org/2000/svg';
  let points = examples.concave.map(point => [...point]);
  let selected = 2;
  const step = 34;
  const px = x => 360 + x * step;
  const py = y => 204 - y * step;
  const signed = value => value > 0 ? '+' + value : String(value);
  const pair = point => px(point[0]) + ',' + py(point[1]);
  const letter = index => String.fromCharCode(65 + index % 26) + (index < 26 ? '' : '2');

  function node(name, attrs, content) {
    const element = document.createElementNS(ns, name);
    for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value);
    if (content !== undefined) element.textContent = content;
    svg.append(element);
    return element;
  }

  function draw() {
    const report = analyzePolygon(points);
    svg.replaceChildren();
    for (let x = -8; x <= 8; x += 1) {
      const xAt = px(x);
      node('line', { x1: xAt, x2: xAt, y1: py(5), y2: py(-5), class: x === 0 ? 'axis' : 'grid' });
      if (x % 2 === 0) node('text', { x: xAt, y: 395, 'text-anchor': 'middle', 'font-size': 14, class: 'label' }, x);
    }
    for (let y = -5; y <= 5; y += 1) {
      const yAt = py(y);
      node('line', { x1: px(-8), x2: px(8), y1: yAt, y2: yAt, class: y === 0 ? 'axis' : 'grid' });
      node('text', { x: 78, y: yAt + 4, 'text-anchor': 'end', 'font-size': 14, class: 'label' }, y);
    }
    node('text', { x: 660, y: py(0) + 5, 'font-size': 17 }, 'x');
    node('text', { x: px(0) - 4, y: 24, 'font-size': 17 }, 'y');
    if (points.length >= 2) node(points.length > 2 ? 'polygon' : 'polyline', {
      points: points.map(pair).join(' '), fill: points.length > 2 ? 'var(--violet)' : 'none',
      'fill-opacity': .2, stroke: 'var(--violet)', 'stroke-width': 3, 'stroke-linejoin': 'round',
    });
    if (report.contributions.length && selected >= 0 && selected < points.length) {
      const a = points[selected];
      const b = points[(selected + 1) % points.length];
      const color = report.contributions[selected] >= 0 ? 'var(--gold)' : 'var(--pink)';
      node('polygon', {
        points: [a, b, [0, 0]].map(pair).join(' '), fill: color, 'fill-opacity': .25,
        stroke: color, 'stroke-width': 2, 'stroke-dasharray': '6 4',
      });
      node('line', { x1: px(a[0]), y1: py(a[1]), x2: px(b[0]), y2: py(b[1]), stroke: color, 'stroke-width': 4 });
    }
    points.forEach(([x, y], index) => {
      node('circle', { cx: px(x), cy: py(y), r: 5.5, fill: 'var(--violet)', stroke: 'var(--surface)', 'stroke-width': 1.5 });
      node('text', { x: px(x) + 9, y: py(y) - 8, 'font-size': 16, 'font-weight': 720 }, letter(index));
    });
    terms.replaceChildren();
    for (const [index, value] of report.contributions.entries()) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = letter(index) + ' → ' + letter((index + 1) % points.length) + ' · ' + signed(value);
      button.setAttribute('aria-pressed', String(selected === index));
      button.addEventListener('click', () => {
        const scroll = terms.scrollTop;
        selected = index;
        draw();
        terms.children[index].focus({ preventScroll: true });
        terms.scrollTop = scroll;
      });
      terms.append(button);
    }
    const stats = byId('stats');
    stats.replaceChildren();
    for (const [title, value] of [
      ['Vertices', points.length], ['Signed sum', report.signed === null ? '—' : signed(report.signed)],
      ['Area', report.area === null ? '—' : report.area + ' units²'],
    ]) {
      const entry = document.createElement('div');
      const label = document.createElement('dt');
      const detail = document.createElement('dd');
      label.textContent = title;
      detail.textContent = value;
      entry.append(label, detail);
      stats.append(entry);
    }
    byId('status').textContent = points.length < 3 ? 'Add at least three vertices to close the polygon.'
      : report.crossing ? 'Edges cross or overlap. The sum shows net signed area only.'
      : (report.signed > 0 ? 'Counterclockwise' : report.signed < 0 ? 'Clockwise' : 'Zero area') +
      ' · Select an edge to inspect its triangle contribution.';
    byId('undo').disabled = !points.length;
    byId('reverse').disabled = points.length < 2;
    const move = byId('move-vertex');
    move.disabled = points.length < 3 || selected < 0 || selected >= points.length;
    move.textContent = move.disabled ? 'Move vertex' : 'Move vertex ' + letter(selected);
  }

  function changePoint(x, y, index = -1) {
    const next = [x, y];
    if (!next.every((value, axis) => Number.isInteger(value) && Math.abs(value) <= [8, 5][axis])) {
      byId('status').textContent = 'Enter an integer vertex inside the grid.';
      return;
    }
    if (index < 0 && points.length >= 40) {
      byId('status').textContent = 'Maximum 40 vertices.';
      return;
    }
    if (points.some((point, current) => current !== index && equals(point, next))) {
      byId('status').textContent = 'There is already a vertex at this point.';
      return;
    }
    if (index >= 0) points[index] = next;
    else {
      points.push(next);
      selected = points.length - 2;
    }
    byId('example').value = 'custom';
    draw();
  }
  byId('vertex-form').addEventListener('submit', event => {
    event.preventDefault();
    const index = event.submitter?.id === 'move-vertex' ? selected : -1;
    changePoint(byId('x').valueAsNumber, byId('y').valueAsNumber, index);
  });
  svg.addEventListener('click', event => {
    const location = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    if (location.x < px(-8) - step / 2 || location.x > px(8) + step / 2 ||
        location.y < py(5) - step / 2 || location.y > py(-5) + step / 2) return;
    const x = Math.round((location.x - px(0)) / step);
    const y = Math.round((py(0) - location.y) / step);
    if (Math.abs(x) <= 8 && Math.abs(y) <= 5) changePoint(x, y);
  });
  byId('example').addEventListener('change', event => {
    const example = examples[event.target.value];
    points = example.map(point => [...point]);
    selected = 0;
    draw();
  });
  function edit(action) {
    action();
    byId('example').value = 'custom';
    draw();
  }
  byId('undo').addEventListener('click', () => edit(() => { points.pop(); selected = points.length - 2; }));
  byId('reverse').addEventListener('click', () => edit(() => { points.reverse(); selected = 0; }));
  byId('clear').addEventListener('click', () => edit(() => { points = []; selected = -1; }));
  draw();
  mountNotebook("Polygon area log", "Reverse the vertices to see which signed measurements change while area stays fixed.", "polygon-area-dissection-board", () => {
    const fields = {};
    const labels = {
      "Orientation": "status"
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
    fields.VerticesXY = JSON.stringify(points);
    return Object.fromEntries(Object.entries(fields).map(([label,value]) => [label,String(value)]));
  });
}

if (typeof document !== 'undefined') {
  init();
  document.documentElement.dataset.ready = 'true';
}
