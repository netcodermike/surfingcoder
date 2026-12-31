'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const seq=(n,f=i=>i)=>Array.from({length:n},(_,i)=>f(i));
const sum=xs=>xs.reduce((a,b)=>a+b,0);
const rect=(x,y,w,h,fill=grid,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}"/>`;

const lesson = {
  title: "Orientation gallery",
  intro: "Turn or reflect a grid shape. Compare every distinct orientation and the boundary of its cells.",
  fields: [
    ["Quarter turns", 1, 0, 3],
    ["Shape", "F pentomino", ["F pentomino", "L tetromino", "Square", "Cross", "Z tetromino", "Ring"]],
    ["Mirror", "Original", ["Original", "Reflected"]]
  ],
  run(turns,shape,mirror) {
    const rows={'F pentomino':['.##','##.','.#.'],'L tetromino':['#.','#.','##'],Square:['##','##'],Cross:['.#.','###','.#.'],'Z tetromino':['##.','.##'],Ring:['###','#.#','###']}[shape];
    const seed=rows.flatMap((row,y)=>[...row].flatMap((ch,x)=>ch==='#'?[[x,y]]:[]));
    function turn(cells,n,flip) {
      const pts=cells.map(([x,y])=>{
        if(flip)x=-x;
        for(let i=0;i<n;i++)[x,y]=[-y,x];
        return [x,y];
      });
      const a=Math.min(...pts.map(p=>p[0])),b=Math.min(...pts.map(p=>p[1]));
      return pts.map(([x,y])=>[x-a,y-b]).sort(([i,j],[k,l])=>i-k||j-l);
    }
    const cells=turn(seed,turns,mirror==='Reflected');
    const versions=seq(8,i=>turn(cells,i%4,i>=4)), unique=xs=>[...new Map(xs.map(v=>[JSON.stringify(v),v])).values()];
    const all=unique(versions),rotations=unique(versions.slice(0,4)).length,orientations=all.length;
    const perimeter=sum(cells.map(([x,y])=>4-cells.filter(([a,b])=>Math.abs(x-a)+Math.abs(y-b)===1).length));
    let art='';
    all.forEach((v,i)=>{
      const cols=Math.min(4,all.length), size=cols===1?75:34;
      const ox=340+(i%cols-(cols-1)/2)*160-size*(1+Math.max(...v.map(p=>p[0])))/2;
      const oy=(all.length<=4?155:80+150*Math.floor(i/4))-size*(1+Math.max(...v.map(p=>p[1])))/2;
      v.forEach(([x,y])=>art+=rect(ox+size*x,oy+size*y,size-2,size-2,i?purple:mint));
    });
    return {input:{cells,includeGeometry:true},check:{rotations,orientations,perimeter},art,
      cards:[['Rotations',rotations],['Distinct views',orientations],['Perimeter',perimeter]],
      note:'Mint shows your selection. Purple shows its other views. The perimeter includes edges around holes.',
      table:[['View','Normalized cells'],...all.map((v,i)=>[i+1,v.map(p=>p.join(',')).join('  ·  ')])]};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
