const element = id => document.getElementById(id);
const ns = 'http://www.w3.org/2000/svg';
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const rad = value => value * Math.PI / 180;
const deg = value => value * 180 / Math.PI;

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

function table(headings, rows) {
  const wrapper = document.createElement('div');
  wrapper.className = 'table-wrap';
  const result = document.createElement('table');
  const header = result.createTHead().insertRow();
  for (const heading of headings) {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.textContent = heading;
    header.append(cell);
  }
  const body = result.createTBody();
  for (const [title, ...values] of rows) {
    const row = body.insertRow();
    const key = document.createElement('th');
    key.scope = 'row';
    key.textContent = title;
    row.append(key);
    for (const value of values) row.insertCell().textContent = value;
  }
  wrapper.append(result);
  element('results').replaceChildren(wrapper);
}

function pointer(plot, event) {
  const point = plot.createSVGPoint();
  point.x = event.clientX;
  point.y = event.clientY;
  const transformed = point.matrixTransform(plot.getScreenCTM().inverse());
  return [transformed.x, transformed.y];
}

function connect(handler, ids) {
  for (const id of ids) element(id).addEventListener('input', handler);
}

function ready() {
  document.documentElement.dataset.ready = 'true';
}

const corners = [[0, 0], [1, 0], [1, 1], [0, 1]];

export function contourCell(heights, level) {
  if (heights.length !== 4 || ![...heights, level].every(Number.isFinite)) throw new RangeError('Enter four finite heights and a finite level.');
  const shifted = heights.map(height => height - level);
  const absoluteScale = shifted.every(Number.isFinite) ? 1 : Math.max(Math.abs(level), ...heights.map(Math.abs));
  const offsets = absoluteScale === 1 ? shifted : heights.map(height => height / absoluteScale - level / absoluteScale);
  const maxOffset = Math.max(...offsets.map(Math.abs));
  const relativeScale = maxOffset > 1e150 || (maxOffset > 0 && maxOffset < 1e-150) ? maxOffset : 1;
  const values = offsets.map(value => value / relativeScale);
  const restore = relativeScale * absoluteScale;
  const [a, b, c, d] = values;
  const determinantSign = a*c - b*d;
  const mixed = a - b - d + c;
  const saddleX = (a - d) / mixed;
  const saddleY = (a - b) / mixed;
  const saddle = saddleX > 0 && saddleX < 1 && saddleY > 0 && saddleY < 1
    ? { point: [saddleX, saddleY], level: level + restore * (a - (a-d)*(a-b)/mixed) }
    : null;
  const crossings = new Map();
  const segments = [];
  const exactEdges = [];
  for (const [index, start] of corners.entries()) {
    const next = (index + 1) % 4;
    const end = corners[next];
    if (values[index] === 0 && values[next] === 0) exactEdges.push([start, end]);
    if ((values[index] > 0) === (values[next] > 0)) continue;
    const t = values[index] / (values[index] - values[next]);
    crossings.set(index, [start[0] + t*(end[0]-start[0]), start[1] + t*(end[1]-start[1])]);
  }
  const hasCorner = values.includes(0);
  const coordinateKey = point => point.join(',');
  const addSegment = (start, end) => {
    if (coordinateKey(start) !== coordinateKey(end)) segments.push([start, end]);
  };
  if (crossings.size === 4) {
    const tolerance = 8 * Number.EPSILON * Math.max(Math.abs(a*c), Math.abs(b*d));
    if (saddle && Math.abs(determinantSign) <= tolerance) {
      for (const crossing of crossings.values()) addSegment(crossing, saddle.point);
    } else {
      const pairs = determinantSign > 0 ? [[0, 1], [2, 3]] : [[0, 3], [1, 2]];
      for (const [start, end] of pairs) addSegment(crossings.get(start), crossings.get(end));
    }
  } else if (crossings.size === 2) {
    addSegment(...crossings.values());
  }
  if (exactEdges.length === 1) {
    // A zero edge factors out, so the second branch is perpendicular to it.
    const [[start, end]] = exactEdges;
    const index = corners.indexOf(start);
    const otherStart = corners[(index+3)%4];
    const otherEnd = corners[(index+2)%4];
    const left = values[(index+3)%4];
    const right = values[(index+2)%4];
    segments.length = 0;
    if (left !== 0 && right !== 0 && Math.sign(left) !== Math.sign(right)) {
      const t = left / (left-right);
      const along = (first, second) => first.map((value, axis) => value + t*(second[axis]-value));
      addSegment(along(start, end), along(otherStart, otherEnd));
    }
  } else if (exactEdges.length >= 2) {
    segments.length = 0;
  }
  const cornerPoints = corners.filter((_, index) => values[index] === 0);
  return { determinant: determinantSign * restore * restore, crossings, segments, exactEdges, saddle, hasCorner, cornerPoints, levelEverywhere: exactEdges.length === 4 };
}

if (typeof document !== 'undefined') {
  const presets = {
    nw: [4, -2, 5, -3], ne: [2, -5, 3, -4], saddle: [3, -3, 3, -3], single: [7, 4, -3, -5],
  };
  const ids = ['nw', 'ne', 'se', 'sw'];
  const plot = element('plot');
  const useSaddle = element('saddle-level');
  let currentSaddle = null;
  const x = value => 165 + 270*value;
  const y = value => 44 + 270*value;
  const format = value => Number(value.toFixed(3)).toString();

  function draw() {
    if (ids.some(id => !element(id).value || !element(id).validity.valid)) {
      useSaddle.disabled = true;
      element('status').textContent = 'Enter a number between −50 and 50 in each corner.';
      return;
    }
    const heights = ids.map(id => element(id).valueAsNumber);
    const level = element('level').valueAsNumber;
    const result = contourCell(heights, level);
    currentSaddle = result.saddle?.level ?? null;
    useSaddle.disabled = currentSaddle === null;
    element('level-value').value = format(level);
    plot.replaceChildren();
    const [nw, ne, se, sw] = heights;
    for (let column = 0; column < 30; column++) {
      for (let row = 0; row < 30; row++) {
        const u = (column+.5)/30;
        const v = (row+.5)/30;
        const height = (1-u)*(1-v)*nw + u*(1-v)*ne + u*v*se + (1-u)*v*sw;
        const delta = height - level;
        svg(plot, 'rect', { x: x(column/30), y: y(row/30), width: 9, height: 9, fill: delta > 0 ? 'var(--accent)' : 'var(--secondary)', 'fill-opacity': .095 + .22 * Math.min(1, Math.abs(delta)/8) });
      }
    }
    svg(plot, 'rect', { x: x(0), y: y(0), width: 270, height: 270, fill: 'none', class: 'axis' });
    for (const [start, end] of [...result.segments, ...result.exactEdges]) {
      svg(plot, 'line', { x1: x(start[0]), y1: y(start[1]), x2: x(end[0]), y2: y(end[1]), stroke: 'var(--accent)', 'stroke-width': 4, 'stroke-linecap': 'round', class: 'contour-segment' });
    }
    for (const [px, py] of [...result.crossings.values(), ...result.cornerPoints]) {
      svg(plot, 'circle', { cx: x(px), cy: y(py), r: 5, fill: 'var(--accent)', stroke: 'var(--plot)', 'stroke-width': 2 });
    }
    if (result.saddle) {
      svg(plot, 'circle', { cx: x(result.saddle.point[0]), cy: y(result.saddle.point[1]), r: 7, fill: 'var(--plot)', stroke: 'var(--text)', 'stroke-width': 2, class: 'saddle-mark' });
    }
    for (const [index, [cornerX, cornerY]] of corners.entries()) {
      svg(plot, 'text', { x: x(cornerX) + (cornerX ? 15 : -15), y: y(cornerY) + 6, 'text-anchor': cornerX ? 'start' : 'end', 'font-size': 19 }, `${ids[index].toUpperCase()} ${format(heights[index])}`);
    }
    const n = result.crossings.size;
    stats([['Contour level', format(level)], ['Determinant', format(result.determinant)], ['Saddle level', result.saddle ? format(result.saddle.level) : '—']]);
    const status = result.levelEverywhere ? 'The entire cell is at this level.'
      : result.hasCorner ? 'One or more corners lie at the selected level.'
      : n === 0 ? 'The selected level has no edge crossings.'
      : n === 2 ? 'One contour segment connects two edges.'
      : result.segments.length === 4 ? 'Four branches meet exactly at the saddle.'
      : result.determinant > 0 ? 'N–E and S–W connect. The NW and SE regions are joined.'
      : 'N–W and E–S connect. The NE and SW regions are joined.';
    element('status').textContent = status;
  }

  element('preset').addEventListener('input', ({ target }) => {
    ids.forEach((id, index) => { element(id).value = presets[target.value][index]; });
    element('level').value = 0;
    draw();
  });
  connect(draw, [...ids, 'level']);
  useSaddle.addEventListener('click', () => {
    if (currentSaddle !== null) {
      element('level').value = currentSaddle;
      draw();
    }
  });
  draw();
  ready();
}

// Evaluate independent settings without repeatedly moving the live controls.
export function scenarioValue(x, v) {
  return contourCell([v.nw,v.ne,v.se,v.sw],x).crossings.size;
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
  const control = document.getElementById('level');
  const host = document.createElement('section');
  host.id = 'scenario-panel';
  host.setAttribute('aria-label', 'Edge crossings by Contour level');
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
    <article><h2>Edge crossings</h2><p>Inspect how many edges the contour crosses. Corner hits and coincident edges have separate rules.</p>
      <output aria-live="polite"></output><div></div>
      <small>Select a row to update the diagram. Bars start at zero. A dash marks an unavailable result.</small>
    </article>`;
  const list = root.querySelector('div');
  const status = root.querySelector('output');
  const format = value => Number.isFinite(value) ? String(Number(value.toPrecision(5))) : '—';
  function refresh() {
    const inputs = [...main.querySelectorAll('input[id],select[id]')];
    if (control.disabled || inputs.some(input => !input.disabled && (!input.validity.valid || (input.type === 'number' && !Number.isFinite(input.valueAsNumber))))) {
      status.textContent = control.disabled ? 'Enable Contour level to compare settings.' : 'Check the input values above.';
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
    const corners = [settings.nw,settings.ne,settings.se,settings.sw];
    low = Math.min(...corners);
    high = Math.max(...corners);
    if (low === high) { low = Math.max(-50,low-1); high = Math.min(50,high+1); }
    const step = control.step === 'any' ? (high-low)/6 : Number(control.step || 1);
    const samples = sampleSettings(low,high,step);
    const landmarks = corners;
    for (const x of landmarks) {
      if (x >= low && x <= high && !samples.some(y => Math.abs(x-y)<1e-9)) samples.push(x);
    }
    samples.sort((a,b) => a-b);
    const results = samples.map(calculate);
    const valid = results.filter(Number.isFinite);
    const min = Math.min(0,...valid), max = Math.max(0,...valid);
    const scale = 100 / (max-min || 1);
    const zero = -min * scale;
    status.textContent = 'Contour level · ' + format(current) + ' → ' + format(calculate(current));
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
      row.setAttribute('aria-label','Contour level ' + format(x) + ', Edge crossings ' + format(y));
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
