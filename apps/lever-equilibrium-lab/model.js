'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const fmt=x=>Number(x.toPrecision(6)).toString();
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const dot=(x,y,r=5,fill=mint)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const line=(x,y,X,Y,color=grid,w=2)=>`<line x1="${x}" y1="${y}" x2="${X}" y2="${Y}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
const path=(points,color=mint,w=3,fill='none')=>`<polyline points="${points.map(p=>p.join(',')).join(' ')}" stroke="${color}" stroke-width="${w}" fill="${fill}" stroke-linecap="round" stroke-linejoin="round"/>`;

const lesson = {
  title: "Moments about the pivot",
  intro: "Move two loads along a beam and find the balancing force required on the right.",
  fields: [
    ["Left distance · m", 3, 1, 6],
    ["Left load · N", 60, 0, 120],
    ["Right distance · m", 4, 1, 6],
    ["Right load · N", 25, 0, 120],
    ["Balance arm · m", 2, 1, 6]
  ],
  run(left,a,right,b,balanceArm) {
    const netTorque=right*b-left*a,balanceForce=-netTorque/balanceArm;
    const X=x=>340+45*x;
    let art=path([[340,154],[313,198],[367,198],[340,154]],sub,2,grid)+line(57,150,623,150,ink,7);
    for(let i=-6;i<=6;i++)art+=line(X(i),145,X(i),155,sub);
    const max=Math.max(1,a,b,Math.abs(balanceForce));
    for(const [arm,force,color] of [[-left,a,purple],[right,b,blue],[balanceArm,balanceForce,mint]]) {
      const x=X(arm),y=150+90*force/max;
      art+=line(x,150,x,y,color,6)+dot(x,y,7,color)+txt(x,force<0?y-16:y+29,Number(force.toFixed(1)),color);
    }
    if(Math.abs(right-balanceArm)<=1 || balanceArm===1 || left===1)art=txt(340,110,right===balanceArm?'Both forces share one arm':'Right and balance loads',ink)+line(55,150,625,150,ink,6)+
      dot(340,150,10,sub)+dot(X(right),150,7,blue)+dot(X(balanceArm),150,5,mint)+txt(X(-left),192,a+' N',purple)+txt(X(right),192,b+' N',blue)+txt(X(right),226,fmt(balanceForce)+' N',mint);
    return {input:{loads:[[-left,a],[right,b]],balanceArm},check:{netTorque,balanceForce},art,
      cards:[['Net torque',netTorque+' N·m'],['Balance force',fmt(balanceForce)+' N'],['Balance arm',balanceArm+' m']],
      note:'Mint is the added force. Positive forces act downward. Negative forces act upward. The beam spans six meters on either side.',
      table:[['Load','Arm (m)','Force (N)','Torque (N·m)'],['Left',-left,a,-left*a],['Right',right,b,right*b],['Balance',balanceArm,fmt(balanceForce),-netTorque]]};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
