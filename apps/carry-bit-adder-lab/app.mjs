export function addBits(a, b, width, carryIn = 0) {
  if (!Number.isInteger(width) || width < 2 || width > 16) throw new RangeError('Use a register width from 2 to 16.');
  if (carryIn !== 0 && carryIn !== 1) throw new RangeError('Carry-in must be zero or one.');
  const modulus = 2 ** width;
  if (![a, b].every(value => Number.isInteger(value) && value >= 0 && value < modulus)) {
    throw new RangeError('Each operand must be a whole number from 0 to ' + (modulus - 1) + '.');
  }
  const rows = [];
  let carry = carryIn;
  let result = 0;
  for (let bit = 0; bit < width; bit += 1) {
    const abit = a >> bit & 1;
    const bbit = b >> bit & 1;
    const total = abit + bbit + carry;
    const output = total % 2;
    rows.push({ abit, bbit, incoming: carry, output, outgoing: total >= 2 ? 1 : 0 });
    result += output * 2 ** bit;
    carry = rows.at(-1).outgoing;
  }
  const sign = modulus / 2;
  const signed = value => value >= sign ? value - modulus : value;
  return { rows, result, carry, signedA: signed(a), signedB: signed(b), signedResult: signed(result),
    signedOverflow: rows.at(-1).incoming !== carry };
}

if (typeof document !== 'undefined') {
  const get = id => document.getElementById(id);
  const plot = get('plot');
  const ns = 'http://www.w3.org/2000/svg';
  let progress = 0;
  function draw(tag, attrs, text) {
    const node = document.createElementNS(ns, tag);
    for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
    if (text !== undefined) node.textContent = text;
    plot.append(node);
  }
  function render() {
    const width = Number(get('width').value);
    const carryIn = Number(get('carry-in').checked);
    plot.replaceChildren();
    get('stats').replaceChildren();
    try {
      const result = addBits(get('a').valueAsNumber, get('b').valueAsNumber, width, carryIn);
      const keys = [['Carry in', 'incoming'], ['Operand A', 'abit'], ['Operand B', 'bbit'], ['Result', 'output'], ['Carry out', 'outgoing']];
      const side = Math.min(67, 440 / width);
      const start = 139 + (440 - side * width) / 2;
      for (const [index, [label]] of keys.entries()) {
        draw('text', { x: 108, y: 82 + index * 47, 'text-anchor': 'end', class: 'muted', 'font-size': 15 }, label);
      }
      result.rows.forEach((row, bit) => {
        const x = start + (width - 1 - bit) * side;
        const known = bit < progress;
        const active = bit === progress - 1;
        draw('text', { x: x + side / 2, y: 40, 'text-anchor': 'middle', class: 'muted', 'font-size': 13 }, 'bit ' + bit);
        for (const [index, [, key]] of keys.entries()) {
          const always = key === 'abit' || key === 'bbit';
          const y = 60 + index * 47;
          draw('rect', { x: x + 3, y, width: side - 6, height: 34, rx: 6,
            fill: active ? 'var(--panel)' : 'var(--plot)', stroke: active ? 'var(--accent)' : 'var(--line)' });
          draw('text', { x: x + side / 2, y: y + 24, 'text-anchor': 'middle',
            class: key === 'output' ? 'accent-text' : key.includes('ing') && key !== 'incoming' ? 'secondary-text' : '',
            'font-family': 'monospace', 'font-size': 23, opacity: always || known ? 1 : .45 },
          always || known ? row[key] : '·');
        }
      });
      draw('text', { x: 300, y: 334, class: 'muted', 'text-anchor': 'middle', 'font-size': 14 }, 'Most significant bit  ←  carry travels toward the left');
      const end = progress === width;
      for (const [label, value] of [
        ['Bits revealed', progress + ' / ' + width],
        ['Unsigned result', end ? result.result + (result.carry ? ' · wrap' : '') : '—'],
        ['Signed result', end ? result.signedResult + (result.signedOverflow ? ' · overflow' : '') : '—'],
      ]) {
        const item = document.createElement('div');
        for (const [tag, contents] of [['dt', label], ['dd', value]]) {
          const node = document.createElement(tag);
          node.textContent = contents;
          item.append(node);
        }
        get('stats').append(item);
      }
      if (end) {
        get('status').textContent = 'Carry-out ' + result.carry + ' · signed overflow ' +
          (result.signedOverflow ? 'yes' : 'no') + '. Signed operands are ' + result.signedA + ' and ' + result.signedB + '.';
      } else if (progress === 0) {
        get('status').textContent = 'Start at the rightmost column with carry-in ' + carryIn + '.';
      } else {
        const row = result.rows[progress - 1];
        get('status').textContent = 'Bit ' + (progress - 1) + ': ' + row.abit + ' + ' + row.bbit +
          ' + carry ' + row.incoming + ' gives result ' + row.output + ', carry-out ' + row.outgoing + '.';
      }
      get('next').disabled = end;
      get('all').disabled = end;
      get('back').disabled = progress === 0;
    } catch (error) {
      get('status').textContent = error.message;
      for (const id of ['back', 'next', 'all']) get(id).disabled = true;
    }
  }
  for (const id of ['a', 'b', 'width', 'carry-in']) get(id).addEventListener('input', () => {
    const max = 2 ** Number(get('width').value) - 1;
    for (const operand of ['a', 'b']) {
      const input = get(operand);
      input.max = max;
    }
    progress = 0;
    render();
  });
  get('next').addEventListener('click', () => { progress += 1; render(); });
  get('back').addEventListener('click', () => { progress -= 1; render(); });
  get('all').addEventListener('click', () => { progress = Number(get('width').value); render(); });
  render();
  document.documentElement.dataset.ready = 'true';
}

// Evaluate independent settings without repeatedly moving the live controls.
export function scenarioValue(x, v) {
  return addBits(v.a,x,Number(v.width),Number(v['carry-in'])).result;
}

export function sampleSettings(low, high, step) {
  if (![low, high, step].every(Number.isFinite) || step <= 0 || high < low) return [];
  const ticks = Math.floor((high - low) / step + 1e-9);
  const intervals = Math.min(6, ticks);
  return Array.from({length: intervals + 1}, (_, i) =>
    Number((low + Math.round(i * ticks / (intervals || 1)) * step).toPrecision(12)));
}

function mountScenarios() {
  const main = document.querySelector('main');
  if (!main) return;
  const control = document.getElementById('b');
  const host = document.createElement('section');
  host.id = 'scenario-panel';
  host.setAttribute('aria-label', 'Unsigned result after wrapping by Second operand');
  host.style.cssText = 'display:block;grid-column:1/-1;margin:1rem auto;min-width:0;width:100%;box-sizing:border-box';
  main.append(host);
  const root = host.attachShadow({mode:'open'});
  root.innerHTML = `
    <style>
      article{background:#201a2b;color:#f9f3ff;border:1px solid #544364;border-radius:16px;padding:clamp(14px,2vw,24px);font:1rem/1.45 system-ui}
      h2{font-size:1.2rem;margin:0}p{margin:.45rem 0 .9rem;color:#dfd2ef}
      output{display:block;color:#8ef1da;font-weight:650;margin:.5rem 0}
      div{display:grid;gap:5px}
      button{display:grid;grid-template-columns: minmax(4rem,15%) 1fr minmax(5.5rem,20%);align-items:center;gap:.4rem;background:#30283d;color:inherit;cursor:pointer;padding:.45rem .65rem;border:1px solid transparent;border-radius:8px;min-height:44px;font:inherit;font-variant-numeric:tabular-nums;text-align:left}
      button:hover,button[aria-pressed=true]{background:#433457;border-color:#d9aaff}
      button:focus-visible{outline:3px solid #ffcf80;outline-offset:1px}
      button:disabled{color:#c7bbcf;cursor:default}
      b{text-align:right;overflow-wrap:anywhere}
      span{position:relative;background:#181320;height:.85rem;border-radius:4px}
      i{position:absolute;top:0;height:100%;border-radius:4px;background:#79ddcc}
      em{position:absolute;top:-3px;bottom:-3px;width:1px;background:#eee1ff}
      small{display:block;margin-top:.8rem;color:#dbcaed}
      @media(max-width:460px){button{font-size:.875rem;padding:.4rem;grid-template-columns:3.5rem 1fr 5.1rem}}
    </style>
    <article><h2>Unsigned result after wrapping</h2><p>Watch the result drop when the sum crosses the selected bit width. Toggle carry-in to shift that boundary.</p>
      <output aria-live="polite"></output><div></div>
      <small>Select a row to update the diagram. Bars start at zero. A dash marks an unavailable result.</small>
    </article>`;
  const list = root.querySelector('div');
  const status = root.querySelector('output');
  const format = value => Number.isFinite(value) ? String(Number(value.toPrecision(5))) : '—';
  function refresh() {
    const inputs = [...main.querySelectorAll('input[id],select[id]')];
    if (control.disabled || inputs.some(input => !input.disabled && (!input.validity.valid || (input.type === 'number' && !Number.isFinite(input.valueAsNumber))))) {
      status.textContent = control.disabled ? 'Enable Second operand to compare settings.' : 'Check the input values above.';
      list.replaceChildren();
      return;
    }
    const settings = Object.fromEntries(inputs.map(input => [input.id,
      input.type === 'checkbox' ? input.checked : input.tagName === 'SELECT' ? input.value : input.valueAsNumber]));
    const calculate = x => {
      try { return scenarioValue(x, settings); }
      catch (error) {
        if (error instanceof RangeError) return null;
        throw error;
      }
    };
    const current = control.valueAsNumber;
    let low = Number(control.min), high = Number(control.max);
    const step = control.step === 'any' ? (high-low)/6 : Number(control.step || 1);
    const samples = sampleSettings(low,high,step);
    const landmarks = [high-settings.a-Number(settings['carry-in']),high-settings.a-Number(settings['carry-in'])+1];
    for (const x of landmarks) {
      if (x >= low && x <= high && !samples.some(y => Math.abs(x-y)<1e-9)) samples.push(x);
    }
    samples.sort((a,b) => a-b);
    const results = samples.map(calculate);
    const valid = results.filter(Number.isFinite);
    const min = Math.min(0,...valid), max = Math.max(0,...valid);
    const scale = 100 / (max-min || 1);
    const zero = -min * scale;
    status.textContent = 'Second operand · ' + format(current) + ' → ' + format(calculate(current));
    while (list.childElementCount > samples.length) list.lastChild.remove();
    samples.forEach((x,index) => {
      const y = results[index];
      const row = list.children[index] || document.createElement('button');
      if (!row.parentNode) {
        row.type = 'button';
        row.innerHTML = '<strong></strong><span><i></i><em></em></span><b></b>';
        list.append(row);
      }
      row.disabled = !Number.isFinite(y);
      row.setAttribute('aria-pressed',String(Math.abs(current-x)<1e-9));
      row.setAttribute('aria-label','Second operand ' + format(x) + ', Unsigned result after wrapping ' + format(y));
      row.querySelector('strong').textContent = format(x);
      row.querySelector('b').textContent = format(y);
      const bar = row.querySelector('i');
      const width = row.disabled ? 0 : Math.abs(y)*scale;
      bar.style.width = width + '%';
      bar.style.left = (y < 0 ? zero-width : zero) + '%';
      bar.style.background = y < 0 ? '#ffc185' : '#79ddcc';
      row.querySelector('em').style.left = zero + '%';
      row.onclick = () => {
        control.value = String(x);
        control.dispatchEvent(new Event('input',{bubbles:true}));
        control.dispatchEvent(new Event('change',{bubbles:true}));
      };
    });
  }
  let frame;
  function schedule() {
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; refresh(); });
  }
  for (const name of ['input','change','click','reset','pointerup']) main.addEventListener(name,schedule);
  main.addEventListener('pointermove', event => { if (event.buttons) schedule(); });
  refresh();
}

if (typeof document !== 'undefined') mountScenarios();
