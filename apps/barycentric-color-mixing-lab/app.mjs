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

const triangle = [[105, 301], [495, 301], [300, 35]];

export function barycentric(point, vertices = triangle) {
  const [a, b, c] = vertices;
  const edges = [a[0] - c[0], a[1] - c[1], b[0] - c[0], b[1] - c[1]];
  const scale = Math.max(...edges.map(Math.abs));
  if (!Number.isFinite(scale) || scale === 0 || !point.every(Number.isFinite)) {
    throw new RangeError('Choose a finite point and a non-degenerate triangle.');
  }
  const [ax, ay, bx, by] = edges.map(value => value / scale);
  const first = by * ax;
  const second = bx * ay;
  const denominator = first - second;
  if (Math.abs(denominator) <= 4 * Number.EPSILON * (Math.abs(first) + Math.abs(second))) {
    throw new RangeError('Choose a finite point and a non-degenerate triangle.');
  }
  const x = (point[0] - c[0]) / scale, y = (point[1] - c[1]) / scale;
  const u = (by * x - bx * y) / denominator;
  const v = (-ay * x + ax * y) / denominator;
  return [u || 0, v || 0, (1 - u - v) || 0];
}

export function closestProbe(point, vertices = triangle) {
  if (barycentric(point, vertices).every(weight => weight >= -1e-9)) return point;
  const candidates = vertices.map((a, index) => {
    const b = vertices[(index + 1) % 3];
    const x = b[0] - a[0], y = b[1] - a[1];
    const length = Math.hypot(x, y);
    const t = clamp(((point[0] - a[0]) * (x / length) + (point[1] - a[1]) * (y / length)) / length, 0, 1);
    return [a[0] + x * t, a[1] + y * t];
  });
  return candidates.reduce((best, candidate) => {
    const distance = sample => Math.hypot(sample[0] - point[0], sample[1] - point[1]);
    return distance(candidate) < distance(best) ? candidate : best;
  });
}

const decode = channel => channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
const encode = channel => channel <= .0031308 ? channel * 12.92 : 1.055 * channel ** (1 / 2.4) - .055;

export function mixColor(colors, weights, mode) {
  if ((mode !== 'srgb' && mode !== 'linear') || colors.length !== 3 ||
      !colors.every(color => /^#[0-9a-f]{6}$/i.test(color)) ||
      weights.length !== 3 || !weights.every(w => Number.isFinite(w) && w >= -1e-8) ||
      Math.abs(weights.reduce((sum, w) => sum + w, 0) - 1) > 1e-8) {
    throw new RangeError('Use three colors, normalized weights, and a supported color space.');
  }
  const channels = [1, 3, 5].map(offset => {
    const value = colors.reduce((sum, color, index) => {
      const input = parseInt(color.slice(offset, offset + 2), 16) / 255;
      return sum + weights[index] * (mode === 'linear' ? decode(input) : input);
    }, 0);
    const encoded = mode === 'linear' ? encode(value) : value;
    return Math.round(clamp(encoded, 0, 1) * 255).toString(16).padStart(2, '0');
  });
  return '#' + channels.join('');
}

if (typeof document !== 'undefined') {
  const plot = element('plot');
  const field = svg(plot, 'g');
  const overlay = svg(plot, 'g', { 'pointer-events': 'none' });
  const palette = () => ['color-a', 'color-b', 'color-c'].map(id => element(id).value);
  const mode = () => element('space').value;
  const center = [300, (301 + 301 + 35) / 3];
  let selected = center;
  let dragging = false;

  function renderProbe() {
    const weights = barycentric(selected);
    const color = mixColor(palette(), weights, mode());
    const [x, y] = selected;
    overlay.replaceChildren();
    svg(overlay, 'circle', { cx: x, cy: y, r: 8, stroke: '#211629', 'stroke-width': 4, fill: color });
    svg(overlay, 'circle', { cx: x, cy: y, r: 9, stroke: '#fff4fa', 'stroke-width': 1.5, fill: 'none' });
    element('x-out').value = x.toFixed(1);
    element('y-out').value = y.toFixed(1);
    stats(weights.map((weight, index) => ['Vertex ' + 'ABC'[index], (Math.max(weight, 0) * 100).toFixed(1) + '%']));
    const swatch = document.createElement('div');
    swatch.className = 'mix-swatch';
    swatch.style.backgroundColor = color;
    swatch.setAttribute('aria-hidden', 'true');
    element('results').replaceChildren(swatch);
    if (element('compare-spaces').checked) {
      const alternate = mode() === 'linear' ? 'srgb' : 'linear';
      const alternateColor = mixColor(palette(), weights, alternate);
      const caption = document.createElement('p');
      caption.textContent = (alternate === 'linear' ? 'Linear-light blend' : 'Encoded sRGB blend') + ' · ' + alternateColor.toUpperCase();
      const comparison = swatch.cloneNode();
      comparison.style.backgroundColor = alternateColor;
      element('results').append(caption, comparison);
    }
    element('status').textContent = color.toUpperCase() + ' · ' + (mode() === 'linear' ? 'Linear-light blend' : 'Encoded sRGB blend');
  }

  function mesh() {
    field.replaceChildren();
    const colors = palette();
    const space = mode();
    const count = 23;
    const sample = (i, j) => triangle[0].map((value, axis) =>
      value + i * (triangle[1][axis] - value) / count + j * (triangle[2][axis] - value) / count);
    function facet(vertices) {
      const centroid = vertices[0].map((_, axis) => (vertices[0][axis] + vertices[1][axis] + vertices[2][axis]) / 3);
      const color = mixColor(colors, barycentric(centroid), space);
      svg(field, 'polygon', { points: vertices.map(point => point.join(',')).join(' '), fill: color, stroke: color, 'stroke-width': .8 });
    }
    for (let row = 0; row < count; row++) {
      for (let column = 0; column < count - row; column++) {
        facet([sample(column, row), sample(column + 1, row), sample(column, row + 1)]);
        if (column + row < count - 1) {
          facet([sample(column + 1, row), sample(column + 1, row + 1), sample(column, row + 1)]);
        }
      }
    }
    svg(field, 'polygon', { points: triangle.map(point => point.join(',')).join(' '), fill: 'none', stroke: 'var(--text)', 'stroke-width': 1.1 });
    triangle.forEach(([x, y], index) => {
      svg(field, 'circle', { cx: x, cy: y, r: 6, fill: colors[index], stroke: 'var(--text)', 'stroke-width': 1.4 });
      svg(field, 'text', { x, y: y + (index === 2 ? -13 : 25), 'text-anchor': 'middle', 'font-size': 16 }, 'ABC'[index]);
    });
    renderProbe();
  }

  function setProbe(point, sync = true) {
    selected = closestProbe(point);
    if (sync) {
      element('probe-x').value = selected[0];
      element('probe-y').value = selected[1];
    }
    renderProbe();
  }

  plot.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    dragging = true;
    plot.setPointerCapture(event.pointerId);
    setProbe(pointer(plot, event));
  });
  plot.addEventListener('pointermove', event => {
    if (dragging) setProbe(pointer(plot, event));
  });
  plot.addEventListener('lostpointercapture', () => { dragging = false; });
  connect(() => setProbe([+element('probe-x').value, +element('probe-y').value], false), ['probe-x', 'probe-y']);
  element('center').addEventListener('click', () => setProbe(center));
  connect(mesh, ['color-a', 'color-b', 'color-c', 'space']);
  connect(renderProbe, ['compare-spaces']);
  mesh();
  ready();
}

if (typeof document !== 'undefined') {
  mountNotebook("Color recipe book", "Save colors at several probe positions to compare linear light and encoded blends.", "barycentric-color-mixing-lab", () => {
    const fields = {};
    const labels = {
      "Color A": "color-a",
      "Color B": "color-b",
      "Color C": "color-c",
      "Space": "space",
      "X": "probe-x",
      "Y": "probe-y",
      "Blend": "status"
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
