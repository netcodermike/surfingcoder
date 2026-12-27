function gcd(a, b) { while (b) [a,b] = [b,a % b]; return a; }

export function geometry(ring, gear, offset) {
  if (!Number.isInteger(ring) || !Number.isInteger(gear) || ring > 144 || gear < 1 ||
      ring <= gear || !Number.isFinite(offset) || offset < 0 || offset > 1)
    throw Error('Choose a smaller gear than the ring and a pen offset from 0 to 100%');
  const turns = offset === 0 ? 1 : gear / gcd(ring, gear);
  const frequency = (ring - gear) / gear;
  function point(t) {
    return [(ring-gear)*Math.cos(t) + gear*offset*Math.cos(frequency*t),
            (ring-gear)*Math.sin(t) - gear*offset*Math.sin(frequency*t)];
  }
  return {turns, point, steps: Math.max(360, Math.ceil(160 * turns * Math.max(1,frequency)))};
}

if (typeof document !== 'undefined') {
  const find = id => document.getElementById(id);
  const ctx = find('drawing').getContext('2d');
  const progress = find('progress');
  const play = find('play-trace');
  let request = 0;

  function syncGear() {
    const gear = find('gear');
    gear.max = Math.min(100, find('ring').valueAsNumber - 1);
  }

  function stop() {
    cancelAnimationFrame(request);
    request = 0;
    play.textContent = 'Play trace';
  }

  play.addEventListener('click', () => {
    if (request) { stop(); return; }
    if (progress.valueAsNumber === 100) progress.value = 0;
    const startPercent = progress.valueAsNumber;
    const start = performance.now();
    play.textContent = 'Pause trace';
    const tick = now => {
      progress.value = Math.min(100, Math.floor(startPercent + (now - start) / 60));
      draw();
      if (progress.valueAsNumber >= 100) stop();
      else request = requestAnimationFrame(tick);
    };
    request = requestAnimationFrame(tick);
  });
  function draw() {
    const ring = Number(find('ring').value), gear = Number(find('gear').value);
    const offset = Number(find('offset').value), pct = Number(find('progress').value);
    find('ringValue').textContent = ring;
    find('gearValue').textContent = gear;
    find('offsetValue').textContent = offset + '%';
    find('progressValue').textContent = pct + '%';
    let model;
    try { model = geometry(ring, gear, offset/100); find('error').textContent = ''; }
    catch (error) { find('error').textContent = error.message; return; }
    const {width, height} = ctx.canvas;
    const scale = (height * 0.445) / ring;
    ctx.setTransform(1,0,0,1,0,0);
    ctx.fillStyle = '#121a24'; ctx.fillRect(0,0,width,height);
    ctx.setTransform(scale,0,0,-scale,width/2,height/2);
    function circle(x,y,r,color) {
      ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2);
      ctx.lineWidth = 1.5/scale; ctx.strokeStyle = color; ctx.stroke();
    }
    circle(0,0,ring,'#687e91');
    const end = 2*Math.PI*model.turns*pct/100;
    const segments = Math.max(1,Math.ceil(model.steps*pct/100));
    const gradient = ctx.createLinearGradient(-ring, -ring, ring, ring);
    gradient.addColorStop(0,'#57e3cd'); gradient.addColorStop(0.5,'#9daefb'); gradient.addColorStop(1,'#ffc296');
    ctx.beginPath();
    for (let i=0; i<=segments; i++) {
      const [x,y] = model.point(end*i/segments);
      if (i === 0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
    }
    ctx.lineWidth=2/scale; ctx.strokeStyle=gradient; ctx.stroke();
    const cx=(ring-gear)*Math.cos(end), cy=(ring-gear)*Math.sin(end);
    const [px,py]=model.point(end);
    if (find('guide').checked) {
      circle(cx,cy,gear,'#94a5b8');
      ctx.beginPath(); ctx.moveTo(cx,cy); ctx.lineTo(px,py); ctx.stroke();
      ctx.beginPath(); ctx.arc(px,py,4/scale,0,2*Math.PI); ctx.fillStyle='#ffd598'; ctx.fill();
    }
    find('reading').textContent = 'Closes after ' + model.turns + (model.turns === 1 ? ' orbit' : ' orbits') + ' of the gear center';
  }
  for (const id of ['gear','offset','guide']) find(id).addEventListener('input',draw);
  find('ring').addEventListener('input', () => { syncGear(); draw(); });
  progress.addEventListener('input', () => { stop(); draw(); });
  find('example').addEventListener('change', () => {
    const [ring, gear, offset] = find('example').value.split(',');
    stop();
    find('ring').value = ring; syncGear(); find('gear').value = gear; find('offset').value = offset; progress.value=100; draw();
  });
  syncGear();
  draw();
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
  mountComparison("Gear studies", "Compare closure for two gears on the same ring.", () => {
    const turns = geometry(value('ring'),value('gear'),value('offset')/100).turns;
    return [read('reading'), 'Ring ' + value('ring') + ' · gear ' + value('gear') + ' · offset ' + value('offset') + '% · drawn ' + value('progress') + '%', turns, 'Orbits to close'];
  });
}
