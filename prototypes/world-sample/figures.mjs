/** Pictures of the story's own characters, drawn by the same code the videos use. */
import * as THREE from 'three';
import {buildStage} from '../../app/shared/stick/build.mjs';
import {paintNodes} from '../../app/shared/stick/paint.mjs';
import {CUT} from '../../app/shared/stick3d/world.mjs';

export function figureTextures(story,id,view,walking){
  const count=walking?12:1;
  return Array.from({length:count},(_,i)=>{
    const actor={id,x:0,depth:0,face:view==='left'?-1:1,scale:1,color:story.designs.people[id]?.topColor??'#c0392b',view:view==='left'||view==='right'?'side':view};
    const actions=walking?[{subject:id,kind:'walk',start:0,duration:4,targetX:5}]:[];
    const stage={environment:'village',time:'night',camera:'static',shot:'wide',actors:[actor],actions,props:[],objects:[],life:'none'};
    const t=walking?1+i/count:.4;
    const figure=buildStage(stage,story.designs,story.style,t,4,[],16,9,true).figures[0];
    const canvas=document.createElement('canvas');const k=Math.min(innerWidth,innerHeight)<600?1.25:2;canvas.width=CUT.w*k;canvas.height=CUT.h*k;
    paintNodes(canvas.getContext('2d'),canvas.width,canvas.height,{x:0,y:CUT.centerY,zoom:CUT.zoom*k},figure.nodes());
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
    return texture;
  });
}
