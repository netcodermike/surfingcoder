export function measure(mode, model, index) {
  const match=model.documents[index].matches[parseInt(mode,10)-1];
  if(!match)return {bars:[],note:'No such neighbor at this cutoff. Try a lower rank or another document.'};
  const terms=model.vocab.map((name,k)=>[name,model.values[index][k]*model.values[match.index][k]])
    .filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]);
  const total=terms.reduce((s,[,v])=>s+v,0);
  const bars=terms.map(([name,v])=>[name,v/total,(100*v/total).toFixed(1)+'%']);
  return {bars,note:'Documents '+(index+1)+' and '+(match.index+1)+' · cosine '+match.similarity.toFixed(3)+'. Bars show each term’s share of the dot product. In the full map, the first document is the reference.'};
}

let current = ['1st neighbor','2nd neighbor','3rd neighbor'][0];
export function display(...data) {
  const section = document.createElement('section');
  section.className = 'insight';
  const heading = document.createElement('h3');
  heading.textContent = 'Shared terms';
  const control = document.createElement('select');
  control.setAttribute('aria-label',heading.textContent);
  for (const name of ['1st neighbor','2nd neighbor','3rd neighbor']) control.add(new Option(name,name));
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
