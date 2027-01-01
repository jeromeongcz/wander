/** The default 3D layout of a stage: where everyone stands in depth, the camera, and what the 3D world cannot show. Pure: it reads a stage and writes nothing. */
import {STREET_Z,CAMERA_Z} from '../stick/stage.mjs';

/** World units per flat-stage unit: a character stays in proportion to the 3D houses, and positions shrink with it. */
export const WORLD_SCALE=.55;
const TARGET=[.9,1.7,0];

/** Every field a stage carries today and what the 3D world does with it. A test fails if a field has no row. */
export const coverage3d={
  memory:'supported: marks a passage into the past for editing transitions',
  intent:'in a story town the camera follows why the shot exists; elsewhere the shot and camera chosen for it apply',
  worldCamera:'supported in a story town: low, high, point-of-view, side-follow, orbit and doorway views use the existing perspective camera',
  environment:'the matching 3D set',
  place:'supported: its shapes become solid furniture, things on the wall and lamps; a look with its own set leaves it out with a warning',
  actors:'supported: a flat cut-out with the same poses and timing, standing at x and depth',
  actions:'supported: walk, run and path also move in depth with targetDepth',
  focus:'supported: the camera frames the focus',refocus:'supported: the picture does not cut to whoever speaks',over:'supported: shoulder framing',
  props:'a 3D model when one exists, else a flat cut-out of the 2D picture',
  objects:'a 3D model when one exists, else a flat cut-out; riders sit at their seat offsets',
  camera:'supported: static, track, pan, zoom, a strong move in and a pull back as a perspective camera',shot:'supported: wide, medium, close and shoulder',
  matchView:'the same drawing as 2D, from the viewpoint of the reference',ownView:'not drawn: it keeps the shot from following the reference',viewAsked:'not drawn: it marks the shot for review',floor:'not drawn: it chooses the sound of footsteps',
  time:'light colour',life:'ambient motion',
  effect:'weather and similar as particles and fog; until drawn, a warning "effect X not drawn in 3D"',
  transition:'the 2D overlay after the 3D frame is copied',comic:'the 2D overlay after the 3D frame is copied',
  crowd:'one wide cut-out of the crowd behind the cast',
  view3d:'supported: camera angle, height, distance and field of view inside fixed limits',
  inserts:'supported as an overlay or full frame drawn after the 3D frame; placing one inside the 3D scene is not supported yet',
};

const lanes=(actors)=>{
  const placed=[];
  for(const a of actors){
    let depth=Number.isFinite(a.depth)?a.depth:0;
    if(!Number.isFinite(a.depth))while(placed.some(p=>p.depth===depth&&Math.abs(p.x-a.x)<1.1)&&depth<3)depth+=1;
    placed.push({id:a.id,x:a.x,depth});
  }
  return placed;
};

export function viewCamera(view={}){
  const angle=(view.angle??0)*Math.PI/180,distance=view.distance??CAMERA_Z;
  return {position:[1.3+distance*Math.sin(angle),view.height??2,distance*Math.cos(angle)],target:[...TARGET],fov:view.fov??40};
}

export function layout3d(stage,{seconds=0}={}){
  const warnings=[],camera=viewCamera(stage.view3d),placed=lanes(stage.actors??[]);
  const actors=(stage.actors??[]).map((a,i)=>({id:a.id,x:a.x,depth:placed[i].depth,z:STREET_Z-placed[i].depth}));
  const actions=(stage.actions??[]).map(a=>({...a,...(a.targetDepth!==undefined?{targetZ:STREET_Z-a.targetDepth}:{})}));
  if(stage.effect&&stage.effect!=='none')warnings.push(`effect ${stage.effect} not drawn in 3D yet`);
  const near=camera.position[2]-4.5;
  for(const a of actors)if(a.z>near)warnings.push(`${a.id} is close to the camera`);
  for(const [i,a] of actors.entries())for(const b of actors.slice(i+1))if(a.depth===b.depth&&Math.abs(a.x-b.x)<.5)warnings.push(`${a.id} and ${b.id} overlap`);
  for(const a of actors){
    const xs=[a.x,...actions.filter(m=>m.subject===a.id&&Number.isFinite(m.targetX)).map(m=>m.targetX)];
    if(xs.every(x=>Math.abs(x)>8))warnings.push(`${a.id} is offscreen for the whole shot`);
  }
  return {scale:WORLD_SCALE,streetZ:STREET_Z,seconds,camera,actors,actions,props:stage.props??[],objects:stage.objects??[],warnings};
}

/** An actor's depth at a time: it changes only during an action with a targetDepth, linearly over that action. */
export function depthAt(layout,id,t){
  let depth=layout.actors.find(a=>a.id===id)?.depth??0;
  const moves=layout.actions.filter(a=>a.subject===id&&a.targetDepth!==undefined).sort((a,b)=>a.start-b.start);
  for(const m of moves){
    if(t<=m.start)break;
    const progress=Math.min(1,(t-m.start)/m.duration);
    depth=depth+(m.targetDepth-depth)*progress;
    if(progress<1)break;
  }
  return depth;
}
