const radians = degrees => degrees * Math.PI / 180;
const width = 6;
const height = 3.6;
const defaults = [
  { x: 1.65, y: 2.42, height: 2.5, angle: 51, tilt: 15, bearing: 345 },
  { x: 3.18, y: 2.65, height: 2.4, angle: 56, tilt: 17, bearing: 266 },
  { x: 4.65, y: 1.15, height: 2.4, angle: 48, tilt: 15, bearing: 153 },
];

function beamSource(lamp) {
  if (!lamp || !['x', 'y', 'height', 'angle', 'tilt', 'bearing'].every(key => Number.isFinite(lamp[key])) ||
      lamp.height <= 0 || lamp.height > 100 || lamp.angle <= 0 || lamp.angle >= 180 || lamp.tilt < 0 || lamp.tilt >= 90)
    throw new RangeError('Use a finite lamp position, positive height, full angle between 0° and 180°, and tilt below 90°.');
  const half = radians(lamp.angle / 2);
  const tilt = radians(lamp.tilt);
  const bearing = radians(lamp.bearing % 360);
  return { cosHalf: Math.cos(half), sinHalf: Math.sin(half), sin: Math.sin(tilt), cos: Math.cos(tilt),
    east: Math.cos(bearing), north: Math.sin(bearing) };
}

export function footprint(lamp) {
  const { cosHalf, sinHalf, sin, cos, east, north } = beamSource(lamp);
  const alongTerm = cosHalf ** 2 - sin ** 2;
  if (alongTerm < 1e-10) return null;
  const displacement = lamp.height * sin * cos / alongTerm;
  const level = lamp.height ** 2 * cosHalf ** 2 * sinHalf ** 2 / alongTerm;
  return { x: lamp.x + displacement * east, y: lamp.y + displacement * north,
    major: Math.sqrt(level / alongTerm), minor: Math.sqrt(level) / cosHalf };
}

function beamContains(lamp, beam, x, y) {
  const east = x - lamp.x;
  const north = y - lamp.y;
  const forward = (east * beam.east + north * beam.north) * beam.sin + lamp.height * beam.cos;
  return forward >= 0 && forward >= beam.cosHalf * Math.hypot(east, north, lamp.height) - 1e-12;
}

export function scanCoverage(lamps, columns = 90, rows = 54) {
  if (!Array.isArray(lamps) || lamps.length > 8 || !Number.isInteger(columns) || !Number.isInteger(rows) ||
      columns < 1 || rows < 1 || columns > 250 || rows > 250) throw new RangeError('Choose a supported sampling grid.');
  const beams = Array.from(lamps, beamSource);
  const masks = new Uint8Array(columns * rows);
  let covered = 0;
  let overlap = 0;
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < columns; i += 1) {
      const x = (i + .5) * width / columns;
      const y = (j + .5) * height / rows;
      let hits = 0;
      let mask = 0;
      for (let k = 0; k < beams.length; k += 1) {
        if (!beamContains(lamps[k], beams[k], x, y)) continue;
        hits += 1;
        mask |= 1 << k;
      }
      masks[j * columns + i] = mask;
      if (hits > 0) covered += 1;
      if (hits > 1) overlap += 1;
    }
  }
  return { masks, columns, rows, covered: covered / masks.length, overlap: overlap / masks.length };
}

function init() {
  const byId = id => document.getElementById(id);
  const svg = byId('plot');
  const ns = 'http://www.w3.org/2000/svg';
  const options = ['height', 'angle', 'tilt', 'bearing'];
  const color = ['var(--mint)', 'var(--violet)', 'var(--gold)'];
  const legends = ['Mint', 'Violet', 'Amber'];
  let lamps = defaults.map(item => ({ ...item }));
  const px = x => 60 + x * 100;
  const py = y => 380 - y * 100;

  function node(name, attrs, value, parent = svg) {
    const element = document.createElementNS(ns, name);
    for (const [key, attr] of Object.entries(attrs)) element.setAttribute(key, attr);
    if (value !== undefined) element.textContent = value;
    parent.append(element);
    return element;
  }

  function updateValues() {
    const lamp = lamps[Number(byId('lamp').value)];
    for (const key of options) {
      byId(key).value = lamp[key];
      byId(key + '-value').textContent = key === 'height' ? lamp[key].toFixed(1) + ' m' : lamp[key] + '°';
    }
  }

  function draw() {
    const active = Number(byId('lamp').value);
    const scan = scanCoverage(lamps);
    svg.replaceChildren();
    const clip = node('clipPath', { id: 'table-region' });
    node('rect', { x: 60, y: 20, width: 600, height: 360, rx: 8 }, undefined, clip);
    for (let x = 0; x <= width; x += .5) {
      node('line', { class: 'grid', x1: px(x), x2: px(x), y1: 20, y2: 380 });
      if (Number.isInteger(x)) node('text', { x: px(x), y: 400, 'text-anchor': 'middle', 'font-size': 14, class: 'label' }, x + ' m');
    }
    for (let y = 0; y <= height; y += .5) {
      node('line', { class: 'grid', x1: 60, x2: 660, y1: py(y), y2: py(y) });
      if (Number.isInteger(y)) node('text', { x: 49, y: py(y) + 5, 'text-anchor': 'end', 'font-size': 14, class: 'label' }, y + ' m');
    }
    const shapes = node('g', { 'clip-path': 'url(#table-region)' });
    lamps.forEach((lamp, index) => {
      const shape = footprint(lamp);
      if (shape) {
        node('ellipse', {
          cx: px(shape.x), cy: py(shape.y), rx: shape.major * 100, ry: shape.minor * 100,
          transform: 'rotate(' + -lamp.bearing + ',' + px(shape.x) + ',' + py(shape.y) + ')',
          stroke: color[index], 'stroke-width': index === active ? 3.3 : 2.2,
          fill: color[index], 'fill-opacity': index === active ? .29 : .18,
        }, undefined, shapes);
      } else {
        const squares = [];
        const w = 600 / scan.columns;
        const h = 360 / scan.rows;
        for (let j = 0; j < scan.rows; j += 1) {
          for (let i = 0; i < scan.columns; i += 1) {
            if (!(scan.masks[j * scan.columns + i] & (1 << index))) continue;
            squares.push('M' + (60 + i * w) + ',' + (380 - (j + 1) * h) + 'h' + w + 'v' + h + 'h-' + w + 'Z');
          }
        }
        node('path', { d: squares.join(''), fill: color[index], 'fill-opacity': .26 }, undefined, shapes);
      }
      const angle = radians(lamp.bearing);
      const offset = lamp.height * Math.tan(radians(lamp.tilt));
      node('line', {
        x1: px(lamp.x), y1: py(lamp.y), x2: px(lamp.x + offset * Math.cos(angle)), y2: py(lamp.y + offset * Math.sin(angle)),
        stroke: color[index], 'stroke-dasharray': '5 4', 'stroke-width': 2,
      }, undefined, shapes);
      node('circle', { cx: px(lamp.x), cy: py(lamp.y), r: 7, fill: color[index], stroke: 'var(--surface)', 'stroke-width': 2 });
      node('text', { x: px(lamp.x) + 12, y: py(lamp.y) - 9, 'font-size': 16 }, legends[index]);
    });
    if (byId('highlight-overlap').checked) {
      const cells = [];
      const w = 600 / scan.columns, h = 360 / scan.rows;
      for (const [index, mask] of scan.masks.entries()) {
        if (!(mask & (mask - 1))) continue;
        const x = index % scan.columns, y = Math.floor(index / scan.columns);
        cells.push('M' + (60 + x * w) + ',' + (380 - (y + 1) * h) + 'h' + (w + .1) + 'v' + (h + .1) + 'h-' + (w + .1) + 'Z');
      }
      node('path', { class: 'overlap-overlay', d: cells.join(''), fill: 'var(--gold)', 'fill-opacity': .53 }, undefined, shapes);
    }
    node('rect', { x: 60, y: 20, width: 600, height: 360, rx: 8, fill: 'none', class: 'outline' });
    const stats = byId('stats');
    stats.replaceChildren();
    for (const [label, value] of [['Surface', '21.6 m²'], ['Any beam', (scan.covered * 100).toFixed(1) + '%'],
      ['Beam overlap', (scan.overlap * 100).toFixed(1) + '%'], ['Unlit', ((1 - scan.covered) * 100).toFixed(1) + '%']]) {
      const entry = document.createElement('div');
      const term = document.createElement('dt');
      const detail = document.createElement('dd');
      term.textContent = label;
      detail.textContent = value;
      entry.append(term, detail);
      stats.append(entry);
    }
    const selected = footprint(lamps[active]);
    byId('status').textContent = selected
      ? legends[active] + ' footprint · ' + (2 * selected.major).toFixed(2) + ' m × ' + (2 * selected.minor).toFixed(2) + ' m.'
      : legends[active] + ' footprint opens beyond the work surface at this tilt. Shading shows the part inside the work surface.';
  }

  byId('lamp').addEventListener('change', () => { updateValues(); draw(); });
  byId('highlight-overlap').addEventListener('change', draw);
  for (const key of options) {
    byId(key).addEventListener('input', event => {
      lamps[Number(byId('lamp').value)][key] = event.target.valueAsNumber;
      updateValues();
      draw();
    });
  }
  byId('reset').addEventListener('click', () => { lamps = defaults.map(item => ({ ...item })); updateValues(); draw(); });
  updateValues();
  draw();
}

if (typeof document !== 'undefined') {
  init();
  document.documentElement.dataset.ready = 'true';
}

// Evaluate independent settings without repeatedly moving the live controls.
export function scenarioValue(x, v) {
  const shape = footprint({x:0,y:0,height:v.height,angle:x,tilt:v.tilt,bearing:v.bearing});
  return shape ? Math.PI*shape.major*shape.minor : null;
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
  host.setAttribute('aria-label', 'Full footprint area (m²) by Beam angle (°)');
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
    <article><h2>Full footprint area (m²)</h2><p>The full ellipse can extend beyond the floor. A beam reaching the horizon has no finite ellipse.</p>
      <output aria-live="polite"></output><div></div>
      <small>Select a row to update the diagram. Bars start at zero. A dash marks an unavailable result.</small>
    </article>`;
  const list = root.querySelector('div');
  const status = root.querySelector('output');
  const format = value => Number.isFinite(value) ? String(Number(value.toPrecision(5))) : '—';
  function refresh() {
    const inputs = [...main.querySelectorAll('input[id],select[id]')];
    if (control.disabled || inputs.some(input => !input.disabled && (!input.validity.valid || (input.type === 'number' && !Number.isFinite(input.valueAsNumber))))) {
      status.textContent = control.disabled ? 'Enable Beam angle (°) to compare settings.' : 'Check the input values above.';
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
    status.textContent = 'Beam angle (°) · ' + format(current) + ' → ' + format(calculate(current));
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
      row.setAttribute('aria-label','Beam angle (°) ' + format(x) + ', Full footprint area (m²) ' + format(y));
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
