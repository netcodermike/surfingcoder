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

const norm = vector => Math.hypot(...vector);
const dot = (a, b) => a.reduce((sum, value, axis) => sum + value * b[axis], 0);
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0],
];
const angle = (a, b) => Math.atan2(norm(cross(a, b)), dot(a, b));

function unit([latitude, longitude]) {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
      Math.abs(latitude) > 90 || Math.abs(longitude) > 90) {
    throw new RangeError('Use latitude and longitude from −90° to 90°.');
  }
  const lat = rad(latitude), lon = rad(longitude);
  return [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)];
}

export function sphericalTriangle(coordinates) {
  if (coordinates.length !== 3) throw new RangeError('Choose three vertices.');
  const vectors = coordinates.map(unit);
  const [a, b, c] = vectors;
  const sides = [angle(b, c), angle(c, a), angle(a, b)];
  const ab = b.map((value, axis) => value - a[axis]);
  const ac = c.map((value, axis) => value - a[axis]);
  // Use short chords for small triangles to avoid subtracting nearly equal products of unit vectors.
  const determinant = Math.max(...sides) < .01 ? dot(a, cross(ab, ac)) : dot(a, cross(b, c));
  const determinantScale = norm(ab) * norm(ac);
  if (sides.some(side => side < 1e-9 || Math.PI - side < 1e-9) ||
      Math.abs(determinant) <= 16 * Number.EPSILON * determinantScale) {
    return { vectors, sides, angles: null, area: null };
  }
  const angles = vectors.map((vertex, index) => {
    const previous = vectors[(index + 2) % 3];
    const next = vectors[(index + 1) % 3];
    return angle(cross(vertex, previous), cross(vertex, next));
  });
  const area = 2 * Math.atan2(Math.abs(determinant), 1 + dot(a, b) + dot(b, c) + dot(c, a));
  return { vectors, sides, angles, area };
}

export function areaAtRadius(unitArea, radius) {
  if (!Number.isFinite(unitArea) || unitArea < 0 || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError('Use a valid unit area and positive radius.');
  }
  return (unitArea * radius) * radius;
}

function arc(a, b) {
  const separation = angle(a, b);
  if (Math.PI - separation < 1e-9) return [a];
  if (separation < 1e-9) return [a, b];
  const sine = Math.sin(separation);
  return Array.from({ length: 35 }, (_, index) => {
    const t = index / 34;
    const w1 = Math.sin((1 - t) * separation) / sine;
    const w2 = Math.sin(t * separation) / sine;
    return a.map((value, axis) => value * w1 + b[axis] * w2);
  });
}

if (typeof document !== 'undefined') {
  const plot = element('plot');
  const labels = ['A', 'B', 'C'];
  const colors = ['var(--accent)', 'var(--secondary)', 'var(--warm)'];
  const project = ([x, y]) => [300 + x * 145, 180 - y * 145];
  const path = vectors => vectors.map(vector => project(vector).join(',')).join(' ');
  const formatAngle = value => deg(value).toFixed(1) + '°';
  const settings = {
    wide: [[42, -37], [-31, -51], [-12, 55]],
    small: [[24, -13], [4, -20], [5, 12]],
    octant: [[0, 0], [0, 90], [90, 0]],
    flat: [[0, -60], [0, 0], [0, 60]],
  };
  const fields = labels.map((label, index) => {
    const block = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = 'Vertex ' + label;
    block.append(legend);
    const grid = document.createElement('div');
    grid.className = 'fields';
    const axes = ['Latitude', 'Longitude'].map(name => {
      const wrapper = document.createElement('label');
      wrapper.textContent = name + ' ';
      const value = document.createElement('output');
      const control = document.createElement('input');
      Object.assign(control, { type: 'range', min: '-90', max: '90', value: '0', id: name.toLowerCase() + '-' + index });
      wrapper.append(value, control);
      grid.append(wrapper);
      control.addEventListener('input', render);
      return { control, value };
    });
    block.append(grid);
    element('coordinates').append(block);
    return axes;
  });

  function render() {
    const points = fields.map(axes => axes.map(({ control, value }) => {
      value.value = control.value + '°';
      return +control.value;
    }));
    const model = sphericalTriangle(points);
    plot.replaceChildren();
    const defs = svg(plot, 'defs');
    const glow = svg(defs, 'radialGradient', { id: 'sphere-light', cx: '34%', cy: '25%', r: '75%' });
    svg(glow, 'stop', { offset: '0%', 'stop-color': 'var(--line)' });
    svg(glow, 'stop', { offset: '100%', 'stop-color': 'var(--plot)' });
    svg(plot, 'circle', { cx: 300, cy: 180, r: 145, fill: 'url(#sphere-light)', stroke: 'var(--line)', 'stroke-width': 2 });
    for (let latitude = -60; latitude <= 60; latitude += 30) {
      svg(plot, 'polyline', {
        points: path(Array.from({ length: 37 }, (_, index) => unit([latitude, 5 * index - 90]))),
        fill: 'none', stroke: 'var(--line)', 'stroke-width': latitude === 0 ? 1.5 : 1,
      });
    }
    for (let longitude = -60; longitude <= 60; longitude += 30) {
      svg(plot, 'polyline', {
        points: path(Array.from({ length: 37 }, (_, index) => unit([5 * index - 90, longitude]))),
        fill: 'none', stroke: 'var(--line)', 'stroke-width': longitude === 0 ? 1.5 : 1,
      });
    }
    const arcs = model.vectors.map((from, index) => arc(from, model.vectors[(index + 1) % 3]));
    if (model.angles) {
      svg(plot, 'polygon', { points: path(arcs.flat()), fill: 'var(--accent)', opacity: .18 });
    }
    arcs.forEach((segment, index) => svg(plot, 'polyline', {
      points: path(segment), fill: 'none', stroke: colors[(index + 2) % 3], 'stroke-width': 3,
      'stroke-linecap': 'round',
    }));
    model.vectors.forEach((vector, index) => {
      const [x, y] = project(vector);
      svg(plot, 'circle', { cx: x, cy: y, r: 6, fill: colors[index], stroke: 'var(--plot)', 'stroke-width': 2.5 });
      svg(plot, 'text', { x: x + 11, y: y + 5, 'font-size': 17, 'font-weight': 750 }, labels[index]);
    });
    if (model.angles) {
      const sum = model.angles.reduce((total, next) => total + next, 0);
      const radius = element('sphere-radius').valueAsNumber;
      stats([['Angle sum', formatAngle(sum)], ['Excess', formatAngle(model.area)], ['Unit-sphere area', model.area.toFixed(4)],
        ['Area at chosen radius', element('sphere-radius').validity.valid && radius > 0 ? areaAtRadius(model.area, radius).toFixed(4) + ' units²' : '—']]);
      element('status').textContent = 'Angles exceed 180° by ' + formatAngle(model.area) + ' on this sphere.';
    } else {
      stats([['Angle sum', '—'], ['Excess', '—'], ['Unit-sphere area', '—'], ['Area at chosen radius', '—']]);
      element('status').textContent = 'Degenerate triangle. Separate its vertices and move one away from the common great circle.';
    }
    table(['Vertex', 'Interior angle', 'Opposite arc'], labels.map((label, index) =>
      [label, model.angles ? formatAngle(model.angles[index]) : '—', formatAngle(model.sides[index])]));
  }

  function preset() {
    settings[element('preset').value].forEach((point, index) => point.forEach((angle, axis) => {
      fields[index][axis].control.value = angle;
    }));
    render();
  }
  connect(preset, ['preset']);
  connect(render, ['sphere-radius']);
  preset();
  ready();
}

if (typeof document !== 'undefined') {
  mountNotebook("Spherical area log", "Double the radius to see how surface area changes at fixed angles.", "spherical-triangle-excess-lab", () => {
    const fields = {};
    const labels = {
      "Radius": "sphere-radius"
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
    const readGroup = (prefix,label) => {
      document.querySelectorAll('input[id^="'+prefix+'"]').forEach((node,j) => {
        fields[label+(j+1)] = node.value;
      });
    };
    readGroup('latitude-','Latitude ');
    readGroup('longitude-','Longitude ');
    return Object.fromEntries(Object.entries(fields).map(([label,value]) => [label,String(value)]));
  });
}
