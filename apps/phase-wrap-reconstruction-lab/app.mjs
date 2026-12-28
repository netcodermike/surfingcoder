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

export function wrapDegrees(angle) {
  const remainder = angle % 360;
  if (remainder >= 180) return remainder - 360;
  if (remainder < -180) return remainder + 360;
  return remainder === 0 ? 0 : remainder;
}

export function equivalentSlope(slope, spacing, turns) {
  return (wrapDegrees(slope * spacing) + turns * 360) / spacing;
}

export function unwrapDegrees(samples) {
  if (!samples.every(Number.isFinite)) throw new RangeError('Provide finite phase angles.');
  const result = [];
  for (const [index, sample] of samples.entries()) {
    const wrapped = wrapDegrees(sample);
    result.push(index === 0 ? wrapped : result[index - 1] + wrapDegrees(wrapped - wrapDegrees(samples[index - 1])));
  }
  return result;
}

export function sampleRamp(slope, spacing, count = 9) {
  if (!Number.isFinite(slope) || !Number.isFinite(spacing) || spacing <= 0 ||
      !Number.isInteger(count) || count < 2 || count > 2000 || !Number.isFinite(slope * spacing * count)) {
    throw new RangeError('Provide a finite slope, positive spacing, and two to 2,000 samples.');
  }
  const samples = Array.from({ length: count }, (_, index) => {
    const position = index * spacing;
    return { position, original: slope * position, wrapped: wrapDegrees(slope * position) };
  });
  const reconstructed = unwrapDegrees(samples.map(sample => sample.wrapped));
  return samples.map((sample, index) => ({ ...sample, estimate: reconstructed[index] }));
}

if (typeof document !== 'undefined') {
  const plot = element('plot');
  const degrees = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
  const ids = ['slope', 'spacing'];
  const x = (index, total) => 74 + index * 481 / (total - 1);
  const wrapY = phase => 282 - phase * 34 / 180;

  function line(x1, y1, x2, y2, properties) {
    svg(plot, 'line', { x1, y1, x2, y2, ...properties });
  }

  function update() {
    const [slope, spacing] = ids.map(id => element(id).valueAsNumber);
    const actualStep = slope * spacing;
    const step = wrapDegrees(actualStep);
    const showOriginal = element('original').checked;
    const points = sampleRamp(slope, spacing);
    const turns = Number(element('alias-turns').value);
    const alias = equivalentSlope(slope, spacing, turns);
    element('alias-value').value = turns ? degrees.format(alias) + '°/unit' : '';
    const bounds = points.flatMap(point => [showOriginal ? point.original : 0, point.estimate,
      turns ? alias * point.position : 0]);
    const peak = Math.max(180, ...bounds.map(Math.abs));
    const limit = Math.ceil(peak / 180) * 180;
    const y = phase => 129 - phase / limit * 74;
    const position = index => x(index, points.length);
    const maximum = position(points.length - 1);
    element('slope-value').value = degrees.format(slope) + '°/unit';
    element('spacing-value').value = spacing + ' units';

    plot.replaceChildren();
    const legend = (label, start, color, dash) => {
      line(start, 28, start + 25, 28, { stroke: color, 'stroke-width': 3, 'stroke-dasharray': dash });
      svg(plot, 'text', { x: start + 33, y: 33, 'font-size': 15 }, label);
    };
    if (showOriginal) legend('Original phase', 74, 'var(--secondary)', '6 4');
    legend('Unwrapped estimate', showOriginal ? 286 : 74, 'var(--accent)', 'none');
    if (turns) legend('Alias', 490, 'var(--warm)', '3 5');
    for (const phase of [-limit, 0, limit]) {
      line(position(0), y(phase), maximum, y(phase), { class: phase === 0 ? 'axis' : 'grid' });
      svg(plot, 'text', { x: 65, y: y(phase) + 5, 'text-anchor': 'end', 'font-size': 14, class: 'muted' }, degrees.format(phase) + '°');
    }
    svg(plot, 'text', { x: 74, y: 229, 'font-size': 15, class: 'warm-text' }, 'Samples received, wrapped');
    for (const phase of [-180, 0, 180]) {
      line(position(0), wrapY(phase), maximum, wrapY(phase), { class: 'grid' });
      svg(plot, 'text', { x: 65, y: wrapY(phase) + 5, 'text-anchor': 'end', 'font-size': 14, class: 'muted' }, phase + '°');
    }
    for (const [index, point] of points.entries()) {
      const px = position(index);
      line(px, 55, px, 203, { class: 'grid' });
      line(px, 248, px, 316, { class: 'grid' });
      const dot = svg(plot, 'circle', { cx: px, cy: wrapY(point.wrapped), r: 5, fill: 'var(--warm)', class: 'wrapped-sample' });
      svg(dot, 'title', {}, `${degrees.format(point.wrapped)}° at ${degrees.format(point.position)} units`);
      if (index % 2 === 0) svg(plot, 'text', { x: px, y: 335, 'text-anchor': 'middle', 'font-size': 14, class: 'muted' }, point.position);
    }
    svg(plot, 'text', { x: 315, y: 353, 'text-anchor': 'middle', 'font-size': 14 }, 'Position (units)');
    const series = (key, color, dash) => svg(plot, 'polyline', {
      points: points.map((point, index) => `${position(index)},${y(point[key])}`).join(' '),
      class: key, fill: 'none', stroke: color, 'stroke-width': 3, 'stroke-dasharray': dash,
    });
    series('estimate', 'var(--accent)', 'none');
    if (showOriginal) series('original', 'var(--secondary)', '6 6');
    if (turns) svg(plot, 'polyline', {
      points: points.map((point, index) => `${position(index)},${y(alias * point.position)}`).join(' '),
      class: 'alias-curve', fill: 'none', stroke: 'var(--warm)', 'stroke-width': 3, 'stroke-dasharray': '3 5',
    });
    stats([['True step', degrees.format(actualStep) + '°'], ['Inferred step', degrees.format(step) + '°'],
      ['End error', degrees.format(points.at(-1).estimate - points.at(-1).original) + '°']]);
    element('status').textContent = Math.abs(actualStep) < 180 ? 'The nearest-step estimate recovers the synthetic phase.' :
      'This spacing makes the phase ambiguous. A different phase slope fits the same wrapped observations.';
  }

  connect(update, [...ids, 'original', 'alias-turns']);
  for (const [button, slope, spacing] of [['reliable', 105, 1.25], ['alias', 185, 1.75]]) {
    element(button).addEventListener('click', () => {
      element('slope').value = slope;
      element('spacing').value = spacing;
      update();
    });
  }
  update();
  ready();
}

// Evaluate independent settings without repeatedly moving the live controls.
export function scenarioValue(x, v) {
  return equivalentSlope(v.slope,x,0);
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
  const control = document.getElementById('spacing');
  const host = document.createElement('section');
  host.id = 'scenario-panel';
  host.setAttribute('aria-label', 'Principal reconstructed slope (° per unit) by Sample spacing');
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
    <article><h2>Principal reconstructed slope (° per unit)</h2><p>A sign reversal can indicate aliasing. Shorten the spacing to recover the original slope.</p>
      <output aria-live="polite"></output><div></div>
      <small>Select a row to update the diagram. Bars start at zero. A dash marks an unavailable result.</small>
    </article>`;
  const list = root.querySelector('div');
  const status = root.querySelector('output');
  const format = value => Number.isFinite(value) ? String(Number(value.toPrecision(5))) : '—';
  function refresh() {
    const inputs = [...main.querySelectorAll('input[id],select[id]')];
    if (control.disabled || inputs.some(input => !input.disabled && (!input.validity.valid || (input.type === 'number' && !Number.isFinite(input.valueAsNumber))))) {
      status.textContent = control.disabled ? 'Enable Sample spacing to compare settings.' : 'Check the input values above.';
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
    const landmarks = [1];
    for (const x of landmarks) {
      if (x >= low && x <= high && !samples.some(y => Math.abs(x-y)<1e-9)) samples.push(x);
    }
    samples.sort((a,b) => a-b);
    const results = samples.map(calculate);
    const valid = results.filter(Number.isFinite);
    const min = Math.min(0,...valid), max = Math.max(0,...valid);
    const scale = 100 / (max-min || 1);
    const zero = -min * scale;
    status.textContent = 'Sample spacing · ' + format(current) + ' → ' + format(calculate(current));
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
      row.setAttribute('aria-label','Sample spacing ' + format(x) + ', Principal reconstructed slope (° per unit) ' + format(y));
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
