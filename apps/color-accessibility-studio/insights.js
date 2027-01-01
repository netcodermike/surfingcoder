export function measure(mode, fg,bg,target,assess,format) {
  const levels=mode==='Full range'?[100,80,60,40,20]:[100,95,90,85,80];
  const bars=levels.map(opacity=>{
    const mix='#'+[1,3,5].map(i=>{
      const channel=color=>parseInt(color.slice(i,i+2),16);
      return Math.round((channel(fg)*opacity+channel(bg)*(100-opacity))/100).toString(16).padStart(2,'0');
    }).join('');
    const {ratio}=assess(mix,bg);
    return [opacity+'% · '+mix,ratio/21,format(ratio)+' · '+(ratio>=target?'Pass':'Fail'),mix];
  });
  return {bars,note:'8-bit sRGB blends over the chosen background. Bars show contrast out of 21. Target '+target+' to 1.'};
}

let current = ['Full range','Fine steps'][0];
export function display(...data) {
  const section = document.createElement('section');
  section.className = 'insight';
  const heading = document.createElement('h3');
  heading.textContent = 'Opacity test';
  const control = document.createElement('select');
  control.setAttribute('aria-label',heading.textContent);
  for (const name of ['Full range','Fine steps']) control.add(new Option(name,name));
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
