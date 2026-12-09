const element = id => document.getElementById(id);
const ns = 'http://www.w3.org/2000/svg';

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

function connect(handler, ids) {
  for (const id of ids) element(id).addEventListener('input', handler);
}

function ready() {
  document.documentElement.dataset.ready = 'true';
}

const turn = 2 * Math.PI;
const rad = value => value * Math.PI / 180;

export function stripPoint(halfTwists, angle, offset, radius = 2.5) {
  const twist = angle * halfTwists / 2;
  const radial = radius + offset * Math.cos(twist);
  return [radial * Math.cos(angle), radial * Math.sin(angle), offset * Math.sin(twist)];
}

export function topology(halfTwists) {
  if (!Number.isSafeInteger(halfTwists) || halfTwists < 0) throw new RangeError('Use an exact non-negative count of half twists.');
  return halfTwists % 2 ? { edges: 1, laps: 2 } : { edges: 2, laps: 1 };
}

export function boundaryPoint(halfTwists, width, fraction, side = 1) {
  const { laps } = topology(halfTwists);
  if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(fraction) || fraction < 0 || fraction > 1 ||
      (side !== 1 && side !== -1)) {
    throw new RangeError('Use a positive width, a fraction from 0 to 1, and edge 1 or −1.');
  }
  // Finish at the exact starting coordinate rather than a trigonometric approximation.
  return stripPoint(halfTwists, fraction === 1 ? 0 : turn * laps * fraction, side * width / 2);
}

if (typeof document !== 'undefined') {
  const plot = element('plot');
  const ids = ['twists', 'width', 'azimuth', 'tilt', 'trace'];
  const segments = 84;
  const units = ['', ' units', '°', '°', '%'];

  function update() {
    const [twists, width, azimuth, tilt, trace] = ids.map((id, index) => {
      const value = element(id).valueAsNumber;
      element(id + '-value').value = value + units[index];
      return value;
    });
    const { edges, laps } = topology(twists);
    const edge = element('trace-edge');
    edge.disabled = edges === 1;
    const side = edges === 1 ? 1 : Number(edge.value);
    const halfWidth = width / 2;
    const ca = Math.cos(rad(azimuth));
    const sa = Math.sin(rad(azimuth));
    const ct = Math.cos(rad(tilt));
    const st = Math.sin(rad(tilt));
    const project = ([x, y, z]) => {
      const horizontal = x * ca - y * sa;
      const depth = x * sa + y * ca;
      return [300 + 44 * horizontal, 167 - 44 * (z * ct - depth * st), z * st + depth * ct];
    };
    const point = (angle, side) => project(stripPoint(twists, angle, side * halfWidth));
    const pieces = Array.from({ length: segments }, (_, index) => {
      const from = turn * index / segments;
      const to = turn * (index + 1) / segments;
      const corners = [point(from, 1), point(to, 1), point(to, -1), point(from, -1)];
      const depth = corners.reduce((sum, vertex) => sum + vertex[2], 0) / corners.length;
      return { corners, depth, shade: 29 + Math.round(26 * Math.sin(twists * from / 2) ** 2) };
    }).sort((left, right) => left.depth - right.depth);

    plot.replaceChildren();
    for (const [cx, ry] of [[60, 38], [115, 66], [164, 90]]) {
      svg(plot, 'ellipse', { cx: 300, cy: 174, rx: cx, ry, class: 'grid', fill: 'none', opacity: '.65' });
    }
    for (const { corners, shade } of pieces) {
      const [a, b, c, d] = corners;
      svg(plot, 'polygon', { points: corners.map(([x, y]) => x + ',' + y).join(' '),
        fill: 'color-mix(in srgb, var(--accent) ' + shade + '%, var(--plot))',
        class: 'strip-patch', stroke: 'var(--line)', 'stroke-width': .45 });
      svg(plot, 'line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: 'var(--accent)', 'stroke-width': 2.1 });
      svg(plot, 'line', { x1: c[0], y1: c[1], x2: d[0], y2: d[1],
        stroke: edges === 1 ? 'var(--accent)' : 'var(--secondary)', 'stroke-width': 2.1 });
    }

    const [cx, cy] = project(boundaryPoint(twists, width, trace / 100, side));
    svg(plot, 'circle', { cx, cy, r: 6.5, fill: 'var(--text)', stroke: 'var(--plot)', 'stroke-width': 2.5, class: 'tracer' });
    svg(plot, 'text', { x: 30, y: 331, 'font-size': 16 }, edges === 1 ? 'Both edges join at the seam' : 'Edges stay separate at the seam');
    stats([['Boundary loops', String(edges)], ['Laps to return', String(laps)], ['Trace', (trace * laps / 100).toFixed(2) + ' laps']]);
    element('status').textContent = edges === 1 ?
      'The marked point switches sides after one lap and returns to the start after two.' :
      'The marked point returns to the start after one lap on its own edge.';
  }

  connect(update, [...ids, 'trace-edge']);
  update();
  ready();
}
