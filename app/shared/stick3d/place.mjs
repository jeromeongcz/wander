/** A location designed for the story, as the back of a 3D set: its drawing on the wall behind everyone, its floor colour underfoot. */
import * as THREE from 'three';
import {part,box} from './kit.mjs';
import {gradeColor} from './look-apply.mjs';
import {WORLD_SCALE} from './layout.mjs';
import {CAMERA_Z} from '../stick/stage.mjs';

/** The part of the drawing shown, in flat-stage units from the ground up; beyond it the plain wall colour goes on. */
const WINDOW={width:26,height:10.5,zoom:80};
/** Far enough back for the deepest person or thing, and larger the further it is, so it fills the frame as it does in 2D. */
export function backdropFor(place,stage,streetZ){
  const depths=[3,...(stage.crowd?[4]:[]),...['actors','props','objects'].flatMap(k=>(stage[k]??[]).map(x=>x.depth)),...(stage.actions??[]).map(a=>a.targetDepth)].filter(Number.isFinite);
  const z=streetZ-Math.max(...depths)-1.5,scale=WORLD_SCALE*(CAMERA_Z-z)/(CAMERA_Z-streetZ),width=WINDOW.width*scale,height=WINDOW.height*scale;
  return {key:place.key+'|'+z,position:[0,height/2,z],width,height};
}
const graded=(nodes,grade)=>nodes.map(n=>n.kind==='group'?{...n,children:graded(n.children,grade)}:{...n,color:'#'+gradeColor(new THREE.Color(n.color),grade).getHexString()});
export const backdropPicture=(place,look)=>({w:WINDOW.width*WINDOW.zoom,h:WINDOW.height*WINDOW.zoom,zoom:WINDOW.zoom,centerY:WINDOW.height/2,nodes:()=>graded(place.nodes(),look.grade??{})});
export function placeSet(place,backdrop){
  const g=new THREE.Group(),z=backdrop.position[2];
  g.add(part(box(80,.2,40),place.floor,{p:[0,-.1,z+20],edge:0,shadow:false}),part(box(120,60,.1),place.wall,{p:[0,30,z-.1],edge:0,shadow:false}));
  return g;
}
