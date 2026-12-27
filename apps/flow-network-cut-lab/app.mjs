const edges = [[0, 1], [0, 2], [1, 2], [1, 3], [2, 3]];

export function maxFlow(capacities) {
  if (!Array.isArray(capacities) || capacities.length !== edges.length
      || edges.some((_,index) => !Number.isSafeInteger(capacities[index]) || capacities[index] < 0)
      || !Number.isSafeInteger(capacities[0] + capacities[1])) {
    throw new RangeError('Use five nonnegative whole capacities and a safe total source capacity.');
  }
  const augmentations = [];
  const residual = Array.from({ length: 4 }, () => Array(4).fill(0));
  edges.forEach(([from, to], index) => { residual[from][to] = capacities[index]; });
  let total = 0;
  while (true) {
    const parent = [-1, -1, -1, -1];
    parent[0] = 0;
    const queue = [0];
    for (let index = 0; index < queue.length; index++) {
      const from = queue[index];
      for (let to = 0; to < 4; to++) {
        if (parent[to] === -1 && residual[from][to] > 0) {
          parent[to] = from;
          queue.push(to);
        }
      }
    }
    if (parent[3] === -1) {
      const flows = edges.map(([from, to], index) => capacities[index] - residual[from][to]);
      const cut = edges.flatMap(([from, to], index) => parent[from] !== -1 && parent[to] === -1 ? [index] : []);
      return { total, flows, cut, sourceSide: queue, augmentations };
    }
    const path = [3];
    for (let to = 3; to !== 0; to = parent[to]) path.push(parent[to]);
    path.reverse();
    let increment = Infinity;
    for (let index = 1; index < path.length; index++) {
      increment = Math.min(increment, residual[path[index-1]][path[index]]);
    }
    for (let index = 1; index < path.length; index++) {
      const from = path[index-1], to = path[index];
      residual[from][to] -= increment;
      residual[to][from] += increment;
    }
    total += increment;
    augmentations.push({ path, increment, total });
  }
}

if (typeof document !== 'undefined') {
  const context = document.querySelector('canvas').getContext('2d');
  const positions = [[108, 205], [380, 87], [380, 320], [652, 205]];
  const labels = ['Source', 'A', 'B', 'Sink'];
  const inputs = [...document.querySelectorAll('#settings input')];

  function render() {
    const capacities = inputs.map(input => Number(input.value));
    const { total, flows, cut, sourceSide, augmentations } = maxFlow(capacities);
    context.clearRect(0, 0, context.canvas.width, context.canvas.height);
    context.font = 'bold 20px system-ui';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    for (const [index, [from, to]] of edges.entries()) {
      const [ax, ay] = positions[from], [bx, by] = positions[to];
      const length = Math.hypot(bx - ax, by - ay);
      const dx = (bx - ax) / length, dy = (by - ay) / length;
      const tipX = bx - dx * 45, tipY = by - dy * 45;
      const color = cut.includes(index) ? '#ffbd7c' : '#a58bc9';
      context.strokeStyle = color;
      context.fillStyle = color;
      context.lineWidth = cut.includes(index) ? 4 : 2.5;
      context.beginPath(); context.moveTo(ax, ay); context.lineTo(tipX, tipY); context.stroke();
      context.beginPath(); context.moveTo(tipX, tipY);
      context.lineTo(tipX - dx * 15 - dy * 6, tipY - dy * 15 + dx * 6);
      context.lineTo(tipX - dx * 15 + dy * 6, tipY - dy * 15 - dx * 6);
      context.closePath(); context.fill();
      context.fillText(`${flows[index]} / ${capacities[index]}`, (ax + bx) / 2 - dy * 24, (ay + by) / 2 + dx * 24);
      document.querySelector(`#${inputs[index].id}-value`).textContent = capacities[index];
    }
    for (const [index, [x, y]] of positions.entries()) {
      context.fillStyle = sourceSide.includes(index) ? '#39786b' : '#563e76';
      context.strokeStyle = '#d7bee9';
      context.lineWidth = 2;
      context.beginPath(); context.arc(x, y, 44, 0, 2 * Math.PI); context.fill(); context.stroke();
      context.fillStyle = '#fbf0ff'; context.fillText(labels[index], x, y);
    }
    document.querySelector('#reading').textContent = `Maximum flow ${total} · minimum cut capacity ${cut.reduce((sum, i) => sum + capacities[i], 0)}`;
    document.querySelector('#cut').textContent = cut.length
      ? `Cut edges ${cut.map(index => edges[index].map(node => labels[node]).join(' → ')).join(', ')}`
      : 'The cut has no outgoing edges.';
    const steps = augmentations.map(({ path, increment, total }) => {
      const item = document.createElement('li');
      item.textContent = path.map(node => labels[node]).join(' → ') + ' · +' + increment + ' · total ' + total;
      return item;
    });
    document.querySelector('#flow-steps').replaceChildren(...steps);
    document.querySelector('#flow-empty').hidden = Boolean(steps.length);
  }
  document.querySelector('#settings').addEventListener('input', render);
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
  mountComparison("Capacity studies", "Raise a single edge capacity. Did it increase throughput or just move the bottleneck?", () => {
    const edges = ['source-a','source-b','a-b','a-sink','b-sink'].map(value);
    const {total} = maxFlow(edges);
    return [read('reading'), 'Source → A, B: ' + edges.slice(0,2).join(', ') + ' · A → B: ' + edges[2] + ' · To sink: ' + edges.slice(3).join(', '), total, 'Throughput'];
  });
}
