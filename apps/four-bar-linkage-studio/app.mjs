const svgNamespace = 'http://www.w3.org/2000/svg';
const get = id => document.getElementById(id);

function element(name, attributes, text) {
  const node = document.createElementNS(svgNamespace, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  if (text !== undefined) node.textContent = text;
  return node;
}

function plot({ xMin, xMax, yMin, yMax, xTicks, yTicks, xTitle, yTitle }) {
  const svg = get('plot'), left = 59, right = 658, top = 36, bottom = 282;
  const x = value => left + (right - left) * (value - xMin) / (xMax - xMin);
  const y = value => bottom - (bottom - top) * (value - yMin) / (yMax - yMin);
  const drawLine = (x1, y1, x2, y2, className) =>
    element('line', { x1, y1, x2, y2, class: className });
  const label = (xx, yy, value, anchor = 'middle') =>
    element('text', { x: xx, y: yy, 'text-anchor': anchor, class: 'tick' }, value);
  const format = value => new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(value);
  const defs = element('defs', {});
  const clip = element('clipPath', { id: 'plot-window' });
  clip.append(element('rect', { x: left, y: top, width: right - left, height: bottom - top }));
  defs.append(clip);
  svg.replaceChildren(defs, element('rect', { x: left, y: top, width: right - left, height: bottom - top, class: 'box' }));
  for (const tick of xTicks) {
    svg.append(drawLine(x(tick), top, x(tick), bottom, 'grid'), label(x(tick), bottom + 23, format(tick)));
  }
  for (const tick of yTicks) {
    svg.append(drawLine(left, y(tick), right, y(tick), 'grid'), label(left - 9, y(tick) + 4, format(tick), 'end'));
  }
  svg.append(label(left, top - 14, yTitle, 'start'), label((left + right) / 2, 332, xTitle));
  const layers = element('g', { 'clip-path': 'url(#plot-window)' });
  svg.append(layers);
  return {
    trace(points, className) {
      const data = points.map(([xx, yy], i) => (i ? 'L' : 'M') + x(xx).toFixed(3) + ',' + y(yy).toFixed(3)).join(' ');
      layers.append(element('path', { d: data, class: className }));
    },
    dot(xx, yy, className) {
      layers.append(element('circle', { cx: x(xx), cy: y(yy), r: 4.5, class: className }));
    },
    label(xx, yy, value, className = 'tick', anchor = 'middle') {
      layers.append(element('text', { x: x(xx), y: y(yy), class: className, 'text-anchor': anchor }, value));
    },
  };
}

function values(from, to, steps) {
  return Array.from({ length: steps + 1 }, (_, index) => from + (to - from) * index / steps);
}

function writeStats(items) {
  get('stats').replaceChildren(...items.map(([label, value]) => {
    const item = document.createElement('div');
    const term = document.createElement('dt');
    const content = document.createElement('dd');
    term.textContent = label;
    content.textContent = value;
    item.append(term, content);
    return item;
  }));
}

function watchControls(draw) {
  const form = get('experiment-options');
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('input', draw);
  draw();
  document.documentElement.dataset.ready = 'true';
}

export function fourBar(ground, crank, coupler, rocker, angle, branch = 1) {
  if (![ground, crank, coupler, rocker].every(length => Number.isFinite(length) && length > 0) ||
      !Number.isFinite(angle) || ![-1, 1].includes(branch)) throw RangeError('Use positive link lengths and a known assembly mode.');
  const scale = Math.max(ground, crank, coupler, rocker);
  const [g, c, u, r] = [ground, crank, coupler, rocker].map(length => length / scale);
  const radians = (angle % 360) * Math.PI / 180;
  const pinX = c * Math.cos(radians), pinY = c * Math.sin(radians);
  const crankPin = [pinX * scale, pinY * scale];
  const dx = g - pinX, dy = -pinY;
  const span = Math.hypot(dx, dy);
  const precision = 16 * Number.EPSILON;
  if (span <= precision) return { crankPin, joint: null, state: 'Coincident pivot' };
  if (span > u + r + precision || span < Math.abs(u - r) - precision) {
    return { crankPin, joint: null, state: 'Out of reach' };
  }
  const along = ((u - r) * (u + r) / span + span) / 2;
  const distanceToTangent = Math.min(u + r - span, span - Math.abs(u - r));
  const across = distanceToTangent <= precision ? 0 : Math.sqrt(Math.max(0, (u - along) * (u + along))) * branch;
  const joint = [
    (pinX + along * (dx / span) - across * (dy / span)) * scale,
    (pinY + along * (dy / span) + across * (dx / span)) * scale,
  ];
  return { crankPin, joint, state: Math.abs(across) <= precision ? 'Toggle position' : 'Assembled' };
}

export function rockerPath(lengths, branch) {
  const paths = [];
  let points = [];
  for (let angle = 0; angle <= 360; angle++) {
    const { joint } = fourBar(...lengths, angle, branch);
    if (joint) points.push(joint);
    else if (points.length) { paths.push(points); points = []; }
  }
  if (points.length) paths.push(points);
  return paths;
}

if (typeof document !== 'undefined') {
  const svg = get('plot');
  const angleInput = get('angle');
  let bounds;
  function draw() {
    const lengths = ['ground', 'crank', 'coupler', 'rocker'].map(id => get(id).valueAsNumber);
    const [ground, crank, , rocker] = lengths;
    const angle = angleInput.valueAsNumber;
    const branch = Number(get('assembly').value);
    const { crankPin, joint, state } = fourBar(...lengths, angle, branch);
    const maxRise = Math.max(crank, rocker) * 1.19;
    const requiredWidth = Math.max(ground + 2 * maxRise, maxRise * 2 * 599 / 246);
    const xMin = ground / 2 - requiredWidth / 2, xMax = ground / 2 + requiredWidth / 2;
    const yMax = requiredWidth * 246 / 1198;
    bounds = { xMin, xMax, yMax };
    const chart = plot({ xMin, xMax, yMin: -yMax, yMax,
      xTicks: values(Math.ceil(xMin), Math.floor(xMax), Math.floor(xMax) - Math.ceil(xMin)).filter(number => number % 2 === 0),
      yTicks: [0], xTitle: 'Horizontal position (units)', yTitle: 'Linkage plane' });
    chart.trace(values(0, 360, 96).map(degree => {
      const a = degree * Math.PI / 180;
      return [crank * Math.cos(a), crank * Math.sin(a)];
    }), 'quiet dashed');
    if (get('rocker-path').checked) {
      for (const points of rockerPath(lengths, branch)) chart.trace(points, 'amber dashed rocker-path');
    }
    chart.trace([[0, 0], [ground, 0]], 'quiet dashed');
    chart.trace([[0, 0], crankPin], 'violet');
    chart.dot(0, 0, 'paper');
    chart.dot(ground, 0, 'paper');
    chart.dot(...crankPin, 'violet');
    if (joint) {
      chart.trace([crankPin, joint], 'cyan');
      chart.trace([joint, [ground, 0]], 'amber');
      chart.dot(...joint, 'cyan');
    }
    for (const [index, id] of ['ground', 'crank', 'coupler', 'rocker'].entries()) {
      get(id + '-value').value = lengths[index].toFixed(1);
    }
    get('angle-value').value = angle + '°';
    writeStats([['Crank angle', angle + '°'], ['Assembly', state],
      ['Rocker angle', joint ? Math.round(Math.atan2(joint[1], joint[0] - ground) * 180 / Math.PI) + '°' : '—']]);
    get('reading').textContent = joint ? 'Drag on the plot to turn the crank, or use its angle slider.'
      : 'There is no unique assembled rocker at this crank angle. Turn the crank or adjust link lengths.';
  }
  function move(event) {
    const matrix = svg.getScreenCTM();
    if (!matrix || !bounds) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const x = bounds.xMin + (point.x - 59) * (bounds.xMax - bounds.xMin) / 599;
    const y = bounds.yMax * (1 - 2 * (point.y - 36) / 246);
    if (Math.hypot(x, y) < 0.05) return;
    angleInput.value = (Math.round(Math.atan2(y, x) * 180 / Math.PI) + 360) % 360;
    draw();
  }
  svg.classList.add('draggable');
  svg.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    svg.setPointerCapture(event.pointerId);
    move(event);
  });
  svg.addEventListener('pointermove', event => {
    if (svg.hasPointerCapture(event.pointerId)) move(event);
  });
  watchControls(draw);
}

// Evaluate independent settings without repeatedly moving the live controls.
export function scenarioValue(x, v) {
  const {joint} = fourBar(v.ground, v.crank, v.coupler, v.rocker, x, Number(v.assembly));
  return joint ? Math.atan2(joint[1], joint[0]-v.ground)*180/Math.PI : null;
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
  const control = document.getElementById('angle');
  const host = document.createElement('section');
  host.id = 'scenario-panel';
  host.setAttribute('aria-label', 'Rocker angle (°) by Crank angle (°)');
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
    <article><h2>Rocker angle (°)</h2><p>Gaps mark configurations with no unique assembly. Switch branches to compare motions.</p>
      <output aria-live="polite"></output><div></div>
      <small>Select a row to update the diagram. Bars start at zero. A dash marks an unavailable result.</small>
    </article>`;
  const list = root.querySelector('div');
  const status = root.querySelector('output');
  const format = value => Number.isFinite(value) ? String(Number(value.toPrecision(5))) : '—';
  function refresh() {
    const inputs = [...main.querySelectorAll('input[id],select[id]')];
    if (control.disabled || inputs.some(input => !input.disabled && (!input.validity.valid || (input.type === 'number' && !Number.isFinite(input.valueAsNumber))))) {
      status.textContent = control.disabled ? 'Enable Crank angle (°) to compare settings.' : 'Check the input values above.';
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
    status.textContent = 'Crank angle (°) · ' + format(current) + ' → ' + format(calculate(current));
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
      row.setAttribute('aria-label','Crank angle (°) ' + format(x) + ', Rocker angle (°) ' + format(y));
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
