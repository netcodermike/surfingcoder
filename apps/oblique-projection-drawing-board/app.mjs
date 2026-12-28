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

const stacks = {
  steps: [
    [1, 2, 3, 3],
    [1, 2, 2, 3],
    [1, 1, 2, 2],
  ],
  bridge: [
    [3, 0, 0, 3],
    [3, 1, 1, 3],
    [1, 1, 1, 1],
  ],
  elbow: [
    [2, 2, 2, 2],
    [2, 1, 0, 0],
    [2, 1, 1, 0],
  ],
};

export function obliquePoint([x, y, z], angle, ratio) {
  const radians = angle * Math.PI / 180;
  return [x + ratio * z * Math.cos(radians), y + ratio * z * Math.sin(radians)];
}

export function stackCells(profile, bridge = false) {
  const cells = profile.flatMap((row, z) => row.flatMap((height, x) =>
    Array.from({ length: height }, (_, y) => [x, y, z])));
  if (bridge) cells.push([1, 2, 0], [2, 2, 0], [1, 2, 1], [2, 2, 1]);
  return [...new Map(cells.map(cell => [cell.join(','), cell])).values()];
}

export function visibleFaces(cells) {
  const space = new Map(cells.map(cell => [cell.join(','), cell]));
  const faces = [];
  const order = [...space.values()].sort((a, b) => b[2] - a[2] || a[1] - b[1] || a[0] - b[0]);
  for (const [x, y, z] of order) {
    const right = x + 1;
    const top = y + 1;
    const far = z + 1;
    if (!space.has([x, top, z].join(','))) {
      faces.push({ side: 'top', corners: [[x, top, z], [right, top, z], [right, top, far], [x, top, far]] });
    }
    if (!space.has([right, y, z].join(','))) {
      faces.push({ side: 'right', corners: [[right, y, z], [right, y, far], [right, top, far], [right, top, z]] });
    }
    if (!space.has([x, y, z - 1].join(','))) {
      faces.push({ side: 'front', corners: [[x, y, z], [right, y, z], [right, top, z], [x, top, z]] });
    }
  }
  return faces;
}

if (typeof document !== 'undefined') {
  const plot = element('plot');
  const ids = ['stack', 'angle', 'depth', 'faces'];
  const faceColor = { front: 'var(--accent)', top: 'var(--warm)', right: 'var(--secondary)' };
  const tint = { front: 32, top: 61, right: 44 };
  const fixed = value => value.toFixed(2);

  function update() {
    const stack = element('stack').value;
    const angle = element('angle').valueAsNumber;
    const ratio = element('depth').valueAsNumber;
    const faceFilter = element('faces').value;
    element('angle-value').value = angle + '°';
    element('depth-value').value = fixed(ratio) + '×';
    const cells = stackCells(stacks[stack], stack === 'bridge');
    const [xUnit, yUnit] = obliquePoint([0, 0, 1], angle, ratio);
    const project = point => {
      const [x, y] = obliquePoint(point, angle, ratio);
      return [165 + 51 * x, 320 - 51 * y];
    };

    plot.replaceChildren();
    for (let tick = 25; tick < 600; tick += 25) {
      svg(plot, 'line', { x1: tick, y1: 0, x2: tick, y2: 350, class: 'grid', opacity: .45 });
    }
    for (let tick = 20; tick < 360; tick += 25) {
      svg(plot, 'line', { x1: 0, y1: tick, x2: 600, y2: tick, class: 'grid', opacity: .45 });
    }
    for (const { side, corners } of visibleFaces(cells)) {
      if (side !== 'front' && ratio === 0) continue;
      if (faceFilter !== 'all' && faceFilter !== side) continue;
      const points = corners.map(project).map(pair => pair.join(',')).join(' ');
      svg(plot, 'polygon', {
        points, class: 'block-face ' + side,
        fill: 'color-mix(in srgb, ' + faceColor[side] + ' ' + tint[side] + '%, var(--plot))',
        stroke: faceColor[side], 'stroke-width': 1.35, 'stroke-linejoin': 'round',
      });
    }

    const [axisX, axisY] = [42, 319];
    const axis = (x, y, label, color) => {
      svg(plot, 'line', { x1: axisX, y1: axisY, x2: x, y2: y, stroke: color, 'stroke-width': 2.5 });
      svg(plot, 'text', { x: x + 7, y: y + 1, 'font-size': 18, 'font-weight': 700 }, label);
    };
    axis(axisX + 51, axisY, 'x', 'var(--accent)');
    axis(axisX, axisY - 51, 'y', 'var(--warm)');
    if (ratio > 0) axis(axisX + 51 * xUnit, axisY - 51 * yUnit, 'z', 'var(--secondary)');
    svg(plot, 'circle', { cx: axisX, cy: axisY, r: 3.5, fill: 'var(--text)' });

    stats([['Blocks', String(cells.length)], ['Depth offset · x', fixed(xUnit) + ' units'], ['Depth offset · y', fixed(yUnit) + ' units']]);
    element('status').textContent = ratio === 0 && ['top', 'right'].includes(faceFilter) ?
      'At zero depth, the selected faces have no visible area.' :
      ratio === 0 ? 'Zero depth scale shows the front elevation.' :
      'Front faces keep their dimensions. The depth direction uses a ' + fixed(ratio) + '× scale at ' + angle + '°.';
  }

  function setPreset(ratio) {
    element('angle').value = 45;
    element('depth').value = ratio;
    update();
  }
  element('cabinet').addEventListener('click', () => setPreset(.5));
  element('cavalier').addEventListener('click', () => setPreset(1));
  connect(update, ids);
  update();
  ready();
}

// Evaluate independent settings without repeatedly moving the live controls.
export function scenarioValue(x, v) {
  return obliquePoint([0,0,1],x,v.depth)[1];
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
  host.setAttribute('aria-label', 'Vertical rise per depth unit by Projection angle (°)');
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
    <article><h2>Vertical rise per depth unit</h2><p>Compare how steep the receding edges look without changing the depth scale.</p>
      <output aria-live="polite"></output><div></div>
      <small>Select a row to update the diagram. Bars start at zero. A dash marks an unavailable result.</small>
    </article>`;
  const list = root.querySelector('div');
  const status = root.querySelector('output');
  const format = value => Number.isFinite(value) ? String(Number(value.toPrecision(5))) : '—';
  function refresh() {
    const inputs = [...main.querySelectorAll('input[id],select[id]')];
    if (control.disabled || inputs.some(input => !input.disabled && (!input.validity.valid || (input.type === 'number' && !Number.isFinite(input.valueAsNumber))))) {
      status.textContent = control.disabled ? 'Enable Projection angle (°) to compare settings.' : 'Check the input values above.';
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
    status.textContent = 'Projection angle (°) · ' + format(current) + ' → ' + format(calculate(current));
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
      row.setAttribute('aria-label','Projection angle (°) ' + format(x) + ', Vertical rise per depth unit ' + format(y));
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
