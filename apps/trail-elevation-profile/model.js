'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const fmt=x=>Number(x.toPrecision(6)).toString();
const ok=(v,message)=>{if(!v)throw Error(message);};
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const dot=(x,y,r=5,fill=mint)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const line=(x,y,X,Y,color=grid,w=2)=>`<line x1="${x}" y1="${y}" x2="${X}" y2="${Y}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
const numbers=(s,max=60)=>{
  const list=s.trim().split(/[ ,]+/);
  ok(list.length<=max && list.every(v=>/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(v) && Math.abs(Number(v))<=10000),'Use 1 to '+max+' numbers from −10000 to 10000, separated by spaces.');
  return list.map(Number);
};
function scale(xs,ys) {
  let a=Math.min(...xs), b=Math.max(...xs), c=Math.min(...ys), d=Math.max(...ys);
  if(a===b){a--;b++;}
  if(c===d){c--;d++;}
  const X=x=>88+555*(x-a)/(b-a), Y=y=>256-217*(y-c)/(d-c);
  const tick=x=>String(+x.toPrecision(3));
  let art='';
  for(let i=0;i<5;i++){
    const x=a+(b-a)*i/4, y=c+(d-c)*i/4;
    art+=line(88,Y(y),643,Y(y),grid,1)+txt(76,Y(y)+6,tick(y),sub,'end');
    art+=line(X(x),39,X(x),256,grid,1)+txt(X(x),286,tick(x));
  }
  return {X,Y,art};
}

const lesson = {
  title: "Trail profile and grade",
  intro: "Inspect climbs and descents on an evenly sampled route. Change the sample spacing to see which sections exceed a grade threshold.",
  fields: [
    ["Sample spacing · m", 250, 50, 1000, 25],
    ["Grade threshold · %", 10, 1, 30],
    ["Elevation samples · m", "130 149 152 186 220 210 182 190 225 244 268"]
  ],
  run(step,limit,s) {
    const v=numbers(s,36);
    ok(v.length>1,'Enter at least two elevations.');
    const points=v.map((y,i)=>[i*step,y]),{X,Y,art}=scale([0,points.at(-1)[0]],v);
    let gainMeters=0,lossMeters=0,highlight=0,drawing=art;
    const table=[['Start (m)','End (m)','Rise (m)','Grade']];
    for(let i=1;i<v.length;i++) {
      const rise=v[i]-v[i-1],grade=100*rise/step,steep=Math.abs(grade)>=limit;
      if(steep)highlight++;
      gainMeters+=Math.max(0,rise);lossMeters+=Math.max(0,-rise);
      const x=X(i*step),y=Y(v[i]);
      drawing+=line(X((i-1)*step),Y(v[i-1]),x,y,steep?gold:mint,5)+dot(x,y,4,ink);
      table.push([(i-1)*step,i*step,fmt(rise),fmt(grade)+'%']);
    }
    return {input:{points},check:{gainMeters,lossMeters},art:drawing,table,
      cards:[['Ascent',fmt(gainMeters)+' m'],['Descent',fmt(lossMeters)+' m'],['At threshold or above',highlight*step+' m']],
      note:'Distance versus elevation in meters. Gold marks sections with an absolute grade of at least '+limit+'%. The threshold only changes the highlight.'};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
