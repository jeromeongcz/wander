import {worldRoutes,routedActors} from './navigation.mjs';
import {layout3d} from '../stick3d/layout.mjs';
import {localPoint} from './room-layout.mjs';
import {townStand} from './stage-frame.mjs';
import {smartPlan} from './smart-actions.mjs';
import {interactionRoutes} from './interaction-routes.mjs';
import {axisAt,cameraActorsAt,worldCamera} from './world-camera.mjs';

/** Carry resolved positions through consecutive shots in the same house or place.
 * Explicit standing spots take precedence. A memory cut resets continuity. */
export function addMovementContinuity(entries,placements){
  let previous=null;
  for(const e of entries){
    if(!e.world||!e.spot||!e.stage){previous=null;continue;}
    const placement=placements.get(e.id)??{};
    delete placement.cameraAxis;
    const same=previous&&(e.spot.houseId
      ?e.spot.houseId===previous.spot.houseId:e.spot.key===previous.spot.key);
    const starts={};
    const seats={};
    const dishes=same&&!e.stage.memory?{...previous.dishes}:{};
    if(same&&!e.stage.memory&&previous.axis&&e.stage.worldCamera)placement.cameraAxis=previous.axis;
    if(Object.keys(dishes).length)placement.smartDishes={...dishes};
    if(same&&!e.stage.memory)for(const a of e.stage.actors??[])
      if(!a.worldStart&&previous.ends[a.id]){
        starts[a.id]=previous.ends[a.id];
        if(previous.seats[a.id])seats[a.id]=previous.seats[a.id];
      }
    if(Object.keys(starts).length)placement.motionStarts=starts;
    if(Object.keys(seats).length)placement.motionSeats=seats;
    placements.set(e.id,placement);
    const layout=layout3d(e.stage),town={at:e.spot,placement};
    const nav=worldRoutes(e.world,town,e.stage,layout,townStand);
    const ends={},endSeats={...seats};
    for(const a of routedActors(layout.actors,e.stage,nav,e.seconds??0)){
      if(a.worldPosition){
        const [x,z]=a.worldPosition;
        ends[a.id]=localPoint(e.spot,x,z-layout.streetZ);
      }
    }
    for(const [i,action] of [...(e.stage.actions??[]).entries()].sort((a,b)=>a[1].start-b[1].start)){
      if(!nav.routes[i])continue;
      if(action.kind==='sit')endSeats[action.subject]=action.worldTarget;
      if(action.kind==='stand'||action.kind==='walk'||action.kind==='run')delete endSeats[action.subject];
    }
    const smart=smartPlan(e.world,{...town,placement},e.stage,layout,townStand);
    for(const {action,target} of smart.events){
      if(smart.segments[action.subject])ends[action.subject]=target.stand;
      if(action.kind==='washDishes')dishes[target.id]={position:target.rack,tilt:Math.PI/2};
    }
    let axis=null;
    if(e.stage.worldCamera){
      const movement=interactionRoutes(e.world,town,e.stage,layout,townStand),
        actors=cameraActorsAt(town,e.stage,layout,townStand,nav,movement,e.seconds??0),
        resolved=worldCamera({world:e.world,spot:e.spot,Z:layout.streetZ,stage:e.stage,actors,routes:nav,movement,
          time:e.seconds??0,seconds:e.seconds??0,axis:placement.cameraAxis,furniture:placement.furniture,
          base:{position:[0,1.6,layout.streetZ+5],target:[0,1.4,layout.streetZ],fov:40}});
      if(resolved.active)axis=axisAt(actors,resolved.camera.position);
    }
    previous={spot:e.spot,ends,seats:endSeats,dishes,axis};
  }
  return placements;
}
