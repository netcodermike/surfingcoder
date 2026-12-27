export function transmitted(input, angle) {
  if (!Number.isFinite(input) || input < 0 || !Number.isFinite(angle)) throw new RangeError('Use a finite nonnegative intensity and finite angle.');
  const axis = angle % 180;
  return Math.abs(axis) === 90 ? 0 : input * Math.cos(axis * Math.PI / 180) ** 2;
}

export function targetAngles(percent) {
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) throw new RangeError('Use a target from 0 to 100 percent.');
  const first = Math.acos(Math.sqrt(percent / 100)) * 180 / Math.PI;
  return [first, 180 - first];
}

if (typeof document !== 'undefined') {
  const by = id => document.getElementById(id);
  const ctx = document.querySelector('canvas').getContext('2d');
  const angle = by('angle'), incoming = by('incoming');
  const target = by('transmission-target');
  function paint() {
    const a = +angle.value, start = +incoming.value, result = transmitted(start, a);
    by('angle-value').textContent = a + '°';
    by('incoming-value').textContent = start + '%';
    by('reading').textContent = result.toFixed(1) + '% transmitted';
    ctx.fillStyle = '#191428';
    ctx.fillRect(0, 0, 760, 410);
    for (const [x, radians, label] of [[190,0,'Incident polarization'],[570,a*Math.PI/180,'Filter axis']]) {
      ctx.strokeStyle = '#695775';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, 90, 43, 0, 2*Math.PI); ctx.stroke();
      ctx.strokeStyle = x < 300 ? '#fbcb8b' : '#ca9afa';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x - 33*Math.sin(radians),90 + 33*Math.cos(radians));
      ctx.lineTo(x + 33*Math.sin(radians),90 - 33*Math.cos(radians));
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.font = '17px system-ui';
      ctx.fillStyle = '#ead7f7';
      ctx.fillText(label,x,158);
    }
    const x = v => 77 + v*3.45, y = v => 346 - v*1.45;
    ctx.font = '15px system-ui';
    for (const level of [0,25,50,75,100]) {
      ctx.strokeStyle = '#40344d'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x(0),y(level)); ctx.lineTo(x(180),y(level)); ctx.stroke();
      ctx.fillStyle = '#d1bedc'; ctx.fillText(level+'%',45,y(level)+4);
    }
    for (const value of [0,45,90,135,180]) ctx.fillText(value+'°',x(value),373);
    ctx.strokeStyle = '#92dbc9'; ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i=0;i<=180;i++) ctx.lineTo(x(i),y(transmitted(start,i)));
    ctx.stroke();
    const targetPercent = target.valueAsNumber;
    const [first,second] = targetAngles(targetPercent);
    const targetY = y(start * targetPercent / 100);
    ctx.save();
    ctx.setLineDash([7,5]);
    ctx.strokeStyle = '#d7a4f8';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x(0),targetY); ctx.lineTo(x(180),targetY); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#d7a4f8';
    for (const solution of new Set([first,second])) {
      ctx.beginPath(); ctx.arc(x(solution),targetY,4,0,2*Math.PI); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#ffd18f';
    ctx.beginPath(); ctx.arc(x(a), y(result), 6, 0, 2*Math.PI); ctx.fill();
    by('target-value').value = targetPercent + '%';
    by('target-reading').textContent = `${targetPercent}% of the input at ${first.toFixed(1)}°${first === second ? '' : ` or ${second.toFixed(1)}°`}`;
  }
  by('settings').addEventListener('input', paint);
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
  mountComparison("Light balance", "Compare transmitted and blocked intensity as the analyzer rotates.", () => {
    const light = value('incoming'), out = transmitted(light,value('angle'));
    return [out.toFixed(2) + '% transmitted · ' + (light-out).toFixed(2) + '% blocked', 'Input ' + light + ' · angle ' + value('angle') + '°', out, 'Transmitted intensity (percentage points)'];
  });
}
