function gcd(a, b) {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

export function fraction(numerator, denominator) {
  if (!Number.isInteger(numerator) || Math.abs(numerator) > 24 ||
      !Number.isInteger(denominator) || denominator < 1 || denominator > 12) {
    throw new RangeError('Use whole numerators from −24 to 24 and denominators from 1 to 12.');
  }
  const divisor = gcd(numerator, denominator);
  return { numerator, denominator, reduced: [numerator / divisor, denominator / divisor],
    value: numerator / denominator };
}

export function compare(a, b) {
  a = fraction(a?.numerator, a?.denominator);
  b = fraction(b?.numerator, b?.denominator);
  const denominator = a.denominator * b.denominator / gcd(a.denominator, b.denominator);
  const first = a.numerator * (denominator / a.denominator);
  const second = b.numerator * (denominator / b.denominator);
  return { denominator, converted: [first, second], order: Math.sign(first - second) };
}

export function segmentBetween(a, b) {
  const { denominator, converted: [left, right] } = compare(a, b);
  const reduce = (top, bottom) => {
    const common = gcd(top, bottom);
    return [top / common, bottom / common];
  };
  return { gap: reduce(Math.abs(left - right), denominator), midpoint: reduce(left + right, 2 * denominator) };
}

export const examples = { equal: [2, 3, 4, 6], negative: [-3, 4, 1, 2], close: [4, 7, 5, 9] };

if (typeof document !== 'undefined') {
  const ids = ['an', 'ad', 'bn', 'bd'];
  const get = id => document.getElementById(id);
  const svg = get('plot');
  const format = value => String(Number(value.toPrecision(4))).replace(/^-/u, '−');
  const notation = ([top, bottom]) => format(top) + '/' + bottom;
  const colors = ['var(--accent)', 'var(--secondary)'];
  function draw(tag, attributes, content) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    if (content !== undefined) node.textContent = content;
    svg.append(node);
    return node;
  }
  const line = (x1, y1, x2, y2, attributes = {}) => draw('line', { x1, y1, x2, y2, ...attributes });

  function render() {
    svg.replaceChildren();
    get('stats').replaceChildren();
    get('results').textContent = '';
    try {
      const numbers = ids.map(id => get(id).valueAsNumber);
      const pair = [fraction(numbers[0], numbers[1]), fraction(numbers[2], numbers[3])];
      const comparison = compare(...pair);
      const minimum = Math.min(0, ...pair.map(item => item.value));
      const maximum = Math.max(0, ...pair.map(item => item.value));
      const span = Math.max(.125, maximum - minimum);
      const padding = .24 * span;
      const project = value => 57 + (value - minimum + padding) * 486 / (maximum - minimum + 2 * padding);
      const raw = span / 5;
      const precision = 10 ** Math.floor(Math.log10(raw));
      const step = [1, 2, 2.5, 5, 10].map(value => value * precision).find(value => value >= raw);
      const axisY = 173;
      draw('rect', { x: 48, y: 123, width: 504, height: 100, rx: 15, fill: 'var(--panel)' });
      line(51, axisY, 552, axisY, { class: 'axis' });
      draw('path', { d: 'M 54 166 L 47 173 L 54 180 M 546 166 L 553 173 L 546 180',
        fill: 'none', stroke: 'var(--muted)', 'stroke-width': 2 });
      for (let mark = Math.ceil((minimum - padding) / step) * step;
        mark <= maximum + padding + 1e-9; mark += step) {
        const value = Math.abs(mark) < step * 1e-6 ? 0 : mark;
        const x = project(value);
        line(x, axisY - 7, x, axisY + 7, { stroke: 'var(--muted)', 'stroke-width': value === 0 ? 3 : 1.5 });
        draw('text', { x, y: 207, class: 'muted', 'font-size': 14, 'text-anchor': 'middle' }, format(value));
      }
      if (get('show-segment').checked) {
        const { gap, midpoint } = segmentBetween(...pair);
        const [first, second] = pair.map(item => project(item.value));
        line(first, axisY - 22, second, axisY - 22, { stroke: 'var(--warm)', 'stroke-width': 3, class: 'fraction-gap' });
        draw('circle', { cx: project(midpoint[0] / midpoint[1]), cy: axisY - 22, r: 5,
          fill: 'var(--warm)', class: 'fraction-midpoint' });
        get('results').textContent = 'Exact gap ' + notation(gap) + ' · Midpoint ' + notation(midpoint);
      }
      pair.forEach((item, index) => {
        const x = project(item.value);
        const row = index === 0 ? 84 : 257;
        line(x, axisY, x, row, { stroke: colors[index], 'stroke-width': 1.5, 'stroke-dasharray': '5 5' });
        draw('circle', { cx: x, cy: axisY, r: index === 0 ? 9 : 5,
          fill: colors[index], stroke: 'var(--plot)', 'stroke-width': 1.5 });
        draw('text', { x, y: row + (index === 0 ? -12 : 21), 'text-anchor': 'middle',
          class: index === 0 ? 'accent-text' : 'secondary-text', 'font-size': 22, 'font-weight': 750 },
        (index === 0 ? 'A' : 'B') + ' · ' + notation([item.numerator, item.denominator]));
      });
      const relation = comparison.order === 0 ? '=' : comparison.order > 0 ? '>' : '<';
      const reduced = pair.map(item => notation(item.reduced));
      const equivalents = comparison.converted.map(value => notation([value, comparison.denominator]));
      const fields = [['Comparison', 'A ' + relation + ' B'], ['A reduced', reduced[0]], ['B reduced', reduced[1]]];
      get('stats').replaceChildren(...fields.map(([label, value]) => {
        const box = document.createElement('div');
        const term = document.createElement('dt');
        const detail = document.createElement('dd');
        term.textContent = label;
        detail.textContent = value;
        box.append(term, detail);
        return box;
      }));
      get('status').textContent = comparison.order === 0
        ? 'Both simplify to ' + reduced[0] + ' and occupy the same point.'
        : 'With denominator ' + comparison.denominator + ', compare ' + equivalents[0] + ' ' + relation + ' ' + equivalents[1] + '.';
    } catch (error) {
      get('status').textContent = error.message;
    }
  }
  function load() {
    const values = examples[get('preset').value];
    if (values) ids.forEach((id, index) => { get(id).value = values[index]; });
    render();
  }
  get('preset').addEventListener('change', load);
  get('show-segment').addEventListener('change', render);
  ids.forEach(id => get(id).addEventListener('input', () => {
    get('preset').value = 'custom';
    render();
  }));
  load();
  document.documentElement.dataset.ready = 'true';
}

// Evaluate independent settings without repeatedly moving the live controls.
export function scenarioValue(x, v) {
  return fraction(x,v.bd).value - fraction(v.an,v.ad).value;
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
  const control = document.getElementById('bn');
  const host = document.createElement('section');
  host.id = 'scenario-panel';
  host.setAttribute('aria-label', 'Signed difference B − A by Numerator of B');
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
    <article><h2>Signed difference B − A</h2><p>Zero means the two fractions are equal. Negative bars put B to the left of A.</p>
      <output aria-live="polite"></output><div></div>
      <small>Select a row to update the diagram. Bars start at zero. A dash marks an unavailable result.</small>
    </article>`;
  const list = root.querySelector('div');
  const status = root.querySelector('output');
  const format = value => Number.isFinite(value) ? String(Number(value.toPrecision(5))) : '—';
  function refresh() {
    const inputs = [...main.querySelectorAll('input[id],select[id]')];
    if (control.disabled || inputs.some(input => !input.disabled && (!input.validity.valid || (input.type === 'number' && !Number.isFinite(input.valueAsNumber))))) {
      status.textContent = control.disabled ? 'Enable Numerator of B to compare settings.' : 'Check the input values above.';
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
    const landmarks = [Math.floor(settings.an*settings.bd/settings.ad),Math.ceil(settings.an*settings.bd/settings.ad)];
    for (const x of landmarks) {
      if (x >= low && x <= high && !samples.some(y => Math.abs(x-y)<1e-9)) samples.push(x);
    }
    samples.sort((a,b) => a-b);
    const results = samples.map(calculate);
    const valid = results.filter(Number.isFinite);
    const min = Math.min(0,...valid), max = Math.max(0,...valid);
    const scale = 100 / (max-min || 1);
    const zero = -min * scale;
    status.textContent = 'Numerator of B · ' + format(current) + ' → ' + format(calculate(current));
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
      row.setAttribute('aria-label','Numerator of B ' + format(x) + ', Signed difference B − A ' + format(y));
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
