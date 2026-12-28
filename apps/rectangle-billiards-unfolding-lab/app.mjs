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

// Evaluate independent settings without repeatedly moving the live controls.
export function scenarioValue(x, v) {
  return traceRoute(v.width,v.height,x,v.travel).contacts.length;
}

export function sampleSettings(low, high, step) {
  if (![low, high, step].every(Number.isFinite) || step <= 0 || high < low) return [];
  const ticks = Math.floor((high - low) / step + 1e-9);
  const intervals = Math.min(6, ticks);
  return Array.from({length: intervals + 1}, (_, i) =>
    Number((low + Math.round(i * ticks / (intervals || 1)) * step).toPrecision(12)));
}

function mountScenarios() {
  const main = document.querySelector('main');
  if (!main) return;
  const control = document.getElementById('heading');
  const host = document.createElement('section');
  host.id = 'scenario-panel';
  host.setAttribute('aria-label', 'Wall contact events by Launch angle (°)');
  host.style.cssText = 'display:block;grid-column:1/-1;margin:1rem auto;min-width:0;width:100%;box-sizing:border-box';
  main.append(host);
  const root = host.attachShadow({mode:'open'});
  root.innerHTML = `
    <style>
      article{background:#201a2b;color:#f9f3ff;border:1px solid #544364;border-radius:16px;padding:clamp(14px,2vw,24px);font:1rem/1.45 system-ui}
      h2{font-size:1.2rem;margin:0}p{margin:.45rem 0 .9rem;color:#dfd2ef}
      output{display:block;color:#8ef1da;font-weight:650;margin:.5rem 0}
      div{display:grid;gap:5px}
      button{display:grid;grid-template-columns: minmax(4rem,15%) 1fr minmax(5.5rem,20%);align-items:center;gap:.4rem;background:#30283d;color:inherit;cursor:pointer;padding:.45rem .65rem;border:1px solid transparent;border-radius:8px;min-height:44px;font:inherit;font-variant-numeric:tabular-nums;text-align:left}
      button:hover,button[aria-pressed=true]{background:#433457;border-color:#d9aaff}
      button:focus-visible{outline:3px solid #ffcf80;outline-offset:1px}
      button:disabled{color:#c7bbcf;cursor:default}
      b{text-align:right;overflow-wrap:anywhere}
      span{position:relative;background:#181320;height:.85rem;border-radius:4px}
      i{position:absolute;top:0;height:100%;border-radius:4px;background:#79ddcc}
      em{position:absolute;top:-3px;bottom:-3px;width:1px;background:#eee1ff}
      small{display:block;margin-top:.8rem;color:#dbcaed}
      @media(max-width:460px){button{font-size:.875rem;padding:.4rem;grid-template-columns:3.5rem 1fr 5.1rem}}
    </style>
    <article><h2>Wall contact events</h2><p>Compare paths of the same length. Simultaneous corner contacts count as one event.</p>
      <output aria-live="polite"></output><div></div>
      <small>Select a row to update the diagram. Bars start at zero. A dash marks an unavailable result.</small>
    </article>`;
  const list = root.querySelector('div');
  const status = root.querySelector('output');
  const format = value => Number.isFinite(value) ? String(Number(value.toPrecision(5))) : '—';
  function refresh() {
    const inputs = [...main.querySelectorAll('input[id],select[id]')];
    if (control.disabled || inputs.some(input => !input.disabled && (!input.validity.valid || (input.type === 'number' && !Number.isFinite(input.valueAsNumber))))) {
      status.textContent = control.disabled ? 'Enable Launch angle (°) to compare settings.' : 'Check the input values above.';
      list.replaceChildren();
      return;
    }
    const settings = Object.fromEntries(inputs.map(input => [input.id,
      input.type === 'checkbox' ? input.checked : input.tagName === 'SELECT' ? input.value : input.valueAsNumber]));
    const calculate = x => {
      try { return scenarioValue(x, settings); }
      catch (error) {
        if (error instanceof RangeError) return null;
        throw error;
      }
    };
    const current = control.valueAsNumber;
    let low = Number(control.min), high = Number(control.max);
    const step = control.step === 'any' ? (high-low)/6 : Number(control.step || 1);
    const samples = sampleSettings(low,high,step);
    const landmarks = [45];
    for (const x of landmarks) {
      if (x >= low && x <= high && !samples.some(y => Math.abs(x-y)<1e-9)) samples.push(x);
    }
    samples.sort((a,b) => a-b);
    const results = samples.map(calculate);
    const valid = results.filter(Number.isFinite);
    const min = Math.min(0,...valid), max = Math.max(0,...valid);
    const scale = 100 / (max-min || 1);
    const zero = -min * scale;
    status.textContent = 'Launch angle (°) · ' + format(current) + ' → ' + format(calculate(current));
    while (list.childElementCount > samples.length) list.lastChild.remove();
    samples.forEach((x,index) => {
      const y = results[index];
      const row = list.children[index] || document.createElement('button');
      if (!row.parentNode) {
        row.type = 'button';
        row.innerHTML = '<strong></strong><span><i></i><em></em></span><b></b>';
        list.append(row);
      }
      row.disabled = !Number.isFinite(y);
      row.setAttribute('aria-pressed',String(Math.abs(current-x)<1e-9));
      row.setAttribute('aria-label','Launch angle (°) ' + format(x) + ', Wall contact events ' + format(y));
      row.querySelector('strong').textContent = format(x);
      row.querySelector('b').textContent = format(y);
      const bar = row.querySelector('i');
      const width = row.disabled ? 0 : Math.abs(y)*scale;
      bar.style.width = width + '%';
      bar.style.left = (y < 0 ? zero-width : zero) + '%';
      bar.style.background = y < 0 ? '#ffc185' : '#79ddcc';
      row.querySelector('em').style.left = zero + '%';
      row.onclick = () => {
        control.value = String(x);
        control.dispatchEvent(new Event('input',{bubbles:true}));
        control.dispatchEvent(new Event('change',{bubbles:true}));
      };
    });
  }
  let frame;
  function schedule() {
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; refresh(); });
  }
  for (const name of ['input','change','click','reset','pointerup']) main.addEventListener(name,schedule);
  main.addEventListener('pointermove', event => { if (event.buttons) schedule(); });
  refresh();
}

if (typeof document !== 'undefined') mountScenarios();
