export function measure(mode, source, cleaned, fields) {
  const data=mode==='Source rows'?source:cleaned;
  const counts=Array(fields.length+1).fill(0);
  for(const row of data) counts[fields.filter(key=>row[key]==='?').length]++;
  const bars=counts.map((n,i)=>[i+' unknown',data.length?n/data.length:0,n+' of '+data.length]);
  return {bars,note:mode+' · ' + (data.length?'Each row counts once. A known “no” is complete. '+counts[0]+' rows have every offering group recorded.':'No records to audit.')};
}

let current = ['Export rows','Source rows'][0];
export function display(...data) {
  const section = document.createElement('section');
  section.className = 'insight';
  const heading = document.createElement('h3');
  heading.textContent = 'Completeness audit';
  const control = document.createElement('select');
  control.setAttribute('aria-label',heading.textContent);
  for (const name of ['Export rows','Source rows']) control.add(new Option(name,name));
  control.value = current;
  const note = document.createElement('p');
  note.setAttribute('role','status');
  const chart = document.createElement('div');
  chart.className = 'insight-rows';
  const toggle = document.createElement('button');
  toggle.type = 'button';
  let expanded = false;
  function paint() {
    current = control.value;
    const result = measure(current,...data);
    note.textContent = result.note;
    chart.replaceChildren();
    toggle.hidden = result.bars.length <= 5;
    toggle.setAttribute('aria-expanded',String(expanded));
    toggle.textContent = expanded ? 'Show fewer' : 'Show all '+result.bars.length;
    for(const [name,fraction,value,color] of result.bars.slice(0,expanded ? undefined : 5)){
      const row = document.createElement('div');
      const label = document.createElement('span');
      const number = document.createElement('strong');
      const track = document.createElement('div');
      const bar = document.createElement('div');
      label.textContent = name;
      number.textContent = value;
      track.className = 'insight-track';
      bar.style.width = (100*Math.max(0,Math.min(1,fraction)))+'%';
      if(color) bar.style.background = color;
      track.append(bar);
      row.append(label,number,track);
      chart.append(row);
    }
  }
  control.onchange = paint;
  toggle.onclick = () => { expanded = !expanded; paint(); };
  section.append(heading,control,chart,note,toggle);
  paint();
  document.querySelector('.insight')?.remove();
  return section;
}
