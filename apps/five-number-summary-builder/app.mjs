import { mountNotebook } from './notebook.mjs';
export function readSample(text) {
  const fields = text.trim().split(/[,\s]+/).filter(Boolean);
  if (fields.length < 3 || fields.length > 100 ||
      fields.some(field => !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(field))) {
    throw new RangeError('Enter 3–100 numbers separated by commas or whitespace.');
  }
  const sample = fields.map(Number);
  if (sample.some(value => !Number.isFinite(value) || Math.abs(value) > 1e9)) {
    throw new RangeError('Each observation must be between −1 billion and 1 billion.');
  }
  if (sample.some((value, index) => value === 0 && /[1-9]/.test(fields[index].split(/e/i)[0]))) {
    throw new RangeError('An observation is too close to zero to represent.');
  }
  return sample;
}

const median = values => (values[Math.floor((values.length - 1) / 2)] + values[Math.ceil((values.length - 1) / 2)]) / 2;

function percentile(sorted, fraction) {
  const index = fraction * (sorted.length - 1);
  const lower = Math.floor(index);
  return sorted[lower] + (sorted[Math.ceil(index)] - sorted[lower]) * (index - lower);
}

export function summarize(sample, rule) {
  if (rule !== 'linear' && rule !== 'halves') throw new RangeError('Choose a supported quartile rule.');
  if (sample.length < 3 || sample.some(value => !Number.isFinite(value))) throw new RangeError('At least three finite numbers are required.');
  const values = sample.slice().sort((a, b) => a - b);
  const middle = median(values);
  const q1 = rule === 'halves' ? median(values.slice(0, Math.floor(values.length / 2))) : percentile(values, .25);
  const q3 = rule === 'halves' ? median(values.slice(Math.ceil(values.length / 2))) : percentile(values, .75);
  const fence = (q3 - q1) * 1.5;
  const inside = values.filter(value => value >= q1 - fence && value <= q3 + fence);
  return {
    min: values[0], q1, median: middle, q3, max: values.at(-1), range: q3 - q1,
    low: inside[0], high: inside.at(-1), outliers: values.filter(value => value < q1 - fence || value > q3 + fence),
  };
}

export function plotScale(minimum, maximum) {
  const span = maximum - minimum;
  const offset = span > 0 && span < Math.abs(minimum) / 1e4 ? minimum : 0;
  const low = minimum - offset;
  const high = maximum - offset;
  const padding = span > 0 ? span * .075 : 1;
  const start = low - padding, end = high + padding;
  const ticks = Array.from({ length: 6 }, (_, i) => span === 0
    ? start + (end - start) * (i / 5) : low + span * (i / 5));
  const relativeFraction = value => (value - start) / (end - start);
  return { offset, ticks: [...new Set(ticks)], relativeFraction, fraction: value => relativeFraction(value - offset) };
}

if (typeof document !== 'undefined') {
  const get = id => document.getElementById(id);
  const svg = get('plot');
  const colors = ['var(--accent)', 'var(--secondary)'];
  const display = value => Number(value.toPrecision(5)).toString().replace(/^-/u, '−');
  function draw(tag, attributes, content) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    if (content !== undefined) node.textContent = content;
    svg.append(node);
    return node;
  }
  const line = (x1, y1, x2, y2, attributes = {}) => draw('line', { x1, y1, x2, y2, ...attributes });

  function renderTable(summaries) {
    const table = document.createElement('table');
    const header = table.createTHead().insertRow();
    for (const label of ['Sample', 'Min', 'Q1', 'Median', 'Q3', 'Max']) {
      const cell = document.createElement('th');
      cell.scope = 'col';
      cell.textContent = label;
      header.append(cell);
    }
    const body = table.createTBody();
    summaries.forEach((item, index) => {
      const row = body.insertRow();
      const label = document.createElement('th');
      label.scope = 'row';
      label.textContent = index === 0 ? 'A' : 'B';
      row.append(label);
      for (const key of ['min', 'q1', 'median', 'q3', 'max']) row.insertCell().textContent = String(item[key]).replace(/^-/u, '−');
    });
    get('results').className = 'table-wrap';
    get('results').replaceChildren(table);
  }

  function render() {
    svg.replaceChildren();
    try {
      const samples = ['a', 'b'].map(label => readSample(get(label).value));
      const summaries = samples.map(sample => summarize(sample, get('rule').value));
      renderTable(summaries);
      const minimum = Math.min(...summaries.map(item => item.min));
      const maximum = Math.max(...summaries.map(item => item.max));
      const { offset, ticks, fraction, relativeFraction } = plotScale(minimum, maximum);
      const project = value => 50 + fraction(value) * 500;
      for (const value of ticks) {
        const x = 50 + relativeFraction(value) * 500;
        line(x, 48, x, 278, { class: 'grid' });
        draw('text', { x, y: 301, class: 'muted', 'text-anchor': 'middle', 'font-size': 14 }, display(value));
      }
      line(50, 278, 550, 278, { class: 'axis' });
      if (offset) draw('text', { x: 300, y: 326, 'text-anchor': 'middle', 'font-size': 14, class: 'muted' },
        'Axis offset · ' + String(offset).replace(/^-/u, '−'));
      summaries.forEach((item, index) => {
        const y = 107 + index * 103;
        const color = colors[index];
        draw('text', { x: 25, y: y + 5, 'font-size': 18, class: index === 0 ? 'accent-text' : 'secondary-text' },
          index === 0 ? 'A' : 'B');
        line(project(item.low), y, project(item.high), y, { stroke: color, 'stroke-width': 2 });
        for (const value of [item.low, item.high]) {
          line(project(value), y - 12, project(value), y + 12, { stroke: color, 'stroke-width': 2 });
        }
        draw('rect', { x: project(item.q1) - (item.range === 0 ? 1 : 0), y: y - 23,
          width: Math.max(2, project(item.q3) - project(item.q1)), height: 46, rx: 4,
          fill: color, 'fill-opacity': .27, stroke: color, 'stroke-width': 2, class: 'quartile-box' });
        line(project(item.median), y - 23, project(item.median), y + 23, { stroke: color, 'stroke-width': 4 });
        if (get('show-outliers').checked) {
          item.outliers.forEach((value, offset) => {
            const point = draw('circle', { cx: project(value), cy: y + ((offset % 3) - 1) * 6,
              r: 6, fill: 'var(--plot)', stroke: color, 'stroke-width': 2, class: 'outlier' });
            const tip = document.createElementNS('http://www.w3.org/2000/svg', 'title');
            tip.textContent = 'Outlier ' + display(value);
            point.append(tip);
          });
        }
        if (get('show-observations').checked) {
          const counts = new Map();
          for (const value of samples[index]) {
            if (!get('show-outliers').checked && (value < item.low || value > item.high)) continue;
            counts.set(value, (counts.get(value) ?? 0) + 1);
          }
          for (const [value, count] of counts) {
            for (let occurrence = 0; occurrence < Math.min(count, 4); occurrence++) {
              const node = draw('circle', { cx: project(value), cy: y + 33 + occurrence * 6,
                r: 2.5, fill: color, class: 'observation' });
              const tip = document.createElementNS('http://www.w3.org/2000/svg', 'title');
              tip.textContent = 'Observation ' + value + ' · ' + count + (count === 1 ? ' occurrence' : ' occurrences');
              node.append(tip);
            }
          }
        }
      });
      get('status').textContent = summaries.map((item, index) => (index === 0 ? 'A' : 'B') +
        ' · IQR ' + display(item.range) + ' · ' + item.outliers.length + (item.outliers.length === 1 ? ' outlier' : ' outliers')).join(' | ');
    } catch (error) {
      get('results').replaceChildren();
      get('status').textContent = error.message;
    }
  }
  for (const id of ['a', 'b', 'rule', 'show-outliers', 'show-observations']) get(id).addEventListener('input', render);
  render();
  document.documentElement.dataset.ready = 'true';
}

if (typeof document !== 'undefined') {
  mountNotebook("Quartile comparisons", "Change the quartile rule to compare the same two samples and their outliers.", "five-number-summary-builder", () => {
    const fields = {};
    const labels = {
      "Rule": "rule",
      "Spread": "status"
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
    }
    const table = document.querySelector('#results table');
    if (!table) return null;
    for (const row of table.tBodies[0].rows) {
      for (let i=1;i<row.cells.length;i++) {
        fields[row.cells[0].innerText+' · '+table.rows[0].cells[i].innerText] = row.cells[i].innerText;
      }
    }
    return Object.fromEntries(Object.entries(fields).map(([label,value]) => [label,String(value)]));
  });
}
