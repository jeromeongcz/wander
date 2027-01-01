import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {placesIn} from '../app/shared/worlds/spots.mjs';
import {placeWorldStages} from '../app/shared/worlds/anchors.mjs';
import {interactionRoutes} from '../app/shared/worlds/interaction-routes.mjs';
import {objectGrips} from '../app/shared/worlds/contact.mjs';
import {layout3d} from '../app/shared/stick3d/layout.mjs';
import {townStand} from '../app/shared/worlds/stage-frame.mjs';
import {renderNative} from '../app/server/export/native.mjs';
const dir=resolve(process.argv[2]??'world-grips-output');await mkdir(join(dir,'media'),{recursive:true});
const world={name:'Grip test',time:'day',items:[{id:'home',type:'house',rooms:true,x:0,z:0}]},at=placesIn(world).find(p=>p.key==='home-kitchen');
const shape=(color,points)=>({type:'rect',color,points,width:0,glow:false});
const models=[{id:'tray',name:'Serving tray',category:'object',parts:[],seats:[],shapes:[shape('#ae7b42',[-.6,0,.6,.16])]},
 {id:'phone',name:'Phone',category:'object',parts:[],seats:[],shapes:[shape('#263343',[-.18,0,.18,.7]),shape('#92c8d9',[-.14,.08,.14,.62])]}];
const make=(model,side)=>({environment:'room',effect:'none',camera:'static',shot:'medium',time:'day',
 actors:[{id:'ben',x:0,face:1,scale:1,color:'#d5a64e'}],
 props:[{model,instance:'p',anchor:'home/kitchen/dining-table/5',x:0,y:0,scale:1,front:false,...(side?{side}: {})}],objects:[],comic:[],
 actions:[{subject:'ben',kind:'pickup',object:'p',start:1.3,duration:1.3},...(side?[{subject:'ben',kind:'talk',start:3.1,duration:3.8}]:[])]});
const scenes=[];
for(const [i,stage] of [make('tray'),make('phone','ear')].entries()){
 const placement=placeWorldStages([{id:'s',world,spot:at,stage}],models).get('s');
 assert.deepEqual(placement.warnings,[]);
 const route=interactionRoutes(world,{at,placement},stage,layout3d(stage),townStand);assert.deepEqual(route.warnings,[]);
 if(!i)assert.equal(objectGrips(stage,models).p.both,true);
 const seconds=7,sequence={id:'shot'+i,seconds,start:0,end:seconds,layers:[],effects:[],audio:[],cues:[],
 camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:seconds},
 stick:{style:'Cinematic Cartoon 3D',world3d:'Sculpted Line 3D',designs:{cast:['ben'],characters:[],models,movements:[],effects:[]},town:{id:'project-town',revision:'grips',world,at,placement},stage}};
 scenes.push({sceneId:'scene'+i,seconds,sequence});
}
const result=await renderNative({format:'16:9',options:{resolution:'720p',fps:24,quality:'draft',captions:'off',transition:'Cut',sceneId:null},scenes},
 {dir:join(dir,'render'),media:join(dir,'media'),signal:new AbortController().signal,progress:()=>{}});
console.log(JSON.stringify({destination:result.destination,frames:result.frames}));
