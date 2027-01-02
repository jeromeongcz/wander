import {hasRooms,roomSize,LIVING,BEDROOM,localPoint,KITCHEN_CHAIR_X} from './room-layout.mjs';

/** Movable pieces share their dimensions with the house drawing and walk map. */
export function furnitureIn(world){
  return (world?.items??[]).filter(h=>hasRooms(h)&&h.id).flatMap(h=>{
    const {w,d}=roomSize(h),x1=-w/2-LIVING,x0=x1-BEDROOM,s=(x1-w/2)/2;
    return [
      ['kitchen','chair','Kitchen chair',KITCHEN_CHAIR_X,1.25,Math.PI/2,.5,.5,.83],
      ['living','sofa','Sofa',s-.1,-d/2+.6,0,1.9,.72,.75],
      ['living','armchair','Armchair',x1+.55,.25,Math.PI/2,.85,.72,.75],
      ['living','coffee-table','Coffee table',s,.15,0,1,.55,.49],
      ['bedroom','stool','Stool',x0+1.2,1.5,0,.4,.4,.5],
    ].map(([room,kind,label,x,z,turn,w,d,grip])=>({
      id:h.id+'/'+room+'/furniture/'+kind,houseId:h.id,room,kind,label:(h.address??h.label??h.id)+' · '+label,
      x,z,turn,w,d,grip,
    }));
  });
}
export function furnitureLocal(h,x,z){
  const a=h.turn??0,c=Math.cos(a),s=Math.sin(a),dx=x-h.x,dz=z-h.z;
  return [dx*c-dz*s,dx*s+dz*c];
}
export function furnitureCenter(world,f,positions={}){
  const h=world.items.find(i=>i.id===f.houseId),p=positions[f.id]??f;
  const [x,z]=localPoint(h,p.x,p.z);
  return {x,z,turn:(h.turn??0)+f.turn};
}
export function furnitureOffsets(plan,time){
  const out={};
  for(const m of plan?.moves??[]){
    const t=Math.max(0,Math.min(1,(time-m.contact)/(m.end-m.contact)));
    // The character follows the same distance-based route.
    const k=t;
    out[m.id]=m.from.map((v,i)=>v+(m.to[i]-v)*k);
  }
  return out;
}
