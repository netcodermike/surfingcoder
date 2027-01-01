'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const sum=xs=>xs.reduce((a,b)=>a+b,0);
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const rect=(x,y,w,h,fill=grid,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}"/>`;

const lesson = {
  title: "Swiss standings by round",
  intro: "Replay a four-player tournament, change a result and follow the effect on points, Buchholz and shared places.",
  fields: [
    ["Rounds played", 2, 0, 3],
    ["Ada vs Ben", "Draw", ["Win", "Draw", "Loss"]]
  ],
  run(rounds,result) {
    const players=['Ada','Ben','Cam','Dee'];
    const [A,B,C,D]=players;
    const games=[[A,B,{Win:'1-0',Draw:'1/2-1/2',Loss:'0-1'}[result]],[C,D,'1-0'],
      [A,C,'1-0'],[B,D,'1/2-1/2'],[A,D,'0-1'],[B,C,'1-0']].slice(0,2*rounds);
    const standings=players.map(name=>{
      let points=0,opponents=[];
      for(const [a,b,x] of games){
        if(a!==name&&b!==name)continue;
        opponents.push(name===a?b:a);
        points+=x==='1/2-1/2' ? 0.5 : (x==='1-0')===(name===a)?1:0;
      }
      return {name,points,opponents,gamesPlayed:opponents.length};
    });
    for(const row of standings){
      row.buchholz=sum(row.opponents.map(p=>standings.find(r=>r.name===p).points));
      delete row.opponents;
    }
    const compare=(a,b)=>b.points-a.points||b.buchholz-a.buchholz;
    standings.sort((a,b)=>compare(a,b)||(a.name<b.name?-1:a.name>b.name?1:0));
    let art=txt(164,31,'Points after round '+rounds,mint,'start')+txt(600,31,'Buchholz',gold);
    standings.forEach((row,i)=>{
      row.place=i&&compare(row,standings[i-1])===0?standings[i-1].place:i+1;
      const y=56+i*61;
      art+=txt(26,y+23,row.place,sub)+txt(58,y+23,row.name,ink,'start')+rect(164,y,318,34,grid);
      art+=rect(164,y,318*row.points/Math.max(1,rounds*1),34,row.place===1?mint:purple)+txt(518,y+23,row.points,ink)+txt(600,y+23,row.buchholz,gold);
    });
    const leaders=standings.filter(r=>r.place===1);
    return {input:{players,games},check:{standings},art,
      cards:[['Games',games.length],['Top score',standings[0].points],['In first',leaders.length]],
      table:[['Rank','Player','Points','Buchholz','Played'],...standings.map(r=>[r.place,r.name,r.points,r.buchholz,r.gamesPlayed])],
      note:'Buchholz sums the current scores of opponents played. Equal points and Buchholz share a place. '+(games.map(g=>g.join(' ')).join(' · ')||'No results yet.')};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
