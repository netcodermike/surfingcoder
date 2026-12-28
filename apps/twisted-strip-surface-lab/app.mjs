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

// Evaluate independent settings without repeatedly moving the live controls.
export function scenarioValue(x, v) {
  return topology(x).laps;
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
  const control = document.getElementById('twists');
  const host = document.createElement('section');
  host.id = 'scenario-panel';
  host.setAttribute('aria-label', 'Laps around the strip per boundary circuit by Half twists');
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
    <article><h2>Laps around the strip per boundary circuit</h2><p>Compare odd and even twists. A single continuous edge travels around the center twice.</p>
      <output aria-live="polite"></output><div></div>
      <small>Select a row to update the diagram. Bars start at zero. A dash marks an unavailable result.</small>
    </article>`;
  const list = root.querySelector('div');
  const status = root.querySelector('output');
  const format = value => Number.isFinite(value) ? String(Number(value.toPrecision(5))) : '—';
  function refresh() {
    const inputs = [...main.querySelectorAll('input[id],select[id]')];
    if (control.disabled || inputs.some(input => !input.disabled && (!input.validity.valid || (input.type === 'number' && !Number.isFinite(input.valueAsNumber))))) {
      status.textContent = control.disabled ? 'Enable Half twists to compare settings.' : 'Check the input values above.';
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
    status.textContent = 'Half twists · ' + format(current) + ' → ' + format(calculate(current));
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
      row.setAttribute('aria-label','Half twists ' + format(x) + ', Laps around the strip per boundary circuit ' + format(y));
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
