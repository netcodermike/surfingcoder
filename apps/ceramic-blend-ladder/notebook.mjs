// A notebook is scoped to this tab. Exported reports contain only text and CSS.
export function summarize(entries) {
  const labels = [...new Set(entries.flatMap(entry => Object.keys(entry.fields)))];
  return labels.map(label => {
    const values = entries.map(entry => entry.fields[label] ?? '—');
    return { label, values, changed: values.some(value => value !== values[0]) };
  });
}

export function difference(value, reference) {
  const parse = text => /^([+−-]?(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+))\s*(%|°|[a-zA-ZΩµ²³]+)?$/.exec(text.trim());
  const a = parse(value), b = parse(reference);
  if (!a || !b || a[2] !== b[2]) return '';
  const number = match => Number(match[1].replace('−','-').replaceAll(',',''));
  const change = Number((number(a)-number(b)).toPrecision(10));
  if (!Number.isFinite(change) || change === 0) return '';
  const suffix = a[2] === '%' ? ' pp' : a[2] ? ' '+a[2] : '';
  return (change > 0 ? '+' : '') + change + suffix;
}

const escapeText = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const cell = (text, tag = 'td') => '<'+tag+'>'+escapeText(text)+'</'+tag+'>';

export function tableMarkup(entries, changesOnly = false) {
  const rows = summarize(entries).filter(row => !changesOnly || row.changed);
  if (!rows.length) return '<p>No differences between these records.</p>';
  const header = entries.map((entry,index) => cell((index+1)+'. '+entry.name,'th')).join('');
  return '<table><thead><tr><th>Reading</th>'+header+'</tr></thead><tbody>'+
    rows.map(({label,values}) => '<tr>'+cell(label,'th')+values.map((value,i) => {
      const delta = difference(value,values[0]);
      const changed = i && value !== values[0];
      return '<td'+(changed ? ' class="changed"' : '')+'>'+escapeText(value)+
        (delta ? '<small>Δ '+escapeText(delta)+'</small>' : '')+'</td>';
    }).join('')+'</tr>').join('')+'</tbody></table>';
}

const guide = 'Changes are relative to the first column. Δ uses displayed values. pp means percentage points.';
export function report(title, entries) {
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<title>'+escapeText(title)+'</title><style>body{font:16px/1.45 system-ui;margin:3%}table{border-collapse:collapse;width:100%;table-layout:fixed}td,th{border:1px solid #aaa;padding:.45em;white-space:pre-wrap;overflow-wrap:anywhere;text-align:left;vertical-align:top}small{display:block;color:#075f54}.changed{background:#e7fbf7}tr{break-inside:avoid}@media print{@page{size:landscape}body{font-size:10pt}}</style>'+
    '<h1>'+escapeText(title)+'</h1><p>'+guide+'</p>'+tableMarkup(entries)+'</html>';
}

export function mountNotebook(title, hint, slug, collect) {
  const host = document.createElement('section');
  host.id = 'lab-notebook';
  host.setAttribute('aria-label',title);
  host.style.cssText = 'display:block;grid-column:1/-1;margin:1.2rem auto;min-width:0;box-sizing:border-box;width:100%';
  document.querySelector('main').append(host);
  const root = host.attachShadow({mode:'open'});
  root.innerHTML = `
    <style>
    article{font:1rem/1.45 system-ui;background:#221c2d;color:#f8f1ff;border:1px solid #564668;border-radius:16px;padding:clamp(14px,2vw,24px)}
    h2{font-size:1.25rem;margin:0}p{margin:.4rem 0 .8rem;color:#deceeb}
    form,nav{display:flex;align-items:center;gap:.65rem;flex-wrap:wrap}
    input,button{font:inherit;min-height:44px;box-sizing:border-box;border-radius:9px;padding:.5rem .8rem}
    input[type=text]{min-width:0;flex:1 1 13rem;border:1px solid #867399;background:#15111e;color:white}
    button{cursor:pointer;background:#d5afff;color:#190d28;font-weight:650;border:1px solid transparent}
    button.secondary{background:transparent;color:#f2deff;border-color:#89799b}
    button:disabled{opacity:.55;cursor:default}
    :focus-visible{outline:3px solid #ffd47f;outline-offset:2px}
    output{display:block;color:#99f0da;margin:.7rem 0}
    div{overflow:auto;max-height:32rem;scrollbar-color:#a482c6 #241a30}
    table{border-spacing:0;width:100%;font-variant-numeric:tabular-nums}
    th,td{padding:.65rem;border-bottom:1px solid #4c3c60;text-align:left;vertical-align:top;white-space:pre-wrap;overflow-wrap:anywhere;min-width:9rem;max-width:18rem}
    th{color:#e1c6ff;background:#30243e;position:sticky;left:0;min-width:6rem}
    thead th{top:0;z-index:2}thead th:first-child{z-index:3}
    .changed{background:#203639}small{display:block;color:#8af3d7}
    nav{margin-top:.9rem}@media(max-width:520px){th,td{padding:.42rem;min-width:6.5rem;font-size:.875rem}th:first-child{min-width:4.7rem}button{font-size:.9rem}}
    nav label{display:flex;align-items:center;gap:.4rem}input[type=checkbox]{width:1.2rem;accent-color:#c491fd}
    </style>
    <article><h2></h2><p></p>
    <form><label for="name">Record name</label><input id="name" type="text" maxlength="60" placeholder="Optional" autocomplete="off">
    <button>Save reading</button><button type="button" class="secondary" disabled>Download report</button></form>
    <output role="status">Save up to six readings in this tab. Download before leaving.</output>
    <div role="region" aria-label="Saved readings" tabindex="0"></div>
    <nav><label><input type="checkbox"> Changes only</label><button class="secondary">Remove last</button><button class="secondary">Use last as baseline</button></nav>
    </article>`;
  const find = selector => root.querySelector(selector);
  find('h2').textContent = title;
  find('p').textContent = hint;
  const entries = [];
  let sequence = 0;
  const [add, download, undo, baseline] = root.querySelectorAll('button');
  const input = find('#name'), status = find('output'), filter = find('input[type=checkbox]');
  const nav = find('nav'), display = find('div');
  function render() {
    const size = entries.length;
    nav.style.display = size ? 'flex' : 'none';
    display.hidden = !size;
    download.disabled = !size;
    baseline.disabled = filter.disabled = size < 2;
    if (size < 2) filter.checked = false;
    add.disabled = size >= 6;
    display.innerHTML = size ? tableMarkup(entries,filter.checked) : '';
    status.textContent = size ? size+'/6 saved. '+guide : 'Save up to six readings in this tab. Download before leaving.';
  }
  find('form').onsubmit = event => {
    event.preventDefault();
    if (entries.length >= 6) return;
    const fields = collect();
    if (!fields) {
      status.textContent = 'Complete the current settings and get a valid result first.';
      return;
    }
    sequence++;
    entries.push({name:input.value.trim() || 'Reading '+sequence,fields});
    input.value = '';
    render();
    display.scrollLeft = display.scrollWidth;
  };
  filter.onchange = render;
  undo.onclick = () => { entries.pop(); render(); };
  baseline.onclick = () => { entries.unshift(entries.pop()); render(); display.scrollLeft = 0; };
  download.onclick = () => {
    const blob = new Blob([report(title,entries)],{type:'text/html;charset=utf-8'});
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = slug+'-readings.html';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href),10000);
  };
  render();
}
