import { mountNotebook } from './notebook.mjs';
export function generator(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function population(pattern) {
  if (!['gradient', 'cluster', 'bands'].includes(pattern)) throw new RangeError('Unknown population pattern.');
  const noise = generator(3461);
  return Array.from({ length: 144 }, (_, index) => {
    const x = index % 12;
    const y = Math.floor(index / 12);
    const variant = {
      gradient: 15 + 5 * x + 1.6 * y,
      cluster: 17 + 65 * Math.exp(-((x - 8) ** 2 + (y - 3) ** 2) / 11),
      bands: [25, 43, 72, 50][Math.floor(x / 3)] + y * .8,
    }[pattern];
    return { index, x, y, stratum: Math.floor(y / 4) * 4 + Math.floor(x / 3),
      value: Math.round(variant + (noise() - .5) * 10) };
  });
}

function pick(elements, count, next) {
  const copy = elements.slice();
  for (let index = 0; index < count; index++) {
    const selected = index + Math.floor(next() * (copy.length - index));
    [copy[index], copy[selected]] = [copy[selected], copy[index]];
  }
  return copy.slice(0, count);
}

const mean = rows => rows.reduce((sum, cell) => sum + cell.value, 0) / rows.length;

function drawGenerator(seed) {
  // Avalanche neighboring seeds before starting each reproducible draw.
  let mixed = Math.imul(seed ^ (seed >>> 16), 0x7feb352d);
  mixed = Math.imul(mixed ^ (mixed >>> 15), 0x846ca68b);
  return generator(mixed ^ (mixed >>> 16));
}

function drawSamples(grid, count, seed) {
  if (!Number.isInteger(count) || count < 12 || count > 144 || count % 12) {
    throw new RangeError('Choose a multiple of 12 between 12 and 144.');
  }
  if (!Number.isInteger(seed) || seed < 1 || seed > 99999) throw new RangeError('Seed must be from 1 to 99999.');
  const simple = pick(grid, count, drawGenerator(seed));
  const next = drawGenerator(seed ^ 0xb56c2fae);
  const stratified = Array.from({ length: 12 }, (_, stratum) => pick(
    grid.filter(cell => cell.stratum === stratum), count / 12, next,
  )).flat();
  return { simple, stratified };
}

export function compareSamples(pattern, count, seed) {
  const grid = population(pattern);
  const { simple, stratified } = drawSamples(grid, count, seed);
  return { grid, simple, stratified, populationMean: mean(grid), simpleMean: mean(simple), stratifiedMean: mean(stratified) };
}

export function compareTrials(pattern, count, seed, trials = 100) {
  if (!Number.isInteger(trials) || trials < 1 || trials > 500) throw new RangeError('Choose 1 to 500 trials.');
  const grid = population(pattern);
  const target = mean(grid);
  let squaredRandom = 0, squaredStratified = 0;
  for (let i = 0; i < trials; i++) {
    const { simple, stratified } = drawSamples(grid, count, seed);
    squaredRandom += (mean(simple) - target) ** 2;
    squaredStratified += (mean(stratified) - target) ** 2;
    seed = seed === 99999 ? 1 : seed + 1;
  }
  return { simple: Math.sqrt(squaredRandom / trials), stratified: Math.sqrt(squaredStratified / trials) };
}

if (typeof document !== 'undefined') {
  const get = id => document.getElementById(id);
  const plot = get('plot');
  const NS = 'http://www.w3.org/2000/svg';
  const left = 53, top = 38, size = 34;
  function shape(tag, attributes, content) {
    const node = document.createElementNS(NS, tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    if (content !== undefined) node.textContent = content;
    plot.append(node);
    return node;
  }
  function render() {
    get('trial-results').textContent = '';
    const seed = get('seed').valueAsNumber;
    const amount = Number(get('count').value);
    try {
      const data = compareSamples(get('pattern').value, amount, seed);
      const simple = new Set(data.simple.map(cell => cell.index));
      const stratified = new Set(data.stratified.map(cell => cell.index));
      const view = get('method').value;
      plot.replaceChildren();
      shape('rect', { x: left, y: top, width: size * 12, height: size * 12, rx: 4, fill: 'var(--panel)' });
      for (const cell of data.grid) {
        const x = left + cell.x * size;
        const y = top + cell.y * size;
        const hue = Math.max(202, 280 - cell.value);
        const brightness = 22 + cell.value * .30;
        const color = 'hsl(' + hue + ' 48% ' + brightness + '%)';
        const item = shape('rect', { x: x + 1, y: y + 1, width: size - 2, height: size - 2, rx: 3, fill: color });
        const title = document.createElementNS(NS, 'title');
        title.textContent = 'Column ' + (cell.x + 1) + ' · row ' + (cell.y + 1) + ' · value ' + cell.value;
        item.append(title);
        if (view !== 'stratified' && simple.has(cell.index)) {
          shape('rect', { x: x + 4, y: y + 4, width: size - 8, height: size - 8, rx: 4,
            fill: 'none', stroke: '#ead5ff', 'stroke-width': 2.1, class: 'simple-pick', 'pointer-events': 'none' });
        }
        if (view !== 'random' && stratified.has(cell.index)) {
          shape('circle', { cx: x + size / 2, cy: y + size / 2, r: 5, fill: '#95f2d4', stroke: '#154038',
            'stroke-width': 1.25, class: 'stratified-pick', 'pointer-events': 'none' });
        }
      }
      for (let axis = 0; axis < 12; axis++) {
        shape('text', { x: left + (axis + .5) * size, y: top - 12, 'text-anchor': 'middle', 'font-size': 12, class: 'muted-text' }, axis + 1);
        shape('text', { x: left - 12, y: top + (axis + .5) * size + 4, 'text-anchor': 'end', 'font-size': 12, class: 'muted-text' }, axis + 1);
      }
      for (const distance of [3, 6, 9]) shape('line', { x1: left + distance * size, y1: top,
        x2: left + distance * size, y2: top + 12 * size, stroke: '#87a7bd', opacity: .62 });
      for (const distance of [4, 8]) shape('line', { x1: left, y1: top + distance * size,
        x2: left + 12 * size, y2: top + distance * size, stroke: '#87a7bd', opacity: .62 });
      shape('rect', { x: 480, y: 50, rx: 3, width: 19, height: 19, fill: 'none', stroke: '#ead5ff', 'stroke-width': 2 });
      shape('text', { x: 511, y: 64, 'font-size': 13 }, 'Simple random');
      shape('circle', { cx: 489, cy: 91, r: 5, fill: '#95f2d4' });
      shape('text', { x: 511, y: 96, 'font-size': 13 }, 'Stratified');
      shape('text', { x: 480, y: 132, 'font-size': 12, class: 'muted-text' }, 'CELL VALUE');
      for (let level = 0; level < 7; level++) shape('rect', { x: 480 + level * 13, y: 144, width: 13, height: 11,
        fill: 'hsl(' + (272 - 11 * level) + ' 48% ' + (24 + 3.3 * level) + '%)' });
      shape('text', { x: 480, y: 173, 'font-size': 11, class: 'muted-text' }, 'Lower');
      shape('text', { x: 571, y: 173, 'text-anchor': 'end', 'font-size': 11, class: 'muted-text' }, 'Higher');
      const descriptors = [['Population mean', data.populationMean], ['Random mean', data.simpleMean], ['Stratified mean', data.stratifiedMean]];
      get('stats').replaceChildren(...descriptors.map(([title, value]) => {
        const node = document.createElement('div');
        const dt = document.createElement('dt');
        const dd = document.createElement('dd');
        dt.textContent = title;
        dd.textContent = value.toFixed(2);
        node.append(dt, dd);
        return node;
      }));
      const error = value => Math.abs(value - data.populationMean).toFixed(2);
      get('status').textContent = amount + ' observations per draw · absolute error '
        + error(data.simpleMean) + ' random, ' + error(data.stratifiedMean) + ' stratified.';
    } catch (error) {
      plot.replaceChildren();
      get('stats').replaceChildren();
      get('status').textContent = error.message;
    }
  }
  for (const id of ['seed', 'count', 'pattern', 'method']) get(id).addEventListener('input', render);
  get('resample').addEventListener('click', () => {
    const current = get('seed').valueAsNumber;
    get('seed').value = Number.isInteger(current) && current >= 1 && current < 99999 ? current + 1 : 1;
    render();
  });
  get('trials').addEventListener('click', () => {
    const output = get('trial-results');
    try {
      const result = compareTrials(get('pattern').value, Number(get('count').value), get('seed').valueAsNumber);
      output.textContent = '100 draws · root mean squared error ' +
        result.simple.toFixed(2) + ' random, ' + result.stratified.toFixed(2) + ' stratified.';
    } catch (error) {
      output.textContent = error.message;
    }
  });
  render();
  document.documentElement.dataset.ready = 'true';
}

if (typeof document !== 'undefined') {
  mountNotebook("Sampling trials", "Change the seed to compare sampling error across repeated draws.", "catalog-grid-sampling-lab", () => {
    const fields = {};
    const labels = {
      "Seed": "seed",
      "Population": "pattern",
      "Sample size": "count",
      "Method": "method",
      "Draw": "status",
      "Trials": "trial-results"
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
