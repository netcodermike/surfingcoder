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

export function swingBar(tempo, ratio, hits = Array(8).fill(true)) {
  if (!Number.isFinite(tempo) || tempo <= 0 || !Number.isFinite(240 / tempo) ||
      !Number.isFinite(ratio) || ratio < .5 || ratio > .75 || !Array.isArray(hits) ||
      hits.length !== 8 || [...hits].some(hit => typeof hit !== 'boolean')) {
    throw new RangeError('Use a positive tempo, a swing share of 50–75%, and eight hits.');
  }
  const beat = 60 / tempo;
  const long = beat * ratio;
  const short = beat - long;
  const notes = hits.map((on, index) => ({
    on, straight: index * beat / 2, swung: Math.floor(index / 2) * beat + (index % 2) * long,
  }));
  return { beat, long, short, duration: 4 * beat, notes };
}

if (typeof document !== 'undefined') {
  const presets = { backbeat: '11101101', eighths: '11111111', offbeats: '01010101', quarters: '10101010' };
  const hits = Array.from(presets.backbeat, hit => hit === '1');
  const buttons = hits.map((on, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = index % 2 ? '&' : String(index / 2 + 1);
    button.setAttribute('aria-label', `Eighth note ${index + 1}`);
    button.addEventListener('click', () => {
      hits[index] = !hits[index];
      element('preset').value = '';
      update();
    });
    element('pattern').append(button);
    return button;
  });
  const getBar = () => swingBar(element('tempo').valueAsNumber, element('swing').valueAsNumber / 100, hits);
  const ms = seconds => `${Math.round(seconds * 1000)} ms`;
  const idle = 'Filled markers play. Toggle the pattern hits to make your own rhythm.';
  const plot = element('plot');
  let audio;
  let liveNodes = [];
  let animation;
  let session = 0;

  function update() {
    const tempo = element('tempo').valueAsNumber;
    const ratio = element('swing').valueAsNumber;
    const bar = getBar();
    element('tempo-value').value = `${tempo} BPM`;
    element('swing-value').value = `${ratio}:${100 - ratio}`;
    buttons.forEach((button, index) => button.setAttribute('aria-pressed', hits[index]));
    plot.replaceChildren();
    const x = time => 69 + 485 * time / bar.duration;
    for (let beat = 0; beat <= 4; beat++) {
      const px = x(beat * bar.beat);
      svg(plot, 'line', { x1: px, x2: px, y1: 61, y2: 286, class: 'grid' });
      svg(plot, 'text', { x: px, y: 43, 'text-anchor': 'middle', class: 'muted', 'font-size': 17 }, beat === 4 ? 'End' : `${beat + 1}`);
      svg(plot, 'text', { x: px, y: 324, 'text-anchor': 'middle', class: 'muted', 'font-size': 15 }, `${(beat * bar.beat).toFixed(2)} s`);
    }
    for (const [key, y, color] of [['straight', 128, 'var(--secondary)'], ['swung', 244, 'var(--warm)']]) {
      svg(plot, 'text', { x: 69, y: y - 31, 'font-size': 19, fill: color, style: 'fill: ' + color }, key === 'straight' ? 'Straight' : 'Swung');
      svg(plot, 'line', { x1: 69, x2: 554, y1: y, y2: y, class: 'axis' });
      for (const [index, note] of bar.notes.entries()) {
        const cx = x(note[key]);
        svg(plot, 'circle', { cx, cy: y, r: index % 2 ? 7 : 10, fill: note.on ? color : 'var(--plot)', stroke: color, 'stroke-width': 2, class: 'onset' });
      }
    }
    stats([['Beat', ms(bar.beat)], ['Long eighth', ms(bar.long)], ['Short eighth', ms(bar.short)]]);
    element('status').textContent = idle;
  }

  function stop() {
    session++;
    cancelAnimationFrame(animation);
    for (const node of liveNodes) node.stop();
    liveNodes = [];
    plot.querySelector('.playhead')?.remove();
    element('status').textContent = idle;
    element('stop').disabled = true;
  }

  async function play(mode) {
    stop();
    const request = session;
    try {
      audio ??= new AudioContext();
      await audio.resume();
      if (request !== session) return;
      const bar = getBar();
      const start = audio.currentTime + .04;
      for (const [index, note] of bar.notes.entries()) {
        if (!note.on) continue;
        const onset = start + note[mode];
        const tone = audio.createOscillator();
        const envelope = audio.createGain();
        tone.frequency.value = index % 2 ? 620 : 940;
        envelope.gain.setValueAtTime(.001, onset);
        envelope.gain.exponentialRampToValueAtTime(.16, onset + .004);
        envelope.gain.exponentialRampToValueAtTime(.001, onset + .075);
        tone.connect(envelope).connect(audio.destination);
        tone.start(onset);
        tone.stop(onset + .08);
        liveNodes.push(tone);
      }
      const playhead = svg(plot, 'line', { x1: 69, x2: 69, y1: 61, y2: 286, stroke: 'var(--accent)', 'stroke-width': 2, class: 'playhead' });
      element('status').textContent = `Playing ${mode} timing.`;
      element('stop').disabled = false;
      function frame() {
        const progress = (audio.currentTime - start) / bar.duration;
        if (progress >= 1) {
          stop();
          return;
        }
        const x = 69 + Math.max(0, progress) * 485;
        playhead.setAttribute('x1', x);
        playhead.setAttribute('x2', x);
        animation = requestAnimationFrame(frame);
      }
      animation = requestAnimationFrame(frame);
    } catch {
      stop();
      element('status').textContent = 'Audio is unavailable in this browser.';
    }
  }

  function change() {
    stop();
    update();
  }
  connect(change, ['tempo', 'swing']);
  element('preset').addEventListener('change', event => {
    const pattern = presets[event.target.value];
    if (!pattern) return;
    for (let index = 0; index < hits.length; index++) hits[index] = pattern[index] === '1';
    change();
  });
  element('pattern').addEventListener('click', stop);
  element('straight').addEventListener('click', () => play('straight'));
  element('swung').addEventListener('click', () => play('swung'));
  element('stop').addEventListener('click', stop);
  change();
  ready();
}

// Evaluate independent settings without repeatedly moving the live controls.
export function scenarioValue(x, v) {
  const bar = swingBar(v.tempo,x/100);
  return 1000*(bar.long-bar.beat/2);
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
  const control = document.getElementById('swing');
  const host = document.createElement('section');
  host.id = 'scenario-panel';
  host.setAttribute('aria-label', 'Offbeat delay (ms) by First eighth share (%)');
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
    <article><h2>Offbeat delay (ms)</h2><p>Compare delays relative to straight eighth notes. A faster tempo shortens the same swing delay.</p>
      <output aria-live="polite"></output><div></div>
      <small>Select a row to update the diagram. Bars start at zero. A dash marks an unavailable result.</small>
    </article>`;
  const list = root.querySelector('div');
  const status = root.querySelector('output');
  const format = value => Number.isFinite(value) ? String(Number(value.toPrecision(5))) : '—';
  function refresh() {
    const inputs = [...main.querySelectorAll('input[id],select[id]')];
    if (control.disabled || inputs.some(input => !input.disabled && (!input.validity.valid || (input.type === 'number' && !Number.isFinite(input.valueAsNumber))))) {
      status.textContent = control.disabled ? 'Enable First eighth share (%) to compare settings.' : 'Check the input values above.';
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
    const landmarks = [67];
    for (const x of landmarks) {
      if (x >= low && x <= high && !samples.some(y => Math.abs(x-y)<1e-9)) samples.push(x);
    }
    samples.sort((a,b) => a-b);
    const results = samples.map(calculate);
    const valid = results.filter(Number.isFinite);
    const min = Math.min(0,...valid), max = Math.max(0,...valid);
    const scale = 100 / (max-min || 1);
    const zero = -min * scale;
    status.textContent = 'First eighth share (%) · ' + format(current) + ' → ' + format(calculate(current));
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
      row.setAttribute('aria-label','First eighth share (%) ' + format(x) + ', Offbeat delay (ms) ' + format(y));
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
