/** Contact between a world surface and a hand drawn on a character's picture plane. */
import {phase,gripOf} from '../stick/grips.mjs';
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
/** Describe the grip in the object's own drawing units. */
export function objectGrips(stage,models){
  const out={};
  for(const p of stage.props??[]){
    const model=models.find(m=>m.id===p.model);
    if(model?.shapes?.length)out[p.instance??p.model]=gripOf(model,p.scale??1);
  }
  return out;
}
const rightOf=(actor,camera)=>{
  const yaw=Math.atan2(camera[0]-actor.x,camera[2]-actor.z);
  return [Math.cos(yaw),-Math.sin(yaw)];
};
/** Choose a hand once at the approach endpoint, so carrying never changes hands. */
export function gripSides(town,stage,plan,camera,streetZ){
  const sides={};
  for(const [subject,parts] of Object.entries(plan.segments??{}))for(const part of parts){
    if(sides[part.object])continue;
    const binding=town.placement?.bindings?.[part.object],end=part.points.at(-1);
    if(!binding||!end)continue;
    const spot=town.at,a=spot.turn??0,c=Math.cos(a),s=Math.sin(a),dx=end[0]-spot.x,dz=end[1]-spot.z,
      actor={x:dx*c-dz*s,z:streetZ+dx*s+dz*c},point=contactOnPlane(worldPointOf(binding,streetZ),actor,camera);
    sides[part.object]=point&&point[0]<0?-1:1;
  }
  return sides;
}
/** Grip points are measured from the base of the drawn object. */
export function gripOffset(grip,side,provided=false){
  if(provided==='fruit')return [0,0];
  if(provided)return [-side*.08/S,-.025/S];
  if(!grip)return [0,0];
  const [x1,y1,x2,y2]=grip.box,w=x2-x1,h=y2-y1,
    x=(x1+x2)/2+(grip.both?side*w*(grip.kind==='under'?.15:.48):0),
    y=grip.kind==='handle'?y2-.05*h:grip.kind==='under'?y1:y1+.45*h;
  return [x,y];
}
export function contactTargets(town,stage,actors,camera,streetZ,time,blocked=[],specs={},sides={}){
  const targets={};
  for(const a of stage.actions??[]){
    if(blocked.includes(a.object)||!['pickup','putdown'].includes(a.kind)||time<a.start||time>a.start+a.duration)continue;
    const binding=a.kind==='putdown'?town.placement?.destinations?.[a.object]:town.placement?.bindings?.[a.object];
    const source=town.placement?.bindings?.[a.object],actor=actors.find(q=>q.id===a.subject);
    if(!binding||!source||!actor)continue;
    const r=rightOf(actor,camera),point=worldPointOf(binding,streetZ),grip=specs[a.object],
      side=sides[a.object]??1,p=clamp((time-a.start)/a.duration,0,1),weight=clamp(phase(a.kind,p).near,0,1);
    for(const hand of grip?.both&&!source.providedId?[-1,1]:[side]){
      const [x,y]=gripOffset(grip,hand,source.provided??!!source.providedId),at=contactOnPlane([point[0]+r[0]*x*S,point[1]+y*S,point[2]+r[1]*x*S],actor,camera);
      if(at)(targets[a.subject]??={})[hand<0?'left':'right']={point:at,weight};
    }
  }
  return targets;
}
/** Return the object's base to the hand's position, using its authored grip. */
export function objectAtHand(hand,actor,camera,grip,side=1,provided=false){
  if(!hand)return null;
  const r=rightOf(actor,camera),[x,y]=gripOffset(grip,side,provided);
  return [actor.x+r[0]*(hand[0]-x)*S,(hand[1]-y)*S,actor.z+r[1]*(hand[0]-x)*S];
}
export const plateAtHand=(hand,actor,camera,side=1)=>objectAtHand(hand,actor,camera,null,side,true);

/** Keep a wide object's center between the two hands while it is carried. */
export function objectAtHands(hands,actor,camera,grip,side=1){
  if(!hands?.left||!hands?.right||!grip?.both)return null;
  const [x1,y1,x2,y2]=grip.box,w=x2-x1,h=y2-y1,
    mid=[(hands.left[0]+hands.right[0])/2,(hands.left[1]+hands.right[1])/2];
  const offset=grip.kind==='under'?[side*.175*w,y1+Math.min(.45*h,.22)/2]:[0,y1+.4*h];
  mid[0]+=offset[0];
  return objectAtHand(mid,actor,camera,{kind:'pinch',box:[0,offset[1],0,offset[1]]},side);
}
