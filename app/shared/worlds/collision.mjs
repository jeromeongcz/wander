/** Conservative body and reach checks in world metres. */
import {WORLD_SCALE as S} from '../stick3d/layout.mjs';
import {standard} from '../stick/rig.mjs';
import {walkMap} from './walk.mjs';
import {localPoint} from './room-layout.mjs';

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
/** Maximum reach with a planted, leaning body. The arm keeps its authored length. */
export function withinReach(feet,target,scale=1){
  const k=S*scale,lean=.9,angle=lean*.55,rise=standard.shoulder-standard.hip,
    shoulderY=feet[1]+(standard.shoulder-.42*standard.hip*lean-rise*(1-Math.cos(angle)))*k,
    forward=(standard.neck+rise*Math.sin(angle))*k,
    arm=(standard.arm[0]+standard.arm[1])*k,
    horizontal=Math.hypot(target[0]-feet[0],target[2]-feet[2]),
    distance=Math.hypot(Math.max(0,horizontal-forward),target[1]-shoulderY);
  return distance<=arm+.015;
}
/** Closest separation of two linearly moving horizontal body centres. */
export function sweptSeparation(a0,a1,b0,b1){
  const x=a0[0]-b0[0],z=a0[1]-b0[1],dx=(a1[0]-b1[0])-x,dz=(a1[1]-b1[1])-z,
    t=clamp(-(x*dx+z*dz)/(dx*dx+dz*dz||1),0,1);
  return {distance:Math.hypot(x+dx*t,z+dz*t),t};
}
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
/** Piecewise linear tracks, with the same distance timing as the route player. */
export function timedPath(points,start,end){
  if(!points.length)return [];
  const lengths=points.slice(1).map((p,i)=>dist(points[i],p)),total=lengths.reduce((a,b)=>a+b,0);
  if(!total)return [{start,end,from:points[0],to:points[0]}];
  let at=start;
  return lengths.map((n,i)=>{const next=at+(end-start)*n/total,part={start:at,end:next,from:points[i],to:points[i+1]};at=next;return part;});
}
const at=(p,t)=>{const k=clamp((t-p.start)/(p.end-p.start||1),0,1);return p.from.map((v,i)=>v+(p.to[i]-v)*k);};
/** Check moving bodies continuously, including pauses between paths. */
export function bodyConflicts(tracks,radii,duration){
  const full={};
  for(const [id,parts] of Object.entries(tracks)){
    if(!parts.length)continue;
    const out=[];let time=0,pos=parts[0].from;
    for(const p of parts){
      if(p.start>time)out.push({start:time,end:p.start,from:pos,to:pos});
      out.push(p);time=p.end;pos=p.to;
    }
    if(time<duration)out.push({start:time,end:duration,from:pos,to:pos});
    full[id]=out;
  }
  const ids=Object.keys(full),out=[];
  for(let i=0;i<ids.length;i++)for(const b of ids.slice(i+1)){
    const a=ids[i],limit=(radii[a]??.2)+(radii[b]??.2);
    let first=null;
    for(const p of full[a])for(const q of full[b]){
      const start=Math.max(p.start,q.start),end=Math.min(p.end,q.end);
      if(end<=start)continue;
      const hit=sweptSeparation(at(p,start),at(p,end),at(q,start),at(q,end));
      if(hit.distance<limit&&(!first||start+(end-start)*hit.t<first.time))
        first={a,b,time:start+(end-start)*hit.t,distance:hit.distance};
    }
    if(first)out.push(first);
  }
  return out;
}

const maps=new WeakMap();
/** Validate the exact routes used by the shot player. Seat entry is an
 * intentional contact with furniture and is checked by the seat planner. */
export function worldMotionWarnings(world,town,stage,layout,stand,navigation,interactions){
  if(!world||!town?.at||!stage?.actors?.length)return [];
  const nav=navigation?.routes??{},parts=interactions?.segments??{};
  if(!Object.keys(nav).length&&!Object.keys(parts).length)return [];
  const positions=town.placement?.furniture?.initial??{};
  let map;
  if(Object.keys(positions).length)map=walkMap(world,{furniturePositions:positions});
  else {map=maps.get(world);if(!map){map=walkMap(world);maps.set(world,map);}}
  const toWorld=([x,z])=>localPoint(town.at,x,z-layout.streetZ);
  const tracks={},radii={},warnings=[],duration=Math.max(0,...(stage.actions??[]).map(a=>a.start+a.duration));
  for(const actor of layout.actors){
    const scale=stage.actors.find(a=>a.id===actor.id)?.scale??1;
    radii[actor.id]=.20*scale;
    const initial=stand(town,[actor.x*S,0,layout.streetZ-actor.depth],layout.streetZ,actor.id);
    const start=toWorld(navigation?.starts?.[actor.id]??[initial[0],initial[2]]),moves=[];
    for(const [i,r] of Object.entries(nav)){
      if(stage.actions[Number(i)]?.subject!==actor.id)continue;
      const seat=r.kind==='sit'||r.kind==='stand';
      moves.push({start:r.start,end:r.start+r.duration,points:seat?[toWorld(r.from),toWorld(r.end)]:r.points.map(toWorld),seat});
    }
    for(const p of parts[actor.id]??[])moves.push({start:p.start,end:p.end,points:p.points,seat:false});
    moves.sort((a,b)=>a.start-b.start);
    if(!moves.length){tracks[actor.id]=timedPath([start],0,duration);continue;}
    const track=[];
    for(const move of moves){
      if(!move.seat&&move.points.slice(1).some((p,i)=>!map.clearSegment(move.points[i],p,radii[actor.id])))
        warnings.push(actor.id+': the route crosses a wall, object or water. Choose another route.');
      track.push(...timedPath(move.points,move.start,move.end));
    }
    tracks[actor.id]=track;
  }
  for(const hit of bodyConflicts(tracks,radii,duration)){
    // Authored contact actions intentionally bring two people together.
    const intentional=(stage.actions??[]).some(a=>a.start<=hit.time&&hit.time<=a.start+a.duration
      &&['hug','kiss','give','handshake','holdhands'].includes(a.kind)
      &&((a.subject===hit.a&&(a.with??a.object)===hit.b)||(a.subject===hit.b&&(a.with??a.object)===hit.a)));
    if(!intentional)warnings.push(hit.a+' and '+hit.b+': their paths collide. Adjust the timing or destination.');
  }
  return [...new Set(warnings)];
}
