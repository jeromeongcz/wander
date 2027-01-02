import {localPoint,roomViews,KITCHEN,LIVING,BEDROOM} from './room-layout.mjs';

/** Interaction points are in the house's own frame, shared by planning and playback. */
export const smartKinds=['washDishes','knock','waitDoor','openDoor','peek','wipeSurface','sweepFloor'];
export const smartKind=kind=>smartKinds.includes(kind);
export function smartObjects(world,spot,positions={}){
  if(!spot?.houseId||!spot.room)return [];
  const house=world?.items.find(h=>h.id===spot.houseId),view=roomViews.find(v=>v.room===spot.room);
  if(!house||!view)return [];
  const {room}=spot,x1=-KITCHEN/2-LIVING,x0=x1-BEDROOM,living=(-KITCHEN/2+x1)/2;
  const out=[];
  const add=(key,label,actions,stand,face,hands,tool=null,extra={})=>{
    if(extra.furniture&&positions[extra.furniture]){
      const {x,z}=positions[extra.furniture],dx=x-extra.origin[0],dz=z-extra.origin[1];
      const move=([x,z])=>[x+dx,z+dz];
      stand=move(stand);face=move(face);hands=hands.map(([x,y,z])=>[x+dx,y,z+dz]);
    }
    const [x,z]=localPoint(house,...stand),[fx,fz]=localPoint(house,...face);
    if(extra.rack){const [rx,ry,rz]=extra.rack,[wx,wz]=localPoint(house,rx,rz);extra={...extra,rack:[wx,ry+.2,wz]};}
    if(extra.dish){const [dx,dy,dz]=extra.dish,[wx,wz]=localPoint(house,dx,dz);extra={...extra,dish:[wx,dy+.2,wz]};}
    if(extra.faucet){const [dx,dy,dz]=extra.faucet,[wx,wz]=localPoint(house,dx,dz);extra={...extra,faucet:[wx,dy+.2,wz]};}
    if(extra.peek)extra={...extra,peek:{...extra.peek,edge:localPoint(house,...extra.peek.edge)}};
    out.push({id:house.id+'/'+room+'/smart/'+key,label,room,actions,stand:[x,z],face:[fx,fz],
      hands:hands.map(([hx,y,hz])=>{const [px,pz]=localPoint(house,hx,hz);return [px,y+.2,pz];}),
      tool,...extra});
  };
  if(room==='kitchen'){
    add('sink','Kitchen sink',['washDishes'],[.1,-1.2],[.35,-1.78],[[.28,.96,-1.62],[.42,.96,-1.76]],null,
      {rack:[-.25,1.03,-1.7],dish:[.35,.96,-1.7],faucet:[.35,1.2,-1.92]});
    add('table','Dining table',['wipeSurface'],[.4,-.08],[-.12,-.08],[[-.12,.87,-.08]],'cloth');
    add('floor','Kitchen floor',['sweepFloor'],[.8,.9],[.8,.1],[[.8,1.05,.55]],'broom');
    add('window','Kitchen window',['peek'],[.28,1.62],[ -.5,2.2],[[.08,1.3,2.2]],null,
      {peek:{edge:[0,2.2],side:-1}});
  }
  if(room==='living'){
    add('table','Coffee table',['wipeSurface'],[living+.3,.95],[living,.15],[[living+.25,.49,.35]],'cloth',
      {furniture:house.id+'/living/furniture/coffee-table',origin:[living,.15]});
    add('floor','Living room floor',['sweepFloor'],[living+.5,1.4],[living+.5,.55],[[living+.5,1.05,1.05]],'broom');
  }
  if(room==='bedroom'){
    add('desk','Bedroom desk',['wipeSurface'],[x0+1.15,.7],[x0+.42,.7],[[x0+.42,.75,.7]],'cloth');
    add('floor','Bedroom floor',['sweepFloor'],[x1-.9,1.4],[x1-1.5,.8],[[x1-1.2,1.05,.9]],'broom');
  }
  if(room==='kitchen'||room==='living'){
    const x=room==='kitchen'?1.45:living+.85,door=house.id+'/door/'+room;
    for(const [side,z,faceZ] of [['inside',1.65,2.2],['outside',2.78,2.2]]){
      add('door-'+side,room+' door · '+side,['knock','waitDoor','openDoor'],[x,z],[x,faceZ],
        [[x+.1,1.0,faceZ]],null,{door,side});
    }
    add('door-peek',room+' door · peek',['peek'],[x+.72,1.55],[x,2.2],[],null,
      {door,peek:{edge:[x+.55,2.2],side:-1}});
    if(room==='living'){
      const edge=living+.85-.55;
      add('window','Living room window',['peek'],[edge+.2,1.6],[edge-.5,2.2],[[edge,1.3,2.2]],null,
        {peek:{edge:[edge,2.2],side:-1}});
    }
  }
  return out;
}
