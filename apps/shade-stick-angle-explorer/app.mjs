const radians = angle => angle * Math.PI / 180;

export function measureShadow(height, degrees) {
  if (!Number.isFinite(height) || height < .3 || height > 5 ||
      !Number.isFinite(degrees) || degrees < 6 || degrees > 84) {
    throw new RangeError('Use heights of 0.3–5 m and elevations of 6–84°.');
  }
  const angle = radians(degrees);
  const length = height / Math.tan(angle);
  return { height, degrees, length, ray: Math.hypot(height, length) };
}

export const examples = { mid: [2, 37], low: [2, 15], high: [2, 70] };

export function elevationFromShadow(height, shadow) {
  if (!Number.isFinite(height) || height < .3 || height > 5 || !Number.isFinite(shadow) || shadow <= 0) {
    throw new RangeError('Enter a positive measured shadow and a stick height of 0.3–5 m.');
  }
  return Math.atan2(height, shadow) * 180 / Math.PI;
}

if (typeof document !== 'undefined') {
  const get = id => document.getElementById(id);
  const svg = get('plot');
  const meters = value => value.toFixed(2) + ' m';
  function draw(tag, attributes, content) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    if (content !== undefined) node.textContent = content;
    svg.append(node);
    return node;
  }
  const line = (x1, y1, x2, y2, attributes = {}) => draw('line', { x1, y1, x2, y2, ...attributes });
  const label = (x, y, value, attributes = {}) => draw('text', { x, y, 'font-size': 16, ...attributes }, value);

  function render() {
    const result = measureShadow(get('height').valueAsNumber, get('angle').valueAsNumber);
    get('height-value').textContent = meters(result.height);
    get('angle-value').textContent = result.degrees + '°';
    const scale = Math.min(413 / result.length, 196 / result.height);
    const left = 98;
    const ground = 255;
    const upper = ground - scale * result.height;
    const tip = left + scale * result.length;
    const rawStep = 430 / (5 * scale);
    const exponent = 10 ** Math.floor(Math.log10(rawStep));
    const step = [1, 2, 2.5, 5, 10].map(value => value * exponent).find(value => value >= rawStep);
    svg.replaceChildren();
    for (let meter = 0; left + meter * scale <= 545; meter += step) {
      const x = left + meter * scale;
      line(x, 55, x, ground, { class: 'grid' });
      label(x, 282, String(Number(meter.toPrecision(4))), { class: 'muted', 'text-anchor': 'middle', 'font-size': 13 });
    }
    line(40, ground, 558, ground, { class: 'axis' });
    label(555, 282, 'm', { class: 'muted', 'text-anchor': 'end', 'font-size': 13 });
    draw('polygon', { points: left + ',' + ground + ' ' + left + ',' + upper + ' ' + tip + ',' + ground,
      fill: 'var(--warm)', 'fill-opacity': .13 });
    line(left, ground, tip, ground, { stroke: 'var(--secondary)', 'stroke-width': 7, 'stroke-linecap': 'round' });
    line(left, ground, left, upper, { stroke: 'var(--secondary)', 'stroke-width': 5, 'stroke-linecap': 'round' });
    line(left, upper, tip, ground, { stroke: 'var(--accent)', 'stroke-width': 3.5, 'stroke-linecap': 'round', class: 'ray' });
    draw('circle', { cx: left, cy: upper, r: 5.5, fill: 'var(--secondary)' });
    draw('circle', { cx: tip, cy: ground, r: 5.5, fill: 'var(--accent)' });
    const corner = Math.min(12, (tip - left) * .28, (ground - upper) * .3);
    draw('polyline', { points: left + ',' + (ground - corner) + ' ' + (left + corner) + ',' +
      (ground - corner) + ' ' + (left + corner) + ',' + ground, fill: 'none',
    stroke: 'var(--muted)', 'stroke-width': 1 });
    const radius = Math.min(42, (tip - left) * .67);
    const angle = radians(result.degrees);
    const arcX = tip - radius * Math.cos(angle);
    const arcY = ground - radius * Math.sin(angle);
    draw('path', { d: 'M ' + (tip - radius) + ' ' + ground + ' A ' + radius + ' ' + radius +
      ' 0 0 1 ' + arcX + ' ' + arcY, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2 });
    label(tip - (radius + 12) * Math.cos(angle / 2), ground - (radius + 12) * Math.sin(angle / 2),
      result.degrees + '°', { class: 'accent-text angle-label', 'font-weight': 750, 'text-anchor': 'end' });
    label(left - 10, (upper + ground) / 2 + 5, meters(result.height),
      { class: 'secondary-text', 'text-anchor': 'end' });
    line(left, 313, tip, 313, { stroke: 'var(--secondary)', 'stroke-width': 1.5 });
    for (const x of [left, tip]) line(x, 308, x, 318, { stroke: 'var(--secondary)', 'stroke-width': 1.5 });
    label((left + tip) / 2, 339, 'Shadow · ' + meters(result.length),
      { class: 'secondary-text', 'text-anchor': 'middle' });
    const measurements = [['Stick', meters(result.height)], ['Shadow', meters(result.length)],
      ['Light ray segment', meters(result.ray)], ['Elevation', result.degrees + '°']];
    get('stats').replaceChildren(...measurements.map(([key, value]) => {
      const box = document.createElement('div');
      const title = document.createElement('dt');
      const detail = document.createElement('dd');
      title.textContent = key;
      detail.textContent = value;
      box.append(title, detail);
      return box;
    }));
    get('status').textContent = meters(result.height) + ' ÷ tan(' + result.degrees + '°) ≈ ' + meters(result.length);
  }
  const load = () => {
    const values = examples[get('preset').value];
    if (values) {
      get('height').value = values[0];
      get('angle').value = values[1];
    }
    render();
  };
  get('preset').addEventListener('change', load);
  get('measurement-form').addEventListener('submit', event => {
    event.preventDefault();
    const note = get('measurement-note');
    try {
      const angle = elevationFromShadow(get('height').valueAsNumber, get('measured-shadow').valueAsNumber);
      if (angle < 6 || angle > 84) {
        note.textContent = 'Estimated elevation ' + angle.toFixed(1) + '°. The plot spans 6°–84°.';
        return;
      }
      get('angle').value = angle.toFixed(1);
      get('preset').value = 'custom';
      render();
      note.textContent = 'Estimated elevation ' + angle.toFixed(1) + '° from the measured shadow.';
    } catch (error) {
      note.textContent = error.message;
    }
  });
  for (const id of ['height', 'angle']) get(id).addEventListener('input', () => {
    get('preset').value = 'custom';
    render();
  });
  load();
  document.documentElement.dataset.ready = 'true';
}

// Evaluate independent settings without repeatedly moving the live controls.
export function scenarioValue(x, v) {
  return measureShadow(v.height, x).length;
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
  host.setAttribute('aria-label', 'Shadow length (m) by Sun elevation (°)');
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
    <article><h2>Shadow length (m)</h2><p>Compare low and high sun. Shallow angles produce much longer shadows.</p>
      <output aria-live="polite"></output><div></div>
      <small>Select a row to update the diagram. Bars start at zero. A dash marks an unavailable result.</small>
    </article>`;
  const list = root.querySelector('div');
  const status = root.querySelector('output');
  const format = value => Number.isFinite(value) ? String(Number(value.toPrecision(5))) : '—';
  function refresh() {
    const inputs = [...main.querySelectorAll('input[id],select[id]')];
    if (control.disabled || inputs.some(input => !input.disabled && (!input.validity.valid || (input.type === 'number' && !Number.isFinite(input.valueAsNumber))))) {
      status.textContent = control.disabled ? 'Enable Sun elevation (°) to compare settings.' : 'Check the input values above.';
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
    status.textContent = 'Sun elevation (°) · ' + format(current) + ' → ' + format(calculate(current));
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
      row.setAttribute('aria-label','Sun elevation (°) ' + format(x) + ', Shadow length (m) ' + format(y));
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
