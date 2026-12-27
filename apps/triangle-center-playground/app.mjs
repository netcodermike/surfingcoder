const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export function triangleCenters([a, b, c]) {
  const centroid = a.map((value, i) => (value + b[i] + c[i]) / 3);
  const uEdge = b.map((value, i) => value - a[i]), vEdge = c.map((value, i) => value - a[i]);
  const scale = Math.max(...uEdge.map(Math.abs), ...vEdge.map(Math.abs));
  if (scale === 0) return { centroid, incenter: null, circumcenter: null, orthocenter: null };
  const u = uEdge.map(value => value / scale), v = vEdge.map(value => value / scale);
  const twiceCross = 2 * (u[0] * v[1] - u[1] * v[0]);
  if (Math.abs(twiceCross) < 1e-12) return { centroid, incenter: null, circumcenter: null, orthocenter: null };
  const uu = u[0] ** 2 + u[1] ** 2, vv = v[0] ** 2 + v[1] ** 2;
  const circumcenter = [a[0] + scale * (uu * v[1] - vv * u[1]) / twiceCross,
    a[1] + scale * (u[0] * vv - v[0] * uu) / twiceCross];
  const orthocenter = centroid.map((value, i) => 3 * value - 2 * circumcenter[i]);
  const lengths = [distance(u, v), Math.hypot(...v), Math.hypot(...u)];
  const perimeter = lengths.reduce((total, value) => total + value, 0);
  const incenter = a.map((value, i) => (lengths[0] * value + lengths[1] * b[i] + lengths[2] * c[i]) / perimeter);
  return { centroid, incenter, circumcenter, orthocenter, inradius: scale * Math.abs(twiceCross) / (2 * perimeter),
    circumradius: distance(a, circumcenter) };
}

export function eulerGeometry({ circumcenter, orthocenter, circumradius }) {
  if (!circumcenter || !orthocenter) return null;
  return {
    ninePointCenter: circumcenter.map((value, axis) => value / 2 + orthocenter[axis] / 2),
    ninePointRadius: circumradius / 2,
  };
}

if (typeof document !== 'undefined') {
  const get = id => document.getElementById(id);
  const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d');
  const presets = { acute: [[150, 329], [393, 70], [620, 350]], right: [[155, 334], [155, 90], [603, 334]], obtuse: [[136, 340], [288, 200], [640, 345]] };
  const colors = { centroid: '#efcbff', incenter: '#a8e5d1', circumcenter: '#f4afbc', orthocenter: '#ffcf97' };
  let vertices = structuredClone(presets.acute), drag = false;
  function circle(point, radius, color, fill = false) {
    if (!point || radius > 3000) return;
    ctx.beginPath();
    ctx.arc(...point, radius, 0, 2 * Math.PI);
    ctx.strokeStyle = ctx.fillStyle = color;
    if (fill) ctx.fill();
    else ctx.stroke();
  }
  function render() {
    const [[ax,ay],[bx,by],[cx,cy]] = vertices;
    canvas.dataset.area = Math.abs((bx-ax)*(cy-ay)-(by-ay)*(cx-ax))/2;
    canvas.dataset.points = vertices.map(p => p.map(Math.round).join(',')).join(' / ');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const centers = triangleCenters(vertices);
    ctx.lineWidth = 1.4;
    if (get('circles').checked) {
      circle(centers.circumcenter, centers.circumradius, '#f4afbc9c');
      circle(centers.incenter, centers.inradius, '#a8e5d196');
    }
    const euler = get('euler').checked ? eulerGeometry(centers) : null;
    get('euler-reading').hidden = !get('euler').checked;
    get('euler-reading').textContent = euler
      ? 'Nine-point center ' + euler.ninePointCenter.map(value => value.toFixed(1)).join(', ') +
        ' · radius ' + euler.ninePointRadius.toFixed(1)
      : 'The Euler line and nine-point circle need a noncollinear triangle.';
    if (euler) {
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(...centers.circumcenter);
      ctx.lineTo(...centers.orthocenter);
      ctx.strokeStyle = '#f0b77f';
      ctx.stroke();
      circle(euler.ninePointCenter, euler.ninePointRadius, '#f0b77f');
      ctx.setLineDash([]);
      circle(euler.ninePointCenter, 4, '#f0b77f', true);
    }
    ctx.beginPath();
    vertices.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    ctx.fillStyle = '#9873be40';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#c79de9';
    ctx.stroke();
    Object.entries(colors).forEach(([name, color], i) => {
      const point = centers[name];
      get(name).textContent = point ? point.map(n => Math.round(n)).join(', ') : 'Undefined';
      if (!point) return;
      circle(point, 7, color, true);
      ctx.fillStyle = color;
      ctx.font = '700 15px system-ui';
      ctx.fillText(['G', 'I', 'O', 'H'][i], point[0] + 10, point[1] - 5);
    });
    vertices.forEach((point, i) => {
      circle(point, 9, i === Number(get('vertex').value) ? '#ffd79e' : '#dd9ef6', true);
      ctx.fillStyle = '#e9c8f9';
      ctx.font = '700 15px system-ui';
      ctx.fillText('ABC'[i], Math.min(canvas.width - 18, point[0] + 13), point[1] + 5);
    });
    get('reading').textContent = centers.circumcenter ? 'Centers shown in canvas coordinates' : 'The vertices are collinear.';
  }
  function location(event) {
    const r = canvas.getBoundingClientRect();
    return [(event.clientX - r.left) * canvas.width / r.width, (event.clientY - r.top) * canvas.height / r.height];
  }
  function move(x, y) {
    vertices[Number(get('vertex').value)] = [Math.max(16, Math.min(canvas.width - 16, x)), Math.max(16, Math.min(canvas.height - 16, y))];
    render();
  }
  canvas.addEventListener('pointerdown', event => {
    const point = location(event);
    const hit = vertices.findIndex(p => distance(p, point) < 22);
    if (hit < 0) return;
    get('vertex').value = hit;
    drag = true;
    canvas.setPointerCapture(event.pointerId);
    render();
  });
  canvas.addEventListener('pointermove', event => { if (drag) move(...location(event)); });
  canvas.addEventListener('lostpointercapture', () => { drag = false; });
  canvas.addEventListener('keydown', event => {
    const step = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[event.key];
    if (!step) return;
    event.preventDefault();
    move(...vertices[Number(get('vertex').value)].map((value, index) => value + step[index]));
  });
  get('shape').addEventListener('change', () => { vertices = structuredClone(presets[get('shape').value]); render(); });
  get('vertex').addEventListener('change', render);
  get('circles').addEventListener('change', render);
  get('euler').addEventListener('change', render);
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
  const plot = document.querySelector('main canvas');
  const field = id => document.getElementById(id);
  const read = id => field(id).textContent.trim();
  mountComparison("Triangle measurements", "Drag a vertex and compare the enclosed area at the two positions.", () => {
    const area = Number(plot.dataset.area);
    return ['Area ' + area.toFixed(1) + ' px²', read('reading') + ' · ' + plot.dataset.points, area, 'Area (canvas px²)'];
  });
}
