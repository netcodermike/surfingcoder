'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const rect=(x,y,w,h,fill=grid,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}"/>`;

const lesson = {
  title: "Reachable scores",
  intro: "Check a target score and compare every win, draw and loss record that can earn it.",
  fields: [
    ["Target points", 14, 0, 36],
    ["Games", 12, 1, 20],
    ["Points per win", 3, 2, 5]
  ],
  run(points,games,winPoints) {
    const input={points,games,winPoints,drawPoints:1};
    const records=[];
    let art=txt(20,28,'Wins',ink,'start')+txt(353,28,'Share of games',ink)+txt(650,28,'Draws',ink,'end');
    for(let wins=0;wins<=games;wins++){
      const draws=points-wins*winPoints,losses=games-wins-draws;
      if(draws>=0&&losses>=0)records.push({wins,draws,losses});
    }
    const count=records.length,minimumWins=records[0]?.wins??null;
    const h=Math.min(61,246/(count||1));
    records.forEach(({wins,draws,losses},i)=>{
      const y=42+i*h;
      let x=77;
      art+=txt(41,y+h/2+4,wins,mint)+txt(633,y+h/2+4,draws,gold);
      for(const [n,color] of [[wins,mint],[draws,gold],[losses,purple]]){
        const w=n*522/games;
        if(n)art+=rect(x,y,w,h-4,color,2);
        x+=w;
      }
    });
    if(!count)art+=txt(340,160,'No record earns '+points+' points',pink);
    return {input,check:{records,count,minimumWins},art,
      cards:[['Records',count],['Fewest wins',minimumWins??'—'],['Max points',games*winPoints]],
      table:[['Wins','Draws','Losses'],...records.map(r=>[r.wins,r.draws,r.losses])],
      note:'Each row is a possible season. Mint shows wins, gold shows draws worth one point each and violet shows losses worth zero.'};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
