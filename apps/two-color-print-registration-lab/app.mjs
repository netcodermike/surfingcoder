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

const origin = [300, 180];
const guides = [[129, 78], [471, 78], [129, 282], [471, 282]];

export function platePoint(point, x, y, rotation) {
  if (!Array.isArray(point) || point.length !== 2 || ![...point, x, y, rotation].every(Number.isFinite))
    throw new RangeError('Use a finite plate point and transform.');
  const angle = rad(rotation % 360);
  const cosine = Math.cos(angle), sine = Math.sin(angle);
  const a = point[0] - origin[0], b = point[1] - origin[1];
  return [origin[0] + x + cosine * a - sine * b, origin[1] + y + sine * a + cosine * b];
}

export function measureRegistration(x, y, rotation) {
  const points = guides.map(point => {
    const moved = platePoint(point, x, y, rotation);
    const error = Math.hypot(moved[0] - point[0], moved[1] - point[1]);
    return { point, moved, error };
  });
  if (points.some(mark => !Number.isFinite(mark.error))) throw new RangeError('The displacement exceeds the numeric range.');
  const mean = points.reduce((sum, next) => sum + next.error / points.length, 0);
  const rms = Math.hypot(...points.map(mark => mark.error / Math.sqrt(points.length)));
  return { points, mean, rms, largest: Math.max(...points.map(mark => mark.error)) };
}

if (typeof document !== 'undefined') {
  const plot = element('plot');
  const colors = ['#009bb8', '#e44980'];
  const motif = 'M199 194 C216 150 246 122 281 119 C315 117 329 141 321 162 C314 183 286 187 266 169 ' +
    'C270 203 304 221 343 214 C371 209 390 190 400 172 C383 226 352 244 319 244 ' +
    'C258 244 235 204 235 176 C219 178 209 183 199 194 Z';
  const stems = [
    'M193 228 C232 221 262 255 309 253 S376 230 413 230',
    'M197 241 C227 239 265 267 310 265 S375 249 403 247',
    'M210 255 C238 256 278 280 316 276 C348 273 367 263 389 263',
  ];
  const ids = ['shift-x', 'shift-y', 'rotation'];

  function mark(layer, [x, y], color) {
    svg(layer, 'circle', { cx: x, cy: y, r: 7.5, stroke: color, fill: 'none', 'stroke-width': 1.4 });
    svg(layer, 'path', { d: 'M' + (x - 12) + ' ' + y + 'h24 M' + x + ' ' + (y - 12) + 'v24',
      stroke: color, 'stroke-width': 1.4, fill: 'none' });
  }

  function plate(color, rotating, showMarks) {
    const options = { class: 'plate' };
    if (rotating) options.transform = rotating;
    const layer = svg(plot, 'g', options);
    svg(layer, 'path', { d: motif, fill: color, opacity: .7, stroke: color, 'stroke-width': 2 });
    stems.forEach(d => svg(layer, 'path', { d, fill: 'none', stroke: color, 'stroke-width': 2.7, 'stroke-linecap': 'round' }));
    svg(layer, 'circle', { cx: 364, cy: 139, r: 18, fill: 'none', stroke: color, 'stroke-width': 2 });
    if (showMarks) guides.forEach(point => mark(layer, point, color));
  }

  function render() {
    const [x, y, rotation] = ids.map(id => +element(id).value);
    element('x-out').value = x + ' u';
    element('y-out').value = y + ' u';
    element('angle-out').value = rotation + '°';
    const view = element('view').value;
    const showMarks = element('marks').checked;
    const report = measureRegistration(x, y, rotation);
    plot.replaceChildren();
    svg(plot, 'rect', { x: 48, y: 23, width: 504, height: 314, rx: 8, class: 'print-paper' });
    svg(plot, 'rect', { x: 97, y: 52, width: 406, height: 256, rx: 1, fill: 'none', stroke: '#a49191', 'stroke-dasharray': '5 4' });
    if (view !== 'two') plate(colors[0], null, showMarks);
    if (view !== 'one') plate(colors[1], 'translate(' + x + ' ' + y + ') rotate(' + rotation + ' 300 180)', showMarks);
    if (view === 'both' && element('vectors').checked) {
      for (const { point: [x1, y1], moved: [x2, y2] } of report.points) {
        svg(plot, 'line', { class: 'error-vector', x1, y1, x2, y2, stroke: '#48324d', 'stroke-width': 2.4, 'stroke-dasharray': '4 2' });
        svg(plot, 'circle', { cx: x2, cy: y2, r: 3.5, fill: '#48324d' });
      }
    }
    const shown = [['Cyan', colors[0], 'one'], ['Magenta', colors[1], 'two']];
    shown.forEach(([name, color, key], index) => {
      if (view !== 'both' && view !== key) return;
      const left = 222 + index * 85;
      svg(plot, 'rect', { x: left, y: 317, width: 11, height: 11, rx: 2, fill: color });
      svg(plot, 'text', { x: left + 16, y: 327, class: 'paper-text', 'font-size': 13 }, name);
    });
    stats([['Mean error', report.mean.toFixed(1) + ' u'], ['RMS error', report.rms.toFixed(1) + ' u'],
      ['Largest error', report.largest.toFixed(1) + ' u']]);
    element('status').textContent = report.largest < 1e-9 ? 'Both plates aligned.' : 'The offset is measured between corresponding crosshairs.';
  }

  connect(render, [...ids, 'view', 'marks', 'vectors']);
  element('reset').addEventListener('click', () => {
    ids.forEach(id => { element(id).value = 0; });
    render();
  });
  render();
  ready();
}
