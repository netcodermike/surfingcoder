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

// Evaluate independent settings without repeatedly moving the live controls.
export function scenarioValue(x, v) {
  return normalMode(v.count,x,v.stiffness,v.mass).frequency;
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
  const control = document.getElementById('mode');
  const host = document.createElement('section');
  host.id = 'scenario-panel';
  host.setAttribute('aria-label', 'Natural frequency (Hz) by Mode number');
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
    <article><h2>Natural frequency (Hz)</h2><p>Compare the spacing between modes. Change the mass or stiffness to shift the spectrum.</p>
      <output aria-live="polite"></output><div></div>
      <small>Select a row to update the diagram. Bars start at zero. A dash marks an unavailable result.</small>
    </article>`;
  const list = root.querySelector('div');
  const status = root.querySelector('output');
  const format = value => Number.isFinite(value) ? String(Number(value.toPrecision(5))) : '—';
  function refresh() {
    const inputs = [...main.querySelectorAll('input[id],select[id]')];
    if (control.disabled || inputs.some(input => !input.disabled && (!input.validity.valid || (input.type === 'number' && !Number.isFinite(input.valueAsNumber))))) {
      status.textContent = control.disabled ? 'Enable Mode number to compare settings.' : 'Check the input values above.';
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
    const results = samples.map(calculate);
    const valid = results.filter(Number.isFinite);
    const min = Math.min(0,...valid), max = Math.max(0,...valid);
    const scale = 100 / (max-min || 1);
    const zero = -min * scale;
    status.textContent = 'Mode number · ' + format(current) + ' → ' + format(calculate(current));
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
      row.setAttribute('aria-label','Mode number ' + format(x) + ', Natural frequency (Hz) ' + format(y));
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
