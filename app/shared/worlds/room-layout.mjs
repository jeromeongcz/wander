/** Shared geometry for every house with the standard three-room floor plan. */
export const KITCHEN=5.4,LIVING=3.5,BEDROOM=3.3,DEPTH=4.4;
export const DINING_X=-.99,KITCHEN_CHAIR_X=-1.5;
export const hasRooms=house=>house?.type==='house'&&(house.rooms===true||house.story===true);
export const roomSize=house=>hasRooms(house)?{w:KITCHEN,d:DEPTH}:{w:house.w??4,d:house.d??3.4};
export const roomSpan=house=>{const {w,d}=roomSize(house);return {w:w+LIVING+BEDROOM,d,centerX:-(LIVING+BEDROOM)/2};};
export function roomBounds(house){
  const {w,d,centerX}=roomSpan(house),[x,z]=localPoint(house,centerX,0),a=house.turn??0,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a));
  return {x,z,w:w*c+d*s,d:w*s+d*c};
}
export function localPoint(house,x,z){
  const a=house.turn??0,c=Math.cos(a),s=Math.sin(a);
  return [house.x+x*c+z*s,house.z-x*s+z*c];
}
export function localOffset(house,x,z){
  const [px,pz]=localPoint(house,x,z);return [px-house.x,pz-house.z];
}
export function housePoint(house,x,z,y=0){const [px,pz]=localPoint(house,x,z);return [px,y,pz];}
/** Rotates a chosen room into the video stage's forward-facing camera frame. */
export function stageTransform(spot,streetZ){const angle=spot.turn??0,c=Math.cos(angle),s=Math.sin(angle);return {angle:-angle,x:-spot.x*c+spot.z*s,y:-spot.y,z:streetZ-spot.x*s-spot.z*c};}
export const roomViews=[
  {room:'kitchen',label:'Kitchen',x:-.2,z:-.45,front:2.4,half:2.2,window:[-.7,1.85],doors:[[-2.5,1.85],[1.65,2.5]],viewX:-.9,lookX:-.5},
  {room:'living',label:'Living room',x:-4.45,z:.7,front:1.25,half:1.4,window:[-.72,1.83],doors:[[-1.75,.7],[.85,1.45]],viewX:-5.175,lookX:-4.6},
  {room:'bedroom',label:'Bedroom',x:-7.85,z:.95,front:1,half:1.2,window:[0,1.83],doors:[null,[1.65,.45]],viewX:-7.85,lookX:-7.85},
];
