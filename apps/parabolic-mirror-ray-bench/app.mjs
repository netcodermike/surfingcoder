export function traceMirror(width, depth, count, tilt = 0) {
  if (!Number.isFinite(width) || !Number.isFinite(depth) || width <= 0 || depth <= 0 ||
      !Number.isInteger(count) || count < 2 || count > 100) {
    throw new RangeError('Use a positive width and depth and a whole ray count from 2 to 100.');
  }
  if (!Number.isFinite(tilt) || Math.abs(tilt) > 45) throw new RangeError('Use an incident tilt from −45° to 45°.');
  const ratio = width / depth;
  const product = width * ratio;
  const focus = !Number.isFinite(ratio) ? (width * (width / 16)) / depth
    : Number.isFinite(product) ? product / 16 : (width / 16) * ratio;
  if (!(focus > 0) || !Number.isFinite(focus)) throw new RangeError('The focal distance is outside numerical range.');
  const angle = tilt * Math.PI / 180;
  const incoming = [Math.sin(angle), -Math.cos(angle)];
  const scale = Math.max(width, depth);
  const rays = Array.from({ length: count }, (_, index) => {
    const offset = .44 * (2 * index / (count - 1) - 1);
    const x = width * offset;
    const y = depth * (4 * offset ** 2);
    const nx = -8 * offset * (depth / scale);
    const ny = width / scale;
    const norm = Math.hypot(nx, ny);
    const normal = [nx / norm, ny / norm];
    const twiceProjection = 2 * (incoming[0] * normal[0] + incoming[1] * normal[1]);
    return { x, y, direction: incoming.map((value, axis) => value - twiceProjection * normal[axis]) };
  });
  return { focus, rays, rim: [-width / 2, width / 2] };
}

if (typeof document !== 'undefined') {
  const get = id => document.getElementById(id);
  const plot = get('plot');
  const inputs = ['width', 'depth', 'rays'];
  const ns = 'http://www.w3.org/2000/svg';
  function draw(tag, attrs, text) {
    const element = document.createElementNS(ns, tag);
    for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value);
    if (text !== undefined) element.textContent = text;
    plot.append(element);
    return element;
  }
  const format = value => value.toFixed(2);
  function render() {
    const [width, depth, count] = inputs.map(id => get(id).valueAsNumber);
    const tilt = get('tilt').valueAsNumber;
    const { focus, rays, rim } = traceMirror(width, depth, count, tilt);
    get('tilt-value').textContent = tilt + '°';
    for (const [id, value] of inputs.map((id, index) => [id, [width, depth, count][index]])) {
      get(id + '-value').textContent = id === 'rays' ? String(value) : format(value);
    }
    plot.replaceChildren();
    const highest = Math.max(depth, focus) + Math.max(1.2, Math.min(2.6, focus * .18));
    const scale = Math.min(455 / width, 230 / highest);
    const pixel = ([x, y]) => [300 + scale * x, 300 - scale * y];
    const line = (a, b, attrs) => {
      const [x1, y1] = pixel(a);
      const [x2, y2] = pixel(b);
      return draw('line', { x1, y1, x2, y2, ...attrs });
    };
    const mirror = x => depth * (2 * x / width) ** 2;
    const halfGridWidth = 243 / scale;
    const unit = Math.max(1, Math.ceil(highest / 6));
    for (let y = 0; y <= highest; y += unit) {
      line([-halfGridWidth, y], [halfGridWidth, y], { class: y === 0 ? 'axis' : 'grid' });
      draw('text', { x: 46, y: pixel([0, y])[1] + 4, 'text-anchor': 'end', class: 'muted', 'font-size': 12 }, y);
    }
    line([0, 0], [0, highest], { class: 'grid', 'stroke-dasharray': '4 5' });
    for (let x = Math.ceil(-halfGridWidth / 2) * 2; x <= halfGridWidth; x += 2) {
      const sx = pixel([x, 0])[0];
      draw('line', { x1: sx, x2: sx, y1: 300, y2: 306, stroke: 'var(--muted)' });
      draw('text', { x: sx, y: 323, 'text-anchor': 'middle', class: 'muted', 'font-size': 12 }, x);
    }
    draw('text', { x: 300, y: 346, 'text-anchor': 'middle', class: 'muted', 'font-size': 13 }, 'Rim direction · model units');
    for (const ray of rays) {
      const entry = [ray.x, ray.y];
      const sourceX = ray.x - (highest - ray.y) * Math.tan(tilt * Math.PI / 180);
      line([sourceX, highest], entry, { stroke: 'var(--secondary)', 'stroke-width': 1.7, opacity: .72, class: 'incoming-ray' });
      const [sx, sy] = pixel([(sourceX + ray.x) / 2, (highest + ray.y) / 2]);
      draw('path', { d: 'M ' + (sx - 3) + ' ' + (sy - 4) + ' l 3 4 3 -4', stroke: 'var(--secondary)', fill: 'none',
        transform: 'rotate(' + (-tilt) + ' ' + sx + ' ' + sy + ')' });
      const reflectedLength = tilt === 0 ? Math.hypot(ray.x, focus - ray.y) : Math.max(highest, width / 2);
      line(entry, [ray.x + ray.direction[0] * reflectedLength, ray.y + ray.direction[1] * reflectedLength],
        { stroke: 'var(--accent)', 'stroke-width': 2, opacity: .83 });
    }
    const arc = Array.from({ length: 101 }, (_, i) => {
      const x = rim[0] + width * i / 100;
      return pixel([x, mirror(x)]).join(',');
    }).join(' ');
    draw('polyline', { points: arc, fill: 'none', stroke: 'var(--text)', 'stroke-width': 3.5 });
    const [fx, fy] = pixel([0, focus]);
    if (get('guide').checked) {
      line([0, 0], [0, focus], { stroke: 'var(--accent)', opacity: .7, 'stroke-dasharray': '5 5' }).classList.add('focus-guide');
    }
    draw('circle', { cx: fx, cy: fy, r: 5, fill: 'var(--accent)', stroke: 'var(--plot)', 'stroke-width': 1.5 });
    draw('text', { x: fx + 10, y: fy - 10, class: 'accent-text', 'font-size': 15, 'font-weight': 750 }, tilt === 0 ? 'Focus' : 'On-axis focus');
    draw('text', { x: 58, y: 28, class: 'secondary-text', 'font-size': 13 }, 'Incoming');
    draw('text', { x: 137, y: 28, class: 'accent-text', 'font-size': 13 }, 'Reflected');
    const stats = get('stats');
    stats.replaceChildren(...[['Focus height', format(focus)], ['Rim width', format(width)], ['Rim depth', format(depth)]].map(([label, value]) => {
      const wrapper = document.createElement('div');
      for (const [tag, content] of [['dt', label], ['dd', value]]) {
        const node = document.createElement(tag);
        node.textContent = content;
        wrapper.append(node);
      }
      return wrapper;
    }));
    get('status').textContent = tilt === 0
      ? count + ' parallel rays meet ' + format(focus) + ' units above the mirror vertex.'
      : 'Off-axis rays tilt ' + tilt + '°. Their reflections spread instead of meeting at the marked on-axis focus.';
  }
  for (const input of [...inputs, 'guide', 'tilt']) get(input).addEventListener('input', render);
  render();
  document.documentElement.dataset.ready = 'true';
}

// Evaluate independent settings without repeatedly moving the live controls.
export function scenarioValue(x, v) {
  return traceMirror(v.width,x,v.rays,v.tilt).focus;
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
  const control = document.getElementById('depth');
  const host = document.createElement('section');
  host.id = 'scenario-panel';
  host.setAttribute('aria-label', 'On-axis focal distance by Mirror depth');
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
    <article><h2>On-axis focal distance</h2><p>Keep the rim width fixed. Doubling the depth halves the on-axis focal distance.</p>
      <output aria-live="polite"></output><div></div>
      <small>Select a row to update the diagram. Bars start at zero. A dash marks an unavailable result.</small>
    </article>`;
  const list = root.querySelector('div');
  const status = root.querySelector('output');
  const format = value => Number.isFinite(value) ? String(Number(value.toPrecision(5))) : '—';
  function refresh() {
    const inputs = [...main.querySelectorAll('input[id],select[id]')];
    if (control.disabled || inputs.some(input => !input.disabled && (!input.validity.valid || (input.type === 'number' && !Number.isFinite(input.valueAsNumber))))) {
      status.textContent = control.disabled ? 'Enable Mirror depth to compare settings.' : 'Check the input values above.';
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
    status.textContent = 'Mirror depth · ' + format(current) + ' → ' + format(calculate(current));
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
      row.setAttribute('aria-label','Mirror depth ' + format(x) + ', On-axis focal distance ' + format(y));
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
