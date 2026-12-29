import { mountNotebook } from './notebook.mjs';
const width = 10;
const height = 8;
const edgeTerms = (a, b, c) => [(b[0] - a[0]) * (c[1] - a[1]), (b[1] - a[1]) * (c[0] - a[0])];
const edge = (a, b, c) => {
  const [positive, negative] = edgeTerms(a, b, c);
  return positive - negative;
};

export function rasterize(vertices, sampleCount) {
  if (![1, 4, 16].includes(sampleCount) || vertices.length !== 3 || vertices.some(point =>
    point.length !== 2 || !point.every(Number.isFinite) || point[0] < 0 || point[0] > width || point[1] < 0 || point[1] > height)) {
    throw new RangeError('Use three points inside the grid and one, four, or sixteen samples.');
  }
  const [a, b, c] = vertices;
  const area = edge(a, b, c);
  const winding = Math.sign(area);
  const side = Math.sqrt(sampleCount);
  const offsets = Array.from({ length: sampleCount }, (_, index) =>
    [(index % side + .5) / side, (Math.floor(index / side) + .5) / side]);
  const cells = Array.from({ length: width * height }, (_, index) => {
    const x = index % width;
    const y = Math.floor(index / width);
    const samples = offsets.map(([u, v]) => {
      const point = [x + u, y + v];
      const hits = winding !== 0 && [edgeTerms(a, b, point), edgeTerms(b, c, point), edgeTerms(c, a, point)]
        .every(([positive, negative]) => (positive - negative) * winding >=
          -4 * Number.EPSILON * (Math.abs(positive) + Math.abs(negative)));
      return { point, hits };
    });
    return { x, y, samples, coverage: samples.filter(sample => sample.hits).length / samples.length };
  });
  return { cells, area: Math.abs(area) / 2, estimate: cells.reduce((sum, cell) => sum + cell.coverage, 0) };
}

if (typeof document !== 'undefined') {
  const get = id => document.getElementById(id);
  const plot = get('plot');
  const ns = 'http://www.w3.org/2000/svg';
  const defaults = [[1, 2], [9, 3], [3, 7]];
  const scale = 32;
  const origin = [143, 308];
  const pixel = ([x, y]) => [origin[0] + x * scale, origin[1] - y * scale];
  let drag = null;
  function draw(tag, attrs, text) {
    const node = document.createElementNS(ns, tag);
    for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
    if (text !== undefined) node.textContent = text;
    plot.append(node);
  }
  function render() {
    plot.replaceChildren();
    get('stats').replaceChildren();
    try {
      const vertices = [0, 1, 2].map(index => [get('x' + index).valueAsNumber, get('y' + index).valueAsNumber]);
      if (vertices.some(point => !point.every(Number.isInteger))) throw new RangeError('Enter whole-number coordinates inside the grid.');
      const result = rasterize(vertices, Number(get('mode').value));
      const showSamples = get('show-samples').checked;
      draw('text', { x: 145, y: 31, class: 'accent-text', 'font-size': 15 }, 'Covered samples');
      draw('text', { x: 302, y: 31, class: 'secondary-text', 'font-size': 15 }, 'Triangle boundary');
      for (const cell of result.cells) {
        const [x, y] = pixel([cell.x, cell.y + 1]);
        draw('rect', { x, y, width: scale, height: scale, fill: 'var(--accent)',
          'fill-opacity': cell.coverage * .48, class: 'grid' });
        for (const { point, hits } of showSamples ? cell.samples : []) {
          const [cx, cy] = pixel(point);
          draw('circle', { cx, cy, r: cell.samples.length > 4 ? 1.2 : hits ? 2.4 : 1.7, fill: hits ? 'var(--accent)' : 'var(--muted)',
            opacity: hits ? 1 : .48 });
        }
      }
      for (let x = 0; x <= width; x += 1) {
        draw('text', { x: pixel([x, 0])[0], y: 330, class: 'muted', 'text-anchor': 'middle', 'font-size': 14 }, x);
      }
      for (let y = 1; y <= height; y += 1) {
        draw('text', { x: 130, y: pixel([0, y])[1] + 4, class: 'muted', 'text-anchor': 'end', 'font-size': 14 }, y);
      }
      draw('polygon', { points: vertices.map(point => pixel(point).join(',')).join(' '),
        fill: 'none', stroke: 'var(--secondary)', 'stroke-width': 2.7 });
      vertices.forEach((point, index) => {
        const [cx, cy] = pixel(point);
        draw('circle', { cx, cy, r: 12, class: 'vertex', 'data-index': index,
          fill: 'var(--plot)', stroke: 'var(--secondary)', 'stroke-width': 2.7 });
        draw('text', { x: cx, y: cy + 5, 'text-anchor': 'middle', 'pointer-events': 'none',
          class: 'secondary-text', 'font-weight': 750, 'font-size': 14 }, 'ABC'[index]);
      });
      const partial = result.cells.filter(cell => cell.coverage > 0 && cell.coverage < 1).length;
      for (const [label, value] of [
        ['Exact area', result.area.toFixed(2)],
        ['Sampled area', result.estimate.toFixed(2)],
        ['Partially covered pixels', partial],
      ]) {
        const wrapper = document.createElement('div');
        for (const [tag, text] of [['dt', label], ['dd', value]]) {
          const child = document.createElement(tag);
          child.textContent = text;
          wrapper.append(child);
        }
        get('stats').append(wrapper);
      }
      get('status').textContent = result.area === 0 ? 'The vertices are collinear. The triangle covers no pixels.'
        : 'Coverage is estimated by adding the sampled fraction in each pixel.';
    } catch (error) {
      get('status').textContent = error.message;
    }
  }
  for (const id of ['mode', 'show-samples', 'x0', 'y0', 'x1', 'y1', 'x2', 'y2']) get(id).addEventListener('input', render);
  get('reset').addEventListener('click', () => {
    defaults.forEach(([x, y], index) => { get('x' + index).value = x; get('y' + index).value = y; });
    render();
  });
  plot.addEventListener('pointerdown', event => {
    if (!event.target.classList.contains('vertex') || event.button !== 0) return;
    drag = { index: Number(event.target.dataset.index), pointer: event.pointerId };
    plot.setPointerCapture(event.pointerId);
  });
  plot.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.pointer) return;
    const result = new DOMPoint(event.clientX, event.clientY).matrixTransform(plot.getScreenCTM().inverse());
    const x = Math.max(0, Math.min(width, Math.round((result.x - origin[0]) / scale)));
    const y = Math.max(0, Math.min(height, Math.round((origin[1] - result.y) / scale)));
    if (get('x' + drag.index).valueAsNumber === x && get('y' + drag.index).valueAsNumber === y) return;
    get('x' + drag.index).value = x;
    get('y' + drag.index).value = y;
    render();
  });
  plot.addEventListener('lostpointercapture', () => { drag = null; });
  render();
  document.documentElement.dataset.ready = 'true';
}

if (typeof document !== 'undefined') {
  mountNotebook("Raster coverage log", "Compare sampling modes on the same triangle and track approximation error.", "raster-edge-coverage-lab", () => {
    const fields = {};
    const labels = {
      "Sampling": "mode",
      "X0": "x0",
      "Y0": "y0",
      "X1": "x1",
      "Y1": "y1",
      "X2": "x2",
      "Y2": "y2"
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
