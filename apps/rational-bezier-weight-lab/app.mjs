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

export function rationalQuadratic(points, t) {
  if (points.length !== 3 || !Number.isFinite(t) || t < 0 || t > 1 ||
      !points.every(([x, y, w]) => Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(w) && w > 0)) {
    throw new RangeError('Use three finite points, positive weights, and a parameter from 0 to 1.');
  }
  if (t === 0 || t === 1) return points[t === 0 ? 0 : 2].slice(0, 2);
  const basis = [(1 - t) ** 2, 2 * t * (1 - t), t ** 2];
  const maxWeight = Math.max(...points.map(point => point[2]));
  let masses = points.map((point, index) => basis[index] * (point[2] / maxWeight));
  let total = masses.reduce((sum, mass) => sum + mass, 0);
  if (total < Number.MIN_VALUE / Number.EPSILON) {
    const x = Math.log(t);
    const y = Math.log1p(-t);
    const logs = [2 * y, Math.log(2) + x + y, 2 * x].map((basisLog, index) =>
      basisLog + Math.log(points[index][2]));
    const peak = Math.max(...logs);
    masses = logs.map(log => Math.exp(log - peak));
    total = masses.reduce((sum, mass) => sum + mass, 0);
  }
  return [0, 1].map(axis => {
    const scale = Math.max(...points.map(point => Math.abs(point[axis])));
    if (!scale) return 0;
    const average = points.reduce((sum, point, index) =>
      sum + (masses[index] / total) * (point[axis] / scale), 0);
    return Math.max(-1, Math.min(1, average)) * scale;
  });
}

export function rationalQuadraticTangent(points, t) {
  const point = rationalQuadratic(points, t);
  const s = 1 - t;
  const basis = [s * s, 2 * t * s, t * t];
  const derivatives = [-2 * s, 2 - 4 * t, 2 * t];
  const maxWeight = Math.max(...points.map(control => control[2]));
  const weights = points.map(control => control[2] / maxWeight);
  const total = weights.reduce((sum, weight, index) => sum + weight * basis[index], 0);
  return [0, 1].map(axis => points.reduce((sum, control, index) =>
    sum + derivatives[index] * weights[index] * (control[axis] - point[axis]), 0) / total);
}

if (typeof document !== 'undefined') {
  const plot = element('plot');
  const form = element('points');
  const colors = ['var(--secondary)', 'var(--warm)', 'var(--accent)'];
  const initial = [[-7, -3, 1], [0, 4, 2.4], [7, -2, 1]];
  const arc = [[6, -3, 1], [6, 3, Math.SQRT1_2], [0, 3, 1]];
  const points = structuredClone(initial);
  let grabbed = null;
  const view = { x: 300, y: 177, scale: 27 };
  const clamp = (value, lower, upper) => Math.max(lower, Math.min(upper, value));
  const dimensions = [
    { label: 'x', lower: -8, upper: 8, step: 'any' },
    { label: 'y', lower: -5, upper: 5, step: 'any' },
    { label: 'Weight', lower: .1, upper: 6, step: 'any' },
  ];

  const toPixels = ([x, y]) => [view.x + x * view.scale, view.y - y * view.scale];
  const toPoint = ([x, y]) => [
    Math.round(clamp((x - view.x) / view.scale, -8, 8) * 10) / 10,
    Math.round(clamp((view.y - y) / view.scale, -5, 5) * 10) / 10,
  ];

  function draw() {
    const t = element('parameter').valueAsNumber;
    element('parameter-value').value = t.toFixed(2);
    plot.replaceChildren();
    for (let x = -8; x <= 8; x += 2) {
      const [left, top] = toPixels([x, 5]);
      const [, bottom] = toPixels([x, -5]);
      svg(plot, 'line', { x1: left, x2: left, y1: top, y2: bottom, class: x === 0 ? 'axis' : 'grid' });
      svg(plot, 'text', { x: left, y: bottom + 22, 'text-anchor': 'middle', class: 'muted', 'font-size': 14 }, x);
    }
    for (let y = -4; y <= 4; y += 2) {
      const [left, vertical] = toPixels([-8, y]);
      const [right] = toPixels([8, y]);
      svg(plot, 'line', { x1: left, x2: right, y1: vertical, y2: vertical, class: y === 0 ? 'axis' : 'grid' });
      svg(plot, 'text', { x: left - 16, y: vertical + 5, 'text-anchor': 'end', class: 'muted', 'font-size': 14 }, y);
    }
    const polyline = (vertices, color, width, pattern, className) => svg(plot, 'polyline', {
      points: vertices.map(toPixels).map(pair => pair.join(',')).join(' '),
      stroke: color, fill: 'none', 'stroke-width': width, 'stroke-dasharray': pattern,
      'stroke-linecap': 'round', class: className,
    });
    const curve = list => Array.from({ length: 121 }, (_, index) => rationalQuadratic(list, index / 120));
    polyline(points, 'var(--line)', 2, '5 4', 'control-triangle');
    if (element('reference').checked) {
      polyline(curve(points.map(([x, y]) => [x, y, 1])), 'var(--muted)', 2.5, '7 6', 'unweighted-curve');
    }
    polyline(curve(points), 'var(--accent)', 3.3, 'none', 'weighted-curve');

    points.forEach((point, index) => {
      const [cx, cy] = toPixels(point);
      svg(plot, 'circle', { cx, cy, r: 8, fill: colors[index], stroke: 'var(--plot)', 'stroke-width': 2,
        class: 'control-point', 'data-point': index });
      svg(plot, 'text', { x: cx + 12, y: cy - 9, 'font-size': 16, 'font-weight': 700, 'pointer-events': 'none' }, 'P' + index);
    });
    const point = rationalQuadratic(points, t);
    const tangentReadout = element('tangent-readout');
    tangentReadout.hidden = !element('tangent').checked;
    if (!tangentReadout.hidden) {
      const vector = rationalQuadraticTangent(points, t);
      const magnitude = Math.hypot(...vector);
      tangentReadout.textContent = magnitude < 1e-10 ? 'Stationary point · no tangent arrow' :
        `Tangent vector (${vector.map(component => component.toFixed(3)).join(', ')})`;
      if (magnitude >= 1e-10) {
        const delta = vector.map(component => 1.35 * component / magnitude);
        const tip = [point[0] + delta[0], point[1] + delta[1]];
        const back = [point[0] - delta[0], point[1] - delta[1]];
        const arrowBase = [tip[0] - .28 * delta[0], tip[1] - .28 * delta[1]];
        const wing = [-.16 * delta[1], .16 * delta[0]];
        polyline([back, tip], 'var(--warm)', 2.5, 'none', 'tangent-line');
        polyline([[arrowBase[0] + wing[0], arrowBase[1] + wing[1]], tip,
          [arrowBase[0] - wing[0], arrowBase[1] - wing[1]]], 'var(--warm)', 2.5, 'none', 'tangent-arrow');
      }
    }
    const [cx, cy] = toPixels(point);
    svg(plot, 'circle', { cx, cy, r: 6, fill: 'var(--text)', stroke: 'var(--plot)', 'stroke-width': 2,
      class: 'sample-point', 'pointer-events': 'none' });
    stats([['Parameter', t.toFixed(2)], ['x(t)', point[0].toFixed(3)], ['y(t)', point[1].toFixed(3)]]);
    element('status').textContent = element('reference').checked ?
      'Solid curve uses your weights. The dashed reference uses three unit weights.' :
      'Drag a control point or enter its coordinates in the controls.';
  }

  function buildFields() {
    for (let index = 0; index < points.length; index++) {
      const section = document.createElement('fieldset');
      const legend = document.createElement('legend');
      legend.textContent = 'Point P' + index;
      legend.style.color = colors[index];
      const fields = document.createElement('div');
      fields.className = 'points';
      dimensions.forEach(({ label, lower, upper, step }, coordinate) => {
        const wrapper = document.createElement('label');
        const input = document.createElement('input');
        input.type = 'number';
        input.id = 'point-' + index + '-' + coordinate;
        input.min = lower;
        input.max = upper;
        input.step = step;
        input.value = points[index][coordinate];
        input.addEventListener('input', () => {
          if (Number.isFinite(input.valueAsNumber) && input.valueAsNumber >= lower && input.valueAsNumber <= upper) {
            points[index][coordinate] = input.valueAsNumber;
            draw();
          }
        });
        input.addEventListener('change', () => {
          if (input.validity.badInput || !input.value) input.value = points[index][coordinate];
          else if (!input.validity.valid) {
            points[index][coordinate] = clamp(input.valueAsNumber, lower, upper);
            input.value = points[index][coordinate];
            draw();
          }
        });
        wrapper.append(label, input);
        fields.append(wrapper);
      });
      section.append(legend, fields);
      form.append(section);
    }
  }

  function load(preset) {
    preset.forEach((point, index) => point.forEach((value, coordinate) => {
      points[index][coordinate] = value;
      element('point-' + index + '-' + coordinate).value = value === Math.SQRT1_2 ? value.toFixed(6) : value;
    }));
    draw();
  }

  plot.addEventListener('pointerdown', event => {
    const marker = event.target.closest('[data-point]');
    if (!marker || grabbed !== null || (event.pointerType === 'mouse' && event.button !== 0)) return;
    grabbed = { index: Number(marker.dataset.point), pointer: event.pointerId };
    plot.setPointerCapture(event.pointerId);
  });
  plot.addEventListener('pointermove', event => {
    if (grabbed?.pointer !== event.pointerId) return;
    const transform = plot.getScreenCTM().inverse();
    const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(transform);
    const point = toPoint([x, y]);
    point.forEach((value, coordinate) => {
      points[grabbed.index][coordinate] = value;
      element('point-' + grabbed.index + '-' + coordinate).value = value;
    });
    draw();
  });
  plot.addEventListener('lostpointercapture', () => { grabbed = null; });
  element('arc').addEventListener('click', () => load(arc));
  element('reset').addEventListener('click', () => load(initial));
  connect(draw, ['parameter', 'reference', 'tangent']);
  buildFields();
  draw();
  ready();
}

// Evaluate independent settings without repeatedly moving the live controls.
export function scenarioValue(x, v) {
  return Math.hypot(...rationalQuadraticTangent(v.points,x));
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
  const control = document.getElementById('parameter');
  const host = document.createElement('section');
  host.id = 'scenario-panel';
  host.setAttribute('aria-label', 'Speed along the curve (units per t) by Curve parameter t');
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
    <article><h2>Speed along the curve (units per t)</h2><p>Equal parameter steps need not cover equal distances. Move a control point or change its weight.</p>
      <output aria-live="polite"></output><div></div>
      <small>Select a row to update the diagram. Bars start at zero. A dash marks an unavailable result.</small>
    </article>`;
  const list = root.querySelector('div');
  const status = root.querySelector('output');
  const format = value => Number.isFinite(value) ? String(Number(value.toPrecision(5))) : '—';
  function refresh() {
    const inputs = [...main.querySelectorAll('input[id],select[id]')];
    if (control.disabled || inputs.some(input => !input.disabled && (!input.validity.valid || (input.type === 'number' && !Number.isFinite(input.valueAsNumber))))) {
      status.textContent = control.disabled ? 'Enable Curve parameter t to compare settings.' : 'Check the input values above.';
      list.replaceChildren();
      return;
    }
    const settings = Object.fromEntries(inputs.map(input => [input.id,
      input.type === 'checkbox' ? input.checked : input.tagName === 'SELECT' ? input.value : input.valueAsNumber]));
    settings.points = [0,1,2].map(i => [0,1,2].map(j => settings['point-'+i+'-'+j]));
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
    status.textContent = 'Curve parameter t · ' + format(current) + ' → ' + format(calculate(current));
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
      row.setAttribute('aria-label','Curve parameter t ' + format(x) + ', Speed along the curve (units per t) ' + format(y));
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
