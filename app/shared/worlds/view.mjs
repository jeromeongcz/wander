/** A world you can look around in: the camera, the named viewpoints and the fly-in. */
import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {buildWorld} from './build.mjs';
import {recipeFor} from './places.mjs';

const V=(x,y,z)=>new THREE.Vector3(x,y,z),ease=p=>p*p*(3-2*p);
/** Viewpoints taken from what the world holds. */
export function spotsOf(world){
  const home=world.items.find(i=>i.inside)??world.items.find(i=>i.type==='house'),stalls=world.items.filter(i=>i.type==='stall');
  const spots={'Whole town':[V(44,46,48),V(0,0,-10)],'Street':[V(3.5,2.6,13),V(-2,1.4,1)],'Top view':[V(0,100,2),V(0,0,-6)]};
  if(home)spots[home.inside?'Kitchen':'House']=[V(home.x+.3,2.5,home.z+6.8),V(home.x,1.4,home.z)];
  // The story's house keeps its walls: a view inside flies in through that room's window.
  if(home?.story)for(const [label,window,look] of [['Kitchen',-.9,-.5],['Living room',-5.175,-4.6],['Bedroom',-7.85,-7.85]])spots[label]=[V(home.x+window,2.2,home.z+1.95),V(home.x+look,.9,home.z-1),V(home.x+window,1.85,home.z+4.2)];
  if(home?.front||home?.story)spots['House front']=[V(home.x-1.5,5.8,home.z+11.4),V(home.x,1.8,home.z+5.4)];
  // A look at each part of town that has something in it, from far and high enough to see over the buildings across the street.
  for(const [label,name] of [['Church','Harap ng simbahan'],['School','Harap ng paaralan'],['Hospital','Hospital: Exterior'],['Terminal','City terminal'],['Village','Harap ng bahay kubo'],['Cemetery','Harap ng sementeryo']]){
    const p=world.items.find(i=>i.type==='place'&&i.name===name);if(!p)continue;const far=recipeFor(name).w*1.5+5;
    spots[label]=[V(p.x+Math.sin(p.turn??0)*far+3,far*.55,p.z+Math.cos(p.turn??0)*far),V(p.x,2,p.z)];
  }
  // A town with public buildings is shown from the south, like its map, with a view of each place.
  const civic=kind=>world.items.find(i=>i.type==='civic'&&i.kind===kind);
  if(civic('church')){
    spots['Whole town']=[V(2,92,70),V(0,0,-62)];spots['Top view']=[V(0,230,-52),V(0,0,-58)];
    for(const [label,kind,back,high,aside=4] of [['Plaza','gazebo',30,17],['Church','church',24,11],['Market','market',22,11],['School','school',36,22],['Terminal','terminal',24,12],['Cemetery','cemetery',20,13],['River','bridge',7,12,28],['Province','hut',40,27],['Chapel','chapel',17,9],['Farms','barn',30,19],['Rice fields','farmer',30,19],['Lookout','lookout',34,18]]){
      const p=civic(kind);if(p)spots[label]=[V(p.x+aside,high,p.z+back),V(p.x,2,p.z)];
    }
  }
  if(stalls.length){const x=stalls.reduce((a,s)=>a+s.x,0)/stalls.length,z=Math.max(...stalls.map(s=>s.z));spots.Market=[V(x-.5,3.4,z+8),V(x,1.2,z-1.5)];}
  return spots;
}
/** One still of the whole town, for its card. */
export function worldPicture(world,designs){
  const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,logarithmicDepthBuffer:true});
  renderer.setSize(480,270,false);
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(42,16/9,.3,1200);
  let built;
  try{
    built=buildWorld(scene,world,designs);
    const [from,to]=spotsOf(world)['Whole town'];
    camera.position.copy(from);camera.lookAt(to);built.openFor(camera,to);
    renderer.render(scene,camera);
    return renderer.domElement.toDataURL('image/jpeg',.85);
  }finally{built?.dispose();renderer.dispose();renderer.forceContextLoss();}
}
/** Draws `world` into `element` until dispose(). `tick(t,camera,controls)` lets the caller move what it added to `scene`. */
export function openWorld(element,world,{tick,designs}={}){
  const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,logarithmicDepthBuffer:true});
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.domElement.style.display='block';element.prepend(renderer.domElement);
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(42,1,.3,1200),controls=new OrbitControls(camera,renderer.domElement);
  controls.enableDamping=true;controls.maxPolarAngle=Math.PI/2-.04;controls.maxDistance=320;
  const fit=()=>{const w=element.clientWidth||1,h=element.clientHeight||1;renderer.setSize(w,h);camera.aspect=w/h;camera.fov=camera.aspect<.8?62:42;camera.updateProjectionMatrix();};
  const watcher=new ResizeObserver(fit);watcher.observe(element);fit();
  const built=buildWorld(scene,world,designs,{houseNames:true}),spots=spotsOf(world);
  const house=world.items.find(i=>i.story);
  let move=null,circle=null,stopped=false;
  const go=(name,seconds=1.4)=>{circle=null;move={from:[camera.position.clone(),controls.target.clone()],to:spots[name],start:performance.now(),seconds:spots[name][2]?seconds*1.8:seconds};};
  const first=spots.Kitchen?'Kitchen':'Street';
  camera.position.copy(spots.Street[0]);controls.target.copy(spots.Street[1]);
  renderer.domElement.addEventListener('pointerdown',()=>{move=circle=null;});
  function frame(now){
    if(stopped)return;
    if(move){
      const k=ease(Math.min(1,(now-move.start)/1000/move.seconds)),[at,to,via]=move.to;
      // With a window to go through: first up to it, then in.
      if(!via)camera.position.lerpVectors(move.from[0],at,k);else if(k<.65)camera.position.lerpVectors(move.from[0],via,k/.65);else camera.position.lerpVectors(via,at,(k-.65)/.35);
      controls.target.lerpVectors(move.from[1],to,k);if(k===1)move=null;
    }
    // Indoors there is little room to step back, so the lens widens.
    const base=camera.aspect<.8?62:42,p=camera.position,indoors=house&&p.y<3.1&&Math.abs(p.z-house.z)<(house.d??4.4)/2+.3&&p.x>house.x-(house.w??5.4)/2-6.8&&p.x<house.x+(house.w??5.4)/2;
    camera.userData.fov=base;const fov=camera.fov+((indoors?base+20:base)-camera.fov)*.12;if(Math.abs(fov-camera.fov)>.01){camera.fov=fov;camera.updateProjectionMatrix();}
    if(circle){const a=now/1000*.3;camera.position.set(circle.x+Math.sin(a)*11,5,circle.z+Math.cos(a)*11);}
    tick?.(now/1000,camera,controls);
    controls.update();built.openFor(camera,controls.target);renderer.render(scene,camera);requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return {scene,camera,controls,spots,go,rides:built.rides,canvas:renderer.domElement,
    setHouseNames(show){built.setHouseNames(show);},
    focusHouse(house){circle=null;move={from:[camera.position.clone(),controls.target.clone()],to:[V(house.x+5,7,house.z+9),V(house.x,1,house.z)],start:performance.now(),seconds:1.4};},
    flyIn(){camera.position.set(16,15,23);controls.target.set(-2,1,0);go(first,2.2);},
    circle(){move=null;circle=controls.target.clone();},
    still(){move=circle=null;},
    dispose(){stopped=true;watcher.disconnect();controls.dispose();built.dispose();renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();},
  };
}
