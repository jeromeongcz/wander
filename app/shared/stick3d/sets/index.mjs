/** Builds a set from validated data: the environment name, the time of day and the look. Nothing here reads AI-written code. */
import * as THREE from 'three';
import {useLook}from '../kit.mjs';
import {village,sky,clouds}from './village.mjs';
import {room}from './room.mjs';
import {forest}from './forest.mjs';
import {school}from './school.mjs';
import {stage}from './stage.mjs';
import {street}from './street.mjs';
import {applyLook,applyLayers,gradeColor}from '../look-apply.mjs';

export const sets={village,room,forest,school,stage,street};
/** Light and colour by time of day: they change the light, never the layout. */
export const daylight={
  morning:{tint:'#fff0e0',bg:'#cfe6ea',fog:'#e4eee8',sky:'#fff1d6',ground:'#86a8a0',key:'#ffe3b0',keyK:1.9,rim:'#bfe0ff',pos:[-8,8,9]},
  day:{tint:'#ffffff',bg:'#bfe0ea',fog:'#d9ecee',sky:'#fff1d6',ground:'#86a8a0',key:'#fff0cf',keyK:2.2,rim:'#bfe0ff',pos:[7,11,9]},
  sunset:{tint:'#ffc08a',bg:'#f2b88f',fog:'#f0c9a8',sky:'#ffd2a0',ground:'#8a7088',key:'#ffb070',keyK:2,rim:'#9a8cd0',pos:[11,5,8]},
  night:{tint:'#34406a',bg:'#1c2440',fog:'#232b4a',sky:'#6a78b8',ground:'#2a3050',key:'#9ab0ff',keyK:.6,rim:'#5a6cb0',pos:[-5,10,8]},
};
export function buildSet(scene,{environment='village',time='day',look,place=null}){
  useLook(look);
  environment=look.forceSet??environment;time=look.forceTime??time;
  const dl=daylight[time]??daylight.day;
  scene.background=new THREE.Color(dl.bg);scene.fog=new THREE.Fog(dl.fog,34,95);
  if(!place&&(environment==='village'||environment==='forest'||environment==='school')){const s=sky(),c=clouds();s.material.color.set(dl.tint);c.traverse(o=>{if(o.isMesh&&o.material.color)o.material.color.set(dl.tint);});scene.add(s,c);}
  // A place drawn for the story replaces the ready-made set.
  const built=place?place():(sets[environment]??village)(time);
  if(!place)applyLayers(built,look);
  scene.add(built);
  applyLook(scene,look,scene);
  scene.add(new THREE.HemisphereLight(dl.sky,dl.ground,look.fill*(time==='night'?.4:1)));
  const key=new THREE.DirectionalLight(dl.key,dl.keyK*look.key/2.2);key.position.set(...dl.pos);key.castShadow=true;key.shadow.mapSize.set(2048,2048);
  Object.assign(key.shadow.camera,{left:-16,right:16,top:16,bottom:-16,near:1,far:50});key.shadow.radius=look.shadowRadius;key.shadow.bias=-.0003;key.shadow.normalBias=.03;scene.add(key);
  const [a,b]=look.lights??['#bfe0ff'];
  const rim=new THREE.DirectionalLight(a,look.lights?3:1.2);rim.position.set(-7,6,-9);scene.add(rim);
  if(b){const second=new THREE.DirectionalLight(b,3);second.position.set(8,5,-8);scene.add(second);}
  // A grey look is lit in grey, or the lights would put colour back.
  if(look.grade?.gray)scene.traverse(o=>{if(o.isLight){gradeColor(o.color,{gray:look.grade.gray});if(o.groundColor)gradeColor(o.groundColor,{gray:look.grade.gray});}});
}
