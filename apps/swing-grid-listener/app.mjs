export function grid(tempo, swing, beats) {
  const length = 60/tempo;
  if (!Number.isFinite(tempo) || tempo <= 0 || !Number.isFinite(swing) || swing < 50 || swing > 75 ||
      !Number.isInteger(beats) || beats < 1 || beats > 128 || !Number.isFinite(length * beats)) {
    throw new RangeError('Use a positive finite tempo, 50–75% swing, and 1–128 beats.');
  }
  return Array.from({length:beats*2}, (_,i) => (Math.floor(i/2) + (i%2 ? swing/100 : 0))*length);
}

if (typeof document !== 'undefined') {
  const by = id => document.getElementById(id);
  const ctx = document.querySelector('canvas').getContext('2d');
  function paint() {
    const bpm = +by('tempo').value, swing = +by('swing').value;
    by('tempo-value').textContent = bpm;
    by('swing-value').textContent = swing + '%';
    by('reading').textContent = 'Offbeat delay ' + Math.round((swing/100-.5)*60000/bpm) + ' ms';
    ctx.fillStyle = '#191428';
    ctx.fillRect(0,0,760,368);
    ctx.font = '18px system-ui'; ctx.textAlign = 'left';
    ctx.fillStyle = '#e8d7f5';
    ctx.fillText('Straight eighths',44,65); ctx.fillText('Swung eighths',44,195);
    const x = beat => 48 + beat*82;
    for (let beat=0;beat<=8;beat++) {
      ctx.strokeStyle = beat%4===0 ? '#7d6294' : '#493b58';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x(beat),82); ctx.lineTo(x(beat),293); ctx.stroke();
      if (beat<8) ctx.fillText(String(beat%4+1),x(beat)-5,322);
    }
    for (const [y,amount] of [[116,50],[247,swing]]) {
      grid(bpm,amount,8).forEach((second,index) => {
        const left = x(second*bpm/60);
        ctx.fillStyle = index%2 ? '#f5c77f' : '#a991f2';
        ctx.fillRect(left-4,y-(index%2 ? 10 : 17),8,index%2 ? 24 : 40);
      });
    }
  }

  let audio;
  let playback;
  async function play() {
    if (playback) return;
    const button = by('listen');
    button.disabled = true;
    playback = true;
    try {
      audio ??= new AudioContext();
      await audio.resume();
      const tempo = +by('tempo').value, swing = +by('swing').value;
      const start = audio.currentTime + .05;
      const section = 8*60/tempo;
      const mode = by('playback-mode').value;
      const parts = mode === 'straight' ? [50] : mode === 'swung' ? [swing] : [50, swing];
      by('playback-status').textContent = mode === 'compare' ? 'Playing straight, then swung.' : 'Playing ' + mode + '.';
      parts.forEach((amount, part) => grid(tempo,amount,8).forEach((offset,i) => {
        const when = start + part*section + offset;
        const click = audio.createOscillator(), gain = audio.createGain();
        click.frequency.value = i%8===0 ? 1050 : i%2 ? 590 : 810;
        gain.gain.setValueAtTime(i%2 ? .07 : .12, when);
        gain.gain.exponentialRampToValueAtTime(.001,when+.055);
        click.connect(gain).connect(audio.destination);
        click.onended = () => { click.disconnect(); gain.disconnect(); };
        click.start(when); click.stop(when+.06);
      }));
      setTimeout(() => {
        playback = false; button.disabled = false;
        by('playback-status').textContent = '';
      }, 1000*(parts.length*section+.13));
    } catch (error) {
      by('playback-status').textContent = 'Could not start audio: ' + error.message;
      playback = false;
      button.disabled = false;
    }
  }
  by('listen').addEventListener('click',play);
  by('settings').addEventListener('input',paint);
  paint();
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
  mountComparison("Groove studies", "Compare long and short eighth-note durations at different tempos.", () => {
    const beat = 60000/value('tempo'), first = beat*value('swing')/100;
    return [first.toFixed(1) + ' / ' + (beat-first).toFixed(1) + ' ms', value('tempo') + ' BPM · ' + value('swing') + '% swing · ' + read('reading'), first, 'First subdivision (ms)'];
  });
}
