export function evolve(row, rule, wrap = false) {
  if (!Number.isInteger(rule) || rule < 0 || rule > 255 ||
      !Array.isArray(row) || !row.length || Array.from(row).some(value => value !== 0 && value !== 1))
    throw Error('Use a rule from 0 to 255 and a binary row');
  const last = row.length - 1;
  return row.map((center, x) => {
    const left = x > 0 ? row[x - 1] : wrap ? row[last] : 0;
    const right = x < last ? row[x + 1] : wrap ? row[0] : 0;
    return (rule >> (4 * left + 2 * center + right)) & 1;
  });
}

export function centerSeed(text, width) {
  if (!Number.isInteger(width) || width < 1 || typeof text !== 'string' || !/^[01]+$/.test(text) || text.length > width)
    throw Error('Enter 1 to ' + width + ' binary digits');
  const row = Array(width).fill(0);
  row.splice(Math.floor((width - text.length) / 2), text.length, ...Array.from(text, Number));
  return row;
}

if (typeof document !== 'undefined') {
  const find = id => document.getElementById(id);
  const columns = 101, cell = 7;
  const ctx = find('drawing').getContext('2d');
  function draw() {
    const rule = Number(find('rule').value);
    const generations = find('generations').valueAsNumber;
    const inspector = find('inspect-row');
    inspector.max = generations - 1;
    const inspected = inspector.valueAsNumber;
    find('generations-value').value = generations;
    find('inspect-value').value = inspected;
    find('ruleValue').textContent = rule;
    let row;
    try {
      row = centerSeed(find('seed').value.trim(), columns);
      find('error').textContent = '';
    } catch (error) { find('error').textContent = error.message; return; }
    if (ctx.canvas.height !== generations * cell) ctx.canvas.height = generations * cell;
    ctx.fillStyle = '#151824';
    ctx.fillRect(0, 0, columns * cell, generations * cell);
    let count = 0;
    let inspectedCount = 0;
    ctx.fillStyle = '#5a4e63';
    ctx.fillRect(0, inspected * cell, columns * cell, cell);
    for (let y = 0; y < generations; y++) {
      ctx.fillStyle = 'hsl(' + (165 + 82*y/generations) + ' 68% 72%)';
      for (let x = 0; x < columns; x++) {
        if (row[x]) {
          count++;
          if (y === inspected) inspectedCount++;
          ctx.fillRect(x*cell, y*cell, cell-1, cell-1);
        }
      }
      row = evolve(row, rule, find('edge').value === 'wrap');
    }
    find('reading').textContent = count.toLocaleString('en-US') + ' active cells over ' + generations + ' rows';
    find('row-reading').textContent = `Generation ${inspected} · ${inspectedCount} active cells`;
    ctx.canvas.dataset.density = 100 * count / (columns * generations);
    find('bits').textContent = rule.toString(2).padStart(8,'0');
  }
  for (const id of ['rule','seed','edge','generations','inspect-row']) find(id).addEventListener('input', draw);
  document.querySelectorAll('[data-rule]').forEach(button => button.addEventListener('click', () => {
    find('rule').value = button.dataset.rule;
    draw();
  }));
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
  const plot = document.querySelector('main canvas');
  const field = id => document.getElementById(id);
  const value = id => Number(field(id).value);
  const read = id => field(id).textContent.trim();
  mountComparison("Pattern density", "Compare the share of active cells under different rules or edge conditions.", () => {
    const density = Number(plot.dataset.density);
    return ['Rule ' + value('rule') + ' · ' + density.toFixed(2) + '% active', read('reading') + ' · ' + field('edge').value, density, 'Occupancy (percentage points)'];
  });
}
