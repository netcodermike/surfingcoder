'use strict';
const compute = typeof module !== 'undefined' ? require('./core.js') : window.analyze;
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const sum=xs=>xs.reduce((a,b)=>a+b,0);
const fmt=x=>Number(x.toPrecision(6)).toString();
const ok=(v,message)=>{if(!v)throw Error(message);};
const dot=(x,y,r=5,fill=mint)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const rect=(x,y,w,h,fill=grid,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}"/>`;
const path=(points,color=mint,w=3,fill='none')=>`<polyline points="${points.map(p=>p.join(',')).join(' ')}" stroke="${color}" stroke-width="${w}" fill="${fill}" stroke-linecap="round" stroke-linejoin="round"/>`;

const lesson = {
  title: "Area balance",
  intro: "Shift a diagonal cut and slide a second piece to see how gaps and overlaps change total area.",
  fields: [
    ["Second piece offset", 0, -3, 3, 0.25],
    ["Cut at top", 4, 1, 9],
    ["Cut at bottom", 6, 1, 9]
  ],
  run(offset,top,bottom) {
    const target=[[0,0],[10,0],[10,6],[0,6]];
    const pieces=[{name:'Left',points:[[0,0],[bottom,0],[top,6],[0,6]]},
      {name:'Right',points:[[bottom+offset,0],[10,0],[10,6],[top+offset,6]]}];
    ok(top+offset>=0&&bottom+offset>=0&&top+offset<=10&&bottom+offset<=10,'Keep both shifted cut endpoints inside the target.');
    ok(top+bottom+2*offset<20,'The right piece must retain positive area.');
    const input={target,pieces,includeGeometry:true},z=compute(input),map=([x,y])=>[135+41*x,278-41*y];
    let art=rect(135,32,410,246,grid,0);
    z.breakdown.forEach((b,i)=>{
      const pts=pieces[i].points.map(map);
      art+=path([...pts,pts[0]],colors[i],3,colors[i]+'66')+dot(...map(b.centroid),7,ink);
    });
    return {input,check:{targetArea:z.targetArea,difference:z.difference},art,
      cards:[['Target area',60],['Piece sum',z.combinedArea],['Area difference',z.difference]],
      note:'White dots mark centroids. Negative differences indicate missing area and positive differences indicate excess. Equal totals alone do not prove a fit.',
      table:[['Piece','Area','Centroid'],...z.breakdown.map(b=>[b.name,b.area,b.centroid.map(fmt).join(', ')])]};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
