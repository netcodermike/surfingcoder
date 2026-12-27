const gravity = 9.81;
const radians = Math.PI / 180;

export function periods(length, degrees) {
  if (!Number.isFinite(length) || length <= 0 || !Number.isFinite(degrees) || Math.abs(degrees) >= 180) {
    throw new RangeError('Use a positive length and a release angle strictly between −180° and 180°.');
  }
  const small = 2 * Math.PI * Math.sqrt(length / gravity);
  let a = 1, b = Math.cos(degrees * radians / 2);
  for (let i = 0; i < 12 && Math.abs(a - b) > 1e-13; i++) {
    [a, b] = [(a + b) / 2, Math.sqrt(a * b)];
  }
  return { small, full: small / a };
}

export function simulate(length, degrees, steps = 900) {
  if (!Number.isInteger(steps) || steps < 1 || steps > 100000) throw new RangeError('Use 1 to 100000 simulation steps.');
  const period = periods(length, degrees).full;
  const dt = period / steps;
  const accel = theta => -gravity / length * Math.sin(theta);
  let theta = degrees * radians, velocity = 0;
  const result = [theta];
  for (let i = 0; i < steps; i++) {
    const v1 = velocity, a1 = accel(theta);
    const v2 = velocity + a1 * dt / 2, a2 = accel(theta + v1 * dt / 2);
    const v3 = velocity + a2 * dt / 2, a3 = accel(theta + v2 * dt / 2);
    const v4 = velocity + a3 * dt, a4 = accel(theta + v3 * dt);
    theta += dt / 6 * (v1 + 2 * v2 + 2 * v3 + v4);
    velocity += dt / 6 * (a1 + 2 * a2 + 2 * a3 + a4);
    result.push(theta);
  }
  return result;
}

export function linearAngle(initial, elapsed, period) {
  return initial * Math.cos(2 * Math.PI * (elapsed / period));
}

if (typeof document !== 'undefined') {
  const get = id => document.getElementById(id);
  const stage = document.querySelector('canvas'), ctx = stage.getContext('2d');
  const pivot = [stage.width / 2, 192], radius = 159;
  let cycle, period, smallPeriod, frame, elapsed = 0, smallElapsed = 0, timestamp;
  function draw() {
    const index = Math.floor(elapsed / period * (cycle.length - 1));
    const theta = cycle[index];
    ctx.clearRect(0, 0, stage.width, stage.height);
    ctx.beginPath();
    ctx.moveTo(...pivot);
    ctx.lineTo(pivot[0], pivot[1] + radius + 30);
    ctx.setLineDash([5, 7]);
    ctx.strokeStyle = '#9480aa';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(...pivot, radius, Math.PI / 2 - cycle[0], Math.PI / 2 + cycle[0]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#8063a4';
    ctx.stroke();
    if (get('show-linear').checked) {
      const reference = linearAngle(cycle[0], smallElapsed, smallPeriod);
      const [ghostX, ghostY] = [pivot[0] + radius * Math.sin(reference), pivot[1] + radius * Math.cos(reference)];
      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([5, 5]);
      ctx.moveTo(...pivot);
      ctx.lineTo(ghostX, ghostY);
      ctx.strokeStyle = '#7ee5cf';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(ghostX, ghostY, 20, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.restore();
      stage.dataset.linearAngle = (reference / radians).toFixed(4);
    } else {
      delete stage.dataset.linearAngle;
    }
    const bob = [pivot[0] + radius * Math.sin(theta), pivot[1] + radius * Math.cos(theta)];
    ctx.beginPath();
    ctx.moveTo(...pivot);
    ctx.lineTo(...bob);
    ctx.strokeStyle = '#e6bffa';
    ctx.lineWidth = 3;
    ctx.stroke();
    for (const [point, r, ink] of [[pivot, 7, '#dca4f3'], [bob, 16, '#ffd2a8']]) {
      ctx.beginPath(); ctx.arc(...point, r, 0, 2 * Math.PI); ctx.fillStyle = ink; ctx.fill();
    }
    ctx.font = '650 15px system-ui';
    ctx.fillStyle = '#dfc7ed';
    ctx.textAlign = 'center';
    ctx.fillText('Pivot', pivot[0], pivot[1] - 18);
    ctx.fillText((theta / radians).toFixed(1) + '°', bob[0], bob[1] + 34);
  }
  function pause() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    get('play').textContent = 'Play';
    get('play').setAttribute('aria-pressed', 'false');
  }
  function refresh() {
    const length = Number(get('length').value), angle = Number(get('angle').value);
    pause();
    elapsed = 0;
    smallElapsed = 0;
    const { full, small } = periods(length, angle);
    period = full;
    smallPeriod = small;
    cycle = simulate(length, angle);
    get('length-value').textContent = length.toFixed(2) + ' m';
    get('angle-value').textContent = angle + '°';
    get('reading').textContent = 'Nonlinear period ' + full.toFixed(3) + ' s';
    get('compare').textContent = 'Small-angle estimate ' + small.toFixed(3) + ' s · ' + ((full / small - 1) * 100).toFixed(1) + '% longer';
    draw();
  }
  function tick(now) {
    if (timestamp === undefined) timestamp = now;
    const delta = (now - timestamp) / 1000;
    elapsed = (elapsed + delta) % period;
    smallElapsed = (smallElapsed + delta) % smallPeriod;
    timestamp = now;
    draw();
    frame = requestAnimationFrame(tick);
  }
  get('play').addEventListener('click', () => {
    if (frame !== undefined) { pause(); return; }
    timestamp = undefined;
    get('play').textContent = 'Pause';
    get('play').setAttribute('aria-pressed', 'true');
    frame = requestAnimationFrame(tick);
  });
  get('reset-settings').addEventListener('click', () => { get('settings').reset(); refresh(); });
  get('settings').addEventListener('input', event => {
    if (event.target.id === 'show-linear') draw();
    else refresh();
  });
  get('settings').addEventListener('submit', event => event.preventDefault());
  window.addEventListener('pagehide', pause);
  refresh();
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
  mountComparison("Timing trials", "Hold the length fixed. Compare a small swing with a wide release over ten cycles.", () => {
    const t = periods(value('length'), value('angle')).full * 10;
    return [t.toFixed(3) + ' s for ten swings', value('length') + ' m · ' + value('angle') + '° · ' + read('reading'), t, 'Ten cycles (s)'];
  });
}
