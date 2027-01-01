import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {builtInWorlds} from '../app/shared/worlds/world.mjs';
import {assignHouseholds,wallColors,roofColors} from '../app/shared/worlds/households.mjs';
import {placesIn} from '../app/shared/worlds/spots.mjs';
import {placeWorldStages} from '../app/shared/worlds/anchors.mjs';
import {interactionRoutes} from '../app/shared/worlds/interaction-routes.mjs';
import {worldMotionWarnings} from '../app/shared/worlds/collision.mjs';
import {layout3d} from '../app/shared/stick3d/layout.mjs';
import {townStand} from '../app/shared/worlds/stage-frame.mjs';
import {renderNative} from '../app/server/export/native.mjs';

const dir=resolve(process.argv[2]??'world-placement-output');
await mkdir(join(dir,'media'),{recursive:true});
const decor={wall:wallColors[0],roof:roofColors[0],kitchen:[],living:[],bedroom:[]};
const {world,households}=assignHouseholds(builtInWorlds[0].world,[{name:'Ben family',members:['Ben'],decor}]);
const spot=placesIn(world).find(p=>p.houseId===households[0].houseId&&p.room==='kitchen');
const cup=process.argv[3]==='cup';
const first=spot.houseId+'/kitchen/dining-table/'+(cup?'5':'1'),dest=spot.houseId+'/kitchen/counter/1';
const stage={environment:'room',effect:'none',camera:'static',shot:'medium',
  actors:[{id:'ben',x:0,face:1,scale:1,color:'#d5a64e'}],
  props:[{model:cup?'cup':'plate',instance:'p',anchor:first,x:0,y:0,scale:1,front:false}],objects:[],
  actions:[{subject:'ben',kind:'pickup',object:'p',start:1.3,duration:1.3},
    {subject:'ben',kind:'putdown',object:'p',targetAnchor:dest,start:4.4,duration:1.3}],comic:[]};
const models=[{id:cup?'cup':'plate',name:cup?'Cup':'Plate',category:'object',shapes:cup?
  [{type:'rect',color:'#6aadd4',points:[-.18,0,.18,.42],width:0,glow:false},{type:'ellipse',color:'#a5d4eb',points:[0,.42,.18,.05],width:0,glow:false}]:
  [{type:'ellipse',color:'#f4f0e4',points:[0,.08,.25,.16],width:0,glow:false}],parts:[],seats:[]}];
const placement=placeWorldStages([{id:'shot',stage,world,spot}],models).get('shot');
assert.equal(placement.bindings.p.id,first);
if(!cup)assert.equal(placement.bindings.p.providedId,first);
assert.equal(placement.destinations.p.id,dest);
const route=interactionRoutes(world,{at:spot,placement},stage,layout3d(stage),townStand);
assert.deepEqual(route.warnings,[]);
assert.equal(route.segments.ben.length,2);
assert.deepEqual(worldMotionWarnings(world,{at:spot,placement},stage,layout3d(stage),townStand,{},route),[]);
const sequence={id:'shot',seconds:6,start:0,end:6,layers:[],effects:[],audio:[],cues:[],
  camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:6},
  stick:{style:'Cinematic Cartoon 3D',world3d:'Sculpted Line 3D',
    designs:{cast:['ben'],characters:[],models,movements:[],effects:[]},
    town:{id:'project-town',revision:'fixture',world,at:spot,placement},stage}};
const result=await renderNative({format:'16:9',options:{resolution:'720p',fps:24,quality:'draft',captions:'off',transition:'Cut',sceneId:null},
  scenes:[{sceneId:'scene',seconds:6,sequence}]},
  {dir:join(dir,'render'),media:join(dir,'media'),signal:new AbortController().signal,progress:()=>{}});
console.log(JSON.stringify({destination:result.destination,frames:result.frames}));
