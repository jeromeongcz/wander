import {buildStage} from '../stick/build.mjs';
import {paintNodes} from '../stick/paint.mjs';

/** Paint the registered residents using the same character artwork as the shot.
 * The layout is stable for every frame and every picture in this household. */
export function paintFamilyPicture(ids,designs,style){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#9cb8c6';ctx.fillRect(0,0,256,256);
  const people=ids.slice(0,12),cols=Math.min(4,Math.ceil(Math.sqrt(people.length))),rows=Math.ceil(people.length/cols);
  for(const [i,id] of people.entries()){
    const row=Math.floor(i/cols),col=i%cols,n=Math.min(cols,people.length-row*cols),
      w=256/n,h=256/rows,x=col*w,y=row*h;
    const stage={environment:'stage',effect:'none',camera:'static',actors:[{id,x:0,y:0,face:1,scale:1,color:"#d5a64e",toward:true}],actions:[],props:[],objects:[],comic:[]};
    const [face]=buildStage(stage,designs,style,0,1,[],100,100,true,'faces').faces;
    const [figure]=buildStage(stage,designs,style,0,1,[],100,100,true).figures;
    if(!face||!figure)continue;
    const span=2.2*face.size;
    ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
    ctx.translate(x,y);paintNodes(ctx,w,h,{x:face.x-face.at,y:face.y-.18*span,zoom:Math.min(w,h)/span},figure.nodes());
    ctx.restore();
  }
  return canvas;
}

