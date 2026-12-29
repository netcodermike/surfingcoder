import { mountNotebook } from './notebook.mjs';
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

export function sectionAreas(points) {
  if (points.length < 2 || points.some(([offset, depth], index) =>
    !Number.isFinite(offset) || !Number.isFinite(depth) || depth < 0 ||
    (index > 0 && offset <= points[index - 1][0]))) {
    throw new RangeError('Supply ordered stations with nonnegative depths and distinct offsets.');
  }
  let left = 0;
  let right = 0;
  let trapezoid = 0;
  for (let index = 1; index < points.length; index++) {
    const [offset, depth] = points[index];
    const [previousOffset, previousDepth] = points[index - 1];
    const width = offset - previousOffset;
    left += width * previousDepth;
    right += width * depth;
    trapezoid += width * (previousDepth + (depth - previousDepth) / 2);
  }
  return { left, right, trapezoid };
}

export function wettedGeometry(points) {
  const { trapezoid } = sectionAreas(points);
  let surfaceWidth = 0;
  let perimeter = 0;
  for (let index = 1; index < points.length; index++) {
    const [offset, depth] = points[index];
    const [previousOffset, previousDepth] = points[index - 1];
    if (depth === 0 && previousDepth === 0) continue;
    const width = offset - previousOffset;
    surfaceWidth += width;
    perimeter += Math.hypot(width, depth - previousDepth);
  }
  return { surfaceWidth, perimeter, radius: perimeter > 0 ? trapezoid / perimeter : null };
}

if (typeof document !== 'undefined') {
  const transects = {
    pool: [[0, 0], [2, .8], [6.5, 1.9], [11, 2.8], [14, 4.4], [17.5, 3.2], [20, 0]],
    shoal: [[0, 0], [2.5, 2.1], [6.5, 2.7], [9, .9], [12, 1.1], [16, 3.7], [20, 0]],
    plane: [[0, 0], [4, 3], [8, 3], [12, 3], [16, 3], [20, 0]],
  };
  const plot = element('plot');
  const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
  const x = offset => 70 + offset * 24.5;
  const y = depth => 63 + depth * 38;
  let points, selected;

  function reset(preset) {
    points = transects[preset].map(point => [...point]);
    selected = 1;
    refreshEditor();
  }

  function refreshEditor() {
    element('station').replaceChildren(new Option('New station', 'new'), ...points.slice(1, -1).map(([offset], index) =>
      new Option(`Station ${index + 1} · ${number.format(offset)} m`, String(index + 1))));
    element('station').value = selected === null ? 'new' : String(selected);
    if (selected === null) {
      let gap = 1;
      for (let index = 2; index < points.length; index++) {
        if (points[index][0] - points[index - 1][0] > points[gap][0] - points[gap - 1][0]) gap = index;
      }
      element('offset').value = ((points[gap][0] + points[gap - 1][0]) / 2).toFixed(3);
      element('depth').value = ((points[gap][1] + points[gap - 1][1]) / 2).toFixed(3);
    } else {
      [element('offset').value, element('depth').value] = points[selected];
    }
    element('remove').disabled = selected === null;
    element('edit-note').textContent = '';
    draw();
  }

  function draw() {
    const areas = sectionAreas(points);
    const method = element('method').value;
    plot.replaceChildren();
    for (let depth = 0; depth <= 6; depth++) {
      svg(plot, 'line', { x1: x(0), x2: x(20), y1: y(depth), y2: y(depth), class: 'grid' });
      svg(plot, 'text', { x: 55, y: y(depth) + 5, 'text-anchor': 'end', 'font-size': 16, class: 'muted' }, depth);
    }
    for (let offset = 0; offset <= 20; offset += 4) {
      svg(plot, 'line', { x1: x(offset), x2: x(offset), y1: y(0), y2: y(6), class: 'grid' });
      svg(plot, 'text', { x: x(offset), y: 316, 'text-anchor': 'middle', 'font-size': 16, class: 'muted' }, offset);
    }
    svg(plot, 'text', { x: 70, y: 36, 'font-size': 16, class: 'muted' }, 'Depth (m)');
    svg(plot, 'text', { x: 315, y: 342, 'text-anchor': 'middle', 'font-size': 17 }, 'Offset from left bank (m)');
    for (let index = 1; index < points.length; index++) {
      const [xa, ya] = points[index - 1];
      const [xb, yb] = points[index];
      const leftDepth = method === 'right' ? yb : ya;
      const rightDepth = method === 'left' ? ya : yb;
      svg(plot, 'polygon', { points: `${x(xa)},${y(0)} ${x(xb)},${y(0)} ${x(xb)},${y(rightDepth)} ${x(xa)},${y(leftDepth)}`,
        fill: 'var(--accent)', 'fill-opacity': .22, stroke: 'var(--accent)', 'stroke-opacity': .38 });
    }
    svg(plot, 'line', { x1: x(0), x2: x(20), y1: y(0), y2: y(0), stroke: 'var(--accent)', 'stroke-width': 2 });
    svg(plot, 'polyline', { points: points.map(([offset, depth]) => `${x(offset)},${y(depth)}`).join(' '),
      fill: 'none', stroke: 'var(--secondary)', 'stroke-width': 3, 'stroke-linejoin': 'round' });
    for (const [index, [offset, depth]] of points.entries()) {
      const editable = index > 0 && index < points.length - 1;
      const circle = svg(plot, 'circle', { cx: x(offset), cy: y(depth), r: index === selected ? 8 : 5,
        fill: index === selected ? 'var(--warm)' : 'var(--secondary)', stroke: 'var(--plot)', 'stroke-width': 2 });
      svg(circle, 'title', {}, `${number.format(offset)} m offset · ${number.format(depth)} m deep`);
      if (editable) {
        circle.style.cursor = 'pointer';
        circle.addEventListener('click', () => { selected = index; refreshEditor(); });
      }
    }
    const units = value => number.format(value) + ' m²';
    stats([['Trapezoids', units(areas.trapezoid)], ['Left rectangles', units(areas.left)], ['Right rectangles', units(areas.right)]]);
    const { surfaceWidth, perimeter, radius } = wettedGeometry(points);
    const meters = value => number.format(value) + ' m';
    element('geometry').textContent = `Wet width ${meters(surfaceWidth)} · Wetted perimeter ${meters(perimeter)} · Hydraulic radius ${radius === null ? '—' : meters(radius)}`;
    element('status').textContent = `${points.length - 2} measured stations between the two banks.`;
  }

  element('edit').addEventListener('submit', event => {
    event.preventDefault();
    const offset = element('offset').valueAsNumber;
    const depth = element('depth').valueAsNumber;
    if (points.some(([other], index) => index !== selected && Math.abs(other - offset) < 1e-8)) {
      element('edit-note').textContent = 'Choose an unused offset.';
      return;
    }
    if (selected === null && points.length >= 24) {
      element('edit-note').textContent = 'Remove one sample before adding another.';
      return;
    }
    const point = [offset, depth];
    if (selected === null) points.push(point);
    else points[selected] = point;
    points.sort((a, b) => a[0] - b[0]);
    selected = points.indexOf(point);
    element('preset').value = 'custom';
    refreshEditor();
  });
  element('preset').addEventListener('change', event => { if (event.target.value !== 'custom') reset(event.target.value); });
  element('station').addEventListener('change', event => {
    selected = event.target.value === 'new' ? null : Number(event.target.value);
    refreshEditor();
  });
  element('add').addEventListener('click', () => { selected = null; refreshEditor(); element('offset').focus(); });
  element('remove').addEventListener('click', () => {
    if (selected === null) return;
    points.splice(selected, 1);
    selected = points.length > 2 ? Math.min(selected, points.length - 2) : null;
    element('preset').value = 'custom';
    refreshEditor();
  });
  connect(draw, ['method']);
  reset('pool');
  ready();
  mountNotebook("Channel survey log", "Compare area estimates across profiles. Preserve the station measurements with each reading.", "river-cross-section-area-lab", () => {
    const fields = {};
    const labels = {
      "Method": "method",
      "Profile": "preset"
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
    fields['Offset and depth'] = JSON.stringify(points);
    return Object.fromEntries(Object.entries(fields).map(([label,value]) => [label,String(value)]));
  });
}
