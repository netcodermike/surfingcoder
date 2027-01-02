'use strict';
const compute = typeof module !== 'undefined' ? require('./core.js') : window.analyze;
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const fmt=x=>Number(x.toPrecision(6)).toString();
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const dot=(x,y,r=5,fill=mint)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const rect=(x,y,w,h,fill=grid,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}"/>`;
const line=(x,y,X,Y,color=grid,w=2)=>`<line x1="${x}" y1="${y}" x2="${X}" y2="${Y}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
const path=(points,color=mint,w=3,fill='none')=>`<polyline points="${points.map(p=>p.join(',')).join(' ')}" stroke="${color}" stroke-width="${w}" fill="${fill}" stroke-linecap="round" stroke-linejoin="round"/>`;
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
  title: "Crop and fit preview",
  intro: "Resize a frame to compare contain and cover modes, inspect the crop and read exact placement offsets.",
  fields: [
    ["Frame width", 480, 160, 800, 10],
    ["Frame height", 360, 160, 600, 10],
    ["Source width", 640, 160, 1000, 10],
    ["Source height", 320, 160, 800, 10],
    ["Fit", "cover", ["contain", "cover"]]
  ],
  run(w,h,a,b,mode) {
    const input={source:[a,b],target:[w,h],mode},check=compute(input);
    const [rw,rh]=check.rendered;
    const k=Math.min(575/Math.max(w,rw),238/Math.max(h,rh));
    const frame=(u,v,c,fill)=>'<rect x="'+(340-u*k/2)+'" y="'+(147-v*k/2)+'" width="'+u*k+'" height="'+v*k+'" fill="'+fill+'" stroke="'+c+'" stroke-width="3"/>';
    let art=frame(w,h,mint,grid)+frame(rw,rh,purple,'#6952aa');
    const X=x=>340+rw*k*(x-.5),Y=y=>147+rh*k*(y-.5);
    art+=dot(X(.72),Y(.22),Math.min(rw,rh)*k*.09,gold);
    art+=path([[X(0),Y(.86)],[X(.32),Y(.31)],[X(.55),Y(.72)],[X(.73),Y(.49)],[X(1),Y(.88)],[X(1),Y(1)],[X(0),Y(1)]],blue,1,'#4185af');
    art+=frame(w,h,mint,'none')+txt(340,298,'Mint frame · '+w+' × '+h,mint);
    return {input,check,art,cards:[['Scale',fmt(check.scale)+'×'],['Crop X / side',fmt(check.cropPerSide[0])],['Crop Y / side',fmt(check.cropPerSide[1])]],
      table:[['Axis','Source','Rendered','Target','Offset'],...[0,1].map(i=>[i?'Y':'X',input.source[i],fmt(check.rendered[i]),input.target[i],fmt(check.offset[i])])],
      note:'The complete illustration stays visible for comparison. Anything outside the mint frame gets cropped. Gray strips inside the frame are padding.'};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
