'use strict';
const byId = id => document.getElementById(id);
const make = (tag, parent, text) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  parent.append(node);
  return node;
};
byId('subtitle').textContent = lesson.intro;
byId('plot-title').textContent = lesson.title;

const fields = lesson.fields.map(([name, initial, min, max, step], i) => {
  const row = make('label', byId('inputs'));
  const caption = make('span', row, name);
  const options = Array.isArray(min);
  const input = make(options ? 'select' : 'input', row);
  input.id = 'control-' + i;
  row.htmlFor = input.id;
  input.setAttribute('aria-label', name);
  if (options) {
    for (const option of min) make('option', input, option);
  } else if (min !== undefined) {
    Object.assign(input, {type:'range', min, max, step:step ?? 1});
    const value = make('output', caption);
    value.htmlFor.add(input.id);
    input.oninput = () => { value.textContent = input.value; };
  } else {
    input.maxLength = 500;
    input.spellcheck = false;
  }
  input.value = initial;
  return input;
});

let download;
function refresh() {
  fields.forEach(input => input.oninput?.());
  const args = fields.map(input => input.type === 'range' ? input.valueAsNumber : input.value);
  const status = byId('error');
  const graphic = byId('graphic');
  const stats = byId('stats');
  const details = byId('data');
  for (const node of [graphic, stats, details]) node.replaceChildren();
  try {
    const {art, cards, note, table, input, instructions, maximum, targetLimit} = lesson.run(...args);
    if (maximum !== undefined) {
      const old = fields[0].valueAsNumber;
      fields[0].max = maximum;
      if (old > maximum) return refresh();
      fields[0].oninput();
    }
    fields[2].max=targetLimit;
    fields[2].oninput();
    // Only drawing primitives produce markup. Labels are escaped by the SVG helper.
    graphic.innerHTML = '<svg viewBox="0 0 680 310" role="img" aria-labelledby="plot-title" aria-describedby="caption">' + art + '</svg>';
    for (const [label, value] of cards) {
      const box = make('div', stats);
      make('span', box, label);
      make('strong', box, value);
    }
    byId('caption').textContent = note;
    const report = make('table', details);
    for (const [i, row] of table.entries()) {
      const line = make('tr', report);
      for (const cell of row) make(i ? 'td' : 'th', line, cell);
    }
    download = input;
    byId('help').textContent = instructions || 'Save these settings as a JSON file to run in the command-line app.';
    byId('state').textContent = 'Live';
    status.hidden = true;
    byId('save').disabled = false;
  } catch (error) {
    byId('state').textContent = 'Check input';
    status.textContent = error.message;
    status.hidden = false;
    byId('save').disabled = true;
    byId('caption').textContent = 'Edit a value or reset to the example.';
    byId('help').textContent = '';
  }
}
byId('inputs').addEventListener('input', refresh);
byId('reset').onclick = () => {
  fields.forEach((field, i) => {
    if (field.type === 'range') field.max = lesson.fields[i][3];
    field.value = lesson.fields[i][1];
  });
  refresh();
};
byId('save').onclick = () => {
  const tsv = typeof download === 'string';
  const file = new Blob([tsv ? download : JSON.stringify(download, null, 2) + '\n'],
    {type:tsv ? 'text/tab-separated-values' : 'application/json'});
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = 'input.' + (tsv ? 'tsv' : 'json');
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
};
refresh();
