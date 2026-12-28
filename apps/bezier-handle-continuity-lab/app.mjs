const difference = (a, b) => a.map((value, axis) => value - b[axis]);
const magnitude = vector => Math.hypot(...vector);
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const tolerance = 1e-6;

export function endpoint(points, side) {
  const [a, b, c, d] = points;
  const first = (side === 'start' ? difference(b, a) : difference(d, c)).map(value => 3 * value);
  const dominant = side === 'start' ? [a, b, c] : [d, c, b];
  const second = dominant[0].map((value, i) => 6 * (value - 2 * dominant[1][i] + dominant[2][i]));
  const speed = magnitude(first);
  return {
    point: side === 'start' ? a : d,
    derivative: first,
    speed,
    curvature: speed > tolerance ? cross(first.map(value => value / speed), second.map(value => value / speed)) / speed : null,
  };
}

export function inspectJoin(first, second) {
  const left = endpoint(first, 'end');
  const right = endpoint(second, 'start');
  const gap = magnitude(difference(left.point, right.point));
  const positioned = gap <= tolerance;
  const unit = end => end.speed > tolerance ? end.derivative.map(value => value / end.speed) : null;
  const leftDirection = unit(left);
  const rightDirection = unit(right);
  const aligned = leftDirection && rightDirection &&
    Math.abs(cross(leftDirection, rightDirection)) <= tolerance && dot(leftDirection, rightDirection) > 0;
  const g1 = Boolean(positioned && aligned);
  const g2 = g1 && Math.abs(left.curvature - right.curvature) <= tolerance;
  const c1 = positioned && magnitude(difference(left.derivative, right.derivative)) <= tolerance;
  return { left, right, gap, positioned, g1, g2, c1 };
}

export const presets = {
  tangent: [0, 1.5, 1.2, 0],
  smooth: [0, 1.5, -2, 0],
  corner: [45, 1.5, 1.2, 0],
  gap: [0, 1.5, 1.2, 1.2],
};

export function curves(angle, length, turn, gap) {
  if (![angle, length, turn, gap].every(Number.isFinite) || Math.abs(angle) > 75 ||
      length < .3 || length > 2.6 || Math.abs(turn) > 2.6 || gap < 0 || gap > 1.5) {
    throw new RangeError('A handle is outside the graph settings.');
  }
  const direction = angle * Math.PI / 180;
  return [
    [[-4, -2], [-3.5, -2], [-1.5, 0], [0, 0]],
    [[gap, 0], [gap + length * Math.cos(direction), length * Math.sin(direction)], [gap + 3, turn], [gap + 4, 2]],
  ];
}

if (typeof document !== 'undefined') {
  const ids = ['angle', 'length', 'turn', 'gap'];
  const get = id => document.getElementById(id);
  const svg = get('plot');
  const colors = ['var(--accent)', 'var(--secondary)'];
  const units = 38;
  const origin = [275, 176];
  const project = ([x, y]) => [origin[0] + x * units, origin[1] - y * units];
  const pixel = point => project(point).join(' ');
  function html(tag, content) {
    const node = document.createElement(tag);
    if (content !== undefined) node.textContent = content;
    return node;
  }
  function draw(tag, attributes, content) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    if (content !== undefined) node.textContent = content;
    svg.append(node);
    return node;
  }
  const line = (x1, y1, x2, y2, attributes = {}) => draw('line', { x1, y1, x2, y2, ...attributes });
  const format = value => value === null ? 'Undefined' : value.toFixed(3).replace(/^-/u, '−');

  function render() {
    const entries = ids.map(id => get(id).valueAsNumber);
    const [first, second] = curves(...entries);
    const assessment = inspectJoin(first, second);
    entries.forEach((value, index) => {
      get(ids[index] + '-value').textContent = index === 0 ? value + '°' : value.toFixed(1) + ' u';
    });
    svg.replaceChildren();
    for (let x = -5; x <= 7; x++) {
      const [screen] = project([x, 0]);
      line(screen, 37, screen, 309, { class: x === 0 ? 'axis' : 'grid' });
      if (x % 2 === 0) draw('text', { x: screen, y: 332, class: 'muted', 'text-anchor': 'middle', 'font-size': 13 }, x);
    }
    for (let y = -3; y <= 3; y++) {
      const [, screen] = project([0, y]);
      line(85, screen, 541, screen, { class: y === 0 ? 'axis' : 'grid' });
      if (y !== 0) draw('text', { x: 66, y: screen + 4, class: 'muted', 'text-anchor': 'middle', 'font-size': 13 }, y);
    }
    [first, second].forEach((points, index) => {
      const color = colors[index];
      draw('polyline', { points: points.map(point => project(point).join(',')).join(' '), fill: 'none',
        stroke: color, 'stroke-width': 1.6, 'stroke-dasharray': '5 5', 'stroke-opacity': .7 });
      draw('path', { d: 'M ' + pixel(points[0]) + ' C ' + points.slice(1).map(pixel).join(', '),
        fill: 'none', stroke: color, 'stroke-width': 4.5, 'stroke-linecap': 'round', class: 'curve' });
      points.forEach((point, pointIndex) => {
        const [cx, cy] = project(point);
        const pointer = index === 1 && pointIndex === 1;
        draw('circle', { cx, cy, r: pointer ? 9 : 5, class: pointer ? 'handle' : '',
          fill: pointIndex === 0 || pointIndex === 3 ? color : 'var(--plot)', stroke: color, 'stroke-width': 2 });
      });
      draw('text', { x: index === 0 ? 94 : 532, y: 27, 'font-size': 14,
        class: index === 0 ? 'accent-text' : 'secondary-text', 'text-anchor': index === 0 ? 'start' : 'end' },
      index === 0 ? 'Incoming curve' : 'Outgoing curve');
    });
    if (get('show-tangents').checked) {
      [assessment.left, assessment.right].forEach((end, index) => {
        if (end.speed === 0) return;
        const [ux, uy] = [end.derivative[0] / end.speed, -end.derivative[1] / end.speed];
        const [x, y] = project(end.point);
        const distance = Math.min(85, end.speed * 13);
        const [tipX, tipY] = [x + ux * distance, y + uy * distance];
        const start = index === 0 ? [x - ux * distance, y - uy * distance] : [x, y];
        line(...start, tipX, tipY, { stroke: colors[index], 'stroke-width': 3, 'stroke-dasharray': '4 4', class: 'tangent-guide' });
        draw('path', { d: 'M ' + tipX + ',' + tipY + ' l ' +
          (-9 * ux - 5 * uy) + ',' + (-9 * uy + 5 * ux) + ' l ' + (10 * uy) + ',' + (-10 * ux) + ' z',
        fill: colors[index], class: 'tangent-tip' });
      });
    }
    const join = assessment.g2 ? 'G2 · Curvature match' : assessment.g1 ? 'G1 · Smooth tangent' :
      assessment.positioned ? 'G0 · Connected corner' : 'Open join';
    const fields = [
      ['Geometric continuity', join], ['First derivatives', assessment.c1 ? 'C1 · Match' : 'Different'],
      ['Incoming curvature', format(assessment.left.curvature)], ['Outgoing curvature', format(assessment.right.curvature)],
    ];
    get('stats').replaceChildren(...fields.map(([key, value]) => {
      const box = html('div');
      box.append(html('dt', key), html('dd', value));
      return box;
    }));
    get('status').textContent = assessment.positioned
      ? 'The curves meet. Drag the outlined outgoing handle or use its angle and length sliders.'
      : assessment.gap.toFixed(1) + ' units separate the curve endpoints.';
  }

  let pointerId = null;
  svg.addEventListener('pointerdown', event => {
    if (!event.target.classList.contains('handle')) return;
    pointerId = event.pointerId;
    svg.setPointerCapture(pointerId);
  });
  svg.addEventListener('pointermove', event => {
    if (event.pointerId !== pointerId) return;
    const transform = svg.getScreenCTM();
    if (!transform) return;
    const local = new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse());
    const dx = (local.x - origin[0]) / units - get('gap').valueAsNumber;
    const dy = (origin[1] - local.y) / units;
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
    get('angle').value = Math.round(clamp(Math.atan2(dy, dx) * 180 / Math.PI, -75, 75));
    get('length').value = clamp(Math.hypot(dx, dy), .3, 2.6).toFixed(1);
    get('preset').value = 'custom';
    render();
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    svg.addEventListener(name, () => { pointerId = null; });
  }
  const load = () => {
    const values = presets[get('preset').value];
    if (values) ids.forEach((id, index) => { get(id).value = values[index]; });
    render();
  };
  get('preset').addEventListener('change', load);
  get('show-tangents').addEventListener('change', render);
  ids.forEach(id => get(id).addEventListener('input', () => {
    get('preset').value = 'custom';
    render();
  }));
  load();
  document.documentElement.dataset.ready = 'true';
}

// Evaluate independent settings without repeatedly moving the live controls.
export function scenarioValue(x, v) {
  return inspectJoin(...curves(v.angle,x,v.turn,v.gap)).right.curvature;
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
  const control = document.getElementById('length');
  const host = document.createElement('section');
  host.id = 'scenario-panel';
  host.setAttribute('aria-label', 'Signed outgoing curvature by Outgoing handle length');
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
    <article><h2>Signed outgoing curvature</h2><p>Short handles can sharply increase curvature even when the tangent direction stays fixed.</p>
      <output aria-live="polite"></output><div></div>
      <small>Select a row to update the diagram. Bars start at zero. A dash marks an unavailable result.</small>
    </article>`;
  const list = root.querySelector('div');
  const status = root.querySelector('output');
  const format = value => Number.isFinite(value) ? String(Number(value.toPrecision(5))) : '—';
  function refresh() {
    const inputs = [...main.querySelectorAll('input[id],select[id]')];
    if (control.disabled || inputs.some(input => !input.disabled && (!input.validity.valid || (input.type === 'number' && !Number.isFinite(input.valueAsNumber))))) {
      status.textContent = control.disabled ? 'Enable Outgoing handle length to compare settings.' : 'Check the input values above.';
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
    const landmarks = [1.5];
    for (const x of landmarks) {
      if (x >= low && x <= high && !samples.some(y => Math.abs(x-y)<1e-9)) samples.push(x);
    }
    samples.sort((a,b) => a-b);
    const results = samples.map(calculate);
    const valid = results.filter(Number.isFinite);
    const min = Math.min(0,...valid), max = Math.max(0,...valid);
    const scale = 100 / (max-min || 1);
    const zero = -min * scale;
    status.textContent = 'Outgoing handle length · ' + format(current) + ' → ' + format(calculate(current));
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
      row.setAttribute('aria-label','Outgoing handle length ' + format(x) + ', Signed outgoing curvature ' + format(y));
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
