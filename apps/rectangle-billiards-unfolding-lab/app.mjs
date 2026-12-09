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

export function foldCoordinate(coordinate, side) {
  const local = Math.abs(coordinate % (2 * side));
  return local <= side ? local : side - (local - side);
}

export function traceRoute(width, height, heading, travel) {
  if (![width, height, heading, travel].every(Number.isFinite) || width <= 0 || height <= 0 ||
      heading < 0 || heading > 90 || travel < 0 || travel / Math.min(width, height) > 5000) {
    throw new RangeError('Use a positive rectangle, a heading from 0° to 90°, and at most 5,000 crossings per axis.');
  }
  const direction = [Math.cos(heading * Math.PI / 180), Math.sin(heading * Math.PI / 180)];
  const sides = [width, height];
  const start = sides.map(side => side / 4);
  const contacts = [];
  const tolerance = 32 * Number.EPSILON * travel;
  for (const [axis, side] of sides.entries()) {
    if (direction[axis] < Number.EPSILON) continue;
    for (let wall = 1; ; wall++) {
      const traveled = (wall * side - start[axis]) / direction[axis];
      if (traveled > travel + tolerance) break;
      contacts.push({ traveled: Math.min(traveled, travel), walls: [axis] });
    }
  }
  contacts.sort((first, second) => first.traveled - second.traveled);
  const impacts = [];
  for (const event of contacts) {
    const current = impacts.at(-1);
    if (current && Math.abs(current.traveled - event.traveled) <= tolerance && !current.walls.includes(event.walls[0])) {
      current.walls.push(...event.walls);
    } else impacts.push(event);
  }

  function point(distance, walls = []) {
    const unfolded = direction.map((component, index) => start[index] + distance * component);
    for (const axis of walls) unfolded[axis] = Math.round(unfolded[axis] / sides[axis]) * sides[axis];
    return { distance, walls, unfolded, folded: unfolded.map((coordinate, index) => foldCoordinate(coordinate, sides[index])) };
  }
  const events = impacts.map(event => point(event.traveled, event.walls));
  return { start: point(0), end: point(travel), contacts: events };
}

if (typeof document !== 'undefined') {
  const ids = ['width', 'height', 'heading', 'travel'];
  const format = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

  function render(plot, width, height, route, unfolded, selected) {
    const key = unfolded ? 'unfolded' : 'folded';
    const endpoint = route.end.unfolded;
    const columns = unfolded ? Math.max(1, Math.ceil(endpoint[0] / width - 1e-10)) : 1;
    const rows = unfolded ? Math.max(1, Math.ceil(endpoint[1] / height - 1e-10)) : 1;
    const domainWidth = columns * width;
    const domainHeight = rows * height;
    const scale = Math.min(266 / domainWidth, 245 / domainHeight);
    const x = value => 160 + (value - domainWidth / 2) * scale;
    const y = value => 150 - (value - domainHeight / 2) * scale;
    plot.replaceChildren();
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        svg(plot, 'rect', { x: x(column * width), y: y((row + 1) * height), width: width * scale, height: height * scale,
          fill: (row + column) % 2 ? 'var(--panel)' : 'var(--secondary)', 'fill-opacity': (row + column) % 2 ? .72 : .10,
          stroke: 'var(--secondary)', 'stroke-opacity': .6, 'stroke-width': 1 });
      }
    }

    const vertices = unfolded ? [route.start, route.end] : [route.start, ...route.contacts, route.end];
    svg(plot, 'polyline', { points: vertices.map(item => `${x(item[key][0])},${y(item[key][1])}`).join(' '),
      fill: 'none', stroke: 'var(--accent)', 'stroke-width': 3, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
    for (const [index, contact] of route.contacts.entries()) {
      const [px, py] = [x(contact[key][0]), y(contact[key][1])];
      const highlighted = index === selected;
      const marker = svg(plot, 'circle', { cx: px, cy: py, r: highlighted ? 7 : 4.3,
        fill: highlighted ? 'var(--warm)' : 'var(--accent)', stroke: 'var(--plot)', 'stroke-width': 1.6,
        class: highlighted ? 'contact contact-selected' : 'contact' });
      svg(marker, 'title', {}, `Contact ${index + 1} after ${format.format(contact.distance)} units${contact.walls.length === 2 ? ' · corner' : ''}`);
      if (route.contacts.length <= 12) {
        svg(plot, 'text', { x: px + (px > 270 ? -7 : 7), y: py + (py > 247 ? -7 : 14), 'font-size': 12,
          'text-anchor': px > 270 ? 'end' : 'start', 'paint-order': 'stroke', stroke: 'var(--plot)', 'stroke-width': 3 }, index + 1);
      }
    }
    svg(plot, 'circle', { cx: x(route.start[key][0]), cy: y(route.start[key][1]), r: 4, fill: 'var(--secondary)' });
    svg(plot, 'circle', { cx: x(route.end[key][0]), cy: y(route.end[key][1]), r: 6, fill: 'var(--text)', stroke: 'var(--plot)', 'stroke-width': 1.8 });
  }

  function update() {
    const [width, height, heading, travel] = ids.map(id => {
      const value = element(id).valueAsNumber;
      element(id + '-value').value = format.format(value) + (id === 'heading' ? '°' : ' units');
      return value;
    });
    const route = traceRoute(width, height, heading, travel);
    const picker = element('contact');
    const previous = picker.value;
    const wall = contact => contact.walls.length === 2 ? 'corner' : contact.walls[0] === 0 ? 'vertical wall' : 'horizontal wall';
    picker.replaceChildren(new Option('All contacts', ''), ...route.contacts.map((contact, index) =>
      new Option(`${index + 1} · ${wall(contact)} · ${format.format(contact.distance)} units`, String(index))));
    if (route.contacts[Number(previous)] && previous !== '') picker.value = previous;
    picker.disabled = route.contacts.length === 0;
    const selected = picker.value === '' ? null : Number(picker.value);
    render(element('folded'), width, height, route, false, selected);
    render(element('unfolded'), width, height, route, true, selected);
    const corners = route.contacts.filter(event => event.walls.length === 2).length;
    stats([['Wall contacts', route.contacts.length], ['Corner contacts', corners],
      ['Final position', '(' + route.end.folded.map(value => format.format(value)).join(', ') + ')']]);
    const contact = route.contacts[selected];
    element('status').textContent = contact ?
      `Contact ${selected + 1} · ${wall(contact)} at (${contact.folded.map(value => format.format(value)).join(', ')}).` :
      'The smaller dot marks the start. The larger outlined dot marks the endpoint.';
  }

  connect(update, [...ids, 'contact']);
  element('corner').addEventListener('click', () => {
    element('contact').value = '';
    [element('width').value, element('height').value, element('heading').value, element('travel').value] = [5, 5, 45, 14];
    update();
  });
  update();
  ready();
}
