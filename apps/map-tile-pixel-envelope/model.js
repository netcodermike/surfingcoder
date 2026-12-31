'use strict';
const ink='#eeeaff', sub='#bab4d6', mint='#67e3ce', gold='#ffca77', blue='#6bb8ff', purple='#be8bfc', pink='#ff8da7', grid='#453d61', night='#171329';
const colors=[mint,purple,gold,blue,pink];
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const txt=(x,y,value,fill=sub,align='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${align}">${esc(value)}</text>`;
const dot=(x,y,r=5,fill=mint)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const rect=(x,y,w,h,fill=grid,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}"/>`;
const line=(x,y,X,Y,color=grid,w=2)=>`<line x1="${x}" y1="${y}" x2="${X}" y2="${Y}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;

const lesson = {
  title: "Locate a map pixel",
  intro: "Explore the Web Mercator grid. Cross the date line or approach a pole to see longitude wrap and latitude clip.",
  fields: [
    ["Zoom", 4, 0, 20],
    ["Latitude · °", 34.2, -90, 90, 0.1],
    ["Longitude · °", -76.9, -360, 360, 0.1],
    ["Tile size", "256", ["256", "512"]]
  ],
  run(zoom,latitude,longitude,size) {
    const n=2**zoom,tile_size=Number(size),W=n*tile_size,limit=Math.atan(Math.sinh(Math.PI))*180/Math.PI;
    let lon=longitude%360;
    if(lon< -180)lon+=360;
    if(lon>=180)lon-=360;
    const lat=Math.max(-limit,Math.min(limit,latitude));
    const px=v=>Math.max(0,Math.min(W-1,W/2+Math.floor(v)));
    const x=px(lon*W/360),y=px(-Math.asinh(Math.tan(lat*Math.PI/180))*W/(2*Math.PI));
    const tile=[Math.floor(x/tile_size),Math.floor(y/tile_size)],pixel=[x%tile_size,y%tile_size];
    let art='';
    for(const [i,a,b,label] of [[0,(x+.5)/W,(y+.5)/W,'World'],[1,(pixel[0]+.5)/tile_size,(pixel[1]+.5)/tile_size,'Selected tile']]){
      const X=66+i*313;
      art+=rect(X,24,224,224,'#27213e');
      for(let j=0;j<=8;j++)art+=line(X+28*j,24,X+28*j,248)+line(X,24+28*j,X+224,24+28*j);
      art+=line(X,24+224*b,X+224,24+224*b,blue)+line(X+224*a,24,X+224*a,248,blue)+dot(X+224*a,24+224*b,7,gold)+txt(X+112,282,label,ink);
    }
    return {input:{zoom,tile_size,points:[{latitude,longitude,label:'Marker'}]},check:{world_pixels:W,locations:[{tile,pixel}]},art,
      cards:[['Tile x, y',tile.join(', ')],['Pixel x, y',pixel.join(', ')],['World width',W]],
      note:'The top left is the origin. The crosshairs show the pixel center on a normalized grid. '+(lon!==longitude?'Longitude wrapped. ':'')+(latitude!==lat?'Latitude clipped.':''),
      table:[['Axis','Global pixel','Tile','Local pixel'],['x',x,tile[0],pixel[0]],['y',y,tile[1],pixel[1]]]};
  }
};

if (typeof module !== "undefined") module.exports = lesson;
