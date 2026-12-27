export function fringeSpacing(pitch, angle, second = pitch) {
  if (![pitch,second].every(value => Number.isFinite(value) && value>0) || !Number.isFinite(angle)) {
    throw new RangeError('Use positive line pitches and a finite relative angle.');
  }
  const remainder = Math.abs(angle % 180);
  const half = Math.min(remainder,180-remainder) * Math.PI / 360;
  const firstRate=1/pitch, secondRate=1/second;
  const separation=Math.hypot((firstRate-secondRate)*Math.cos(half),(firstRate+secondRate)*Math.sin(half));
  return separation === 0 ? Infinity : 1 / separation;
}

function initialize() {
  const canvas = document.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const angleInput = document.getElementById('angle');
  const pitchInput = document.getElementById('pitch');
  const independent = document.getElementById('independent-pitch');
  const secondInput = document.getElementById('second-pitch');
  const {width, height} = canvas;
  function redraw() {
    const angle = +angleInput.value, pitch = +pitchInput.value;
    const second = independent.checked ? +secondInput.value : pitch;
    document.getElementById('second-pitch-label').hidden = !independent.checked;
    document.getElementById('second-pitch-value').value = second + ' px';
    const spacing = fringeSpacing(pitch, angle, second);
    ctx.fillStyle = '#211830';
    ctx.fillRect(0, 0, width, height);
    for (const [rotation, hue, screenPitch] of [[-angle/2, '#d6a0e6c9', pitch], [angle/2, '#89f2d9a3', second]]) {
      ctx.save();
      ctx.translate(width/2, height/2);
      ctx.rotate(rotation*Math.PI/180);
      ctx.strokeStyle = hue;
      ctx.lineWidth = Math.max(2, screenPitch*0.3);
      ctx.beginPath();
      for (let x = 0; x <= width; x += screenPitch) {
        ctx.moveTo(x,-width);
        ctx.lineTo(x,width);
        if (x) { ctx.moveTo(-x,-width); ctx.lineTo(-x,width); }
      }
      ctx.stroke();
      ctx.restore();
    }
    document.getElementById('angle-value').value = angle + '°';
    document.getElementById('pitch-value').value = pitch + ' px';
    document.getElementById('reading').textContent = Number.isFinite(spacing)
      ? 'Fringe spacing ' + spacing.toFixed(1) + ' px'
      : 'Parallel screens · no finite fringe spacing';
  }
  document.getElementById('settings').addEventListener('input', redraw);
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
  const read = id => field(id).textContent.trim();
  mountComparison("Fringe studies", "Compare fringe density as you change line spacing or relative angle.", () => {
    const pitch = value('pitch'), other = field('independent-pitch').checked ? value('second-pitch') : pitch;
    const density = 100 / fringeSpacing(pitch,value('angle'),other);
    return [density.toFixed(3) + ' cycles per 100 px', read('reading') + ' · ' + value('angle') + '° · pitches ' + pitch + ', ' + other, density, 'Cycles per 100 px'];
  });
}
