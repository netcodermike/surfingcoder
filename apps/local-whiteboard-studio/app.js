import{editStack,fresh,validate,append,visible,rename,extendStroke}from'./model.js';

const el=(id       )=>document.getElementById(id) ;const canvas=el('board')                    ,ctx=canvas.getContext('2d') ;

let board      =fresh(),layer=0,draft            =null,activePointer            =null,undo           =[],redo           =[];
const status=(text       )=>el('status').textContent=text;
function stroke(s       ){ctx.strokeStyle=s.color;ctx.lineWidth=s.width;ctx.lineCap='round';ctx.lineJoin='round';const a=s.points[0],b=s.points.at(-1) ;ctx.beginPath();if(s.tool==='rect')ctx.rect(a.x,a.y,b.x-a.x,b.y-a.y);else if(s.tool==='line'){ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);}else{s.points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));if(s.points.length===1)ctx.lineTo(a.x+.01,a.y);}ctx.stroke();}
function drawCanvas(){ctx.fillStyle='white';ctx.fillRect(0,0,1200,800);visible(board).forEach(stroke);if(draft&&board.layers[layer].visible)stroke(draft);}
function draw(){
 (el('raise')                     ).disabled=layer===board.layers.length-1;
 (el('lower')                     ).disabled=layer===0;
 (el('copy')                     ).disabled=board.layers.length===12;
 drawCanvas();
 const select=el('layers')                    ;
 select.replaceChildren(...board.layers.map((l,i)=>new Option((l.visible?'● ':'○ ')+l.name,String(i))));
 select.value=String(layer);
 (el('layer-name')                   ).value=board.layers[layer].name;
}
function clearDraft(){draft=null;activePointer=null;}
function commit(next      ,selected=layer){const checked=validate(next);undo.push({board:structuredClone(board),layer});if(undo.length>30)undo.shift();redo=[];board=checked;layer=Math.min(selected,board.layers.length-1);clearDraft();draw();status('Project changed. Save to keep this version.');}
const point=(e             )=>{const r=canvas.getBoundingClientRect();return{x:Math.max(0,Math.min(1200,(e.clientX-r.left)/r.width*1200)),y:Math.max(0,Math.min(800,(e.clientY-r.top)/r.height*800))};};
canvas.onpointerdown=e=>{
 if(e.button!==0||activePointer!==null)return;
 if(!board.layers[layer].visible){status('Show the selected layer before drawing.');return;}
 canvas.setPointerCapture(e.pointerId);
 activePointer=e.pointerId;
 draft={tool:(el('tool')                    ).value                  ,color:(el('color')                   ).value,
  width:Number((el('width')                   ).value),points:[point(e)]};
 drawCanvas();
};
canvas.onpointermove=e=>{if(draft&&e.pointerId===activePointer){extendStroke(draft,point(e));drawCanvas();}};
canvas.onpointerup=e=>{
 if(!draft||e.pointerId!==activePointer)return;
 try{extendStroke(draft,point(e));commit(append(board,layer,draft));}
 catch(error){clearDraft();status((error         ).message);draw();}
};
canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(e.pointerId===activePointer){clearDraft();drawCanvas();}};
el('layers').onchange=()=>{clearDraft();layer=Number((el('layers')                    ).value);draw();};
el('undo').onclick=()=>{if(undo.length){redo.push({board,layer});({board,layer}=undo.pop() );layer=Math.min(layer,board.layers.length-1);clearDraft();draw();}};
el('redo').onclick=()=>{if(redo.length){undo.push({board,layer});({board,layer}=redo.pop() );layer=Math.min(layer,board.layers.length-1);clearDraft();draw();}};
el('add').onclick=()=>{if(board.layers.length===12){status('Layer limit reached.');return;}const next=structuredClone(board);next.layers.push({name:'Layer '+(next.layers.length+1),visible:true,strokes:[]});commit(next);layer=board.layers.length-1;draw();};
el('toggle').onclick=()=>{const next=structuredClone(board);next.layers[layer].visible=!next.layers[layer].visible;commit(next);};
el('remove').onclick=()=>{if(board.layers.length===1){status('Keep at least one layer. Use Clear layer instead.');return;}const next=structuredClone(board);next.layers.splice(layer,1);commit(next);};
el('clear').onclick=()=>{const next=structuredClone(board);next.layers[layer].strokes=[];commit(next);};
el('rename').onsubmit=event=>{
 event.preventDefault();
 try{const name=(el('layer-name')                   ).value;if(name.trim()!==board.layers[layer].name)commit(rename(board,layer,name));}
 catch(error){status((error         ).message);}
};
function download(name       ,data     ){const url=URL.createObjectURL(data),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
el('save').onclick=()=>{try{localStorage.setItem('whiteboard-v1',JSON.stringify(board));status('Saved in this browser.');}catch(e){status((e         ).message);}};
el('load').onclick=()=>{try{commit(validate(JSON.parse(localStorage.getItem('whiteboard-v1')??'null')));status('Browser save loaded.');}catch(e){status((e         ).message);}};
el('export').onclick=()=>download('whiteboard.json',new Blob([JSON.stringify(board,null,2)],{type:'application/json'}));
el('import').onchange=async()=>{try{const file=(el('import')                   ).files?.[0];if(!file)return;if(file.size>10*1024*1024)throw Error('Project exceeds 10 MiB');commit(validate(JSON.parse(await file.text())));}catch(e){status((e         ).message);}};
el('png').onclick=()=>{clearDraft();drawCanvas();canvas.toBlob(blob=>{if(blob)download('whiteboard.png',blob);});};draw();
document.documentElement.dataset.ready='true';

for(const action of ['raise','lower','copy']         ){
 el(action).onclick=()=>{
   try{
     const next=editStack(board,layer,action);
     commit(next.board,next.index);
     status(board.layers[layer].name+' · position '+(layer+1)+' of '+board.layers.length+' (bottom to top)');
   }catch(error){status((error         ).message);}
 };
}
