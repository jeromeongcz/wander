/** Contact between a world surface and a hand drawn on a character's picture plane. */
import {phase} from '../stick/grips.mjs';
import {WORLD_SCALE as S} from '../stick3d/layout.mjs';

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const worldPointOf=(p,streetZ)=>[p.x,p.y,streetZ+p.z];
/** Project a world point onto the upright picture through the camera. */
export function contactOnPlane(point,actor,camera){
  const yaw=Math.atan2(camera[0]-actor.x,camera[2]-actor.z),
    n=[Math.sin(yaw),Math.cos(yaw)],right=[n[1],-n[0]],
    dot=(x,z,v)=>x*v[0]+z*v[1],
    den=dot(point[0]-camera[0],point[2]-camera[2],n);
  if(Math.abs(den)<1e-6)return null;
  const t=dot(actor.x-camera[0],actor.z-camera[2],n)/den;
  if(t<=0||t>20)return null;
  const x=camera[0]+t*(point[0]-camera[0]),y=camera[1]+t*(point[1]-camera[1]),z=camera[2]+t*(point[2]-camera[2]);
  return [dot(x-actor.x,z-actor.z,right)/S,y/S];
}
/** The right hand supports a supplied plate at its near rim. */
export const rimOffset=.08;
export function contactTargets(town,stage,actors,camera,streetZ,time,blocked=[]){
  const targets={};
  for(const a of stage.actions??[]){
    if(blocked.includes(a.object)||!['pickup','putdown'].includes(a.kind)||time<a.start||time>a.start+a.duration)continue;
    const binding=a.kind==='putdown'?town.placement?.destinations?.[a.object]:town.placement?.bindings?.[a.object];
    const source=town.placement?.bindings?.[a.object],actor=actors.find(q=>q.id===a.subject);
    if(!binding||!source?.providedId||!actor)continue;
    const yaw=Math.atan2(camera[0]-actor.x,camera[2]-actor.z),r=[Math.cos(yaw),-Math.sin(yaw)],
      point=worldPointOf(binding,streetZ);
    point[0]-=r[0]*rimOffset;point[2]-=r[1]*rimOffset;point[1]-=.025;
    const at=contactOnPlane(point,actor,camera),p=clamp((time-a.start)/a.duration,0,1);
    if(at)targets[a.subject]={right:{point:at,weight:clamp(phase(a.kind,p).near,0,1)}};
  }
  return targets;
}
/** Convert a rendered hand to the world position of a plate's center. */
export function plateAtHand(hand,actor,camera){
  if(!hand)return null;
  const yaw=Math.atan2(camera[0]-actor.x,camera[2]-actor.z),r=[Math.cos(yaw),-Math.sin(yaw)];
  return [actor.x+r[0]*(hand[0]*S+rimOffset),hand[1]*S+.025,actor.z+r[1]*(hand[0]*S+rimOffset)];
}
