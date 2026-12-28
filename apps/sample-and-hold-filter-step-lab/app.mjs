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

function nearInteger(value) {
  return Math.abs(value - Math.round(value)) <= 4 * Number.EPSILON * Math.max(1, Math.abs(value));
}

export function squareLevel(time, period, duty = .5) {
  const cycles = time / period;
  if (nearInteger(cycles)) return 1;
  const phase = cycles - Math.floor(cycles);
  const tolerance = 4 * Number.EPSILON * Math.max(1, Math.abs(cycles));
  return phase < duty - tolerance ? 1 : 0;
}

export function settlingTime(timeConstant, fraction = .95) {
  return -timeConstant * Math.log1p(-fraction);
}

export function filterValue(input, start, elapsed, timeConstant) {
  return start + (input - start) * -Math.expm1(-elapsed / timeConstant);
}

export function responseSteps(period, interval, timeConstant, duration = 3, duty = .5) {
  const ratio = duration / interval;
  const count = Math.max(1, nearInteger(ratio) ? Math.round(ratio) : Math.ceil(ratio));
  if (![period, interval, timeConstant, duration].every(value => Number.isFinite(value) && value > 0) ||
      count > 10000 || !(duty > 0 && duty < 1)) throw new RangeError('Use positive times, at most 10,000 samples, and a duty cycle between 0 and 1.');
  let value = 0;
  return Array.from({ length: count }, (_, index) => {
    const time = interval * index;
    const end = index === count - 1 ? duration : interval * (index + 1);
    const input = squareLevel(time, period, duty);
    const initial = value;
    value = filterValue(input, initial, end - time, timeConstant);
    return { time, end, input, initial, final: value };
  });
}

if (typeof document !== 'undefined') {
  const plot = element('plot');
  const ids = ['period', 'interval', 'time'];
  const duration = 3;
  const milliseconds = time => Math.round(time * 1000) + ' ms';
  const x = time => 61 + time / duration * 496;
  const y = value => 281 - 199 * value;

  function path(points, color, width, dash, className) {
    return svg(plot, 'polyline', {
      points: points.map(([time, value]) => x(time) + ',' + y(value)).join(' '),
      fill: 'none', stroke: color, 'stroke-width': width, 'stroke-dasharray': dash,
      'stroke-linejoin': 'round', 'stroke-linecap': 'round', class: className,
    });
  }

  function legend(label, offset, color, dash) {
    svg(plot, 'line', { x1: offset, x2: offset + 22, y1: 32, y2: 32,
      stroke: color, 'stroke-width': 3, 'stroke-dasharray': dash });
    svg(plot, 'text', { x: offset + 29, y: 37, 'font-size': 14 }, label);
  }

  function update() {
    const [period, interval, timeConstant] = ids.map(id => {
      const value = element(id).valueAsNumber;
      element(id + '-value').value = milliseconds(value);
      return value;
    });
    const duty = element('duty').valueAsNumber / 100;
    element('duty-value').value = Math.round(duty * 100) + '%';
    const steps = responseSteps(period, interval, timeConstant, duration, duty);
    const showSource = element('source').checked;
    const showSamples = element('samples').checked;
    plot.replaceChildren();
    legend('Input', 62, 'var(--muted)', '4 4');
    legend('Sampled hold', 199, 'var(--warm)', '8 4');
    legend('Filtered output', 374, 'var(--accent)', 'none');
    for (const value of [0, .25, .5, .75, 1]) {
      svg(plot, 'line', { x1: x(0), x2: x(duration), y1: y(value), y2: y(value), class: 'grid' });
      svg(plot, 'text', { x: 50, y: y(value) + 5, 'text-anchor': 'end', 'font-size': 14, class: 'muted' }, value);
    }
    for (let second = 0; second <= duration; second += .5) {
      const position = x(second);
      svg(plot, 'line', { x1: position, x2: position, y1: y(0), y2: y(1), class: 'grid' });
      svg(plot, 'text', { x: position, y: 307, 'text-anchor': 'middle', 'font-size': 14, class: 'muted' }, second);
    }
    svg(plot, 'text', { x: 309, y: 337, 'text-anchor': 'middle', 'font-size': 15 }, 'Time (s)');
    if (showSource) {
      const source = Array.from({ length: Math.ceil(duration / period) }, (_, index) => {
        const start = index * period;
        const fall = Math.min(start + period * duty, duration);
        const end = Math.min((index + 1) * period, duration);
        return fall < end ? [[start, 1], [fall, 1], [fall, 0], [end, 0]] : [[start, 1], [end, 1]];
      });
      path(source.flat(), 'var(--muted)', 2, '4 4', 'input-curve');
    }
    if (showSamples) {
      path(steps.flatMap(step => [[step.time, step.input], [step.end, step.input]]),
        'var(--warm)', 2, '8 4', 'hold-curve');
      for (const step of steps) svg(plot, 'circle', {
        cx: x(step.time), cy: y(step.input), r: 3, fill: 'var(--warm)', class: 'sample',
      });
    }
    const continuous = steps.flatMap(step => Array.from({ length: 13 }, (_, index) => {
      const elapsed = (step.end - step.time) * index / 12;
      return [step.time + elapsed, filterValue(step.input, step.initial, elapsed, timeConstant)];
    }));
    path(continuous, 'var(--accent)', 3, 'none', 'filter-curve');
    const settle = settlingTime(timeConstant);
    stats([['Samples shown', String(steps.length)], ['Sample rate', (1 / interval).toFixed(1) + ' Hz'],
      ['Time to 95%', milliseconds(settle)]]);
    const shorterInterval = period * Math.min(duty, 1 - duty);
    element('status').textContent = settle > shorterInterval ?
      'The shorter input interval (' + milliseconds(shorterInterval) + ') is below the time to reach 95% of an isolated step.' :
      'Both input intervals are long enough for the response to reach 95% of an isolated step.';
  }

  connect(update, [...ids, 'duty', 'source', 'samples']);
  update();
  ready();
}

// Evaluate independent settings without repeatedly moving the live controls.
export function scenarioValue(x, v) {
  return settlingTime(x);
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
  const control = document.getElementById('time');
  const host = document.createElement('section');
  host.id = 'scenario-panel';
  host.setAttribute('aria-label', 'Time to reach 95% of a held step (s) by Time constant (s)');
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
    <article><h2>Time to reach 95% of a held step (s)</h2><p>For a sustained step the settling time scales with the time constant. Compare it with the sample interval.</p>
      <output aria-live="polite"></output><div></div>
      <small>Select a row to update the diagram. Bars start at zero. A dash marks an unavailable result.</small>
    </article>`;
  const list = root.querySelector('div');
  const status = root.querySelector('output');
  const format = value => Number.isFinite(value) ? String(Number(value.toPrecision(5))) : '—';
  function refresh() {
    const inputs = [...main.querySelectorAll('input[id],select[id]')];
    if (control.disabled || inputs.some(input => !input.disabled && (!input.validity.valid || (input.type === 'number' && !Number.isFinite(input.valueAsNumber))))) {
      status.textContent = control.disabled ? 'Enable Time constant (s) to compare settings.' : 'Check the input values above.';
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
    status.textContent = 'Time constant (s) · ' + format(current) + ' → ' + format(calculate(current));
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
      row.setAttribute('aria-label','Time constant (s) ' + format(x) + ', Time to reach 95% of a held step (s) ' + format(y));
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
