export function hoopLayout({ diameter, margin, width, height, columns, rows, gap, offsetX = 0, offsetY = 0 }) {
  if (![diameter, margin, width, height, gap, offsetX, offsetY].every(Number.isFinite) ||
      diameter <= 0 || margin < 0 || margin >= diameter / 2 || width <= 0 || height <= 0 || gap < 0 ||
      ![columns, rows].every(value => Number.isInteger(value) && value >= 1))
    throw new RangeError('Use a positive hoop and motif size, a margin below the radius, and whole motif counts.');
  const totalWidth = width * columns + gap * (columns - 1);
  const totalHeight = height * rows + gap * (rows - 1);
  const usableRadius = diameter / 2 - margin;
  const farX = Math.abs(offsetX) + totalWidth / 2;
  const farY = Math.abs(offsetY) + totalHeight / 2;
  const requiredRadius = Math.hypot(farX, farY);
  if (!Number.isFinite(2 * (requiredRadius + margin))) throw new RangeError('Layout dimensions exceed numeric range.');
  const clearance = usableRadius - requiredRadius;
  return { totalWidth, totalHeight, usableRadius, clearance, fits: clearance >= -1e-9,
    farX, farY, minimumDiameter: 2 * (requiredRadius + margin) };
}

if (typeof document !== 'undefined') {
  const context = document.querySelector('canvas').getContext('2d');
  const settings = document.querySelector('#settings');
  const inputs = [...settings.querySelectorAll('input[type="range"]')];

  function render() {
    const options = Object.fromEntries(inputs.map(input => [input.id, Number(input.value)]));
    const { diameter, width, height, columns, rows, gap, offsetX, offsetY } = options;
    const layout = hoopLayout(options);
    const scale = 350 / Math.max(diameter, 2 * layout.farX + 14, 2 * layout.farY + 14);
    const cx = context.canvas.width / 2, cy = context.canvas.height / 2;
    context.clearRect(0, 0, context.canvas.width, context.canvas.height);
    const ring = (radius, color, dashes) => {
      context.setLineDash(dashes);
      context.strokeStyle = color;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(cx, cy, radius * scale, 0, 2 * Math.PI);
      context.stroke();
    };
    ring(diameter / 2, '#edbee8', []);
    ring(layout.usableRadius, '#8d76ac', [7, 6]);
    context.setLineDash([]);
    const left = cx + (offsetX - layout.totalWidth / 2) * scale;
    const top = cy + (offsetY - layout.totalHeight / 2) * scale;
    context.fillStyle = layout.fits ? '#8ce0c478' : '#ff899a80';
    context.strokeStyle = layout.fits ? '#a9e9d5' : '#ff9ba6';
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const x = left + column * (width + gap) * scale;
        const y = top + row * (height + gap) * scale;
        context.fillRect(x, y, width * scale, height * scale);
        context.strokeRect(x, y, width * scale, height * scale);
      }
    }
    for (const input of inputs) document.querySelector(`#${input.id}-value`).textContent = input.value;
    document.querySelector('#reading').textContent = layout.fits
      ? `Fits · ${Math.max(0, layout.clearance).toFixed(1)} mm clearance`
      : `Exceeds stitch area by ${Math.abs(layout.clearance).toFixed(1)} mm`;
    document.querySelector('#footprint').textContent = `${layout.totalWidth} × ${layout.totalHeight} mm · ${rows * columns} motifs`;
    document.querySelector('#minimum').textContent = 'Minimum hoop diameter · ' + Math.ceil(layout.minimumDiameter - 1e-9) + ' mm';
  }

  settings.addEventListener('input', render);
  document.querySelector('#center').addEventListener('click', () => {
    document.querySelector('#offsetX').value = document.querySelector('#offsetY').value = 0;
    render();
  });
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
  mountComparison("Hoop trials", "Compare usable edge clearance after moving or repeating a motif. Negative means overhang.", () => {
    const options = Object.fromEntries('diameter margin width height columns rows gap offsetX offsetY'.split(' ').map(key => [key,value(key)]));
    const {clearance} = hoopLayout(options);
    return [clearance.toFixed(2) + ' mm clearance', read('footprint') + ' · ' + read('minimum'), clearance, 'Clearance (mm)'];
  });
}
