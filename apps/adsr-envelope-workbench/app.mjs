export function envelope(attack, decay, sustain, hold, release) {
  if (![attack, decay, hold, release].every(value => Number.isFinite(value) && value >= 0) ||
      !Number.isFinite(sustain) || sustain < 0 || sustain > 1 || !Number.isFinite(attack + decay + hold + release)) {
    throw new RangeError('Use finite nonnegative times and a sustain level from zero to one.');
  }
  const turn = attack + decay;
  return [[0, 0], [attack, 1], [turn, sustain], [turn + hold, sustain], [turn + hold + release, 0]];
}

export function stopWithFade(tone, level, time) {
  if (typeof level.cancelAndHoldAtTime === 'function') {
    level.cancelAndHoldAtTime(time);
  } else {
    const current = level.value;
    level.cancelScheduledValues(time);
    level.setValueAtTime(current, time);
  }
  const end = time + .02;
  level.linearRampToValueAtTime(0, end);
  tone.stop(end);
}

if (typeof document !== 'undefined') {
  const get = id => document.getElementById(id);
  const display = document.querySelector('canvas');
  const draw = display.getContext('2d');
  const ids = ['attack', 'decay', 'sustain', 'hold', 'release'];
  const phases = ['Attack', 'Decay', 'Hold', 'Release'];
  const colors = ['#af79e9', '#d398f3', '#f1b3d6', '#f6b995'];
  let audio, active;
  const presets = { pluck: [.03, .16, .18, .16, .18], swell: [.92, .3, .72, .87, .85], organ: [.04, .06, .92, .9, .09] };
  function points() {
    return envelope(...ids.map(id => Number(get(id).value)));
  }
  function redraw() {
    const data = points();
    const total = data.at(-1)[0];
    const floor = display.height - 50;
    const coords = data.map(([time, level]) => [58 + time / total * (display.width - 106), floor - level * (floor - 58)]);
    draw.clearRect(0, 0, display.width, display.height);
    draw.font = '600 14px system-ui';
    for (const level of [0, .25, .5, .75, 1]) {
      const y = floor - level * (floor - 58);
      draw.fillStyle = '#c2b1d1';
      draw.fillText(String(level), 17, y + 5);
      draw.fillStyle = '#4b3b60';
      draw.fillRect(56, y, display.width - 104, 1);
    }
    phases.forEach((phase, index) => {
      const [[x1, y1], [x2, y2]] = coords.slice(index, index + 2);
      draw.beginPath();
      draw.moveTo(x1, floor);
      draw.lineTo(x1, y1);
      draw.lineTo(x2, y2);
      draw.lineTo(x2, floor);
      draw.closePath();
      draw.fillStyle = colors[index] + '40';
      draw.fill();
      draw.beginPath();
      draw.moveTo(x1, y1);
      draw.lineTo(x2, y2);
      draw.strokeStyle = colors[index];
      draw.lineWidth = 4;
      draw.stroke();
      if (x2 - x1 >= 70) {
        draw.fillStyle = '#e5d8ec';
        draw.fillText(phase, (x1 + x2) / 2 - draw.measureText(phase).width / 2, floor + 27);
      }
    });
    for (const id of ids) {
      const value = Number(get(id).value);
      get(id + '-value').textContent = id === 'sustain' ? Math.round(value * 100) + '%' : value.toFixed(2) + ' s';
    }
    get('reading').textContent = 'Envelope length ' + total.toFixed(2) + ' seconds';
  }
  get('settings').addEventListener('input', redraw);
  get('settings').addEventListener('submit', event => event.preventDefault());
  get('preset').addEventListener('change', event => {
    const values = presets[event.target.value];
    if (values) ids.forEach((id, index) => { get(id).value = values[index]; });
    redraw();
  });
  get('settings').addEventListener('input', event => {
    if (ids.includes(event.target.id)) get('preset').value = '';
  });
  get('stop').addEventListener('click', () => {
    if (active) stopWithFade(active.tone, active.gain.gain, audio.currentTime);
    active = null;
    get('stop').disabled = true;
  });
  get('play').addEventListener('click', async () => {
    if (active) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) { get('reading').textContent = 'This browser cannot play Web Audio.'; return; }
    const play = get('play');
    play.disabled = true;
    try {
      audio ??= new Audio();
      await audio.resume();
      const tone = audio.createOscillator(), gain = audio.createGain(), data = points();
      const start = audio.currentTime + .04;
      tone.type = get('waveform').value;
      tone.frequency.value = Number(get('pitch').value);
      gain.gain.setValueAtTime(0, start);
      for (const [time, level] of data.slice(1)) gain.gain.linearRampToValueAtTime(level * .21, start + time);
      tone.connect(gain).connect(audio.destination);
      tone.onended = () => {
        tone.disconnect();
        gain.disconnect();
        if (tone === active?.tone) active = null;
        get('stop').disabled = !active;
        play.disabled = Boolean(active);
      };
      active = { tone, gain };
      get('stop').disabled = false;
      tone.start(start);
      tone.stop(start + data.at(-1)[0] + .03);
    } catch {
      get('reading').textContent = 'Audio could not start in this tab.';
      play.disabled = false;
    }
  });
  window.addEventListener('pagehide', () => { if (active) active.tone.stop(); });
  redraw();
}

// Freeze the rendered result rather than re-running a stochastic or animated model.
function mountComparison(title, suggestion, describe) {
  const plot = document.querySelector('main canvas');
  if (!plot) return;
  const host = document.createElement('section');
  host.setAttribute('aria-label', title);
  host.style.cssText = 'display:block;width:min(94%,68rem);margin:1rem auto 2rem;box-sizing:border-box';
  document.querySelector('main').after(host);
  const panel = host.attachShadow({mode:'open'});
  panel.innerHTML = `
    <style>
      :host{font:inherit}
      article{background:#211b2c;color:#faf6ff;border:1px solid #554569;border-radius:16px;padding:clamp(14px,2vw,24px)}
      h2{font-size:1.16rem;margin:0} p{margin:.5rem 0;color:#decfe9;line-height:1.5}
      nav,div{display:flex;gap:.65rem;flex-wrap:wrap;margin-top:.8rem}
      button{font:inherit;font-weight:650;cursor:pointer;min-height:44px;background:#d5acff;color:#211132;border:1px solid transparent;border-radius:9px;padding:.55rem 1rem}
      button+button{background:#93e8db}button:last-child{background:none;border-color:#806993;color:white}
      button:disabled{opacity:.45;cursor:default}button:focus-visible{outline:3px solid #ffe08e;outline-offset:3px}
      figure{flex:1 1 21rem;min-width:0;margin:0;background:#17131e;border-radius:10px;overflow:hidden}
      canvas{width:100%;height:auto;display:block}figcaption{padding:.8rem;overflow-wrap:anywhere;line-height:1.55;white-space:pre-line}
      b{color:#dfbaff}figure+figure b{color:#93e8db}
      output{display:block;margin-top:.7rem;font-size:.94em;overflow-wrap:anywhere}
    </style>
    <article><h2></h2><p></p>
      <nav aria-label="Capture controls"><button>Capture A</button><button disabled>Capture B</button><button disabled>Clear pair</button></nav>
      <output aria-live="polite"></output><div></div>
    </article>`;
  const find = selector => panel.querySelector(selector);
  find('h2').textContent = title;
  find('p').textContent = suggestion;
  const [first, second, clear] = panel.querySelectorAll('button');
  const results = find('div'), status = find('output');
  let baseline;
  function capture(slot) {
    const error = document.getElementById('error');
    if (error && error.textContent.trim() && !error.hidden) {
      status.textContent = 'Resolve the input error before capturing.';
      return;
    }
    const data = describe();
    const frame = document.createElement('canvas');
    frame.width = plot.width;
    frame.height = plot.height;
    frame.getContext('2d').drawImage(plot, 0, 0);
    frame.setAttribute('aria-hidden','true');
    const entry = document.createElement('figure');
    const caption = document.createElement('figcaption');
    const label = document.createElement('b');
    label.textContent = slot + '  ·  ' + data[0];
    caption.append(label, '\n' + data[1]);
    entry.append(frame, caption);
    if (slot === 'A') {
      baseline = data;
      results.replaceChildren(entry);
      second.disabled = clear.disabled = false;
      status.textContent = 'A saved. Change the experiment above, then capture B. A new A replaces both.';
    } else {
      if (results.children.length > 1) results.lastChild.remove();
      results.append(entry);
      const delta = data[2] - baseline[2];
      status.textContent = Number.isFinite(delta) && baseline[3] === data[3]
        ? 'B − A · ' + data[3] + ' ' + (delta > 0 ? '+' : '') + Number(delta.toPrecision(5))
        : 'Pair saved. Capture B again to try another variation.';
    }
  }
  first.onclick = () => capture('A');
  second.onclick = () => capture('B');
  clear.onclick = () => {
    results.replaceChildren();
    baseline = null;
    second.disabled = clear.disabled = true;
    status.textContent = 'Pair cleared. The active experiment is unchanged.';
  };
}

if (typeof document !== 'undefined') {
  const field = id => document.getElementById(id);
  const value = id => Number(field(id).value);
  const read = id => field(id).textContent.trim();
  mountComparison("Envelope studies", "Compare the area under two envelopes. This measures integrated gain, not loudness.", () => {
    const s = value('sustain');
    const area = (value('attack') + value('decay')*(1+s) + value('release')*s)/2 + value('hold')*s;
    return [area.toFixed(3) + ' gain-seconds', read('reading') + ' · sustain ' + s, area, 'Integrated gain (s)'];
  });
}
