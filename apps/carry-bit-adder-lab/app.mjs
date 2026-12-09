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
