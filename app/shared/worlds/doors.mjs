/** Hinged front doors follow resolved world routes in preview and export. */
import {hasRooms,roomSize,localPoint,LIVING} from './room-layout.mjs';
import {timedPath} from './collision.mjs';

const ease=x=>{const k=Math.max(0,Math.min(1,x));return k*k*(3-2*k);};
const cache=new WeakMap();
export function worldDoors(world){
  return (world?.items??[]).filter(h=>hasRooms(h)&&h.id).flatMap(h=>{
    const {w,d}=roomSize(h),living=(-w/2-LIVING-w/2)/2+.85;
    return [['kitchen',1.45],['living',living]].map(([name,x])=>{
      const [px,pz]=localPoint(h,x,d/2);
      return {id:h.id+'/door/'+name,at:[px,pz]};
    });
  });
}
/** Time spent within the doorway's clearance circle on a linear route. */
export function doorInterval(from,to,center,r=1.15){
  const x=from[0]-center[0],z=from[1]-center[1],dx=to[0]-from[0],dz=to[1]-from[1],
    a=dx*dx+dz*dz,b=2*(x*dx+z*dz),c=x*x+z*z-r*r;
  if(a<1e-9)return c<=0?[0,1]:null;
  const d=b*b-4*a*c;if(d<0)return null;
  const lo=Math.max(0,(-b-Math.sqrt(d))/(2*a)),hi=Math.min(1,(-b+Math.sqrt(d))/(2*a));
  return lo<=hi?[lo,hi]:null;
}
/** Compute intervals once per shot. Hold a door open while a route ends
 * in its threshold, including the pause before the next route. */
export function doorOpenings(world,town,stage,layout,nav,interactions){
  if(!world||!town?.at)return {};
  let byWorld=cache.get(stage);if(!byWorld){byWorld=new WeakMap();cache.set(stage,byWorld);}
  let bySpot=byWorld.get(world);if(!bySpot){bySpot=new Map();byWorld.set(world,bySpot);}
  const key=town.at.key+'|'+layout.streetZ;if(bySpot.has(key))return bySpot.get(key);
  const toWorld=([x,z])=>localPoint(town.at,x,z-layout.streetZ),tracks={};
  for(const [i,route] of Object.entries(nav?.routes??{})){
    if(!route.points)continue;
    const id=stage.actions[Number(i)]?.subject;if(!id)continue;
    (tracks[id]??=[]).push(...timedPath(route.points.map(toWorld),route.start,route.start+route.duration));
  }
  for(const [id,parts] of Object.entries(interactions?.segments??{}))
    for(const p of parts)(tracks[id]??=[]).push(...timedPath(p.points,p.start,p.end));
  const result={};
  for(const door of worldDoors(world)){
    const explicit=(interactions?.smart?.events??[]).filter(e=>e.target.door===door.id&&e.action.kind==='openDoor');
    const [house,room]=door.id.split('/door/');
    const requested=(stage.actions??[]).some(a=>a.kind==='openDoor'&&a.worldTarget?.startsWith(house+'/'+room+'/smart/door-'));
    const intervals=[];
    if(!explicit.length&&!requested)for(const parts of Object.values(tracks)){
      parts.sort((a,b)=>a.start-b.start);
      let prev=null;
      for(const p of parts){
        if(!prev&&p.start>0&&doorInterval(p.from,p.from,door.at))intervals.push([0,p.start]);
        if(prev&&p.start>prev.end) {
          const held=doorInterval(prev.to,prev.to,door.at);
          if(held)intervals.push([prev.end,p.start]);
        }
        const hit=doorInterval(p.from,p.to,door.at);
        if(hit&&!explicit.length&&!requested)intervals.push(hit.map(k=>p.start+(p.end-p.start)*k));
        prev=p;
      }
      if(prev&&doorInterval(prev.to,prev.to,door.at))intervals.push([prev.end,Infinity]);
    }
    for(const {action:a} of explicit){
      const end=a.start+a.duration;
      const crossing=Object.values(tracks).flat().filter(p=>p.end>=end&&doorInterval(p.from,p.to,door.at));
      intervals.push([a.start+.15,Math.max(end,...crossing.map(p=>p.end))]);
    }
    if(intervals.length)result[door.id]=intervals;
  }
  bySpot.set(key,result);return result;
}
export function doorAmount(intervals,time){
  return Math.max(0,...(intervals??[]).map(([a,b])=>ease((time-a+.5)/.5)*(1-ease((time-b-.2)/.5))));
}
