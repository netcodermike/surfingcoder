export function measure(mode, tree) {
  const leaves=[];
  function visit(node,path){
    if(!node.children){
      leaves.push([path||'Root',node.n,Math.min(node.positive,node.n-node.positive)]);
      return;
    }
    for(const child of node.children)visit(child.node,(path?path+' / ':'')+node.feature+' '+child.value);
  }
  visit(tree,'');
  const errors=leaves.reduce((sum,[,,n])=>sum+n,0);
  const bars=leaves.map(([path,n,missed])=>{
    const fraction=missed/((mode==='Error rate'?n:errors)||1);
    return [path,fraction,missed+' missed · '+(100*fraction).toFixed(1)+'%'];
  }).sort((a,b)=>b[1]-a[1]);
  return {bars,note:errors+' training errors. Rate uses each leaf’s sample count. Share uses errors across the whole tree. Neither measures future accuracy.'};
}

let current = ['Error rate','Error share'][0];
export function display(...data) {
  const section = document.createElement('section');
  section.className = 'insight';
  const heading = document.createElement('h3');
  heading.textContent = 'Leaf diagnostics';
  const control = document.createElement('select');
  control.setAttribute('aria-label',heading.textContent);
  for (const name of ['Error rate','Error share']) control.add(new Option(name,name));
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
