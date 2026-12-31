'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const sum=xs=>xs.reduce((a,b)=>a+b,0);
const fmt=x=>Number(x.toPrecision(6)).toString();
const line=(x,y,X,Y,color=grid,w=2)=>`<line x1="${x}" y1="${y}" x2="${X}" y2="${Y}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;

const lesson = {
  title: "Branching and taper",
  intro: "Grow a synthetic branching pattern. Change the cutoff to see how many tips stop early and how many reach the depth limit.",
  fields: [
    ["Maximum depth", 6, 0, 9],
    ["Minimum length · mm", 6, 1, 55],
    ["Length retained · %", 68, 30, 85],
    ["Branch angle · °", 27, 15, 46]
  ],
  run(depth,cutoff,pct,angle) {
    const input={initial_length_mm:100,minimum_length_mm:cutoff,maximum_depth:depth,children:[{copies:2,ratio:pct/100}]};
    const segments=[],tiers=[];
    function grow(x,y,dir,t) {
      const len=100*(pct/100)**t,X=x+len*Math.cos(dir),Y=y+len*Math.sin(dir);
      segments.push([x,y,X,Y,t]);
      tiers[t]=(tiers[t]||0)+1;
      if(t===depth||100n*BigInt(pct)**BigInt(t+1)<BigInt(cutoff)*100n**BigInt(t+1))return;
      for(const sign of [-1,1])grow(X,Y,dir+sign*angle*Math.PI/180,t+1);
    }
    grow(0,0,-Math.PI/2,0);
    const xs=segments.flatMap(s=>[s[0],s[2]]),ys=segments.flatMap(s=>[s[1],s[3]]);
    const mx=Math.max(...xs),mi=Math.min(...xs),top=Math.min(...ys),end=Math.max(...ys);
    const k=Math.min(590/(mx-mi),260/(end-top)),X=x=>340+k*(x-(mx+mi)/2),Y=y=>25+k*(y-top);
    const art=segments.map(([x,y,a,b,t])=>line(X(x),Y(y),X(a),Y(b),t===tiers.length-1?mint:colors[(t+1)%4],Math.max(1,6-t))).join('');
    const level=tiers.length-1;
    const reason=100n*BigInt(pct)**BigInt(level+1)<BigInt(cutoff)*100n**BigInt(level+1)?'the length cutoff':'the depth limit';
    return {input,check:{total_fronds:sum(tiers),total_tips:tiers.at(-1)},art,
      cards:[['Fronds',sum(tiers)],['Tips',tiers.at(-1)],['Last tier',tiers.length-1]],
      note:'Each retained frond makes two equal children. Mint marks the tips stopped by '+reason+'. Branch angle changes the drawing only. The file contains the counting rules.',
      table:[['Tier','Count','Length (mm)'],...tiers.map((n,i)=>[i,n,fmt(100*(pct/100)**i)])]};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
