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

export function response(drive, natural, damping) {
  if (![drive, natural, damping].every(Number.isFinite) || drive < 0 || natural <= 0 || damping <= 0) {
    throw RangeError('Use a nonnegative drive frequency and positive natural frequency and damping.');
  }
  const over = drive > natural;
  const ratio = over ? natural / drive : drive / natural;
  const extent = ratio ** 2;
  const stiffness = (over ? extent - 1 : 1 - extent) / 2;
  const friction = damping * ratio;
  return { amplitude: (over ? extent : 1) / 2 / Math.hypot(stiffness, friction),
    phase: Math.atan2(friction, stiffness) * 180 / Math.PI };
}

export function peakFrequency(natural, damping) {
  if (![natural, damping].every(value => Number.isFinite(value) && value > 0)) {
    throw RangeError('Use positive natural frequency and damping.');
  }
  return natural * Math.sqrt(Math.max(0, 1 - 2 * damping ** 2));
}

if (typeof document !== 'undefined') watchControls(() => {
  const natural = get('natural').valueAsNumber;
  const damping = get('damping').valueAsNumber;
  const drive = get('drive').valueAsNumber;
  const atDrive = response(drive, natural, damping);
  const peak = peakFrequency(natural, damping);
  const maxDrive = 150;
  const phaseMode = get('metric').value === 'phase';
  const metric = phaseMode ? 'phase' : 'amplitude';
  const maxValue = phaseMode ? 180 : Math.ceil(response(peak, natural, damping).amplitude * 1.1);
  const chart = plot({ xMin: 0, xMax: maxDrive, yMin: 0, yMax: maxValue,
    xTicks: values(0, maxDrive, 5), yTicks: values(0, maxValue, 4),
    xTitle: 'Drive frequency (Hz)', yTitle: phaseMode ? 'Phase lag (degrees)' : 'Amplitude / static displacement' });
  const samples = values(0, maxDrive, 360).concat([drive, peak]).sort((a, b) => a - b);
  const curve = samples.map(point => [point, response(point, natural, damping)[metric]]);
  const reference = phaseMode ? 90 : 1;
  chart.trace([[0, reference], [maxDrive, reference]], 'quiet dashed');
  chart.trace(curve, 'cyan');
  chart.trace([[drive, 0], [drive, atDrive[metric]]], 'amber dashed');
  chart.dot(drive, atDrive[metric], 'amber');
  if (phaseMode) chart.dot(natural, 90, 'violet');
  else if (peak > 0) chart.dot(peak, response(peak, natural, damping).amplitude, 'violet');
  get('metric-legend').textContent = phaseMode ? 'Phase lag' : 'Displacement';
  get('peak-legend').textContent = phaseMode ? 'Natural frequency' : 'Peak';
  get('reference-legend').textContent = phaseMode ? '90° lag' : 'Static response';
  get('natural-value').value = natural + ' Hz';
  get('damping-value').value = damping.toFixed(2);
  get('drive-value').value = drive + ' Hz';
  writeStats([['Amplification', atDrive.amplitude.toFixed(3) + '×'], ['Phase lag', atDrive.phase.toFixed(1) + '°'],
    ['Peak frequency', peak ? peak.toFixed(2) + ' Hz' : '0 Hz']]);
  get('reading').textContent = phaseMode ? 'The natural frequency crosses the 90° phase-lag line.' : peak > 0
    ? 'The violet point marks peak displacement. The amber point tracks your drive frequency.'
    : 'At this damping ratio the largest displacement occurs at zero frequency.';
});

// Evaluate independent settings without repeatedly moving the live controls.
export function scenarioValue(x, v) {
  return response(x, v.natural, v.damping).amplitude;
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
  const control = document.getElementById('drive');
  const host = document.createElement('section');
  host.id = 'scenario-panel';
  host.setAttribute('aria-label', 'Amplitude relative to static displacement by Drive frequency (Hz)');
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
    <article><h2>Amplitude relative to static displacement</h2><p>Look for the largest sampled response. The resonance peak can fall between samples.</p>
      <output aria-live="polite"></output><div></div>
      <small>Select a row to update the diagram. Bars start at zero. A dash marks an unavailable result.</small>
    </article>`;
  const list = root.querySelector('div');
  const status = root.querySelector('output');
  const format = value => Number.isFinite(value) ? String(Number(value.toPrecision(5))) : '—';
  function refresh() {
    const inputs = [...main.querySelectorAll('input[id],select[id]')];
    if (control.disabled || inputs.some(input => !input.disabled && (!input.validity.valid || (input.type === 'number' && !Number.isFinite(input.valueAsNumber))))) {
      status.textContent = control.disabled ? 'Enable Drive frequency (Hz) to compare settings.' : 'Check the input values above.';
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
    const landmarks = [Math.round(peakFrequency(settings.natural,settings.damping))];
    for (const x of landmarks) {
      if (x >= low && x <= high && !samples.some(y => Math.abs(x-y)<1e-9)) samples.push(x);
    }
    samples.sort((a,b) => a-b);
    const results = samples.map(calculate);
    const valid = results.filter(Number.isFinite);
    const min = Math.min(0,...valid), max = Math.max(0,...valid);
    const scale = 100 / (max-min || 1);
    const zero = -min * scale;
    status.textContent = 'Drive frequency (Hz) · ' + format(current) + ' → ' + format(calculate(current));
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
      row.setAttribute('aria-label','Drive frequency (Hz) ' + format(x) + ', Amplitude relative to static displacement ' + format(y));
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
