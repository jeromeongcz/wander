import {DEPTH,roomViews} from './room-layout.mjs';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k);
const AT_SINK=[1.05,-.85];
/**
 * Where someone planned at `[x,y,z]` stands. Indoors the stage is drawn in to fit the room, and whoever walks off it
 * goes to the doorway on that side, never into a wall.
 */
export function townStand(town,position,streetZ,id){
  const {half,doors,key}=town.at,[x,y,z]=position;
  if(id&&id===town.sink)return [AT_SINK[0],y,streetZ+AT_SINK[1]];
  if(!half)return position;
  // While the sink is mended everybody else keeps to the other side of it.
  const room=roomViews.find(v=>v.room===town.at.room);
  const depth=room?clamp(z-streetZ,-DEPTH/2-room.z+.22,DEPTH/2-room.z-.22):clamp((z-streetZ)*.45,-.85,0);
  const wide=town.sink?Math.min(x*.75,-.5):x>0?x:x*.75,near=[clamp(wide,-half,half),y,streetZ+depth],door=doors?.[wide>0?1:0],beyond=Math.abs(wide)-half*.8;
  if(!door||beyond<=0)return near;
  // Never nearer the camera than where they were, or they would stand in its way.
  return mix([Math.sign(wide)*half*.8,y,near[2]],[door[0],y,Math.min(near[2],streetZ+door[1])],clamp(beyond/(half*.7),0,1));
}
