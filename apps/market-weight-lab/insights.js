export function measure(mode, rows, total) {
  const national=rows.reduce((n,row)=>n+row.nationwidePositives,0);
  const local=mode==='Division mix';
  if(!(local?total:national))return {bars:[],note:'No confirmed offerings for this benchmark.'};
  const bars=rows.map(row=>{
    const share=row.nationwidePositives/national;
    const value=local?row.dWeight:share;
    const gap=total&&national?100*(row.dWeight-share):null;
    return [row.key,value,(100*value).toFixed(1)+'%'+(gap===null?'':' · '+(gap>0?'+':'')+gap.toFixed(1)+' pp')];
  });
  return {bars,note:'Bars divide confirmed flags by all confirmed flags in that area. Gaps always show division minus national, in percentage points.'};
}

let current = ['Division mix','National mix'][0];
export function display(...data) {
  const section = document.createElement('section');
  section.className = 'insight';
  const heading = document.createElement('h3');
  heading.textContent = 'Offering mix benchmark';
  const control = document.createElement('select');
  control.setAttribute('aria-label',heading.textContent);
  for (const name of ['Division mix','National mix']) control.add(new Option(name,name));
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
