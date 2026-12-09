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

export function normalMode(count, mode, stiffness, mass) {
  if (!Number.isInteger(count) || count < 1 || !Number.isInteger(mode) || mode < 1 || mode > count || ![stiffness, mass].every(value => Number.isFinite(value) && value > 0)) {
    throw new RangeError('Use a valid mode number, positive spring constant, and positive mass.');
  }
  const angle = mode * Math.PI / (count + 1);
  const displacements = [0, ...Array.from({ length: count }, (_, index) => Math.sin((index + 1) * angle)), 0];
  const scale = Math.sqrt(stiffness) / Math.sqrt(mass);
  const omega = (2 * Math.sin(angle / 2)) * scale;
  return { displacements, omega, frequency: omega / (2 * Math.PI) };
}

if (typeof document !== 'undefined') {
  const plot = element('plot');
  const ids = ['count', 'mode', 'stiffness', 'mass'];
  const displayUnits = ['', '', ' N/m', ' kg'];
  const animate = element('animate');
  let frame;
  let phase = 1;
  let startTime;
  let model;

  function springPath(start, end, y, coils) {
    const interval = (end - start) / (coils * 2 + 2);
    const points = Array.from({ length: coils * 2 }, (_, index) =>
      `${start + (index+2)*interval} ${y + (index%2 ? 5 : -5)}`);
    return `M ${start} ${y} L ${start+interval} ${y} ${points.join(' ')} ${end} ${y}`;
  }

  function drawChain(chain, displacements, position, gap) {
    const y = 94;
    chain.replaceChildren();
    const moved = displacements.map((value, index) => position(index) + phase * value * gap * .24);
    const radius = Math.min(10, gap * .25);
    for (let index = 1; index < moved.length; index++) {
      svg(chain, 'path', { d: springPath(moved[index-1], moved[index], y, gap < 40 ? 3 : 5), fill: 'none', stroke: 'var(--muted)', 'stroke-width': 1.8 });
    }
    for (let index = 1; index < moved.length - 1; index++) {
      svg(chain, 'circle', { cx: moved[index], cy: y, r: radius, fill: 'var(--accent)', stroke: 'var(--plot)', 'stroke-width': 2, class: 'chain-mass' });
    }
    for (const x of [moved[0], moved.at(-1)]) {
      svg(chain, 'rect', { x: x-5, y: y-19, width: 10, height: 38, rx: 2, fill: 'var(--secondary)' });
    }
  }

  function format(value, unit) {
    return `${Number(value.toFixed(3))} ${unit}`;
  }

  function update() {
    cancelAnimationFrame(frame);
    phase = 1;
    const count = element('count').valueAsNumber;
    const modeInput = element('mode');
    modeInput.max = count;
    const [countValue, mode, stiffness, mass] = ids.map((id, index) => {
      const value = element(id).valueAsNumber;
      element(`${id}-value`).value = `${value}${displayUnits[index]}`;
      return value;
    });
    model = normalMode(countValue, mode, stiffness, mass);
    const { displacements, omega, frequency } = model;
    const gap = 496 / (count + 1);
    const position = index => 53 + gap * index;
    const normalize = value => 239 - 72 * value;
    plot.replaceChildren();
    svg(plot, 'text', { x: 53, y: 38, 'font-weight': 700, 'font-size': 18 }, 'Longitudinal motion');
    const chain = svg(plot, 'g');
    svg(plot, 'text', { x: 53, y: 150, 'font-weight': 700, 'font-size': 18 }, 'Mode shape');
    for (const value of [-1, 0, 1]) {
      const y = normalize(value);
      svg(plot, 'line', { x1: 53, x2: 549, y1: y, y2: y, class: value === 0 ? 'axis' : 'grid' });
      svg(plot, 'text', { x: 39, y: y+4, 'text-anchor': 'end', class: 'muted', 'font-size': 14 }, value > 0 ? '+1' : value);
    }
    svg(plot, 'polyline', { points: displacements.map((value, index) => `${position(index)},${normalize(value)}`).join(' '), fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2.5 });
    displacements.forEach((value, index) => {
      const x = position(index);
      const y = normalize(value);
      svg(plot, 'line', { x1: x, x2: x, y1: normalize(0), y2: y, stroke: value < 0 ? 'var(--secondary)' : 'var(--accent)', 'stroke-width': 2 });
      svg(plot, 'circle', { cx: x, cy: y, r: 4, fill: value < 0 ? 'var(--secondary)' : 'var(--accent)' });
      svg(plot, 'text', { x, y: 337, 'text-anchor': 'middle', class: 'muted', 'font-size': count > 12 ? 11 : 15 }, index);
    });
    stats([['Mode', `${mode} of ${count}`], ['Frequency', format(frequency, 'Hz')], ['Angular frequency', format(omega, 'rad/s')]]);
    if (element('show-spectrum').checked) {
      const rows = Array.from({ length: count }, (_, index) => {
        const number = index + 1;
        const { frequency: hz } = normalMode(count, number, stiffness, mass);
        return [number === mode ? `Mode ${number} (selected)` : `Mode ${number}`, format(hz, 'Hz')];
      });
      table(['Fixed-end mode', 'Frequency'], rows);
    } else {
      element('results').replaceChildren();
    }
    element('status').textContent = 'Node 0 and the last node are fixed. Positive and negative mode values move in opposite directions.';
    drawChain(chain, displacements, position, gap);
    if (animate.getAttribute('aria-pressed') === 'true') {
      startTime = undefined;
      function step(time) {
        startTime ??= time;
        phase = Math.cos((time - startTime) / 1000 * model.omega);
        drawChain(chain, displacements, position, gap);
        frame = requestAnimationFrame(step);
      }
      frame = requestAnimationFrame(step);
    }
  }

  animate.addEventListener('click', () => {
    const running = animate.getAttribute('aria-pressed') === 'true';
    animate.setAttribute('aria-pressed', !running);
    animate.textContent = running ? 'Animate mode' : 'Pause mode';
    if (running) cancelAnimationFrame(frame);
    else update();
  });
  connect(update, [...ids, 'show-spectrum']);
  update();
  ready();
}
