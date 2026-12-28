export function planSheet({ width, height, count, trim, margin, kind, tuck = 'left' }) {
  if (!Number.isFinite(width) || width < 60 || width > 1200 ||
      !Number.isFinite(height) || height < 40 || height > 850 ||
      !Number.isInteger(count) || count < 2 || count > 8 ||
      (kind === 'roll' && (!Number.isFinite(trim) || trim < 0 || trim > 18 || !['left', 'right'].includes(tuck))) ||
      !Number.isFinite(margin) || margin < 0 || margin > 30 ||
      !['roll', 'accordion'].includes(kind)) throw new RangeError('Choose dimensions and fold settings within their ranges.');

  const reductions = Array.from({ length: count }, (_, index) =>
    kind === 'roll' ? trim * Math.max(0, count - 2 - index) : 0);
  if (kind === 'roll' && tuck === 'right') reductions.reverse();
  const base = (width + reductions.reduce((total, reduction) => total + reduction, 0)) / count;
  let start = 0;
  const panels = reductions.map((reduction, index) => {
    const end = index === count - 1 ? width : start + base - reduction;
    const panel = { start, width: end - start, end };
    start = end;
    return panel;
  });
  if (panels.some(panel => panel.width <= 0)) {
    throw new RangeError('The roll clearance leaves a panel with no width. Try fewer panels or a smaller clearance.');
  }
  if (panels.some(panel => panel.width <= margin * 2) || height <= margin * 2) {
    throw new RangeError('The safety margins meet. Reduce the margin or increase the paper size.');
  }
  return { width, height, margin, kind, panels, tuck: kind === 'roll' ? tuck : null };
}

const ns = 'http://www.w3.org/2000/svg';
const mm = value => Number(value.toFixed(2)).toString();

function marks(document, parent, plan, x, y, factor, preview) {
  const node = (tag, attrs, content) => {
    const element = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value);
    if (content !== undefined) element.textContent = content;
    parent.append(element);
    return element;
  };
  const width = plan.width * factor;
  const height = plan.height * factor;
  const margin = plan.margin * factor;
  const ink = preview ? 'currentColor' : '#2d2236';
  const fold = preview ? 'var(--accent)' : '#a0571c';
  node('rect', { x, y, width, height, fill: preview ? 'var(--panel)' : 'white', stroke: ink, 'stroke-width': preview ? 1.4 : .25 });
  plan.panels.forEach((panel, index) => {
    const px = x + panel.start * factor;
    const pw = panel.width * factor;
    if (margin > 0) node('rect', {
      x: px + margin, y: y + margin, width: pw - margin * 2, height: height - margin * 2,
      fill: preview ? 'var(--accent)' : 'none', 'fill-opacity': .08, stroke: fold,
      'stroke-opacity': .48, 'stroke-dasharray': preview ? '3 4' : '1 1', 'stroke-width': preview ? 1 : .25,
    });
    if (index > 0) node('line', {
      x1: px, x2: px, y1: y, y2: y + height, stroke: fold,
      'stroke-width': preview ? 2 : .28, 'stroke-dasharray': preview ? '8 5' : '2 1',
    });
    const label = preview ? 'Panel ' + (index + 1) : String(index + 1);
    const size = preview ? 15 : Math.min(4.5, pw / 5);
    node('text', {
      x: px + pw / 2, y: y + height / 2 - size / 2, 'text-anchor': 'middle', 'font-size': size,
      fill: ink, 'font-family': 'sans-serif',
    }, pw >= (preview ? 60 : 15) ? label : String(index + 1));
    if (pw > (preview ? 63 : 22)) node('text', {
      x: px + pw / 2, y: y + height / 2 + size, 'text-anchor': 'middle',
      'font-size': size * .84, fill: ink, opacity: .75, 'font-family': 'sans-serif',
    }, mm(panel.width) + ' mm');
  });
  if (preview) {
    node('text', { x: x + width / 2, y: y + height + 38, 'text-anchor': 'middle', 'font-size': 18 },
      mm(plan.width) + ' × ' + mm(plan.height) + ' mm');
    node('text', { x: 360, y: y - 15, 'text-anchor': 'middle', 'font-size': 13, class: 'label' },
      plan.kind === 'roll' ? (plan.tuck === 'left' ? 'TUCK EDGE  →  OUTER COVER' : 'OUTER COVER  ←  TUCK EDGE') :
        'EQUAL PANELS  ·  ALTERNATING FOLDS');
  }
}

function init() {
  const byId = id => document.getElementById(id);
  const plot = byId('plot');
  const status = byId('status');
  const stats = byId('stats');
  let current;

  function draw() {
    const kind = byId('fold').value;
    byId('trim').disabled = kind === 'accordion';
    byId('tuck').disabled = kind === 'accordion';
    plot.replaceChildren();
    stats.replaceChildren();
    try {
      current = planSheet({
        kind, width: byId('width').valueAsNumber, height: byId('height').valueAsNumber,
        count: byId('panels').valueAsNumber, trim: byId('trim').valueAsNumber,
        margin: byId('margin').valueAsNumber,
        tuck: byId('tuck').value,
      });
      const factor = Math.min(624 / current.width, 298 / current.height);
      marks(document, plot, current, (720 - current.width * factor) / 2, (370 - current.height * factor) / 2, factor, true);
      const folds = current.panels.slice(0, -1).map(panel => mm(panel.end));
      status.textContent = 'Fold marks from the left edge · ' + folds.join(', ') + ' mm.';
      const widths = current.panels.map(panel => panel.width);
      const widest = Math.max(...widths);
      const shortened = widest - Math.min(...widths);
      for (const [label, value] of [
        ['Panels', current.panels.length],
        ['Outer width', mm(widest) + ' mm'],
        ['Tuck allowance', mm(shortened) + ' mm'],
      ]) {
        const entry = document.createElement('div');
        const term = document.createElement('dt');
        const detail = document.createElement('dd');
        term.textContent = label;
        detail.textContent = value;
        entry.append(term, detail);
        stats.append(entry);
      }
    } catch (error) {
      current = null;
      status.textContent = error.message;
    }
    byId('save').disabled = !current;
  }

  for (const id of ['fold', 'width', 'height', 'panels', 'trim', 'margin', 'tuck']) byId(id).addEventListener('input', draw);
  byId('save').addEventListener('click', () => {
    if (!current) return;
    const exportSvg = document.createElementNS(ns, 'svg');
    exportSvg.setAttribute('width', current.width + 'mm');
    exportSvg.setAttribute('height', current.height + 'mm');
    exportSvg.setAttribute('viewBox', '0 0 ' + current.width + ' ' + current.height);
    marks(document, exportSvg, current, 0, 0, 1, false);
    const xml = new XMLSerializer().serializeToString(exportSvg);
    const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'fold-panel-plan.svg';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  draw();
}

if (typeof document !== 'undefined') {
  init();
  document.documentElement.dataset.ready = 'true';
}

// Evaluate independent settings without repeatedly moving the live controls.
export function scenarioValue(x, v) {
  const {panels} = planSheet({width:v.width,height:v.height,count:x,trim:v.trim,margin:v.margin,kind:v.fold,tuck:v.tuck});
  return Math.min(...panels.map(p => p.width));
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
  const control = document.getElementById('panels');
  const host = document.createElement('section');
  host.id = 'scenario-panel';
  host.setAttribute('aria-label', 'Narrowest panel (mm) by Panel count');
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
    <article><h2>Narrowest panel (mm)</h2><p>Compare usable layouts. Unavailable counts cannot fit the current layout.</p>
      <output aria-live="polite"></output><div></div>
      <small>Select a row to update the diagram. Bars start at zero. A dash marks an unavailable result.</small>
    </article>`;
  const list = root.querySelector('div');
  const status = root.querySelector('output');
  const format = value => Number.isFinite(value) ? String(Number(value.toPrecision(5))) : '—';
  function refresh() {
    const inputs = [...main.querySelectorAll('input[id],select[id]')];
    if (control.disabled || inputs.some(input => !input.disabled && (!input.validity.valid || (input.type === 'number' && !Number.isFinite(input.valueAsNumber))))) {
      status.textContent = control.disabled ? 'Enable Panel count to compare settings.' : 'Check the input values above.';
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
    status.textContent = 'Panel count · ' + format(current) + ' → ' + format(calculate(current));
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
      row.setAttribute('aria-label','Panel count ' + format(x) + ', Narrowest panel (mm) ' + format(y));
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
