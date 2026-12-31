'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const seq=(n,f=i=>i)=>Array.from({length:n},(_,i)=>f(i));
const fmt=x=>Number(x.toPrecision(6)).toString();
const dot=(x,y,r=5,fill=mint)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const line=(x,y,X,Y,color=grid,w=2)=>`<line x1="${x}" y1="${y}" x2="${X}" y2="${Y}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;

const lesson = {
  title: "Routes through a checkpoint",
  intro: "Count paths that move only right or up. Move a blocked point to see where the remaining routes concentrate.",
  fields: [
    ["Blocked column", 5, 0, 10],
    ["Blocked row", 3, 0, 6],
    ["Checkpoint column", 7, 0, 10],
    ["Checkpoint row", 4, 0, 6]
  ],
  run(bx,by,cx,cy) {
    const width=10,height=6, count=(reverse)=>{
      const a=seq(7,()=>seq(11,()=>0));
      for(let j=0;j<7;j++)for(let i=0;i<11;i++){
        const x=reverse?10-i:i,y=reverse?6-j:j,step=reverse?1:-1;
        a[y][x]=x===bx&&y===by?0:i+j===0?1:(a[y+step]?.[x]||0)+(a[y][x+step]||0);
      }
      return a;
    };
    const f=count(false),b=count(true),total=f[6][10],through=f[cy][cx]*b[cy][cx];
    let art='',table=[['Row','Paths through each column, 0–10']];
    f.forEach((row,y)=>{
      table.push([y,row.map((v,x)=>v*b[y][x]).join(' · ')]);
      row.forEach((v,x)=>{
        const X=65+x*55,Y=275-40*y;
        if(x)art+=line(X-55,Y,X,Y);
        if(y)art+=line(X,Y+40,X,Y);
      });
    });
    f.forEach((row,y)=>row.forEach((v,x)=>{
      const X=65+x*55,Y=275-40*y;
      if(cx===x&&cy===y)art+=dot(X,Y,19,gold)+dot(X,Y,16,night);
      art+=dot(X,Y,4+11*Math.sqrt(v*b[y][x]/(total||1)),v*b[y][x]?mint:sub);
      if(x===bx&&y===by)art+=line(X-8,Y-8,X+8,Y+8,pink,6)+line(X-8,Y+8,X+8,Y-8,pink,6);
    }));
    return {input:{width,height,blocked:[[bx,by]],includePath:true},check:{routes:String(total)},art,table,
      cards:[['All paths',total],['Via checkpoint',through],['Share',total?fmt(100*through/total)+'%':'—']],
      note:'Start at bottom left and finish at top right. Larger dots carry more routes. Gold marks the checkpoint and the red cross is blocked.'};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
