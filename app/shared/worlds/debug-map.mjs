import {solidVolumes} from './walk.mjs';
import {alongRoute} from './navigation.mjs';
import {localPoint} from './room-layout.mjs';
import {pathHeading} from './walk-facing.mjs';
import {rootFraction,ease} from '../stick/motion.mjs';

/** Read-only snapshot of the same world geometry and routes used by the shot. */
export function worldDebugMap(world,spot,streetZ,plan,stage,camera,time){
  const toWorld=([x,z])=>localPoint(spot,x,z-streetZ);
  const actors=(stage.actors??[]).map(a=>{
    let start=plan.starts?.[a.id],at=start,heading=null;
    const paths=[];
    for(const [index,action] of [...(stage.actions??[]).entries()].sort((p,q)=>p[1].start-q[1].start)){
      if(action.subject!==a.id)continue;
      const r=plan.routes[index];
      if(!r)continue;
      const points=r.points??[r.from,r.end];
      if(!points.every(Boolean))continue;
      paths.push({kind:r.kind,points:points.map(toWorld),start:r.start,duration:r.duration});
      start??=points[0];at??=points[0];
      if(time>=r.start){
        const raw=Math.min(1,(time-r.start)/r.duration);
        const progress=r.points?rootFraction(raw):ease(raw);
        at=alongRoute(points,progress);
        heading=pathHeading(points,progress)?.direction??null;
      }
    }
    const angle=spot.turn??0,c=Math.cos(angle),s=Math.sin(angle);
    return {id:a.id,start:start&&toWorld(start),at:at&&toWorld(at),
      facing:heading&&[heading[0]*c+heading[1]*s,-heading[0]*s+heading[1]*c],paths};
  });
  return {solids:solidVolumes(world),actors,camera:camera&&{
    position:toWorld([camera.position[0],camera.position[2]]),
    target:toWorld([camera.target[0],camera.target[2]]),fov:camera.fov},
    warnings:plan.warnings??[]};
}
