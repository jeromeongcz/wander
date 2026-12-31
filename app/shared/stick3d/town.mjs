/** A shot played inside the story's town: people take their places at one spot of it, the camera stays inside its walls, and the town is the set. */
import * as THREE from 'three';
import {buildWorld} from '../worlds/build.mjs';
import {builtInWorlds} from '../worlds/world.mjs';

/** What a room of the town already has, so the shot's own drawing of it is left out unless somebody holds it. */
const HAVE={kitchen:/table|chair|stool|plate|chicken|pot\b|stove|sink|fridge|refrigerator|shelf|counter|cabinet|window|rice cooker|lamp/i,living:/sofa|armchair|chair|table|tv\b|television|shelf|fan\b|rug|lamp|window/i,bedroom:/\bbed\b|cabinet|pillow|blanket|desk|stool|lamp|window/i};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

/** The flat room lifts hands over its own table. That suits what belongs on a table; somebody with something brought in stands as on open ground. */
export function townStick(stick){
  const have=stick.town?.at.half&&HAVE[stick.town.at.key],names=new Map((stick.designs.models??[]).map(m=>[m.id,m.name??'']));
  if(!have||!(stick.stage.props??[]).some(p=>!have.test(names.get(p.model)??'')))return stick;
  return {...stick,stage:{...stick.stage,environment:'village',place:undefined,matchView:undefined}};
}
/** Where someone planned at `[x,y,z]` stands: indoors the stage is drawn in to fit the room. */
export function townStand(town,position,streetZ){
  const {half}=town.at,[x,y,z]=position;
  return half?[clamp(x>0?x:x*.75,-half,half),y,streetZ+clamp((z-streetZ)*.45,-.85,0)]:position;
}
/** The shot's cut-outs, standing in the town. */
export function townCutouts(town,cutouts,designs,stage,streetZ){
  const names=new Map((designs.models??[]).map(m=>[m.id,m.name??''])),have=town.at.half&&HAVE[town.at.key];
  // A thing's name comes from its own drawing, or from the prop it is in the shot's plan; the stand drawn under loose props is furniture too.
  const named=c=>names.get(c.thing)??names.get(stage.props?.[/^prop(\d+)$/.exec(c.id)?.[1]]?.model)??'';
  return cutouts.filter(c=>!(town.at.half&&c.id==='crowd')&&!(have&&!c.of&&(/^table\d+$/.test(c.id)||have.test(named(c))))).map(c=>({...c,position:townStand(town,c.position,streetZ)}));
}
/** A camera that would step back through the front wall stays inside it, with a wider lens that shows as much. */
export function townCamera(town,cam,streetZ){
  const {front}=town.at;if(!front)return cam;
  const max=streetZ+front,[px,py,pz]=cam.position,[tx,ty,tz]=cam.target;
  if(pz<=max||tz>=max)return {...cam,position:[px,Math.min(py,2.7),pz]};
  const k=(max-tz)/(pz-tz),position=[tx+(px-tx)*k,Math.min(ty+(py-ty)*k,2.7),max],fov=Math.min(100,2*Math.atan(Math.tan(cam.fov*Math.PI/360)/k)*180/Math.PI);
  return {...cam,position,fov};
}
const built=new Map();
/** The town around a spot, moved so that the spot is where the stage's middle is. Each town is built once for each time of day. */
export function townSet(town,time,streetZ){
  const world=town.world??builtInWorlds.find(w=>w.id===town.id)?.world;
  if(!world)throw new Error('The story’s town is missing.');
  const hour=time==='sunset'?'afternoon':time??world.time,key=town.id+'|'+hour+'|'+(town.world?JSON.stringify(town.world):'');
  let group=built.get(key);
  if(!group){
    group=new THREE.Group();
    // shortcut: a saved town's drawn buildings stay plain in videos; hand their drawings over when somebody films such a town.
    const made=buildWorld(group,{...world,time:hour},{}),low=new THREE.PerspectiveCamera();low.position.set(0,2,0);made.openFor(low,new THREE.Vector3());
    built.set(key,group);
  }
  group.position.set(-town.at.x,-town.at.y,streetZ-town.at.z);
  return group;
}
