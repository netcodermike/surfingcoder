export function measure(mode, baseline, reduced, days) {
  const key=mode==='Period kWh'?'kwh':'cost';
  const factor=mode==='Annual cost'?365/days:1;
  const rows=baseline.map((row,i)=>[row.name,Math.max(0,row[key]-reduced[i][key])*factor]).sort((a,b)=>b[1]-a[1]);
  const total=rows.reduce((s,[,n])=>s+n,0);
  if(!Number.isFinite(total))return {bars:[],note:'Projection exceeds the numeric range. Try smaller values.'};
  const format=n=>n.toLocaleString('en-US',{maximumFractionDigits:3})+(key==='kwh'?' kWh':'');
  return {bars:rows.map(([name,n])=>[name,total?n/total:0,format(n)]),
    note:'Savings · '+format(total)+'. Shares exclude unchanged fixed charges.'+(factor===1?'':' Assumes the same daily use and rate for 365 days.')};
}

let current = ['Annual cost','Period cost','Period kWh'][0];
export function display(...data) {
  const section = document.createElement('section');
  section.className = 'insight';
  const heading = document.createElement('h3');
  heading.textContent = 'Savings by appliance';
  const control = document.createElement('select');
  control.setAttribute('aria-label',heading.textContent);
  for (const name of ['Annual cost','Period cost','Period kWh']) control.add(new Option(name,name));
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
