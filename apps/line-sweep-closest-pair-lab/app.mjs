import { mountNotebook } from './notebook.mjs';
const element = id => document.getElementById(id);
const ns = 'http://www.w3.org/2000/svg';
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const rad = value => value * Math.PI / 180;
const deg = value => value * 180 / Math.PI;

function svg(parent, tag, properties = {}, content) {
  const child = document.createElementNS(ns, tag);
  for (const [name, value] of Object.entries(properties)) child.setAttribute(name, value);
  if (content !== undefined) child.textContent = content;
  parent.append(child);
  return child;
}

function stats(entries) {
  element('stats').replaceChildren(...entries.map(([name, value]) => {
    const section = document.createElement('div');
    const term = document.createElement('dt');
    const description = document.createElement('dd');
    term.textContent = name;
    description.textContent = value;
    section.append(term, description);
    return section;
  }));
}

function table(headings, rows) {
  const wrapper = document.createElement('div');
  wrapper.className = 'table-wrap';
  const result = document.createElement('table');
  const header = result.createTHead().insertRow();
  for (const heading of headings) {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.textContent = heading;
    header.append(cell);
  }
  const body = result.createTBody();
  for (const [title, ...values] of rows) {
    const row = body.insertRow();
    const key = document.createElement('th');
    key.scope = 'row';
    key.textContent = title;
    row.append(key);
    for (const value of values) row.insertCell().textContent = value;
  }
  wrapper.append(result);
  element('results').replaceChildren(wrapper);
}

function pointer(plot, event) {
  const point = plot.createSVGPoint();
  point.x = event.clientX;
  point.y = event.clientY;
  const transformed = point.matrixTransform(plot.getScreenCTM().inverse());
  return [transformed.x, transformed.y];
}

function connect(handler, ids) {
  for (const id of ids) element(id).addEventListener('input', handler);
}

function ready() {
  document.documentElement.dataset.ready = 'true';
}

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function prepare(points) {
  if (!Array.isArray(points) || points.length > 30 || Array.from(points).some(point => !Array.isArray(point) ||
      point.length !== 2 || !Array.from(point).every(Number.isFinite) ||
      point[0] < 0 || point[0] > 20 || point[1] < 0 || point[1] > 12)) {
    throw new RangeError('Use up to 30 points in the 20 by 12 plane.');
  }
  return points.map(([x, y], index) => ({ x, y, index }));
}

export function exhaustive(points) {
  const source = prepare(points);
  let best = Infinity, pair = null, comparisons = 0;
  for (const [index, a] of source.entries()) {
    for (const b of source.slice(index + 1)) {
      const separation = distance(a, b);
      comparisons++;
      if (separation < best) {
        best = separation;
        pair = [a, b];
      }
    }
  }
  return { best, pair, comparisons };
}

export function sweepPoints(points) {
  const ordered = prepare(points).sort((a, b) => a.x - b.x || a.y - b.y || a.index - b.index);
  let best = Infinity, pair = null, comparisons = 0, active = [], pairs = [];
  const snapshots = [{ current: null, active: [], pair, pairs: [], best, comparisons }];
  for (const current of ordered) {
    active = active.filter(previous => current.x - previous.x <= best);
    for (const previous of active) {
      if (current.x - previous.x > best || Math.abs(current.y - previous.y) > best) continue;
      const separation = distance(current, previous);
      comparisons++;
      if (separation < best) {
        best = separation;
        pair = [previous, current];
        pairs = [pair];
      } else if (separation === best) {
        pairs.push([previous, current]);
      }
    }
    active.push(current);
    snapshots.push({ current, active: active.filter(previous => current.x - previous.x <= best), pair, pairs: pairs.slice(), best, comparisons });
  }
  return { ordered, snapshots };
}

const cloud = [[1, 3], [2.8, 10], [5.2, 4.8], [6.8, 9], [7, 6.7], [8.6, 4.4],
  [9.5, 6], [10.5, 6.6], [12.7, 8.2], [12.3, 3.1], [14.3, 5], [16.6, 9.6], [17.6, 3.7], [19.4, 7]];

if (typeof document !== 'undefined') {
  const plot = element('plot');
  const left = 66, bottom = 306, scale = 23.5;
  const project = (x, y) => [left + x * scale, bottom - y * scale];
  const last = value => value.snapshots.length - 1;
  const format = value => Number.isFinite(value) ? value.toFixed(2) : '—';
  let points, model, baseline, step;

  function render() {
    const snapshot = model.snapshots[step];
    const [right, top] = project(20, 12);
    plot.replaceChildren();
    for (let x = 0; x <= 20; x += 2) {
      const [at] = project(x, 0);
      svg(plot, 'line', { x1: at, y1: top, x2: at, y2: bottom, class: 'grid' });
      svg(plot, 'text', { x: at, y: bottom + 21, 'text-anchor': 'middle', 'font-size': 12 }, x);
    }
    for (let y = 0; y <= 12; y += 2) {
      const [, at] = project(0, y);
      svg(plot, 'line', { x1: left, y1: at, x2: right, y2: at, class: 'grid' });
      svg(plot, 'text', { x: left - 11, y: at + 4, 'text-anchor': 'end', 'font-size': 12 }, y);
    }
    if (snapshot.current) {
      const [x] = project(snapshot.current.x, 0);
      const bound = Number.isFinite(snapshot.best) ? Math.max(0, snapshot.current.x - snapshot.best) : 0;
      const [start] = project(bound, 0);
      svg(plot, 'rect', { x: start, y: top, width: x - start, height: bottom - top, fill: 'var(--accent)', opacity: .18 });
      svg(plot, 'line', { x1: x, y1: top, x2: x, y2: bottom, stroke: 'var(--accent)', 'stroke-width': 2 });
    }
    const displayedPairs = element('show-ties').checked ? snapshot.pairs : snapshot.pairs.slice(0, 1);
    for (const pair of displayedPairs) {
      const [[x1, y1], [x2, y2]] = pair.map(point => project(point.x, point.y));
      svg(plot, 'line', { x1, y1, x2, y2, stroke: 'var(--secondary)', 'stroke-width': 4, 'stroke-linecap': 'round', class: 'closest-link' });
    }
    const active = new Set(snapshot.active.map(point => point.index));
    model.ordered.forEach((point, rank) => {
      const [x, y] = project(point.x, point.y);
      const pair = displayedPairs.some(pair => pair.some(candidate => candidate.index === point.index));
      const fill = pair ? 'var(--secondary)' : active.has(point.index) ? 'var(--accent)' :
        rank < step ? 'var(--muted)' : 'var(--line)';
      svg(plot, 'circle', { cx: x, cy: y, r: pair ? 6.8 : 5.8, fill, stroke: 'var(--text)', 'stroke-width': 1.1 });
    });
    svg(plot, 'text', { x: right, y: bottom + 39, 'text-anchor': 'end', 'font-size': 12, class: 'muted' }, 'x');
    svg(plot, 'text', { x: left - 16, y: top - 10, 'font-size': 12, class: 'muted' }, 'y');
    element('step').max = last(model);
    element('step').value = step;
    element('step-out').value = step + ' / ' + last(model);
    element('prev').disabled = step === 0;
    element('next').disabled = step === last(model);
    element('finish').disabled = step === last(model);
    element('undo').disabled = points.length === 0;
    stats([['Sweep distance', format(snapshot.best)], ['Exhaustive distance', format(baseline.best)],
      ['Pairs checked', snapshot.comparisons + ' / ' + baseline.comparisons], ['Closest pairs so far', String(snapshot.pairs.length)]]);
    element('status').textContent = points.length < 2 ? 'Add at least two points.' :
      step === last(model) ? 'Complete. Both searches agree on the nearest distance.' :
      'The band keeps points close enough horizontally to improve the best pair.';
  }

  function update(complete = false) {
    model = sweepPoints(points);
    baseline = exhaustive(points);
    step = complete ? last(model) : Math.min(step, last(model));
    render();
  }

  function example() {
    const mode = element('example').value;
    points = mode === 'empty' ? [] : mode === 'ties' ? [[4, 4], [4, 6], [6, 4], [6, 6]] : cloud.slice();
    step = mode === 'cluster' ? 9 : 0;
    update();
  }

  function add(point) {
    if (points.length >= 30) {
      element('status').textContent = '30-point limit. Remove a point before adding another.';
      return;
    }
    points.push(point);
    update(true);
  }

  element('add').addEventListener('submit', event => {
    event.preventDefault();
    const x = element('point-x'), y = element('point-y');
    if (x.validity.valid && y.validity.valid) add([x.valueAsNumber, y.valueAsNumber]);
  });
  plot.addEventListener('click', event => {
    const [a, b] = pointer(plot, event);
    const x = Math.round((a - left) / scale * 10) / 10;
    const y = Math.round((bottom - b) / scale * 10) / 10;
    if (x >= 0 && x <= 20 && y >= 0 && y <= 12) add([x, y]);
  });
  element('prev').addEventListener('click', () => { step--; render(); });
  element('next').addEventListener('click', () => { step++; render(); });
  element('finish').addEventListener('click', () => { step = last(model); render(); });
  element('undo').addEventListener('click', () => { points.pop(); update(true); });
  connect(() => { step = +element('step').value; render(); }, ['step']);
  connect(example, ['example']);
  connect(render, ['show-ties']);
  example();
  ready();
  mountNotebook("Closest pair log", "Step through a sweep and compare its running best with the exhaustive search.", "line-sweep-closest-pair-lab", () => {
    const fields = {};
    const labels = {
      "Sweep step": "step"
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
    fields.Points = JSON.stringify(points);
    return Object.fromEntries(Object.entries(fields).map(([label,value]) => [label,String(value)]));
  });
}
