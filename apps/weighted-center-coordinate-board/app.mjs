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

export function weightedCenter(points) {
  const rows = Array.from(points);
  let total = 0;
  let momentX = 0;
  let momentY = 0;
  let largestWeight = 0;
  let rescaleX = false;
  let rescaleY = false;
  for (const { x, y, weight } of rows) {
    if (![x, y, weight].every(Number.isFinite) || weight < 0) throw new RangeError('Coordinates must be finite and weights nonnegative.');
    if (weight === 0) continue;
    total += weight;
    largestWeight = Math.max(largestWeight, weight);
    const contributionX = x * weight;
    const contributionY = y * weight;
    rescaleX ||= x !== 0 && Math.abs(contributionX) < 2 ** -1022;
    rescaleY ||= y !== 0 && Math.abs(contributionY) < 2 ** -1022;
    momentX += contributionX;
    momentY += contributionY;
  }
  if (!largestWeight) return { total: 0, momentX: 0, momentY: 0, center: null };
  if (Number.isFinite(total) && Number.isFinite(momentX) && Number.isFinite(momentY) && !rescaleX && !rescaleY) {
    return { total, momentX, momentY, center: { x: momentX / total, y: momentY / total } };
  }

  const scaledTotal = rows.reduce((sum, point) => sum + point.weight / largestWeight, 0);
  function recover(axis, rawMoment, rescale) {
    if (Number.isFinite(rawMoment) && !rescale) {
      const center = Number.isFinite(total) ? rawMoment / total : (rawMoment / largestWeight) / scaledTotal;
      return { moment: rawMoment, center };
    }
    const scale = rows.reduce((max, point) => point.weight ? Math.max(max, Math.abs(point[axis])) : max, 0);
    const scaledMoment = rows.reduce((sum, point) => {
      if (!point.weight) return sum;
      const product = point[axis] * point.weight;
      const ratio = Math.abs(product) >= 2 ** -1022 && Number.isFinite(product)
        ? product / Math.max(scale, largestWeight) / Math.min(scale, largestWeight)
        : (point[axis] / scale) * (point.weight / largestWeight);
      return sum + ratio;
    }, 0);
    const factors = [scale, largestWeight, Math.abs(scaledMoment)].sort((a, b) => a - b);
    const moment = scaledMoment === 0 ? 0 : Math.sign(scaledMoment) * (factors[0] * factors[2]) * factors[1];
    return { moment, center: clamp(scaledMoment / scaledTotal, -1, 1) * scale };
  }
  const x = recover('x', momentX, rescaleX);
  const y = recover('y', momentY, rescaleY);
  return { total, momentX: x.moment, momentY: y.moment, center: { x: x.center, y: y.center } };
}

if (typeof document !== 'undefined') {
  const samples = [{ x: -6, y: 4, weight: 2 }, { x: 5, y: 5, weight: 4 }, { x: -4, y: -5, weight: 3 }];
  const colors = ['var(--secondary)', 'var(--warm)', '#78aaff', '#f497bb', '#a5bf77', '#e7a281'];
  const plot = element('plot');
  const projectX = value => 300 + 14 * value;
  const projectY = value => 180 - 14 * value;
  const format = value => new Intl.NumberFormat('en', { maximumFractionDigits: 2 }).format(value);
  let points;
  const pointName = index => String.fromCharCode(65 + index);

  function draw() {
    const { total, momentX, momentY, center } = weightedCenter(points);
    const equalCenter = element('equal-weights').checked ? weightedCenter(points.map(point => ({ ...point, weight: 1 }))).center : null;
    plot.replaceChildren();
    for (let coordinate = -10; coordinate <= 10; coordinate += 2) {
      const px = projectX(coordinate);
      const py = projectY(coordinate);
      const className = coordinate === 0 ? 'axis' : 'grid';
      svg(plot, 'line', { x1: px, x2: px, y1: 40, y2: 320, class: className });
      svg(plot, 'line', { x1: 160, x2: 440, y1: py, y2: py, class: className });
      svg(plot, 'text', { x: px, y: 343, 'text-anchor': 'middle', class: 'muted', 'font-size': 13 }, coordinate);
      svg(plot, 'text', { x: 147, y: py + 4, 'text-anchor': 'end', class: 'muted', 'font-size': 13 }, coordinate);
    }
    svg(plot, 'text', { x: 460, y: 184, class: 'muted', 'font-size': 16 }, 'x');
    svg(plot, 'text', { x: 296, y: 27, class: 'muted', 'font-size': 16 }, 'y');
    for (const [index, point] of points.entries()) {
      const cx = projectX(point.x);
      const cy = projectY(point.y);
      const radius = Math.max(5, 7 * Math.sqrt(point.weight));
      svg(plot, 'circle', { cx, cy, r: radius, stroke: colors[index], fill: point.weight > 0 ? colors[index] : 'none', 'fill-opacity': .66, 'stroke-width': 2, class: 'weight-point' });
      svg(plot, 'text', { x: cx, y: cy - radius - 5, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700 }, pointName(index));
    }
    if (center) {
      const x = projectX(center.x);
      const y = projectY(center.y);
      svg(plot, 'path', { d: `M ${x-12} ${y} h24 M ${x} ${y-12} v24`, stroke: 'var(--accent)', 'stroke-width': 3, class: 'center-mark' });
      svg(plot, 'circle', { cx: x, cy: y, r: 7, stroke: 'var(--accent)', fill: 'none', 'stroke-width': 2 });
    }
    if (equalCenter) {
      const x = projectX(equalCenter.x);
      const y = projectY(equalCenter.y);
      svg(plot, 'path', { d: `M ${x} ${y-9} l9 9 -9 9 -9 -9 z`, stroke: 'var(--secondary)',
        fill: 'none', 'stroke-width': 2, class: 'equal-center-mark' });
    }
    const summary = [['Weighted center', center ? `(${format(center.x)}, ${format(center.y)})` : '—'],
      ['Total weight', format(total)], ['Σ(w·x), Σ(w·y)', `${format(momentX)}, ${format(momentY)}`]];
    if (equalCenter) summary.push(['Equal-weight center', `(${format(equalCenter.x)}, ${format(equalCenter.y)})`]);
    stats(summary);
    table(['Point', 'w·x', 'w·y', 'Share'], points.map(({ weight, x, y }, index) => [pointName(index), format(weight*x), format(weight*y), total ? `${format(100*weight/total)}%` : '—']));
    element('status').textContent = center ? 'The crosshair marks the weighted center.' : 'Add a positive weight to locate the center.';
  }

  function field(index, labelText, key, min, max) {
    const label = document.createElement('label');
    label.textContent = labelText;
    const input = document.createElement('input');
    input.id = `point-${index}-${key}`;
    input.type = 'number';
    input.step = 'any';
    input.min = min;
    input.max = max;
    input.value = points[index][key];
    input.addEventListener('input', () => {
      if (input.value && input.validity.valid) {
        points[index][key] = input.valueAsNumber;
        draw();
      }
    });
    input.addEventListener('change', () => { input.value = points[index][key]; });
    label.append(input);
    return label;
  }

  function controls() {
    element('points').replaceChildren(...points.map((point, index) => {
      const group = document.createElement('fieldset');
      const legend = document.createElement('legend');
      legend.textContent = `Point ${pointName(index)}`;
      const row = document.createElement('div');
      row.className = 'point-fields';
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', `Remove point ${pointName(index)}`);
      remove.addEventListener('click', () => {
        points.splice(index, 1);
        controls();
        element('add').focus();
      });
      row.append(field(index, 'x', 'x', -10, 10), field(index, 'y', 'y', -10, 10), field(index, 'Weight', 'weight', 0, 20), remove);
      group.append(legend, row);
      return group;
    }));
    element('add').disabled = points.length === colors.length;
    draw();
  }

  function reset() {
    points = samples.map(point => ({ ...point }));
    controls();
  }

  function add(x = 0, y = 0) {
    if (points.length === colors.length) return;
    points.push({ x, y, weight: 1 });
    controls();
    element(`point-${points.length - 1}-x`).focus({ preventScroll: true });
  }

  plot.addEventListener('click', event => {
    const [px, py] = pointer(plot, event);
    if (px < 160 || px > 440 || py < 40 || py > 320) return;
    const snap = value => Math.round(value * 10) / 10;
    add(snap((px - 300) / 14), snap((180 - py) / 14));
  });
  element('add').addEventListener('click', () => add());
  element('reset').addEventListener('click', reset);
  element('equal-weights').addEventListener('change', draw);
  reset();
  ready();
  mountNotebook("Balance studies", "Change one weight and compare the center with the original distribution.", "weighted-center-coordinate-board", () => {
    const fields = {};
    const labels = {};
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
    fields['Point weights and positions'] = JSON.stringify(points);
    return Object.fromEntries(Object.entries(fields).map(([label,value]) => [label,String(value)]));
  });
}
