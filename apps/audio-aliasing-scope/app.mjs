export function foldedFrequency(tone, rate) {
  if (!Number.isFinite(tone) || !Number.isFinite(rate) || rate <= 0) {
    throw new RangeError('Use a finite tone and positive sample rate.');
  }
  const remainder = tone % rate;
  if (remainder >= rate / 2 && remainder > 0) return remainder - rate;
  if (remainder < -rate / 2) return remainder + rate;
  return remainder || 0;
}

if (typeof document !== 'undefined') {
  const context = document.querySelector('canvas').getContext('2d');
  const tone = document.querySelector('#tone');
  const rate = document.querySelector('#rate');
  const listen = document.querySelector('#listen');
  const original = document.querySelector('#listen-original');
  const audioStatus = document.querySelector('#audio-status');
  let audio;
  let playing = false;

  function render() {
    const frequency = Number(tone.value), samplesPerSecond = Number(rate.value);
    const alias = foldedFrequency(frequency, samplesPerSecond);
    const { width, height } = context.canvas;
    const left = 42, right = width - 24, midpoint = height / 2 - 12;
    const limit = .035;
    const x = time => left + (right - left) * time / limit;
    const y = amplitude => midpoint - amplitude * 124;
    const signal = (hz, time) => Math.sin(2 * Math.PI * hz * time + Math.PI / 6);
    context.clearRect(0, 0, width, height);
    context.fillStyle = '#cfc0dc';
    context.font = '17px system-ui';
    context.strokeStyle = '#4f425f';
    context.lineWidth = 1;
    for (let mark = 0; mark <= 35; mark += 5) {
      context.beginPath(); context.moveTo(x(mark / 1000), 40); context.lineTo(x(mark / 1000), height - 60); context.stroke();
      context.fillText(`${mark} ms`, x(mark / 1000) - 22, height - 24);
    }
    context.beginPath(); context.moveTo(left, midpoint); context.lineTo(right, midpoint); context.stroke();
    for (const [hz, color] of [[frequency, '#b894f2'], [alias, '#6fe5cb']]) {
      context.strokeStyle = color;
      context.lineWidth = 2.8;
      context.beginPath();
      for (let px = left; px <= right; px++) {
        const time = limit * (px - left) / (right - left);
        if (px === left) context.moveTo(px, y(signal(hz, time)));
        else context.lineTo(px, y(signal(hz, time)));
      }
      context.stroke();
    }
    context.fillStyle = '#ffd189';
    for (let sample = 0; sample / samplesPerSecond <= limit; sample++) {
      const time = sample / samplesPerSecond;
      context.beginPath(); context.arc(x(time), y(signal(frequency, time)), 5, 0, 2 * Math.PI); context.fill();
    }
    document.querySelector('#tone-value').textContent = `${frequency} Hz`;
    document.querySelector('#rate-value').textContent = `${samplesPerSecond} Hz`;
    document.querySelector('#reading').textContent = `Apparent tone ${Math.abs(alias)} Hz · Nyquist limit ${samplesPerSecond / 2} Hz`;
    document.querySelector('#trace-key').textContent = 'Purple · input tone   |   Mint · reconstruction   |   Gold · samples';
    listen.disabled = playing || !alias || !window.AudioContext;
    original.disabled = playing || !window.AudioContext;
    listen.title = alias ? '' : 'Zero-frequency reconstruction has no audible pitch';
  }

  async function audition(mode) {
    const frequency = mode === 'Source' ? Number(tone.value) :
      Math.abs(foldedFrequency(Number(tone.value), Number(rate.value)));
    if (!frequency || playing) return;
    playing = true;
    render();
    try {
      audio ??= new AudioContext();
      await audio.resume();
      const oscillator = audio.createOscillator(), envelope = audio.createGain(), now = audio.currentTime;
      oscillator.frequency.value = frequency;
      envelope.gain.setValueAtTime(0, now);
      envelope.gain.linearRampToValueAtTime(.1, now + .03);
      envelope.gain.linearRampToValueAtTime(0, now + .45);
      oscillator.connect(envelope).connect(audio.destination);
      oscillator.onended = () => {
        oscillator.disconnect(); envelope.disconnect();
        playing = false;
        audioStatus.textContent = '';
        render();
      };
      oscillator.start(now);
      oscillator.stop(now + .46);
      audioStatus.textContent = mode + ' tone · ' + frequency + ' Hz';
    } catch {
      playing = false;
      audioStatus.textContent = 'Audio could not start.';
      render();
    }
  }
  listen.addEventListener('click', () => audition('Reconstructed'));
  original.addEventListener('click', () => audition('Source'));
  document.querySelector('#settings').addEventListener('input', render);
  render();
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
  mountComparison("Sampling margin", "Compare headroom below the Nyquist limit. Negative values indicate folding.", () => {
    const margin = value('rate')/2-value('tone');
    return [margin + ' Hz to Nyquist', read('reading') + ' · input ' + value('tone') + ' Hz', margin, 'Nyquist margin (Hz)'];
  });
}
