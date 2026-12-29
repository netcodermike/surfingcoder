import { mountNotebook } from './notebook.mjs';
export function parseCounts(text) {
  const labels = new Set();
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (lines.length < 2 || lines.length > 6) throw new RangeError('Enter two to six rows.');
  return lines.map((line, index) => {
    const match = /^([^,]{1,16}),\s*(\d{1,5})$/.exec(line);
    if (!match || Number(match[2]) > 10000) throw new RangeError('Row ' + (index + 1) + ' needs a label of up to 16 characters and a whole count from 0 to 10000.');
    const label = match[1].trim();
    if (!label || labels.has(label.toLowerCase())) throw new RangeError('Labels must be nonempty and distinct.');
    labels.add(label.toLowerCase());
    return { label, count: Number(match[2]) };
  });
}

export function pictogram(rows, units, mode) {
  validateRows(rows, mode);
  if (!Number.isInteger(units) || units < 1 || units > 10000) {
    throw new RangeError('Count per symbol must be a whole number from 1 to 10000.');
  }
  return rows.map(({ label, count }) => {
    const full = Math.floor(count / units);
    const remainder = count % units;
    const fraction = mode === 'partial' ? remainder / units : 0;
    if (full + Number(fraction > 0) > 24) throw new RangeError('Increase the count per symbol to fit at most 24 symbols in each row.');
    return { label, count, full, fraction, shown: mode === 'partial' ? count : count - remainder,
      hidden: mode === 'whole' ? remainder : 0 };
  });
}

function validateRows(rows, mode) {
  if (!['partial', 'whole'].includes(mode)) throw new RangeError('Choose partial or whole symbols.');
  if (!Array.isArray(rows) || rows.length < 1 || rows.length > 6 || Array.from(rows).some(row =>
    typeof row?.label !== 'string' || !row.label.trim() || !Number.isInteger(row.count) || row.count < 0 || row.count > 10000)) {
    throw new RangeError('Use one to six labeled rows with whole counts from 0 to 10000.');
  }
}

export function fittingScale(rows, mode) {
  validateRows(rows, mode);
  const maximum = Math.max(...rows.map(row => row.count));
  return mode === 'whole' ? Math.floor(maximum / 25) + 1 : Math.max(1, Math.ceil(maximum / 24));
}

if (typeof document !== 'undefined') {
  const get = id => document.getElementById(id);
  const plot = get('plot');
  const namespace = 'http://www.w3.org/2000/svg';
  const colors = ['var(--accent)', 'var(--secondary)', 'var(--warm)', '#cfacfc', '#d6a480', '#8ec8f0'];
  function svg(tag, attributes, label) {
    const node = document.createElementNS(namespace, tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    if (label !== undefined) node.textContent = label;
    plot.append(node);
    return node;
  }
  function draw() {
    plot.replaceChildren();
    get('stats').replaceChildren();
    get('results').textContent = '';
    const units = get('unit').valueAsNumber;
    let rows;
    try { rows = pictogram(parseCounts(get('counts').value), units, get('mode').value); }
    catch (error) {
      get('status').textContent = error.message;
      svg('text', { x: 300, y: 180, 'text-anchor': 'middle', class: 'muted' }, 'Adjust the inputs to draw the chart.');
      return;
    }
    const maxSymbols = Math.max(1, ...rows.map(row => row.full + Number(row.fraction > 0)));
    const step = Math.min(36, 330 / maxSymbols);
    const size = step - 5;
    svg('rect', { x: 36, y: 34, width: 16, height: 16, rx: 3, fill: 'var(--accent)' });
    svg('text', { x: 61, y: 47, 'font-size': 16 }, 'One symbol = ' + units);
    svg('text', { x: 559, y: 47, 'text-anchor': 'end', class: 'muted', 'font-size': 14 }, 'Shown / Actual');
    rows.forEach((row, index) => {
      const y = 80 + index * (248 / rows.length);
      const color = colors[index];
      svg('line', { x1: 28, x2: 571, y1: y + 32, y2: y + 32, stroke: 'var(--line)' });
      const label = svg('text', { x: 34, y: y + 15, 'font-size': 13 }, row.label);
      if (label.getComputedTextLength() > 113) {
        label.setAttribute('textLength', '113');
        label.setAttribute('lengthAdjust', 'spacingAndGlyphs');
      }
      const fractions = Array.from({ length: row.full }, () => 1);
      if (row.fraction) fractions.push(row.fraction);
      fractions.forEach((fraction, column) => {
        const x = 156 + column * step;
        const top = y + 8 - size / 2;
        const radius = Math.min(5, size / 5);
        svg('rect', { x, y: top, width: size, height: size, rx: radius, fill: 'none', stroke: color, 'stroke-opacity': .75 });
        if (fraction === 1) svg('rect', { x, y: top, width: size, height: size, rx: radius, fill: color });
        else {
          const clip = svg('clipPath', { id: 'partial-' + index });
          clip.append(svg('rect', { x, y: top, width: size * fraction, height: size }));
          svg('rect', { x, y: top, width: size, height: size, rx: radius, fill: color,
            'clip-path': 'url(#partial-' + index + ')', class: 'partial' });
        }
      });
      svg('text', { x: 559, y: y + 15, 'text-anchor': 'end', 'font-size': 13 }, row.shown + ' / ' + row.count);
    });
    const omitted = rows.reduce((sum, row) => sum + row.hidden, 0);
    const total = rows.reduce((sum, row) => sum + row.count, 0);
    const drawn = rows.reduce((sum, row) => sum + row.shown, 0);
    get('stats').innerHTML = '<div><dt>Actual total</dt><dd>' + total + '</dd></div><div><dt>Shown total</dt><dd>' + drawn +
      '</dd></div><div><dt>Omitted</dt><dd>' + omitted + '</dd></div>';
    get('status').textContent = omitted ? omitted + ' observations are omitted when the remainders are dropped.' :
      'The pictogram represents all ' + total + ' observations.';
  }
  for (const field of ['counts', 'unit', 'mode']) get(field).addEventListener('input', draw);
  get('fit-scale').addEventListener('click', () => {
    try {
      get('unit').value = fittingScale(parseCounts(get('counts').value), get('mode').value);
    } catch (error) {
      get('status').textContent = error.message;
      return;
    }
    draw();
  });
  draw();
  document.documentElement.dataset.ready = 'true';
}

if (typeof document !== 'undefined') {
  mountNotebook("Pictogram scale log", "Compare symbol sizes and see how many observations each rounding rule leaves out.", "pictogram-legend-scale-lab", () => {
    const fields = {};
    const labels = {
      "Unit": "unit",
      "Rule": "mode",
      "Counts": "counts",
      "Interpretation": "status"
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
    const rows = pictogram(parseCounts(fields.Counts),Number(fields.Unit),document.getElementById('mode').value);
    fields['Full symbols'] = rows.reduce((sum,row) => sum+row.full,0);
    return Object.fromEntries(Object.entries(fields).map(([label,value]) => [label,String(value)]));
  });
}
