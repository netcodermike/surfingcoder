export function endpoints(count, factor, phase = 0) {
  if (!Number.isInteger(count) || count < 2 || count > 2000 || ![factor, phase].every(Number.isSafeInteger)) {
    throw new RangeError('Choose 2–2,000 anchors and whole-number multipliers and offsets.');
  }
  const step = (factor % count + count) % count;
  const shift = (phase % count + count) % count;
  return Array.from({length:count}, (_, index) => (index * step + shift) % count);
}

if (typeof document !== 'undefined') {
  const by = id => document.getElementById(id);
  const canvas = document.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  function paint() {
    const count = +by('points').value, factor = +by('factor').value;
    const phase = by('phase');
    phase.max = count - 1;
    by('points-value').textContent = count;
    by('factor-value').textContent = factor;
    by('phase-value').textContent = phase.value;
    const center = [380,285], radius = 238;
    const ring = Array.from({length:count}, (_, i) => {
      const a = i/count * 2*Math.PI - Math.PI/2;
      return [center[0]+radius*Math.cos(a),center[1]+radius*Math.sin(a)];
    });
    const background = ctx.createRadialGradient(...center,16,...center,350);
    background.addColorStop(0,'#272545');
    background.addColorStop(1,'#151220');
    ctx.fillStyle = background;
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#73608a';
    ctx.beginPath(); ctx.arc(...center,radius,0,2*Math.PI); ctx.stroke();
    let threads = 0;
    endpoints(count,factor,+phase.value).forEach((destination,i) => {
      if (i === destination) return;
      threads++;
      ctx.strokeStyle = 'hsla('+(180 + i/count*245)+', 93%, 72%, .58)';
      ctx.beginPath(); ctx.moveTo(...ring[i]); ctx.lineTo(...ring[destination]); ctx.stroke();
    });
    by('reading').textContent = threads + ' threads from ' + count + ' anchors';
  }
  by('settings').addEventListener('input',paint);
  by('png').addEventListener('click',() => {
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png'); link.download = 'rosette.png'; link.click();
  });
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
  mountComparison("Thread studies", "Change the multiplier to see how many distinct anchors receive a thread endpoint.", () => {
    const targets = new Set(endpoints(value('points'),value('factor'),value('phase'))).size;
    return [targets + ' distinct target anchors', read('reading') + ' · factor ' + value('factor') + ' · phase ' + value('phase'), targets, 'Target anchors'];
  });
}
