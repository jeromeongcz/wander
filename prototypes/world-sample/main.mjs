import * as THREE from 'three';
import {openWorld} from '../../app/shared/worlds/view.mjs';
import {builtInWorlds} from '../../app/shared/worlds/world.mjs';
import {CUT} from '../../app/shared/stick3d/world.mjs';
import {WORLD_SCALE} from '../../app/shared/stick3d/layout.mjs';
import story from './story.json';
import packed from './designs.gz';
import {makeScene} from './scene.mjs';
import {makePerson} from '../../app/shared/worlds/person.mjs';
import {figureTextures} from './figures.mjs';

// The town's drawings are packed to keep the page small; they are unpacked here, without fetching.
const designs=JSON.parse(await new Response(new Blob([Uint8Array.from(atob(packed),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
let follow=false,view,people=[],solid=null,scene=null;
// The chair on the camera's side of the table stood in front of the actors, so the sample films without it.
const room=designs['Berdeng bahay: Kusina'];room.items=room.items.filter(i=>!i.name.startsWith('Chair on the right'));
view=openWorld(document.getElementById('stage'),builtInWorlds[0].world,{designs,tick(t,camera,controls){
  if(scene?.tick(camera,controls.target))return;
  walk(t);
  if(follow){controls.target.lerp(new THREE.Vector3(walker.x,1.3,walker.z),.12);camera.position.lerp(new THREE.Vector3(walker.x+3.2,2.6,walker.z+4.6),.06);}
  for(const p of people)p.update(t,camera);
  // The solid one walks the same road a few steps behind; the two that stand side by side are for comparing.
  if(solid){const w=solid.walker;w.object.position.set(walker.x+Math.cos(walker.heading)*.7,.02,walker.z-Math.sin(walker.heading)*.7);w.object.rotation.y=walker.heading;w.update(t,walker.walking);solid.still.update(t,false);}
}});

/** A character is a drawing that stands up and turns to the camera; which side of it shows depends on where the camera is. */
const VIEWS=['front','right','back','left'],S=WORLD_SCALE*1.05;
function person(id,x,z,heading,lift){
  const stills=Object.fromEntries(VIEWS.map(v=>[v,figureTextures(story,id,v,false)])),walks={};
  const material=new THREE.MeshBasicMaterial({transparent:true,alphaTest:.5,side:THREE.DoubleSide}),mesh=new THREE.Mesh(new THREE.PlaneGeometry(CUT.width*S,CUT.height*S),material);
  mesh.castShadow=true;mesh.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,alphaTest:.5});view.scene.add(mesh);
  return {mesh,x,z,heading,walking:false,
    update(t,camera){
      const toCamera=Math.atan2(camera.position.x-this.x,camera.position.z-this.z),turn=Math.atan2(Math.sin(toCamera-this.heading),Math.cos(toCamera-this.heading));
      const side=VIEWS[(Math.round(turn/(Math.PI/2))+4)%4];
      const frames=this.walking?(walks[side]??=figureTextures(story,id,side,true)):stills[side],map=frames[Math.floor(t*12)%frames.length];
      if(material.map!==map){material.map=map;mesh.customDepthMaterial.map=map;material.needsUpdate=true;mesh.customDepthMaterial.needsUpdate=true;}
      mesh.position.set(this.x,(CUT.height/2-CUT.foot)*S+lift,this.z);mesh.rotation.y=toCamera;
    }};
}
const [lia,noel,cora]=story.designs.cast;
const nanay=person(cora,-6.4,1.7,0,.2),brother=person(noel,-3.4,2.2,-.5,.2),walker=person(lia,-4.2,6.8,Math.PI/2,.03);
people=[nanay,brother,walker];

// The same girl as a solid 3D figure: one walking, one standing beside her drawing.
solid={walker:makePerson(story.designs.people[lia]),still:makePerson(story.designs.people[lia])};
for(const p of [solid.walker,solid.still]){p.object.scale.setScalar(.95);view.scene.add(p.object);}
solid.still.object.position.set(1.2,.03,8);
people.push(person(lia,0,8,0,.03));
view.spots['Compare 2D and 3D']=[new THREE.Vector3(.6,1.7,12.2),new THREE.Vector3(.6,1.05,8)];

// Lia walks along the lane and down the road to the market, and back.
const path=[[-4.2,6.8],[0,6.8],[0,-16.5]].map(([x,z])=>new THREE.Vector2(x,z)),lengths=path.slice(1).map((p,i)=>p.distanceTo(path[i])),total=lengths.reduce((a,b)=>a+b),PACE=1.6;
function walk(t){
  const trip=total/PACE,cycle=t%(2*(trip+2)),back=cycle>trip+2,local=back?cycle-trip-2:cycle;
  walker.walking=local<trip;let left=Math.min(local,trip)*PACE;if(back)left=total-left;
  let i=0;while(i<lengths.length-1&&left>lengths[i])left-=lengths[i++];
  const at=path[i].clone().lerp(path[i+1],Math.min(1,left/lengths[i])),way=path[i+1].clone().sub(path[i]).multiplyScalar(back?-1:1);
  walker.x=at.x;walker.z=at.y;walker.heading=Math.atan2(way.x,way.y);
}

const home=builtInWorlds[0].world.items.find(i=>i.inside);
// The sample's own people step aside while the scene plays.
const others=()=>[...people.map(p=>p.mesh),solid.walker.object,solid.still.object];
scene=makeScene(view,home,{onPlay(){follow=false;for(const o of others())o.visible=false;document.body.classList.add('playing');},onStop(){for(const o of others())o.visible=true;document.body.classList.remove('playing');}});
const ui=document.getElementById('ui');
const button=(name,run)=>{const b=document.createElement('button');b.textContent=name;b.onclick=()=>{follow=false;scene.stop();view.still();run();};ui.append(b);};
const playing=document.createElement('button');playing.textContent='▶ Play scene 1';playing.onclick=async()=>{playing.textContent='Loading voices…';try{await scene.play();playing.textContent='▶ Play scene 1';}catch(e){playing.textContent='Could not play: '+e.message;}};ui.append(playing);
button('Fly in',view.flyIn);
for(const name of Object.keys(view.spots))button(name,()=>view.go(name));
button('Follow Lia',()=>{follow=true;});
button('Circle',view.circle);
document.getElementById('stage').addEventListener('pointerdown',()=>{follow=false;});
window.__world=view;window.__scene=scene;
