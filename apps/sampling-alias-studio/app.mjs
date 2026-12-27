export function signedAlias(signal, rate) {
  if (!Number.isFinite(signal) || signal < 0 || !Number.isFinite(rate) || rate <= 0) {
    throw new RangeError('Use a nonnegative finite signal frequency and a positive finite sample rate.');
  }
  const remainder = signal % rate;
  return remainder >= rate - remainder ? remainder - rate : remainder;
}

export function aliasFrequency(signal, rate) {
  return Math.abs(signedAlias(signal, rate));
}

function initialize() {
  const canvas = document.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const {width,height} = canvas;
  const tone = document.getElementById('tone');
  const rate = document.getElementById('rate');
  const phase = document.getElementById('phase');
  const plot = (source, color, dash=[]) => {
    ctx.beginPath();
    ctx.strokeStyle=color;
    ctx.lineWidth=2.4;
    ctx.setLineDash(dash);
    for(let i=0;i<=720;i++) {
      const fraction=i/720, x=24+fraction*(width-48), y=height/2-115*source(fraction);
      if(i===0)ctx.moveTo(x,y);
      else ctx.lineTo(x,y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  };
  function redraw() {
    const f=+tone.value, fs=+rate.value;
    const angle = phase.valueAsNumber * Math.PI / 180;
    const aliased = signedAlias(f, fs);
    const wave = (frequency, time) => Math.sin(2 * Math.PI * frequency * time + angle);
    ctx.fillStyle='#231a30';
    ctx.fillRect(0,0,width,height);
    ctx.strokeStyle='#5a4967';
    for(let i=0;i<=8;i++){
      const x=24+i/8*(width-48);
      ctx.beginPath(); ctx.moveTo(x,38); ctx.lineTo(x,height-36); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(24,height/2); ctx.lineTo(width-24,height/2); ctx.stroke();
    plot(t => wave(f, t), '#ae80e9');
    plot(t => wave(aliased, t), '#70d6df', [8, 5]);
    ctx.fillStyle='#ffc386';
    for(let i=0;i<=fs;i++) {
      const t=i/fs;
      ctx.beginPath();
      ctx.arc(24+t*(width-48),height/2-115*wave(f, t),5,0,Math.PI*2);
      ctx.fill();
    }
    for (const [id,val] of [['tone',f],['rate',fs]]) document.getElementById(id+'-value').value=val+' Hz';
    document.getElementById('phase-value').value = phase.value + '°';
    const nyquist = Math.abs(aliased) === fs / 2;
    document.getElementById('reading').textContent = 'Apparent frequency ' + Math.abs(aliased) + ' Hz.' +
      (nyquist ? ' At Nyquist, initial phase determines the observed amplitude.' : '');
  }
  document.getElementById('settings').addEventListener('input',redraw);
  redraw();
}
if (typeof document !== 'undefined') initialize();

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
  mountComparison("Folding trials", "Move the sample rate across twice the tone frequency. Compare the signed aliases.", () => {
    const alias = signedAlias(value('tone'),value('rate'));
    return ['Signed alias ' + alias + ' Hz', value('tone') + ' Hz at ' + value('rate') + ' samples/s · ' + value('phase') + '°', alias, 'Signed alias (Hz)'];
  });
}
