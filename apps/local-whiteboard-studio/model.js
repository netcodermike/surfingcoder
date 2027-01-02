export const fresh=()      =>({version:1,layers:[{name:'Layer 1',visible:true,strokes:[]}]});
export function validate(value        )      {
 const b=value         ;
 if(!b||b.version!==1||!Array.isArray(b.layers)||b.layers.length<1||b.layers.length>12)throw Error('Expected version 1 board with 1–12 layers');
 let count=0,points=0;
 for(const layer of b.layers){
  if(!layer||typeof layer.name!=='string'||layer.name.length>80||typeof layer.visible!=='boolean'||!Array.isArray(layer.strokes))throw Error('Invalid layer');
  for(const s of layer.strokes){
   if(++count>10000||!s||!['pen','line','rect'].includes(s.tool)||!/^#[0-9a-f]{6}$/i.test(s.color)||!Number.isFinite(s.width)||s.width<1||s.width>60||!Array.isArray(s.points)||!s.points.length)throw Error('Invalid stroke');
   points+=s.points.length;if(points>100000)throw Error('Too many points');
   if(s.points.some(p=>!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>1200||p.y<0||p.y>800))throw Error('Invalid point');
  }
 }return structuredClone(b);
}
export function append(board      ,index       ,stroke       )      {const next=structuredClone(board);if(!next.layers[index])throw Error('Missing layer');next.layers[index].strokes.push(stroke);return validate(next);}
export function visible(board      )         {return board.layers.filter(l=>l.visible).flatMap(l=>l.strokes);}

export function rename(board      ,index       ,label       )      {
 const name=label.trim();
 if(!name||name.length>80)throw Error('Use a layer name with 1–80 characters');
 if(!board.layers[index])throw Error('Missing layer');
 const next=structuredClone(board);
 next.layers[index].name=name;
 return validate(next);
}

export function extendStroke(stroke       ,point      )     {
 const last=stroke.points.at(-1);
 if(last?.x===point.x&&last.y===point.y)return;
 if(stroke.tool!=='pen'&&stroke.points.length>1)stroke.points[1]=point;
 else if(stroke.points.length<10000)stroke.points.push(point);
 else stroke.points[stroke.points.length-1]=point;
}

export function editStack(board      ,index       ,action                       ){
 const next=validate(board);
 const target=index+(action==='lower'?-1:1);
 if(!Number.isInteger(index)||!next.layers[index])throw Error('Select a layer.');
 if(action==='copy'){
   if(next.layers.length>=12)throw Error('Layer limit reached.');
   const copy=structuredClone(next.layers[index]);
   copy.name=copy.name.slice(0,73)+' (copy)';
   next.layers.splice(target,0,copy);
 }else{
   if(!next.layers[target])throw Error('Already at the edge of the stack.');
   [next.layers[index],next.layers[target]]=[next.layers[target],next.layers[index]];
 }
 return {board:validate(next),index:target};
}
