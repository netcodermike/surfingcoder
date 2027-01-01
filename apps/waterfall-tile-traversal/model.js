'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const ok=(v,message)=>{if(!v)throw Error(message);};
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const dot=(x,y,r=5,fill=mint)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const rect=(x,y,w,h,fill=grid,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}"/>`;
const line=(x,y,X,Y,color=grid,w=2)=>`<line x1="${x}" y1="${y}" x2="${X}" y2="${Y}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
const path=(points,color=mint,w=3,fill='none')=>`<polyline points="${points.map(p=>p.join(',')).join(' ')}" stroke="${color}" stroke-width="${w}" fill="${fill}" stroke-linecap="round" stroke-linejoin="round"/>`;
const numbers=(s,max=60)=>{
  const list=s.trim().split(/[ ,]+/);
  ok(list.length<=max && list.every(v=>/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(v) && Math.abs(Number(v))<=10000),'Use 1 to '+max+' numbers from −10000 to 10000, separated by spaces.');
  return list.map(Number);
};

const lesson = {
  title: "Downhill routes",
  intro: "Edit terrain heights and move the starting tile to trace a longest strictly downhill route and its elevation profile.",
  fields: [
    ["Start tile (row order)", 1, 1, 36],
    ["Height rows separated by /", "9 8 7 6 5 / 4 3 2 1 4 / 5 6 8 2 3 / 8 7 9 4 5"]
  ],
  run(tile,text) {
    const terrain=text.split('/').map(row=>numbers(row,6));
    const w=terrain[0].length,h=terrain.length;
    ok(h<=6&&terrain.every(row=>row.length===w&&row.every(v=>Number.isInteger(v)&&v>=0&&v<100)),'Use equal rows of 0–99 separated by /, up to 6 × 6.');
    const maximum=w*h,t=Math.min(maximum,tile)-1,start=[Math.floor(t/w),t%w];
    const memo=new Map();
    function best(y,x){
      const k=y*w+x;
      if(memo.has(k))return memo.get(k);
      let next=[];
      for(const [dy,dx] of [[-1,0],[0,-1],[0,1],[1,0]]){
        if(terrain[y+dy]?.[x+dx]<terrain[y][x]){
          const route=best(y+dy,x+dx);
          if(route.length>next.length)next=route;
        }
      }
      const result=[[y,x],...next];
      memo.set(k,result);
      return result;
    }
    const path=best(...start),tiles=path.length,heights=path.map(([y,x])=>terrain[y][x]),totalDrop=heights[0]-heights.at(-1);
    const size=270/Math.max(w,h),X=x=>30+(x+.5)*size,Y=y=>20+(y+.5)*size;
    let art=terrain.map((row,y)=>row.map((v,x)=>rect(X(x)-size/2,Y(y)-size/2,size-3,size-3,grid)).join('')).join('');
    const points=heights.map((n,i)=>[360+i*274/Math.max(1,tiles-1),243-172*(n-heights.at(-1))/(totalDrop||1)]);
    art+=txt(497,36,'Height by step',sub);
    path.forEach(([y,x],i)=>{
      if(i)art+=line(X(x),Y(y),X(path[i-1][1]),Y(path[i-1][0]),mint,5)+line(...points[i-1],...points[i],blue,3);
      art+=dot(...points[i],5,i?blue:gold);
    });
    terrain.forEach((row,y)=>row.forEach((v,x)=>{
      const i=path.findIndex(p=>p[0]===y&&p[1]===x);
      if(i>=0)art+=dot(X(x),Y(y),18,i?mint:gold);
      art+=txt(X(x),Y(y)+6,v,i<0?ink:night);
    }));
    art+=txt(360,282,heights[0],gold)+txt(634,282,heights.at(-1),mint);
    return {input:{grid:terrain,start},maximum,check:{totalDrop,tiles,heights,path},art,
      cards:[['Tiles',tiles],['Drop',totalDrop],['End height',heights.at(-1)]],
      table:[['Step','Row','Column','Height'],...path.map(([y,x],i)=>[i+1,y+1,x+1,heights[i]])],
      note:'Gold marks the start. Tied paths prefer up, left, right, then down. The display counts from one and the exported coordinates count from zero.'};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
