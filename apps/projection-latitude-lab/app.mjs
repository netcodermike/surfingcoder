const radians = degrees => degrees * Math.PI / 180;

export function distortion(latitude) {
  if (!Number.isFinite(latitude) || Math.abs(latitude) >= 90) throw new RangeError('Latitude must be strictly between the poles.');
  const cosine = Math.cos(radians(latitude));
  return {
    mercator: { horizontal: 1 / cosine, vertical: 1 / cosine, area: 1 / cosine ** 2 },
    equalArea: { horizontal: 1 / cosine, vertical: cosine, area: 1 },
  };
}

if (typeof document !== 'undefined') {
  const context = document.querySelector('canvas').getContext('2d');
  const latitude = document.querySelector('#latitude');
  const reference = document.querySelector('#reference');
  const reading = document.querySelector('#reading');
  const mercatorY = degrees => Math.log(Math.tan(Math.PI / 4 + radians(degrees) / 2));
  const panels = [
    ['Mercator', 26, mercatorY, 'mercator', '#ddadfb'],
    ['Cylindrical equal-area', 400, degrees => Math.sin(radians(degrees)), 'equalArea', '#89e3cf'],
  ];

  function render() {
    const angle = Number(latitude.value);
    const scales = distortion(angle);
    const referenceAngle = reference.valueAsNumber;
    const referenceScales = distortion(referenceAngle);
    const { width, height } = context.canvas;
    context.clearRect(0, 0, width, height);
    for (const [name, left, project, key, color] of panels) {
      const x = longitude => left + 165 + longitude / 180 * 155;
      const y = degrees => 214 - project(degrees) / project(82) * 140;
      context.fillStyle = '#241d32';
      context.fillRect(left, 56, 330, 318);
      context.fillStyle = color;
      context.font = 'bold 22px system-ui';
      context.fillText(name, left + 12, 38);
      context.strokeStyle = '#564567';
      context.lineWidth = 1;
      context.beginPath();
      for (let lat = -80; lat <= 80; lat += 20) {
        context.moveTo(x(-180), y(lat));
        context.lineTo(x(180), y(lat));
      }
      for (let lon = -180; lon <= 180; lon += 30) {
        context.moveTo(x(lon), y(82));
        context.lineTo(x(lon), y(-82));
      }
      context.stroke();
      context.strokeStyle = color;
      context.fillStyle = color + '53';
      context.lineWidth = 2.6;
      context.beginPath();
      context.moveTo(x(-180), y(angle));
      context.lineTo(x(180), y(angle));
      context.stroke();
      const scale = scales[key];
      context.beginPath();
      context.ellipse(x(0), y(angle), 12 * scale.horizontal, 12 * scale.vertical, 0, 0, 2 * Math.PI);
      context.fill();
      context.stroke();
      const compare = referenceScales[key];
      context.save();
      context.setLineDash([6, 4]);
      context.strokeStyle = '#ffca7d';
      context.beginPath();
      context.moveTo(x(-180), y(referenceAngle));
      context.lineTo(x(180), y(referenceAngle));
      context.stroke();
      context.beginPath();
      context.ellipse(x(0), y(referenceAngle), 12 * compare.horizontal, 12 * compare.vertical, 0, 0, 2 * Math.PI);
      context.stroke();
      context.restore();
      context.fillStyle = '#e2d5ea';
      context.font = '18px system-ui';
      context.fillText(`Relative area ×${scale.area.toFixed(2)}`, left + 12, 403);
    }
    document.querySelector('#latitude-value').textContent = `${angle}°`;
    document.querySelector('#reference-value').textContent = `${referenceAngle}°`;
    reading.textContent = `Area ×${scales.mercator.area.toFixed(2)} Mercator · ×1.00 equal-area`;
    document.querySelector('#reference-reading').textContent = `Reference at ${referenceAngle}° · Area ×${referenceScales.mercator.area.toFixed(2)} Mercator · ×1.00 equal-area`;
  }

  latitude.addEventListener('input', render);
  reference.addEventListener('input', render);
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
  mountComparison("Map distortion", "Compare how much extra map area the same patch occupies at two latitudes.", () => {
    const scale = 1 / Math.cos(value('latitude') * Math.PI / 180) ** 2;
    return [value('latitude') + '° · ' + ((scale-1)*100).toFixed(1) + '% excess area', read('reading'), scale, 'Mercator area factor'];
  });
}
