export const mix = (a, b, t) => a.map((value, index) => {
  const difference = b[index] - value;
  return Number.isFinite(difference) ? value + difference * t : (1-t)*value + t*b[index];
});
export function construction([a, b, c], t) {
  const left = mix(a, b, t), right = mix(b, c, t);
  return { left, right, point: mix(left, right, t) };
}

export function splitQuadratic(controls, t) {
  const {left, right, point} = construction(controls,t);
  return [[controls[0],left,point],[point,right,controls[2]]];
}

if (typeof document !== 'undefined') {
  const plot = document.querySelector('canvas');
  const context = plot.getContext('2d');
  const progress = document.querySelector('#progress');
  const handle = document.querySelector('#handle');
  const split = document.querySelector('#split-curve');
  const output = document.querySelector('#reading');
  const defaults = [[125, 324], [390, 52], [634, 294]];
  let controls = structuredClone(defaults);
  let dragging = false;
  const { width, height } = plot;
  function line(points, color, thickness, dashed = []) {
    context.beginPath();
    context.strokeStyle = color;
    context.lineWidth = thickness;
    context.setLineDash(dashed);
    points.forEach(([x, y], i) => i ? context.lineTo(x, y) : context.moveTo(x, y));
    context.stroke();
    context.setLineDash([]);
  }
  function dot(point, color, size) {
    context.beginPath();
    context.arc(...point, size, 0, 2 * Math.PI);
    context.fillStyle = color;
    context.fill();
  }
  function redraw() {
    const t = Number(progress.value) / 100;
    const { left, right, point } = construction(controls, t);
    context.clearRect(0, 0, width, height);
    for (let x = 20; x < width; x += 35) line([[x, 0], [x, height]], '#2e2541', 1);
    for (let y = 20; y < height; y += 35) line([[0, y], [width, y]], '#2e2541', 1);
    line(controls, '#817294', 2, [8, 7]);
    const curve = Array.from({ length: 101 }, (_, i) => construction(controls, i / 100).point);
    plot.dataset.length = curve.slice(1).reduce((sum, [x,y], i) =>
      sum + Math.hypot(x-curve[i][0], y-curve[i][1]), 0);
    if (split.checked) {
      for (const [segment, color] of splitQuadratic(controls,t).map((segment,i)=>[segment,['#86e8d2','#efccff'][i]])) {
        line(Array.from({length:61},(_,i)=>construction(segment,i/60).point),color,4);
        line(segment,color,1,[4,6]);
      }
    } else line(curve, '#efccff', 4);
    line([left, right], '#feb88f', 3);
    for (const midpoint of [left, right]) dot(midpoint, '#feb88f', 6);
    controls.forEach((p, i) => {
      dot(p, i === Number(handle.value) ? '#ffe19d' : '#b47bed', 11);
      context.fillStyle = '#f8eaff';
      context.font = '700 15px system-ui';
      context.fillText(['Start', 'Control', 'End'][i], Math.min(p[0] + 14, width - 62), p[1] + 6);
    });
    dot(point, '#ffdfad', 9);
    output.textContent = 't = ' + t.toFixed(2) + ' · Point (' + point.map(n => n.toFixed(1)).join(', ') + ')' +
      (split.checked ? ' · Left and right subcurves' : '');
  }
  function pointerPosition(event) {
    const screen = plot.getBoundingClientRect();
    return [(event.clientX - screen.left) * width / screen.width, (event.clientY - screen.top) * height / screen.height];
  }
  function move([x, y]) {
    controls[Number(handle.value)] = [Math.max(13, Math.min(width - 13, x)), Math.max(13, Math.min(height - 13, y))];
    redraw();
  }
  plot.addEventListener('pointerdown', event => {
    const anchor = pointerPosition(event);
    const index = controls.findIndex(point => Math.hypot(point[0] - anchor[0], point[1] - anchor[1]) <= 26);
    if (index < 0) return;
    handle.value = index;
    dragging = true;
    plot.setPointerCapture(event.pointerId);
    redraw();
  });
  plot.addEventListener('pointermove', event => { if (dragging) move(pointerPosition(event)); });
  plot.addEventListener('lostpointercapture', () => { dragging = false; });
  plot.addEventListener('keydown', event => {
    const shift = { ArrowUp: [0, -8], ArrowDown: [0, 8], ArrowLeft: [-8, 0], ArrowRight: [8, 0] }[event.key];
    if (!shift) return;
    event.preventDefault();
    move(controls[Number(handle.value)].map((value, index) => value + shift[index]));
  });
  progress.addEventListener('input', redraw);
  split.addEventListener('change', redraw);
  handle.addEventListener('change', redraw);
  document.querySelector('#reset').addEventListener('click', () => {
    controls = structuredClone(defaults);
    split.checked = false;
    progress.value = 45;
    handle.value = 1;
    redraw();
  });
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
  const plot = document.querySelector('main canvas');
  const field = id => document.getElementById(id);
  const read = id => field(id).textContent.trim();
  mountComparison("Curve measurements", "Move a handle and compare approximate path lengths at the same progress.", () => {
    const length = Number(plot.dataset.length);
    return [length.toFixed(1) + ' px along the full curve', read('reading'), length, 'Approximate path length (px)'];
  });
}
