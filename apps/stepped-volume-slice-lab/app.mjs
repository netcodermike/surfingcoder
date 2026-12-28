const rules = {
  left: (profile, low) => profile(low),
  middle: (profile, low, high) => profile((low + high) / 2),
  right: (profile, low, high) => profile(high),
  trapezoid: (profile, low, high) => (profile(low) + profile(high)) / 2,
};
const solids = {
  cone: { profile: t => t * t, factor: 1 / 3 },
  sphere: { profile: t => 4 * t * (1 - t), factor: 2 / 3 },
  paraboloid: { profile: t => t, factor: .5 },
};

export function volumeSlices(shape, radius, height, count, rule) {
  if (!Object.hasOwn(solids, shape) || !Object.hasOwn(rules, rule) ||
      !Number.isFinite(radius) || radius < 1 || radius > 30 ||
      (shape !== 'sphere' && (!Number.isFinite(height) || height < 1 || height > 60)) ||
      !Number.isInteger(count) || count < 2 || count > 30) throw new RangeError('Choose valid dimensions, a slice count, and a sample rule.');
  const usedHeight = shape === 'sphere' ? 2 * radius : height;
  const { profile, factor } = solids[shape];
  const thickness = usedHeight / count;
  const slices = Array.from({ length: count }, (_, index) => {
    const bottom = index / count;
    const top = (index + 1) / count;
    return { bottom, top, radius: radius * Math.sqrt(rules[rule](profile, bottom, top)) };
  });
  const estimate = Math.PI * thickness * slices.reduce((sum, item) => sum + item.radius ** 2, 0);
  const exact = Math.PI * radius ** 2 * usedHeight * factor;
  function radiusAt(fraction) {
    if (!Number.isFinite(fraction) || fraction < 0 || fraction > 1) throw new RangeError('Choose a profile position from 0 to 1.');
    return radius * Math.sqrt(profile(fraction));
  }
  return { height: usedHeight, estimate, exact, difference: estimate - exact, slices, radiusAt };
}

if (typeof document !== 'undefined') {
  const get = id => document.getElementById(id);
  const plot = get('plot');
  const namespace = 'http://www.w3.org/2000/svg';
  const center = 292;
  const x = ratio => ratio * 142;
  const y = fraction => 300 - fraction * 220;
  const heightField = get('height');
  let freeHeight = heightField.value;
  function svg(tag, attributes, label) {
    const node = document.createElementNS(namespace, tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    if (label !== undefined) node.textContent = label;
    plot.append(node);
    return node;
  }
  function line(x1, y1, x2, y2, additional = {}) {
    svg('line', { x1, y1, x2, y2, stroke: 'var(--line)', ...additional });
  }
  function draw() {
    const shape = get('solid').value;
    const radius = get('radius').valueAsNumber;
    const count = Number(get('slices').value);
    if (shape === 'sphere') {
      if (!heightField.disabled) freeHeight = heightField.value;
      if (Number.isFinite(radius)) heightField.value = 2 * radius;
    } else if (heightField.disabled) {
      heightField.value = freeHeight;
    }
    heightField.disabled = shape === 'sphere';
    get('slice-count').textContent = count;
    plot.replaceChildren();
    const output = get('stats');
    output.replaceChildren();
    let result;
    try {
      result = volumeSlices(shape, radius, heightField.valueAsNumber, count, get('rule').value);
    } catch (error) {
      get('status').textContent = error.message;
      return;
    }
    for (let i = 0; i <= 4; i++) {
      const position = i / 4;
      line(76, y(position), 512, y(position), { 'stroke-dasharray': '3 4' });
      svg('text', { x: 61, y: y(position) + 5, 'text-anchor': 'end', class: 'muted', 'font-size': 15 },
        Number((result.height * position).toFixed(2)));
    }
    line(76, y(0), 76, y(1), { stroke: 'var(--muted)', 'stroke-width': 1.5 });
    for (const item of result.slices) {
      const width = x(item.radius / radius);
      const depth = Math.max(.4, width * .15);
      const top = y(item.top), bottom = y(item.bottom);
      svg('path', { d: 'M ' + (center - width) + ' ' + top + ' V ' + bottom + ' A ' + Math.max(.1, width) + ' ' +
        depth + ' 0 0 0 ' + (center + width) + ' ' + bottom + ' V ' + top + ' Z',
      fill: 'var(--secondary)', 'fill-opacity': .26, stroke: 'var(--secondary)', 'stroke-opacity': .48, class: 'slice' });
      if (width > 1) svg('ellipse', { cx: center, cy: top, rx: width, ry: depth,
        fill: 'var(--panel)', 'fill-opacity': .55, stroke: 'var(--secondary)', 'stroke-opacity': .58 });
    }
    for (const side of [-1, 1]) {
      const points = Array.from({ length: 65 }, (_, i) => {
        const fraction = i / 64;
        return [center + side * x(result.radiusAt(fraction) / radius), y(fraction)].join(',');
      }).join(' ');
      svg('polyline', { points, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2.2 });
    }
    svg('text', { x: 101, y: 42, class: 'accent-text', 'font-size': 16 }, 'Exact profile');
    svg('text', { x: 351, y: 42, class: 'secondary-text', 'font-size': 16 }, count + ' circular slices');
    const relative = result.difference / result.exact * 100;
    const roundedPercent = Math.abs(relative) < .005 ? 0 : relative;
    const percent = (roundedPercent > 0 ? '+' : '') + roundedPercent.toFixed(2) + '%';
    const significant = value => Number(value.toFixed(3));
    output.innerHTML = '<div><dt>Slice estimate</dt><dd>' + significant(result.estimate) + '</dd></div><div><dt>Exact volume</dt><dd>' +
      significant(result.exact) + '</dd></div><div><dt>Signed error</dt><dd>' + percent + '</dd></div>';
    get('status').textContent = 'Volumes are in cubic units. The plotted vertical span is ' + result.height + ' units.';
  }
  for (const field of ['solid', 'radius', 'height', 'slices', 'rule']) get(field).addEventListener('input', draw);
  draw();
  document.documentElement.dataset.ready = 'true';
}

// Evaluate independent settings without repeatedly moving the live controls.
export function scenarioValue(x, v) {
  return Math.abs(volumeSlices(v.solid,v.radius,v.height,x,v.rule).difference);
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
  const control = document.getElementById('slices');
  const host = document.createElement('section');
  host.id = 'scenario-panel';
  host.setAttribute('aria-label', 'Absolute volume error (cubic units) by Slice count');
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
    <article><h2>Absolute volume error (cubic units)</h2><p>Change the integration rule and compare the error at the same slice counts.</p>
      <output aria-live="polite"></output><div></div>
      <small>Select a row to update the diagram. Bars start at zero. A dash marks an unavailable result.</small>
    </article>`;
  const list = root.querySelector('div');
  const status = root.querySelector('output');
  const format = value => Number.isFinite(value) ? String(Number(value.toPrecision(5))) : '—';
  function refresh() {
    const inputs = [...main.querySelectorAll('input[id],select[id]')];
    if (control.disabled || inputs.some(input => !input.disabled && (!input.validity.valid || (input.type === 'number' && !Number.isFinite(input.valueAsNumber))))) {
      status.textContent = control.disabled ? 'Enable Slice count to compare settings.' : 'Check the input values above.';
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
    status.textContent = 'Slice count · ' + format(current) + ' → ' + format(calculate(current));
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
      row.setAttribute('aria-label','Slice count ' + format(x) + ', Absolute volume error (cubic units) ' + format(y));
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
