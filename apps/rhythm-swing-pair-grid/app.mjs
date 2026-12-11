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
