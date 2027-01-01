export function measure(mode, predictions) {
  const labels = new Map();
  for(const [actual,guess] of predictions){
    for (const key of [actual,guess]) if(!labels.has(key)) labels.set(key,{actual:0,guessed:0,hits:0});
    labels.get(actual).actual++;
    labels.get(guess).guessed++;
    if(actual===guess) labels.get(actual).hits++;
  }
  const bars = Array.from(labels,([name,item])=>{
    const n=mode==='Recall'?item.actual:item.guessed;
    return [name,n?item.hits/n:0,n?item.hits+' / '+n+' · '+(100*item.hits/n).toFixed(1)+'%':'No predictions'];
  });
  return {bars,note:mode+' on training data only. '+(mode==='Recall'?'Share of actual examples recovered.':'Share of predicted examples labeled correctly.')};
}

let current = ['Recall','Precision'][0];
export function display(...data) {
  const section = document.createElement('section');
  section.className = 'insight';
  const heading = document.createElement('h3');
  heading.textContent = 'Training score by class';
  const control = document.createElement('select');
  control.setAttribute('aria-label',heading.textContent);
  for (const name of ['Recall','Precision']) control.add(new Option(name,name));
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
