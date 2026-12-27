export function shadowOffset(height, elevation, azimuth) {
  if (![height, elevation, azimuth].every(Number.isFinite) || height < 0 || elevation <= 0 || elevation > 90) {
    throw new RangeError('Enter a nonnegative height, sun elevation above 0° through 90°, and a finite bearing.');
  }
  if (elevation === 90 || height === 0) return { distance: 0, east: 0, north: 0 };
  const radians = Math.PI / 180;
  const distance = height / Math.tan(elevation * radians);
  if (!Number.isFinite(distance)) throw new RangeError('The shadow offset exceeds the numeric range.');
  const bearing = azimuth % 360 * radians;
  return { distance, east: -distance * Math.sin(bearing), north: -distance * Math.cos(bearing) };
}

export function canopyOutline(width, depth, orientation = 0) {
  if (![width, depth, orientation].every(Number.isFinite) || width <= 0 || depth <= 0) {
    throw new RangeError('Use positive finite canopy dimensions and a finite orientation.');
  }
  const angle = orientation % 360 * Math.PI / 180, cosine = Math.cos(angle), sine = Math.sin(angle);
  const w = width / 2, d = depth / 2;
  return [[-w,-d], [w,-d], [w,d], [-w,d]].map(([x,y]) => [x * cosine + y * sine, y * cosine - x * sine]);
}

if (typeof document !== 'undefined') {
  const get = id => document.getElementById(id);
  const stage = document.querySelector('canvas'), ctx = stage.getContext('2d');
  const fields = ['width', 'depth', 'height', 'elevation', 'bearing', 'orientation'];
  function render() {
    const [width, depth, height, elevation, bearing, orientation] = fields.map(key => Number(get(key).value));
    fields.forEach((key, i) => { get(key + '-value').textContent = get(key).value + (i < 3 ? ' m' : '°'); });
    const { distance, east, north } = shadowOffset(height, elevation, bearing);
    const original = canopyOutline(width, depth, orientation);
    const shifted = original.map(([x, y]) => [x + east, y + north]);
    const spanX = 2 * Math.max(...original.map(([x]) => Math.abs(x))) + Math.abs(east);
    const spanY = 2 * Math.max(...original.map(([, y]) => Math.abs(y))) + Math.abs(north);
    const scale = Math.min((stage.width - 128) / spanX, (stage.height - 105) / spanY);
    const pixel = ([x, y]) => [stage.width / 2 + (x - east / 2) * scale, stage.height / 2 - (y - north / 2) * scale];
    ctx.clearRect(0, 0, stage.width, stage.height);
    ctx.strokeStyle = '#3b2d4f';
    ctx.lineWidth = 1;
    for (let x = 25; x < stage.width; x += 35) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, stage.height); ctx.stroke(); }
    for (let y = 25; y < stage.height; y += 35) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(stage.width, y); ctx.stroke(); }
    function polygon(points, stroke, fill, dashed = []) {
      ctx.beginPath();
      points.map(pixel).forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = stroke;
      ctx.setLineDash(dashed);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    polygon(shifted, '#caa1f9', '#b280e7a6');
    polygon(original, '#ffd59f', '#ffb47722', [6, 5]);
    ctx.beginPath();
    ctx.moveTo(...pixel([0, 0]));
    ctx.lineTo(...pixel([east, north]));
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = '#ffdfb7';
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#f4dcff';
    ctx.font = '700 16px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('↑ N', stage.width - 47, 37);
    get('reading').textContent = 'Shadow offset ' + distance.toFixed(2) + ' m';
    const fixed = value => (Math.abs(value) < .005 ? 0 : value).toFixed(2);
    get('offset').textContent = fixed(east) + ' m east · ' + fixed(north) + ' m north';
  }
  get('settings').addEventListener('input', render);
  get('settings').addEventListener('submit', event => event.preventDefault());
  get('reset-settings').addEventListener('click', () => { get('settings').reset(); render(); });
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
  mountComparison("Shade studies", "Compare east and north offsets as the sun moves across the sky.", () => {
    const {east,north,distance} = shadowOffset(value('height'),value('elevation'),value('bearing'));
    return [read('reading'), 'Bearing ' + value('bearing') + '° · elevation ' + value('elevation') + '° · east ' + east.toFixed(2) + ' m · north ' + north.toFixed(2) + ' m', distance, 'Shadow offset (m)'];
  });
}
