'use strict';
const compute = typeof module !== 'undefined' ? require('./core.js') : window.analyze;
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const fmt=x=>Number(x.toPrecision(6)).toString();
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const dot=(x,y,r=5,fill=mint)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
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
  title: "Cubic spline and tangent",
  intro: "Move the control points and trace a clamped cubic spline with a tangent at the selected parameter.",
  fields: [
    ["Parameter t", 0.38, 0, 1, 0.01],
    ["First handle y", 6, -6, 6],
    ["Second handle y", -4, -6, 6],
    ["Endpoint y", 2, -6, 6]
  ],
  run(t,a,b,c) {
    const points=[[0,0],[2,a],[6,b],[8,c]],knots=[0,0,0,0,1,1,1,1];
    const input={degree:3,points,knots,parameters:[t]},z=compute(input),[x,y]=z.samples[0].point;
    const {X,Y,art}=scale([0,8],[-6,6]),pix=([u,v])=>[X(u),Y(v)];
    const pts=compute({degree:3,points,knots,sampleCount:101}).samples;
    const dx=6*(1-t)**2+24*t*(1-t)+6*t*t,dy=3*((1-t)**2*a+2*(1-t)*t*(b-a)+t*t*(c-b));
    const angle=Math.atan2(Y(dy)-Y(0),X(dx)-X(0)),u=58*Math.cos(angle),v=58*Math.sin(angle);
    const drawing=art+path(points.map(pix),purple,2)+path(pts.map(p=>pix(p.point)),mint,5)+
      points.map(p=>dot(...pix(p),6,purple)).join('')+line(X(x)-u,Y(y)-v,X(x)+u,Y(y)+v,gold,4)+dot(X(x),Y(y),8,gold);
    return {input,check:z,art:drawing,cards:[['x',fmt(x)],['y',fmt(y)],['Slope',fmt(dy/dx)]],
      note:'Gold marks the point and tangent. Purple connects the four control points. The mint curve uses the de Boor algorithm.',
      table:[['Parameter','x','y'],...pts.map(p=>[fmt(p.t),...p.point.map(fmt)])]};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
