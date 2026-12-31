import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {CUT} from '../../app/shared/stick3d/world.mjs';
import {WORLD_SCALE} from '../../app/shared/stick3d/layout.mjs';
import story from './story.json';
import {buildWorld} from './world.mjs';
import {figureTextures} from './figures.mjs';

const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;document.body.prepend(renderer.domElement);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(42,1,.1,250),controls=new OrbitControls(camera,renderer.domElement);
controls.enableDamping=true;controls.maxPolarAngle=Math.PI/2-.04;controls.maxDistance=45;
const fit=()=>{renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();};addEventListener('resize',fit);fit();
const {home}=buildWorld(scene);

/** A character is a drawing that stands up and turns to the camera; which side of it shows depends on where the camera is. */
const VIEWS=['front','right','back','left'],S=WORLD_SCALE*1.05;
function person(id,x,z,heading){
  const stills=Object.fromEntries(VIEWS.map(v=>[v,figureTextures(story,id,v,false)])),walks={};
  const material=new THREE.MeshBasicMaterial({transparent:true,alphaTest:.5,side:THREE.DoubleSide}),mesh=new THREE.Mesh(new THREE.PlaneGeometry(CUT.width*S,CUT.height*S),material);
  mesh.castShadow=true;mesh.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,alphaTest:.5});scene.add(mesh);
  return {id,x,z,heading,walking:false,
    update(t){
      const toCamera=Math.atan2(camera.position.x-this.x,camera.position.z-this.z),turn=Math.atan2(Math.sin(toCamera-this.heading),Math.cos(toCamera-this.heading));
      const view=VIEWS[(Math.round(turn/(Math.PI/2))+4)%4];
      const frames=this.walking?(walks[view]??=figureTextures(story,id,view,true)):stills[view],map=frames[Math.floor(t*12)%frames.length];
      if(material.map!==map){material.map=map;mesh.customDepthMaterial.map=map;material.needsUpdate=true;mesh.customDepthMaterial.needsUpdate=true;}
      mesh.position.set(this.x,(CUT.height/2-CUT.foot)*S+.06,this.z);mesh.rotation.y=toCamera;
    }};
}
const [lia,noel,cora]=story.designs.cast;
const nanay=person(cora,-6.4,1.7,0),brother=person(noel,-3.4,2.2,-.5),walker=person(lia,-4.2,6.8,Math.PI/2),people=[nanay,brother,walker];

// Lia walks out of the house, down the road to the market, and back.
const path=[[-4.2,6.8],[0,6.8],[0,-15.5]].map(([x,z])=>new THREE.Vector2(x,z)),lengths=path.slice(1).map((p,i)=>p.distanceTo(path[i])),total=lengths.reduce((a,b)=>a+b),PACE=1.6;
function walk(t){
  const trip=total/PACE,cycle=(t%(2*(trip+2))),back=cycle>trip+2,local=back?cycle-trip-2:cycle;
  walker.walking=local<trip;let left=Math.min(local,trip)*PACE;if(back)left=total-left;
  let i=0;while(i<lengths.length-1&&left>lengths[i])left-=lengths[i++];
  const at=path[i].clone().lerp(path[i+1],Math.min(1,left/lengths[i])),way=path[i+1].clone().sub(path[i]).multiplyScalar(back?-1:1);
  walker.x=at.x;walker.z=at.y;walker.heading=Math.atan2(way.x,way.y);
}
const V=(x,y,z)=>new THREE.Vector3(x,y,z),ease=p=>p*p*(3-2*p);
const spots={
  'Whole town':[V(19,17,22),V(-1,0,-5)],
  'Street':[V(4,2.4,13),V(-3,1.4,3)],
  'Kitchen':[V(-4.7,2.3,9.4),V(-5,1.3,2.4)],
  'Market':[V(-.4,3,-10),V(0,1.3,-18)],
  'Top view':[V(-1,34,1),V(-1,0,-5)],
};
let move=null,follow=false,circle=false;
function go(to,seconds=1.4){move={from:[camera.position.clone(),controls.target.clone()],to,start:performance.now(),seconds};}
function flyIn(){camera.position.set(14,13,21);controls.target.set(-2,1,0);go(spots.Kitchen,2.2);}
const ui=document.getElementById('ui');
const button=(name,run)=>{const b=document.createElement('button');b.textContent=name;b.onclick=()=>{follow=circle=false;move=null;run();};ui.append(b);};
button('Fly in',flyIn);
for(const [name,spot] of Object.entries(spots))button(name,()=>go(spot));
button('Follow Lia',()=>{follow=true;});
button('Circle the house',()=>{circle=true;controls.target.set(-5,1.2,2.6);});
addEventListener('pointerdown',e=>{if(e.target===renderer.domElement){move=null;follow=circle=false;}});

camera.position.set(...spots.Street[0].toArray());controls.target.copy(spots.Street[1]);
const local=V(0,0,0);
function frame(now){
  const t=now/1000;walk(t);
  if(move){const k=ease(Math.min(1,(now-move.start)/1000/move.seconds));camera.position.lerpVectors(move.from[0],move.to[0],k);controls.target.lerpVectors(move.from[1],move.to[1],k);if(k===1)move=null;}
  if(follow){controls.target.lerp(V(walker.x,1.3,walker.z),.12);camera.position.lerp(V(walker.x+3.2,2.6,walker.z+4.6),.06);}
  if(circle){const a=t*.35;camera.position.set(-5+Math.sin(a)*10,4.5,2.6+Math.cos(a)*10);}
  controls.update();
  // Looking at the house from in front of it, or from above, opens it.
  home.group.worldToLocal(local.copy(camera.position));
  const open=controls.target.distanceTo(home.group.position)<4&&(local.z>2.2||local.y>4);
  for(const part of home.hide)part.visible=!open;
  for(const p of people)p.update(t);
  renderer.render(scene,camera);requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__world={camera,controls,go,spots,flyIn,follow:()=>{follow=true;}};
