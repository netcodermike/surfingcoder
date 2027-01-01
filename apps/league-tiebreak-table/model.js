'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const rect=(x,y,w,h,fill=grid,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}"/>`;

const lesson = {
  title: "League race by round",
  intro: "Replay a four-team league, revise the opening score and track points, goal difference and shared ranks.",
  fields: [
    ["Rounds played", 2, 0, 3],
    ["North goals vs East", 2, 0, 8],
    ["East goals vs North", 1, 0, 8]
  ],
  run(rounds,home,away) {
    const teams=['North','East','South','West'];
    const [A,B,C,D]=teams;
    const matches=[[A,B,home,away],[C,D,2,0],[A,C,1,1],[B,D,3,0],[A,D,0,2],[B,C,2,1]].slice(0,2*rounds);
    const standings=teams.map(team=>{
      let points=0,goals=0,difference=0;
      for(const [a,b,x,y] of matches){
        if(a!==team&&b!==team)continue;
        const [scored,against]=team===a?[x,y]:[y,x];
        goals+=scored;
        difference+=scored-against;
        points+=scored===against?1:scored>against?3:0;
      }
      return {team,points,goals,difference};
    });
    const compare=(a,b)=>b.points-a.points||b.difference-a.difference||b.goals-a.goals;
    standings.sort((a,b)=>compare(a,b)||(a.team<b.team?-1:a.team>b.team?1:0));
    let art=txt(164,31,'Points after round '+rounds,mint,'start')+txt(600,31,'Goal diff.',gold);
    standings.forEach((row,i)=>{
      row.rank=i&&compare(row,standings[i-1])===0?standings[i-1].rank:i+1;
      const y=56+i*61;
      art+=txt(26,y+23,row.rank,sub)+txt(58,y+23,row.team,ink,'start')+rect(164,y,318,34,grid);
      art+=rect(164,y,318*row.points/Math.max(1,rounds*3),34,row.rank===1?mint:purple)+txt(518,y+23,row.points,ink)+txt(600,y+23,row.difference,gold);
    });
    const leaders=standings.filter(r=>r.rank===1);
    return {input:{teams,matches},check:{standings},art,
      cards:[['Matches',matches.length],['Top score',standings[0].points],['In first',leaders.length]],
      table:[['Rank','Team','Points','Goal diff.','Scored'],...standings.map(r=>[r.rank,r.team,r.points,r.difference,r.goals])],
      note:'Wins earn three points and draws earn one. Goal difference breaks ties, then goals scored. Exact ties share a rank. '+(matches.map(g=>g.join(' ')).join(' · ')||'No results yet.')};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
